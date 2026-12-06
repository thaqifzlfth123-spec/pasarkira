import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  BaselinePrice,
  FlagReason,
  Item,
  Market,
  MarketSubtype,
  PriceReport,
  ReportStatus,
  UserProfileRow,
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

const POSTGREST_PAGE_SIZE = 1000;

export async function getBaselines(marketIds: string[]): Promise<BaselinePrice[]> {
  const all: BaselinePrice[] = [];
  for (let from = 0; ; from += POSTGREST_PAGE_SIZE) {
    let q = getClient().from('baseline_prices').select('*');
    if (marketIds.length > 0) {
      q = q.in('market_id', marketIds) as typeof q;
    }
    const queryObj = q as typeof q & {
      order?: (col: string, opts: { ascending: boolean }) => typeof q;
      range?: (start: number, end: number) => typeof q;
    };
    const canPaginate = typeof queryObj.range === 'function';
    if (canPaginate) {
      if (typeof queryObj.order === 'function') {
        q = queryObj.order('id', { ascending: true });
      }
      q = (q as typeof queryObj).range!(from, from + POSTGREST_PAGE_SIZE - 1);
    }
    const page = (await runQuery(q)) as BaselinePrice[];
    all.push(...page);
    if (!canPaginate || page.length < POSTGREST_PAGE_SIZE) break;
  }
  return all;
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
  user_id?: string | null;
}

function isMissingColumnError(err: unknown): boolean {
  const e = err as { code?: string; message?: string } | null;
  if (!e) return false;
  return (
    e.code === '42703' ||
    e.code === 'PGRST204' ||
    (typeof e.message === 'string' && /column .* does not exist|Could not find the '.*' column/i.test(e.message))
  );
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
  if (row.user_id) {
    payload.user_id = row.user_id;
  }
  try {
    const data = (await runQuery(
      getClient().from('price_reports').insert(payload).select('*').single(),
    )) as PriceReport;
    return data;
  } catch (err) {
    if (payload.user_id && isMissingColumnError(err)) {
      delete payload.user_id;
      const data = (await runQuery(
        getClient().from('price_reports').insert(payload).select('*').single(),
      )) as PriceReport;
      return data;
    }
    throw err;
  }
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

export async function getReportsByUserAccount(
  userId: string,
  clientHashes: string[] = [],
  limit = 30,
): Promise<PriceReport[]> {
  const byId = new Map<string, PriceReport>();

  try {
    const userRows = (await runQuery(
      getClient()
        .from('price_reports')
        .select('*')
        .eq('user_id', userId)
        .order('reported_at', { ascending: false })
        .limit(limit),
    )) as PriceReport[];
    for (const r of userRows) byId.set(r.id, r);
  } catch (err) {
    if (!isMissingColumnError(err)) throw err;
  }

  const hashes = Array.from(new Set(clientHashes.filter((h) => h.trim() !== '')));
  if (hashes.length > 0) {
    const hashRows = (await runQuery(
      getClient()
        .from('price_reports')
        .select('*')
        .in('user_hash', hashes)
        .order('reported_at', { ascending: false })
        .limit(limit),
    )) as PriceReport[];
    for (const r of hashRows) {
      if (!byId.has(r.id)) byId.set(r.id, r);
    }
  }

  return Array.from(byId.values())
    .sort((a, b) => new Date(b.reported_at).getTime() - new Date(a.reported_at).getTime())
    .slice(0, limit);
}

export async function backfillReportsForUser(userId: string, clientHash: string): Promise<void> {
  if (!userId || !clientHash) return;
  try {
    await runQuery(
      getClient()
        .from('price_reports')
        .update({ user_id: userId })
        .eq('user_hash', clientHash)
        .is('user_id', null),
    );
  } catch {
    // Best-effort backfill; ignore if migration-v4 is not yet applied.
  }
}

export async function getUserProfile(userId: string): Promise<UserProfileRow | null> {
  const res = await getClient()
    .from('user_profiles')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();
  if (res.error) {
    const err = new Error(res.error.message) as Error & { code?: string };
    if (res.error.code) err.code = res.error.code;
    throw err;
  }
  return (res.data as UserProfileRow | null) ?? null;
}

export async function upsertUserProfile(
  profile: Omit<UserProfileRow, 'updated_at'> & { updated_at?: string },
): Promise<UserProfileRow> {
  const payload: Record<string, unknown> = {
    ...profile,
    updated_at: profile.updated_at ?? new Date().toISOString(),
  };
  try {
    const data = (await runQuery(
      getClient()
        .from('user_profiles')
        .upsert(payload, { onConflict: 'user_id' })
        .select('*')
        .single(),
    )) as UserProfileRow;
    return data;
  } catch (err) {
    if ('basket_history' in payload && isMissingColumnError(err)) {
      delete payload.basket_history;
      const data = (await runQuery(
        getClient()
          .from('user_profiles')
          .upsert(payload, { onConflict: 'user_id' })
          .select('*')
          .single(),
      )) as UserProfileRow;
      return data;
    }
    throw err;
  }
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
  created_by_user_id?: string | null;
}

/** User-created market: inserts as pending (v2 plan §4 item 3). */
export async function insertMarket(row: NewMarketRow): Promise<Market> {
  const payload: Record<string, unknown> = {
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
  };
  if (row.created_by_user_id) {
    payload.created_by_user_id = row.created_by_user_id;
  }
  try {
    const data = (await runQuery(
      getClient().from('markets').insert(payload).select('*').single(),
    )) as Market;
    return data;
  } catch (err) {
    if (payload.created_by_user_id && isMissingColumnError(err)) {
      delete payload.created_by_user_id;
      const data = (await runQuery(
        getClient().from('markets').insert(payload).select('*').single(),
      )) as Market;
      return data;
    }
    throw err;
  }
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
