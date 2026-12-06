import { NextResponse } from 'next/server';
import { getBaselines, getItems, getLatestLiveReports, getMarkets } from '@/lib/db';
import { resolveEffectivePrice } from '@/lib/pricing';
import { CATALOG_BY_CODE } from '@/lib/catalog';
import type { ItemCategory } from '@/lib/types';

export interface CatalogueItemSummary {
  id: string;
  item_code: string;
  name_bm: string;
  name_en: string;
  category: ItemCategory;
  unit: string;
  min_rm: number | null;
  max_rm: number | null;
  cheapest_market_id: string | null;
  cheapest_market_name: string | null;
  priced_markets: number;
}

export async function GET(): Promise<NextResponse> {
  try {
    const [allMarkets, items] = await Promise.all([getMarkets(), getItems()]);
    const markets = allMarkets.filter(
      (m) => m.status !== 'hidden' && m.market_subtype !== 'pasar_malam',
    );
    const marketIds = markets.map((m) => m.id);
    const [baselines, liveReports] = await Promise.all([
      getBaselines(marketIds),
      getLatestLiveReports(marketIds),
    ]);

    const now = new Date();
    const out: CatalogueItemSummary[] = items.map((item) => {
      const local = CATALOG_BY_CODE[item.item_code];
      let minRm: number | null = null;
      let maxRm: number | null = null;
      let cheapestId: string | null = null;
      let cheapestName: string | null = null;
      let pricedMarkets = 0;

      for (const m of markets) {
        const eff = resolveEffectivePrice(m.id, item.id, { liveReports, baselines, now });
        if (eff.price_rm == null) continue;
        pricedMarkets++;
        if (minRm == null || eff.price_rm < minRm) {
          minRm = eff.price_rm;
          cheapestId = m.id;
          cheapestName = m.name;
        }
        if (maxRm == null || eff.price_rm > maxRm) {
          maxRm = eff.price_rm;
        }
      }

      return {
        id: item.id,
        item_code: item.item_code,
        name_bm: local?.name_bm ?? item.name_bm,
        name_en: local?.name_en ?? item.name_en,
        category: item.category,
        unit: item.unit,
        min_rm: minRm,
        max_rm: maxRm,
        cheapest_market_id: cheapestId,
        cheapest_market_name: cheapestName,
        priced_markets: pricedMarkets,
      };
    });

    return NextResponse.json({ items: out });
  } catch (err) {
    console.error('catalogue failed', err);
    return NextResponse.json({ error: 'catalogue_failed' }, { status: 500 });
  }
}
