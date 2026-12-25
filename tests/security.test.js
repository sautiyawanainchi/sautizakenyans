import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fsp from 'node:fs/promises';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createApp } from '../src/app.js';
import { ROOT_DIR, readConfig } from '../src/config.js';
import { GENESIS_HASH, recordHash, resealStatements } from '../src/ledger.js';
import { retryBlobRequest } from '../src/mediaStorage.js';
import {
  PARTY_REGISTER,
  PARTIES,
  affiliationKey,
  affiliationLabels,
  getParty,
  knownAffiliationLabels
} from '../src/parties.js';
import {
  HttpError,
  detectMedia,
  sanitizeOptionalUrl,
  sanitizeText,
  validateStatementFields
} from '../src/security.js';

const APP_SECRET = 'test_signing_secret_0123456789abcdef0123456789abcdef';
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=', 'base64');
const MP4 = Buffer.concat([
  Buffer.from([0, 0, 0, 24]),
  Buffer.from('ftypisom'),
  Buffer.from([0, 0, 2, 0]),
  Buffer.from('isomiso2mp41'),
  Buffer.alloc(24)
]);

test('resealing retains record content and builds a new ordered HMAC chain', () => {
  const first = {
    seq: 1, id: 'st_000000000000000000000001', summary: 'First statement',
    speaker: 'Speaker One', party: 'uda', partyName: 'UDA', location: 'Nairobi',
    saidOn: '2024-06-26', sourceUrl: null, mediaKind: 'image', mediaCount: 1,
    createdAt: '2024-06-26T00:00:00.000Z', prevHash: 'a'.repeat(64), recordHash: 'b'.repeat(64)
  };
  const second = {
    ...first, seq: 2, id: 'st_000000000000000000000002',
    summary: 'Second statement', prevHash: 'c'.repeat(64), recordHash: 'd'.repeat(64)
  };
  const media = [first, second].map((row, index) => ({
    id: `md_${String(index + 1).padStart(24, '0')}`,
    statementId: row.id, kind: 'image', mime: 'image/png', ext: 'png',
    size: 1, sha256: String(index + 1).repeat(64),
    diskName: `file_${String(index + 1).padStart(32, '0')}.png`,
    posterName: null, posterSha256: null, posterSize: null,
    sortOrder: 0, createdAt: row.createdAt
  }));

  const resealed = resealStatements([first, second], media, APP_SECRET);
  assert.equal(resealed[0].prevHash, GENESIS_HASH);
  assert.equal(resealed[1].prevHash, resealed[0].recordHash);
  assert.notEqual(resealed[0].recordHash, first.recordHash);
  assert.equal(resealed[0].summary, first.summary);
  assert.equal(resealed[1].summary, second.summary);
  assert.equal(
    resealed[1].recordHash,
    recordHash(resealed[0].recordHash, resealed[1], [media[1]], APP_SECRET)
  );
});

test('Blob import retries transient network failures but propagates permanent errors', async () => {
  let attempts = 0;
  const delays = [];
  const result = await retryBlobRequest(async () => {
    attempts += 1;
    if (attempts === 1) {
      throw new TypeError('fetch failed', { cause: { code: 'UND_ERR_CONNECT_TIMEOUT' } });
    }
    return 'verified';
  }, { wait: async (delay) => delays.push(delay), onRetry: () => {} });
  assert.equal(result, 'verified');
  assert.equal(attempts, 2);
  assert.deepEqual(delays, [500]);

  const permanent = new Error('invalid Blob token');
  await assert.rejects(
    retryBlobRequest(async () => { throw permanent; }, { wait: async () => assert.fail('must not retry') }),
    (error) => error === permanent
  );
});

function defaultFields(overrides = {}) {
  return {
    summary: 'Leaders must listen to the young people of Kenya.',
    speaker: 'William Ruto',
    party: 'uda',
    location: 'State House, Nairobi',
    saidOn: '2024-06-26',
    sourceUrl: 'https://example.org/report',
    attest: 'yes',
    ...overrides
  };
}

function buildForm(fields, files) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined && value !== null) form.append(key, String(value));
  }
  for (const file of files) {
    form.append(file.field || 'media', new Blob([file.buffer], { type: file.type }), file.name);
  }
  return form;
}

function metaContent(html, property) {
  const match = new RegExp(`<meta property="${property}" content="([^"]*)">`).exec(html);
  return match ? match[1] : null;
}

function metaNameContent(html, name) {
  const match = new RegExp(`<meta name="${name}" content="([^"]*)">`).exec(html);
  return match ? match[1] : null;
}

async function makeServer(t, overrides = {}) {
  const tempRoot = await fsp.mkdtemp(path.join(os.tmpdir(), 'sautitest'));
  const config = {
    rootDir: ROOT_DIR,
    host: '127.0.0.1',
    port: 0,
    appSecret: APP_SECRET,
    archiveAdminToken: '',
    dataDir: path.join(tempRoot, 'data'),
    publicDir: path.join(ROOT_DIR, 'public'),
    trustProxy: false,
    hsts: false,
    autoSeed: false,
    githubUrl: '',
    uploadLimitPerHour: 30,
    maxVideoBytes: 120000,
    maxImageBytes: 50000,
    maxRequestBytes: 160000,
    ...overrides
  };
  const app = createApp(config);
  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  t.after(async () => {
    await app.close();
    await fsp.rm(tempRoot, { recursive: true, force: true });
  });
  return { app, base, config, tempRoot };
}

async function submit(base, fields = defaultFields(), files = [{ buffer: PNG, type: 'image/png', name: 'photo.png' }], headers = {}) {
  return fetch(`${base}/api/statements`, {
    method: 'POST',
    headers,
    body: buildForm(fields, files)
  });
}

test('sanitizer strips markup, controls and invisible overrides while keeping plain text', () => {
  assert.equal(
    sanitizeText('<script>alert(1)</script>  Hello\u0000 <b>world</b>\u202E', { maxLength: 100 }),
    'Hello world'
  );
  assert.equal(sanitizeText('<img src=x onerror=alert(1)>A real statement', { maxLength: 100 }), 'A real statement');
  assert.equal(sanitizeText('Line one\r\n\r\n\r\nLine two', { maxLength: 100, multiline: true }), 'Line one\n\nLine two');
  assert.throws(() => sanitizeText('  <b></b>  ', { maxLength: 100, minLength: 2 }), HttpError);
  assert.throws(() => sanitizeText('a'.repeat(101), { maxLength: 100, minLength: 2 }), HttpError);
  assert.throws(() => sanitizeText(['not', 'text'], { maxLength: 100 }), HttpError);
});

test('source links accept only plain web addresses', () => {
  assert.equal(sanitizeOptionalUrl(''), null);
  assert.equal(sanitizeOptionalUrl('https://example.org/a?b=1&c=2'), 'https://example.org/a?b=1&c=2');
  assert.throws(() => sanitizeOptionalUrl('javascript:alert(1)'), HttpError);
  assert.throws(() => sanitizeOptionalUrl('data:text/html,<script>alert(1)</script>'), HttpError);
  assert.throws(() => sanitizeOptionalUrl('https://user:pass@example.org/'), HttpError);
  assert.throws(() => sanitizeOptionalUrl('https://example.org/<script>'), HttpError);
});

