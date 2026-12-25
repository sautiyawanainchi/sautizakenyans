import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { HttpError, randomId, safeEqualHex, escapeLike } from './security.js';
import { affiliationKey, affiliationLabels, knownAffiliationLabels } from './parties.js';
import { createPrismaRepository } from './dbPrisma.js';
import {
  archiveEventHash,
  GENESIS_HASH,
  publicStatement,
  recordHash,
  submissionFingerprint
} from './ledger.js';

const HEX_64 = /^[a-f0-9]{64}$/;
const KNOWN_AFFILIATION_LABELS_LOWER = knownAffiliationLabels().map((label) => label.toLowerCase());

function addPartyFilter(clauses, params, party) {
  if (party === 'other') {
    clauses.push("party = 'other'");
    if (KNOWN_AFFILIATION_LABELS_LOWER.length) {
      clauses.push(`lower(trim(partyName)) NOT IN (${KNOWN_AFFILIATION_LABELS_LOWER.map(() => '?').join(', ')})`);
      params.push(...KNOWN_AFFILIATION_LABELS_LOWER);
    }
    return;
  }
  const labels = affiliationLabels(party).map((label) => label.toLowerCase());
  if (labels.length === 0) {
    clauses.push('party = ?');
    params.push(party);
    return;
  }
  clauses.push(`(party = ? OR (party = 'other' AND lower(trim(partyName)) IN (${labels.map(() => '?').join(', ')})))`);
  params.push(party, ...labels);
}


