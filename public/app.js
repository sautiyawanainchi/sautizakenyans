'use strict';

const ICONS = {
  upload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 16V4m0 0 4 4m-4-4L8 8"/><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/></svg>',
  arrowRight: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>',
  arrowDown: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14m-6-6 6 6 6-6"/></svg>',
  shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 5 6v5c0 4.4 2.9 8.4 7 10 4.1-1.6 7-5.6 7-10V6l-7-3Z"/><path d="m9 12 2 2 4-4"/></svg>',
  alert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 8v5m0 3.5v.1"/><path d="M10.3 4.6 2.8 17.5A2 2 0 0 0 4.5 20h15a2 2 0 0 0 1.7-2.5L13.7 4.6a2 2 0 0 0-3.4 0Z"/></svg>',
  calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4m8-4v4M3 10h18"/></svg>',
  pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>',
  lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  chevron: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>',
  film: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M7 5v14m10-14v14M3 10h4m10 0h4M3 14h4m10 0h4"/></svg>',
  image: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m21 15-4.5-4.5L7 20"/></svg>',
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.4v13.2L19 12 8 5.4Z" fill="currentColor"/></svg>',
  layers: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/></svg>',
  link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l2-2a5 5 0 0 0-7-7l-1.2 1.2"/><path d="M14 11a5 5 0 0 0-7.5-.5l-2 2a5 5 0 0 0 7 7l1.2-1.2"/></svg>',
  fileText: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z"/><path d="M14 3v5h5M9 13h6m-6 4h4"/></svg>',
  external: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6m0-6-9 9"/><path d="M19 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h4"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>',
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/></svg>',
  eyeOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 3 18 18M10.6 6.1A9.7 9.7 0 0 1 12 6c6 0 9.5 6 9.5 6a16 16 0 0 1-2.7 3.5M6.5 7.6A16 16 0 0 0 2.5 12S6 18 12 18c1 0 2-.2 2.8-.5"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>'
};

const PARTY_CLASSES = {
  uda: 'partyUda',
  odm: 'partyOdm',
  wiper: 'partyWiper',
  jubilee: 'partyJubilee',
  fordkenya: 'partyFordkenya',
  dcp: 'partyDcp',
  independent: 'partyIndependent',
  other: 'partyOther'
};

const AFFILIATION_STATUS_LABELS = {
  registered: 'Fully registered',
  provisional: 'Provisionally registered',
  movement: 'Movement',
  independent: 'Independent',
  other: 'Other'
};

const STATEMENT_ID_PATTERN = /^st_[a-f0-9]{24}$/;
const ALLOWED_FILE_TYPES = new Set(['video/mp4', 'video/webm', 'image/jpeg', 'image/png', 'image/webp']);
const DEFAULT_MAX_VIDEO_BYTES = 80 * 1024 * 1024;
const DEFAULT_MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const MAX_FILES = 4;
const PAGE_SIZE = 6;
const MIN_DATE = '2024-06-01';

const state = {
  items: [],
  total: 0,
  stats: null,
  integrity: null,
  filters: { q: '', party: '', type: '', sort: 'newest' },
  parties: [],
  partySlugs: new Set(),
  loading: false,
  loadingMore: false,
  abortController: null,
  maxVideoBytes: DEFAULT_MAX_VIDEO_BYTES,
  maxImageBytes: DEFAULT_MAX_IMAGE_BYTES,
  selectedFiles: [],
  previewUrls: [],
  verifyBusy: false,
  moderatorCredential: ''
};

const detailState = { item: null, mediaIndex: 0, seq: 0, requestedId: null };
let els = {};
let filterCombo = null;
let uploadCombo = null;
let requestSeq = 0;
let searchTimer = null;
let toastTimer = null;
let toastHideTimer = null;

function h(tag, options = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(options)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key === 'props') Object.assign(node, value);
    else if (key === 'on') {
      for (const [eventName, handler] of Object.entries(value)) node.addEventListener(eventName, handler);
    } else if (value === true) node.setAttribute(key, '');
    else node.setAttribute(key, String(value));
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

function iconBox(name, className = '') {
  const node = document.createElement('span');
  if (className) node.className = className;
  node.setAttribute('aria-hidden', 'true');
  node.innerHTML = ICONS[name] || '';
  return node;
}

function mountIcons(root = document) {
  root.querySelectorAll('[dataIcon]').forEach((node) => {
    const name = node.getAttribute('dataIcon');
    if (ICONS[name]) node.innerHTML = ICONS[name];
  });
}

function setIcon(node, name) {
  node.innerHTML = ICONS[name] || '';
  node.setAttribute('dataIcon', name);
}

function getElement(id) {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing interface element: ${id}`);
  return node;
}

function pad(value) {
  return String(value).padStart(2, '0');
}

function todayISO() {
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function dateFromISO(iso) {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function formatDate(iso) {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(dateFromISO(iso));
}

function formatLongDate(iso) {
  return new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(dateFromISO(iso));
}

function formatMonthYear(iso) {
  return new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(dateFromISO(iso));
}

function formatAdded(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'an unknown date';
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
}

function formatChecked(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'just now';
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(date);
}

function formatBytes(bytes) {
  if (bytes >= 1024 * 1024) {
    const value = bytes / (1024 * 1024);
    const text = Number.isInteger(value) ? value.toFixed(0) : value < 10 ? value.toFixed(1) : value.toFixed(0);
    return `${text} MB`;
  }
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} bytes`;
}

function plural(count, one, many) {
  return count === 1 ? one : many;
}

function partyClass(slug) {
  return PARTY_CLASSES[slug] || 'partyOther';
}

