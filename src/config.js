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

export function readConfig(env = process.env, rootDir = ROOT_DIR) {
  const adminKey = String(env.ADMIN_KEY || '');
  const appSecret = String(env.APP_SECRET || '');
  if (adminKey.length < 16) {
    throw new Error('ADMIN_KEY must be at least 16 characters. Add a strong random value to .env.');
  }
  if (appSecret.length < 32) {
    throw new Error('APP_SECRET must be at least 32 characters. Add a strong random value to .env.');
  }
  const port = Number(env.PORT || 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be a number between 1 and 65535.');
  }
  const host = String(env.HOST || '127.0.0.1');
  const dataDir = path.resolve(rootDir, String(env.DATA_DIR || './data'));
  const maxVideoBytes = 80 * 1024 * 1024;
  const maxImageBytes = 8 * 1024 * 1024;
  return {
    rootDir,
    host,
    port,
    adminKey,
    appSecret,
    dataDir,
    publicDir: path.join(rootDir, 'public'),
    maxVideoBytes,
    maxImageBytes,
    maxRequestBytes: 84 * 1024 * 1024,
    secureCookies: String(env.SECURE_COOKIES || '').toLowerCase() === 'true'
  };
}