export function createSqliteRepository({ dataDir, appSecret }) {
  if (!appSecret) throw new Error('A signing secret is required.');
  fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
  const uploadsDir = path.join(dataDir, 'uploads');
  const tempDir = path.join(dataDir, 'tmp');
  fs.mkdirSync(uploadsDir, { recursive: true, mode: 0o700 });
  fs.mkdirSync(tempDir, { recursive: true, mode: 0o700 });

  const db = new DatabaseSync(path.join(dataDir, 'sauti.db'));
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA synchronous = FULL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA busy_timeout = 5000;');
  db.exec(`
    CREATE TABLE IF NOT EXISTS statements (
      seq INTEGER PRIMARY KEY AUTOINCREMENT,
      id TEXT NOT NULL UNIQUE,
      summary TEXT NOT NULL,
      speaker TEXT NOT NULL,
      party TEXT NOT NULL,
      partyName TEXT NOT NULL,
      location TEXT NOT NULL,
      saidOn TEXT NOT NULL,
      sourceUrl TEXT,
      mediaKind TEXT NOT NULL CHECK (mediaKind IN ('video', 'image')),
      mediaCount INTEGER NOT NULL CHECK (mediaCount BETWEEN 1 AND 4),
      createdAt TEXT NOT NULL,
      prevHash TEXT NOT NULL,
      recordHash TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS media (
      id TEXT PRIMARY KEY,
      statementId TEXT NOT NULL REFERENCES statements(id) ON DELETE RESTRICT,
      kind TEXT NOT NULL CHECK (kind IN ('video', 'image')),
      mime TEXT NOT NULL,
      ext TEXT NOT NULL,
      size INTEGER NOT NULL CHECK (size > 0),
      sha256 TEXT NOT NULL,
      diskName TEXT NOT NULL UNIQUE,
      posterName TEXT,
      posterSha256 TEXT,
      posterSize INTEGER,
      sortOrder INTEGER NOT NULL,
      createdAt TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS statementsByDate ON statements (saidOn DESC, seq DESC);
    CREATE INDEX IF NOT EXISTS statementsByAddedAt ON statements (createdAt DESC, seq DESC);
    CREATE INDEX IF NOT EXISTS mediaByStatement ON media (statementId, sortOrder);

    CREATE TABLE IF NOT EXISTS submission_guards (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ipHash TEXT NOT NULL CHECK (length(ipHash) = 64),
      fingerprint TEXT NOT NULL CHECK (length(fingerprint) = 64),
      statementId TEXT NOT NULL UNIQUE REFERENCES statements(id) ON DELETE RESTRICT,
      createdAt TEXT NOT NULL,
      UNIQUE (ipHash, fingerprint)
    );

    CREATE TABLE IF NOT EXISTS archive_events (
      seq INTEGER PRIMARY KEY AUTOINCREMENT,
      statementId TEXT NOT NULL UNIQUE REFERENCES statements(id) ON DELETE RESTRICT,
      statementHash TEXT NOT NULL,
      reason TEXT NOT NULL,
      archivedAt TEXT NOT NULL,
      prevHash TEXT NOT NULL,
      eventHash TEXT NOT NULL
    );

    CREATE TRIGGER IF NOT EXISTS statementsAreAppendOnlyUpdate
    BEFORE UPDATE ON statements
    BEGIN
      SELECT RAISE(ABORT, 'statements are append only');
    END;

    CREATE TRIGGER IF NOT EXISTS statementsAreAppendOnlyDelete
    BEFORE DELETE ON statements
    BEGIN
      SELECT RAISE(ABORT, 'statements are append only');
    END;

    CREATE TRIGGER IF NOT EXISTS mediaIsAppendOnlyUpdate
    BEFORE UPDATE ON media
    BEGIN
      SELECT RAISE(ABORT, 'media is append only');
    END;

    CREATE TRIGGER IF NOT EXISTS mediaIsAppendOnlyDelete
    BEFORE DELETE ON media
    BEGIN
      SELECT RAISE(ABORT, 'media is append only');
    END;

    CREATE TRIGGER IF NOT EXISTS submissionGuardsAreAppendOnlyUpdate
    BEFORE UPDATE ON submission_guards
    BEGIN
      SELECT RAISE(ABORT, 'submission guards are append only');
    END;

    CREATE TRIGGER IF NOT EXISTS submissionGuardsAreAppendOnlyDelete
    BEFORE DELETE ON submission_guards
    BEGIN
      SELECT RAISE(ABORT, 'submission guards are append only');
    END;

    CREATE TRIGGER IF NOT EXISTS archiveEventsAreAppendOnlyUpdate
    BEFORE UPDATE ON archive_events
    BEGIN
      SELECT RAISE(ABORT, 'archive events are append only');
    END;

    CREATE TRIGGER IF NOT EXISTS archiveEventsAreAppendOnlyDelete
    BEFORE DELETE ON archive_events
    BEGIN
      SELECT RAISE(ABORT, 'archive events are append only');
    END;
  `);

  const statements = {
    last: db.prepare('SELECT recordHash FROM statements ORDER BY seq DESC LIMIT 1'),
    insert: db.prepare(`
      INSERT INTO statements
      (id, summary, speaker, party, partyName, location, saidOn, sourceUrl, mediaKind, mediaCount, createdAt, prevHash, recordHash)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `),
    byId: db.prepare('SELECT * FROM statements WHERE id = ?'),
    allOrdered: db.prepare('SELECT * FROM statements ORDER BY seq ASC'),
    count: db.prepare('SELECT COUNT(*) AS total FROM statements')
  };

  const media = {
    insert: db.prepare(`
      INSERT INTO media (id, statementId, kind, mime, ext, size, sha256, diskName, posterName, posterSha256, posterSize, sortOrder, createdAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `),
    byStatement: db.prepare('SELECT * FROM media WHERE statementId = ? ORDER BY sortOrder ASC, id ASC'),
    byId: db.prepare('SELECT * FROM media WHERE id = ?'),
    all: db.prepare('SELECT * FROM media ORDER BY statementId ASC, sortOrder ASC, id ASC')
  };

  const guards = {
    find: db.prepare('SELECT statementId, createdAt FROM submission_guards WHERE ipHash = ? AND fingerprint = ?'),
    insert: db.prepare('INSERT INTO submission_guards (ipHash, fingerprint, statementId, createdAt) VALUES (?, ?, ?, ?)'),
    all: db.prepare('SELECT * FROM submission_guards ORDER BY id ASC')
  };

  const archiveEvents = {
    last: db.prepare('SELECT eventHash FROM archive_events ORDER BY seq DESC LIMIT 1'),
    nextSequence: db.prepare('SELECT COALESCE(MAX(seq), 0) + 1 AS seq FROM archive_events'),
    insert: db.prepare(`
      INSERT INTO archive_events (seq, statementId, statementHash, reason, archivedAt, prevHash, eventHash)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `),
    byStatement: db.prepare('SELECT * FROM archive_events WHERE statementId = ?'),
    all: db.prepare('SELECT * FROM archive_events ORDER BY seq ASC')
  };

  function attachMedia(rows) {
    if (rows.length === 0) return [];
    const placeholders = rows.map(() => '?').join(', ');
    const grouped = new Map(rows.map((row) => [row.id, []]));
    const mediaRows = db
      .prepare(`SELECT * FROM media WHERE statementId IN (${placeholders}) ORDER BY statementId ASC, sortOrder ASC, id ASC`)
      .all(...rows.map((row) => row.id));
    for (const item of mediaRows) grouped.get(item.statementId)?.push(item);
    return rows.map((row) => publicStatement(row, grouped.get(row.id) || []));
  }

  function insertStatement(fields, incomingMedia, options = {}) {
    if (!Array.isArray(incomingMedia) || incomingMedia.length < 1 || incomingMedia.length > 4) {
      throw new Error('Between one and four media items are required.');
    }
    const kinds = new Set(incomingMedia.map((item) => item.kind));
    if (kinds.size !== 1) throw new Error('A record holds either one video or images.');
    const mediaKind = incomingMedia[0].kind;
    if (mediaKind === 'video' && incomingMedia.length !== 1) {
      throw new Error('A video record holds exactly one video.');
    }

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
    const row = {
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

    db.exec('BEGIN IMMEDIATE');
    try {
      if (ipHash && guards.find.get(ipHash, fingerprint)) {
        throw new HttpError(
          409,
          'DUPLICATE_SUBMISSION',
          'This exact submission was already received from your network. Only one copy is kept in the archive.'
        );
      }
      const previous = statements.last.get();
      const prevHash = previous ? previous.recordHash : GENESIS_HASH;
      const hash = recordHash(prevHash, row, storedMedia, appSecret);
      statements.insert.run(
        row.id, row.summary, row.speaker, row.party, row.partyName, row.location,
        row.saidOn, row.sourceUrl, row.mediaKind, row.mediaCount, row.createdAt,
        prevHash, hash
      );
      for (const item of storedMedia) {
        media.insert.run(
          item.id, item.statementId, item.kind, item.mime, item.ext,
          item.size, item.sha256, item.diskName, item.posterName,
          item.posterSha256, item.posterSize, item.sortOrder, item.createdAt
        );
      }
      if (ipHash) guards.insert.run(ipHash, fingerprint, row.id, createdAt);
      db.exec('COMMIT');
      return {
        ...publicStatement({ ...row, seq: null, prevHash, recordHash: hash }, storedMedia),
        integrity: { ok: true, seal: hash.slice(0, 12) }
      };
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  function listStatements({ q = '', party = '', type = '', sort = 'newest', limit = 9, offset = 0 } = {}) {
    const clauses = [
      'NOT EXISTS (SELECT 1 FROM archive_events AS archived WHERE archived.statementId = statements.id)'
    ];
    const params = [];
    if (q) {
      const needle = `%${escapeLike(q)}%`;
      clauses.push("(summary LIKE ? ESCAPE '\\' OR speaker LIKE ? ESCAPE '\\' OR partyName LIKE ? ESCAPE '\\' OR location LIKE ? ESCAPE '\\')");
      params.push(needle, needle, needle, needle);
    }
    if (party) {
      addPartyFilter(clauses, params, party);
    }
    if (type) {
      clauses.push('mediaKind = ?');
      params.push(type);
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const order = sort === 'oldest' ? 'createdAt ASC, seq ASC' : 'createdAt DESC, seq DESC';
    const safeLimit = Math.min(24, Math.max(1, Number.isInteger(limit) ? limit : 9));
    const safeOffset = Math.max(0, Number.isInteger(offset) ? offset : 0);

    const total = db.prepare(`SELECT COUNT(*) AS total FROM statements ${where}`).get(...params).total;
    const rows = db
      .prepare(`SELECT * FROM statements ${where} ORDER BY ${order} LIMIT ? OFFSET ?`)
      .all(...params, safeLimit, safeOffset);
    return { items: attachMedia(rows), total, limit: safeLimit, offset: safeOffset };
  }

  function getStatement(id) {
    const row = statements.byId.get(id);
    if (!row) return null;
    const itemMedia = media.byStatement.all(id);
    const expected = recordHash(row.prevHash, row, itemMedia, appSecret);
    return {
      ...publicStatement(row, itemMedia),
      integrity: { ok: safeEqualHex(expected, row.recordHash), seal: row.recordHash.slice(0, 12) }
    };
  }

  function getArchiveStatus(id) {
    const row = archiveEvents.byStatement.get(id);
    if (!row) return null;
    return {
      statementId: row.statementId,
      reason: row.reason,
      archivedAt: row.archivedAt
    };
  }

  function getPublicStatement(id) {
    const archived = getArchiveStatus(id);
    return archived
      ? { item: null, archived }
      : { item: getStatement(id), archived: null };
  }

  function getPublicMedia(id) {
    const item = getMedia(id);
    return {
      item,
      archived: item ? getArchiveStatus(item.statementId) : null
    };
  }

  function archiveStatement(id, reason) {
    const statement = statements.byId.get(id);
    if (!statement) {
      throw new HttpError(404, 'NOT_FOUND', 'That statement is not in the archive.');
    }

    db.exec('BEGIN IMMEDIATE');
    try {
      if (archiveEvents.byStatement.get(id)) {
        throw new HttpError(409, 'ALREADY_ARCHIVED', 'That statement has already been archived.');
      }
      const previous = archiveEvents.last.get();
      const prevHash = previous ? previous.eventHash : GENESIS_HASH;
      const row = {
        seq: Number(archiveEvents.nextSequence.get().seq),
        statementId: id,
        statementHash: statement.recordHash,
        reason,
        archivedAt: new Date().toISOString(),
        prevHash
      };
      const eventHash = archiveEventHash(prevHash, row, appSecret);
      archiveEvents.insert.run(
        row.seq, row.statementId, row.statementHash, row.reason,
        row.archivedAt, row.prevHash, eventHash
      );
      db.exec('COMMIT');
      return { ...row, eventHash };
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  function getMedia(id) {
    return media.byId.get(id) || null;
  }

  function allMedia() {
    return media.all.all();
  }

  function exportForMigration() {
    return {
      statements: statements.allOrdered.all(),
      media: media.all.all(),
      submissionGuards: guards.all.all(),
      archiveEvents: archiveEvents.all.all()
    };
  }

  function verifyChain() {
    const rows = statements.allOrdered.all();
    const grouped = new Map();
    for (const item of media.all.all()) {
      if (!grouped.has(item.statementId)) grouped.set(item.statementId, []);
      grouped.get(item.statementId).push(item);
    }
    let previous = GENESIS_HASH;
    let firstIssueSeq = null;
    let firstIssueId = null;
    for (const row of rows) {
      const itemMedia = grouped.get(row.id) || [];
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
    const archiveRows = archiveEvents.all.all();
    let previousArchive = GENESIS_HASH;
    let firstArchiveIssueSeq = null;
    let firstArchiveIssueId = null;
    for (let index = 0; index < archiveRows.length; index += 1) {
      const row = archiveRows[index];
      const expectedHash = archiveEventHash(previousArchive, row, appSecret);
      const sequenceMatches = Number(row.seq) === index + 1;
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
  }

  function stats() {
    const row = db.prepare(`
      SELECT
        COUNT(*) AS statements,
        COUNT(DISTINCT speaker) AS speakers,
        MIN(saidOn) AS firstDate,
        MAX(saidOn) AS latestDate
      FROM statements
      WHERE NOT EXISTS (
        SELECT 1 FROM archive_events AS archived WHERE archived.statementId = statements.id
      )
    `).get();
    const affiliations = db.prepare(`
      SELECT DISTINCT party, partyName
      FROM statements
      WHERE NOT EXISTS (
        SELECT 1 FROM archive_events AS archived WHERE archived.statementId = statements.id
      )
    `).all();
    return {
      statements: Number(row.statements),
      speakers: Number(row.speakers),
      parties: new Set(affiliations.map((entry) => affiliationKey(entry.party, entry.partyName))).size,
      firstDate: row.firstDate || null,
      latestDate: row.latestDate || null
    };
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
    exportForMigration,
    verifyChain,
    stats,
    count: () => Number(statements.count.get().total),
    close: () => db.close()
  };
}

export function createRepository(options) {
  return options.databaseUrl
    ? createPrismaRepository(options)
    : createSqliteRepository(options);
}