test('media detection relies on file signatures and validates statement fields', () => {
  assert.equal(detectMedia(PNG).mime, 'image/png');
  assert.equal(detectMedia(MP4).mime, 'video/mp4');
  assert.equal(detectMedia(Buffer.from('<html><script>alert(1)</script></html>')), null);
  assert.equal(detectMedia(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script/></svg>')), null);

  const fields = validateStatementFields(defaultFields({
    summary: '  <b>We will not sign this Bill.</b>  ',
    speaker: ' William   Ruto ',
    location: 'State House <i>Nairobi</i>'
  }), new Date('2026-12-23T00:00:00Z'));
  assert.equal(fields.summary, 'We will not sign this Bill.');
  assert.equal(fields.speaker, 'William Ruto');
  assert.equal(fields.location, 'State House Nairobi');
  assert.equal(fields.partyName, 'United Democratic Alliance');

  assert.throws(() => validateStatementFields(defaultFields({ party: 'not_a_party' })), HttpError);
  assert.equal(validateStatementFields(defaultFields({ summary: 'a'.repeat(1200) })).summary.length, 1200);
  assert.throws(
    () => validateStatementFields(defaultFields({ summary: 'a'.repeat(1201) })),
    (error) => error instanceof HttpError && error.code === 'TEXT_TOO_LONG'
  );
  assert.throws(() => validateStatementFields(defaultFields({ saidOn: '2024-02-29' })), HttpError);
  assert.throws(() => validateStatementFields(defaultFields({ saidOn: '2024-05-31' })), HttpError);
  assert.throws(() => validateStatementFields(defaultFields({ saidOn: '2030-01-01' }), new Date('2026-12-23T00:00:00Z')), HttpError);
  assert.throws(() => validateStatementFields(defaultFields({ attest: '' })), HttpError);
});

test('configuration keeps moderation optional and adapts to Vercel', () => {
  assert.throws(() => readConfig({ APP_SECRET: 'short' }), /APP_SECRET/);
  assert.throws(() => readConfig({ APP_SECRET: 'x'.repeat(32), ARCHIVE_ADMIN_TOKEN: 'short' }), /ARCHIVE_ADMIN_TOKEN/);
  assert.throws(() => readConfig({ APP_SECRET: 'x'.repeat(32), GITHUB_REPO_URL: 'https://example.org/repo' }), /GITHUB_REPO_URL/);
  assert.throws(() => readConfig({ APP_SECRET: 'x'.repeat(32), TRUST_PROXY: 'sometimes' }), /TRUST_PROXY/);

  const local = readConfig({ APP_SECRET: 'x'.repeat(32) }, '/srv/sauti');
  assert.equal(local.vercel, false);
  assert.equal(local.trustProxy, false);
  assert.equal(local.autoSeed, false);
  assert.equal(local.hsts, false);
  assert.equal(local.archiveAdminToken, '');
  assert.equal(local.githubUrl, '');
  assert.equal(local.dataDir, '/srv/sauti/data');
  assert.equal(local.maxVideoBytes, 80 * 1024 * 1024);
  assert.equal(local.maxImageBytes, 8 * 1024 * 1024);
  assert.equal(local.maxRequestBytes, 84 * 1024 * 1024);
  assert.equal(local.uploadLimitPerHour, 30);

  const vercel = readConfig({
    APP_SECRET: 'x'.repeat(32),
    VERCEL: '1',
    DATABASE_URL: 'postgresql://user:pass@db.example.com/app',
    PRISMA_DATABASE_URL: 'postgresql://user:pass@db.example.com/app',
    BLOB_READ_WRITE_TOKEN: 'test_blob_token'
  }, '/var/task');
  assert.equal(vercel.vercel, true);
  assert.equal(vercel.trustProxy, true);
  assert.equal(vercel.autoSeed, false);
  assert.equal(vercel.hsts, true);
  assert.equal(vercel.databaseUrl, 'postgresql://user:pass@db.example.com/app');
  assert.equal(vercel.prismaDatabaseUrl, 'postgresql://user:pass@db.example.com/app');
  assert.equal(vercel.blobReadWriteToken, 'test_blob_token');
  assert.equal(vercel.dataDir, '/tmp/sauti');
  assert.equal(vercel.maxVideoBytes, 4 * 1024 * 1024);
  assert.equal(vercel.maxImageBytes, 4 * 1024 * 1024);
  assert.equal(vercel.maxRequestBytes, Math.floor(4.5 * 1024 * 1024));
  assert.throws(
    () => readConfig({ APP_SECRET: 'x'.repeat(32), VERCEL: '1' }),
    /DATABASE_URL/
  );
  assert.throws(
    () => readConfig({
      APP_SECRET: 'x'.repeat(32),
      VERCEL: '1',
      DATABASE_URL: 'postgresql://db.example.com/app',
      PRISMA_DATABASE_URL: 'postgresql://db.example.com/app'
    }),
    /BLOB_READ_WRITE_TOKEN/
  );

  const custom = readConfig({
    APP_SECRET: 'x'.repeat(32),
    VERCEL: '1',
    DATABASE_URL: 'postgresql://user:pass@db.example.com/app',
    PRISMA_DATABASE_URL: 'postgresql://user:pass@db.example.com/app',
    BLOB_READ_WRITE_TOKEN: 'test_blob_token',
    TRUST_PROXY: 'false',
    AUTO_SEED: 'false',
    MAX_VIDEO_MB: '12',
    MAX_IMAGE_MB: '3',
    MAX_REQUEST_MB: '16',
    UPLOAD_LIMIT_PER_HOUR: '7',
    DATA_DIR: '/var/data/sauti',
    GITHUB_REPO_URL: 'https://github.com/example/sauti/'
  }, '/var/task');
  assert.equal(custom.trustProxy, false);
  assert.equal(custom.autoSeed, false);
  assert.equal(custom.maxVideoBytes, 12 * 1024 * 1024);
  assert.equal(custom.maxImageBytes, 3 * 1024 * 1024);
  assert.equal(custom.maxRequestBytes, 16 * 1024 * 1024);
  assert.equal(custom.uploadLimitPerHour, 7);
  assert.equal(custom.dataDir, '/tmp/sauti');
  assert.equal(custom.githubUrl, 'https://github.com/example/sauti');
});

test('public responses carry strict security headers and an empty archive starts intact', async (t) => {
  const { base } = await makeServer(t);
  const response = await fetch(`${base}/api/statements`);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(response.headers.get('x-frame-options'), 'DENY');
  assert.equal(response.headers.get('referrer-policy'), 'no-referrer');
  assert.match(response.headers.get('content-security-policy'), /default-src 'self'/);
  assert.match(response.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  assert.equal(response.headers.get('access-control-allow-origin'), null);
  const payload = await response.json();
  assert.deepEqual(payload.items, []);
  assert.equal(payload.total, 0);
  assert.deepEqual(payload.integrity, { ok: true, records: 0 });
  assert.equal(payload.stats.statements, 0);
  assert.equal((await fetch(`${base}/api/admin/session`, { method: 'POST' })).status, 503);

  const integrity = await (await fetch(`${base}/api/integrity`)).json();
  assert.equal(integrity.ok, true);
  assert.equal(integrity.records, 0);
});

test('the upload desk remains public and same-origin checked', async (t) => {
  const { base } = await makeServer(t);
  const first = await submit(base);
  assert.equal(first.status, 201, await first.clone().text());
  const created = await first.json();
  assert.equal(created.item.integrity.ok, true);

  const crossOrigin = await submit(base, defaultFields({ summary: 'A second public statement for the archive.' }), undefined, {
    Origin: 'https://attacker.example'
  });
  assert.equal(crossOrigin.status, 403);
  assert.equal((await crossOrigin.json()).error.code, 'ORIGIN_REJECTED');

  const crossSite = await submit(base, defaultFields({ summary: 'A third public statement for the archive.' }), undefined, {
    'Sec-Fetch-Site': 'cross-site'
  });
  assert.equal(crossSite.status, 403);
  assert.equal((await crossSite.json()).error.code, 'ORIGIN_REJECTED');

  const wrongType = await fetch(`${base}/api/statements`, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    body: 'not a form'
  });
  assert.equal(wrongType.status, 415);
  assert.equal((await wrongType.json()).error.code, 'MULTIPART_REQUIRED');

  const sessionGet = await fetch(`${base}/api/session`);
  assert.equal(sessionGet.status, 404);
  const sessionPost = await fetch(`${base}/api/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key: 'anything' })
  });
  assert.equal(sessionPost.status, 404);

  const config = await (await fetch(`${base}/api/config`)).json();
  assert.equal(config.githubUrl, null);
  assert.equal(config.issuesUrl, null);
  assert.equal(config.maxVideoBytes, 120000);
  assert.equal(config.maxImageBytes, 50000);
  assert.equal(config.archiveModerationEnabled, false);
});

test('official party register includes registered, provisional and legacy affiliations', () => {
  assert.equal(PARTY_REGISTER.registeredCount, 110);
  assert.equal(PARTY_REGISTER.provisionalCount, 34);
  assert.equal(PARTY_REGISTER.asOf, '2026-11-30');
  assert.match(PARTY_REGISTER.sourceUrl, /^https:\/\/orpp\.or\.ke\//);
  assert.equal(PARTIES.length, 147);
  assert.equal(new Set(PARTIES.map((party) => party.slug)).size, PARTIES.length);
  assert.equal(PARTIES.filter((party) => party.status === 'registered').length, 110);
  assert.equal(PARTIES.filter((party) => party.status === 'provisional').length, 34);
  for (const slug of ['uda', 'odm', 'wiper', 'jubilee', 'fordkenya', 'dcp', 'independent', 'other', 'linda-mwananchi']) {
    assert.ok(getParty(slug), `missing legacy affiliation ${slug}`);
  }
  assert.equal(getParty('plp').status, 'registered');
  assert.equal(getParty('gldm').status, 'provisional');
  assert.equal(getParty('linda-mwananchi').status, 'movement');
  assert.equal(getParty('udm').legacyNames.includes('UDM'), true);
  assert.ok(affiliationLabels('udm').includes('United Democratic Movement'));
  assert.ok(knownAffiliationLabels().includes('Linda Mwananchi Movement (LMM)'));
  assert.equal(affiliationKey('other', 'Linda Mwananchi Movement'), 'linda-mwananchi');
  assert.equal(affiliationKey('other', 'Linda Mwananchi Movement (LMM)'), 'linda-mwananchi');
  assert.equal(affiliationKey('other', 'UDM'), 'udm');
  assert.equal(affiliationKey('other', 'Wiper Democratic Movement'), 'wiper');
  assert.equal(affiliationKey('other', 'County Youth Office'), 'other:county youth office');

  const registered = validateStatementFields(defaultFields({
    summary: 'A statement from a newly registered political party.',
    party: 'PLP'
  }));
  assert.equal(registered.party, 'plp');
  assert.equal(registered.partyName, "People's Liberation Party");

  const provisional = validateStatementFields(defaultFields({
    summary: 'A statement from a provisionally registered political party.',
    party: 'gldm'
  }));
  assert.equal(provisional.party, 'gldm');
  assert.equal(provisional.partyName, 'Good Life Democratic Movement');

  const movement = validateStatementFields(defaultFields({
    summary: 'A statement from the Linda Mwananchi Movement.',
    party: 'linda-mwananchi'
  }));
  assert.equal(movement.party, 'linda-mwananchi');
  assert.equal(movement.partyName, 'Linda Mwananchi Movement');
  assert.throws(
    () => validateStatementFields(defaultFields({ party: 'not-a-registered-party' })),
    (error) => error instanceof HttpError && error.code === 'INVALID_PARTY'
  );
});

test('public site config exposes repository links and upload limits when set', async (t) => {
  const { base } = await makeServer(t, {
    githubUrl: 'https://github.com/example/sauti',
    maxVideoBytes: 12345,
    maxImageBytes: 5000,
    maxRequestBytes: 20000,
    archiveAdminToken: 'test_moderator_key_0123456789abcdef'
  });
  const response = await fetch(`${base}/api/config`);
  assert.equal(response.status, 200);
  const { parties, ...config } = await response.json();
  assert.deepEqual(config, {
    githubUrl: 'https://github.com/example/sauti',
    issuesUrl: 'https://github.com/example/sauti/issues',
    contributingUrl: 'https://github.com/example/sauti/blob/main/CONTRIBUTING.md',
    maxVideoBytes: 12345,
    maxImageBytes: 5000,
    maxRequestBytes: 20000,
    archiveModerationEnabled: true,
    partyRegister: PARTY_REGISTER
  });
  assert.equal(parties.length, 147);
  assert.equal(parties.filter((party) => party.status === 'registered').length, 110);
  assert.equal(parties.filter((party) => party.status === 'provisional').length, 34);
  assert.deepEqual(parties.find((party) => party.slug === 'wiper'), {
    slug: 'wiper',
    name: 'Wiper Patriotic Front',
    short: 'WPF',
    code: '012',
    status: 'registered',
    registeredOn: '2025-06-30',
    aliases: ['Wiper', 'Wiper Democratic Movement', 'WDM'],
    legacyNames: ['Wiper Democratic Movement']
  });
  assert.deepEqual(parties.find((party) => party.slug === 'gldm'), {
    slug: 'gldm',
    name: 'Good Life Democratic Movement',
    short: 'GLDM',
    code: '0178',
    status: 'provisional',
    registeredOn: '2026-11-26'
  });
  const rejected = await fetch(`${base}/api/config`, { method: 'POST' });
  assert.equal(rejected.status, 405);
});

test('latest added entries lead the archive ahead of older statements said later', async (t) => {
  const { base } = await makeServer(t);
  const first = await (await submit(base, defaultFields({
    summary: 'First added statement is dated late December 2026.',
    saidOn: '2026-12-20'
  }))).json();
  const second = await (await submit(base, defaultFields({
    summary: 'Second added statement is dated June 2024.',
    saidOn: '2024-06-26'
  }))).json();
  const third = await (await submit(base, defaultFields({
    summary: 'Third added statement is dated July 2025.',
    saidOn: '2025-07-09'
  }))).json();

  const newest = await (await fetch(`${base}/api/statements`)).json();
  assert.equal(newest.total, 3);
  assert.deepEqual(newest.items.map((item) => item.id), [third.item.id, second.item.id, first.item.id]);
  assert.equal(newest.items[0].saidOn, '2025-07-09');

  const oldest = await (await fetch(`${base}/api/statements?sort=oldest`)).json();
  assert.deepEqual(oldest.items.map((item) => item.id), [first.item.id, second.item.id, third.item.id]);

  const paged = await (await fetch(`${base}/api/statements?limit=1&offset=1`)).json();
  assert.deepEqual(paged.items.map((item) => item.id), [second.item.id]);
});

test('legacy affiliation names map to canonical filters and stats', async (t) => {
  const { base } = await makeServer(t);
  const legacyLinda = await (await submit(base, defaultFields({
    summary: 'Legacy Linda Mwananchi Movement record stays searchable.',
    party: 'other',
    partyOther: 'Linda Mwananchi Movement'
  }))).json();
  const legacyLmm = await (await submit(base, defaultFields({
    summary: 'Legacy bracketed LMM record maps to Linda Mwananchi.',
    party: 'other',
    partyOther: 'Linda Mwananchi Movement (LMM)'
  }))).json();
  const canonicalLinda = await (await submit(base, defaultFields({
    summary: 'Canonical Linda Mwananchi record is selectable from the register.',
    party: 'linda-mwananchi'
  }))).json();
  const legacyUdm = await (await submit(base, defaultFields({
    summary: 'Legacy UDM record maps to United Democratic Movement.',
    party: 'other',
    partyOther: 'UDM'
  }))).json();
  const canonicalUdm = await (await submit(base, defaultFields({
    summary: 'Canonical UDM record is selectable from the register.',
    party: 'udm'
  }))).json();
  const unlistedOther = await (await submit(base, defaultFields({
    summary: 'Unlisted office affiliation remains under Other affiliation.',
    party: 'other',
    partyOther: 'County Youth Office'
  }))).json();

  const linda = await (await fetch(`${base}/api/statements?party=linda-mwananchi`)).json();
  assert.deepEqual(
    linda.items.map((item) => item.id),
    [canonicalLinda.item.id, legacyLmm.item.id, legacyLinda.item.id]
  );
  assert.equal(linda.total, 3);
  assert.equal(linda.stats.parties, 3);
  assert.equal(linda.stats.statements, 6);

  const udm = await (await fetch(`${base}/api/statements?party=udm`)).json();
  assert.deepEqual(udm.items.map((item) => item.id), [canonicalUdm.item.id, legacyUdm.item.id]);

  const other = await (await fetch(`${base}/api/statements?party=other`)).json();
  assert.deepEqual(other.items.map((item) => item.id), [unlistedOther.item.id]);
  assert.equal(other.total, 1);
});

test('valid public uploads are sanitised, stored under random private names and served safely', async (t) => {
  const { base, app, config } = await makeServer(t);
  const fields = defaultFields({
    summary: '<script>alert(1)</script>  We have heard the people of Kenya. <b>We concede.</b> ',
    speaker: "O'Brien; DROP TABLE statements; --",
    location: 'State House <i>Nairobi</i>',
    sourceUrl: 'https://example.org/report?x=1&y=2'
  });
  const response = await submit(base, fields, [{ buffer: PNG, type: 'image/png', name: '../../evil name.png' }]);
  assert.equal(response.status, 201, await response.clone().text());
  const { item } = await response.json();
  assert.match(item.id, /^st_[a-f0-9]{24}$/);
  assert.equal(item.summary, 'We have heard the people of Kenya. We concede.');
  assert.equal(item.speaker, "O'Brien; DROP TABLE statements; --");
  assert.equal(item.location, 'State House Nairobi');
  assert.equal(item.sourceUrl, 'https://example.org/report?x=1&y=2');
  assert.equal(item.mediaKind, 'image');
  assert.equal(item.integrity.ok, true);
  assert.equal(item.media.length, 1);
  assert.match(item.media[0].url, /^\/api\/media\/md_[a-f0-9]{24}$/);
  const serialized = JSON.stringify(item);
  assert.equal(serialized.includes('evil'), false);
  assert.equal(serialized.includes('diskName'), false);
  assert.equal(serialized.includes(config.dataDir), false);

  const storedNames = await fsp.readdir(path.join(config.dataDir, 'uploads'));
  assert.equal(storedNames.length, 1);
  assert.match(storedNames[0], /^file_[a-f0-9]{32}\.png$/);
  assert.deepEqual(await fsp.readdir(path.join(config.dataDir, 'tmp')), []);
  assert.equal(fs.readdirSync(config.publicDir).includes(storedNames[0]), false);

  const media = await fetch(`${base}${item.media[0].url}`);
  assert.equal(media.status, 200);
  assert.equal(media.headers.get('content-type'), 'image/png');
  assert.equal(media.headers.get('x-content-type-options'), 'nosniff');
  assert.match(media.headers.get('content-security-policy'), /sandbox/);
  assert.match(media.headers.get('content-disposition'), /^inline; filename="sauti\.png"$/);
  assert.deepEqual(Buffer.from(await media.arrayBuffer()), PNG);

  const partial = await fetch(`${base}${item.media[0].url}`, { headers: { Range: 'bytes=0-7' } });
  assert.equal(partial.status, 206);
  assert.equal(partial.headers.get('content-range'), `bytes 0-7/${PNG.length}`);
  assert.deepEqual(Buffer.from(await partial.arrayBuffer()), PNG.subarray(0, 8));

  const badRange = await fetch(`${base}${item.media[0].url}`, { headers: { Range: 'bytes=999999-' } });
  assert.equal(badRange.status, 416);
  assert.equal(badRange.headers.get('content-range'), `bytes */${PNG.length}`);

  const detail = await (await fetch(`${base}/api/statements/${item.id}`)).json();
  assert.equal(detail.item.id, item.id);
  assert.equal(detail.item.integrity.ok, true);

  const list = await (await fetch(`${base}/api/statements?q=${encodeURIComponent("O'Brien")}`)).json();
  assert.equal(list.total, 1);
  const injection = await (await fetch(`${base}/api/statements?q=${encodeURIComponent("' OR 1=1 --")}&party=uda&sort=oldest`)).json();
  assert.equal(injection.total, 0);
  const wildcard = await (await fetch(`${base}/api/statements?q=${encodeURIComponent('%')}`)).json();
  assert.equal(wildcard.total, 0);
  assert.equal((await fetch(`${base}/api/statements?party=${encodeURIComponent("uda' OR 1=1 --")}`)).status, 422);

  assert.equal(app.repo.count(), 1);
});

test('SQLite migration export preserves ledger, media, duplicate guard and archive rows', async (t) => {
  const { app, base } = await makeServer(t);
  const response = await submit(base);
  assert.equal(response.status, 201);
  const { item } = await response.json();
  app.repo.archiveStatement(item.id, 'This information could not be verified.');

  const exported = app.repo.exportForMigration();
  assert.equal(exported.statements.length, 1);
  assert.equal(exported.media.length, 1);
  assert.equal(exported.submissionGuards.length, 1);
  assert.equal(exported.archiveEvents.length, 1);
  assert.equal(exported.statements[0].id, item.id);
  assert.equal(exported.media[0].statementId, item.id);
  assert.equal(exported.submissionGuards[0].statementId, item.id);
  assert.equal(exported.archiveEvents[0].statementId, item.id);
  assert.equal(exported.archiveEvents[0].statementHash, exported.statements[0].recordHash);
});

test('maintainers can permanently archive records without changing the sealed public ledger', async (t) => {
  const token = 'test_moderator_key_0123456789abcdef';
  const { base, app, config } = await makeServer(t, { archiveAdminToken: token });
  const first = await (await submit(base)).json();
  const second = await (await submit(base, defaultFields({ summary: 'A second verified statement stays public.' }))).json();

  const denied = await fetch(`${base}/api/admin/session`, { method: 'POST' });
  assert.equal(denied.status, 401);
  assert.equal((await denied.json()).error.code, 'MODERATOR_UNAUTHORIZED');

  const crossOrigin = await fetch(`${base}/api/admin/session`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, Origin: 'https://attacker.example' }
  });
  assert.equal(crossOrigin.status, 403);

  const unlocked = await fetch(`${base}/api/admin/session`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` }
  });
  assert.equal(unlocked.status, 200);
  assert.deepEqual(await unlocked.json(), { authenticated: true });

  const unauthenticatedArchive = await fetch(`${base}/api/admin/statements/${first.item.id}/archive`, { method: 'POST' });
  assert.equal(unauthenticatedArchive.status, 401);

  const archived = await fetch(`${base}/api/admin/statements/${first.item.id}/archive`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` }
  });
  assert.equal(archived.status, 200);
  const archivedPayload = await archived.json();
  assert.deepEqual(archivedPayload, {
    archived: true,
    statementId: first.item.id,
    reason: 'This information could not be verified.',
    archivedAt: archivedPayload.archivedAt
  });
  assert.match(archivedPayload.archivedAt, /^\d{4}-\d{2}-\d{2}T/);

  const repeatArchive = await fetch(`${base}/api/admin/statements/${first.item.id}/archive`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` }
  });
  assert.equal(repeatArchive.status, 409);
  assert.equal((await repeatArchive.json()).error.code, 'ALREADY_ARCHIVED');

  const listing = await (await fetch(`${base}/api/statements`)).json();
  assert.equal(listing.total, 1);
  assert.deepEqual(listing.items.map((item) => item.id), [second.item.id]);
  assert.equal(listing.stats.statements, 1);
  assert.equal(app.repo.count(), 2);
  assert.equal(app.repo.stats().statements, 1);
  assert.equal(app.repo.getStatement(first.item.id).summary, 'Leaders must listen to the young people of Kenya.');

  const detail = await fetch(`${base}/api/statements/${first.item.id}`);
  assert.equal(detail.status, 410);
  const detailPayload = await detail.json();
  assert.equal(detailPayload.error.code, 'ARCHIVED');
  assert.equal(detailPayload.error.message, 'This information could not be verified.');
  assert.equal(JSON.stringify(detailPayload).includes(first.item.summary), false);

  const media = await fetch(`${base}${first.item.media[0].url}`);
  assert.equal(media.status, 410);
  assert.equal((await media.json()).error.code, 'ARCHIVED');
  assert.equal((await fetch(`${base}${second.item.media[0].url}`)).status, 200);

  const integrity = await (await fetch(`${base}/api/integrity`)).json();
  assert.equal(integrity.ok, true);
  assert.equal(integrity.records, 2);
  assert.equal(integrity.filesChecked, 2);
  assert.equal(app.repo.verifyChain().archiveEvents, 1);

  const direct = new DatabaseSync(path.join(config.dataDir, 'sauti.db'));
  assert.throws(
    () => direct.prepare('UPDATE archive_events SET reason = ? WHERE statementId = ?').run('changed', first.item.id),
    /archive events are append only/
  );
  assert.throws(
    () => direct.prepare('DELETE FROM archive_events WHERE statementId = ?').run(first.item.id),
    /archive events are append only/
  );
  direct.exec('DROP TRIGGER archiveEventsAreAppendOnlyUpdate');
  direct.prepare('UPDATE archive_events SET reason = ? WHERE statementId = ?').run('tampered notice', first.item.id);
  direct.close();

  const tamperedIntegrity = await (await fetch(`${base}/api/integrity`)).json();
  assert.equal(tamperedIntegrity.ok, false);
});

