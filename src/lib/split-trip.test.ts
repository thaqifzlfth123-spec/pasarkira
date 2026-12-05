import { describe, it, expect } from 'vitest';
import { buildItemMatrix, splitTripCheck } from './split-trip';

function mk(id: string, prices: Record<string, number | null>, qty: Record<string, number> = {}) {
  return {
    id,
    name: `Pasar ${id}`,
    items: Object.entries(prices).map(([item_id, price_rm]) => ({
      item_id,
      qty: qty[item_id] ?? 1,
      price_rm,
    })),
  };
}

const ITEMS = ['ikan', 'ayam', 'sayur'];

describe('buildItemMatrix', () => {
  const markets = [
    mk('A', { ikan: 15, ayam: 10, sayur: 5 }),
    mk('B', { ikan: 12, ayam: 10, sayur: null }),
    mk('C', { ikan: 18, ayam: 9.5, sayur: 4 }),
  ];

  it('orders each item cheapest first and puts missing prices last', () => {
    const rows = buildItemMatrix(markets, ITEMS);
    expect(rows.map((r) => r.item_id)).toEqual(ITEMS);
    expect(rows[0].cells.map((c) => c.market.id)).toEqual(['B', 'A', 'C']);
    expect(rows[2].cells.map((c) => c.market.id)).toEqual(['C', 'A', 'B']);
    expect(rows[2].cells[2].line!.price_rm).toBeNull();
  });

  it('flags the cheapest market per item and the lowest price', () => {
    const rows = buildItemMatrix(markets, ITEMS);
    expect(rows[0].cheapestMarketIds).toEqual(['B']);
    expect(rows[0].lowestPriceRm).toBe(12);
    expect(rows[1].cheapestMarketIds).toEqual(['C']);
    expect(rows[2].pricedCount).toBe(2);
  });

  it('marks ties as cheapest for every tied market', () => {
    const rows = buildItemMatrix([mk('A', { ikan: 10 }), mk('B', { ikan: 10.0 })], ['ikan']);
    expect(rows[0].cheapestMarketIds.sort()).toEqual(['A', 'B']);
  });

  it('handles an item with no prices anywhere', () => {
    const rows = buildItemMatrix([mk('A', { ikan: null })], ['ikan']);
    expect(rows[0].lowestPriceRm).toBeNull();
    expect(rows[0].cheapestMarketIds).toEqual([]);
  });
});

describe('splitTripCheck', () => {
  it('recommends 2 markets when the split saves >= RM 2', () => {
    // A total 30, B total 31. Pair A+B: ikan 12 (B) + ayam 8 (A) + sayur 5 (A) = 25 -> saves 5.
    const markets = [
      mk('A', { ikan: 17, ayam: 8, sayur: 5 }),
      mk('B', { ikan: 12, ayam: 13, sayur: 6 }),
    ];
    const r = splitTripCheck(markets, ITEMS)!;
    expect(r.single.market.id).toBe('A');
    expect(r.single.totalRm).toBe(30);
    expect(r.split!.totalRm).toBe(25);
    expect(r.savingsRm).toBe(5);
    expect(r.worthIt).toBe(true);
    expect(r.split!.plan).toEqual([
      { market: markets[0], itemIds: ['ayam', 'sayur'] },
      { market: markets[1], itemIds: ['ikan'] },
    ]);
  });

  it('says one market is enough when the split saves under RM 2', () => {
    const markets = [
      mk('A', { ikan: 12, ayam: 8, sayur: 5 }),
      mk('B', { ikan: 11, ayam: 9, sayur: 5.5 }),
    ];
    const r = splitTripCheck(markets, ITEMS)!;
    expect(r.savingsRm).toBe(1);
    expect(r.worthIt).toBe(false);
    expect(r.single.market.id).toBe('A');
  });

  it('respects quantities and avoids float drift', () => {
    const markets = [
      mk('A', { ikan: 10.1, ayam: 0.2 }, { ikan: 3, ayam: 1 }),
      mk('B', { ikan: 9.1, ayam: 0.3 }, { ikan: 3, ayam: 1 }),
    ];
    const r = splitTripCheck(markets, ['ikan', 'ayam'])!;
    expect(r.single.totalRm).toBe(27.6); // B: 27.3 + 0.3
    expect(r.split!.totalRm).toBe(27.5); // 27.3 + 0.2
    expect(r.savingsRm).toBe(0.1);
  });

  it('only counts markets that price every item', () => {
    const markets = [
      mk('A', { ikan: 15, ayam: 10, sayur: 5 }),
      mk('B', { ikan: 1, ayam: 1, sayur: null }), // incomplete, ignored
    ];
    const r = splitTripCheck(markets, ITEMS)!;
    expect(r.single.market.id).toBe('A');
    expect(r.split).toBeNull();
    expect(r.worthIt).toBe(false);
  });

  it('picks the best pair among many markets', () => {
    const markets = [
      mk('A', { ikan: 20, ayam: 20, sayur: 1 }),
      mk('B', { ikan: 20, ayam: 1, sayur: 20 }),
      mk('C', { ikan: 1, ayam: 20, sayur: 20 }),
      mk('D', { ikan: 10, ayam: 10, sayur: 10 }),
    ];
    const r = splitTripCheck(markets, ITEMS)!;
    expect(r.single.market.id).toBe('D');
    // Any 2 of A/B/C give 1 + 1 + 20 = 22 (worse than D alone); D+X gives 1 + 10 + 10 = 21.
    expect(r.split!.totalRm).toBe(21);
    expect(r.split!.markets.map((m) => m.id)).toContain('D');
    expect(r.savingsRm).toBe(9);
  });

  it('returns null with no items or no complete markets', () => {
    expect(splitTripCheck([mk('A', { ikan: 1 })], [])).toBeNull();
    expect(splitTripCheck([mk('A', { ikan: null })], ['ikan'])).toBeNull();
  });
});
