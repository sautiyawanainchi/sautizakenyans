import fs from 'node:fs';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';
import { HttpError, randomId, safeEqualHex, escapeLike } from './security.js';
import { affiliationKey, affiliationLabels, knownAffiliationLabels } from './parties.js';
import {
  archiveEventHash,
  GENESIS_HASH,
  publicStatement,
  recordHash,
  submissionFingerprint
} from './ledger.js';

const HEX_64 = /^[a-f0-9]{64}$/;
const STATEMENT_LOCK = 71342001n;
const ARCHIVE_LOCK = 71342002n;
const KNOWN_AFFILIATION_LABELS = knownAffiliationLabels();

function partyWhere(party) {
  if (party === 'other') {
    return {
      party: 'other',
      ...(KNOWN_AFFILIATION_LABELS.length
        ? { NOT: { partyName: { in: KNOWN_AFFILIATION_LABELS, mode: 'insensitive' } } }
        : {})
    };
  }
  const labels = affiliationLabels(party);
  if (labels.length === 0) return { party };
  return {
    OR: [
      { party },
      { party: 'other', partyName: { in: labels, mode: 'insensitive' } }
    ]
  };
}

function orderedMedia(media) {
  return [...media].sort((left, right) => left.sortOrder - right.sortOrder || left.id.localeCompare(right.id));
}

function checkStatementMedia(incomingMedia) {
  if (!Array.isArray(incomingMedia) || incomingMedia.length < 1 || incomingMedia.length > 4) {
    throw new Error('Between one and four media items are required.');
  }
  const kinds = new Set(incomingMedia.map((item) => item.kind));
  if (kinds.size !== 1) throw new Error('A record holds either one video or images.');
  const mediaKind = incomingMedia[0].kind;
  if (mediaKind === 'video' && incomingMedia.length !== 1) {
    throw new Error('A video record holds exactly one video.');
  }
  return mediaKind;
}

