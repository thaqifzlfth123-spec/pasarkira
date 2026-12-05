import { NextResponse } from 'next/server';
import { getAuthUserFromRequest } from '@/lib/auth-server';
import { getMarkets, insertMarket } from '@/lib/db';
import { isNearDuplicate, haversineKm } from '@/lib/geo';
import { isInServiceArea } from '@/lib/region';
import type { MarketSubtype } from '@/lib/types';

const MARKET_TYPES = new Set(['pasar_basah', 'mart']);
const SUBTYPES = new Set(['hypermarket', 'mini_mart', 'supermarket', null, undefined]);

export async function GET(): Promise<NextResponse> {
  try {
    const markets = await getMarkets();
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
          confirm_count: m.confirm_count,
        })),
    });
  } catch (e) {
    console.error('markets list failed', e);
    return NextResponse.json({ error: 'markets_failed' }, { status: 500 });
  }
}

interface NewMarketBody {
  name?: unknown;
  market_type?: unknown;
  market_subtype?: unknown;
  lat?: unknown;
  lng?: unknown;
  district?: unknown;
  address?: unknown;
  hours_json?: unknown;
  client_hash?: unknown;
}

export async function POST(request: Request): Promise<NextResponse> {
  let body: NewMarketBody;
  try {
    body = (await request.json()) as NewMarketBody;
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 });
  }

  const { name, market_type, market_subtype, lat, lng } = body;
  if (typeof name !== 'string' || name.trim() === '' || name.length > 120) {
    return NextResponse.json({ error: 'name is required (max 120 chars)' }, { status: 400 });
  }
  if (typeof market_type !== 'string' || !MARKET_TYPES.has(market_type)) {
    return NextResponse.json({ error: 'market_type must be pasar_basah or mart' }, { status: 400 });
  }
  if (!SUBTYPES.has(market_subtype as string | null | undefined)) {
    return NextResponse.json({ error: 'invalid market_subtype' }, { status: 400 });
  }
  const latNum = Number(lat);
  const lngNum = Number(lng);
  if (!Number.isFinite(latNum) || !Number.isFinite(lngNum)) {
    return NextResponse.json({ error: 'lat and lng are required' }, { status: 400 });
  }
  // KL & Selangor service-area bounds for the current launch phase.
  if (!isInServiceArea({ lat: latNum, lng: lngNum })) {
    return NextResponse.json(
      { error: 'PasarKira currently covers Kuala Lumpur and Selangor only' },
      { status: 400 },
    );
  }
  if (
    body.hours_json !== undefined &&
    (typeof body.hours_json !== 'object' || body.hours_json === null || Array.isArray(body.hours_json))
  ) {
    return NextResponse.json({ error: 'hours_json must be an object' }, { status: 400 });
  }

  try {
    const existing = (await getMarkets()).filter((m) => m.status !== 'hidden' && m.lat != null && m.lng != null);
    const candidate = { lat: latNum, lng: lngNum };
    const geoExisting = existing.map((m) => ({ lat: m.lat as number, lng: m.lng as number }));
    if (isNearDuplicate(candidate, geoExisting)) {
      const nearest = existing
        .map((m) => ({ m, d: haversineKm(candidate, { lat: m.lat as number, lng: m.lng as number }) }))
        .sort((a, b) => a.d - b.d)[0];
      return NextResponse.json(
        {
          error: `a market already exists within 50 m of this pin ("${nearest.m.name}"). Add a price to it instead, or move your pin.`,
          existing: { id: nearest.m.id, name: nearest.m.name, distance_m: Math.round(nearest.d * 1000) },
        },
        { status: 409 },
      );
    }

    const authUser = await getAuthUserFromRequest(request);

    const market = await insertMarket({
      premise_code: `user-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      name: name.trim(),
      market_type: market_type as 'pasar_basah' | 'mart',
      market_subtype: (market_subtype ?? null) as MarketSubtype,
      district: typeof body.district === 'string' ? body.district.trim() : '',
      address: typeof body.address === 'string' ? body.address.trim() : '',
      lat: latNum,
      lng: lngNum,
      hours_json: (body.hours_json ?? {}) as Record<string, unknown>,
      status: 'pending',
      created_by: typeof body.client_hash === 'string' ? body.client_hash : undefined,
      ...(authUser ? { created_by_user_id: authUser.id } : {}),
    });

    return NextResponse.json(
      { market, duplicate_warning: false },
      { status: 201 },
    );
  } catch (e) {
    console.error('market insert failed', e);
    return NextResponse.json({ error: 'market_insert_failed' }, { status: 500 });
  }
}
