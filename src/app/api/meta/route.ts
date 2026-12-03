import { NextResponse } from 'next/server';
import { getItems, getMarkets } from '@/lib/db';

/**
 * Bootstrap endpoint for the client: the DB owns uuid ids, the catalog owns
 * stable item_codes. The client maps its catalog codes to DB ids through
 * this response, and gets the real market list with geo fields (v2 plan §3).
 */
export async function GET(): Promise<NextResponse> {
  try {
    const [markets, items] = await Promise.all([getMarkets(), getItems()]);
    return NextResponse.json({
      markets: markets.map((m) => ({
        id: m.id,
        premise_code: m.premise_code,
        name: m.name,
        market_type: m.market_type,
        market_subtype: m.market_subtype ?? null,
        status: m.status,
        lat: m.lat ?? null,
        lng: m.lng ?? null,
        address: m.address,
        district: m.district,
      })),
      items: items.map(({ id, item_code, name_bm, name_en, category, unit }) => ({
        id,
        item_code,
        name_bm,
        name_en,
        category,
        unit,
      })),
    });
  } catch (e) {
    console.error('meta failed', e);
    return NextResponse.json({ error: 'meta_failed' }, { status: 500 });
  }
}
