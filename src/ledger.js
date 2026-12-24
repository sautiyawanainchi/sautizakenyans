import crypto from 'node:crypto';

export const GENESIS_HASH = '0'.repeat(64);

export function submissionFingerprint(fields, incomingMedia) {
  const media = incomingMedia
    .map((item) => ({ kind: item.kind, size: item.size, sha256: item.sha256 }))
    .sort((left, right) => {
      if (left.sha256 !== right.sha256) return left.sha256 < right.sha256 ? -1 : 1;
      return left.kind.localeCompare(right.kind) || left.size - right.size;
    });
  return crypto
    .createHash('sha256')
    .update(JSON.stringify({
      version: 1,
      summary: fields.summary,
      speaker: fields.speaker,
      party: fields.party,
      partyName: fields.partyName,
      location: fields.location,
      saidOn: fields.saidOn,
      sourceUrl: fields.sourceUrl || '',
      media
    }))
    .digest('hex');
}

export function recordHash(prevHash, row, media, secret) {
  const body = JSON.stringify({
    version: 1,
    id: row.id,
    summary: row.summary,
    speaker: row.speaker,
    party: row.party,
    partyName: row.partyName,
    location: row.location,
    saidOn: row.saidOn,
    sourceUrl: row.sourceUrl || '',
    mediaKind: row.mediaKind,
    mediaCount: row.mediaCount,
    createdAt: row.createdAt,
    media: media.map((item) => ({
      id: item.id,
      kind: item.kind,
      mime: item.mime,
      ext: item.ext,
      size: item.size,
      sha256: item.sha256,
      diskName: item.diskName,
      posterName: item.posterName || null,
      posterSha256: item.posterSha256 || null,
      posterSize: item.posterSize || null,
      sortOrder: item.sortOrder
    }))
  });
  return crypto
    .createHmac('sha256', secret)
    .update(`sauti.record.v1\n${prevHash}\n${body}`)
    .digest('hex');
}

export function resealStatements(statements, mediaRows, secret) {
  if (!secret) throw new Error('A signing secret is required to reseal records.');
  const groupedMedia = new Map(statements.map((row) => [row.id, []]));
  for (const item of mediaRows) {
    const items = groupedMedia.get(item.statementId);
    if (!items) throw new Error('Media references a statement outside the migration snapshot.');
    items.push(item);
  }

  let previous = GENESIS_HASH;
  return [...statements]
    .sort((left, right) => left.seq - right.seq)
    .map((row) => {
      const media = (groupedMedia.get(row.id) || [])
        .sort((left, right) => left.sortOrder - right.sortOrder || left.id.localeCompare(right.id));
      if (
        media.length !== row.mediaCount ||
        media.length < 1 ||
        media.length > 4 ||
        media.some((item, index) => item.kind !== row.mediaKind || item.sortOrder !== index)
      ) {
        throw new Error(`Record ${row.id} has inconsistent media metadata.`);
      }
      const prevHash = previous;
      const hash = recordHash(prevHash, row, media, secret);
      previous = hash;
      return { ...row, prevHash, recordHash: hash };
    });
}

export function archiveEventHash(prevHash, row, secret) {
  const body = JSON.stringify({
    version: 1,
    seq: row.seq,
    statementId: row.statementId,
    statementHash: row.statementHash,
    reason: row.reason,
    archivedAt: row.archivedAt
  });
  return crypto
    .createHmac('sha256', secret)
    .update(`sauti.archive.v1\n${prevHash}\n${body}`)
    .digest('hex');
}

export function publicMedia(item) {
  return {
    id: item.id,
    kind: item.kind,
    mime: item.mime,
    size: item.size,
    url: `/api/media/${item.id}`,
    posterUrl: item.posterName ? `/api/media/${item.id}/poster` : null
  };
}

export function publicStatement(row, media) {
  return {
    id: row.id,
    summary: row.summary,
    speaker: row.speaker,
    party: row.party,
    partyName: row.partyName,
    location: row.location,
    saidOn: row.saidOn,
    sourceUrl: row.sourceUrl || null,
    mediaKind: row.mediaKind,
    mediaCount: row.mediaCount,
    createdAt: row.createdAt,
    seal: row.recordHash.slice(0, 12),
    media: media.map(publicMedia)
  };
}
