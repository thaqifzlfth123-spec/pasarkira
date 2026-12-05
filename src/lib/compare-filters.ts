import { haversineKm, type GeoPoint } from './geo';
import { getSchedule, openStatus, type HoursSubject } from './hours';
import { spotlightDelta } from './pricing';

/**
 * Smart compare filters (Section A.1): distance scope, market type and
 * cheapest / nearest sort for the /compare results. Pure helpers so the
 * hero verdict, savings, spotlight and budget all read the same filtered list.
 */

export type CompareScope = 'all' | 'nearest5' | 'within10' | 'favourites' | 'openNow';
export type CompareTypeFilter = 'all' | 'pasar_basah' | 'mart';
export type CompareSort = 'cheapest' | 'nearest';

export interface CompareFilters {
  scope: CompareScope;
  type: CompareTypeFilter;
  sort: CompareSort;
}

export const DEFAULT_COMPARE_FILTERS: CompareFilters = {
  scope: 'all',
  type: 'all',
  sort: 'cheapest',
};

export const NEAREST_COUNT = 5;
export const WITHIN_KM = 10;

export const COMPARE_SCOPES: readonly CompareScope[] = ['all', 'nearest5', 'within10', 'favourites', 'openNow'];
export const COMPARE_TYPES: readonly CompareTypeFilter[] = ['all', 'pasar_basah', 'mart'];
export const COMPARE_SORTS: readonly CompareSort[] = ['cheapest', 'nearest'];

/** Minimal market shape the filters need (CompareMarket satisfies it). */
export interface FilterableMarket extends HoursSubject {
  id: string;
  market_type: string;
  lat: number | null;
  lng: number | null;
  basket_total_rm: number;
  items: Array<{ price_rm: number | null }>;
}

export type WithDistance<T> = T & { distance_km: number | null };

export function hasAnyPrice(m: { items: Array<{ price_rm: number | null }> }): boolean {
  return m.items.some((i) => i.price_rm != null);
}

function hasCoords(m: { lat: number | null; lng: number | null }): m is { lat: number; lng: number } {
  return (
    typeof m.lat === 'number' &&
    typeof m.lng === 'number' &&
    Number.isFinite(m.lat) &&
    Number.isFinite(m.lng)
  );
}

/** Tag each market with its distance (km, 1 decimal) from origin; null without coordinates. */
export function withDistances<T extends { lat: number | null; lng: number | null }>(
  markets: T[],
  origin: GeoPoint | null,
): Array<WithDistance<T>> {
  return markets.map((m) => ({
    ...m,
    distance_km:
      origin && hasCoords(m) ? Math.round(haversineKm(origin, m) * 10) / 10 : null,
  }));
}

function compareDistance(a: number | null, b: number | null): number {
  if (a == null && b == null) return 0;
  if (a == null) return 1;
  if (b == null) return -1;
  return a - b;
}

function compareCheapest<T extends FilterableMarket>(a: WithDistance<T>, b: WithDistance<T>): number {
  const ap = hasAnyPrice(a);
  const bp = hasAnyPrice(b);
  if (ap !== bp) return ap ? -1 : 1;
  const diff = a.basket_total_rm - b.basket_total_rm;
  if (diff !== 0) return diff;
  return compareDistance(a.distance_km, b.distance_km);
}

function compareNearest<T extends FilterableMarket>(a: WithDistance<T>, b: WithDistance<T>): number {
  const d = compareDistance(a.distance_km, b.distance_km);
  if (d !== 0) return d;
  return compareCheapest(a, b);
}

export function sortCompareMarkets<T extends FilterableMarket>(
  markets: Array<WithDistance<T>>,
  sort: CompareSort,
): Array<WithDistance<T>> {
  return [...markets].sort(sort === 'nearest' ? compareNearest : compareCheapest);
}

/**
 * Apply type filter, then scope, then sort. "Nearest 5" picks the 5 closest
 * markets of the chosen type before the sort is applied, so "Nearest 5 +
 * Cheapest" ranks those 5 by price.
 */
