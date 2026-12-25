import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import net from 'node:net';
import crypto from 'node:crypto';
import {
  HttpError,
  PARTIES,
  RateLimiter,
  randomId,
  safeEqualHex,
  sanitizeText,
  validateStatementFields
} from './security.js';
import { PARTY_REGISTER, publicParty } from './parties.js';
import { createRepository } from './db.js';
import { createMediaStorage } from './mediaStorage.js';
import { parseUpload, removeTemporaryFiles, verifyFile } from './uploads.js';

const STATEMENT_ID = /^st_[a-f0-9]{24}$/;
const MEDIA_ID = /^md_[a-f0-9]{24}$/;
const MEDIA_POSTER_PATH = /^\/api\/media\/(md_[a-f0-9]{24})\/poster$/;
const ADMIN_ARCHIVE_PATH = /^\/api\/admin\/statements\/(st_[a-f0-9]{24})\/archive$/;
const PARTY_SLUGS = new Set(PARTIES.map((party) => party.slug));
const ARCHIVE_NOTICE = 'This information could not be verified.';
const DOCUMENT_ROUTES = new Set(['/', '/index.html']);
const PREVIEW_MARKER = '<!--PREVIEW_META-->';
const DEFAULT_SITE_TITLE = 'Sauti ya Wananchi | What they said, on the record';
const DEFAULT_SITE_DESCRIPTION = 'A secure public archive of statements by Kenyan leaders, from the Gen Z protests of June 2024 to today. Sourced, searchable and sealed against tampering.';
const DEFAULT_PREVIEW_IMAGE_PATH = '/og-default.jpg';
const PREVIEW_DESCRIPTION_LIMIT = 200;

