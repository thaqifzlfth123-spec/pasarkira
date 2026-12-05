import type { SpikeTier } from './types';

/**
 * "Swap to Save" (Section A.3): when a basket item is rated High / Spike at
 * the winning market, suggest a cheaper, Fair-rated item from the same
 * category and pack unit at that same market.
 *
 * Candidates come from a single /api/market/[id] board for the winning
 * market, so there is one request per winning market, never one per item.
 */

/** One item on a market's price board (MarketBoardItem satisfies this). */
export interface SwapCandidate {
  id: string;
  item_code: string;
  name_bm: string;
  name_en: string;
  category: string;
  unit: string;
  price_rm: number | null;
  tier: SpikeTier | null;
  pct: number | null;
}

/** A basket line priced at the winning market (CompareItem satisfies this). */
export interface SwapBasketLine {
  item_id: string;
  qty: number;
  price_rm: number | null;
  tier: SpikeTier | null;
  pct: number | null;
}

export interface SwapSuggestion {
  from: SwapCandidate;
  to: SwapCandidate;
  qty: number;
  tier: SpikeTier;
  pct: number | null;
  /** (from price - to price) * qty, 2 decimals. */
  savingsRm: number;
}

export const MAX_SWAPS = 2;
export const MIN_SWAP_SAVINGS_RM = 0.5;

/**
 * Spices, aromatics, fruit and pantry basics are not like-for-like
 * substitutes for each other even when they share a category and unit
 * (garlic for ginger, rice for sugar, serai for bayam, kaki ayam for dada
 * ayam), so they never trigger or receive swaps.
 */
export const NON_SWAPPABLE_CODES: ReadonlySet<string> = new Set([
  'od-chilipadi',
  'od-cilimerah',
  'od-bawangmerah',
  'od-bawangputih',
  'od-halia',
  'od-daunketumbar',
  'od-pisangberangan',
  'od-beras',
  'od-beras10kg',
  'od-gulapasir',
  'od-tepunggandum',
  'od-santan',
  'od-minyaksawit',
  'od-minyak1kg',
  'od-kelapaparut',
  'od-ikanbilis',
  // v5: offal, bones and speciality eggs are bought for a specific dish.
  'od-kakiayam',
  'od-hatipedal',
  'od-tulanglembu',
  'od-telurmasin',
  'od-telurpuyuh',
  // v5: herbs, ulam, aromatics, citrus and chillies.
  'od-daunsup',
  'od-daunpudina',
  'od-ulamraja',
  'od-petai',
  'od-bawangbesar',
  'od-lengkuas',
  'od-kunyithidup',
  'od-serai',
  'od-cilihijau',
  'od-limaunipis',
  'od-limaukasturi',
  'od-daunpandan',
  'od-daunlimaupurut',
  'od-daunkari',
  // v5: recipe staples (fresh santan, wet noodles).
  'od-santansegar',
  'od-mikuning',
  'od-kuetiau',
]);

/**
 * Finer swap families inside a broad category so leafy greens swap with
 * leafy greens, fruit-veg with fruit-veg (not tomato for kangkung) and
 * shellfish with shellfish (not kerang for kembung). Items not listed use
 * their category as the family: chicken cuts, beef and mutton stay one meat
 * family, and finfish, prawns, squid and crab stay one seafood family.
 * Pack units must match too (see isLikeForLike).
 */
const SWAP_FAMILY: Record<string, string> = {
  'od-kangkung': 'sayur-daun',
  'od-sawi': 'sayur-daun',
  'od-kobisbulat': 'sayur-daun',
  'od-kangkungikat': 'sayur-daun',
  'od-sawiikat': 'sayur-daun',
  'od-bayam': 'sayur-daun',
  'od-tomato': 'sayur-buah',
  'od-timun': 'sayur-buah',
  'od-kacangpanjang': 'sayur-buah',
  'od-terung': 'sayur-buah',
  'od-bendi': 'sayur-buah',
  'od-kacangbuncis': 'sayur-buah',
  'od-kentang': 'sayur-akar',
  'od-lobakputih': 'sayur-akar',
  'od-lobakmerah': 'sayur-akar',
  'od-kobisbunga': 'sayur-kubis',
  'od-brokoli': 'sayur-kubis',
  'od-kerang': 'ikan-kerang',
  'od-lala': 'ikan-kerang',
};

function swapFamily(item: Pick<SwapCandidate, 'item_code' | 'category'>): string {
  return SWAP_FAMILY[item.item_code] ?? item.category;
}

function normUnit(unit: string): string {
  return unit.trim().toLowerCase().replace(/\s+/g, ' ');
}

/** Same category (and family), same pack unit, both swappable, different items. */
export function isLikeForLike(a: SwapCandidate, b: SwapCandidate): boolean {
  return (
    a.id !== b.id &&
    a.category === b.category &&
    swapFamily(a) === swapFamily(b) &&
    normUnit(a.unit) === normUnit(b.unit) &&
    !NON_SWAPPABLE_CODES.has(a.item_code) &&
    !NON_SWAPPABLE_CODES.has(b.item_code)
  );
}

export function findSmartSwaps(
  lines: SwapBasketLine[],
  board: SwapCandidate[],
  opts: { max?: number; minSavingsRm?: number } = {},
): SwapSuggestion[] {
  const max = opts.max ?? MAX_SWAPS;
  const minSavings = opts.minSavingsRm ?? MIN_SWAP_SAVINGS_RM;
  const inBasket = new Set(lines.map((l) => l.item_id));
  const boardById = new Map(board.map((b) => [b.id, b]));
  // Every valid option per spiking line, best saving first.
  const options: SwapSuggestion[][] = [];
  for (const line of lines) {
    if (line.price_rm == null || (line.tier !== 'spike' && line.tier !== 'high')) continue;
    const fromMeta = boardById.get(line.item_id);
    if (!fromMeta) continue;
    const from: SwapCandidate = { ...fromMeta, price_rm: line.price_rm, tier: line.tier, pct: line.pct };

    const list: SwapSuggestion[] = [];
    for (const cand of board) {
      if (inBasket.has(cand.id)) continue;
      if (cand.tier !== 'fair' || cand.price_rm == null) continue;
      if (cand.price_rm >= line.price_rm) continue;
      if (!isLikeForLike(from, cand)) continue;
      const savingsRm = Math.round((line.price_rm - cand.price_rm) * line.qty * 100) / 100;
      if (savingsRm < minSavings) continue;
      list.push({ from, to: cand, qty: line.qty, tier: line.tier, pct: line.pct, savingsRm });
    }
    if (list.length > 0) options.push(list.sort((a, b) => b.savingsRm - a.savingsRm));
  }

  // Lines with the biggest possible saving pick first; a replacement is
  // never suggested twice, so a later line falls back to its next-best option.
  options.sort((a, b) => b[0].savingsRm - a[0].savingsRm);
  const usedTargets = new Set<string>();
  const out: SwapSuggestion[] = [];
  for (const list of options) {
    const pick = list.find((s) => !usedTargets.has(s.to.id));
    if (!pick) continue;
    usedTargets.add(pick.to.id);
    out.push(pick);
  }
  return out.sort((a, b) => b.savingsRm - a.savingsRm).slice(0, max);
}

/** Basket needs a swap board only when some line is High / Spike at the winner. */
export function needsSwapBoard(lines: Array<Pick<SwapBasketLine, 'tier' | 'price_rm'>>): boolean {
  return lines.some((l) => l.price_rm != null && (l.tier === 'spike' || l.tier === 'high'));
}