function initials(name) {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${Array.from(parts[0])[0]}${Array.from(parts[parts.length - 1])[0]}`.toUpperCase();
}

function formatHostname(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'Source link';
  }
}

function readErrorMessage(payload, fallback) {
  if (payload && payload.error && typeof payload.error.message === 'string') return payload.error.message;
  return fallback;
}

async function fetchJson(url, options = {}) {
  const response = await fetch(url, { credentials: 'same-origin', ...options });
  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  if (!response.ok) {
    const error = new Error(readErrorMessage(payload, 'The request could not be completed.'));
    error.status = response.status;
    error.code = payload && payload.error ? payload.error.code : null;
    throw error;
  }
  return payload;
}

/* Feature and record cards */
function makePartyPill(item) {
  return h('span', { class: `partyPill ${partyClass(item.party)}` }, h('span', { class: 'partyDot' }), item.partyName);
}

function makeDateLabel(iso) {
  return h('span', { class: 'dateLabel' }, iconBox('calendar'), formatDate(iso));
}

function createSkeletonCard() {
  return h('div', { class: 'skeletonCard', 'aria-hidden': 'true' },
    h('div', { class: 'skeleton skeletonMedia' }),
    h('div', { class: 'skeletonCardBody' },
      h('div', { class: 'skeleton skeletonLine short' }),
      h('div', { class: 'skeleton skeletonLine' }),
      h('div', { class: 'skeleton skeletonLine' })
    )
  );
}

function renderFeature(item) {
  const card = els.featureCard;
  card.onclick = null;
  card.replaceChildren();
  if (!item) {
    card.append(h('div', { class: 'featureEmpty' },
      h('h3', { text: 'The record is open.' }),
      h('p', { text: 'Be the first to add a sourced statement to the public archive.' }),
      h('button', { class: 'button buttonRed', type: 'button', on: { click: () => openDesk() } }, 'Add a statement')
    ));
    return;
  }

  const media = item.media[0];
  const mediaWrap = h('div', { class: 'featureMedia' });
  if (media.kind === 'video') {
    const video = h('video', {
      props: { muted: true, loop: true, autoplay: true, playsInline: true, preload: 'metadata' },
      'aria-hidden': 'true'
    });
    if (media.posterUrl) video.poster = media.posterUrl;
    video.src = media.url;
    mediaWrap.append(video);
  } else {
    mediaWrap.append(h('img', { src: media.url, alt: `Record image for ${item.speaker}`, decoding: 'async' }));
  }
  mediaWrap.append(
    h('div', { class: 'featureShade' }),
    h('span', { class: 'featureBadge' }, media.kind === 'video' ? 'Featured video' : 'Featured statement'),
    h('span', { class: 'featureSeal' }, iconBox('shield'), `Sealed ${item.seal ? item.seal.slice(0, 6) : ''}`)
  );

  const body = h('div', { class: 'featureBody' },
    h('div', { class: 'featureMeta' }, makePartyPill(item), makeDateLabel(item.saidOn)),
    h('blockquote', { class: 'featureQuote', text: item.summary }),
    h('div', { class: 'featureSpeaker' },
      h('span', { class: 'avatar', 'aria-hidden': 'true', text: initials(item.speaker) }),
      h('div', {}, h('strong', { text: item.speaker }), h('span', { text: item.partyName }))
    ),
    h('div', { class: 'featureFoot' },
      h('span', { class: 'inlineMeta' }, iconBox('pin'), item.location),
      h('button', {
        class: 'featureOpen',
        type: 'button',
        on: { click: (event) => { event.stopPropagation(); openDetail(item.id); } }
      }, 'Read the record', iconBox('arrowRight'))
    )
  );
  card.append(mediaWrap, body);
  card.onclick = () => openDetail(item.id);
}

function createCard(item) {
  const media = item.media[0];
  const mediaWrap = h('div', { class: 'cardMedia' });
  if (media.kind === 'video') {
    const video = h('video', {
      props: { muted: true, playsInline: true, preload: 'metadata' },
      'aria-hidden': 'true'
    });
    if (media.posterUrl) video.poster = media.posterUrl;
    video.src = media.url;
    mediaWrap.append(
      video,
      h('span', { class: 'cardPlay' }, iconBox('play')),
      h('span', { class: 'mediaBadge' }, iconBox('film'), 'Video')
    );
  } else {
    mediaWrap.append(
      h('img', { src: media.url, alt: `Evidence image for ${item.speaker}`, loading: 'lazy', decoding: 'async' }),
      h('span', { class: 'mediaBadge' }, iconBox('image'), 'Image')
    );
  }

  const openButton = h('button', {
    class: 'cardOpen',
    type: 'button',
    on: { click: (event) => { event.stopPropagation(); openDetail(item.id); } }
  }, 'Read statement', iconBox('arrowRight'));

  const body = h('div', { class: 'cardBody' },
    h('div', { class: 'cardTop' }, makePartyPill(item), makeDateLabel(item.saidOn)),
    h('h3', { class: 'cardSpeaker', text: item.speaker }),
    h('p', { class: 'cardQuote', text: item.summary }),
    h('p', { class: 'cardLocation' }, iconBox('pin'), h('span', { text: item.location })),
    h('div', { class: 'cardFoot' },
      h('span', { class: 'sealTag' }, iconBox('shield'), `Seal ${item.seal ? item.seal.slice(0, 6) : ''}`),
      openButton
    )
  );

  const card = h('article', { class: 'statementCard' }, mediaWrap, body);
  card.addEventListener('click', (event) => {
    if (event.target.closest('button')) return;
    openDetail(item.id);
  });
  return card;
}

function hasActiveFilters() {
  return Boolean(state.filters.q || state.filters.party || state.filters.type || state.filters.sort !== 'newest');
}

function updateStats(stats) {
  els.statStatements.textContent = String(stats.statements);
  els.statSpeakers.textContent = String(stats.speakers);
  els.statParties.textContent = String(stats.parties);
  els.statSince.textContent = stats.firstDate ? formatMonthYear(stats.firstDate) : 'Jun 2024';
  els.ledgerCount.textContent = `${stats.statements} ${plural(stats.statements, 'entry', 'entries')}`;
}

function syncLoadMore() {
  const show = !state.loading && state.items.length > 0 && state.hasMore;
  els.loadMore.hidden = !show;
  els.loadMore.disabled = state.loadingMore;
  if (els.loadMore.firstChild && els.loadMore.firstChild.nodeType === Node.TEXT_NODE) {
    els.loadMore.firstChild.nodeValue = state.loadingMore ? 'Loading more statements... ' : 'Load more statements ';
  }
}

function syncFilterControls() {
  const typeButtons = [
    { node: els.typeAll, value: '' },
    { node: els.typeVideo, value: 'video' },
    { node: els.typeImage, value: 'image' }
  ];
  for (const entry of typeButtons) {
    const active = state.filters.type === entry.value;
    entry.node.classList.toggle('isActive', active);
    entry.node.setAttribute('aria-pressed', active ? 'true' : 'false');
  }
  if (filterCombo) filterCombo.setValue(state.filters.party);
  els.sortFilter.value = state.filters.sort;
  els.searchClear.hidden = els.searchInput.value.length === 0;
  els.clearFilters.hidden = !hasActiveFilters();
}

function renderList() {
  els.cardsGrid.replaceChildren(...state.items.map(createCard));
  const active = hasActiveFilters();
  const isEmpty = state.items.length === 0;
  els.emptyState.hidden = state.loading || !isEmpty;

  if (!els.emptyState.hidden) {
    els.emptyTitle.textContent = active ? 'No statements match those filters.' : 'The archive is waiting for its first statement.';
    els.emptyText.textContent = active
      ? 'Try a different name, place or affiliation, or clear the filters to see the whole record.'
      : 'Open the upload desk to add the first sourced statement, with its evidence, speaker, date and place.';
    els.emptyClear.hidden = !active;
  }

  if (state.total === 0) {
    els.resultSummary.textContent = active ? 'No statements match these filters.' : 'No statements on record yet.';
  } else {
    els.resultSummary.textContent = `Showing ${state.items.length} of ${state.total} ${plural(state.total, 'statement', 'statements')}${active ? ' matching your filters' : ''}.`;
  }
  els.clearFilters.hidden = !active;
  syncLoadMore();
}

function setGridLoading(active) {
  els.cardsGrid.classList.toggle('isLoading', active);
  els.cardsGrid.setAttribute('aria-busy', active ? 'true' : 'false');
  if (active && state.items.length === 0) {
    els.cardsGrid.replaceChildren(createSkeletonCard(), createSkeletonCard(), createSkeletonCard());
  }
}

function renderLoadError(message) {
  els.resultSummary.textContent = 'The record could not be loaded.';
  els.loadMore.hidden = true;
  els.emptyState.hidden = true;
  els.cardsGrid.replaceChildren(
    h('div', { class: 'emptyState' },
      h('div', { class: 'emptyMark', 'aria-hidden': 'true' }, iconBox('alert')),
      h('h3', { text: 'We could not reach the archive.' }),
      h('p', { text: message || 'Check your connection and try again.' }),
      h('div', { class: 'emptyActions' },
        h('button', { class: 'button buttonInk', type: 'button', on: { click: () => loadStatements({ reset: true, updateFeature: true }) } }, 'Try again')
      )
    )
  );
}

async function loadStatements({ reset = false, updateFeature = false } = {}) {
  const myRequest = ++requestSeq;
  if (state.abortController) state.abortController.abort();
  const controller = new AbortController();
  state.abortController = controller;
  const offset = reset ? 0 : state.items.length;

  if (reset) {
    state.loading = true;
    state.loadingMore = false;
    setGridLoading(true);
  } else {
    state.loadingMore = true;
    syncLoadMore();
  }

  const params = new URLSearchParams();
  params.set('limit', String(PAGE_SIZE));
  params.set('offset', String(offset));
  if (state.filters.q) params.set('q', state.filters.q);
  if (state.filters.party) params.set('party', state.filters.party);
  if (state.filters.type) params.set('type', state.filters.type);
  params.set('sort', state.filters.sort);

  try {
    const data = await fetchJson(`/api/statements?${params.toString()}`, { signal: controller.signal });
    if (myRequest !== requestSeq) return;
    state.items = reset ? data.items : [...state.items, ...data.items];
    state.total = data.total;
    state.hasMore = state.items.length < data.total;
    state.stats = data.stats;
    state.integrity = data.integrity;
    state.loading = false;
    state.loadingMore = false;
    state.abortController = null;

    if (updateFeature) renderFeature(data.items[0] || null);
    updateStats(data.stats);
    renderIntegritySummary(data.integrity);
    setGridLoading(false);
    renderList();
  } catch (error) {
    if (error.name === 'AbortError' || myRequest !== requestSeq) return;
    state.loading = false;
    state.loadingMore = false;
    state.abortController = null;
    setGridLoading(false);
    if (reset) {
      renderLoadError(error.message);
    } else {
      syncLoadMore();
      showToast(error.message || 'Could not load more statements.', true);
    }
  }
}

function cancelPendingRequests() {
  requestSeq += 1;
  if (state.abortController) {
    state.abortController.abort();
    state.abortController = null;
  }
  clearTimeout(searchTimer);
  state.loading = false;
  state.loadingMore = false;
  setGridLoading(false);
  syncLoadMore();
}

function resetFiltersState() {
  clearTimeout(searchTimer);
  state.filters = { q: '', party: '', type: '', sort: 'newest' };
  els.searchInput.value = '';
  syncFilterControls();
}

function clearAllFilters() {
  clearTimeout(searchTimer);
  resetFiltersState();
  loadStatements({ reset: true });
}

/* Integrity controls */
function renderIntegritySummary(integrity) {
  if (state.verifyBusy || !integrity) return;
  const ok = Boolean(integrity.ok);
  els.verifyResult.classList.remove('isOk', 'isBad', 'isNeutral');
  els.verifyResult.classList.add(ok ? 'isOk' : 'isBad');
  setIcon(els.verifyIcon, ok ? 'shield' : 'alert');
  els.verifyTitleText.textContent = ok ? 'Seals intact' : 'Seal check failed';
  els.verifyDetail.textContent = ok
    ? `${integrity.records} ${plural(integrity.records, 'record', 'records')} linked in one tamper evident chain. Run a full check to verify the stored files too.`
    : 'One or more entries no longer match the sealed chain. Treat the archive as compromised until it is reviewed.';
  els.verifyButtonText.textContent = 'Verify the whole archive';
}

function setVerifyBusy(active) {
  state.verifyBusy = active;
  els.verifyButton.disabled = active;
  els.verifyButtonText.textContent = active ? 'Checking every seal...' : 'Verify the whole archive';
}

async function verifyArchive() {
  if (state.verifyBusy) return;
  setVerifyBusy(true);
  els.verifyResult.classList.remove('isOk', 'isBad', 'isNeutral');
  els.verifyTitleText.textContent = 'Checking seals and stored files';
  els.verifyDetail.textContent = 'Recomputing the chain and comparing every stored file with its fingerprint.';
  try {
    const data = await fetchJson('/api/integrity');
    const ok = Boolean(data.ok);
    els.verifyResult.classList.remove('isNeutral');
    els.verifyResult.classList.add(ok ? 'isOk' : 'isBad');
    setIcon(els.verifyIcon, ok ? 'shield' : 'alert');
    els.verifyTitleText.textContent = ok ? 'Archive verified' : 'Integrity check failed';
    els.verifyDetail.textContent = ok
      ? `${data.records} sealed ${plural(data.records, 'record', 'records')} and ${data.filesChecked} stored ${plural(data.filesChecked, 'file', 'files')} matched their fingerprints. Checked ${formatChecked(data.checkedAt)}.`
      : 'A record seal or stored file did not match. Do not rely on the affected entries until they are reviewed.';
  } catch (error) {
    els.verifyResult.classList.remove('isOk', 'isNeutral');
    els.verifyResult.classList.add('isBad');
    setIcon(els.verifyIcon, 'alert');
    els.verifyTitleText.textContent = 'Verification could not run';
    els.verifyDetail.textContent = error.message || 'Try again in a moment.';
  } finally {
    setVerifyBusy(false);
  }
}

/* Dialogs */
function syncModalBodyState() {
  document.body.classList.toggle('modalOpen', els.detailDialog.open || els.deskDialog.open || els.moderatorDialog.open);
}

function openDialog(dialog) {
  if (!dialog.open) dialog.showModal();
  document.body.classList.add('modalOpen');
}

function detailFact(iconName, label, content) {
  const valueNode = typeof content === 'string'
    ? h('span', { class: 'factValue', text: content })
    : h('div', { class: 'factValue' }, content);
  return h('div', { class: 'detailFact' },
    h('span', { class: 'factIcon' }, iconBox(iconName)),
    h('div', {}, h('span', { class: 'factLabel', text: label }), valueNode)
  );
}

function renderDetailLoading() {
  els.detailContent.replaceChildren(
    h('div', { class: 'detailLoading', 'aria-busy': 'true' },
      h('div', { class: 'skeleton detailLoadingMedia' }),
      h('div', { class: 'skeleton skeletonLine' }),
      h('div', { class: 'skeleton skeletonLine' }),
      h('div', { class: 'skeleton skeletonLine short' }),
      h('p', { class: 'fieldHint', text: 'Opening the record...' })
    )
  );
}

function renderDetailError(message) {
  els.detailContent.replaceChildren(
    h('div', { class: 'detailError' },
      h('h2', { text: 'We could not open this record.' }),
      h('p', { text: message || 'The archive did not return the statement.' }),
      h('div', { class: 'emptyActions' },
        h('button', {
          class: 'button buttonInk',
          type: 'button',
          on: { click: () => openDetail(detailState.requestedId) }
        }, 'Try again')
      )
    )
  );
}

function renderArchivedNotice(message) {
  detailState.item = null;
  els.detailContent.replaceChildren(
    h('div', { class: 'detailError archivedNotice' },
      h('span', { class: 'emptyMark', 'aria-hidden': 'true' }, iconBox('alert')),
      h('h2', { text: 'This record is no longer publicly available.' }),
      h('p', { text: message || 'This information could not be verified.' })
    )
  );
}

function renderDetail(item) {
  const mediaIndex = Math.min(detailState.mediaIndex, item.media.length - 1);
  detailState.mediaIndex = mediaIndex;
  const media = item.media[mediaIndex];
  const mediaBox = h('div', { class: 'detailMedia' });

  if (media.kind === 'video') {
    const video = h('video', { props: { controls: true, playsInline: true, preload: 'metadata' } });
    if (media.posterUrl) video.poster = media.posterUrl;
    video.src = media.url;
    mediaBox.append(video);
  } else {
    mediaBox.append(h('img', { src: media.url, alt: `Evidence image for ${item.speaker}`, decoding: 'async' }));
  }

  const mediaLabel = media.kind === 'video'
    ? 'Video evidence'
    : item.media.length > 1 ? `Image ${mediaIndex + 1} of ${item.media.length}` : 'Image evidence';
  mediaBox.append(h('span', { class: 'detailMediaBadge' }, iconBox(media.kind === 'video' ? 'film' : 'image'), mediaLabel));

  const content = [mediaBox];

  if (item.media.length > 1) {
    const thumbs = h('div', { class: 'detailThumbs', role: 'group', 'aria-label': 'Choose an image' });
    item.media.forEach((entry, index) => {
      const button = h('button', {
        class: `thumbButton${index === mediaIndex ? ' isActive' : ''}`,
        type: 'button',
        'aria-label': `View image ${index + 1} of ${item.media.length}`,
        'aria-pressed': index === mediaIndex ? 'true' : 'false',
        on: {
          click: () => {
            detailState.mediaIndex = index;
            renderDetail(item);
          }
        }
      }, h('img', { src: entry.url, alt: '' }));
      thumbs.append(button);
    });
    content.push(thumbs);
  }

  let sourceNode;
  if (item.sourceUrl) {
    sourceNode = h('a', {
      class: 'sourceLink',
      href: item.sourceUrl,
      target: '_blank',
      rel: 'noopener noreferrer nofollow'
    }, formatHostname(item.sourceUrl), iconBox('external'));
  } else {
    sourceNode = h('span', { class: 'factValue sourceNone', text: 'No external link supplied' });
  }

  const sealOk = Boolean(item.integrity && item.integrity.ok);
  const sealPanel = h('div', { class: `sealPanel${sealOk ? '' : ' isBad'}` },
    h('span', { class: 'sealPanelIcon' }, iconBox(sealOk ? 'shield' : 'alert')),
    h('div', {},
      h('strong', { text: sealOk ? 'Integrity verified' : 'Seal mismatch detected' }),
      h('small', {}, 'Seal ', h('span', { class: 'sealCode', text: item.seal || 'unavailable' }), ' on the archive chain')
    )
  );

  const side = h('aside', { class: 'detailSide', 'aria-label': 'Statement details' },
    detailFact('pin', 'Where it was said', item.location),
    detailFact('calendar', 'When it was said', formatLongDate(item.saidOn)),
    detailFact('layers', 'Political affiliation', item.partyName),
    detailFact('link', 'Source', sourceNode),
    sealPanel,
    h('p', {
      class: 'detailSideNote',
      text: sealOk
        ? 'The seal is checked against the archive\'s private signing key every time this entry is opened.'
        : 'This entry no longer matches its seal. Treat it with caution and rely on the original source.'
    }),
    state.moderatorCredential ? h('div', { class: 'detailArchiveAction' },
      h('p', { text: 'Archiving permanently removes this statement and its media from public pages.' }),
      h('button', {
        class: 'button buttonRed buttonWide',
        type: 'button',
        on: { click: () => archiveStatement(item.id) }
      }, 'Archive permanently')
    ) : null
  );

  const main = h('div', { class: 'detailMain' },
    h('div', { class: 'detailTopMeta' }, makePartyPill(item), makeDateLabel(item.saidOn)),
    h('h2', { class: 'detailSpeaker', id: 'detailHeading', text: item.speaker }),
    h('p', { class: 'detailKicker', text: 'What was said' }),
    h('p', { class: 'detailQuote', text: item.summary }),
    h('div', { class: 'detailActions' },
      h('p', { class: 'detailRecorded', text: `Added to the archive on ${formatAdded(item.createdAt)}.` }),
      h('button', {
        class: 'shareButton',
        type: 'button',
        on: { click: () => shareRecord(item) }
      }, iconBox('link'), 'Share record')
    )
  );

  content.push(h('div', { class: 'detailBody' }, main, side));
  els.detailContent.replaceChildren(...content);
}

function buildStatementUrl(id) {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('statement', id);
  return url.href;
}

function updateStatementUrl(id, mode = 'push') {
  const url = new URL(window.location.href);
  if (id) url.searchParams.set('statement', id);
  else url.searchParams.delete('statement');
  const next = `${url.pathname}${url.search}${url.hash}`;
  const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (next === current) return;
  const method = mode === 'replace' ? 'replaceState' : 'pushState';
  window.history[method]({ statement: id || null }, '', next);
}

async function copyText(text) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      /* Fall back to a temporary selection. */
    }
  }
  const helper = document.createElement('textarea');
  helper.className = 'clipboardHelper';
  helper.value = text;
  helper.setAttribute('readonly', '');
  document.body.append(helper);
  helper.focus();
  helper.select();
  helper.setSelectionRange(0, text.length);
  let copied = false;
  try {
    copied = Boolean(document.execCommand && document.execCommand('copy'));
  } finally {
    helper.remove();
  }
  if (!copied) throw new Error('The link could not be copied.');
}

async function shareRecord(item) {
  if (!item || !STATEMENT_ID_PATTERN.test(item.id)) return;
  const url = buildStatementUrl(item.id);
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: `Sauti ya Wananchi: ${item.speaker}`,
        text: `Read this sealed archive record for ${item.speaker}.`,
        url
      });
      return;
    } catch (error) {
      if (error && error.name === 'AbortError') return;
    }
  }
  try {
    await copyText(url);
    showToast('Record link copied to clipboard.');
  } catch {
    showToast('The link could not be copied. Copy it from the address bar.', true);
  }
}

async function openDetail(id, { historyMode = 'push' } = {}) {
  if (!STATEMENT_ID_PATTERN.test(id)) {
    if (historyMode !== 'none') showToast('That archive link is not valid.', true);
    return;
  }
  if (historyMode === 'push' || historyMode === 'replace') updateStatementUrl(id, historyMode);
  detailState.requestedId = id;
  detailState.item = null;
  detailState.mediaIndex = 0;
  const seq = ++detailState.seq;
  openDialog(els.detailDialog);
  renderDetailLoading();
  try {
    const data = await fetchJson(`/api/statements/${encodeURIComponent(id)}`);
    if (seq !== detailState.seq) return;
    detailState.item = data.item;
    renderDetail(data.item);
  } catch (error) {
    if (seq !== detailState.seq) return;
    if (error.code === 'ARCHIVED') renderArchivedNotice(error.message);
    else renderDetailError(error.message);
  }
}

async function archiveStatement(id) {
  if (!state.moderatorCredential) return;
  const confirmed = window.confirm(
    'Archive this statement permanently? It and its media will be removed from public lists and cannot be restored.'
  );
  if (!confirmed) return;

  try {
    const result = await fetchJson(`/api/admin/statements/${encodeURIComponent(id)}/archive`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${state.moderatorCredential}` }
    });
    renderArchivedNotice(result.reason);
    showToast('Statement archived from public pages.');
    loadStatements({ reset: true, updateFeature: true });
  } catch (error) {
    if (error.code === 'MODERATOR_UNAUTHORIZED') {
      state.moderatorCredential = '';
      els.moderatorAccessButton.textContent = 'Moderator access';
      if (detailState.item) renderDetail(detailState.item);
    }
    showToast(error.message || 'The statement could not be archived.', true);
  }
}

