import { NextResponse } from 'next/server';
import {
  getReportById,
  incrementFlagCount,
  setReportStatus,
  getLatestLiveReportFor,
} from '@/lib/db';

const REASONS = new Set(['wrong_price', 'wrong_unit']);

interface FlagBody {
  report_id?: unknown;
  reason?: unknown;
  client_hash?: unknown;
}

export async function POST(request: Request): Promise<NextResponse> {
  let body: FlagBody;
  try {
    body = (await request.json()) as FlagBody;
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 });
  }

  const { report_id, reason, client_hash } = body;
  if (typeof report_id !== 'string' || report_id === '') {
    return NextResponse.json({ error: 'report_id is required' }, { status: 400 });
  }
  if (typeof reason !== 'string' || !REASONS.has(reason)) {
    return NextResponse.json({ error: 'reason must be wrong_price or wrong_unit' }, { status: 400 });
  }
  if (typeof client_hash !== 'string' || client_hash === '') {
    return NextResponse.json({ error: 'client_hash is required' }, { status: 400 });
  }

  try {
    let reportId = report_id;
    // The update screen flags "the latest report for this market+item"
    // without knowing its uuid; resolve that server-side.
    if (reportId.startsWith('latest:')) {
      const [, marketId, itemId] = reportId.split(':');
      const latest = await getLatestLiveReportFor(marketId, itemId);
      if (!latest) {
        return NextResponse.json({ error: 'no live report to flag' }, { status: 404 });
      }
      reportId = latest;
    }

    const report = await getReportById(reportId);
    if (!report) {
      return NextResponse.json({ error: 'unknown report_id' }, { status: 404 });
    }

    let count: number;
    try {
      count = await incrementFlagCount(
        reportId,
        reason as 'wrong_price' | 'wrong_unit',
        client_hash,
      );
    } catch (e) {
      const err = e as { code?: string; pgCode?: string };
      if (err.code === '23505' || err.pgCode === '23505') {
        return NextResponse.json({ status: 'duplicate' });
      }
      throw e;
    }

    if (count >= 2) {
      await setReportStatus(reportId, 'reverted');
      return NextResponse.json({ status: 'reverted' });
    }
    return NextResponse.json({ status: 'counted' });
  } catch (e) {
    console.error('flag failed', e);
    return NextResponse.json({ error: 'flag_failed' }, { status: 500 });
  }
}