test('malicious, mismatched and oversized uploads are rejected without leaving files behind', async (t) => {
  const { base, config, app } = await makeServer(t);
  const cases = [
    {
      name: 'text disguised as an image',
      files: [{ buffer: Buffer.from('<html><script>alert(1)</script></html>'), type: 'image/png', name: 'x.png' }],
      status: 415,
      code: 'UNSUPPORTED_CONTENT'
    },
    {
      name: 'PNG declared as JPEG',
      files: [{ buffer: PNG, type: 'image/jpeg', name: 'x.jpg' }],
      status: 415,
      code: 'MEDIA_TYPE_MISMATCH'
    },
    {
      name: 'SVG is never allowed',
      files: [{ buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'), type: 'image/svg+xml', name: 'x.svg' }],
      status: 415,
      code: 'UNSUPPORTED_MEDIA'
    },
    {
      name: 'no media',
      files: [],
      status: 422,
      code: 'MEDIA_REQUIRED'
    },
    {
      name: 'mixed video and image',
      files: [
        { buffer: MP4, type: 'video/mp4', name: 'v.mp4' },
        { buffer: PNG, type: 'image/png', name: 'p.png' }
      ],
      status: 422,
      code: 'MIXED_MEDIA'
    },
    {
      name: 'two videos',
      files: [
        { buffer: MP4, type: 'video/mp4', name: 'a.mp4' },
        { buffer: MP4, type: 'video/mp4', name: 'b.mp4' }
      ],
      status: 422,
      code: 'TOO_MANY_VIDEOS'
    },
    {
      name: 'image above the byte ceiling',
      files: [{ buffer: Buffer.concat([PNG, Buffer.alloc(50001)]), type: 'image/png', name: 'big.png' }],
      status: 413,
      code: 'FILE_TOO_LARGE'
    },
    {
      name: 'unexpected file field',
      files: [{ buffer: PNG, type: 'image/png', name: 'x.png', field: 'other' }],
      status: 422,
      code: 'UNEXPECTED_FILE'
    }
  ];

  for (const entry of cases) {
    const response = await submit(base, defaultFields(), entry.files);
    assert.equal(response.status, entry.status, `${entry.name}: ${await response.clone().text()}`);
    assert.equal((await response.json()).error.code, entry.code, entry.name);
  }

  const badFields = [
    [{ saidOn: '2024-05-01' }, 'INVALID_DATE'],
    [{ saidOn: 'not a date' }, 'INVALID_DATE'],
    [{ sourceUrl: 'javascript:alert(1)' }, 'INVALID_URL'],
    [{ party: 'unknown' }, 'INVALID_PARTY'],
    [{ party: 'other', partyOther: '<b></b>' }, 'TEXT_TOO_SHORT'],
    [{ attest: '' }, 'ATTESTATION_REQUIRED'],
    [{ summary: '<b></b>' }, 'TEXT_TOO_SHORT']
  ];
  for (const [override, code] of badFields) {
    const response = await submit(base, defaultFields(override));
    assert.equal(response.status, 422, code);
    assert.equal((await response.json()).error.code, code);
  }

  assert.equal(app.repo.count(), 0);
  assert.deepEqual(await fsp.readdir(path.join(config.dataDir, 'uploads')), []);
  assert.deepEqual(await fsp.readdir(path.join(config.dataDir, 'tmp')), []);
});

test('a valid video upload round trips with byte range support', async (t) => {
  const { base } = await makeServer(t);
  const response = await submit(base, defaultFields({ summary: 'A short video statement recorded in Nairobi.', sourceUrl: '' }), [
    { buffer: MP4, type: 'video/mp4', name: 'clip.mp4' }
  ]);
  assert.equal(response.status, 201, await response.clone().text());
  const { item } = await response.json();
  assert.equal(item.mediaKind, 'video');
  assert.equal(item.sourceUrl, null);
  const media = await fetch(`${base}${item.media[0].url}`, { headers: { Range: 'bytes=0-15' } });
  assert.equal(media.status, 206);
  assert.equal(media.headers.get('content-type'), 'video/mp4');
  assert.deepEqual(Buffer.from(await media.arrayBuffer()), MP4.subarray(0, 16));
});

test('records are append only and tampering breaks the seal and blocks media', async (t) => {
  const { base, config, app } = await makeServer(t);
  const first = await (await submit(base)).json();
  const second = await (await submit(base, defaultFields({ summary: 'A second verified statement for the chain.' }))).json();
  assert.equal(first.item.integrity.ok, true);
  assert.equal(second.item.integrity.ok, true);
  assert.notEqual(first.item.integrity.seal, second.item.integrity.seal);

  const before = await (await fetch(`${base}/api/integrity`)).json();
  assert.deepEqual({ ok: before.ok, records: before.records, filesChecked: before.filesChecked }, { ok: true, records: 2, filesChecked: 2 });

  const dbPath = path.join(config.dataDir, 'sauti.db');
  const direct = new DatabaseSync(dbPath);
  assert.throws(() => direct.prepare('UPDATE statements SET summary = ? WHERE id = ?').run('Rewritten', first.item.id), /append only/);
  assert.throws(() => direct.prepare('DELETE FROM statements WHERE id = ?').run(first.item.id), /append only/);
  assert.throws(() => direct.prepare('DELETE FROM submission_guards').run(), /append only/);
  direct.exec('DROP TRIGGER statementsAreAppendOnlyUpdate');
  direct.prepare('UPDATE statements SET summary = ? WHERE id = ?').run('Rewritten by an intruder', first.item.id);
  direct.close();

  const after = await (await fetch(`${base}/api/integrity`)).json();
  assert.equal(after.ok, false);
  const detail = await (await fetch(`${base}/api/statements/${first.item.id}`)).json();
  assert.equal(detail.item.integrity.ok, false);

  const uploadFiles = await fsp.readdir(path.join(config.dataDir, 'uploads'));
  for (const uploadFile of uploadFiles) {
    await fsp.writeFile(path.join(config.dataDir, 'uploads', uploadFile), Buffer.concat([Buffer.from('not an image'), Buffer.alloc(20)]));
  }
  const blocked = await fetch(`${base}${second.item.media[0].url}`);
  assert.equal(blocked.status, 409);
  assert.equal((await blocked.json()).error.code, 'MEDIA_INTEGRITY_FAILED');
  assert.equal(app.repo.getMedia(second.item.media[0].id).mime, 'image/png');
});

test('video posters are sealed, verified, refused when tampered and hidden after archiving', async (t) => {
  const { base, config, app } = await makeServer(t);
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, 0xff, 0xd9]);
  const digest = (value) => crypto.createHash('sha256').update(value).digest('hex');
  const videoName = `file_${'b'.repeat(32)}.mp4`;
  const posterName = `poster_${'a'.repeat(32)}.jpg`;
  const uploadsDir = path.join(config.dataDir, 'uploads');
  await fsp.writeFile(path.join(uploadsDir, videoName), MP4);
  await fsp.writeFile(path.join(uploadsDir, posterName), jpeg);
  const fields = validateStatementFields(defaultFields({
    summary: 'A video entry with an archive poster image attached.',
    sourceUrl: ''
  }));
  const created = app.repo.insertStatement(fields, [{
    kind: 'video', mime: 'video/mp4', ext: 'mp4', size: MP4.length, sha256: digest(MP4), diskName: videoName,
    posterName, posterSha256: digest(jpeg), posterSize: jpeg.length
  }]);
  assert.match(created.media[0].posterUrl, /^\/api\/media\/md_[a-f0-9]{24}\/poster$/);

  const poster = await fetch(`${base}${created.media[0].posterUrl}`);
  assert.equal(poster.status, 200);
  assert.equal(poster.headers.get('content-type'), 'image/jpeg');
  assert.equal(poster.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(poster.headers.get('content-security-policy'), "default-src 'none'; sandbox");
  assert.deepEqual(Buffer.from(await poster.arrayBuffer()), jpeg);

  const intact = await (await fetch(`${base}/api/integrity`)).json();
  assert.deepEqual({ ok: intact.ok, filesChecked: intact.filesChecked }, { ok: true, filesChecked: 2 });

  await fsp.writeFile(path.join(uploadsDir, posterName), Buffer.concat([Buffer.from('tampered'), jpeg]));
  const blocked = await fetch(`${base}${created.media[0].posterUrl}`);
  assert.equal(blocked.status, 409);
  assert.equal((await blocked.json()).error.code, 'MEDIA_INTEGRITY_FAILED');
  const broken = await (await fetch(`${base}/api/integrity`)).json();
  assert.equal(broken.ok, false);

  app.repo.archiveStatement(created.id, 'This information could not be verified.');
  const archivedVideo = await fetch(`${base}${created.media[0].url}`);
  assert.equal(archivedVideo.status, 410);
  const archivedPoster = await fetch(`${base}${created.media[0].posterUrl}`);
  assert.equal(archivedPoster.status, 410);
});

test('the same network cannot publish the same statement twice and no raw address is stored', async (t) => {
  const { base, config, app } = await makeServer(t, { trustProxy: true });
  const ipA = { 'X-Forwarded-For': '203.0.113.9' };
  const ipB = { 'X-Forwarded-For': '198.51.100.4' };

  const first = await submit(base, defaultFields(), undefined, ipA);
  assert.equal(first.status, 201);
  const created = await first.json();
  assert.equal(app.repo.count(), 1);

  const duplicate = await submit(base, defaultFields(), undefined, ipA);
  assert.equal(duplicate.status, 409);
  assert.equal((await duplicate.json()).error.code, 'DUPLICATE_SUBMISSION');

  const markupVariant = await submit(base, defaultFields({
    summary: '  <b>Leaders must listen to the young people of Kenya.</b>  '
  }), undefined, ipA);
  assert.equal(markupVariant.status, 409);
  assert.equal((await markupVariant.json()).error.code, 'DUPLICATE_SUBMISSION');

  const uploadsAfterDuplicate = await fsp.readdir(path.join(config.dataDir, 'uploads'));
  assert.equal(uploadsAfterDuplicate.length, 1);
  assert.deepEqual(await fsp.readdir(path.join(config.dataDir, 'tmp')), []);

  const spoofedChain = await submit(base, defaultFields(), undefined, { 'X-Forwarded-For': '192.0.2.200, 203.0.113.9' });
  assert.equal(spoofedChain.status, 409);
  assert.equal((await spoofedChain.json()).error.code, 'DUPLICATE_SUBMISSION');

  const variety = await submit(base, defaultFields({ summary: 'A second statement from the same network.' }), undefined, ipA);
  assert.equal(variety.status, 201);

  const invalid = await submit(base, defaultFields({ summary: '<b></b>', speaker: 'Another Speaker' }), undefined, ipA);
  assert.equal(invalid.status, 422);
  const corrected = await submit(base, defaultFields({ summary: 'A corrected statement from the same network.' }), undefined, ipA);
  assert.equal(corrected.status, 201);

  const sameContentOtherNetwork = await submit(base, defaultFields(), undefined, ipB);
  assert.equal(sameContentOtherNetwork.status, 201);

  const empty = await submit(base, defaultFields({ summary: 'A statement without media should not use a guard.' }), [], ipA);
  assert.equal(empty.status, 422);
  assert.equal(app.repo.count(), 4);

  const integrity = await (await fetch(`${base}/api/integrity`)).json();
  assert.deepEqual({ ok: integrity.ok, records: integrity.records, filesChecked: integrity.filesChecked }, { ok: true, records: 4, filesChecked: 4 });

  const direct = new DatabaseSync(path.join(config.dataDir, 'sauti.db'));
  const guards = direct.prepare('SELECT ipHash, fingerprint, statementId FROM submission_guards').all();
  direct.close();
  assert.equal(guards.length, 4);
  for (const guard of guards) {
    assert.match(guard.ipHash, /^[a-f0-9]{64}$/);
    assert.match(guard.fingerprint, /^[a-f0-9]{64}$/);
    assert.equal(guard.ipHash.includes('203.0.113.9'), false);
    assert.equal(guard.ipHash.includes('198.51.100.4'), false);
    assert.match(guard.statementId, /^st_[a-f0-9]{24}$/);
  }
  assert.equal(created.item.id, guards.find((guard) => guard.statementId === created.item.id).statementId);
});

test('forwarded address headers are ignored unless proxy trust is enabled', async (t) => {
  const { base, config } = await makeServer(t, { trustProxy: false });
  const first = await submit(base, defaultFields(), undefined, { 'X-Forwarded-For': '203.0.113.10' });
  assert.equal(first.status, 201);
  const spoofed = await submit(base, defaultFields(), undefined, { 'X-Forwarded-For': '203.0.113.11', 'X-Real-IP': '203.0.113.12' });
  assert.equal(spoofed.status, 409);
  assert.equal((await spoofed.json()).error.code, 'DUPLICATE_SUBMISSION');

  const direct = new DatabaseSync(path.join(config.dataDir, 'sauti.db'));
  const guards = direct.prepare('SELECT ipHash FROM submission_guards').all();
  direct.close();
  assert.equal(guards.length, 1);
  assert.equal(guards[0].ipHash.includes('203.0.113.10'), false);
});

test('document pages render default and record link previews with escaped metadata', async (t) => {
  const { base } = await makeServer(t);

  for (const pathName of ['/', '/index.html']) {
    const response = await fetch(`${base}${pathName}`);
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /^text\/html; charset=utf-8/);
    const html = await response.text();
    assert.equal(html.includes('<!--PREVIEW_META-->'), false);
    assert.equal(/<title>[^<]*<\/title>/.exec(html)?.[0], '<title>Sauti ya Wananchi | What they said, on the record</title>');
    assert.equal(
      metaNameContent(html, 'description'),
      'A secure public archive of statements by Kenyan leaders, from the Gen Z protests of June 2024 to today. Sourced, searchable and sealed against tampering.'
    );
    assert.ok(html.includes(`<link rel="canonical" href="${base}/">`));
    assert.equal(metaContent(html, 'og:title'), 'Sauti ya Wananchi | What they said, on the record');
    assert.equal(metaContent(html, 'og:url'), `${base}/`);
    assert.equal(metaContent(html, 'og:image'), `${base}/og-default.jpg`);
    assert.equal(metaContent(html, 'og:type'), 'website');
    assert.equal(metaNameContent(html, 'twitter:card'), 'summary_large_image');
    assert.equal(metaNameContent(html, 'twitter:image'), `${base}/og-default.jpg`);
  }

  const head = await fetch(`${base}/`, { method: 'HEAD' });
  assert.equal(head.status, 200);
  const headHtml = await fetch(`${base}/`).then((response) => response.text());
  assert.equal(Number(head.headers.get('content-length')), Buffer.byteLength(headHtml));
  assert.equal(await head.text(), '');

  const fallback = await fetch(`${base}/og-default.jpg`);
  assert.equal(fallback.status, 200);
  assert.equal(fallback.headers.get('content-type'), 'image/jpeg');
  const fallbackBytes = Buffer.from(await fallback.arrayBuffer());
  assert.deepEqual([...fallbackBytes.subarray(0, 3)], [0xff, 0xd8, 0xff]);
  assert.ok(fallbackBytes.length > 1000);

  const uploaded = await (await submit(base, defaultFields({
    summary: 'The people said "No" & <b>refused</b> the Bill.',
    speaker: 'O\'Brien & "Mwangi" <b>Jr</b>'
  }))).json();
  const record = await fetch(`${base}/?statement=${uploaded.item.id}`);
  assert.equal(record.status, 200);
  assert.equal(record.headers.get('cache-control'), 'no-cache');
  const recordHtml = await record.text();
  const title = 'O&#39;Brien &amp; &quot;Mwangi&quot; Jr — United Democratic Alliance | Sauti ya Wananchi';
  const description = 'The people said &quot;No&quot; &amp; refused the Bill.';
  assert.equal(/<title>[^<]*<\/title>/.exec(recordHtml)?.[0], `<title>${title}</title>`);
  assert.equal(metaNameContent(recordHtml, 'description'), description);
  assert.equal(metaContent(recordHtml, 'og:title'), title);
  assert.equal(metaContent(recordHtml, 'og:description'), description);
  assert.equal(metaContent(recordHtml, 'og:type'), 'article');
  assert.equal(metaContent(recordHtml, 'og:url'), `${base}/?statement=${uploaded.item.id}`);
  assert.ok(recordHtml.includes(`<link rel="canonical" href="${base}/?statement=${uploaded.item.id}">`));
  assert.equal(metaContent(recordHtml, 'og:image'), `${base}${uploaded.item.media[0].url}`);
  assert.equal(metaContent(recordHtml, 'og:image:alt'), 'O&#39;Brien &amp; &quot;Mwangi&quot; Jr (United Democratic Alliance) archive evidence');
  assert.equal(metaNameContent(recordHtml, 'twitter:title'), title);
  assert.equal(metaNameContent(recordHtml, 'twitter:description'), description);
  assert.equal(metaNameContent(recordHtml, 'twitter:image'), `${base}${uploaded.item.media[0].url}`);
  assert.equal(recordHtml.includes('The people said "No" & refused the Bill.'), false);
  assert.equal(recordHtml.includes('<b>refused</b>'), false);

  const headRecord = await fetch(`${base}/?statement=${uploaded.item.id}`, { method: 'HEAD' });
  assert.equal(headRecord.status, 200);
  assert.equal(Number(headRecord.headers.get('content-length')), Buffer.byteLength(recordHtml));
  assert.equal(await headRecord.text(), '');
});

