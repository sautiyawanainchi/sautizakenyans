import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import {
  HttpError,
  PARTIES,
  RateLimiter,
  randomId,
  randomToken,
  safeEqual,
  safeEqualHex,
  sanitizeText,
  validateStatementFields
} from './security.js';
import { createRepository } from './db.js';
import { parseUpload, removeTemporaryFiles, removeStoredFiles, verifyFile } from './uploads.js';

const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const MAX_SESSIONS = 200;
const SESSION_COOKIE = 'sauti_session';
const STATEMENT_ID = /^st_[a-f0-9]{24}$/;
const MEDIA_ID = /^md_[a-f0-9]{24}$/;
const MEDIA_POSTER_PATH = /^\/api\/media\/(md_[a-f0-9]{24})\/poster$/;
const PARTY_SLUGS = new Set(PARTIES.map((party) => party.slug));

const STATIC_ROUTES = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/index.html', ['index.html', 'text/html; charset=utf-8']],
  ['/styles.css', ['styles.css', 'text/css; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
  ['/favicon.svg', ['favicon.svg', 'image/svg+xml']],
  ['/fonts/fraunces.woff2', ['fonts/fraunces.woff2', 'font/woff2']],
  ['/fonts/frauncesitalic.woff2', ['fonts/frauncesitalic.woff2', 'font/woff2']],
  ['/fonts/manrope.woff2', ['fonts/manrope.woff2', 'font/woff2']],
  ['/fonts/OFL.txt', ['fonts/OFL.txt', 'text/plain; charset=utf-8']]
]);

const PAGE_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data: blob:",
  "media-src 'self'",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'"
].join('; ');

const MEDIA_CSP = "default-src 'none'; sandbox";

function sendJson(res, status, payload, extraHeaders = {}) {
  const body = Buffer.from(JSON.stringify(payload));
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': body.length,
    'Cache-Control': 'no-store',
    ...extraHeaders
  });
  if (res.req.method === 'HEAD') res.end();
  else res.end(body);
}

function sendError(res, status, code, message, extraHeaders = {}) {
  sendJson(res, status, { error: { code, message } }, extraHeaders);
}

function sendText(res, status, text, extraHeaders = {}) {
  const body = Buffer.from(text);
  res.writeHead(status, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Length': body.length,
    'Cache-Control': 'no-store',
    ...extraHeaders
  });
  if (res.req.method === 'HEAD') res.end();
  else res.end(body);
}

function parseCookies(header) {
  const result = Object.create(null);
  if (typeof header !== 'string' || header.length > 8192) return result;
  for (const part of header.split(';')) {
    const separator = part.indexOf('=');
    if (separator < 1) continue;
    const key = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    if (!Object.hasOwn(result, key)) result[key] = value;
  }
  return result;
}

