import { describe, it, expect, beforeEach } from 'vitest';
import {
  DEFAULT_COMPARE_FILTERS,
  applyCompareFilters,
  isDefaultFilters,
  loadCompareFilters,
  saveCompareFilters,
  sortCompareMarkets,
  summarizeMarkets,
  withDistances,
  type CompareFilters,
} from './compare-filters';

const ALWAYS_OPEN = { schedule: [{ days: [0, 1, 2, 3, 4, 5, 6], open: '00:00', close: '24:00' }] };
const NEVER_TODAY = { schedule: [{ days: [], open: '06:00', close: '12:00' }] };

function market(
  id: string,
  opts: {
    type?: 'pasar_basah' | 'mart';
    total?: number;
    lat?: number | null;
    lng?: number | null;
    priced?: boolean;
    hours?: Record<string, unknown>;
  } = {},
) {
  return {
    id,
    name: `Market ${id}`,
    market_type: opts.type ?? 'pasar_basah',
    market_subtype: null,
    lat: opts.lat === undefined ? 3.15 : opts.lat,
    lng: opts.lng === undefined ? 101.69 : opts.lng,
    hours_json: opts.hours ?? ALWAYS_OPEN,
    basket_total_rm: opts.total ?? 10,
    items: [{ price_rm: opts.priced === false ? null : opts.total ?? 10 }],
  };
}

const origin = { lat: 3.15, lng: 101.69 };

// ~0.11 km per 0.001 deg latitude.
const fixtures = [
  market('a', { total: 30, lat: 3.15 }), // 0 km
  market('b', { total: 20, lat: 3.16 }), // ~1.1 km
  market('c', { total: 25, lat: 3.2, type: 'mart' }), // ~5.6 km
  market('d', { total: 15, lat: 3.3 }), // ~16.7 km
  market('e', { total: 40, lat: 3.17, type: 'mart', hours: NEVER_TODAY }), // ~2.2 km
  market('f', { total: 0, lat: 3.151, priced: false }), // ~0.1 km, no prices
  market('g', { total: 18, lat: null, lng: null }), // no coords
];

function run(filters: Partial<CompareFilters>, favourites: string[] = []) {
  return applyCompareFilters(
    withDistances(fixtures, origin),
    { ...DEFAULT_COMPARE_FILTERS, ...filters },
    { favourites, now: new Date('2026-12-05T02:00:00Z') },
  ).map((m) => m.id);
}

describe('withDistances', () => {
  it('tags km rounded to 1 decimal, null without coordinates', () => {
    const out = withDistances(fixtures, origin);
    expect(out.find((m) => m.id === 'a')!.distance_km).toBe(0);
    expect(out.find((m) => m.id === 'b')!.distance_km).toBe(1.1);
    expect(out.find((m) => m.id === 'g')!.distance_km).toBeNull();
  });

  it('returns null distances when origin is unknown', () => {
    expect(withDistances(fixtures, null).every((m) => m.distance_km === null)).toBe(true);
  });
});

describe('applyCompareFilters', () => {
  it('default: all markets, cheapest first, unpriced last', () => {
    expect(run({})).toEqual(['d', 'g', 'b', 'c', 'a', 'e', 'f']);
  });

  it('sort nearest: by distance, markets without coordinates last', () => {
    expect(run({ sort: 'nearest' })).toEqual(['a', 'f', 'b', 'e', 'c', 'd', 'g']);
  });

  it('nearest 5 picks the 5 closest, then applies the sort', () => {
    expect(run({ scope: 'nearest5' })).toEqual(['b', 'c', 'a', 'e', 'f']);
    expect(run({ scope: 'nearest5', sort: 'nearest' })).toEqual(['a', 'f', 'b', 'e', 'c']);
  });

  it('within 10 km excludes far and coordinate-less markets', () => {
    expect(run({ scope: 'within10' }).sort()).toEqual(['a', 'b', 'c', 'e', 'f']);
  });

  it('favourites keeps only saved market ids', () => {
    expect(run({ scope: 'favourites' }, ['d', 'a'])).toEqual(['d', 'a']);
    expect(run({ scope: 'favourites' }, [])).toEqual([]);
  });

  it('open now drops markets closed at that time', () => {
    expect(run({ scope: 'openNow' })).not.toContain('e');
    expect(run({ scope: 'openNow' })).toHaveLength(6);
  });

  it('type filter applies before the nearest-5 cut', () => {
    expect(run({ type: 'mart' })).toEqual(['c', 'e']);
    expect(run({ type: 'pasar_basah', scope: 'nearest5', sort: 'nearest' })).toEqual([
      'a',
      'f',
      'b',
      'd',
    ]);
  });

  it('sortCompareMarkets does not mutate its input', () => {
    const input = withDistances(fixtures, origin);
    const before = input.map((m) => m.id);
    sortCompareMarkets(input, 'nearest');
    expect(input.map((m) => m.id)).toEqual(before);
  });
});

describe('summarizeMarkets', () => {
  it('hero best, highest and savings come from priced markets only', () => {
    const s = summarizeMarkets(fixtures);
    expect(s.best!.id).toBe('d');
    expect(s.highest!.id).toBe('e');
    expect(s.savingsRm).toBe(25);
  });

  it('spotlight recomputes for the filtered list (pasar beats cheapest mart)', () => {
    const s = summarizeMarkets(fixtures);
    expect(s.spotlight).not.toBeNull();
    expect(s.spotlight!.winner.id).toBe('d');
    expect(s.spotlight!.mart.id).toBe('c');
    expect(s.spotlight!.savingsRm).toBe(10);
  });

  it('no spotlight when the filtered list has no mart', () => {
    expect(summarizeMarkets(fixtures.filter((m) => m.market_type === 'pasar_basah')).spotlight).toBeNull();
  });

  it('single or empty lists have no savings', () => {
    expect(summarizeMarkets([fixtures[0]])).toMatchObject({ savingsRm: 0, highest: null });
    expect(summarizeMarkets([])).toMatchObject({ best: null, highest: null, spotlight: null });
  });
});

describe('filter persistence', () => {
  beforeEach(() => localStorage.clear());

  it('defaults when nothing saved', () => {
    expect(loadCompareFilters()).toEqual(DEFAULT_COMPARE_FILTERS);
    expect(isDefaultFilters(loadCompareFilters())).toBe(true);
  });

  it('round-trips saved filters', () => {
    const f: CompareFilters = { scope: 'within10', type: 'mart', sort: 'nearest' };
    saveCompareFilters(f);
    expect(loadCompareFilters()).toEqual(f);
    expect(isDefaultFilters(f)).toBe(false);
  });

  it('ignores invalid values and corrupt JSON', () => {
    localStorage.setItem(
      'pasarkira_compare_filters_v1',
      JSON.stringify({ scope: 'nope', type: 'mart', sort: 42 }),
    );
    expect(loadCompareFilters()).toEqual({ scope: 'all', type: 'mart', sort: 'cheapest' });
    localStorage.setItem('pasarkira_compare_filters_v1', '{bad');
    expect(loadCompareFilters()).toEqual(DEFAULT_COMPARE_FILTERS);
  });
});
