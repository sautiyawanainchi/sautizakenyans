import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function loadEnvFile(filePath = path.join(ROOT_DIR, '.env')) {
  if (!fs.existsSync(filePath)) return false;
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const separator = trimmed.indexOf('=');
    if (separator < 1) continue;
    const key = trimmed.slice(0, separator).trim();
    if (!/^[A-Z_][A-Z0-9_]*$/.test(key)) continue;
    let value = trimmed.slice(separator + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
  return true;
}

function parseBoolean(value, fallback, name) {
  if (value === undefined || value === null || String(value).trim() === '') return fallback;
  const text = String(value).trim().toLowerCase();
  if (text === 'true' || text === '1' || text === 'yes') return true;
  if (text === 'false' || text === '0' || text === 'no') return false;
  throw new Error(`${name} must be true or false.`);
}

function parseNumber(value, fallback, name, min, max) {
  if (value === undefined || value === null || String(value).trim() === '') return fallback;
  const number = Number(value);
  if (!Number.isFinite(number) || number < min || number > max) {
    throw new Error(`${name} must be a number between ${min} and ${max}.`);
  }
  return number;
}

function parseGithubUrl(value) {
  const raw = String(value || '').trim().replace(/\/+$/, '');
  if (!raw) return '';
  if (!/^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(raw)) {
    throw new Error('GITHUB_REPO_URL must look like https://github.com/owner/repository.');
  }
  return raw;
}

export function readConfig(env = process.env, rootDir = ROOT_DIR) {
  const appSecret = String(env.APP_SECRET || '');
  if (appSecret.length < 32) {
    throw new Error('APP_SECRET must be at least 32 characters. Add a strong random value to .env.');
  }
  const databaseUrl = String(env.DATABASE_URL || '');
  const prismaDatabaseUrl = String(env.PRISMA_DATABASE_URL || '');
  const blobReadWriteToken = String(env.BLOB_READ_WRITE_TOKEN || '');
  const archiveAdminToken = String(env.ARCHIVE_ADMIN_TOKEN || '');
  if (archiveAdminToken && archiveAdminToken.length < 32) {
    throw new Error('ARCHIVE_ADMIN_TOKEN must be at least 32 characters when set.');
  }
  const port = Number(env.PORT || 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be a number between 1 and 65535.');
  }
  const host = String(env.HOST || '127.0.0.1');
  const onVercel = String(env.VERCEL || '').trim() !== '' && String(env.VERCEL).trim() !== '0';
  if (onVercel && !databaseUrl) {
    throw new Error('DATABASE_URL is required on Vercel. Connect the project to Prisma Postgres.');
  }
  if (onVercel && !prismaDatabaseUrl) {
    throw new Error('PRISMA_DATABASE_URL is required on Vercel for direct schema migrations.');
  }
  if (onVercel && !blobReadWriteToken) {
    throw new Error('BLOB_READ_WRITE_TOKEN is required on Vercel for persistent private media storage.');
  }
  const trustProxy = parseBoolean(env.TRUST_PROXY, onVercel, 'TRUST_PROXY');
  const hsts = parseBoolean(env.ENABLE_HSTS, onVercel, 'ENABLE_HSTS');

  const defaultVideoMb = onVercel ? 4 : 80;
  const defaultImageMb = onVercel ? 4 : 8;
  const maxVideoMb = parseNumber(env.MAX_VIDEO_MB, defaultVideoMb, 'MAX_VIDEO_MB', 0.1, 1024);
  const maxImageMb = parseNumber(env.MAX_IMAGE_MB, defaultImageMb, 'MAX_IMAGE_MB', 0.1, 1024);
  const defaultRequestMb = onVercel && env.MAX_VIDEO_MB === undefined ? 4.5 : maxVideoMb + 4;
  const maxRequestMb = parseNumber(env.MAX_REQUEST_MB, defaultRequestMb, 'MAX_REQUEST_MB', 0.1, 1100);

  const rawDataDir = String(env.DATA_DIR || (onVercel ? '/tmp/sauti' : './data')).trim();
  let dataDir = path.isAbsolute(rawDataDir) ? path.normalize(rawDataDir) : path.resolve(rootDir, rawDataDir);
  if (onVercel && dataDir !== '/tmp' && !dataDir.startsWith('/tmp/')) {
    dataDir = path.join('/tmp', path.basename(dataDir) || 'sauti');
  }

  const uploadLimitPerHour = Math.trunc(
    parseNumber(env.UPLOAD_LIMIT_PER_HOUR, 30, 'UPLOAD_LIMIT_PER_HOUR', 1, 1000)
  );

  return {
    rootDir,
    host,
    port,
    appSecret,
    databaseUrl,
    prismaDatabaseUrl,
    blobReadWriteToken,
    archiveAdminToken,
    dataDir,
    publicDir: path.join(rootDir, 'public'),
    templatePath: path.join(rootDir, 'views', 'index.html'),
    vercel: onVercel,
    trustProxy,
    hsts,
    autoSeed: parseBoolean(env.AUTO_SEED, false, 'AUTO_SEED'),
    githubUrl: parseGithubUrl(env.GITHUB_REPO_URL),
    uploadLimitPerHour,
    maxVideoBytes: Math.round(maxVideoMb * 1024 * 1024),
    maxImageBytes: Math.round(maxImageMb * 1024 * 1024),
    maxRequestBytes: Math.floor(maxRequestMb * 1024 * 1024)
  };
}
