import { NextResponse } from 'next/server';
import { getItems, getMarkets } from '@/lib/db';

/**
 * Bootstrap endpoint for the client: the DB owns uuid ids, the catalog owns
 * stable item_codes. Returns non-hidden markets with geo/hours fields and all items.
 */
export async function GET(): Promise<NextResponse> {
  try {
    const [markets, items] = await Promise.all([getMarkets(), getItems()]);
    return NextResponse.json({
      markets: markets
        .filter((m) => m.status !== 'hidden' && m.market_subtype !== 'pasar_malam')
        .map((m) => ({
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
          hours_json: m.hours_json ?? {},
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
