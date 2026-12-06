import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/db', () => ({
  getMarkets: vi.fn(),
  getItems: vi.fn(),
  getBaselines: vi.fn(),
  getLatestLiveReports: vi.fn(),
  insertPriceReport: vi.fn(),
}));

import { POST } from './route';
import { getBaselines, getMarkets, insertPriceReport, getLatestLiveReports } from '@/lib/db';import type { BaselinePrice, Market } from '@/lib/types';

const markets: Market[] = [
  { id: 'p1', premise_code: 'PB01', name: 'Pasar A', market_type: 'pasar_basah', market_subtype: null, district: 'WP KL', address: '', lat: 3.15, lng: 101.69, hours_json: {}, status: 'active', confirm_count: 0 },
  { id: 'p2', premise_code: 'PB02', name: 'Pasar B', market_type: 'pasar_basah', market_subtype: null, district: 'WP KL', address: '', lat: 3.16, lng: 101.7, hours_json: {}, status: 'active', confirm_count: 0 },
  { id: 'm1', premise_code: 'MT01', name: 'Mart C', market_type: 'mart', market_subtype: 'supermarket', district: 'WP KL', address: '', lat: 3.14, lng: 101.68, hours_json: {}, status: 'active', confirm_count: 0 },
];

function base(marketId: string, median: number): BaselinePrice {
  return {
    id: `b-${marketId}`,
    market_id: marketId,
    item_id: 'i1',
    market_baseline_rm: median,
    district_median_rm: median,
    source_month: '2026-11',
  };
}

function req(body: unknown) {
  return new Request('http://localhost/api/report', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.mocked(getMarkets).mockResolvedValue(markets);
  vi.mocked(getBaselines).mockResolvedValue([base('p1', 10), base('p2', 11), base('m1', 13)]);
  vi.mocked(getLatestLiveReports).mockResolvedValue([]);
  vi.mocked(insertPriceReport).mockImplementation(async (row) => ({
    id: 'r-new',
    market_id: row.market_id,
    item_id: row.item_id,
    price_rm: row.price_rm,
    source_type: row.source_type,
    status: row.status ?? 'live',
    flag_count: 0,
    reported_at: new Date().toISOString(),
  }));
});

describe('POST /api/report', () => {
  it('valid report inserts live and returns cross-market verdict', async () => {
    const res = await POST(req({ market_id: 'p1', item_id: 'i1', price_rm: 9, source_type: 'tap' }));
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.status).toBe('live');
    expect(body.verdict).not.toBeNull();
    expect(body.verdict.cheaper_by_rm).toBeGreaterThan(0);
    expect(vi.mocked(insertPriceReport)).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'live', price_rm: 9 }),
    );
  });

  it('price_rm 0 lands in needs_check', async () => {
    const res = await POST(req({ market_id: 'p1', item_id: 'i1', price_rm: 0, source_type: 'tap' }));
    expect(res.status).toBe(201);
    expect((await res.json()).status).toBe('needs_check');
  });

  it('negative price lands in needs_check', async () => {
    const res = await POST(req({ market_id: 'p1', item_id: 'i1', price_rm: -5, source_type: 'tap' }));
    expect((await res.json()).status).toBe('needs_check');
  });

  it('3.01x median lands in needs_check', async () => {
    const res = await POST(req({ market_id: 'p1', item_id: 'i1', price_rm: 30.1, source_type: 'tap' }));
    expect((await res.json()).status).toBe('needs_check');
  });

  it('exactly 3x median is accepted (boundary)', async () => {
    const res = await POST(req({ market_id: 'p1', item_id: 'i1', price_rm: 30, source_type: 'tap' }));
    expect((await res.json()).status).toBe('live');
  });

  it('string "12.50" is coerced', async () => {
    const res = await POST(req({ market_id: 'p1', item_id: 'i1', price_rm: '12.50', source_type: 'tap' }));
    expect((await res.json()).status).toBe('live');
  });

  it('non-numeric price returns 400', async () => {
    const res = await POST(req({ market_id: 'p1', item_id: 'i1', price_rm: 'abc', source_type: 'tap' }));
    expect(res.status).toBe(400);
  });

  it('missing fields return 400', async () => {
    expect((await POST(req({ market_id: 'p1', item_id: 'i1' }))).status).toBe(400);
    expect((await POST(req({}))).status).toBe(400);
  });

  it('unknown source_type returns 400', async () => {
    const res = await POST(req({ market_id: 'p1', item_id: 'i1', price_rm: 9, source_type: 'telepathy' }));
    expect(res.status).toBe(400);
  });

  it('higher price verdict reports higher_by', async () => {
    const res = await POST(req({ market_id: 'm1', item_id: 'i1', price_rm: 14, source_type: 'tap' }));
    const body = await res.json();
    expect(body.verdict.higher_by_rm).toBeGreaterThan(0);
    expect(body.verdict.vs_market_name).toBeTruthy();
  });

  it('verdict uses the other market\'s live report when one exists', async () => {
    vi.mocked(getLatestLiveReports).mockResolvedValue([
      {
        id: 'r-live', market_id: 'p2', item_id: 'i1', price_rm: 8,
        source_type: 'tap' as const, status: 'live' as const, flag_count: 0,
        reported_at: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
      },
    ]);
    // p2 baseline is 11 but its live price is 8; report 9 at p1.
    const res = await POST(req({ market_id: 'p1', item_id: 'i1', price_rm: 9, source_type: 'tap' }));
    const body = await res.json();
    expect(body.verdict).toEqual({ higher_by_rm: 1, vs_market_name: 'Pasar B' });
  });
});
