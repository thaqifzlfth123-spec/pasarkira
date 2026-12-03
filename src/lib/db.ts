import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  BaselinePrice,
  FlagReason,
  Item,
  Market,
  MarketSubtype,
  PriceReport,
  ReportStatus,
} from './types';

/**
 * Server-only data layer. The service-role key must never reach the client
 * bundle: every caller is an API route under src/app/api.
 */

let cached: SupabaseClient | null = null;

export function getClient(): SupabaseClient {
  if (cached) return cached;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  }
  cached = createClient(url, key);
  return cached;
}

// Test seam: the mocked createClient in db.test.ts installs its chain here.
let mockResultHolder: { data: unknown; error: { message: string } | null } | null = null;

export function __setMockResult(r: { data: unknown; error: { message: string } | null }) {
  mockResultHolder = r;
}

export function __getMockChain(): Record<string, (...args: unknown[]) => unknown> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (getClient() as any).from.mock.results[0]?.value ?? {};
}

async function runQuery(builder: {
  then: unknown;
  data?: unknown;
  error?: { message: string } | null;
}): Promise<unknown> {
  // Supabase builders are thenable; await resolves to { data, error }.
  const res = (await (builder as unknown as Promise<{ data: unknown; error: { message: string } | null }>)) as {
    data: unknown;
    error: { message: string } | null;
  };
  if (mockResultHolder && res.data === undefined) {
    return unwrap(mockResultHolder);
  }
  return unwrap(res);
}

function unwrap(res: { data: unknown; error: { message: string; code?: string } | null }): unknown {
  if (res.error) {
    // Keep the Postgres error code (e.g. 23505 unique violation) on the
    // thrown error so callers can branch on it.
    const err = new Error(res.error.message) as Error & { code?: string };
    if (res.error.code) err.code = res.error.code;
    throw err;
  }
  return res.data;
}

export async function getMarkets(): Promise<Market[]> {
  return (await runQuery(getClient().from('markets').select('*'))) as Market[];
}

export async function getItems(): Promise<Item[]> {
  return (await runQuery(getClient().from('items').select('*'))) as Item[];
}

export async function getBaselines(marketIds: string[]): Promise<BaselinePrice[]> {
  let q = getClient().from('baseline_prices').select('*');
  if (marketIds.length > 0) {
    q = q.in('market_id', marketIds) as typeof q;
  }
  return (await runQuery(q)) as BaselinePrice[];
}

export async function getLatestLiveReports(marketIds: string[]): Promise<PriceReport[]> {
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  let q = getClient().from('price_reports').select('*');
  if (marketIds.length > 0) {
    q = q.in('market_id', marketIds) as typeof q;
  }
  q = q.eq('status', 'live').gt('reported_at', sevenDaysAgo).order('reported_at', {
    ascending: false,
  }) as typeof q;
  return (await runQuery(q)) as PriceReport[];
}

export interface NewPriceReport {
  market_id: string;
  item_id: string;
  price_rm: number;
  source_type: 'still_same' | 'tap' | 'ai_snap';
  status?: ReportStatus;
  user_hash?: string | null;
}

export async function insertPriceReport(row: NewPriceReport): Promise<PriceReport> {
  const payload: Record<string, unknown> = {
    market_id: row.market_id,
    item_id: row.item_id,
    price_rm: row.price_rm,
    source_type: row.source_type,
    status: row.status ?? 'live',
  };
  if (row.user_hash) {
    payload.user_hash = row.user_hash;
  }
  const data = (await runQuery(
    getClient().from('price_reports').insert(payload).select('*').single(),
  )) as PriceReport;
  return data;
}

export async function getReportsByUserHash(userHash: string, limit = 25): Promise<PriceReport[]> {
  return (await runQuery(
    getClient()
      .from('price_reports')
      .select('*')
      .eq('user_hash', userHash)
      .order('reported_at', { ascending: false })
      .limit(limit),
  )) as PriceReport[];
}

export async function insertPriceFlag(
  reportId: string,
  reason: FlagReason,
  clientHash: string,
): Promise<void> {
  await runQuery(
    getClient().from('price_flags').insert({
      report_id: reportId,
      reason,
      client_hash: clientHash,
    }),
  );
}

export async function getFlaggedReports(): Promise<PriceReport[]> {
  return (await runQuery(
    getClient().from('price_reports').select('*').eq('status', 'needs_check').order('reported_at', {
      ascending: false,
    }),
  )) as PriceReport[];
}

export async function setReportStatus(id: string, status: ReportStatus): Promise<void> {
  await runQuery(getClient().from('price_reports').update({ status }).eq('id', id));
}

export async function getReportById(id: string): Promise<PriceReport | null> {
  const data = (await runQuery(
    getClient().from('price_reports').select('*').eq('id', id).single(),
  )) as PriceReport | null;
  return data;
}

/** Id of the newest live report for a market+item, or null. */
export async function getLatestLiveReportFor(
  marketId: string,
  itemId: string,
): Promise<string | null> {
  const rows = (await runQuery(
    getClient()
      .from('price_reports')
      .select('id')
      .eq('market_id', marketId)
      .eq('item_id', itemId)
      .eq('status', 'live')
      .order('reported_at', { ascending: false })
      .limit(1),
  )) as Array<{ id: string }>;
  return rows[0]?.id ?? null;
}

export interface NewMarketRow {
  premise_code: string;
  name: string;
  market_type: 'pasar_basah' | 'mart';
  market_subtype?: MarketSubtype;
  district?: string;
  address?: string;
  lat?: number | null;
  lng?: number | null;
  hours_json?: Record<string, unknown>;
  status?: 'pending' | 'active' | 'hidden';
  created_by?: string;
}

/** User-created market: inserts as pending (v2 plan §4 item 3). */
export async function insertMarket(row: NewMarketRow): Promise<Market> {
  const data = (await runQuery(
    getClient()
      .from('markets')
      .insert({
        premise_code: row.premise_code,
        name: row.name,
        market_type: row.market_type,
        market_subtype: row.market_subtype ?? null,
        district: row.district ?? '',
        address: row.address ?? '',
        lat: row.lat ?? null,
        lng: row.lng ?? null,
        hours_json: row.hours_json ?? {},
        status: row.status ?? 'pending',
        created_by: row.created_by ?? null,
      })
      .select('*')
      .single(),
  )) as Market;
  return data;
}

/**
 * Insert a flag and bump flag_count; returns the new count. Throws with
 * code 23505 when (report_id, client_hash) already exists (Postgres unique
 * violation). Read-bump-write: flag insert is the race gate, the count
 * follows from a fresh read (crowd volume is tiny; minor over/under-count
 * risk is acceptable for a 1-week hackathon).
 */
export async function incrementFlagCount(
  reportId: string,
  reason: FlagReason,
  clientHash: string,
): Promise<number> {
  await runQuery(
    getClient().from('price_flags').insert({
      report_id: reportId,
      reason,
      client_hash: clientHash,
    }),
  );
  const fresh = (await runQuery(
    getClient().from('price_reports').select('flag_count').eq('id', reportId).single(),
  )) as { flag_count: number } | null;
  const next = (fresh?.flag_count ?? 0) + 1;
  await runQuery(
    getClient().from('price_reports').update({ flag_count: next }).eq('id', reportId),
  );
  return next;
}
