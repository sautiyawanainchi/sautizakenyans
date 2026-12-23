import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fsp from 'node:fs/promises';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createApp } from '../src/app.js';
import { ROOT_DIR } from '../src/config.js';
import {
  HttpError,
  detectMedia,
  sanitizeOptionalUrl,
  sanitizeText,
  validateStatementFields
} from '../src/security.js';

const ADMIN_KEY = 'test_admin_key_0123456789abcdef';
const APP_SECRET = 'test_signing_secret_0123456789abcdef0123456789abcdef';
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=', 'base64');
const MP4 = Buffer.concat([
  Buffer.from([0, 0, 0, 24]),
  Buffer.from('ftypisom'),
  Buffer.from([0, 0, 2, 0]),
  Buffer.from('isomiso2mp41'),
  Buffer.alloc(24)
]);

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

async function makeServer(t, overrides = {}) {
  const tempRoot = await fsp.mkdtemp(path.join(os.tmpdir(), 'sautitest'));
  const config = {
    rootDir: ROOT_DIR,
    host: '127.0.0.1',
    port: 0,
    adminKey: ADMIN_KEY,
    appSecret: APP_SECRET,
    dataDir: path.join(tempRoot, 'data'),
    publicDir: path.join(ROOT_DIR, 'public'),
    maxVideoBytes: 120000,
    maxImageBytes: 50000,
    maxRequestBytes: 160000,
    secureCookies: false,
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

async function login(base) {
  const response = await fetch(`${base}/api/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key: ADMIN_KEY })
  });
  assert.equal(response.status, 200);
  const payload = await response.json();
  const cookie = response.headers.get('set-cookie').split(';')[0];
  return { cookie, csrf: payload.csrf, setCookie: response.headers.get('set-cookie') };
}

async function submit(base, auth, fields = defaultFields(), files = [{ buffer: PNG, type: 'image/png', name: 'photo.png' }], extraHeaders = {}) {
  const form = buildForm(fields, files);
  if (fields === null) {
    // A form with files only is built by callers passing an empty object.
  }
  return fetch(`${base}/api/statements`, {
    method: 'POST',
    headers: {
      Cookie: auth.cookie,
      'X-CSRF-Token': auth.csrf,
      ...extraHeaders
    },
    body: form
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

test('media detection relies on file signatures and validates server fields', () => {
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
  assert.throws(() => validateStatementFields(defaultFields({ saidOn: '2024-02-29' })), HttpError);
  assert.throws(() => validateStatementFields(defaultFields({ saidOn: '2024-05-31' })), HttpError);
  assert.throws(() => validateStatementFields(defaultFields({ saidOn: '2030-01-01' }), new Date('2026-12-23T00:00:00Z')), HttpError);
  assert.throws(() => validateStatementFields(defaultFields({ attest: '' })), HttpError);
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

  const integrity = await (await fetch(`${base}/api/integrity`)).json();
  assert.equal(integrity.ok, true);
  assert.equal(integrity.records, 0);
});

test('the upload desk requires a session, same origin request and CSRF token', async (t) => {
  const { base } = await makeServer(t);
  const anonymous = await fetch(`${base}/api/statements`, {
    method: 'POST',
    body: buildForm(defaultFields(), [{ buffer: PNG, type: 'image/png', name: 'a.png' }])
  });
  assert.equal(anonymous.status, 401);

  const wrong = await fetch(`${base}/api/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key: 'wrong' })
  });
  assert.equal(wrong.status, 401);
  assert.equal((await wrong.json()).error.code, 'INVALID_KEY');

  const auth = await login(base);
  assert.match(auth.setCookie, /HttpOnly/);
  assert.match(auth.setCookie, /SameSite=Strict/);
  assert.match(auth.setCookie, /Path=\//);

  const session = await (await fetch(`${base}/api/session`, { headers: { Cookie: auth.cookie } })).json();
  assert.equal(session.authenticated, true);
  assert.equal(session.csrf, auth.csrf);

  const noCsrf = await submit(base, { cookie: auth.cookie, csrf: 'wrong' });
  assert.equal(noCsrf.status, 403);
  assert.equal((await noCsrf.json()).error.code, 'CSRF_FAILED');

  const crossOrigin = await submit(base, auth, defaultFields(), [{ buffer: PNG, type: 'image/png', name: 'a.png' }], { Origin: 'https://attacker.example' });
  assert.equal(crossOrigin.status, 403);
  assert.equal((await crossOrigin.json()).error.code, 'ORIGIN_REJECTED');

  const logoutCrossOrigin = await fetch(`${base}/api/session`, {
    method: 'DELETE',
    headers: { Cookie: auth.cookie, 'X-CSRF-Token': auth.csrf, Origin: 'https://attacker.example' }
  });
  assert.equal(logoutCrossOrigin.status, 403);

  const logout = await fetch(`${base}/api/session`, {
    method: 'DELETE',
    headers: { Cookie: auth.cookie, 'X-CSRF-Token': auth.csrf }
  });
  assert.equal(logout.status, 204);
  const afterLogout = await fetch(`${base}/api/statements`, {
    method: 'POST',
    headers: { Cookie: auth.cookie, 'X-CSRF-Token': auth.csrf },
    body: buildForm(defaultFields(), [{ buffer: PNG, type: 'image/png', name: 'a.png' }])
  });
  assert.equal(afterLogout.status, 401);
});