async function handleModeratorSubmit(event) {
  event.preventDefault();
  els.moderatorError.hidden = true;
  els.moderatorSubmit.disabled = true;
  try {
    const credential = els.moderatorToken.value;
    await fetchJson('/api/admin/session', {
      method: 'POST',
      headers: { Authorization: `Bearer ${credential}` }
    });
    state.moderatorCredential = credential;
    els.moderatorAccessButton.textContent = 'Lock moderator tools';
    els.moderatorDialog.close();
    if (detailState.item) renderDetail(detailState.item);
    showToast('Moderator tools unlocked for this tab.');
  } catch (error) {
    els.moderatorError.textContent = error.message || 'Moderator access could not be enabled.';
    els.moderatorError.hidden = false;
    els.moderatorToken.focus();
  } finally {
    els.moderatorSubmit.disabled = false;
  }
}

/* Toasts */
function showToast(message, isError = false) {
  clearTimeout(toastTimer);
  clearTimeout(toastHideTimer);
  els.toastText.textContent = message;
  els.toast.classList.toggle('isError', isError);
  setIcon(els.toastIcon, isError ? 'alert' : 'check');
  els.toast.hidden = false;
  void els.toast.offsetWidth;
  els.toast.classList.add('isVisible');
  toastTimer = setTimeout(() => {
    els.toast.classList.remove('isVisible');
    toastHideTimer = setTimeout(() => { els.toast.hidden = true; }, 260);
  }, 3800);
}

