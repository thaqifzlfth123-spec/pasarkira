import type { Market } from './types';

export type SearchableMarket = Pick<
  Market,
  'id' | 'name' | 'address' | 'status' | 'lat' | 'lng' | 'market_type' | 'market_subtype'
> & {
  premise_code?: string;
  district?: string;
};

/**
 * Case-insensitive search over market name, address, district, and type strings.
 * Empty query returns everything.
 */
export function filterMarkets<T extends SearchableMarket>(markets: T[], query: string): T[] {
  const q = query.trim().toLowerCase();
  if (!q) return markets;
  return markets.filter((m) => {
    const typeAliases =
      m.market_subtype === 'pasar_malam'
        ? 'pasar malam night market'
        : m.market_type === 'mart'
          ? 'mart supermarket hypermarket'
          : 'pasar basah wet market';
    const haystack = [
      m.name,
      m.address,
      m.district ?? '',
      m.market_type,
      m.market_subtype ?? '',
      typeAliases,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}
