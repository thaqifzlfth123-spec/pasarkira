import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/db', () => ({
  getMarkets: vi.fn(),
  getItems: vi.fn(),
  getBaselines: vi.fn(),
  getLatestLiveReports: vi.fn(),
}));
vi.mock('@/lib/catalog', async () => {
  const actual = await vi.importActual('@/lib/catalog');
  return actual;
});

import { GET } from './route';
import { getMarkets, getItems, getBaselines, getLatestLiveReports } from '@/lib/db';
import type { BaselinePrice, Market, PriceReport } from '@/lib/types';

const markets: Market[] = [
  { id: 'p1', premise_code: 'PB01', name: 'Pasar Chow Kit', market_type: 'pasar_basah', district: 'WP KL', address: 'Jalan Raja Laut', lat: 3.1528, lng: 101.6893, hours_json: {}, status: 'active', market_subtype: null, confirm_count: 0 },
  { id: 'p2', premise_code: 'PB02', name: 'Pasar Sentul', market_type: 'pasar_basah', district: 'WP KL', address: 'Jalan Sentul', lat: 3.1748, lng: 101.6934, hours_json: {}, status: 'active', market_subtype: null, confirm_count: 0 },
  { id: 'm1', premise_code: 'MT01', name: 'Mart C', market_type: 'mart', district: 'WP KL', address: 'Jalan Kuching', lat: 3.1667, lng: 101.68, hours_json: {}, status: 'active', market_subtype: 'hypermarket', confirm_count: 0 },
];

const baselines: BaselinePrice[] = [
  { id: 'b1', market_id: 'p1', item_id: 'uuid-i1', market_baseline_rm: 12, district_median_rm: 12, source_month: '2026-11' },
  { id: 'b2', market_id: 'p2', item_id: 'uuid-i1', market_baseline_rm: 13, district_median_rm: 12, source_month: '2026-11' },
  { id: 'b3', market_id: 'm1', item_id: 'uuid-i1', market_baseline_rm: 16.5, district_median_rm: 12, source_month: '2026-11' },
  { id: 'b4', market_id: 'p1', item_id: 'uuid-i2', market_baseline_rm: 4, district_median_rm: 4, source_month: '2026-11' },
];

const items = [
  { id: 'uuid-i1', item_code: 'od-ikankembung', name_bm: 'Ikan Kembung', name_en: 'Ikan Kembung', category: 'ikan' as const, unit: '1kg' },
  { id: 'uuid-i2', item_code: 'od-kangkung', name_bm: 'Kangkung', name_en: 'Kangkung', category: 'sayur' as const, unit: '1kg' },
];

function req(itemsParam: string) {
  return new Request(`http://localhost/api/compare?items=${itemsParam}`);
}

beforeEach(() => {
  vi.mocked(getMarkets).mockResolvedValue(markets);
  vi.mocked(getItems).mockResolvedValue(items);
  vi.mocked(getBaselines).mockResolvedValue(baselines);
  vi.mocked(getLatestLiveReports).mockResolvedValue([
    {
      id: 'r1', market_id: 'p1', item_id: 'uuid-i1', price_rm: 11.5,
      source_type: 'tap' as const, status: 'live' as const, flag_count: 0,
      reported_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    },
  ]);
});

describe('GET /api/compare', () => {
  it('ranks markets ascending by basket total with badges and tiers', async () => {
    const res = await GET(req('uuid-i1:1,uuid-i2:1'));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.markets.map((m: { id: string }) => m.id)).toEqual(['p1', 'p2', 'm1']);
    expect(body.markets[0].premise_code).toBe('PB01');
    expect(body.markets[0].lat).toBe(3.1528);
    expect(body.markets[0].lng).toBe(101.6893);
    expect(body.markets[0].address).toBe('Jalan Raja Laut');
    expect(body.markets[0].district).toBe('WP KL');
    expect(body.markets[2].market_subtype).toBe('hypermarket');
    expect(body.markets[0].basket_total_rm).toBe(15.5);
    const kembungAtP1 = body.markets[0].items[0];
    expect(kembungAtP1.badge).toBe('live');
    expect(kembungAtP1.price_rm).toBe(11.5);
    expect(kembungAtP1.tier).toBe('fair');
    const kembungAtM1 = body.markets[2].items[0];
    expect(kembungAtM1.tier).toBe('spike');
  });

  it('spotlight banner appears when a pasar beats the mart', async () => {
    const res = await GET(req('uuid-i1:1'));
    const body = await res.json();
    expect(body.spotlight).toEqual({ winnerMarketId: 'p1', savingsRm: 5 });
  });

  it('estimated gap fill when a market has no baseline row', async () => {
    const res = await GET(req('uuid-i2:1'));
    const body = await res.json();
    const kangkungAtP2 = body.markets.find((m: { id: string }) => m.id === 'p2').items[0];
    expect(kangkungAtP2.badge).toBe('estimated');
    expect(kangkungAtP2.price_rm).toBe(4);
  });

  it('unknown item id returns 400 with readable error', async () => {
    const res = await GET(req('zz9:1'));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/zz9/);
  });

  it('junk items param returns 400', async () => {
    const res = await GET(req('not-a-list'));
    expect(res.status).toBe(400);
  });

  it('qty 0 or negative returns 400', async () => {
    expect((await GET(req('i1:0'))).status).toBe(400);
    expect((await GET(req('i1:-2'))).status).toBe(400);
  });

  it('empty items list returns 400', async () => {
    const res = await GET(req(''));
    expect(res.status).toBe(400);
  });

  it('db failure returns 500 with compare_failed', async () => {
    vi.mocked(getMarkets).mockRejectedValueOnce(new Error('boom'));
    const res = await GET(req('uuid-i1:1'));
    expect(res.status).toBe(500);
    expect((await res.json()).error).toBe('compare_failed');
  });

  it('a market with no own baseline gap-fills to Estimated and ranks by that price', async () => {
    // Only p1 and p2 hold baselines for i1; m1 has none, so it must show
    // the district median as Estimated (BP §4 gap-fill), never RM 0.00.
    vi.mocked(getBaselines).mockResolvedValue([
      { id: 'b1', market_id: 'p1', item_id: 'uuid-i1', market_baseline_rm: 12, district_median_rm: 12, source_month: '2026-11' },
      { id: 'b2', market_id: 'p2', item_id: 'uuid-i1', market_baseline_rm: 13, district_median_rm: 12, source_month: '2026-11' },
    ]);
    vi.mocked(getLatestLiveReports).mockResolvedValue([]);
    const res = await GET(req('uuid-i1:1'));
    const body = await res.json();
    // p1 = 12, m1 = 12 (Estimated), p2 = 13; tie keeps original order.
    expect(body.markets.map((m: { id: string }) => m.id)).toEqual(['p1', 'm1', 'p2']);
    const m1Item = body.markets.find((m: { id: string }) => m.id === 'm1').items[0];
    expect(m1Item.badge).toBe('estimated');
    expect(m1Item.price_rm).toBe(12);
    // Pasar 12 vs mart 12 (Estimated): no winner, no Spotlight banner.
    expect(body.spotlight).toBeNull();
  });

  it('an item with no baseline data at all yields no winner and no spotlight', async () => {
    vi.mocked(getBaselines).mockResolvedValue([]);
    vi.mocked(getLatestLiveReports).mockResolvedValue([]);
    const res = await GET(req('uuid-i1:1'));
    const body = await res.json();
    for (const m of body.markets) {
      expect(m.basket_total_rm).toBe(0);
      expect(m.items[0].price_rm).toBeNull();
    }
    expect(body.spotlight).toBeNull();
  });
});
