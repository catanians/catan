// Season boundaries use America/New_York standard time (UTC-5 in late November):
// Season 1: Beginning through Nov 22, 2026 (23:59:59.999 EST = 2026-11-23T04:59:59.999Z)
// Season 2: Nov 23, 2026 (00:00:00.000 EST = 2026-11-23T05:00:00.000Z) to Present
const SEASONS = {
  '1': {
    id: '1',
    label: 'Season 1',
    rangeLabel: 'Beginning – Nov 22, 2026',
    startAt: null,
    endExclusiveAt: '2026-11-23T05:00:00.000Z'
  },
  '2': {
    id: '2',
    label: 'Season 2',
    rangeLabel: 'Nov 23, 2026 – Present',
    startAt: '2026-11-23T05:00:00.000Z',
    endExclusiveAt: null
  },
  all: {
    id: 'all',
    label: 'All-Time',
    rangeLabel: 'All Matches',
    startAt: null,
    endExclusiveAt: null
  }
};

function normalizeSeasonParam(season) {
  if (season === undefined || season === null || season === '') {
    return 'all';
  }
  const normalized = String(season).trim().toLowerCase();
  if (normalized === '1' || normalized === '2' || normalized === 'all') {
    return normalized;
  }
  throw new Error('Invalid season. Must be 1, 2, or all.');
}

function getSeasonMeta(season) {
  const key = normalizeSeasonParam(season);
  return SEASONS[key];
}

function filterMatchesBySeason(matches, season) {
  const key = normalizeSeasonParam(season);
  if (!Array.isArray(matches)) return [];
  if (key === 'all') return [...matches];

  const meta = SEASONS[key];
  const startMs = meta.startAt ? Date.parse(meta.startAt) : null;
  const endExclusiveMs = meta.endExclusiveAt ? Date.parse(meta.endExclusiveAt) : null;

  return matches.filter(m => {
    const playedMs = Date.parse(m.playedAt);
    if (isNaN(playedMs)) return false;
    if (startMs !== null && playedMs < startMs) return false;
    if (endExclusiveMs !== null && playedMs >= endExclusiveMs) return false;
    return true;
  });
}

module.exports = {
  SEASONS,
  normalizeSeasonParam,
  getSeasonMeta,
  filterMatchesBySeason
};