export function createPrismaRepository({ dataDir, appSecret, databaseUrl }) {
  if (!appSecret) throw new Error('A signing secret is required.');
  if (!databaseUrl) throw new Error('DATABASE_URL is required for Prisma Postgres.');

  fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
  const uploadsDir = path.join(dataDir, 'uploads');
  const tempDir = path.join(dataDir, 'tmp');
  fs.mkdirSync(uploadsDir, { recursive: true, mode: 0o700 });
  fs.mkdirSync(tempDir, { recursive: true, mode: 0o700 });

  const prisma = new PrismaClient({ datasources: { db: { url: databaseUrl } } });

  async function insertStatement(fields, incomingMedia, options = {}) {
    const mediaKind = checkStatementMedia(incomingMedia);
    const ipHash = options.ipHash === undefined ? null : options.ipHash;
    if (ipHash !== null && (typeof ipHash !== 'string' || !HEX_64.test(ipHash))) {
      throw new Error('Submission guard requires a hashed client address.');
    }
    const fingerprint = ipHash ? submissionFingerprint(fields, incomingMedia) : null;

    const id = randomId('st', 12);
    const createdAt = new Date().toISOString();
    const storedMedia = incomingMedia.map((item, index) => ({
      id: randomId('md', 12),
      statementId: id,
      kind: item.kind,
      mime: item.mime,
      ext: item.ext,
      size: item.size,
      sha256: item.sha256,
      diskName: item.diskName,
      posterName: item.posterName || null,
      posterSha256: item.posterSha256 || null,
      posterSize: item.posterSize || null,
      sortOrder: index,
      createdAt
    }));

    return prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(${STATEMENT_LOCK}) IS NULL AS acquired`;
      if (ipHash) {
        const duplicate = await tx.submissionGuard.findUnique({
          where: { ipHash_fingerprint: { ipHash, fingerprint } }
        });
        if (duplicate) {
          throw new HttpError(
            409,
            'DUPLICATE_SUBMISSION',
            'This exact submission was already received from your network. Only one copy is kept in the archive.'
          );
        }
      }

      const previous = await tx.statement.findFirst({
        orderBy: { seq: 'desc' },
        select: { seq: true, recordHash: true }
      });
      const row = {
        seq: previous ? previous.seq + 1 : 1,
        id,
        summary: fields.summary,
        speaker: fields.speaker,
        party: fields.party,
        partyName: fields.partyName,
        location: fields.location,
        saidOn: fields.saidOn,
        sourceUrl: fields.sourceUrl || null,
        mediaKind,
        mediaCount: storedMedia.length,
        createdAt
      };
      const prevHash = previous ? previous.recordHash : GENESIS_HASH;
      const hash = recordHash(prevHash, row, storedMedia, appSecret);
      const result = await tx.statement.create({
        data: {
          ...row,
          prevHash,
          recordHash: hash,
          media: { create: storedMedia.map(({ statementId: _statementId, ...item }) => item) }
        },
        include: { media: true }
      });
      if (ipHash) {
        await tx.submissionGuard.create({
          data: { ipHash, fingerprint, statementId: id, createdAt }
        });
      }
      const media = orderedMedia(result.media);
      return {
        ...publicStatement(result, media),
        integrity: { ok: true, seal: hash.slice(0, 12) }
      };
    });
  }

  async function listStatements({ q = '', party = '', type = '', sort = 'newest', limit = 9, offset = 0 } = {}) {
    const escapedQuery = escapeLike(q);
    const clauses = [];
    if (q) {
      clauses.push({
        OR: ['summary', 'speaker', 'partyName', 'location'].map((field) => ({
          [field]: { contains: escapedQuery, mode: 'insensitive' }
        }))
      });
    }
    if (party) clauses.push(partyWhere(party));
    if (type) clauses.push({ mediaKind: type });
    const where = {
      archiveEvent: { is: null },
      ...(clauses.length ? { AND: clauses } : {})
    };
    const safeLimit = Math.min(24, Math.max(1, Number.isInteger(limit) ? limit : 9));
    const safeOffset = Math.max(0, Number.isInteger(offset) ? offset : 0);
    return prisma.$transaction(async (tx) => {
      const [total, rows] = await Promise.all([
        tx.statement.count({ where }),
        tx.statement.findMany({
          where,
          include: { media: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] } },
          orderBy: sort === 'oldest' ? [{ createdAt: 'asc' }, { seq: 'asc' }] : [{ createdAt: 'desc' }, { seq: 'desc' }],
          take: safeLimit,
          skip: safeOffset
        })
      ]);
      return {
        items: rows.map((row) => publicStatement(row, row.media)),
        total,
        limit: safeLimit,
        offset: safeOffset
      };
    }, { isolationLevel: 'RepeatableRead' });
  }

  async function getPublicStatement(id) {
    const row = await prisma.statement.findUnique({
      where: { id },
      include: {
        media: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] },
        archiveEvent: true
      }
    });
    if (!row) return { item: null, archived: null };
    if (row.archiveEvent) {
      return {
        item: null,
        archived: {
          statementId: row.archiveEvent.statementId,
          reason: row.archiveEvent.reason,
          archivedAt: row.archiveEvent.archivedAt
        }
      };
    }
    const expected = recordHash(row.prevHash, row, row.media, appSecret);
    return {
      item: {
        ...publicStatement(row, row.media),
        integrity: { ok: safeEqualHex(expected, row.recordHash), seal: row.recordHash.slice(0, 12) }
      },
      archived: null
    };
  }

  async function getPublicMedia(id) {
    const row = await prisma.media.findUnique({
      where: { id },
      include: { statement: { select: { archiveEvent: true } } }
    });
    if (!row) return { item: null, archived: null };
    const { statement, ...item } = row;
    return {
      item,
      archived: statement.archiveEvent
        ? {
            statementId: statement.archiveEvent.statementId,
            reason: statement.archiveEvent.reason,
            archivedAt: statement.archiveEvent.archivedAt
          }
        : null
    };
  }

  async function getStatement(id) {
    const row = await prisma.statement.findUnique({
      where: { id },
      include: { media: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] } }
    });
    if (!row) return null;
    const expected = recordHash(row.prevHash, row, row.media, appSecret);
    return {
      ...publicStatement(row, row.media),
      integrity: { ok: safeEqualHex(expected, row.recordHash), seal: row.recordHash.slice(0, 12) }
    };
  }

  async function getArchiveStatus(id) {
    const row = await prisma.archiveEvent.findUnique({ where: { statementId: id } });
    if (!row) return null;
    return { statementId: row.statementId, reason: row.reason, archivedAt: row.archivedAt };
  }

  async function archiveStatement(id, reason) {
    return prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(${ARCHIVE_LOCK}) IS NULL AS acquired`;
      const statement = await tx.statement.findUnique({
        where: { id },
        select: { recordHash: true }
      });
      if (!statement) {
        throw new HttpError(404, 'NOT_FOUND', 'That statement is not in the archive.');
      }
      if (await tx.archiveEvent.findUnique({ where: { statementId: id } })) {
        throw new HttpError(409, 'ALREADY_ARCHIVED', 'That statement has already been archived.');
      }
      const previous = await tx.archiveEvent.findFirst({
        orderBy: { seq: 'desc' },
        select: { seq: true, eventHash: true }
      });
      const row = {
        seq: previous ? previous.seq + 1 : 1,
        statementId: id,
        statementHash: statement.recordHash,
        reason,
        archivedAt: new Date().toISOString(),
        prevHash: previous ? previous.eventHash : GENESIS_HASH
      };
      const eventHash = archiveEventHash(row.prevHash, row, appSecret);
      await tx.archiveEvent.create({ data: { ...row, eventHash } });
      return { ...row, eventHash };
    });
  }

  async function getMedia(id) {
    return prisma.media.findUnique({ where: { id } });
  }

  async function stats() {
    const [result] = await prisma.$queryRaw`
      SELECT
        COUNT(*)::integer AS "statements",
        COUNT(DISTINCT speaker)::integer AS "speakers",
        MIN(said_on) AS "firstDate",
        MAX(said_on) AS "latestDate"
      FROM statements
      WHERE NOT EXISTS (
        SELECT 1 FROM archive_events AS archived WHERE archived.statement_id = statements.id
      )
    `;
    const affiliations = await prisma.$queryRaw`
      SELECT DISTINCT party, party_name AS "partyName"
      FROM statements
      WHERE NOT EXISTS (
        SELECT 1 FROM archive_events AS archived WHERE archived.statement_id = statements.id
      )
    `;
    return {
      statements: result.statements,
      speakers: result.speakers,
      parties: new Set(affiliations.map((entry) => affiliationKey(entry.party, entry.partyName))).size,
      firstDate: result.firstDate,
      latestDate: result.latestDate
    };
  }

  async function allMedia() {
    return prisma.media.findMany({ orderBy: [{ statementId: 'asc' }, { sortOrder: 'asc' }, { id: 'asc' }] });
  }

  async function verifyChain() {
    return prisma.$transaction(async (tx) => {
      const rows = await tx.statement.findMany({
        orderBy: { seq: 'asc' },
        include: { media: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] } }
      });
      let previous = GENESIS_HASH;
      let firstIssueSeq = null;
      let firstIssueId = null;
      for (const row of rows) {
        const itemMedia = row.media;
        const expected = recordHash(previous, row, itemMedia, appSecret);
        const linked = safeEqualHex(row.prevHash, previous);
        const sealed = safeEqualHex(row.recordHash, expected);
        const posterConsistent = itemMedia.every((item) => {
          if (!item.posterName) return item.posterSha256 === null && item.posterSize === null;
          return item.kind === 'video' &&
            /^poster_[a-f0-9]{32}\.jpg$/.test(item.posterName) &&
            typeof item.posterSha256 === 'string' && /^[a-f0-9]{64}$/.test(item.posterSha256) &&
            Number.isInteger(item.posterSize) && item.posterSize > 0;
        });
        const mediaConsistent =
          itemMedia.length === row.mediaCount &&
          itemMedia.length >= 1 &&
          itemMedia.length <= 4 &&
          posterConsistent &&
          itemMedia.every((item, index) => item.kind === row.mediaKind && item.sortOrder === index);
        if ((!linked || !sealed || !mediaConsistent) && firstIssueSeq === null) {
          firstIssueSeq = row.seq;
          firstIssueId = row.id;
        }
        previous = row.recordHash;
      }

      const statementsById = new Map(rows.map((row) => [row.id, row.recordHash]));
      const archiveRows = await tx.archiveEvent.findMany({ orderBy: { seq: 'asc' } });
      let previousArchive = GENESIS_HASH;
      let firstArchiveIssueSeq = null;
      let firstArchiveIssueId = null;
      for (let index = 0; index < archiveRows.length; index += 1) {
        const row = archiveRows[index];
        const expectedHash = archiveEventHash(previousArchive, row, appSecret);
        const sequenceMatches = row.seq === index + 1;
        const targetMatches = statementsById.get(row.statementId) === row.statementHash;
        const linked = safeEqualHex(row.prevHash, previousArchive);
        const sealed = safeEqualHex(row.eventHash, expectedHash);
        if ((!sequenceMatches || !targetMatches || !linked || !sealed) && firstArchiveIssueSeq === null) {
          firstArchiveIssueSeq = row.seq;
          firstArchiveIssueId = row.statementId;
        }
        previousArchive = row.eventHash;
      }
      return {
        ok: firstIssueSeq === null && firstArchiveIssueSeq === null,
        records: rows.length,
        firstIssueSeq,
        firstIssueId,
        archiveEvents: archiveRows.length,
        firstArchiveIssueSeq,
        firstArchiveIssueId
      };
    }, { isolationLevel: 'RepeatableRead' });
  }

  return {
    dataDir,
    uploadsDir,
    tempDir,
    insertStatement,
    listStatements,
    getStatement,
    getPublicStatement,
    getArchiveStatus,
    archiveStatement,
    getMedia,
    getPublicMedia,
    allMedia,
    verifyChain,
    stats,
    count: () => prisma.statement.count(),
    close: () => prisma.$disconnect(),
    client: prisma
  };
}