function readJsonBody(req, maxBytes = 8 * 1024) {
  return new Promise((resolve, reject) => {
    const contentType = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
    if (contentType !== 'application/json') {
      reject(new HttpError(415, 'JSON_REQUIRED', 'Send this request as JSON.'));
      return;
    }
    const declared = Number(req.headers['content-length']);
    if (Number.isFinite(declared) && declared > maxBytes) {
      reject(new HttpError(413, 'BODY_TOO_LARGE', 'The request body is too large.'));
      return;
    }
    const chunks = [];
    let total = 0;
    let settled = false;
    req.on('data', (chunk) => {
      if (settled) return;
      total += chunk.length;
      if (total > maxBytes) {
        settled = true;
        reject(new HttpError(413, 'BODY_TOO_LARGE', 'The request body is too large.'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (settled) return;
      settled = true;
      if (total === 0) {
        reject(new HttpError(400, 'EMPTY_BODY', 'A JSON body is required.'));
        return;
      }
      try {
        const value = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (!value || typeof value !== 'object' || Array.isArray(value)) {
          reject(new HttpError(400, 'INVALID_JSON', 'The JSON body must be an object.'));
          return;
        }
        resolve(value);
      } catch {
        reject(new HttpError(400, 'INVALID_JSON', 'The JSON body could not be read.'));
      }
    });
    req.on('aborted', () => {
      if (settled) return;
      settled = true;
      reject(new HttpError(400, 'REQUEST_ABORTED', 'The request was interrupted.'));
    });
    req.on('error', () => {
      if (settled) return;
      settled = true;
      reject(new HttpError(400, 'REQUEST_ABORTED', 'The request was interrupted.'));
    });
  });
}

function requestIsSameOrigin(req) {
  const origin = req.headers.origin;
  if (origin !== undefined) {
    if (typeof origin !== 'string' || origin === 'null') return false;
    try {
      const parsed = new URL(origin);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
      return parsed.host === req.headers.host;
    } catch {
      return false;
    }
  }
  const site = req.headers['sec-fetch-site'];
  if (site && site !== 'same-origin' && site !== 'none') return false;
  return true;
}

function parseRange(header, size) {
  if (typeof header !== 'string') return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match) return { invalid: true };
  const [, startText, endText] = match;
  if (!startText && !endText) return { invalid: true };
  if (!startText) {
    const suffix = Number(endText);
    if (!Number.isSafeInteger(suffix) || suffix <= 0) return { invalid: true };
    return { start: Math.max(0, size - suffix), end: size - 1 };
  }
  const start = Number(startText);
  if (!Number.isSafeInteger(start) || start < 0 || start >= size) return { invalid: true };
  let end = endText ? Number(endText) : size - 1;
  if (!Number.isSafeInteger(end) || end < start) return { invalid: true };
  if (end >= size) end = size - 1;
  return { start, end };
}

function publicIntegrity(chain) {
  return { ok: chain.ok, records: chain.records };
}

export function createApp(config) {
  const repo = createRepository({ dataDir: config.dataDir, appSecret: config.appSecret });
  const sessions = new Map();
  const loginLimiter = new RateLimiter();
  const uploadLimiter = new RateLimiter();
  const listLimiter = new RateLimiter();
  const integrityLimiter = new RateLimiter();
  const mediaLimiter = new RateLimiter();
  const mediaIntegrityCache = new Map();

  const sweep = setInterval(() => {
    const now = Date.now();
    for (const [token, session] of sessions) {
      if (session.expiresAt <= now) sessions.delete(token);
    }
    loginLimiter.prune(now);
    uploadLimiter.prune(now);
    listLimiter.prune(now);
    integrityLimiter.prune(now);
    mediaLimiter.prune(now);
  }, 10 * 60 * 1000);
  sweep.unref();

  function clientIp(req) {
    return req.socket.remoteAddress || 'unknown';
  }

  function isSecureRequest(req) {
    return Boolean(req.socket.encrypted) || config.secureCookies;
  }

  function currentSession(req) {
    const cookies = parseCookies(req.headers.cookie);
    const token = cookies[SESSION_COOKIE];
    if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
    const session = sessions.get(token);
    if (!session) return null;
    if (session.expiresAt <= Date.now()) {
      sessions.delete(token);
      return null;
    }
    return { token, ...session };
  }

  function cookieHeader(req, token, maxAgeSeconds) {
    const parts = [
      `${SESSION_COOKIE}=${token}`,
      'Path=/',
      'HttpOnly',
      'SameSite=Strict',
      `Max-Age=${maxAgeSeconds}`
    ];
    if (isSecureRequest(req)) parts.push('Secure');
    return parts.join('; ');
  }

  function issueSession(req, res) {
    const now = Date.now();
    for (const [token, session] of sessions) {
      if (session.expiresAt <= now) sessions.delete(token);
    }
    while (sessions.size >= MAX_SESSIONS) {
      const oldest = sessions.keys().next().value;
      if (oldest === undefined) break;
      sessions.delete(oldest);
    }
    const token = randomToken(32);
    const session = { csrf: randomToken(32), expiresAt: now + SESSION_TTL_MS };
    sessions.set(token, session);
    res.setHeader('Set-Cookie', cookieHeader(req, token, Math.floor(SESSION_TTL_MS / 1000)));
    return session;
  }

  function requireSession(req, res) {
    const session = currentSession(req);
    if (!session) {
      sendError(res, 401, 'AUTH_REQUIRED', 'Sign in to the upload desk first.', { Connection: 'close' });
      return null;
    }
    const supplied = req.headers['x-csrf-token'];
    if (typeof supplied !== 'string' || !safeEqual(supplied, session.csrf)) {
      sendError(res, 403, 'CSRF_FAILED', 'The security token for this session is missing or invalid.');
      return null;
    }
    return session;
  }

  function enforceLimit(req, res, limiter, limit, windowMs, message) {
    const result = limiter.consume(clientIp(req), limit, windowMs);
    if (!result.allowed) {
      sendError(res, 429, 'RATE_LIMITED', message, { 'Retry-After': String(result.retryAfter) });
      return false;
    }
    return true;
  }

  async function handleStatic(req, res, pathname) {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      sendText(res, 405, 'Method not allowed.', { Allow: 'GET, HEAD' });
      return;
    }
    const entry = STATIC_ROUTES.get(pathname);
    if (!entry) {
      sendText(res, 404, 'Not found.');
      return;
    }
    const [fileName, mime] = entry;
    let body;
    try {
      body = await fsp.readFile(path.join(config.publicDir, fileName));
    } catch (error) {
      if (error.code === 'ENOENT') {
        sendText(res, 404, 'Not found.');
        return;
      }
      throw error;
    }
    res.writeHead(200, {
      'Content-Type': mime,
      'Content-Length': body.length,
      'Cache-Control': 'no-cache'
    });
    if (req.method === 'HEAD') res.end();
    else res.end(body);
  }

  function parseListQuery(url) {
    const rawQ = url.searchParams.get('q') || '';
    const q = rawQ.trim()
      ? sanitizeText(rawQ, { maxLength: 100, field: 'q', label: 'Search' })
      : '';
    const party = url.searchParams.get('party') || '';
    if (party && !PARTY_SLUGS.has(party)) {
      throw new HttpError(422, 'INVALID_PARTY', 'That political affiliation filter is not recognised.', 'party');
    }
    const type = url.searchParams.get('type') || '';
    if (type && type !== 'video' && type !== 'image') {
      throw new HttpError(422, 'INVALID_TYPE', 'Choose video or image media.', 'type');
    }
    const sort = url.searchParams.get('sort') || 'newest';
    if (sort !== 'newest' && sort !== 'oldest') {
      throw new HttpError(422, 'INVALID_SORT', 'Choose newest or oldest first.', 'sort');
    }
    const limitRaw = url.searchParams.get('limit');
    const offsetRaw = url.searchParams.get('offset');
    const limit = limitRaw === null ? 9 : Number(limitRaw);
    const offset = offsetRaw === null ? 0 : Number(offsetRaw);
    if (!Number.isInteger(limit) || limit < 1 || limit > 24) {
      throw new HttpError(422, 'INVALID_LIMIT', 'Limit must be between 1 and 24.', 'limit');
    }
    if (!Number.isInteger(offset) || offset < 0 || offset > 100000) {
      throw new HttpError(422, 'INVALID_OFFSET', 'Offset is invalid.', 'offset');
    }
    return { q, party, type, sort, limit, offset };
  }

  async function handleList(req, res, url) {
    if (!enforceLimit(req, res, listLimiter, 600, 60 * 1000, 'Too many archive requests. Please wait a moment.')) return;
    const query = parseListQuery(url);
    const result = repo.listStatements(query);
    sendJson(res, 200, {
      ...result,
      stats: repo.stats(),
      integrity: publicIntegrity(repo.verifyChain())
    });
  }

  function handleGetStatement(req, res, id) {
    if (!STATEMENT_ID.test(id)) {
      sendError(res, 404, 'NOT_FOUND', 'That statement is not in the archive.');
      return;
    }
    const item = repo.getStatement(id);
    if (!item) {
      sendError(res, 404, 'NOT_FOUND', 'That statement is not in the archive.');
      return;
    }
    sendJson(res, 200, { item });
  }

  async function handleCreate(req, res) {
    if (!requestIsSameOrigin(req)) {
      req.resume();
      sendError(res, 403, 'ORIGIN_REJECTED', 'This request did not come from the archive.', { Connection: 'close' });
      return;
    }
    const session = requireSession(req, res);
    if (!session) {
      req.resume();
      return;
    }
    if (!enforceLimit(req, res, uploadLimiter, 30, 60 * 60 * 1000, 'The upload desk has received too many submissions. Try again later.')) {
      req.resume();
      return;
    }
    const contentType = String(req.headers['content-type'] || '').toLowerCase();
    if (!contentType.startsWith('multipart/form-data;')) {
      req.resume();
      sendError(res, 415, 'MULTIPART_REQUIRED', 'Upload the statement as a multipart form.');
      return;
    }

    let parsed;
    try {
      parsed = await parseUpload(req, {
        tempDir: repo.tempDir,
        maxVideoBytes: config.maxVideoBytes,
        maxImageBytes: config.maxImageBytes,
        maxRequestBytes: config.maxRequestBytes
      });
    } catch (error) {
      throw error;
    }

    const files = parsed.files;
    const movedPaths = [];
    let stored = false;
    try {
      const fields = validateStatementFields(parsed.fields);
      const prepared = [];
      for (const file of files) {
        const diskName = `${randomId('file', 16)}.${file.ext}`;
        const finalPath = path.join(repo.uploadsDir, diskName);
        await fsp.rename(file.tempPath, finalPath);
        movedPaths.push(finalPath);
        prepared.push({
          kind: file.kind,
          mime: file.mime,
          ext: file.ext,
          size: file.size,
          sha256: file.sha256,
          diskName
        });
      }
      const item = repo.insertStatement(fields, prepared);
      stored = true;
      sendJson(res, 201, { item }, { Location: `/api/statements/${item.id}` });
    } finally {
      if (!stored && movedPaths.length) await removeStoredFiles(movedPaths);
      await removeTemporaryFiles(files);
    }
  }

  async function handleIntegrity(req, res) {
    if (!enforceLimit(req, res, integrityLimiter, 60, 60 * 1000, 'Too many integrity checks. Please wait a moment.')) return;
    const chain = repo.verifyChain();
    let filesOk = true;
    let filesChecked = 0;
    for (const item of repo.allMedia()) {
      filesChecked += 1;
      const intact = await verifyFile(
        path.join(repo.uploadsDir, item.diskName),
        item.sha256,
        item.size
      );
      if (!intact) filesOk = false;
      if (item.posterName) {
        filesChecked += 1;
        const posterIntact = await verifyFile(
          path.join(repo.uploadsDir, item.posterName),
          item.posterSha256,
          item.posterSize
        );
        if (!posterIntact) filesOk = false;
      }
    }
    sendJson(res, 200, {
      ok: chain.ok && filesOk,
      records: chain.records,
      filesChecked,
      checkedAt: new Date().toISOString()
    });
  }

  async function isMediaIntact(item) {
    let info;
    try {
      info = await fsp.stat(path.join(repo.uploadsDir, item.diskName));
    } catch {
      return false;
    }
    if (!info.isFile()) return false;
    const stamp = `${info.size}:${info.mtimeMs}:${info.ctimeMs}:${info.ino}`;
    const cached = mediaIntegrityCache.get(item.id);
    if (cached && cached.stamp === stamp) return cached.ok;
    const ok = await verifyFile(path.join(repo.uploadsDir, item.diskName), item.sha256, item.size);
    if (mediaIntegrityCache.size > 600) mediaIntegrityCache.clear();
    mediaIntegrityCache.set(item.id, { stamp, ok });
    return ok;
  }

  async function handleMedia(req, res, id) {
    if (!enforceLimit(req, res, mediaLimiter, 1800, 60 * 1000, 'Too many media requests.')) return;
    if (!MEDIA_ID.test(id)) {
      sendError(res, 404, 'NOT_FOUND', 'That media item is not in the archive.');
      return;
    }
    const item = repo.getMedia(id);
    if (!item) {
      sendError(res, 404, 'NOT_FOUND', 'That media item is not in the archive.');
      return;
    }
    if (!(await isMediaIntact(item))) {
      sendError(res, 409, 'MEDIA_INTEGRITY_FAILED', 'This stored file failed its integrity check and was not served.');
      return;
    }

    const filePath = path.join(repo.uploadsDir, item.diskName);
    const size = item.size;
    const etag = `"${item.sha256}"`;
    const rangeHeader = req.headers.range;
    const range = parseRange(rangeHeader, size);

    if (range && range.invalid) {
      res.writeHead(416, {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Range': `bytes */${size}`,
        'Cache-Control': 'no-store'
      });
      res.end(JSON.stringify({ error: { code: 'RANGE_NOT_SATISFIABLE', message: 'The requested byte range is invalid.' } }));
      return;
    }

    if (!range && req.headers['if-none-match'] === etag) {
      res.writeHead(304, { ETag: etag, 'Cache-Control': 'public, max-age=3600' });
      res.end();
      return;
    }

    const start = range ? range.start : 0;
    const end = range ? range.end : size - 1;
    const headers = {
      'Content-Type': item.mime,
      'Content-Length': end - start + 1,
      'Content-Disposition': `inline; filename="sauti.${item.ext}"`,
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'public, max-age=3600',
      'ETag': etag,
      'Content-Security-Policy': MEDIA_CSP,
      'Cross-Origin-Resource-Policy': 'same-origin',
      'X-Content-Type-Options': 'nosniff'
    };
    if (range) headers['Content-Range'] = `bytes ${start}-${end}/${size}`;
    res.writeHead(range ? 206 : 200, headers);
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    const stream = fs.createReadStream(filePath, { start, end });
    stream.on('error', () => {
      if (!res.headersSent) sendError(res, 500, 'MEDIA_READ_FAILED', 'The media could not be read.');
      else res.destroy();
    });
    stream.pipe(res);
  }

  async function handleMediaPoster(req, res, id) {
    if (!enforceLimit(req, res, mediaLimiter, 1800, 60 * 1000, 'Too many media requests.')) return;
    const item = repo.getMedia(id);
    if (!item || item.kind !== 'video' || !item.posterName || !item.posterSha256 || !item.posterSize) {
      sendError(res, 404, 'NOT_FOUND', 'That video has no archive poster.');
      return;
    }
    const posterPath = path.join(repo.uploadsDir, item.posterName);
    if (!(await verifyFile(posterPath, item.posterSha256, item.posterSize))) {
      sendError(res, 409, 'MEDIA_INTEGRITY_FAILED', 'The archive poster failed its integrity check and was not served.');
      return;
    }
    const etag = `"${item.posterSha256}"`;
    if (req.headers['if-none-match'] === etag) {
      res.writeHead(304, { ETag: etag, 'Cache-Control': 'public, max-age=3600' });
      res.end();
      return;
    }
    res.writeHead(200, {
      'Content-Type': 'image/jpeg',
      'Content-Length': item.posterSize,
      'Content-Disposition': 'inline; filename="sauti.poster.jpg"',
      'Cache-Control': 'public, max-age=3600',
      'ETag': etag,
      'Content-Security-Policy': MEDIA_CSP,
      'Cross-Origin-Resource-Policy': 'same-origin',
      'X-Content-Type-Options': 'nosniff'
    });
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    const stream = fs.createReadStream(posterPath);
    stream.on('error', () => {
      if (!res.headersSent) sendError(res, 500, 'MEDIA_READ_FAILED', 'The archive poster could not be read.');
      else res.destroy();
    });
    stream.pipe(res);
  }

  async function handleRequest(req, res, requestId) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader('Content-Security-Policy', PAGE_CSP);
    res.setHeader('X-Request-Id', requestId);
    if (config.secureCookies) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }

    const method = req.method || 'GET';
    if (method !== 'GET' && method !== 'HEAD' && method !== 'POST' && method !== 'DELETE') {
      req.resume();
      sendError(res, 405, 'METHOD_NOT_ALLOWED', 'That method is not supported.', { Allow: 'GET, HEAD, POST, DELETE' });
      return;
    }
    if (typeof req.url !== 'string' || req.url.length > 4096) {
      req.resume();
      sendError(res, 414, 'URI_TOO_LONG', 'The request address is too long.');
      return;
    }
    let url;
    try {
      url = new URL(req.url, 'http://archive.local');
    } catch {
      req.resume();
      sendError(res, 400, 'BAD_REQUEST', 'The request address is invalid.');
      return;
    }
    const pathname = url.pathname;

    if (pathname === '/api/session') {
      if (method === 'GET' || method === 'HEAD') {
        const session = currentSession(req);
        sendJson(res, 200, session
          ? { authenticated: true, csrf: session.csrf, expiresAt: new Date(session.expiresAt).toISOString() }
          : { authenticated: false });
        return;
      }
      if (method === 'POST') {
        if (!requestIsSameOrigin(req)) {
          req.resume();
          sendError(res, 403, 'ORIGIN_REJECTED', 'This request did not come from the archive.', { Connection: 'close' });
          return;
        }
        const body = await readJsonBody(req);
        const limited = loginLimiter.consume(clientIp(req), 6, 10 * 60 * 1000);
        if (!limited.allowed) {
          req.resume();
          sendError(res, 429, 'RATE_LIMITED', 'Too many access attempts. Try again in a few minutes.', { 'Retry-After': String(limited.retryAfter), Connection: 'close' });
          return;
        }
        const suppliedKey = typeof body.key === 'string' ? body.key : '';
        if (suppliedKey.length < 1 || suppliedKey.length > 512 || !safeEqual(suppliedKey, config.adminKey)) {
          sendError(res, 401, 'INVALID_KEY', 'That access key is not correct.');
          return;
        }
        loginLimiter.reset(clientIp(req));
        const session = issueSession(req, res);
        sendJson(res, 200, {
          authenticated: true,
          csrf: session.csrf,
          expiresAt: new Date(session.expiresAt).toISOString()
        });
        return;
      }
      if (method === 'DELETE') {
        if (!requestIsSameOrigin(req)) {
          req.resume();
          sendError(res, 403, 'ORIGIN_REJECTED', 'This request did not come from the archive.');
          return;
        }
        const session = requireSession(req, res);
        if (!session) return;
        sessions.delete(session.token);
        res.setHeader('Set-Cookie', cookieHeader(req, '', 0));
        res.writeHead(204);
        res.end();
        return;
      }
      sendError(res, 405, 'METHOD_NOT_ALLOWED', 'That method is not supported.', { Allow: 'GET, POST, DELETE' });
      return;
    }

    if (pathname === '/api/statements') {
      if (method === 'GET' || method === 'HEAD') {
        await handleList(req, res, url);
        return;
      }
      if (method === 'POST') {
        await handleCreate(req, res);
        return;
      }
      sendError(res, 405, 'METHOD_NOT_ALLOWED', 'That method is not supported.', { Allow: 'GET, POST' });
      return;
    }

    if (pathname.startsWith('/api/statements/')) {
      const id = pathname.slice('/api/statements/'.length);
      if (method === 'GET' || method === 'HEAD') {
        handleGetStatement(req, res, id);
        return;
      }
      sendError(res, 405, 'METHOD_NOT_ALLOWED', 'Records cannot be changed after publication.', { Allow: 'GET' });
      return;
    }

    if (pathname === '/api/integrity') {
      if (method !== 'GET' && method !== 'HEAD') {
        sendError(res, 405, 'METHOD_NOT_ALLOWED', 'That method is not supported.', { Allow: 'GET' });
        return;
      }
      await handleIntegrity(req, res);
      return;
    }

    const posterMatch = MEDIA_POSTER_PATH.exec(pathname);
    if (posterMatch) {
      if (method !== 'GET' && method !== 'HEAD') {
        sendError(res, 405, 'METHOD_NOT_ALLOWED', 'That method is not supported.', { Allow: 'GET, HEAD' });
        return;
      }
      await handleMediaPoster(req, res, posterMatch[1]);
      return;
    }

    if (pathname.startsWith('/api/media/')) {
      const id = pathname.slice('/api/media/'.length);
      if (method !== 'GET' && method !== 'HEAD') {
        sendError(res, 405, 'METHOD_NOT_ALLOWED', 'That method is not supported.', { Allow: 'GET, HEAD' });
        return;
      }
      await handleMedia(req, res, id);
      return;
    }

    if (pathname.startsWith('/api/')) {
      sendError(res, 404, 'NOT_FOUND', 'That endpoint does not exist.');
      return;
    }

    await handleStatic(req, res, pathname);
  }

  const server = http.createServer((req, res) => {
    const requestId = randomId('req', 8);
    handleRequest(req, res, requestId).catch((error) => {
      if (res.headersSent) {
        res.destroy();
        return;
      }
      if (error instanceof HttpError) {
        const headers = {};
        if (error.status === 413) headers.Connection = 'close';
        sendError(res, error.status, error.code, error.message, headers);
        return;
      }
      console.error(`[${requestId}] Request failed:`, error);
      sendError(res, 500, 'INTERNAL_ERROR', 'Something went wrong on the archive server.');
    });
  });
  server.requestTimeout = 120 * 1000;
  server.headersTimeout = 15 * 1000;
  server.keepAliveTimeout = 5000;
  server.maxHeadersCount = 64;

  return {
    server,
    repo,
    config,
    sessions,
    close: async () => {
      clearInterval(sweep);
      await new Promise((resolve) => server.close(() => resolve()));
      repo.close();
    }
  };
}
