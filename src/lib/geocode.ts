export interface PlaceResult {
  label: string;
  lat: number;
  lng: number;
}

interface NominatimHit {
  display_name: string;
  lat: string;
  lon: string;
}

/** Searches places in Malaysia using OpenStreetMap's Nominatim (free, no key). */
export async function searchPlace(query: string): Promise<PlaceResult[]> {
  const url = new URL('https://nominatim.openstreetmap.org/search');
  url.searchParams.set('q', query);
  url.searchParams.set('format', 'json');
  url.searchParams.set('countrycodes', 'my');
  url.searchParams.set('limit', '5');

  const res = await fetch(url.toString(), {
    headers: { 'Accept-Language': 'ms,en' },
  });
  if (!res.ok) throw new Error('search failed');

  const hits = (await res.json()) as NominatimHit[];
  return hits.map((h) => ({
    label: h.display_name.split(',').slice(0, 2).join(',').trim(),
    lat: Number(h.lat),
    lng: Number(h.lon),
  }));
}