/* Searchable affiliation comboboxes */
function affiliationDisplayName(party) {
  if (!party) return '';
  if (party.status === 'other' || !party.short) return party.name;
  if (String(party.short).toLowerCase() === String(party.name).toLowerCase()) return party.name;
  return `${party.name} (${party.short})`;
}

function affiliationStatusLabel(status) {
  return AFFILIATION_STATUS_LABELS[status] || String(status || '');
}

function normalizeAffiliationQuery(value) {
  return String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function preparePartyItem(party) {
  const statusLabel = affiliationStatusLabel(party.status);
  const searchText = normalizeAffiliationQuery([
    party.name,
    party.short,
    party.code ? `code ${party.code}` : '',
    party.code,
    statusLabel,
    party.status,
    ...(party.aliases || []),
    ...(party.legacyNames || [])
  ].filter(Boolean).join(' '));
  return { ...party, statusLabel, searchText };
}

function setupAffiliationCombobox({ root, input, hidden, listbox, clearButton, allowEmpty, emptyLabel, onSelect }) {
  let items = [];
  let selectedSlug = hidden.value || '';
  let visible = [];
  let activeIndex = -1;
  let isOpen = false;
  let query = '';
  const emptyOption = allowEmpty ? {
    slug: '',
    name: emptyLabel || 'All affiliations',
    short: '',
    code: null,
    status: 'all',
    statusLabel: '',
    searchText: normalizeAffiliationQuery(emptyLabel || 'All affiliations')
  } : null;

  function selectedItem() {
    return items.find((item) => item.slug === selectedSlug) || null;
  }

  function updateClearButton() {
    if (clearButton) clearButton.hidden = input.value.length === 0;
  }

  function syncInput() {
    const item = selectedItem();
    input.value = item ? affiliationDisplayName(item) : '';
    updateClearButton();
  }

  function close() {
    isOpen = false;
    activeIndex = -1;
    listbox.hidden = true;
    root.classList.remove('isOpen');
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
  }

  function revert() {
    syncInput();
  }

  function renderList() {
    const fragment = document.createDocumentFragment();
    if (visible.length === 0) {
      fragment.append(h('div', { class: 'affiliationEmpty', role: 'presentation' }, 'No affiliations match that search.'));
    } else {
      visible.forEach((item, index) => {
        const metaParts = [];
        if (item.short && item.short !== item.name) metaParts.push(item.short);
        if (item.code) metaParts.push(`Code ${item.code}`);
        const statusClass = String(item.status || '').replace(/[^a-z0-9]/gi, '');
        const option = h('div', {
          class: 'affiliationOption',
          id: `${listbox.id}-opt-${index}`,
          role: 'option',
          'aria-selected': item.slug === selectedSlug ? 'true' : 'false',
          'data-slug': item.slug,
          'data-index': String(index)
        },
          h('span', { class: 'affiliationMain' },
            h('span', { class: 'affiliationName', text: item.name }),
            metaParts.length ? h('span', { class: 'affiliationMeta', text: metaParts.join(' · ') }) : null
          ),
          item.status !== 'all' && item.statusLabel
            ? h('span', { class: `affiliationStatus status-${statusClass}` }, item.statusLabel)
            : null
        );
        fragment.append(option);
      });
    }
    listbox.replaceChildren(fragment);
  }

  function updateActive({ scroll = true } = {}) {
    const options = listbox.querySelectorAll('[role="option"]');
    options.forEach((option) => option.classList.toggle('isActive', Number(option.dataset.index) === activeIndex));
    if (isOpen && activeIndex >= 0 && options[activeIndex]) {
      const current = options[activeIndex];
      input.setAttribute('aria-activedescendant', current.id);
      if (scroll && typeof current.scrollIntoView === 'function') {
        current.scrollIntoView({ block: 'nearest' });
      }
    } else {
      input.removeAttribute('aria-activedescendant');
    }
  }

  function open(searchText = '') {
    query = normalizeAffiliationQuery(searchText);
    if (!items.length) {
      visible = [];
      close();
      return;
    }
    const matches = query
      ? items.filter((item) => query.split(' ').every((token) => item.searchText.includes(token)))
      : items;
    visible = allowEmpty && !query && emptyOption ? [emptyOption, ...matches] : matches;
    renderList();
    isOpen = true;
    listbox.hidden = false;
    root.classList.add('isOpen');
    input.setAttribute('aria-expanded', 'true');
    const selectedIndex = visible.findIndex((item) => item.slug === selectedSlug);
    activeIndex = selectedIndex >= 0 ? selectedIndex : (visible.length ? 0 : -1);
    updateActive();
  }

  function choose(slug) {
    const changed = slug !== selectedSlug;
    selectedSlug = slug;
    hidden.value = selectedSlug;
    syncInput();
    close();
    if (changed) onSelect(selectedSlug);
  }

  function clearSelection() {
    const hadValue = selectedSlug !== '' || input.value !== '';
    selectedSlug = '';
    hidden.value = '';
    input.value = '';
    updateClearButton();
    close();
    if (hadValue) onSelect('');
    open('');
  }

  input.addEventListener('focus', () => {
    if (!isOpen) open('');
  });
  input.addEventListener('click', () => {
    if (!isOpen) open('');
  });
  input.addEventListener('input', () => {
    updateClearButton();
    open(input.value);
  });
  input.addEventListener('blur', () => {
    setTimeout(() => {
      if (!root.contains(document.activeElement)) {
        revert();
        close();
      }
    }, 0);
  });
  input.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!isOpen) {
        open('');
        return;
      }
      if (!visible.length) return;
      activeIndex = activeIndex < 0 ? 0 : (activeIndex + 1) % visible.length;
      updateActive();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (!isOpen) {
        open('');
        return;
      }
      if (!visible.length) return;
      activeIndex = activeIndex <= 0 ? visible.length - 1 : activeIndex - 1;
      updateActive();
    } else if (event.key === 'Home' && isOpen) {
      event.preventDefault();
      activeIndex = visible.length ? 0 : -1;
      updateActive();
    } else if (event.key === 'End' && isOpen) {
      event.preventDefault();
      activeIndex = visible.length ? visible.length - 1 : -1;
      updateActive();
    } else if (event.key === 'Enter') {
      if (isOpen) event.preventDefault();
      if (isOpen && activeIndex >= 0 && visible[activeIndex]) choose(visible[activeIndex].slug);
    } else if (event.key === 'Escape') {
      if (isOpen) {
        event.preventDefault();
        event.stopPropagation();
        revert();
        close();
      }
    } else if (event.key === 'Tab') {
      revert();
      close();
    }
  });

  listbox.addEventListener('mousedown', (event) => {
    if (event.target.closest('[role="option"]')) event.preventDefault();
  });
  listbox.addEventListener('mousemove', (event) => {
    const option = event.target.closest('[role="option"]');
    if (!option) return;
    const index = Number(option.dataset.index);
    if (!Number.isInteger(index) || index === activeIndex) return;
    activeIndex = index;
    updateActive({ scroll: false });
  });
  listbox.addEventListener('click', (event) => {
    const option = event.target.closest('[role="option"]');
    if (!option) return;
    choose(option.getAttribute('data-slug') || '');
  });

  if (clearButton) {
    clearButton.addEventListener('mousedown', (event) => event.preventDefault());
    clearButton.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      clearSelection();
      input.focus();
    });
  }

  return {
    setItems(nextItems) {
      items = Array.isArray(nextItems)
        ? nextItems.filter((party) => party && typeof party.slug === 'string').map(preparePartyItem)
        : [];
      if (selectedSlug && !items.some((item) => item.slug === selectedSlug)) selectedSlug = '';
      hidden.value = selectedSlug;
      if (!isOpen) syncInput();
      if (isOpen) open(query);
    },
    setValue(slug, { notify = false } = {}) {
      const next = slug && items.some((item) => item.slug === slug) ? slug : '';
      const changed = next !== selectedSlug;
      selectedSlug = next;
      hidden.value = selectedSlug;
      syncInput();
      close();
      if (notify && changed) onSelect(selectedSlug);
    },
    close
  };
}

