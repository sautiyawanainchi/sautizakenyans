import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { detectMedia, randomId, validateStatementFields } from './security.js';
import { SEED_RECORDS } from '../seed/records.js';

function mediaMetaFor(filePath) {
  const body = fs.readFileSync(filePath);
  const detected = detectMedia(body.subarray(0, 32));
  if (!detected) {
    throw new Error(`Unsupported seed media signature: ${path.basename(filePath)}`);
  }
  return {
    kind: detected.kind,
    mime: detected.mime,
    ext: detected.ext,
    size: body.length,
    sha256: crypto.createHash('sha256').update(body).digest('hex')
  };
}

function posterMetaFor(filePath) {
  const body = fs.readFileSync(filePath);
  const detected = detectMedia(body.subarray(0, 32));
  if (!detected || detected.kind !== 'image' || detected.mime !== 'image/jpeg') {
    throw new Error(`Poster must be a JPEG image: ${path.basename(filePath)}`);
  }
  return {
    size: body.length,
    sha256: crypto.createHash('sha256').update(body).digest('hex')
  };
}

export async function seedArchive(repo, config, { logger = console } = {}) {
  const existing = repo.count();
  if (existing > 0) {
    logger.log(`Archive already holds ${existing} records. Seed skipped to protect the append only ledger.`);
    return { inserted: 0, skipped: true, records: existing };
  }

  const seedMediaCandidates = [
    path.join(config.rootDir, 'seed', 'media'),
    path.join(process.cwd(), 'seed', 'media')
  ];
  const seedMediaDir = seedMediaCandidates.find((candidate) => fs.existsSync(candidate));
  if (!seedMediaDir) throw new Error('Seed media directory is missing.');
  const prepared = [];
  for (const record of SEED_RECORDS) {
    if (record.saidOn > new Date().toISOString().slice(0, 10)) {
      throw new Error(`Seed record ${record.key} is dated in the future.`);
    }
    const mediaPath = path.join(seedMediaDir, record.mediaFile);
    if (!fs.existsSync(mediaPath)) {
      throw new Error(`Missing seed media: ${record.mediaFile}`);
    }
    const rawFields = {
      summary: record.summary,
      speaker: record.speaker,
      party: record.party,
      partyOther: record.partyOther || '',
      location: record.location,
      saidOn: record.saidOn,
      sourceUrl: record.sourceUrl,
      attest: 'yes'
    };
    const fields = validateStatementFields(rawFields);
    if (record.partyNameAtTime) fields.partyName = record.partyNameAtTime;
    let poster = null;
    if (record.posterFile) {
      const posterPath = path.join(seedMediaDir, record.posterFile);
      if (!fs.existsSync(posterPath)) throw new Error(`Missing seed poster: ${record.posterFile}`);
      poster = { sourcePath: posterPath, ...posterMetaFor(posterPath) };
    }
    prepared.push({ record, fields, mediaPath, media: mediaMetaFor(mediaPath), poster });
  }

  let inserted = 0;
  for (const entry of prepared) {
    const diskName = `${randomId('file', 16)}.${entry.media.ext}`;
    const destination = path.join(repo.uploadsDir, diskName);
    await fsp.copyFile(entry.mediaPath, destination);
    await fsp.chmod(destination, 0o600);
    const mediaPayload = {
      kind: entry.media.kind,
      mime: entry.media.mime,
      ext: entry.media.ext,
      size: entry.media.size,
      sha256: entry.media.sha256,
      diskName
    };
    if (entry.poster) {
      const posterName = `${randomId('poster', 16)}.jpg`;
      const posterDestination = path.join(repo.uploadsDir, posterName);
      await fsp.copyFile(entry.poster.sourcePath, posterDestination);
      await fsp.chmod(posterDestination, 0o600);
      mediaPayload.posterName = posterName;
      mediaPayload.posterSha256 = entry.poster.sha256;
      mediaPayload.posterSize = entry.poster.size;
    }
    const item = repo.insertStatement(entry.fields, [mediaPayload]);
    inserted += 1;
    logger.log(`Sealed ${entry.fields.saidOn} ${entry.fields.speaker} as ${item.id} (${item.seal})`);
  }

  const chain = repo.verifyChain();
  logger.log(`Seeded ${inserted} sourced records. Chain intact: ${chain.ok ? 'yes' : 'no'}.`);
  if (!chain.ok) throw new Error('Integrity verification failed after seeding.');
  return { inserted, skipped: false, records: inserted };
}
