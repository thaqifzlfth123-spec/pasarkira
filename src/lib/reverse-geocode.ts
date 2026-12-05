interface NominatimAddress {
  city?: string;
  town?: string;
  municipality?: string;
  suburb?: string;
  county?: string;
  state?: string;
}

const CACHE_KEY = 'pasarkira.placeNames';

function cacheKey(lat: number, lng: number): string {
  // ~1 km precision: nearby positions share one lookup.
  return `${lat.toFixed(2)},${lng.toFixed(2)}`;
}

function readCache(): Record<string, string> {
  try {
    return JSON.parse(window.localStorage.getItem(CACHE_KEY) ?? '{}');
  } catch {
    return {};
  }
}

/** Turns coordinates into a short place name, e.g. "Kuala Lumpur" or "Shah Alam". */
export async function reverseGeocode(pos: { lat: number; lng: number }): Promise<string | null> {
  const key = cacheKey(pos.lat, pos.lng);
  const cache = readCache();
  if (cache[key]) return cache[key];

  const url = new URL('https://nominatim.openstreetmap.org/reverse');
  url.searchParams.set('lat', String(pos.lat));
  url.searchParams.set('lon', String(pos.lng));
  url.searchParams.set('format', 'json');
  url.searchParams.set('zoom', '10'); // city level

  try {
    const res = await fetch(url.toString(), { headers: { 'Accept-Language': 'ms,en' } });
    if (!res.ok) return null;
    const data = (await res.json()) as { address?: NominatimAddress };
    const a = data.address ?? {};
    const name = a.city ?? a.town ?? a.municipality ?? a.county ?? a.suburb ?? a.state ?? null;
    if (name) {
      cache[key] = name;
      window.localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
    }
    return name;
  } catch {
    return null;
  }
}