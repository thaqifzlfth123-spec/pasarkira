import { describe, it, expect } from 'vitest';
import {
  NON_SWAPPABLE_CODES,
  findSmartSwaps,
  isLikeForLike,
  needsSwapBoard,
  type SwapCandidate,
  type SwapBasketLine,
} from './smart-swaps';
import { CATALOG } from './catalog';
import type { SpikeTier } from './types';

function item(
  id: string,
  item_code: string,
  category: string,
  unit: string,
  price_rm: number | null,
  tier: SpikeTier | null,
  pct: number | null = null,
): SwapCandidate {
  return { id, item_code, name_bm: item_code, name_en: item_code, category, unit, price_rm, tier, pct };
}

const board: SwapCandidate[] = [
  item('siakap', 'od-ikansiakap', 'ikan', '1kg', 24, 'spike', 28),
  item('kembung', 'od-ikankembung', 'ikan', '1kg', 17.5, 'fair', 2),
  item('selayang', 'od-ikanselayang', 'ikan', '1kg', 14, 'fair', -3),
  item('cencaru', 'od-ikancencaru', 'ikan', '1kg', 12, 'high', 15),
  item('udang', 'od-udangsederhana', 'ikan', '1kg', 30, 'fair', 0),
  item('ayam', 'od-ayamstandard', 'ayam', '1kg', 11, 'high', 12),
  item('paha', 'od-pahaayam', 'ayam', '1kg', 9.5, 'fair', 1),
  item('telur10', 'od-telurgredb', 'ayam', '10 pcs', 4, 'fair', 0),
  item('kangkung', 'od-kangkung', 'sayur', '1kg', 6, 'spike', 30),
  item('sawi', 'od-sawi', 'sayur', '1kg', 4.5, 'fair', 0),
  item('tomato', 'od-tomato', 'sayur', '1kg', 3, 'fair', 0),
  item('bputih', 'od-bawangputih', 'sayur', '1kg', 14, 'spike', 40),
  item('halia', 'od-halia', 'sayur', '1kg', 8, 'fair', 0),
];

function line(id: string, qty = 1): SwapBasketLine {
  const b = board.find((x) => x.id === id)!;
  return { item_id: id, qty, price_rm: b.price_rm, tier: b.tier, pct: b.pct };
}

describe('isLikeForLike', () => {
  const byId = Object.fromEntries(board.map((b) => [b.id, b]));

  it('matches same category, family and unit', () => {
    expect(isLikeForLike(byId.siakap, byId.kembung)).toBe(true);
    expect(isLikeForLike(byId.kangkung, byId.sawi)).toBe(true);
  });

  it('rejects different units, families, non-swappables and self', () => {
    expect(isLikeForLike(byId.ayam, byId.telur10)).toBe(false); // 1kg vs 10 pcs
    expect(isLikeForLike(byId.kangkung, byId.tomato)).toBe(false); // leafy vs fruit-veg
    expect(isLikeForLike(byId.bputih, byId.halia)).toBe(false); // aromatics
    expect(isLikeForLike(byId.siakap, byId.siakap)).toBe(false);
    expect(isLikeForLike(byId.siakap, byId.ayam)).toBe(false); // category
  });
});

describe('findSmartSwaps', () => {
  it('suggests the cheapest Fair like-for-like item for a Spike item', () => {
    const out = findSmartSwaps([line('siakap')], board);
    expect(out).toHaveLength(1);
    expect(out[0].from.id).toBe('siakap');
    // Selayang (RM 14, fair) beats Kembung (17.5); Cencaru is High so excluded.
    expect(out[0].to.id).toBe('selayang');
    expect(out[0].savingsRm).toBe(10);
    expect(out[0].pct).toBe(28);
    expect(out[0].tier).toBe('spike');
  });

  it('multiplies savings by quantity', () => {
    expect(findSmartSwaps([line('siakap', 2)], board)[0].savingsRm).toBe(20);
  });

  it('also triggers on High items', () => {
    const out = findSmartSwaps([line('ayam')], board);
    expect(out.map((s) => s.to.id)).toEqual(['paha']);
    expect(out[0].savingsRm).toBe(1.5);
  });

  it('ignores Fair lines, unpriced lines and non-swappable items', () => {
    expect(findSmartSwaps([line('kembung')], board)).toEqual([]);
    expect(findSmartSwaps([{ ...line('siakap'), price_rm: null }], board)).toEqual([]);
    expect(findSmartSwaps([line('bputih')], board)).toEqual([]);
  });

  it('never suggests items already in the basket', () => {
    const out = findSmartSwaps([line('siakap'), line('selayang')], board);
    expect(out[0].to.id).toBe('kembung');
  });

  it('returns at most 2, biggest savings first, without repeating a target', () => {
    const out = findSmartSwaps([line('ayam'), line('kangkung'), line('siakap')], board);
    expect(out.map((s) => s.from.id)).toEqual(['siakap', 'ayam']);
    expect(findSmartSwaps([line('ayam'), line('kangkung'), line('siakap')], board, { max: 3 })).toHaveLength(3);
  });

  it('skips swaps below the minimum saving', () => {
    expect(findSmartSwaps([line('ayam')], board, { minSavingsRm: 2 })).toEqual([]);
  });

  it('falls back to the next-best target when two items share the same best swap', () => {
    const extra = [...board, item('sotong', 'od-sotong', 'ikan', '1kg', 22, 'spike', 26)];
    const lines = [line('siakap'), { item_id: 'sotong', qty: 1, price_rm: 22, tier: 'spike' as const, pct: 26 }];
    const out = findSmartSwaps(lines, extra);
    expect(out.map((s) => [s.from.id, s.to.id])).toEqual([
      ['siakap', 'selayang'],
      ['sotong', 'kembung'],
    ]);
  });

  it('skips basket lines missing from the board', () => {
    expect(
      findSmartSwaps([{ item_id: 'ghost', qty: 1, price_rm: 50, tier: 'spike', pct: 50 }], board),
    ).toEqual([]);
  });
});

