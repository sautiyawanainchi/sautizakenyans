import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import Busboy from 'busboy';
import {
  ALLOWED_IMAGE_MIME,
  ALLOWED_UPLOAD_MIME,
  ALLOWED_VIDEO_MIME,
  HttpError,
  detectMedia,
  randomId,
  safeEqualHex
} from './security.js';

const ALLOWED_FIELDS = new Set([
  'summary', 'speaker', 'party', 'partyOther', 'location', 'saidOn', 'sourceUrl', 'attest'
]);
const MAX_FILES = 4;
const MAX_FIELDS = 12;
const MAX_PARTS = 24;

async function removeQuietly(filePath) {
  try {
    await fsp.unlink(filePath);
  } catch (error) {
    if (error.code !== 'ENOENT') console.error('Could not clean temporary upload.', error.code);
  }
}

/**
 * Streams a multipart submission into private temporary files.
 * Enforces byte ceilings while reading, never trusts file names, and checks
 * the real file signature after the final boundary is reached.
 */
export async function parseUpload(req, { tempDir, maxVideoBytes, maxImageBytes, maxRequestBytes }) {
  return new Promise((resolve, reject) => {
    const declaredLength = Number(req.headers['content-length']);
    if (!Number.isSafeInteger(declaredLength) || declaredLength <= 0) {
      reject(new HttpError(411, 'LENGTH_REQUIRED', 'A content length is required for uploads.'));
      return;
    }
    if (declaredLength > maxRequestBytes) {
      reject(new HttpError(413, 'UPLOAD_TOO_LARGE', 'This upload is larger than the archive accepts.'));
      return;
    }

    let busboy;
    try {
      busboy = Busboy({
        headers: req.headers,
        limits: {
          fileSize: maxVideoBytes,
          files: MAX_FILES,
          fields: MAX_FIELDS,
          fieldSize: 16 * 1024,
          parts: MAX_PARTS,
          headerPairs: 60
        }
      });
    } catch {
      reject(new HttpError(400, 'INVALID_UPLOAD', 'The upload could not be read.'));
      return;
    }

    const fields = Object.create(null);
    const records = [];
    const jobs = [];
    let parseError = null;

    const fail = (error) => {
      if (!parseError) parseError = error;
    };

    busboy.on('field', (name, value, info) => {
      if (parseError) return;
      if (!ALLOWED_FIELDS.has(name)) {
        fail(new HttpError(422, 'UNEXPECTED_FIELD', 'The upload includes an unexpected form field.'));
        return;
      }
      if (info.nameTruncated || info.valueTruncated) {
        fail(new HttpError(422, 'FIELD_TOO_LONG', 'One of the form fields is too long.'));
        return;
      }
      if (Object.hasOwn(fields, name)) {
        fail(new HttpError(422, 'DUPLICATE_FIELD', 'A form field was sent more than once.'));
        return;
      }
      fields[name] = value;
    });

    busboy.on('file', (name, stream, info) => {
      if (parseError) {
        stream.resume();
        return;
      }
      if (name !== 'media') {
        fail(new HttpError(422, 'UNEXPECTED_FILE', 'Files must be sent through the media field.'));
        stream.resume();
        return;
      }
      if (records.length >= MAX_FILES) {
        fail(new HttpError(422, 'TOO_MANY_FILES', 'Add one video or up to four images.'));
        stream.resume();
        return;
      }

      const declared = String(info.mimeType || '').toLowerCase();
      if (!ALLOWED_UPLOAD_MIME.has(declared)) {
        fail(new HttpError(415, 'UNSUPPORTED_MEDIA', 'Only MP4, WebM, JPEG, PNG and WebP files are accepted.'));
        stream.resume();
        return;
      }

      const maxBytes = ALLOWED_VIDEO_MIME.has(declared) ? maxVideoBytes : maxImageBytes;
      const kind = ALLOWED_VIDEO_MIME.has(declared) ? 'video' : 'image';
      const label = kind === 'video' ? 'Video' : 'Image';
      const record = {
        tempPath: path.join(tempDir, `${randomId('up', 12)}.part`),
        declared,
        kind,
        size: 0,
        head: Buffer.alloc(0),
        sha256: '',
        failed: false
      };
      records.push(record);

      let bytes = 0;
      let head = Buffer.alloc(0);
      let jobDone = false;
      const hash = crypto.createHash('sha256');
      const out = fs.createWriteStream(record.tempPath, { flags: 'wx', mode: 0o600 });

      const job = new Promise((resolveJob) => {
        const finish = (error) => {
          if (jobDone) return;
          jobDone = true;
          if (error && !record.failed) {
            record.failed = true;
            fail(error);
          }
          resolveJob();
        };

        const stopFile = (error) => {
          if (record.failed) return;
          record.failed = true;
          fail(error);
          stream.unpipe(out);
          out.destroy();
          stream.resume();
          finish();
        };

        stream.on('data', (chunk) => {
          if (record.failed) return;
          bytes += chunk.length;
          if (bytes > maxBytes) {
            stopFile(new HttpError(413, 'FILE_TOO_LARGE', `${label} exceeds the size limit.`));
            return;
          }
          if (head.length < 32) head = Buffer.concat([head, chunk.subarray(0, 32 - head.length)]);
          hash.update(chunk);
          if (!out.write(chunk)) stream.pause();
        });
        stream.on('limit', () => {
          stopFile(new HttpError(413, 'FILE_TOO_LARGE', `${label} exceeds the size limit.`));
        });
        stream.on('error', () => {
          stopFile(new HttpError(400, 'UPLOAD_INTERRUPTED', 'The upload was interrupted.'));
        });
        stream.on('end', () => {
          if (record.failed) return;
          record.size = bytes;
          record.head = head;
          record.sha256 = hash.digest('hex');
          out.end();
        });
        out.on('drain', () => {
          if (!record.failed) stream.resume();
        });
        out.on('finish', () => finish(null));
        out.on('error', () => {
          if (record.failed) {
            finish();
            return;
          }
          record.failed = true;
          fail(new HttpError(500, 'UPLOAD_STORAGE_FAILED', 'The upload could not be stored.'));
          stream.resume();
          finish();
        });
      });
      jobs.push(job);
    });

    busboy.on('filesLimit', () => fail(new HttpError(422, 'TOO_MANY_FILES', 'Add one video or up to four images.')));
    busboy.on('fieldsLimit', () => fail(new HttpError(422, 'TOO_MANY_FIELDS', 'The upload includes too many form fields.')));
    busboy.on('partsLimit', () => fail(new HttpError(413, 'TOO_MANY_PARTS', 'The upload is too complex.')));
    busboy.on('error', () => fail(new HttpError(400, 'INVALID_UPLOAD', 'The upload could not be read.')));

    req.on('aborted', () => fail(new HttpError(400, 'UPLOAD_INTERRUPTED', 'The upload was interrupted.')));
    req.on('error', () => fail(new HttpError(400, 'UPLOAD_INTERRUPTED', 'The upload was interrupted.')));

    busboy.on('close', async () => {
      await Promise.allSettled(jobs);
      try {
        if (parseError) throw parseError;
        if (records.length === 0) {
          throw new HttpError(422, 'MEDIA_REQUIRED', 'Add one video or between one and four images.');
        }

        const verified = records.map((record) => {
          if (record.failed || !record.sha256 || record.size <= 0) {
            throw new HttpError(400, 'UPLOAD_INCOMPLETE', 'One of the files did not finish uploading.');
          }
          const detected = detectMedia(record.head);
          if (!detected) {
            throw new HttpError(415, 'UNSUPPORTED_CONTENT', 'A file is not a valid MP4, WebM, JPEG, PNG or WebP.');
          }
          if (detected.mime !== record.declared) {
            throw new HttpError(415, 'MEDIA_TYPE_MISMATCH', "A file's content does not match the type it claims to be.");
          }
          if (detected.kind !== record.kind) {
            throw new HttpError(415, 'UNSUPPORTED_CONTENT', 'A file is not a supported image or video.');
          }
          return { ...record, ...detected };
        });

        const kinds = new Set(verified.map((item) => item.kind));
        if (kinds.size > 1) {
          throw new HttpError(422, 'MIXED_MEDIA', 'Upload either one video or up to four images, not both.');
        }
        if (verified[0].kind === 'video' && verified.length !== 1) {
          throw new HttpError(422, 'TOO_MANY_VIDEOS', 'Upload one video per statement.');
        }

        resolve({
          fields,
          files: verified.map((item) => ({
            tempPath: item.tempPath,
            kind: item.kind,
            mime: item.mime,
            ext: item.ext,
            size: item.size,
            sha256: item.sha256
          }))
        });
      } catch (error) {
        await Promise.all(records.map((record) => removeQuietly(record.tempPath)));
        reject(error instanceof HttpError ? error : new HttpError(500, 'UPLOAD_FAILED', 'The upload could not be processed.'));
      }
    });

    req.pipe(busboy);
  });
}

export async function removeTemporaryFiles(files) {
  await Promise.all(files.map((file) => removeQuietly(file.tempPath)));
}

export async function removeStoredFiles(filePathList) {
  await Promise.all(filePathList.map((filePath) => removeQuietly(filePath)));
}

export async function hashFile(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const input = fs.createReadStream(filePath);
    input.on('error', reject);
    input.on('data', (chunk) => hash.update(chunk));
    input.on('end', () => resolve(hash.digest('hex')));
  });
}

export async function verifyFile(filePath, expectedSha, expectedSize) {
  try {
    const info = await fsp.stat(filePath);
    if (!info.isFile() || info.size !== expectedSize) return false;
    const actual = await hashFile(filePath);
    return safeEqualHex(actual, expectedSha);
  } catch {
    return false;
  }
}

export { ALLOWED_IMAGE_MIME };
