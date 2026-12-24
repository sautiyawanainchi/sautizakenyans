import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  BlobPreconditionFailedError,
  BlobServiceNotAvailable,
  BlobServiceRateLimited,
  del,
  get,
  put
} from '@vercel/blob';
import { safeEqualHex } from './security.js';
import { removeStoredFiles, verifyFile } from './uploads.js';

const STORAGE_KEY = /^(?:file_[a-f0-9]{32}\.[a-z0-9]+|poster_[a-f0-9]{32}\.jpg)$/;
const TRANSIENT_NETWORK_CODES = new Set([
  'UND_ERR_CONNECT_TIMEOUT',
  'UND_ERR_HEADERS_TIMEOUT',
  'UND_ERR_BODY_TIMEOUT',
  'UND_ERR_SOCKET',
  'ETIMEDOUT',
  'ECONNRESET',
  'ECONNREFUSED',
  'EAI_AGAIN'
]);
const BLOB_REQUEST_ATTEMPTS = 4;

function hasTransientNetworkCause(error, seen = new Set()) {
  if (!error || typeof error !== 'object' || seen.has(error)) return false;
  seen.add(error);
  if (TRANSIENT_NETWORK_CODES.has(error.code)) return true;
  if (error instanceof AggregateError && error.errors.some((item) => hasTransientNetworkCause(item, seen))) {
    return true;
  }
  return hasTransientNetworkCause(error.cause, seen);
}

function isTransientBlobError(error) {
  return error instanceof BlobServiceNotAvailable ||
    error instanceof BlobServiceRateLimited ||
    hasTransientNetworkCause(error);
}

export async function retryBlobRequest(operation, { wait, onRetry = () => {} } = {}) {
  const pause = wait || ((milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds)));
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      if (!isTransientBlobError(error) || attempt >= BLOB_REQUEST_ATTEMPTS) throw error;
      const retryAfter = error instanceof BlobServiceRateLimited ? error.retryAfter * 1000 : 0;
      const delayMs = retryAfter > 0
        ? Math.min(retryAfter, 30000)
        : 500 * (2 ** (attempt - 1));
      onRetry({ attempt: attempt + 1, delayMs });
      await pause(delayMs);
    }
  }
}

export function validateStorageKey(key) {
  if (!STORAGE_KEY.test(key)) throw new Error('Invalid media storage key.');
}

export function createMediaStorage({ uploadsDir, blobToken = '' }) {
  const remote = Boolean(blobToken);

  async function storeFromPath(sourcePath, key, mime, { move = false } = {}) {
    validateStorageKey(key);
    if (remote) {
      await put(key, fs.createReadStream(sourcePath), {
        access: 'private',
        addRandomSuffix: false,
        allowOverwrite: false,
        contentType: mime,
        token: blobToken
      });
      return;
    }
    const destination = path.join(uploadsDir, key);
    if (move) await fsp.rename(sourcePath, destination);
    else await fsp.copyFile(sourcePath, destination);
    await fsp.chmod(destination, 0o600);
  }

  async function read(key, expectedSize) {
    validateStorageKey(key);
    if (!remote) {
      try {
        return await fsp.readFile(path.join(uploadsDir, key));
      } catch (error) {
        if (error.code === 'ENOENT') return null;
        throw error;
      }
    }
    const blob = await get(key, { access: 'private', token: blobToken });
    if (!blob || blob.statusCode !== 200) return null;
    if (expectedSize !== undefined && blob.blob.size !== expectedSize) return null;
    return Buffer.from(await new Response(blob.stream).arrayBuffer());
  }

  async function verify(key, expectedSha, expectedSize) {
    validateStorageKey(key);
    if (!remote) return verifyFile(path.join(uploadsDir, key), expectedSha, expectedSize);
    const body = await read(key);
    if (!body || body.length !== expectedSize) return false;
    const actual = crypto.createHash('sha256').update(body).digest('hex');
    return safeEqualHex(actual, expectedSha);
  }

  async function remove(keys) {
    const safeKeys = keys.filter((key) => {
      validateStorageKey(key);
      return true;
    });
    if (remote) {
      if (safeKeys.length) await del(safeKeys, { token: blobToken });
      return;
    }
    await removeStoredFiles(safeKeys.map((key) => path.join(uploadsDir, key)));
  }

  return {
    remote,
    localPath(key) {
      validateStorageKey(key);
      return remote ? null : path.join(uploadsDir, key);
    },
    storeFromPath,
    read,
    verify,
    remove
  };
}