const STATIC_ROUTES = new Map([
  ['/styles.css', ['styles.css', 'text/css; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
  ['/favicon.svg', ['favicon.svg', 'image/svg+xml']],
  ['/og-default.jpg', ['og-default.jpg', 'image/jpeg']],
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

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

function collapsePreviewText(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function truncatePreviewText(value, maxLength) {
  const characters = Array.from(collapsePreviewText(value));
  if (characters.length <= maxLength) return characters.join('');
  return `${characters.slice(0, maxLength - 1).join('').trimEnd()}…`;
}

function firstHeaderValue(value) {
  if (typeof value !== 'string') return '';
  return value.split(',')[0].trim();
}

function requestOrigin(req, trustProxy) {
  let host = trustProxy ? firstHeaderValue(req.headers['x-forwarded-host']) : '';
  if (!host && typeof req.headers.host === 'string') host = req.headers.host.trim();
  if (!/^(?:[A-Za-z0-9.-]+|\[[0-9A-Fa-f:.]+\])(?::\d{1,5})?$/.test(host)) host = 'localhost';
  let protocol = trustProxy ? firstHeaderValue(req.headers['x-forwarded-proto']).toLowerCase() : '';
  if (protocol !== 'http' && protocol !== 'https') {
    protocol = req.socket && req.socket.encrypted ? 'https' : 'http';
  }
  return `${protocol}://${host}`;
}

function statementPreviewImage(item, origin) {
  for (const media of item.media || []) {
    if (media.kind === 'image' && typeof media.url === 'string' && media.url.startsWith('/api/media/')) {
      return `${origin}${media.url}`;
    }
    if (media.kind === 'video' && typeof media.posterUrl === 'string' && media.posterUrl.startsWith('/api/media/')) {
      return `${origin}${media.posterUrl}`;
    }
  }
  return `${origin}${DEFAULT_PREVIEW_IMAGE_PATH}`;
}

function renderPreviewMeta(preview) {
  const tags = [
    `<title>${escapeHtml(preview.title)}</title>`,
    `<meta name="description" content="${escapeHtml(preview.description)}">`,
    `<link rel="canonical" href="${escapeHtml(preview.canonicalUrl)}">`,
    `<meta property="og:type" content="${escapeHtml(preview.type)}">`,
    '<meta property="og:site_name" content="Sauti ya Wananchi">',
    `<meta property="og:title" content="${escapeHtml(preview.title)}">`,
    `<meta property="og:description" content="${escapeHtml(preview.description)}">`,
    `<meta property="og:url" content="${escapeHtml(preview.canonicalUrl)}">`,
    `<meta property="og:image" content="${escapeHtml(preview.imageUrl)}">`,
    `<meta property="og:image:alt" content="${escapeHtml(preview.imageAlt)}">`,
    '<meta name="twitter:card" content="summary_large_image">',
    `<meta name="twitter:title" content="${escapeHtml(preview.title)}">`,
    `<meta name="twitter:description" content="${escapeHtml(preview.description)}">`,
    `<meta name="twitter:image" content="${escapeHtml(preview.imageUrl)}">`,
    `<meta name="twitter:image:alt" content="${escapeHtml(preview.imageAlt)}">`
  ];
  return tags.map((tag) => `  ${tag}`).join('\n');
}

function sendJson(res, status, payload, extraHeaders = {}) {
  const body = Buffer.from(JSON.stringify(payload));
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': body.length,
    'Cache-Control': 'no-store',
    ...extraHeaders
  });
  if (res.req && res.req.method === 'HEAD') res.end();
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
  if (res.req && res.req.method === 'HEAD') res.end();
  else res.end(body);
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

function normalizeAddress(address) {
  if (typeof address !== 'string') return 'unknown';
  let value = address.trim();
  if (value.startsWith('::ffff:') && net.isIPv4(value.slice(7))) value = value.slice(7);
  return net.isIP(value) ? value : 'unknown';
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

function hasArchiveAdminToken(req, expectedToken, appSecret) {
  const authorization = req.headers.authorization;
  if (typeof authorization !== 'string' || !authorization.startsWith('Bearer ')) return false;
  const token = authorization.slice('Bearer '.length);
  if (!token || token.length > 512) return false;
  const digest = (value) => crypto
    .createHmac('sha256', appSecret)
    .update(`sauti.admin.v1\n${value}`)
    .digest();
  return crypto.timingSafeEqual(digest(expectedToken), digest(token));
}

export function createApp(config) {
  const repo = createRepository({
    dataDir: config.dataDir,
    appSecret: config.appSecret,
    databaseUrl: config.databaseUrl
  });
  const mediaStorage = createMediaStorage({
    uploadsDir: repo.uploadsDir,
    blobToken: config.blobReadWriteToken
  });
  const uploadLimiter = new RateLimiter();
  const listLimiter = new RateLimiter();
  const integrityLimiter = new RateLimiter();
  const mediaLimiter = new RateLimiter();
  const moderationLimiter = new RateLimiter();
  const mediaIntegrityCache = new Map();
  const uploadLimitPerHour = config.uploadLimitPerHour || 30;

  const sweep = setInterval(() => {
    const now = Date.now();
    uploadLimiter.prune(now);
    listLimiter.prune(now);
    integrityLimiter.prune(now);
    mediaLimiter.prune(now);
    moderationLimiter.prune(now);
  }, 10 * 60 * 1000);
  sweep.unref();

  function clientIp(req) {
    if (config.trustProxy) {
      const real = req.headers['x-real-ip'];
      if (typeof real === 'string') {
        const parsed = normalizeAddress(real);
        if (parsed !== 'unknown') return parsed;
      }
      const forwarded = req.headers['x-forwarded-for'];
      if (typeof forwarded === 'string' && forwarded.length <= 1024) {
        const hops = forwarded.split(',');
        for (let index = hops.length - 1; index >= 0; index -= 1) {
          const parsed = normalizeAddress(hops[index]);
          if (parsed !== 'unknown') return parsed;
        }
      }
    }
    const remote = req.socket && req.socket.remoteAddress ? req.socket.remoteAddress : 'unknown';
    return normalizeAddress(remote);
  }

  function hashClientIp(ip) {
    return crypto
      .createHmac('sha256', config.appSecret)
      .update(`sauti.ip.v1\n${ip}`)
      .digest('hex');
  }

  function enforceLimit(req, res, limiter, limit, windowMs, message) {
    const result = limiter.consume(clientIp(req), limit, windowMs);
    if (!result.allowed) {
      sendError(res, 429, 'RATE_LIMITED', message, { 'Retry-After': String(result.retryAfter) });
      return false;
    }
    return true;
  }

  const documentTemplatePath = config.templatePath ||
    path.join(config.rootDir || path.resolve(config.publicDir, '..'), 'views', 'index.html');

  async function documentPreview(req, url) {
    const origin = requestOrigin(req, config.trustProxy);
    const homePreview = {
      title: DEFAULT_SITE_TITLE,
      description: DEFAULT_SITE_DESCRIPTION,
      canonicalUrl: `${origin}/`,
      imageUrl: `${origin}${DEFAULT_PREVIEW_IMAGE_PATH}`,
      imageAlt: 'Sauti ya Wananchi — What they said, on the record.',
      type: 'website'
    };
    const id = url.searchParams.get('statement');
    if (!id || !STATEMENT_ID.test(id)) return homePreview;
    const { item, archived } = await repo.getPublicStatement(id);
    if (archived || !item) return homePreview;
    const imageUrl = statementPreviewImage(item, origin);
    const brandedImage = imageUrl === `${origin}${DEFAULT_PREVIEW_IMAGE_PATH}`;
    return {
      title: `${item.speaker} — ${item.partyName} | Sauti ya Wananchi`,
      description: truncatePreviewText(item.summary, PREVIEW_DESCRIPTION_LIMIT),
      canonicalUrl: `${origin}/?statement=${item.id}`,
      imageUrl,
      imageAlt: brandedImage
        ? homePreview.imageAlt
        : `${item.speaker} (${item.partyName}) archive evidence`,
      type: 'article'
    };
  }

  async function handleDocument(req, res, url) {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      sendText(res, 405, 'Method not allowed.', { Allow: 'GET, HEAD' });
      return;
    }
    let template;
    try {
      template = await fsp.readFile(documentTemplatePath, 'utf8');
    } catch (error) {
      if (error.code === 'ENOENT') {
        sendText(res, 404, 'Not found.');
        return;
      }
      throw error;
    }
    const tags = renderPreviewMeta(await documentPreview(req, url));
    const html = template.includes(PREVIEW_MARKER)
      ? template.replace(PREVIEW_MARKER, tags)
      : template.replace('</head>', `${tags}\n</head>`);
    const body = Buffer.from(html);
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Length': body.length,
      'Cache-Control': 'no-cache'
    });
    if (req.method === 'HEAD') res.end();
    else res.end(body);
  }

  async function handleStatic(req, res, url) {
    const pathname = url.pathname;
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      sendText(res, 405, 'Method not allowed.', { Allow: 'GET, HEAD' });
      return;
    }
    if (DOCUMENT_ROUTES.has(pathname)) {
      await handleDocument(req, res, url);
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
    const [result, stats, chain] = await Promise.all([
      repo.listStatements(query),
      repo.stats(),
      repo.verifyChain()
    ]);
    sendJson(res, 200, {
      ...result,
      stats,
      integrity: publicIntegrity(chain)
    });
  }

  async function handleGetStatement(req, res, id) {
    if (!STATEMENT_ID.test(id)) {
      sendError(res, 404, 'NOT_FOUND', 'That statement is not in the archive.');
      return;
    }
    const { item, archived } = await repo.getPublicStatement(id);
    if (archived) {
      sendError(res, 410, 'ARCHIVED', archived.reason);
      return;
    }
    if (!item) {
      sendError(res, 404, 'NOT_FOUND', 'That statement is not in the archive.');
      return;
    }
    sendJson(res, 200, { item });
  }

  function handleConfig(req, res) {
    const githubUrl = config.githubUrl || null;
    sendJson(res, 200, {
      githubUrl,
      issuesUrl: githubUrl ? `${githubUrl}/issues` : null,
      contributingUrl: githubUrl ? `${githubUrl}/blob/main/CONTRIBUTING.md` : null,
      maxVideoBytes: Math.min(config.maxVideoBytes, config.maxRequestBytes),
      maxImageBytes: Math.min(config.maxImageBytes, config.maxRequestBytes),
      maxRequestBytes: config.maxRequestBytes,
      archiveModerationEnabled: Boolean(config.archiveAdminToken),
      partyRegister: PARTY_REGISTER,
      parties: PARTIES.map(publicParty)
    });
  }

  function authorizeArchiveAdmin(req, res) {
    if (!config.archiveAdminToken) {
      req.resume();
      sendError(res, 503, 'MODERATION_DISABLED', 'Moderator access has not been configured.');
      return false;
    }
    if (!requestIsSameOrigin(req)) {
      req.resume();
      sendError(res, 403, 'ORIGIN_REJECTED', 'This request did not come from the archive.', { Connection: 'close' });
      return false;
    }
    if (!hasArchiveAdminToken(req, config.archiveAdminToken, config.appSecret)) {
      if (!enforceLimit(req, res, moderationLimiter, 12, 15 * 60 * 1000, 'Too many failed moderator authentication attempts. Please wait before trying again.')) {
        req.resume();
        return false;
      }
      req.resume();
      sendError(res, 401, 'MODERATOR_UNAUTHORIZED', 'The moderator key was not accepted.');
      return false;
    }
    return true;
  }

  function rejectAdminRequestBody(req, res) {
    const hasBody = req.headers['transfer-encoding'] !== undefined ||
      (req.headers['content-length'] !== undefined && req.headers['content-length'] !== '0');
    if (!hasBody) return false;
    req.resume();
    sendError(res, 400, 'UNEXPECTED_BODY', 'Moderator requests must not include a body.');
    return true;
  }

  async function handleCreate(req, res) {
    if (!requestIsSameOrigin(req)) {
      req.resume();
      sendError(res, 403, 'ORIGIN_REJECTED', 'This request did not come from the archive.', { Connection: 'close' });
      return;
    }
    const ip = clientIp(req);
    const limited = uploadLimiter.consume(ip, uploadLimitPerHour, 60 * 60 * 1000);
    if (!limited.allowed) {
      req.resume();
      sendError(res, 429, 'RATE_LIMITED', 'The upload desk has received too many submissions from your network. Try again later.', {
        'Retry-After': String(limited.retryAfter)
      });
      return;
    }
    const contentType = String(req.headers['content-type'] || '').toLowerCase();
    if (!contentType.startsWith('multipart/form-data;')) {
      req.resume();
      sendError(res, 415, 'MULTIPART_REQUIRED', 'Upload the statement as a multipart form.');
      return;
    }

    const parsed = await parseUpload(req, {
      tempDir: repo.tempDir,
      maxVideoBytes: config.maxVideoBytes,
      maxImageBytes: config.maxImageBytes,
      maxRequestBytes: config.maxRequestBytes
    });

    const files = parsed.files;
    const storedKeys = [];
    let stored = false;
    try {
      const fields = validateStatementFields(parsed.fields);
      const prepared = [];
      for (const file of files) {
        const diskName = `${randomId('file', 16)}.${file.ext}`;
        await mediaStorage.storeFromPath(file.tempPath, diskName, file.mime, { move: true });
        storedKeys.push(diskName);
        prepared.push({
          kind: file.kind,
          mime: file.mime,
          ext: file.ext,
          size: file.size,
          sha256: file.sha256,
          diskName
        });
      }
      const item = await repo.insertStatement(fields, prepared, { ipHash: hashClientIp(ip) });
      stored = true;
      sendJson(res, 201, { item }, { Location: `/api/statements/${item.id}` });
    } finally {
      if (!stored && storedKeys.length) await mediaStorage.remove(storedKeys);
      await removeTemporaryFiles(files);
    }
  }

  async function handleIntegrity(req, res) {
    if (!enforceLimit(req, res, integrityLimiter, 60, 60 * 1000, 'Too many integrity checks. Please wait a moment.')) return;
    const [chain, allMedia] = await Promise.all([repo.verifyChain(), repo.allMedia()]);
    let filesOk = true;
    let filesChecked = 0;
    for (const item of allMedia) {
      filesChecked += 1;
      const intact = await mediaStorage.verify(item.diskName, item.sha256, item.size);
      if (!intact) filesOk = false;
      if (item.posterName) {
        filesChecked += 1;
        const posterIntact = await mediaStorage.verify(item.posterName, item.posterSha256, item.posterSize);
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
    const filePath = mediaStorage.localPath(item.diskName);
    if (!filePath) return mediaStorage.verify(item.diskName, item.sha256, item.size);
    let info;
    try {
      info = await fsp.stat(filePath);
    } catch (error) {
      if (error.code === 'ENOENT') return false;
      throw error;
    }
    if (!info.isFile()) return false;
    const stamp = `${info.size}:${info.mtimeMs}:${info.ctimeMs}:${info.ino}`;
    const cached = mediaIntegrityCache.get(item.id);
    if (cached && cached.stamp === stamp) return cached.ok;
    const ok = await verifyFile(filePath, item.sha256, item.size);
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
    const { item, archived } = await repo.getPublicMedia(id);
    if (!item) {
      sendError(res, 404, 'NOT_FOUND', 'That media item is not in the archive.');
      return;
    }
    if (archived) {
      sendError(res, 410, 'ARCHIVED', ARCHIVE_NOTICE);
      return;
    }
    let remoteBody = null;
    if (mediaStorage.remote) {
      remoteBody = await mediaStorage.read(item.diskName, item.size);
      const actual = remoteBody
        ? crypto.createHash('sha256').update(remoteBody).digest('hex')
        : '';
      if (!remoteBody || remoteBody.length !== item.size || !safeEqualHex(actual, item.sha256)) {
        sendError(res, 409, 'MEDIA_INTEGRITY_FAILED', 'This stored file failed its integrity check and was not served.');
        return;
      }
    } else if (!(await isMediaIntact(item))) {
      sendError(res, 409, 'MEDIA_INTEGRITY_FAILED', 'This stored file failed its integrity check and was not served.');
      return;
    }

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
    if (remoteBody) {
      res.end(remoteBody.subarray(start, end + 1));
      return;
    }
    const filePath = mediaStorage.localPath(item.diskName);
    const stream = fs.createReadStream(filePath, { start, end });
    stream.on('error', () => {
      if (!res.headersSent) sendError(res, 500, 'MEDIA_READ_FAILED', 'The media could not be read.');
      else res.destroy();
    });
    stream.pipe(res);
  }

  async function handleMediaPoster(req, res, id) {
    if (!enforceLimit(req, res, mediaLimiter, 1800, 60 * 1000, 'Too many media requests.')) return;
    const { item, archived } = await repo.getPublicMedia(id);
    if (!item || item.kind !== 'video' || !item.posterName || !item.posterSha256 || !item.posterSize) {
      sendError(res, 404, 'NOT_FOUND', 'That video has no archive poster.');
      return;
    }
    if (archived) {
      sendError(res, 410, 'ARCHIVED', ARCHIVE_NOTICE);
      return;
    }
    let remoteBody = null;
    if (mediaStorage.remote) {
      remoteBody = await mediaStorage.read(item.posterName, item.posterSize);
      const actual = remoteBody
        ? crypto.createHash('sha256').update(remoteBody).digest('hex')
        : '';
      if (!remoteBody || remoteBody.length !== item.posterSize || !safeEqualHex(actual, item.posterSha256)) {
        sendError(res, 409, 'MEDIA_INTEGRITY_FAILED', 'The archive poster failed its integrity check and was not served.');
        return;
      }
    } else if (!(await verifyFile(mediaStorage.localPath(item.posterName), item.posterSha256, item.posterSize))) {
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
    if (remoteBody) {
      res.end(remoteBody);
      return;
    }
    const stream = fs.createReadStream(mediaStorage.localPath(item.posterName));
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
    if (config.hsts) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }

    const method = req.method || 'GET';
    if (method !== 'GET' && method !== 'HEAD' && method !== 'POST') {
      req.resume();
      sendError(res, 405, 'METHOD_NOT_ALLOWED', 'That method is not supported.', { Allow: 'GET, HEAD, POST' });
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

    if (pathname === '/api/admin/session') {
      if (method !== 'POST') {
        req.resume();
        sendError(res, 405, 'METHOD_NOT_ALLOWED', 'That method is not supported.', { Allow: 'POST' });
        return;
      }
      if (rejectAdminRequestBody(req, res) || !authorizeArchiveAdmin(req, res)) return;
      sendJson(res, 200, { authenticated: true });
      return;
    }

    const archiveMatch = ADMIN_ARCHIVE_PATH.exec(pathname);
    if (archiveMatch) {
      if (method !== 'POST') {
        req.resume();
        sendError(res, 405, 'METHOD_NOT_ALLOWED', 'That method is not supported.', { Allow: 'POST' });
        return;
      }
      if (rejectAdminRequestBody(req, res) || !authorizeArchiveAdmin(req, res)) return;
      const archived = await repo.archiveStatement(archiveMatch[1], ARCHIVE_NOTICE);
      sendJson(res, 200, {
        archived: true,
        statementId: archived.statementId,
        reason: archived.reason,
        archivedAt: archived.archivedAt
      });
      return;
    }

    if (pathname === '/api/config') {
      if (method !== 'GET' && method !== 'HEAD') {
        sendError(res, 405, 'METHOD_NOT_ALLOWED', 'That method is not supported.', { Allow: 'GET, HEAD' });
        return;
      }
      handleConfig(req, res);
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
        await handleGetStatement(req, res, id);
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

    await handleStatic(req, res, url);
  }

  function handler(req, res) {
    const requestId = randomId('req', 8);
    return handleRequest(req, res, requestId).catch((error) => {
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
  }

  const server = http.createServer(handler);
  server.requestTimeout = 120 * 1000;
  server.headersTimeout = 15 * 1000;
  server.keepAliveTimeout = 5000;
  server.maxHeadersCount = 64;

  return {
    server,
    handler,
    repo,
    config,
    close: async () => {
      clearInterval(sweep);
      await new Promise((resolve) => server.close(() => resolve()));
      await repo.close();
    }
  };
}
