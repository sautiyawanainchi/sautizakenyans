import crypto from 'node:crypto';

export class HttpError extends Error {
  constructor(status, code, message, field) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
    this.field = field;
  }
}

export const PARTIES = [
  { slug: 'uda', name: 'United Democratic Alliance', short: 'UDA', color: '#C79A18' },
  { slug: 'odm', name: 'Orange Democratic Movement', short: 'ODM', color: '#E46C0A' },
  { slug: 'wiper', name: 'Wiper Patriotic Front', short: 'WPF', color: '#16805C' },
  { slug: 'jubilee', name: 'Jubilee Party', short: 'Jubilee', color: '#B3261E' },
  { slug: 'fordkenya', name: 'Ford Kenya', short: 'Ford Kenya', color: '#1B6E8C' },
  { slug: 'dcp', name: 'Democracy for the Citizens Party', short: 'DCP', color: '#563D8C' },
  { slug: 'independent', name: 'Independent', short: 'Independent', color: '#5D625C' },
  { slug: 'other', name: 'Other affiliation', short: 'Other', color: '#5D625C' }
];

const PARTY_BY_SLUG = new Map(PARTIES.map((party) => [party.slug, party]));
export const MIN_SAID_ON = '2024-06-01';
export const ALLOWED_IMAGE_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);
export const ALLOWED_VIDEO_MIME = new Set(['video/mp4', 'video/webm']);
export const ALLOWED_UPLOAD_MIME = new Set([...ALLOWED_IMAGE_MIME, ...ALLOWED_VIDEO_MIME]);

const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g;
const INVISIBLE_MARKS = /[\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g;

/**
 * Normalises untrusted text into a single plain text value.
 * Markup, control characters and invisible direction overrides never survive.
 */
export function sanitizeText(value, { maxLength = 600, minLength = 1, multiline = false, field = 'text', label = 'This field' } = {}) {
  if (typeof value !== 'string') {
    throw new HttpError(422, 'INVALID_TEXT', `${label} must be text.`, field);
  }
  if (value.length > 20000) {
    throw new HttpError(422, 'TEXT_TOO_LONG', `${label} is too long.`, field);
  }

  let text = value.normalize('NFKC');
  text = text.replace(CONTROL_CHARS, '');
  text = text.replace(INVISIBLE_MARKS, '');
  text = text.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ');
  for (let pass = 0; pass < 5; pass += 1) {
    const cleaned = text.replace(/<\/?[a-zA-Z!][^>]*>/g, ' ');
    if (cleaned === text) break;
    text = cleaned;
  }
  text = text.replace(/[<>]/g, ' ');

  if (multiline) {
    text = text.replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n');
    text = text.trim();
  } else {
    text = text.replace(/\s+/g, ' ').trim();
  }
  text = text.replace(/ {2,}/g, ' ');

  const characters = Array.from(text);
  if (characters.length > maxLength) {
    throw new HttpError(422, 'TEXT_TOO_LONG', `${label} must be ${maxLength} characters or fewer.`, field);
  }
  if (characters.length < minLength) {
    throw new HttpError(422, 'TEXT_TOO_SHORT', `${label} is too short.`, field);
  }
  return text;
}

export function sanitizeOptionalUrl(value, { field = 'sourceUrl', label = 'Source link' } = {}) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') {
    throw new HttpError(422, 'INVALID_URL', `${label} is invalid.`, field);
  }
  const raw = value.normalize('NFKC').replace(CONTROL_CHARS, '').replace(INVISIBLE_MARKS, '').trim();
  if (!raw) return null;
  if (raw.length > 500 || /[<>"'`\s]/.test(raw)) {
    throw new HttpError(422, 'INVALID_URL', `${label} must be a plain web address.`, field);
  }

  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    throw new HttpError(422, 'INVALID_URL', `${label} must be a complete web address.`, field);
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new HttpError(422, 'INVALID_URL', `${label} must start with https or http.`, field);
  }
  if (parsed.username || parsed.password) {
    throw new HttpError(422, 'INVALID_URL', `${label} must not contain login details.`, field);
  }
  if (!parsed.hostname || parsed.hostname.length > 253) {
    throw new HttpError(422, 'INVALID_URL', `${label} has an invalid host.`, field);
  }
  const normalized = parsed.href;
  if (normalized.length > 500) {
    throw new HttpError(422, 'INVALID_URL', `${label} is too long.`, field);
  }
  return normalized;
}

function isValidCalendarDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function validateSaidOn(value, now = new Date()) {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!isValidCalendarDate(text)) {
    throw new HttpError(422, 'INVALID_DATE', 'Give the date as a real calendar day.', 'saidOn');
  }
  if (text < MIN_SAID_ON) {
    throw new HttpError(422, 'INVALID_DATE', 'Records begin on 1 June 2024.', 'saidOn');
  }
  const today = now.toISOString().slice(0, 10);
  if (text > today) {
    throw new HttpError(422, 'INVALID_DATE', 'The date said cannot be in the future.', 'saidOn');
  }
  return text;
}