/* Public desk and site configuration */
function openDesk() {
  clearUploadError();
  openDialog(els.deskDialog);
  setTimeout(() => els.summary.focus(), 40);
}

function updatePartyRegisterCopy(register) {
  if (!els.partyRegisterHint) return;
  if (!register) {
    els.partyRegisterHint.textContent = 'Search the official political party register by name, abbreviation or code.';
    return;
  }
  const source = register.sourceLabel || 'Official political register';
  const asOf = register.asOf ? formatDate(register.asOf) : '';
  const counts = `${register.registeredCount} fully registered and ${register.provisionalCount} provisionally registered parties`;
  els.partyRegisterHint.textContent = `${source}${asOf ? ` register as at ${asOf}` : ''}: ${counts}. Search by name, abbreviation or registration code.`;
  if (els.partyFilterSearch) {
    els.partyFilterSearch.title = `${counts} available. Search by name, abbreviation or code.`;
  }
}

function applySiteConfig(data) {
  if (!data || typeof data !== 'object') return;
  if (Number.isFinite(data.maxVideoBytes) && data.maxVideoBytes > 0) state.maxVideoBytes = data.maxVideoBytes;
  if (Number.isFinite(data.maxImageBytes) && data.maxImageBytes > 0) state.maxImageBytes = data.maxImageBytes;
  if (Array.isArray(data.parties)) {
    state.parties = data.parties;
    state.partySlugs = new Set(data.parties.map((party) => party.slug));
    if (filterCombo) filterCombo.setItems(state.parties);
    if (uploadCombo) uploadCombo.setItems(state.parties);
  }
  updatePartyRegisterCopy(data.partyRegister);
  if (els.fileLimits) {
    els.fileLimits.textContent = `MP4 or WebM up to ${formatBytes(state.maxVideoBytes)}. JPEG, PNG or WebP up to ${formatBytes(state.maxImageBytes)} each.`;
  }
  if (els.dropHint) {
    els.dropHint.textContent = `One video up to ${formatBytes(state.maxVideoBytes)} or up to four images`;
  }
  const links = [
    [els.githubRepoLink, data.githubUrl],
    [els.githubIssuesLink, data.issuesUrl],
    [els.githubContributingLink, data.contributingUrl]
  ];
  let linked = false;
  for (const [node, url] of links) {
    if (!node) continue;
    if (typeof url === 'string' && /^https:\/\/github\.com\//.test(url)) {
      node.href = url;
      node.hidden = false;
      linked = true;
    } else {
      node.removeAttribute('href');
      node.hidden = true;
    }
  }
  if (els.githubPendingNote) els.githubPendingNote.hidden = linked;
  els.moderatorAccessButton.hidden = data.archiveModerationEnabled !== true;
}

