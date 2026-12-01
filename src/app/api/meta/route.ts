import { NextResponse } from 'next/server';
import { getItems, getMarkets } from '@/lib/db';

/**
 * Bootstrap endpoint for the client: the DB owns uuid ids, the catalog owns
 * stable item_codes. The client maps its catalog codes to DB ids through
 * this response, and gets the real market list (3 markets, BP §1).
 */
export async function GET(): Promise<NextResponse> {
  try {
    const [markets, items] = await Promise.all([getMarkets(), getItems()]);
    return NextResponse.json({
      markets: markets.map(({ id, name, market_type }) => ({ id, name, market_type })),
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
