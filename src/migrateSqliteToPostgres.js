import path from 'node:path';
import crypto from 'node:crypto';
import { BlobPreconditionFailedError } from '@vercel/blob';
import { createPrismaRepository } from './dbPrisma.js';
import { createSqliteRepository } from './db.js';
import { loadEnvFile, readConfig } from './config.js';
import {
  createMediaStorage,
  retryBlobRequest,
  validateStorageKey
} from './mediaStorage.js';
import { resealStatements } from './ledger.js';
import { safeEqualHex } from './security.js';
import { verifyFile } from './uploads.js';

const IMPORT_LOCK = 71342003n;
const resealSource = process.argv.includes('--reseal');
const unexpectedArgs = process.argv.slice(2).filter((argument) => argument !== '--reseal');
if (unexpectedArgs.length) throw new Error(`Unsupported import option: ${unexpectedArgs[0]}`);

loadEnvFile();
const config = readConfig();
if (!config.databaseUrl) throw new Error('DATABASE_URL is required to import the local SQLite archive.');
if (!config.blobReadWriteToken) throw new Error('BLOB_READ_WRITE_TOKEN is required to import private media.');

const source = createSqliteRepository({ dataDir: config.dataDir, appSecret: config.appSecret });
const destination = createPrismaRepository({
  dataDir: config.dataDir,
  appSecret: config.appSecret,
  databaseUrl: config.databaseUrl
});
const storage = createMediaStorage({
  uploadsDir: destination.uploadsDir,
  blobToken: config.blobReadWriteToken
});

try {
  if (!storage.remote) throw new Error('The migration target must use private Vercel Blob storage.');
  const chain = source.verifyChain();
  if (!chain.ok && !resealSource) {
    throw new Error('The local SQLite archive failed its HMAC chain verification. Use the explicit reseal command only if the original APP_SECRET cannot be recovered.');
  }
  if (chain.ok && resealSource) {
    throw new Error('The local SQLite archive still verifies. Use the standard import to preserve its existing seals.');
  }
  const archive = source.exportForMigration();
  if (archive.statements.length === 0) throw new Error('The local SQLite archive is empty.');
  if (resealSource && archive.archiveEvents.length) {
    throw new Error('The source archive has archive events that cannot be re-keyed without the original APP_SECRET.');
  }
  if (resealSource && archive.submissionGuards.length) {
    throw new Error('The source archive has submission guards that cannot be re-keyed without the original APP_SECRET.');
  }
  if (resealSource) {
    archive.statements = resealStatements(archive.statements, archive.media, config.appSecret);
  }

  const [statementCount, mediaCount, guardCount, archiveCount] = await Promise.all([
    destination.client.statement.count(),
    destination.client.media.count(),
    destination.client.submissionGuard.count(),
    destination.client.archiveEvent.count()
  ]);
  if (statementCount + mediaCount + guardCount + archiveCount !== 0) {
    throw new Error('The PostgreSQL archive is not empty; import stopped without changing it.');
  }

  const fileEntries = [];
  for (const item of archive.media) {
    validateStorageKey(item.diskName);
    if (!item.diskName.startsWith('file_')) throw new Error(`Invalid media storage key: ${item.id}`);
    const filePath = path.join(source.uploadsDir, item.diskName);
    if (!(await verifyFile(filePath, item.sha256, item.size))) {
      throw new Error(`Local media failed integrity verification: ${item.id}`);
    }
    fileEntries.push({
      filePath,
      key: item.diskName,
      mime: item.mime,
      sha256: item.sha256,
      size: item.size
    });
    if (item.posterName) {
      validateStorageKey(item.posterName);
      if (!item.posterName.startsWith('poster_')) throw new Error(`Invalid poster storage key: ${item.id}`);
      const posterPath = path.join(source.uploadsDir, item.posterName);
      if (!(await verifyFile(posterPath, item.posterSha256, item.posterSize))) {
        throw new Error(`Local poster failed integrity verification: ${item.id}`);
      }
      fileEntries.push({
        filePath: posterPath,
        key: item.posterName,
        mime: 'image/jpeg',
        sha256: item.posterSha256,
        size: item.posterSize
      });
    }
  }

  async function readAndVerifyExisting(file) {
    const existing = await retryBlobRequest(
      () => storage.read(file.key, file.size),
      { onRetry: ({ attempt, delayMs }) => console.warn(`Transient Blob read failure; retry ${attempt} in ${delayMs}ms.`) }
    );
    if (existing) {
      const existingHash = crypto
        .createHash('sha256')
        .update(existing)
        .digest('hex');
      if (existing.length !== file.size || !safeEqualHex(existingHash, file.sha256)) {
        throw new Error(`Private Blob content failed integrity verification: ${file.key}`);
      }
      return true;
    }
    return false;
  }

  for (let index = 0; index < fileEntries.length; index += 1) {
    const file = fileEntries[index];
    if (await readAndVerifyExisting(file)) {
      console.log(`Verified existing private media ${index + 1}/${fileEntries.length}.`);
      continue;
    }
    try {
      await retryBlobRequest(
        () => storage.storeFromPath(file.filePath, file.key, file.mime),
        { onRetry: ({ attempt, delayMs }) => console.warn(`Transient Blob upload failure; retry ${attempt} in ${delayMs}ms.`) }
      );
      console.log(`Uploaded private media ${index + 1}/${fileEntries.length}.`);
    } catch (error) {
      if (!(error instanceof BlobPreconditionFailedError)) throw error;
      if (!(await readAndVerifyExisting(file))) {
        throw new Error(`A private Blob object already exists but could not be verified: ${file.key}`, { cause: error });
      }
      console.log(`Verified previously uploaded private media ${index + 1}/${fileEntries.length}.`);
    }
  }

  await destination.client.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(${IMPORT_LOCK}) IS NULL AS acquired`;
    const currentCount = await tx.statement.count();
    if (currentCount !== 0) {
      throw new Error('The PostgreSQL archive changed during import; no rows were imported.');
    }
    await tx.statement.createMany({ data: archive.statements });
    if (archive.media.length) await tx.media.createMany({ data: archive.media });
    if (archive.submissionGuards.length) {
      await tx.submissionGuard.createMany({
        data: archive.submissionGuards.map(({ id: _id, ...guard }) => guard)
      });
    }
    if (archive.archiveEvents.length) {
      await tx.archiveEvent.createMany({ data: archive.archiveEvents });
    }
  });

  const importedChain = await destination.verifyChain();
  if (!importedChain.ok || importedChain.records !== archive.statements.length) {
    throw new Error('PostgreSQL import completed, but integrity verification failed.');
  }
  console.log(JSON.stringify({
    importedStatements: archive.statements.length,
    importedMedia: archive.media.length,
    importedSubmissionGuards: archive.submissionGuards.length,
    importedArchiveEvents: archive.archiveEvents.length,
    resealed: resealSource,
    chainVerified: importedChain.ok,
    filesVerified: fileEntries.length
  }));
} finally {
  source.close();
  await destination.close();
}