async function loadSiteConfig() {
  try {
    const data = await fetchJson('/api/config');
    applySiteConfig(data);
  } catch {
    /* Defaults keep the page usable if configuration cannot be read. */
  }
}

/* Desk: upload form */
function updateSummaryCount() {
  els.summaryCount.textContent = `${els.summary.value.length} / 600`;
}

function clearFieldInvalid(field) {
  if (!field) return;
  field.classList.remove('isInvalid');
  field.removeAttribute('aria-invalid');
}

function clearUploadError() {
  els.uploadError.hidden = true;
  els.uploadError.textContent = '';
  if (!els.uploadForm) return;
  els.uploadForm.querySelectorAll('.isInvalid').forEach((node) => node.classList.remove('isInvalid'));
  els.uploadForm.querySelectorAll('[aria-invalid]').forEach((node) => node.removeAttribute('aria-invalid'));
}

function showUploadError(message, field = null) {
  els.uploadError.textContent = message;
  els.uploadError.hidden = false;
  if (field) {
    field.classList.add('isInvalid');
    field.setAttribute('aria-invalid', 'true');
    if (typeof field.focus === 'function') field.focus({ preventScroll: true });
    if (typeof field.scrollIntoView === 'function') field.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
}

function applyPartyOtherVisibility() {
  const isOther = els.party.value === 'other';
  els.partyOtherWrap.hidden = !isOther;
  els.partyOther.required = isOther;
  if (!isOther) {
    els.partyOther.value = '';
    clearFieldInvalid(els.partyOther);
  }
}

function isRealDate(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function validateSourceUrl(value) {
  if (!value) return null;
  if (value.length > 500 || /[<>"'`\s]/.test(value)) return 'Enter a plain web address without spaces or quote marks.';
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    return 'Enter a complete source link starting with https:// or http://.';
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return 'The source link must start with https:// or http://.';
  if (parsed.username || parsed.password) return 'Remove any login details from the source link.';
  if (!parsed.hostname || parsed.hostname.length > 253) return 'The source link has an invalid host.';
  return null;
}

function validateUploadForm() {
  const summary = els.summary.value.trim();
  if (summary.length < 12) return { message: 'Write at least 12 characters describing what was said.', field: els.summary };
  if (summary.length > 600) return { message: 'Keep the summary to 600 characters or fewer.', field: els.summary };

  const speaker = els.speaker.value.trim();
  if (speaker.length < 2) return { message: 'Enter the name of the person who said it.', field: els.speaker };
  if (speaker.length > 80) return { message: 'Keep the speaker name to 80 characters or fewer.', field: els.speaker };

  const party = els.party.value;
  if (!state.partySlugs.has(party)) return { message: 'Choose a political affiliation from the list.', field: els.partySearch };
  if (party === 'other') {
    const other = els.partyOther.value.trim();
    if (other.length < 2) return { message: 'Name the party, movement or office for this affiliation.', field: els.partyOther };
    if (other.length > 60) return { message: 'Keep the affiliation name to 60 characters or fewer.', field: els.partyOther };
  }

  const location = els.location.value.trim();
  if (location.length < 2) return { message: 'Enter where the statement was made.', field: els.location };
  if (location.length > 100) return { message: 'Keep the place to 100 characters or fewer.', field: els.location };

  const saidOn = els.saidOn.value.trim();
  if (!isRealDate(saidOn)) return { message: 'Choose the date the statement was made.', field: els.saidOn };
  if (saidOn < MIN_DATE) return { message: 'Records begin on 1 June 2024.', field: els.saidOn };
  if (saidOn > todayISO()) return { message: 'The date said cannot be in the future.', field: els.saidOn };

  const sourceProblem = validateSourceUrl(els.sourceUrl.value.trim());
  if (sourceProblem) return { message: sourceProblem, field: els.sourceUrl };

  if (state.selectedFiles.length === 0) return { message: 'Add one video or between one and four images as evidence.', field: els.dropzone };

  if (!els.attest.checked) return { message: 'Confirm the accuracy and sourcing declaration before publishing.', field: els.attest };
  return null;
}

function revokePreviewUrls() {
  for (const url of state.previewUrls) URL.revokeObjectURL(url);
  state.previewUrls = [];
}

function renderFilePreviews() {
  revokePreviewUrls();
  els.filePreview.replaceChildren();
  const files = state.selectedFiles;
  els.filePreview.hidden = files.length === 0;
  if (files.length === 0) return;

  files.forEach((file, index) => {
    let thumb;
    if (file.type.startsWith('image/')) {
      const objectUrl = URL.createObjectURL(file);
      state.previewUrls.push(objectUrl);
      thumb = h('span', { class: 'fileThumb' }, h('img', { src: objectUrl, alt: '' }));
    } else {
      thumb = h('span', { class: 'fileThumb' }, iconBox('film'));
    }
    const removeButton = h('button', {
      class: 'fileRemove',
      type: 'button',
      'aria-label': `Remove ${file.name}`,
      on: {
        click: () => {
          clearUploadError();
          state.selectedFiles.splice(index, 1);
          renderFilePreviews();
        }
      }
    }, iconBox('close'));
    els.filePreview.append(
      h('div', { class: 'fileItem' },
        thumb,
        h('span', { class: 'fileInfo' }, h('span', { class: 'fileName', text: file.name }), h('span', { class: 'fileSize', text: formatBytes(file.size) })),
        removeButton
      )
    );
  });
}

function addFiles(fileList) {
  const incoming = Array.from(fileList || []);
  if (incoming.length === 0) return;
  els.fileInput.value = '';
  clearUploadError();

  let problem = null;
  const candidate = [...state.selectedFiles, ...incoming];
  for (const file of incoming) {
    if (!ALLOWED_FILE_TYPES.has(file.type)) {
      problem = `"${file.name}" is not a supported file. Use MP4, WebM, JPEG, PNG or WebP.`;
      break;
    }
    if (file.size <= 0) {
      problem = `"${file.name}" is empty and cannot be added.`;
      break;
    }
    const isVideo = file.type.startsWith('video/');
    if (file.size > (isVideo ? state.maxVideoBytes : state.maxImageBytes)) {
      problem = isVideo
        ? `"${file.name}" is larger than the ${formatBytes(state.maxVideoBytes)} video limit.`
        : `"${file.name}" is larger than the ${formatBytes(state.maxImageBytes)} image limit.`;
      break;
    }
  }

  const videos = candidate.filter((file) => file.type.startsWith('video/'));
  const images = candidate.filter((file) => !file.type.startsWith('video/'));
  if (!problem) {
    if (videos.length > 1 || (videos.length === 1 && images.length > 0)) {
      problem = 'Choose either one video or up to four images, not both. Remove the current evidence first to switch.';
    } else if (videos.length === 1 && candidate.length > 1) {
      problem = 'A statement can hold one video or up to four images, not both.';
    } else if (images.length > MAX_FILES) {
      problem = 'Add up to four images per statement.';
    }
  }

  if (problem) {
    showUploadError(problem, els.dropzone);
    return;
  }
  state.selectedFiles = candidate;
  renderFilePreviews();
}

function resetUploadForm() {
  els.uploadForm.reset();
  if (uploadCombo) uploadCombo.setValue('');
  state.selectedFiles = [];
  renderFilePreviews();
  applyPartyOtherVisibility();
  els.saidOn.value = todayISO();
  updateSummaryCount();
  clearUploadError();
  setSubmitting(false);
}

function setSubmitting(active) {
  els.publishButton.disabled = active;
  els.deskClose.disabled = active;
  els.publishButtonText.textContent = active ? 'Publishing...' : 'Publish to the record';
  if (active) {
    els.uploadProgress.hidden = false;
    els.uploadProgressBar.value = 0;
    els.uploadProgressBar.max = 100;
    els.uploadProgressPercent.textContent = '0%';
    els.uploadProgressText.textContent = 'Uploading and sealing...';
  } else {
    els.uploadProgress.hidden = true;
  }
}

function sendUpload(formData) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/statements');
    xhr.timeout = 180000;

    xhr.upload.addEventListener('progress', (event) => {
      if (!event.lengthComputable) return;
      const percent = Math.min(100, Math.round((event.loaded / event.total) * 100));
      els.uploadProgressBar.value = percent;
      els.uploadProgressPercent.textContent = `${percent}%`;
      els.uploadProgressText.textContent = percent < 100 ? 'Uploading evidence...' : 'Checking and sealing...';
    });

    xhr.addEventListener('load', () => {
      let payload = null;
      try {
        payload = JSON.parse(xhr.responseText);
      } catch {
        payload = null;
      }
      if (xhr.status >= 200 && xhr.status < 300 && payload && payload.item) {
        resolve(payload);
        return;
      }
      const error = new Error(readErrorMessage(payload, 'The statement could not be published.'));
      error.status = xhr.status;
      error.code = payload && payload.error ? payload.error.code : null;
      reject(error);
    });
    xhr.addEventListener('error', () => reject(new Error('The upload could not reach the archive. Check your connection and try again.')));
    xhr.addEventListener('timeout', () => reject(new Error('The upload timed out. Try again with a smaller file.')));
    xhr.send(formData);
  });
}

async function handleUploadSubmit(event) {
  event.preventDefault();
  clearUploadError();
  const problem = validateUploadForm();
  if (problem) {
    showUploadError(problem.message, problem.field);
    return;
  }

  const formData = new FormData();
  formData.append('summary', els.summary.value);
  formData.append('speaker', els.speaker.value);
  formData.append('party', els.party.value);
  if (els.party.value === 'other') formData.append('partyOther', els.partyOther.value);
  formData.append('location', els.location.value);
  formData.append('saidOn', els.saidOn.value);
  formData.append('sourceUrl', els.sourceUrl.value.trim());
  formData.append('attest', 'yes');
  for (const file of state.selectedFiles) formData.append('media', file, file.name);

  setSubmitting(true);
  try {
    await sendUpload(formData);
    resetUploadForm();
    if (els.deskDialog.open) els.deskDialog.close();
    resetFiltersState();
    showToast('Statement published and sealed on the record.');
    loadStatements({ reset: true, updateFeature: true });
  } catch (error) {
    setSubmitting(false);
    showUploadError(error.message || 'The statement could not be published.', error.status === 413 ? els.dropzone : null);
    els.uploadError.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
}

/* Events and startup */
function bindEvents() {
  const deskOpeners = [els.openDeskTop, els.openDeskHero, els.openDeskFooter, els.emptyUpload];
  for (const button of deskOpeners) button.addEventListener('click', openDesk);

  els.loadMore.addEventListener('click', () => loadStatements({ reset: false }));
  els.verifyButton.addEventListener('click', verifyArchive);
  els.clearFilters.addEventListener('click', clearAllFilters);
  els.emptyClear.addEventListener('click', clearAllFilters);

  const typeButtons = [
    { node: els.typeAll, value: '' },
    { node: els.typeVideo, value: 'video' },
    { node: els.typeImage, value: 'image' }
  ];
  for (const entry of typeButtons) {
    entry.node.addEventListener('click', () => {
      if (state.filters.type === entry.value) return;
      state.filters.type = entry.value;
      syncFilterControls();
      loadStatements({ reset: true });
    });
  }

  els.sortFilter.addEventListener('change', () => {
    state.filters.sort = els.sortFilter.value === 'oldest' ? 'oldest' : 'newest';
    syncFilterControls();
    loadStatements({ reset: true });
  });

  els.searchInput.addEventListener('input', () => {
    state.filters.q = els.searchInput.value.trim();
    els.searchClear.hidden = els.searchInput.value.length === 0;
    els.clearFilters.hidden = !hasActiveFilters();
    cancelPendingRequests();
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => loadStatements({ reset: true }), 280);
  });

  els.searchInput.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    clearTimeout(searchTimer);
    state.filters.q = els.searchInput.value.trim();
    loadStatements({ reset: true });
  });

  els.searchClear.addEventListener('click', () => {
    els.searchInput.value = '';
    state.filters.q = '';
    els.searchClear.hidden = true;
    els.clearFilters.hidden = !hasActiveFilters();
    clearTimeout(searchTimer);
    loadStatements({ reset: true });
    els.searchInput.focus();
  });

  els.detailDialog.addEventListener('click', (event) => {
    if (event.target === els.detailDialog) els.detailDialog.close();
  });
  els.detailDialog.addEventListener('close', () => {
    detailState.seq += 1;
    detailState.item = null;
    detailState.requestedId = null;
    els.detailContent.replaceChildren();
    if (new URLSearchParams(window.location.search).has('statement')) {
      updateStatementUrl(null, 'replace');
    }
    syncModalBodyState();
  });
  els.detailClose.addEventListener('click', () => els.detailDialog.close());

  els.moderatorAccessButton.addEventListener('click', () => {
    if (state.moderatorCredential) {
      state.moderatorCredential = '';
      els.moderatorAccessButton.textContent = 'Moderator access';
      if (detailState.item) renderDetail(detailState.item);
      showToast('Moderator tools locked.');
      return;
    }
    els.moderatorError.hidden = true;
    openDialog(els.moderatorDialog);
    els.moderatorToken.focus();
  });
  els.moderatorClose.addEventListener('click', () => els.moderatorDialog.close());
  els.moderatorDialog.addEventListener('click', (event) => {
    if (event.target === els.moderatorDialog) els.moderatorDialog.close();
  });
  els.moderatorDialog.addEventListener('close', () => {
    els.moderatorForm.reset();
    els.moderatorError.hidden = true;
    els.moderatorError.textContent = '';
    syncModalBodyState();
  });
  els.moderatorForm.addEventListener('submit', handleModeratorSubmit);

  els.deskDialog.addEventListener('click', (event) => {
    if (event.target === els.deskDialog && !els.publishButton.disabled) els.deskDialog.close();
  });
  els.deskDialog.addEventListener('cancel', (event) => {
    if (els.publishButton.disabled) event.preventDefault();
  });
  els.deskDialog.addEventListener('close', syncModalBodyState);
  els.deskClose.addEventListener('click', () => {
    if (!els.publishButton.disabled) els.deskDialog.close();
  });

  els.uploadForm.addEventListener('submit', handleUploadSubmit);
  els.uploadForm.addEventListener('input', (event) => {
    if (event.target && event.target.classList) clearFieldInvalid(event.target);
    if (!els.uploadError.hidden) {
      els.uploadError.hidden = true;
      els.uploadError.textContent = '';
    }
  });
  els.summary.addEventListener('input', updateSummaryCount);

  els.dropzone.addEventListener('click', () => els.fileInput.click());
  els.dropzone.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      els.fileInput.click();
    }
  });
  els.fileInput.addEventListener('change', () => addFiles(els.fileInput.files));
  els.dropzone.addEventListener('dragenter', (event) => {
    event.preventDefault();
    els.dropzone.classList.add('isDragging');
  });
  els.dropzone.addEventListener('dragover', (event) => {
    event.preventDefault();
    els.dropzone.classList.add('isDragging');
  });
  els.dropzone.addEventListener('dragleave', (event) => {
    if (event.relatedTarget && els.dropzone.contains(event.relatedTarget)) return;
    els.dropzone.classList.remove('isDragging');
  });
  els.dropzone.addEventListener('drop', (event) => {
    event.preventDefault();
    els.dropzone.classList.remove('isDragging');
    addFiles(event.dataTransfer ? event.dataTransfer.files : []);
  });
  window.addEventListener('dragover', (event) => {
    if (event.dataTransfer && Array.from(event.dataTransfer.types || []).includes('Files')) event.preventDefault();
  });
  window.addEventListener('drop', (event) => {
    if (event.dataTransfer && Array.from(event.dataTransfer.types || []).includes('Files')) event.preventDefault();
  });
  window.addEventListener('popstate', () => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get('statement') || '';
    if (STATEMENT_ID_PATTERN.test(id)) {
      if (id !== detailState.requestedId || !els.detailDialog.open) openDetail(id, { historyMode: 'none' });
      return;
    }
    if (params.has('statement')) updateStatementUrl(null, 'replace');
    if (els.detailDialog.open) els.detailDialog.close();
  });
}

