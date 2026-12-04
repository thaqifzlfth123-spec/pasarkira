import { NextResponse } from 'next/server';
import { getAuthUserFromRequest } from '@/lib/auth-server';
import {
  getItems,
  getMarkets,
  getReportsByUserAccount,
  getReportsByUserHash,
  getUserProfile,
} from '@/lib/db';

export async function GET(request: Request): Promise<NextResponse> {
  const url = new URL(request.url);
  const userHash = url.searchParams.get('user_hash')?.trim() ?? '';
  const authUser = await getAuthUserFromRequest(request);

  if (!authUser && !userHash) {
    return NextResponse.json({ contributions: [] });
  }
  try {
    let reportsPromise;
    if (authUser) {
      let linkedHashes: string[] = userHash ? [userHash] : [];
      try {
        const profile = await getUserProfile(authUser.id);
        if (profile?.linked_client_hashes?.length) {
          linkedHashes = Array.from(new Set([...linkedHashes, ...profile.linked_client_hashes]));
        }
      } catch {
        // Ignore if user_profiles table is not migrated yet.
      }
      reportsPromise = getReportsByUserAccount(authUser.id, linkedHashes, 30);
    } else {
      reportsPromise = getReportsByUserHash(userHash, 30);
    }

    const [reports, markets, items] = await Promise.all([
      reportsPromise,
      getMarkets(),
      getItems(),
    ]);
    const marketById = Object.fromEntries(markets.map((m) => [m.id, m]));
    const itemById = Object.fromEntries(items.map((i) => [i.id, i]));

    const contributions = reports.map((r) => {
      const m = marketById[r.market_id];
      const it = itemById[r.item_id];
      return {
        id: r.id,
        kind: 'price' as const,
        marketId: r.market_id,
        marketName: m?.name ?? 'Pasar',
        itemId: r.item_id,
        itemNameBm: it?.name_bm ?? '',
        itemNameEn: it?.name_en ?? '',
        unit: it?.unit ?? '',
        priceRm: r.price_rm,
        status: r.status,
        createdAt: r.reported_at,
      };
    });

    return NextResponse.json({ contributions });
  } catch (e) {
    console.error('contributions fetch failed', e);
    return NextResponse.json({ contributions: [] });
  }
}
