import { describe, it, expect } from 'vitest';
import { filterMarkets, type SearchableMarket } from './market-search';

const markets: SearchableMarket[] = [
  { id: 'm1', name: 'Pasar Chow Kit', status: 'active', lat: 3.15, lng: 101.69, market_type: 'pasar_basah', market_subtype: null, address: '' },
  { id: 'm2', name: 'Pasar Sentul', status: 'active', lat: 3.17, lng: 101.69, market_type: 'pasar_basah', market_subtype: null, address: '' },
  { id: 'm3', name: 'Mart KL', status: 'pending', lat: 3.16, lng: 101.68, market_type: 'mart', market_subtype: 'mini_mart', address: '' },
];

describe('filterMarkets', () => {
  it('empty query returns all markets', () => {
    expect(filterMarkets(markets, '')).toHaveLength(3);
  });

  it('matches case-insensitively on name', () => {
    expect(filterMarkets(markets, 'chow')).toHaveLength(1);
    expect(filterMarkets(markets, 'CHOW')).toHaveLength(1);
    expect(filterMarkets(markets, 'chow')[0].id).toBe('m1');
  });

  it('no match returns empty list', () => {
    expect(filterMarkets(markets, 'zebra')).toHaveLength(0);
  });

  it('matches on address and type too', () => {
    const withAddr = [{ ...markets[0], address: 'Jalan Raja Laut' }];
    expect(filterMarkets(withAddr, 'raja')).toHaveLength(1);
    expect(filterMarkets(markets, 'mart')).toHaveLength(1);
  });
});