function openStatementFromLocation() {
  const params = new URLSearchParams(window.location.search);
  if (!params.has('statement')) return;
  const id = params.get('statement') || '';
  if (STATEMENT_ID_PATTERN.test(id)) openDetail(id, { historyMode: 'none' });
  else updateStatementUrl(null, 'replace');
}

function init() {
  const ids = [
    'openDeskTop', 'openDeskHero', 'openDeskFooter', 'emptyUpload',
    'statStatements', 'statSpeakers', 'statParties', 'statSince', 'featureCard', 'ledgerCount',
    'searchInput', 'searchClear', 'typeAll', 'typeVideo', 'typeImage', 'partyFilterCombo',
    'partyFilterSearch', 'partyFilter', 'partyFilterClear', 'partyFilterListbox', 'sortFilter',
    'clearFilters', 'resultSummary', 'cardsGrid', 'emptyState', 'emptyTitle', 'emptyText', 'emptyClear',
    'loadMore', 'verifyResult', 'verifyIcon', 'verifyTitleText', 'verifyDetail', 'verifyButton', 'verifyButtonText',
    'detailDialog', 'detailClose', 'detailContent',
    'moderatorAccessButton', 'moderatorDialog', 'moderatorClose', 'moderatorForm', 'moderatorToken', 'moderatorError', 'moderatorSubmit',
    'deskDialog', 'deskClose', 'deskUpload',
    'uploadForm', 'summary', 'summaryCount', 'speaker', 'partyCombo', 'partySearch', 'party', 'partyClear', 'partyListbox',
    'partyRegisterHint', 'partyOtherWrap', 'partyOther',
    'location', 'saidOn', 'sourceUrl', 'dropzone', 'fileInput', 'dropHint', 'fileLimits', 'filePreview', 'attest',
    'uploadError', 'uploadProgress', 'uploadProgressText', 'uploadProgressBar', 'uploadProgressPercent',
    'publishButton', 'publishButtonText', 'toast', 'toastText', 'toastIcon',
    'githubRepoLink', 'githubIssuesLink', 'githubContributingLink', 'githubPendingNote'
  ];
  els = {};
  for (const id of ids) els[id] = getElement(id);

  mountIcons();
  filterCombo = setupAffiliationCombobox({
    root: els.partyFilterCombo,
    input: els.partyFilterSearch,
    hidden: els.partyFilter,
    listbox: els.partyFilterListbox,
    clearButton: els.partyFilterClear,
    allowEmpty: true,
    emptyLabel: 'All affiliations',
    onSelect: (slug) => {
      if (state.filters.party === slug) return;
      state.filters.party = slug;
      syncFilterControls();
      loadStatements({ reset: true });
    }
  });
  uploadCombo = setupAffiliationCombobox({
    root: els.partyCombo,
    input: els.partySearch,
    hidden: els.party,
    listbox: els.partyListbox,
    clearButton: els.partyClear,
    allowEmpty: false,
    onSelect: (slug) => {
      clearFieldInvalid(els.partySearch);
      applyPartyOtherVisibility();
      if (slug === 'other') els.partyOther.focus();
    }
  });
  els.saidOn.min = MIN_DATE;
  els.saidOn.max = todayISO();
  els.saidOn.value = todayISO();
  applyPartyOtherVisibility();
  updateSummaryCount();
  syncFilterControls();
  bindEvents();
  loadSiteConfig();
  loadStatements({ reset: true, updateFeature: true });
  openStatementFromLocation();
}

init();
