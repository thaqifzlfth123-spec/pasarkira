import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/db', () => ({
  getMarkets: vi.fn(),
  getItems: vi.fn(),
  getBaselines: vi.fn(),
  getLatestLiveReports: vi.fn(),
}));

import { GET } from './route';
import { getMarkets, getItems, getBaselines, getLatestLiveReports } from '@/lib/db';
import type { BaselinePrice, Item, Market } from '@/lib/types';

const markets: Market[] = [
  { id: 'm1', premise_code: 'PB01', name: 'Pasar Chow Kit', market_type: 'pasar_basah', district: 'WP KL', address: 'Jalan Raja Laut', lat: 3.1528, lng: 101.6893, hours_json: {}, status: 'active', market_subtype: null, confirm_count: 0 },
  { id: 'm2', premise_code: 'PM01', name: 'Pasar Malam Test', market_type: 'pasar_basah', district: 'WP KL', address: '', lat: 3.14, lng: 101.7, hours_json: {}, status: 'pending', market_subtype: 'pasar_malam', confirm_count: 0 },
];

const items: Item[] = [
  { id: 'i1', item_code: 'od-ikankembung', name_bm: 'Ikan Kembung', name_en: 'Ikan Kembung', category: 'ikan', unit: '1kg' },
  { id: 'i2', item_code: 'od-kangkung', name_bm: 'Kangkung', name_en: 'Kangkung', category: 'sayur', unit: '1kg' },
];

const baselines: BaselinePrice[] = [
  { id: 'b1', market_id: 'm1', item_id: 'i1', market_baseline_rm: 11.5, district_median_rm: 12, source_month: '2026-11' },
  { id: 'b2', market_id: 'm1', item_id: 'i2', market_baseline_rm: 4.0, district_median_rm: 4.5, source_month: '2026-11' },
];

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getMarkets).mockResolvedValue(markets);
  vi.mocked(getItems).mockResolvedValue(items);
  vi.mocked(getBaselines).mockResolvedValue(baselines);
  vi.mocked(getLatestLiveReports).mockResolvedValue([]);
});

describe('GET /api/market/[id]', () => {
  it('returns full item price board with source_month for an active market', async () => {
    const res = await GET(new Request('http://localhost/api/market/m1'), {
      params: Promise.resolve({ id: 'm1' }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.market.name).toBe('Pasar Chow Kit');
    expect(body.items).toHaveLength(2);
    expect(body.items[0].price_rm).toBe(11.5);
    expect(body.items[0].badge).toBe('baseline');
    expect(body.items[0].source_month).toBe('2026-11');
  });

  it('also resolves pending markets with estimated district prices', async () => {
    const res = await GET(new Request('http://localhost/api/market/m2'), {
      params: Promise.resolve({ id: 'm2' }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.market.status).toBe('pending');
    expect(body.items[0].badge).toBe('estimated');
    expect(body.items[0].source_month).toBe('2026-11');
  });

  it('returns 404 for unknown market id', async () => {
    const res = await GET(new Request('http://localhost/api/market/nope'), {
      params: Promise.resolve({ id: 'nope' }),
    });
    expect(res.status).toBe(404);
  });
});
