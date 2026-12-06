import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/db', () => ({
  getFlaggedReports: vi.fn(),
  setReportStatus: vi.fn(),
  getItems: vi.fn(),
  getMarkets: vi.fn(),
  getBaselines: vi.fn(),
}));

import { GET, POST } from './route';
import { getFlaggedReports, setReportStatus, getItems, getMarkets, getBaselines } from '@/lib/db';
import type { BaselinePrice, Item, Market, PriceReport } from '@/lib/types';

function report(over: Partial<PriceReport>): PriceReport {
  return {
    id: 'r1',
    market_id: 'm1',
    item_id: 'i1',
    price_rm: 45,
    source_type: 'tap',
    status: 'needs_check',
    flag_count: 0,
    reported_at: new Date().toISOString(),
    ...over,
  };
}

const markets: Market[] = [
  {
    id: 'm1',
    premise_code: 'PB01',
    name: 'Pasar A',
    market_type: 'pasar_basah',
    market_subtype: null,
    district: 'KL',
    address: '',
    lat: 3.15,
    lng: 101.69,
    hours_json: {},
    status: 'active',
    confirm_count: 0,
  },
];
const items: Item[] = [
  { id: 'i1', item_code: 'od-ayamstandard', name_bm: 'Ayam Standard', name_en: 'Ayam Standard', category: 'ayam', unit: '1kg' },
];
const baselines: BaselinePrice[] = [
  { id: 'b1', market_id: 'm1', item_id: 'i1', market_baseline_rm: 10, district_median_rm: 10, source_month: '2026-11' },
];

function req(method: 'GET' | 'POST', pin: string | null, body?: unknown) {
  return new Request('http://localhost/api/admin', {
    method,
    headers: {
      ...(pin ? { 'x-admin-pin': pin } : {}),
      ...(body ? { 'content-type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
}

beforeEach(() => {
  process.env.ADMIN_PIN = '1234';
  vi.clearAllMocks();
  vi.mocked(getFlaggedReports).mockResolvedValue([
    report({ price_rm: 45 }),
    report({ id: 'r2', price_rm: 45, status: 'needs_check' }),
  ]);
  vi.mocked(getItems).mockResolvedValue(items);
  vi.mocked(getMarkets).mockResolvedValue(markets);
  vi.mocked(getBaselines).mockResolvedValue(baselines);
});

describe('GET /api/admin', () => {
  it('no PIN returns 401', async () => {
    const res = await GET(req('GET', null));
    expect(res.status).toBe(401);
  });

  it('wrong PIN returns 401', async () => {
    const res = await GET(req('GET', '9999'));
    expect(res.status).toBe(401);
  });

  it('correct PIN returns the needs_check queue with names and median', async () => {
    const res = await GET(req('GET', '1234'));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.reports).toHaveLength(2);
    expect(body.reports[0].item_name).toBe('Ayam Standard');
    expect(body.reports[0].market_name).toBe('Pasar A');
    expect(body.reports[0].district_median_rm).toBe(10);
  });
});

describe('POST /api/admin', () => {
  it('approve flips status to live', async () => {
    const res = await POST(req('POST', '1234', { report_id: 'r1', decision: 'approve' }));
    expect(res.status).toBe(200);
    expect(setReportStatus).toHaveBeenCalledWith('r1', 'live');
  });

  it('reject flips status to reverted', async () => {
    const res = await POST(req('POST', '1234', { report_id: 'r1', decision: 'reject' }));
    expect(res.status).toBe(200);
    expect(setReportStatus).toHaveBeenCalledWith('r1', 'reverted');
  });

  it('wrong PIN on POST returns 401', async () => {
    const res = await POST(req('POST', '0000', { report_id: 'r1', decision: 'approve' }));
    expect(res.status).toBe(401);
    expect(setReportStatus).not.toHaveBeenCalled();
  });

  it('bad decision value returns 400', async () => {
    const res = await POST(req('POST', '1234', { report_id: 'r1', decision: 'maybe' }));
    expect(res.status).toBe(400);
  });

  it('missing fields return 400', async () => {
    expect((await POST(req('POST', '1234', {}))).status).toBe(400);
  });
});
