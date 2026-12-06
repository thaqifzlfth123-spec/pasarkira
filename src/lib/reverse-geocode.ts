interface NominatimAddress {
  city?: string;
  town?: string;
  municipality?: string;
  suburb?: string;
  city_district?: string;
  county?: string;
  state_district?: string;
  state?: string;
}

const CACHE_KEY = 'pasarkira.placeNames.v2';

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

function normalizeState(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/kuala lumpur/i.test(trimmed)) return 'Kuala Lumpur';
  if (/putrajaya/i.test(trimmed)) return 'Putrajaya';
  return trimmed;
}

/** Format Nominatim address into "Daerah, Negeri" (e.g. "Petaling Jaya, Selangor"). */
export function formatPlaceLabel(a: NominatimAddress | undefined): string | null {
  if (!a) return null;
  const state = normalizeState(a.state);
  const locality = (
    a.suburb ??
    a.town ??
    a.city_district ??
    a.city ??
    a.municipality ??
    a.county ??
    a.state_district ??
    ''
  ).trim();

  if (locality && state) {
    if (locality.toLowerCase() === state.toLowerCase()) return state;
    return `${locality}, ${state}`;
  }
  return locality || state || null;
}

/** Turns coordinates into "Daerah, Negeri", e.g. "Cheras, Kuala Lumpur" or "Shah Alam, Selangor". */
export async function reverseGeocode(pos: { lat: number; lng: number }): Promise<string | null> {
  const key = cacheKey(pos.lat, pos.lng);
  const cache = readCache();
  if (cache[key]) return cache[key];

  const url = new URL('https://nominatim.openstreetmap.org/reverse');
  url.searchParams.set('lat', String(pos.lat));
  url.searchParams.set('lon', String(pos.lng));
  url.searchParams.set('format', 'json');
  url.searchParams.set('zoom', '14');

  try {
    const res = await fetch(url.toString(), { headers: { 'Accept-Language': 'ms,en' } });
    if (!res.ok) return null;
    const data = (await res.json()) as { address?: NominatimAddress };
    const name = formatPlaceLabel(data.address);
    if (name) {
      cache[key] = name;
      try {
        window.localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
      } catch {
        // ignore quota errors
      }
    }
    return name;
  } catch {
    return null;
  }
}