describe('v5 pasar item swap rules (real catalog entries)', () => {
  const cand = (code: string, price: number, tier: SpikeTier = 'fair', pct = 0): SwapCandidate => {
    const c = CATALOG.find((i) => i.item_code === code)!;
    return { ...c, price_rm: price, tier, pct };
  };

  it('herbs, aromatics, citrus and ulam never swap', () => {
    for (const code of ['od-serai', 'od-daunpandan', 'od-daunkari', 'od-limaunipis', 'od-ulamraja', 'od-petai', 'od-bawangbesar', 'od-cilihijau']) {
      expect(NON_SWAPPABLE_CODES.has(code), code).toBe(true);
    }
    // Serai (1 ikat) must never be offered for spiking bayam (1 ikat), and vice versa.
    expect(isLikeForLike(cand('od-bayam', 4, 'spike'), cand('od-serai', 1))).toBe(false);
    expect(isLikeForLike(cand('od-daunpudina', 4, 'spike'), cand('od-daunkari', 1))).toBe(false);
  });

  it('offal, bones, speciality eggs, noodles and fresh santan never swap', () => {
    for (const code of ['od-kakiayam', 'od-hatipedal', 'od-tulanglembu', 'od-telurmasin', 'od-telurpuyuh', 'od-mikuning', 'od-kuetiau', 'od-santansegar']) {
      expect(NON_SWAPPABLE_CODES.has(code), code).toBe(true);
    }
    expect(isLikeForLike(cand('od-dadaayam', 18, 'spike'), cand('od-kakiayam', 6))).toBe(false);
    expect(isLikeForLike(cand('od-mikuning', 4, 'spike'), cand('od-kuetiau', 2))).toBe(false);
  });

  it('chicken cuts swap with each other', () => {
    const board = [cand('od-dadaayam', 19, 'spike', 31), cand('od-kepakayam', 12.5), cand('od-kakiayam', 6)];
    const out = findSmartSwaps([{ item_id: board[0].id, qty: 1, price_rm: 19, tier: 'spike', pct: 31 }], board);
    expect(out.map((s) => s.to.item_code)).toEqual(['od-kepakayam']);
    expect(out[0].savingsRm).toBe(6.5);
  });

  it('shellfish swap with shellfish, not with finfish', () => {
    expect(isLikeForLike(cand('od-kerang', 18, 'spike'), cand('od-lala', 10))).toBe(true);
    expect(isLikeForLike(cand('od-kerang', 18, 'spike'), cand('od-ikankembung', 10))).toBe(false);
    expect(isLikeForLike(cand('od-ikanmerah', 40, 'spike'), cand('od-ikantilapia', 12))).toBe(true);
  });

  it('new vegetables join the right families (leafy, fruit-veg, root)', () => {
    expect(isLikeForLike(cand('od-bayam', 4, 'spike'), cand('od-kangkungikat', 2))).toBe(true);
    expect(isLikeForLike(cand('od-bendi', 6, 'spike'), cand('od-kacangbuncis', 4))).toBe(true);
    expect(isLikeForLike(cand('od-terung', 8, 'spike'), cand('od-timun', 3))).toBe(true);
    expect(isLikeForLike(cand('od-lobakmerah', 6, 'spike'), cand('od-kentang', 4))).toBe(true);
    // Different family or pack unit never matches.
    expect(isLikeForLike(cand('od-lobakmerah', 6, 'spike'), cand('od-terung', 4))).toBe(false);
    expect(isLikeForLike(cand('od-bendi', 6, 'spike'), cand('od-terung', 4))).toBe(false); // 500g vs 1kg
    expect(isLikeForLike(cand('od-kobisbunga', 12, 'spike'), cand('od-kangkung', 4))).toBe(false);
  });

  it('soft tofu (1 tiub) has no like-for-like partner; tofu puffs swap with firm tofu', () => {
    expect(isLikeForLike(cand('od-tauhupok', 4, 'spike'), cand('od-tauhu', 2.5))).toBe(true);
    expect(isLikeForLike(cand('od-tauhulembut', 3, 'spike'), cand('od-tauhu', 2.5))).toBe(false);
  });
});

describe('needsSwapBoard', () => {
  it('is true only when a priced line is High or Spike', () => {
    expect(needsSwapBoard([{ tier: 'fair', price_rm: 1 }])).toBe(false);
    expect(needsSwapBoard([{ tier: 'spike', price_rm: null }])).toBe(false);
    expect(needsSwapBoard([{ tier: 'high', price_rm: 3 }])).toBe(true);
  });
});
