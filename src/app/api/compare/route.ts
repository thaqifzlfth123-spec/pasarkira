import { NextResponse } from 'next/server';
import { getMarkets, getItems, getBaselines, getLatestLiveReports } from '@/lib/db';
import { resolveEffectivePrice, spikeShield, basketTotal, spotlightDelta } from '@/lib/pricing';
import type { MarketStatus, MarketSubtype } from '@/lib/types';

export interface CompareItem {
  item_id: string;
  qty: number;
  price_rm: number | null;
  badge: 'live' | 'baseline' | 'estimated' | 'none';
  reported_at?: string;
  source_month?: string;
  tier: 'fair' | 'high' | 'spike' | null;
  pct: number | null;
}

export interface CompareMarket {
  id: string;
  premise_code: string;
  name: string;
  market_type: 'pasar_basah' | 'mart';
  market_subtype: MarketSubtype;
  status?: MarketStatus;
  lat: number | null;
  lng: number | null;
  address: string;
  district: string;
  hours_json?: Record<string, unknown>;
  basket_total_rm: number;
  estimated_count: number;
  items: CompareItem[];
}

export interface CompareResponse {
  markets: CompareMarket[];
  spotlight: { winnerMarketId: string; savingsRm: number } | null;
  items_meta: Array<{
    id: string;
    item_code?: string;
    name_bm: string;
    name_en: string;
    unit: string;
    category: string;
  }>;
}

function parseItemsParam(raw: string | null): { item_id: string; qty: number }[] {
  if (!raw || raw.trim() === '') {
    throw new Error('items parameter is empty');
  }
  const out: { item_id: string; qty: number }[] = [];
  for (const pair of raw.split(',')) {
    const m = pair.trim().match(/^([^:]+):(\d+)$/);
    if (!m) {
      throw new Error(`malformed items entry: "${pair}" (expected item_id:qty)`);
    }
    const qty = Number(m[2]);
    if (!Number.isInteger(qty) || qty <= 0 || qty > 99) {
      throw new Error(`qty must be a positive integer, got: ${pair}`);
    }
    out.push({ item_id: m[1].trim(), qty });
  }
  return out;
}

export async function GET(request: Request): Promise<NextResponse> {
  try {
    const url = new URL(request.url);
    let basket;
    try {
      basket = parseItemsParam(url.searchParams.get('items'));
    } catch (e) {
      return NextResponse.json({ error: (e as Error).message }, { status: 400 });
    }

    const markets = (await getMarkets()).filter(
      (m) => m.status !== 'hidden' && m.market_subtype !== 'pasar_malam',
    );
    const [allItems, baselines, liveReports] = await Promise.all([
      getItems(),
      getBaselines(markets.map((m) => m.id)),
      getLatestLiveReports(markets.map((m) => m.id)),
    ]);

    const knownIds = new Set(allItems.map((i) => i.id));
    const unknown = basket.filter((b) => !knownIds.has(b.item_id));
    if (unknown.length > 0) {
      return NextResponse.json(
        { error: `unknown item id(s): ${unknown.map((u) => u.item_id).join(', ')}` },
        { status: 400 },
      );
    }

    const marketTotals = markets.map((market) => {
      const items: CompareItem[] = basket.map((b) => {
        const eff = resolveEffectivePrice(market.id, b.item_id, { liveReports, baselines });
        const districtBase = baselines.find((x) => x.item_id === b.item_id);
        if (eff.price_rm == null || !districtBase) {
          return { ...b, ...eff, tier: null, pct: null };
        }
        const shield = spikeShield(eff.price_rm, districtBase.district_median_rm);
        return { ...b, ...eff, tier: shield.tier, pct: shield.pct };
      });
      const priced = items.filter((i) => i.price_rm != null) as Array<{
        price_rm: number;
        qty: number;
      }>;
      return {
        id: market.id,
        premise_code: market.premise_code,
        name: market.name,
        market_type: market.market_type,
        market_subtype: market.market_subtype ?? null,
        status: market.status,
        lat: market.lat ?? null,
        lng: market.lng ?? null,
        address: market.address ?? '',
        district: market.district ?? '',
        hours_json: market.hours_json ?? {},
        basket_total_rm: basketTotal(priced),
        estimated_count: items.filter((i) => i.badge === 'estimated').length,
        items,
      };
    });

    marketTotals.sort((a, b) => {
      const aPriced = a.items.some((i) => i.price_rm != null);
      const bPriced = b.items.some((i) => i.price_rm != null);
      if (aPriced !== bPriced) return aPriced ? -1 : 1;
      return a.basket_total_rm - b.basket_total_rm;
    });

    const spotlight = spotlightDelta(
      marketTotals
        .filter((m) => m.market_type === 'pasar_basah' && m.items.some((i) => i.price_rm != null))
        .map((m) => ({ marketId: m.id, total: m.basket_total_rm })),
      marketTotals
        .filter((m) => m.market_type === 'mart' && m.items.some((i) => i.price_rm != null))
        .map((m) => ({ marketId: m.id, total: m.basket_total_rm })),
    );

    const itemsMeta = allItems
      .filter((i) => basket.some((b) => b.item_id === i.id))
      .map(({ id, item_code, name_bm, name_en, unit, category }) => ({
        id,
        item_code,
        name_bm,
        name_en,
        unit,
        category,
      }));

    return NextResponse.json({
      markets: marketTotals,
      spotlight,
      items_meta: itemsMeta,
    } satisfies CompareResponse);
  } catch (e) {
    console.error('compare failed', e);
    return NextResponse.json({ error: 'compare_failed' }, { status: 500 });
  }
}
