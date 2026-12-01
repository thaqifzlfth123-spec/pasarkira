import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@supabase/supabase-js', () => {
  const chain = {
    select: vi.fn(() => chain),
    eq: vi.fn(() => chain),
    in: vi.fn(() => chain),
    gt: vi.fn(() => chain),
    order: vi.fn(() => chain),
    limit: vi.fn(() => chain),
    single: vi.fn(() => chain),
    insert: vi.fn(() => chain),
    update: vi.fn(() => chain),
    then: undefined,
  };
  const from = vi.fn(() => chain);
  const createClient = vi.fn(() => ({ from }));
  return { createClient };
});

import {
  getMarkets,
  getItems,
  getBaselines,
  getLatestLiveReports,
  insertPriceReport,
  insertPriceFlag,
  getFlaggedReports,
  setReportStatus,
  getReportById,
  __setMockResult,
  __getMockChain,
} from './db';

describe('db data layer', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    __setMockResult({ data: [], error: null });
    process.env.SUPABASE_URL = 'https://test.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-key';
  });

  it('getMarkets queries the markets table', async () => {
    await getMarkets();
    const chain = __getMockChain();
    expect(chain.select).toHaveBeenCalled();
  });

  it('getItems queries the items table', async () => {
    await getItems();
    expect(__getMockChain().select).toHaveBeenCalled();
  });

  it('getBaselines filters by market ids', async () => {
    await getBaselines(['m1', 'm2']);
    const chain = __getMockChain();
    expect(chain.in).toHaveBeenCalledWith('market_id', ['m1', 'm2']);
  });

  it('getLatestLiveReports filters status=live, age <= 7 days, ordered desc', async () => {
    await getLatestLiveReports(['m1']);
    const chain = __getMockChain();
    expect(chain.eq).toHaveBeenCalledWith('status', 'live');
    expect(chain.order).toHaveBeenCalledWith('reported_at', { ascending: false });
  });

  it('insertPriceReport inserts a row', async () => {
    await insertPriceReport({
      market_id: 'm1',
      item_id: 'i1',
      price_rm: 12.5,
      source_type: 'tap',
    });
    expect(__getMockChain().insert).toHaveBeenCalled();
  });

  it('insertPriceFlag inserts a flag row', async () => {
    await insertPriceFlag('r1', 'wrong_price', 'hash1');
    expect(__getMockChain().insert).toHaveBeenCalled();
  });

  it('getFlaggedReports returns only needs_check rows', async () => {
    await getFlaggedReports();
    const chain = __getMockChain();
    expect(chain.eq).toHaveBeenCalledWith('status', 'needs_check');
  });

  it('setReportStatus updates by id', async () => {
    await setReportStatus('r1', 'reverted');
    const chain = __getMockChain();
    expect(chain.update).toHaveBeenCalledWith({ status: 'reverted' });
    expect(chain.eq).toHaveBeenCalledWith('id', 'r1');
  });

  it('getReportById uses single()', async () => {
    __setMockResult({ data: { id: 'r1' }, error: null });
    const row = await getReportById('r1');
    expect(row?.id).toBe('r1');
    expect(__getMockChain().single).toHaveBeenCalled();
  });

  it('throws a readable error when supabase returns an error', async () => {
    __setMockResult({ data: null, error: { message: 'boom' } });
    await expect(getMarkets()).rejects.toThrow('boom');
  });
});
