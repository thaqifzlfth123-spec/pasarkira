import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/db', () => ({
  getMarkets: vi.fn(),
  getItems: vi.fn(),
}));

import { GET } from './route';
import { getMarkets, getItems } from '@/lib/db';
import type { Item, Market } from '@/lib/types';

const markets: Market[] = [
  { id: 'uuid-m1', premise_code: 'PB01', name: 'Pasar A', market_type: 'pasar_basah', district: 'KL', address: '' },
];
const items: Item[] = [
  { id: 'uuid-i1', item_code: 'od-ikankembung', name_bm: 'Ikan Kembung', name_en: 'Ikan Kembung', category: 'ikan', unit: '1kg' },
];

beforeEach(() => {
  vi.mocked(getMarkets).mockResolvedValue(markets);
  vi.mocked(getItems).mockResolvedValue(items);
});

describe('GET /api/meta', () => {
  it('returns markets and item code -> id mapping', async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.markets).toEqual([
      { id: 'uuid-m1', name: 'Pasar A', market_type: 'pasar_basah' },
    ]);
    expect(body.items).toEqual([
      {
        id: 'uuid-i1',
        item_code: 'od-ikankembung',
        name_bm: 'Ikan Kembung',
        name_en: 'Ikan Kembung',
        category: 'ikan',
        unit: '1kg',
      },
    ]);
  });
});