export function validateStatementFields(rawFields, now = new Date()) {
  if (!rawFields['attest'] || rawFields['attest'] !== 'yes') {
    throw new HttpError(422, 'ATTESTATION_REQUIRED', 'Confirm that the submission is accurate and sourced.', 'attest');
  }

  const summary = sanitizeText(rawFields['summary'], {
    maxLength: 600,
    minLength: 12,
    multiline: true,
    field: 'summary',
    label: 'What was said'
  });
  const speaker = sanitizeText(rawFields['speaker'], {
    maxLength: 80,
    minLength: 2,
    field: 'speaker',
    label: 'Speaker'
  });
  const location = sanitizeText(rawFields['location'], {
    maxLength: 100,
    minLength: 2,
    field: 'location',
    label: 'Place'
  });

  const partySlug = typeof rawFields['party'] === 'string' ? rawFields['party'].trim().toLowerCase() : '';
  const party = PARTY_BY_SLUG.get(partySlug);
  if (!party) {
    throw new HttpError(422, 'INVALID_PARTY', 'Choose a valid political affiliation.', 'party');
  }

  let partyName = party.name;
  if (party.slug === 'other') {
    partyName = sanitizeText(rawFields['partyOther'], {
      maxLength: 60,
      minLength: 2,
      field: 'partyOther',
      label: 'Affiliation name'
    });
  }

  const saidOn = validateSaidOn(rawFields['saidOn'], now);
  const sourceUrl = sanitizeOptionalUrl(rawFields['sourceUrl']);

  return {
    summary,
    speaker,
    party: party.slug,
    partyName,
    location,
    saidOn,
    sourceUrl
  };
}

export function safeEqual(left, right) {
  const a = crypto.createHash('sha256').update(String(left)).digest();
  const b = crypto.createHash('sha256').update(String(right)).digest();
  return crypto.timingSafeEqual(a, b);
}

export function safeEqualHex(left, right) {
  if (typeof left !== 'string' || typeof right !== 'string') return false;
  if (!/^[a-f0-9]+$/.test(left) || !/^[a-f0-9]+$/.test(right)) return false;
  const a = Buffer.from(left, 'hex');
  const b = Buffer.from(right, 'hex');
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}

export function randomToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('hex');
}

export function randomId(prefix, bytes = 8) {
  return `${prefix}_${crypto.randomBytes(bytes).toString('hex')}`;
}

export function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

/** Identifies supported media from its leading bytes. The declared name is never trusted. */
export function detectMedia(head) {
  if (!Buffer.isBuffer(head) || head.length < 12) return null;

  if (
    head.length >= 8 &&
    head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47 &&
    head[4] === 0x0d && head[5] === 0x0a && head[6] === 0x1a && head[7] === 0x0a
  ) {
    return { mime: 'image/png', ext: 'png', kind: 'image' };
  }
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg', kind: 'image' };
  }
  if (
    head.subarray(0, 4).toString('ascii') === 'RIFF' &&
    head.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mime: 'image/webp', ext: 'webp', kind: 'image' };
  }
  if (head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3) {
    return { mime: 'video/webm', ext: 'webm', kind: 'video' };
  }
  if (head.length >= 16 && head.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = head.subarray(8, 12).toString('ascii');
    const videoBrands = new Set(['isom', 'iso2', 'iso4', 'iso5', 'iso6', 'mp41', 'mp42', 'avc1', 'M4V ', 'dash', 'MSNV', '3gp4']);
    if (videoBrands.has(brand)) {
      return { mime: 'video/mp4', ext: 'mp4', kind: 'video' };
    }
  }
  return null;
}

export class RateLimiter {
  constructor() {
    this.buckets = new Map();
  }

  consume(key, limit, windowMs, now = Date.now()) {
    const cutoff = now - windowMs;
    const recent = (this.buckets.get(key) || []).filter((stamp) => stamp > cutoff);
    if (recent.length >= limit) {
      const retryAfterMs = Math.max(1000, recent[0] + windowMs - now);
      this.buckets.set(key, recent);
      return { allowed: false, retryAfter: Math.ceil(retryAfterMs / 1000), remaining: 0 };
    }
    recent.push(now);
    this.buckets.set(key, recent);
    return { allowed: true, retryAfter: 0, remaining: limit - recent.length };
  }

  reset(key) {
    this.buckets.delete(key);
  }

  prune(now = Date.now()) {
    for (const [key, stamps] of this.buckets) {
      if (!stamps.some((stamp) => now - stamp < 24 * 60 * 60 * 1000)) this.buckets.delete(key);
    }
  }
}

export function escapeLike(value) {
  return value.replace(/[\\%_]/g, '\\$&');
}

export function normalizeParty(slug) {
  return PARTY_BY_SLUG.get(slug) || null;
}