test('statement previews use video posters and fall back safely for missing or archived records', async (t) => {
  const { base, app } = await makeServer(t);
  const digest = (value) => crypto.createHash('sha256').update(value).digest('hex');

  const videoFields = validateStatementFields(defaultFields({
    summary: 'A video without a poster falls back to the branded share image.',
    speaker: 'Video Speaker',
    sourceUrl: ''
  }));
  const videoOnly = app.repo.insertStatement(videoFields, [{
    kind: 'video', mime: 'video/mp4', ext: 'mp4', size: MP4.length, sha256: digest(MP4),
    diskName: `file_${'1'.repeat(32)}.mp4`, posterName: null, posterSha256: null, posterSize: null
  }]);
  const videoHtml = await fetch(`${base}/?statement=${videoOnly.id}`).then((response) => response.text());
  assert.equal(metaContent(videoHtml, 'og:image'), `${base}/og-default.jpg`);
  assert.equal(
    metaContent(videoHtml, 'og:title'),
    'Video Speaker — United Democratic Alliance | Sauti ya Wananchi'
  );
  assert.equal(metaContent(videoHtml, 'og:image:alt'), 'Sauti ya Wananchi — What they said, on the record.');

  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, 0xff, 0xd9]);
  const posterFields = validateStatementFields(defaultFields({
    summary: 'A video with an archive poster shares that poster as its preview image.',
    speaker: 'Poster Speaker',
    sourceUrl: ''
  }));
  const posterVideo = app.repo.insertStatement(posterFields, [{
    kind: 'video', mime: 'video/mp4', ext: 'mp4', size: MP4.length, sha256: digest(MP4),
    diskName: `file_${'2'.repeat(32)}.mp4`,
    posterName: `poster_${'3'.repeat(32)}.jpg`, posterSha256: digest(jpeg), posterSize: jpeg.length
  }]);
  const posterHtml = await fetch(`${base}/?statement=${posterVideo.id}`).then((response) => response.text());
  assert.equal(metaContent(posterHtml, 'og:image'), `${base}${posterVideo.media[0].posterUrl}`);
  assert.equal(metaContent(posterHtml, 'og:image:alt'), 'Poster Speaker (United Democratic Alliance) archive evidence');

  app.repo.archiveStatement(posterVideo.id, 'This information could not be verified.');
  for (const route of [
    `/?statement=${posterVideo.id}`,
    '/?statement=not-a-statement-id',
    `/?statement=st_${'0'.repeat(24)}`
  ]) {
    const html = await fetch(`${base}${route}`).then((response) => response.text());
    assert.equal(/<title>[^<]*<\/title>/.exec(html)?.[0], '<title>Sauti ya Wananchi | What they said, on the record</title>');
    assert.equal(metaContent(html, 'og:type'), 'website');
    assert.equal(metaContent(html, 'og:url'), `${base}/`);
    assert.equal(metaContent(html, 'og:image'), `${base}/og-default.jpg`);
    assert.ok(html.includes(`<link rel="canonical" href="${base}/">`));
    assert.equal(html.includes('archive poster shares that poster'), false);
  }

  const longFields = validateStatementFields(defaultFields({
    summary: `Preview text ${'word '.repeat(80)}ends here.`,
    speaker: 'Long Summary',
    sourceUrl: ''
  }));
  const longRecord = app.repo.insertStatement(longFields, [{
    kind: 'image', mime: 'image/png', ext: 'png', size: PNG.length, sha256: digest(PNG),
    diskName: `file_${'4'.repeat(32)}.png`, posterName: null, posterSha256: null, posterSize: null
  }]);
  const longHtml = await fetch(`${base}/?statement=${longRecord.id}`).then((response) => response.text());
  const longDescription = metaContent(longHtml, 'og:description');
  assert.ok(Array.from(longDescription).length <= 200);
  assert.ok(longDescription.endsWith('…'));
  assert.ok(/^Preview text word/.test(longDescription));
});

