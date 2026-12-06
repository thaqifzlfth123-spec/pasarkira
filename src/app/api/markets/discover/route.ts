import { NextResponse } from 'next/server';
import { getMarkets } from '@/lib/db';
import { discoverNearbyOsmMarkets } from '@/lib/osm-discover';
import { isInServiceArea, KL_CENTRE } from '@/lib/region';

export async function GET(request: Request): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);
  const latRaw = searchParams.get('lat');
  const lngRaw = searchParams.get('lng');
  const radiusRaw = searchParams.get('radius');

  const lat = latRaw != null ? Number(latRaw) : KL_CENTRE.lat;
  const lng = lngRaw != null ? Number(lngRaw) : KL_CENTRE.lng;
  const radius = radiusRaw != null ? Number(radiusRaw) : 5000;

  if (!Number.isFinite(lat) || !Number.isFinite(lng) || !isInServiceArea({ lat, lng })) {
    return NextResponse.json(
      { error: 'Coordinates must be inside Kuala Lumpur or Selangor' },
      { status: 400 },
    );
  }

  try {
    const existing = (await getMarkets())
      .filter((m) => m.status !== 'hidden')
      .map((m) => ({ name: m.name, lat: m.lat, lng: m.lng }));

    const markets = await discoverNearbyOsmMarkets(
      { lat, lng },
      Number.isFinite(radius) ? radius : 5000,
      existing,
    );

    return NextResponse.json({ markets });
  } catch (err) {
    console.error('market auto-discover failed', err);
    return NextResponse.json({ error: 'discover_failed' }, { status: 502 });
  }
}
