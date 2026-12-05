/**
 * "By Item" price matrix and Split-Trip Check (Section A.4).
 * All money maths uses integer sen to avoid floating-point drift.
 */

export interface MatrixLine {
  item_id: string;
  qty: number;
  price_rm: number | null;
}

export interface MatrixMarket<L extends MatrixLine = MatrixLine> {
  id: string;
  name: string;
  items: L[];
}

export interface MatrixCell<M, L> {
  market: M;
  line: L | null;
  isCheapest: boolean;
}

export interface MatrixRow<M, L> {
  item_id: string;
  qty: number;
  /** Cells ordered cheapest first; markets without a price go last. */
  cells: Array<MatrixCell<M, L>>;
  lowestPriceRm: number | null;
  /** Markets tied for the lowest price of this item. */
  cheapestMarketIds: string[];
  pricedCount: number;
}

function sen(rm: number): number {
  return Math.round(rm * 100);
}

function lineFor<L extends MatrixLine>(m: MatrixMarket<L>, itemId: string): L | null {
  return m.items.find((i) => i.item_id === itemId) ?? null;
}

export function buildItemMatrix<L extends MatrixLine, M extends MatrixMarket<L>>(
  markets: M[],
  itemIds: string[],
): Array<MatrixRow<M, L>> {
  return itemIds.map((itemId) => {
    const raw = markets.map((market, order) => ({ market, line: lineFor(market, itemId), order }));
    const priced = raw.filter((c) => c.line?.price_rm != null);
    const lowestSen = priced.length > 0 ? Math.min(...priced.map((c) => sen(c.line!.price_rm!))) : null;
    const cells = [...raw]
      .sort((a, b) => {
        const ap = a.line?.price_rm;
        const bp = b.line?.price_rm;
        if (ap == null && bp == null) return a.order - b.order;
        if (ap == null) return 1;
        if (bp == null) return -1;
        return sen(ap) - sen(bp) || a.order - b.order;
      })
      .map(({ market, line }) => ({
        market,
        line,
        isCheapest: lowestSen != null && line?.price_rm != null && sen(line.price_rm) === lowestSen,
      }));
    const qty = raw.find((c) => c.line)?.line?.qty ?? 1;
    return {
      item_id: itemId,
      qty,
      cells,
      lowestPriceRm: lowestSen != null ? lowestSen / 100 : null,
      cheapestMarketIds: cells.filter((c) => c.isCheapest).map((c) => c.market.id),
      pricedCount: priced.length,
    };
  });
}

export const SPLIT_TRIP_MIN_SAVINGS_RM = 2;

export interface SplitTripResult<M> {
  /** Cheapest single market that prices every basket item. */
  single: { market: M; totalRm: number };
  /** Best 2-market combination, or null when fewer than 2 complete markets. */
  split: {
    markets: [M, M];
    totalRm: number;
    /** Which of the two markets to buy each item at. */
    plan: Array<{ market: M; itemIds: string[] }>;
  } | null;
  savingsRm: number;
  worthIt: boolean;
}

/**
 * Compare the cheapest single-market basket against the best realistic
 * 2-market split (each item bought at the cheaper of the two). Only markets
 * that price every item are counted, so a market missing an item never
 * looks artificially cheap.
 */
export function splitTripCheck<L extends MatrixLine, M extends MatrixMarket<L>>(
  markets: M[],
  itemIds: string[],
  minSavingsRm: number = SPLIT_TRIP_MIN_SAVINGS_RM,
): SplitTripResult<M> | null {
  if (itemIds.length === 0) return null;

  // sen price * qty per item, per complete market.
  const complete = markets
    .map((m) => {
      const costs: number[] = [];
      for (const id of itemIds) {
        const line = lineFor(m, id);
        if (!line || line.price_rm == null) return null;
        costs.push(sen(line.price_rm) * line.qty);
      }
      return { market: m, costs, total: costs.reduce((a, b) => a + b, 0) };
    })
    .filter((x): x is { market: M; costs: number[]; total: number } => x !== null);

  if (complete.length === 0) return null;

  const single = complete.reduce((a, b) => (b.total < a.total ? b : a));

  let bestPair: { a: (typeof complete)[number]; b: (typeof complete)[number]; total: number } | null = null;
  for (let i = 0; i < complete.length; i++) {
    for (let j = i + 1; j < complete.length; j++) {
      const a = complete[i];
      const b = complete[j];
      const total = a.costs.reduce((sum, c, k) => sum + Math.min(c, b.costs[k]), 0);
      if (!bestPair || total < bestPair.total) bestPair = { a, b, total };
    }
  }

  const savingsSen = bestPair ? Math.max(0, single.total - bestPair.total) : 0;
  const savingsRm = savingsSen / 100;
  let split: SplitTripResult<M>['split'] = null;
  if (bestPair) {
    const aItems: string[] = [];
    const bItems: string[] = [];
    itemIds.forEach((id, k) => {
      if (bestPair!.a.costs[k] <= bestPair!.b.costs[k]) aItems.push(id);
      else bItems.push(id);
    });
    split = {
      markets: [bestPair.a.market, bestPair.b.market],
      totalRm: bestPair.total / 100,
      plan: [
        { market: bestPair.a.market, itemIds: aItems },
        { market: bestPair.b.market, itemIds: bItems },
      ].filter((p) => p.itemIds.length > 0),
    };
  }

  return {
    single: { market: single.market, totalRm: single.total / 100 },
    split,
    savingsRm,
    worthIt: split != null && savingsSen >= Math.round(minSavingsRm * 100),
  };
}
