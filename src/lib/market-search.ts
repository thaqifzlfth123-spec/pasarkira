import type { Market } from './types';

export type SearchableMarket = Pick<
  Market,
  'id' | 'name' | 'address' | 'status' | 'lat' | 'lng' | 'market_type' | 'market_subtype'
> & {
  premise_code?: string;
  district?: string;
};

/**
 * Case-insensitive search over market name, address, and type strings.
 * Empty query returns everything.
 */
export function filterMarkets(markets: SearchableMarket[], query: string): SearchableMarket[] {
  const q = query.trim().toLowerCase();
  if (!q) return markets;
  return markets.filter((m) => {
    const haystack = [m.name, m.address, m.market_type, m.market_subtype ?? '']
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}
