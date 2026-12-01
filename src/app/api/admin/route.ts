import { NextResponse } from 'next/server';
import { getFlaggedReports, setReportStatus, getItems, getMarkets, getBaselines } from '@/lib/db';
import type { PriceReport } from '@/lib/types';

function authorized(request: Request): boolean {
  const pin = request.headers.get('x-admin-pin');
  const expected = process.env.ADMIN_PIN;
  return Boolean(expected) && pin === expected;
}

export interface AdminQueueEntry extends PriceReport {
  item_name: string;
  market_name: string;
  district_median_rm: number;
}

export async function GET(request: Request): Promise<NextResponse> {
  if (!authorized(request)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  try {
    const [reports, items, markets] = await Promise.all([
      getFlaggedReports(),
      getItems(),
      getMarkets(),
    ]);
    const baselines = await getBaselines(markets.map((m) => m.id));
    const itemById = new Map(items.map((i) => [i.id, i]));
    const marketById = new Map(markets.map((m) => [m.id, m]));
    const baselineByItem = new Map(baselines.map((b) => [b.item_id, b]));

    const entries: AdminQueueEntry[] = reports.map((r) => ({
      ...r,
      item_name: itemById.get(r.item_id)?.name_bm ?? r.item_id,
      market_name: marketById.get(r.market_id)?.name ?? r.market_id,
      district_median_rm: baselineByItem.get(r.item_id)?.district_median_rm ?? 0,
    }));
    return NextResponse.json({ reports: entries });
  } catch (e) {
    console.error('admin queue failed', e);
    return NextResponse.json({ error: 'admin_failed' }, { status: 500 });
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  if (!authorized(request)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  let body: { report_id?: unknown; decision?: unknown };
  try {
    body = (await request.json()) as { report_id?: unknown; decision?: unknown };
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 });
  }
  const { report_id, decision } = body;
  if (typeof report_id !== 'string' || report_id === '') {
    return NextResponse.json({ error: 'report_id is required' }, { status: 400 });
  }
  if (decision !== 'approve' && decision !== 'reject') {
    return NextResponse.json({ error: 'decision must be approve or reject' }, { status: 400 });
  }
  try {
    await setReportStatus(report_id, decision === 'approve' ? 'live' : 'reverted');
    return NextResponse.json({ status: decision === 'approve' ? 'live' : 'reverted' });
  } catch (e) {
    console.error('admin decision failed', e);
    return NextResponse.json({ error: 'admin_failed' }, { status: 500 });
  }
}
