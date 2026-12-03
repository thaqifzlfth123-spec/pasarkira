/** Geolocation helpers for the v2 map (plan §4 items 1, 3, 10). */

export interface GeoPoint {
  lat: number;
  lng: number;
}

/** Great-circle distance in km (Haversine). */
export function haversineKm(a: GeoPoint, b: GeoPoint): number {
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Markets within radiusKm of origin, sorted nearest first, each tagged
 * with its distance.
 */
export function marketsWithin<T extends GeoPoint & { id: string }>(
  markets: T[],
  origin: GeoPoint,
  radiusKm: number,
): Array<T & { distance_km: number }> {
  return markets
    .map((m) => ({ ...m, distance_km: Math.round(haversineKm(origin, m) * 10) / 10 }))
    .filter((m) => m.distance_km <= radiusKm)
    .sort((a, b) => a.distance_km - b.distance_km);
}

/** True when a candidate pin sits within 50m of any existing market. */
export function isNearDuplicate(candidate: GeoPoint, existing: GeoPoint[]): boolean {
  return existing.some((m) => haversineKm(candidate, m) <= 0.05);
}

export interface WazeMarketTarget {
  lat?: number | null;
  lng?: number | null;
  name?: string | null;
  address?: string | null;
  district?: string | null;
}

/**
 * Deep link to navigate to a market in Waze.
 * Uses exact coordinates (`ll=lat,lng`) when finite lat/lng exist,
 * otherwise falls back to a text query from name, address, and district.
 */
export function wazeUrl(market: WazeMarketTarget): string | null {
  if (
    typeof market.lat === 'number' &&
    typeof market.lng === 'number' &&
    Number.isFinite(market.lat) &&
    Number.isFinite(market.lng)
  ) {
    return `https://waze.com/ul?ll=${market.lat},${market.lng}&navigate=yes`;
  }
  const query = [market.name, market.address, market.district]
    .map((s) => s?.trim())
    .filter((s): s is string => Boolean(s))
    .join(', ');
  if (!query) return null;
  return `https://waze.com/ul?q=${encodeURIComponent(query)}&navigate=yes`;
}
