import { NextResponse } from 'next/server';
import { getAuthUserFromRequest } from '@/lib/auth-server';
import { getBaselines, getMarkets, getLatestLiveReports, insertPriceReport } from '@/lib/db';
import { guardReport, resolveEffectivePrice } from '@/lib/pricing';

const SOURCE_TYPES = new Set(['still_same', 'tap', 'ai_snap']);

interface ReportBody {
  market_id?: unknown;
  item_id?: unknown;
  price_rm?: unknown;
  source_type?: unknown;
  user_hash?: unknown;
  client_hash?: unknown;
}

export async function POST(request: Request): Promise<NextResponse> {
  let body: ReportBody;
  try {
    body = (await request.json()) as ReportBody;
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 });
  }

  const { market_id, item_id, source_type } = body;
  if (typeof market_id !== 'string' || market_id === '') {
    return NextResponse.json({ error: 'market_id is required' }, { status: 400 });
  }
  if (typeof item_id !== 'string' || item_id === '') {
    return NextResponse.json({ error: 'item_id is required' }, { status: 400 });
  }
  if (typeof source_type !== 'string' || !SOURCE_TYPES.has(source_type)) {
    return NextResponse.json({ error: 'source_type must be still_same, tap, or ai_snap' }, { status: 400 });
  }
  const price_rm = Number(body.price_rm);
  if (!Number.isFinite(price_rm)) {
    return NextResponse.json({ error: 'price_rm must be a number' }, { status: 400 });
  }

  try {
    const markets = await getMarkets();
    const [baselines, liveReports] = await Promise.all([
      getBaselines(markets.map((m) => m.id)),
      getLatestLiveReports(markets.map((m) => m.id)),
    ]);

    const market = markets.find((m) => m.id === market_id);
    if (!market) {
      return NextResponse.json({ error: 'unknown market_id' }, { status: 400 });
    }
    const districtBase = baselines.find((b) => b.item_id === item_id);
    if (!districtBase) {
      return NextResponse.json({ error: 'no baseline data for item' }, { status: 400 });
    }

    const guard = guardReport(price_rm, districtBase.district_median_rm);
    const status = guard === 'accept' ? 'live' : 'needs_check';

    const userHashRaw = typeof body.user_hash === 'string'
      ? body.user_hash.trim()
      : typeof body.client_hash === 'string'
        ? body.client_hash.trim()
        : '';

    const authUser = await getAuthUserFromRequest(request);

    const inserted = await insertPriceReport({
      market_id,
      item_id,
      price_rm: Math.round(price_rm * 100) / 100,
      source_type: source_type as 'still_same' | 'tap' | 'ai_snap',
      status,
      ...(userHashRaw ? { user_hash: userHashRaw } : {}),
      ...(authUser ? { user_id: authUser.id } : {}),
    });

    // Immediate verdict: the reported price vs the other markets' current
    // effective price (live report first, baseline fallback; BP §5).
    let verdict: {
      cheaper_by_rm?: number;
      higher_by_rm?: number;
      vs_market_name: string;
    } | null = null;
    if (status === 'live') {
      const others = markets.filter((m) => m.id !== market_id);
      for (const other of others) {
        const eff = resolveEffectivePrice(other.id, item_id, {
          liveReports,
          baselines,
        });
        if (eff.price_rm == null) continue;
        const delta = Math.round((eff.price_rm - price_rm) * 100) / 100;
        if (delta > 0) {
          verdict = { cheaper_by_rm: delta, vs_market_name: other.name };
          break;
        }
        if (delta < 0) {
          verdict = { higher_by_rm: -delta, vs_market_name: other.name };
          break;
        }
      }
    }

    return NextResponse.json({ status, price_rm: inserted.price_rm, verdict }, { status: 201 });
  } catch (e) {
    console.error('report failed', e);
    return NextResponse.json({ error: 'report_failed' }, { status: 500 });
  }
}