test('preview origins honour trusted proxy headers and ignore untrusted ones', async (t) => {
  const trusted = await makeServer(t, { trustProxy: true });
  const forwarded = await fetch(`${trusted.base}/`, {
    headers: { 'X-Forwarded-Host': 'archive.example', 'X-Forwarded-Proto': 'https' }
  }).then((response) => response.text());
  assert.ok(forwarded.includes('<link rel="canonical" href="https://archive.example/">'));
  assert.equal(metaContent(forwarded, 'og:image'), 'https://archive.example/og-default.jpg');
  assert.equal(metaContent(forwarded, 'og:url'), 'https://archive.example/');

  const untrusted = await makeServer(t, { trustProxy: false });
  const ignored = await fetch(`${untrusted.base}/`, {
    headers: { 'X-Forwarded-Host': 'evil.example', 'X-Forwarded-Proto': 'https' }
  }).then((response) => response.text());
  assert.ok(ignored.includes(`<link rel="canonical" href="${untrusted.base}/">`));
  assert.equal(metaContent(ignored, 'og:image'), `${untrusted.base}/og-default.jpg`);
  assert.equal(ignored.includes('evil.example'), false);
});

test('uploads are rate limited per client and static path tricks do not expose files', async (t) => {
  const { base } = await makeServer(t, { uploadLimitPerHour: 2 });
  const first = await submit(base, defaultFields({ summary: 'Rate limit statement number one.' }));
  assert.equal(first.status, 201);
  const second = await submit(base, defaultFields({ summary: 'Rate limit statement number two.' }));
  assert.equal(second.status, 201);
  const limited = await submit(base, defaultFields({ summary: 'Rate limit statement number three.' }));
  assert.equal(limited.status, 429);
  assert.equal((await limited.json()).error.code, 'RATE_LIMITED');
  assert.ok(Number(limited.headers.get('retry-after')) > 0);

  for (const pathName of ['/.env', '/../.env', '/fonts/../server.js', '/api/statements/../../etc/passwd', '/api/media/not_a_media_id']) {
    const response = await fetch(`${base}${pathName}`);
    assert.ok([404, 400].includes(response.status), `${pathName} returned ${response.status}`);
    const text = await response.text();
    assert.equal(text.includes('APP_SECRET'), false);
  }
});