test('valid uploads are sanitised, stored under random private names and served safely', async (t) => {
  const { base, app, config } = await makeServer(t);
  const auth = await login(base);
  const fields = defaultFields({
    summary: '<script>alert(1)</script>  We have heard the people of Kenya. <b>We concede.</b> ',
    speaker: "O'Brien; DROP TABLE statements; --",
    location: 'State House <i>Nairobi</i>',
    sourceUrl: 'https://example.org/report?x=1&y=2'
  });
  const response = await submit(base, auth, fields, [{ buffer: PNG, type: 'image/png', name: '../../evil name.png' }]);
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

test('malicious, mismatched and oversized uploads are rejected without leaving files behind', async (t) => {
  const { base, config, app } = await makeServer(t);
  const auth = await login(base);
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
    const response = await submit(base, auth, defaultFields(), entry.files);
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
    const response = await submit(base, auth, defaultFields(override));
    assert.equal(response.status, 422, code);
    assert.equal((await response.json()).error.code, code);
  }

  assert.equal(app.repo.count(), 0);
  assert.deepEqual(await fsp.readdir(path.join(config.dataDir, 'uploads')), []);
  assert.deepEqual(await fsp.readdir(path.join(config.dataDir, 'tmp')), []);
});

test('a valid video upload round trips with byte range support', async (t) => {
  const { base } = await makeServer(t);
  const auth = await login(base);
  const response = await submit(base, auth, defaultFields({ summary: 'A short video statement recorded in Nairobi.', sourceUrl: '' }), [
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
  const auth = await login(base);
  const first = await (await submit(base, auth, defaultFields())).json();
  const second = await (await submit(base, auth, defaultFields({ summary: 'A second verified statement for the chain.' }))).json();
  assert.equal(first.item.integrity.ok, true);
  assert.equal(second.item.integrity.ok, true);
  assert.notEqual(first.item.integrity.seal, second.item.integrity.seal);

  const before = await (await fetch(`${base}/api/integrity`)).json();
  assert.deepEqual({ ok: before.ok, records: before.records, filesChecked: before.filesChecked }, { ok: true, records: 2, filesChecked: 2 });

  const dbPath = path.join(config.dataDir, 'sauti.db');
  const direct = new DatabaseSync(dbPath);
  assert.throws(() => direct.prepare('UPDATE statements SET summary = ? WHERE id = ?').run('Rewritten', first.item.id), /append only/);
  assert.throws(() => direct.prepare('DELETE FROM statements WHERE id = ?').run(first.item.id), /append only/);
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

test('video posters are sealed, verified and refused when tampered', async (t) => {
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
});

test('login attempts are rate limited and static path tricks do not expose files', async (t) => {
  const { base } = await makeServer(t);
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const response = await fetch(`${base}/api/session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: `wrong_key_${attempt}` })
    });
    assert.equal(response.status, 401);
  }
  const limited = await fetch(`${base}/api/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key: ADMIN_KEY })
  });
  assert.equal(limited.status, 429);
  assert.ok(Number(limited.headers.get('retry-after')) > 0);

  for (const pathName of ['/.env', '/../.env', '/fonts/../server.js', '/api/statements/../../etc/passwd', '/api/media/not_a_media_id']) {
    const response = await fetch(`${base}${pathName}`);
    assert.ok([404, 400].includes(response.status), `${pathName} returned ${response.status}`);
    const text = await response.text();
    assert.equal(text.includes('APP_SECRET'), false);
    assert.equal(text.includes('ADMIN_KEY'), false);
  }
  const wrongType = await fetch(`${base}/api/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    body: '{"key":"x"}'
  });
  assert.equal(wrongType.status, 415);
});
