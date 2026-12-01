import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/db', () => ({
  getReportById: vi.fn(),
  insertPriceFlag: vi.fn(),
  setReportStatus: vi.fn(),
  incrementFlagCount: vi.fn(),
  getLatestLiveReportFor: vi.fn(),
}));

import { POST } from './route';
import { getReportById, setReportStatus, incrementFlagCount, getLatestLiveReportFor } from '@/lib/db';
import type { PriceReport } from '@/lib/types';

function report(over: Partial<PriceReport>): PriceReport {
  return {
    id: 'r1',
    market_id: 'p1',
    item_id: 'i1',
    price_rm: 12,
    source_type: 'tap',
    status: 'live',
    flag_count: 0,
    reported_at: new Date().toISOString(),
    ...over,
  };
}

function req(body: unknown) {
  return new Request('http://localhost/api/flag', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('POST /api/flag', () => {
  it('first flag returns counted and increments to 1', async () => {
    vi.mocked(getReportById).mockResolvedValue(report({ flag_count: 0 }));
    vi.mocked(incrementFlagCount).mockResolvedValue(1);
    const res = await POST(req({ report_id: 'r1', reason: 'wrong_price', client_hash: 'h1' }));
    expect(res.status).toBe(200);
    expect((await res.json()).status).toBe('counted');
    expect(setReportStatus).not.toHaveBeenCalled();
  });

  it('second distinct hash tips to reverted, flagging the resolved id', async () => {
    vi.mocked(getReportById).mockResolvedValue(report({ flag_count: 1 }));
    vi.mocked(incrementFlagCount).mockResolvedValue(2);
    const res = await POST(req({ report_id: 'r1', reason: 'wrong_price', client_hash: 'h2' }));
    expect((await res.json()).status).toBe('reverted');
    expect(setReportStatus).toHaveBeenCalledWith('r1', 'reverted');
  });

  it('duplicate hash via supabase-style error object returns duplicate', async () => {
    vi.mocked(getReportById).mockResolvedValue(report({ flag_count: 0 }));
    // Real path: db layer wraps the Postgres error but must keep its code.
    const dup = new Error('duplicate key value violates unique constraint');
    Object.assign(dup, { code: '23505' });
    vi.mocked(incrementFlagCount).mockRejectedValue(dup);
    const res = await POST(req({ report_id: 'r1', reason: 'wrong_price', client_hash: 'h1' }));
    expect((await res.json()).status).toBe('duplicate');
    expect(setReportStatus).not.toHaveBeenCalled();
  });

  it('db error carrying pgCode 23505 (production unwrap shape) returns duplicate', async () => {
    vi.mocked(getReportById).mockResolvedValue(report({ flag_count: 0 }));
    const dup = new Error('duplicate key value violates unique constraint');
    Object.assign(dup, { pgCode: '23505' });
    vi.mocked(incrementFlagCount).mockRejectedValue(dup);
    const res = await POST(req({ report_id: 'r1', reason: 'wrong_price', client_hash: 'h1' }));
    expect((await res.json()).status).toBe('duplicate');
  });

  it('unknown report_id returns 404', async () => {
    vi.mocked(getReportById).mockResolvedValue(null);
    const res = await POST(req({ report_id: 'zz', reason: 'wrong_price', client_hash: 'h1' }));
    expect(res.status).toBe(404);
  });

  it('bad reason returns 400', async () => {
    const res = await POST(req({ report_id: 'r1', reason: 'vibes', client_hash: 'h1' }));
    expect(res.status).toBe(400);
  });

  it('missing fields return 400', async () => {
    expect((await POST(req({ report_id: 'r1' }))).status).toBe(400);
    expect((await POST(req({}))).status).toBe(400);
  });

  it('latest: pseudo-id resolves and the resolved id is what gets flagged', async () => {
    vi.mocked(getLatestLiveReportFor).mockResolvedValue('r-real');
    vi.mocked(getReportById).mockResolvedValue(report({ id: 'r-real', flag_count: 0 }));
    vi.mocked(incrementFlagCount).mockResolvedValue(1);
    const res = await POST(
      req({ report_id: 'latest:p1:i1', reason: 'wrong_price', client_hash: 'h1' }),
    );
    expect((await res.json()).status).toBe('counted');
    expect(getReportById).toHaveBeenCalledWith('r-real');
    expect(incrementFlagCount).toHaveBeenCalledWith('r-real', 'wrong_price', 'h1');
  });

  it('latest: pseudo-id with no live report returns 404', async () => {
    vi.mocked(getLatestLiveReportFor).mockResolvedValue(null);
    const res = await POST(
      req({ report_id: 'latest:p1:i1', reason: 'wrong_price', client_hash: 'h1' }),
    );
    expect(res.status).toBe(404);
  });
});
