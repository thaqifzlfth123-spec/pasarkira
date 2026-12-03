import { NextResponse } from 'next/server';
import { getBaselines, getItems, getLatestLiveReports, getMarkets } from '@/lib/db';
import { resolveEffectivePrice, spikeShield } from '@/lib/pricing';
import type { EffectiveBadge, ItemCategory, MarketStatus, MarketSubtype, SpikeTier } from '@/lib/types';

export interface MarketBoardItem {
  id: string;
  item_code: string;
  name_bm: string;
  name_en: string;
  category: ItemCategory;
  unit: string;
  price_rm: number | null;
  badge: EffectiveBadge;
  reported_at?: string;
  source_month?: string;
  tier: SpikeTier | null;
  pct: number | null;
}

export interface MarketDetailResponse {
  market: {
    id: string;
    premise_code: string;
    name: string;
    market_type: 'pasar_basah' | 'mart';
    market_subtype: MarketSubtype;
    status: MarketStatus;
    address: string;
    district: string;
    lat: number | null;
    lng: number | null;
    hours_json: Record<string, unknown>;
  };
  items: MarketBoardItem[];
}

/**
 * Full price board for a single market (active or pending): returns market metadata
 * plus effective prices, freshness dates, and Spike Shield tiers for every item.
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  try {
    const { id } = await context.params;
    const markets = await getMarkets();
    const market = markets.find(
      (m) => m.id === id && m.status !== 'hidden' && m.market_subtype !== 'pasar_malam',
    );
    if (!market) {
      return NextResponse.json({ error: 'market_not_found' }, { status: 404 });
    }

    const marketIds = markets.filter((m) => m.status !== 'hidden').map((m) => m.id);
    const [allItems, baselines, liveReports] = await Promise.all([
      getItems(),
      getBaselines(marketIds),
      getLatestLiveReports([market.id]),
    ]);

    const items: MarketBoardItem[] = allItems.map((item) => {
      const eff = resolveEffectivePrice(market.id, item.id, { liveReports, baselines });
      const districtBase = baselines.find((b) => b.item_id === item.id);
      if (eff.price_rm == null || !districtBase) {
        return {
          id: item.id,
          item_code: item.item_code,
          name_bm: item.name_bm,
          name_en: item.name_en,
          category: item.category,
          unit: item.unit,
          ...eff,
          tier: null,
          pct: null,
        };
      }
      const shield = spikeShield(eff.price_rm, districtBase.district_median_rm);
      return {
        id: item.id,
        item_code: item.item_code,
        name_bm: item.name_bm,
        name_en: item.name_en,
        category: item.category,
        unit: item.unit,
        ...eff,
        tier: shield.tier,
        pct: shield.pct,
      };
    });

    return NextResponse.json({
      market: {
        id: market.id,
        premise_code: market.premise_code,
        name: market.name,
        market_type: market.market_type,
        market_subtype: market.market_subtype ?? null,
        status: market.status,
        address: market.address ?? '',
        district: market.district ?? '',
        lat: market.lat ?? null,
        lng: market.lng ?? null,
        hours_json: market.hours_json ?? {},
      },
      items,
    } satisfies MarketDetailResponse);
  } catch (e) {
    console.error('market detail failed', e);
    return NextResponse.json({ error: 'market_detail_failed' }, { status: 500 });
  }
}