export function applyCompareFilters<T extends FilterableMarket>(
  markets: Array<WithDistance<T>>,
  filters: CompareFilters,
  ctx: { favourites: string[]; now?: Date },
): Array<WithDistance<T>> {
  let list = filters.type === 'all' ? markets : markets.filter((m) => m.market_type === filters.type);

  switch (filters.scope) {
    case 'nearest5':
      list = [...list]
        .filter((m) => m.distance_km != null)
        .sort((a, b) => compareDistance(a.distance_km, b.distance_km))
        .slice(0, NEAREST_COUNT);
      break;
    case 'within10':
      list = list.filter((m) => m.distance_km != null && m.distance_km <= WITHIN_KM);
      break;
    case 'favourites': {
      const favs = new Set(ctx.favourites);
      list = list.filter((m) => favs.has(m.id));
      break;
    }
    case 'openNow': {
      const now = ctx.now ?? new Date();
      list = list.filter((m) => openStatus(getSchedule(m), now).open);
      break;
    }
    default:
      break;
  }

  return sortCompareMarkets(list, filters.sort);
}

export function isDefaultFilters(f: CompareFilters): boolean {
  return (
    f.scope === DEFAULT_COMPARE_FILTERS.scope &&
    f.type === DEFAULT_COMPARE_FILTERS.type &&
    f.sort === DEFAULT_COMPARE_FILTERS.sort
  );
}

export interface MarketsSummary<T> {
  /** Cheapest priced market in the list. */
  best: T | null;
  /** Most expensive priced market (only when 2+ priced markets). */
  highest: T | null;
  savingsRm: number;
  /** Local Trader Spotlight recomputed for the filtered list. */
  spotlight: { winner: T; mart: T; savingsRm: number } | null;
}

/** Hero verdict, savings and spotlight for whichever markets are currently shown. */
export function summarizeMarkets<T extends FilterableMarket>(markets: T[]): MarketsSummary<T> {
  const priced = markets
    .filter(hasAnyPrice)
    .sort((a, b) => a.basket_total_rm - b.basket_total_rm);
  const best = priced[0] ?? null;
  const highest = priced.length > 1 ? priced[priced.length - 1] : null;
  const savingsRm =
    best && highest
      ? Math.max(0, Math.round((highest.basket_total_rm - best.basket_total_rm) * 100) / 100)
      : 0;

  const delta = spotlightDelta(
    priced
      .filter((m) => m.market_type === 'pasar_basah')
      .map((m) => ({ marketId: m.id, total: m.basket_total_rm })),
    priced
      .filter((m) => m.market_type === 'mart')
      .map((m) => ({ marketId: m.id, total: m.basket_total_rm })),
  );
  let spotlight: MarketsSummary<T>['spotlight'] = null;
  if (delta) {
    const winner = priced.find((m) => m.id === delta.winnerMarketId);
    const mart = priced.find((m) => m.market_type === 'mart');
    if (winner && mart) spotlight = { winner, mart, savingsRm: delta.savingsRm };
  }

  return { best, highest, savingsRm, spotlight };
}

// ---------------------------------------------------------------------------
// Persisted filter defaults (localStorage only; no schema changes).
// ---------------------------------------------------------------------------

const FILTERS_KEY = 'pasarkira_compare_filters_v1';

export function loadCompareFilters(): CompareFilters {
  if (typeof localStorage === 'undefined') return { ...DEFAULT_COMPARE_FILTERS };
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(FILTERS_KEY) ?? 'null');
    if (typeof parsed !== 'object' || parsed === null) return { ...DEFAULT_COMPARE_FILTERS };
    const p = parsed as Partial<Record<keyof CompareFilters, unknown>>;
    return {
      scope: COMPARE_SCOPES.includes(p.scope as CompareScope)
        ? (p.scope as CompareScope)
        : DEFAULT_COMPARE_FILTERS.scope,
      type: COMPARE_TYPES.includes(p.type as CompareTypeFilter)
        ? (p.type as CompareTypeFilter)
        : DEFAULT_COMPARE_FILTERS.type,
      sort: COMPARE_SORTS.includes(p.sort as CompareSort)
        ? (p.sort as CompareSort)
        : DEFAULT_COMPARE_FILTERS.sort,
    };
  } catch {
    return { ...DEFAULT_COMPARE_FILTERS };
  }
}

export function saveCompareFilters(filters: CompareFilters): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(FILTERS_KEY, JSON.stringify(filters));
}
