import { haversineKm, type GeoPoint } from './geo';
import { isInServiceArea } from './region';
import type { MarketSubtype } from './types';

export interface OsmElement {
  id: number;
  type: 'node' | 'way' | 'relation';
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

export interface DiscoveredMarket {
  osm_id: string;
  name: string;
  market_type: 'pasar_basah' | 'mart';
  market_subtype: MarketSubtype;
  district: string;
  address: string;
  lat: number;
  lng: number;
  distance_km: number;
  hours_json: Record<string, unknown>;
}

export interface ExistingMarketRef {
  name: string;
  lat: number | null;
  lng: number | null;
}

const HYPERMARKET_RE = /\b(mydin|lotus'?s?|tesco|aeon|giant|nsk|econsave|checkers|hero\s*market|jaya\s*grocer|village\s*grocer|billion|lulu|tf\s*value)\b/i;
const MINIMART_RE = /\b(99\s*speedmart|speedmart|kk\s*super\s*mart|kk\s*mart|family\s*mart|mynews|7-?eleven)\b/i;
const PASAR_MALAM_RE = /\bpasar\s*malam\b|\bnight\s*market\b/i;

function normalizeName(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function classifyElement(tags: Record<string, string>, name: string): {
  market_type: 'pasar_basah' | 'mart';
  market_subtype: MarketSubtype;
} {
  if (tags.amenity === 'marketplace' || /\bpasar\s*(basah|pagi|awam|borong|harian|tani|besar)\b/i.test(name)) {
    return { market_type: 'pasar_basah', market_subtype: null };
  }
  if (HYPERMARKET_RE.test(name)) {
    return { market_type: 'mart', market_subtype: 'hypermarket' };
  }
  if (MINIMART_RE.test(name)) {
    return { market_type: 'mart', market_subtype: 'mini_mart' };
  }
  return { market_type: 'mart', market_subtype: 'supermarket' };
}

function formatOsmAddress(tags: Record<string, string>): string {
  const parts = [
    tags['addr:housenumber'],
    tags['addr:street'],
    tags['addr:suburb'] ?? tags['addr:neighbourhood'],
    tags['addr:city'],
  ]
    .map((v) => v?.trim())
    .filter(Boolean);
  return parts.join(', ');
}

function extractDistrict(tags: Record<string, string>): string {
  const city = tags['addr:city']?.trim();
  const state = tags['addr:state']?.trim();
  if (city && state && !city.toLowerCase().includes(state.toLowerCase())) {
    return `${city}, ${state}`;
  }
  return city || tags['addr:suburb']?.trim() || state || 'KL & Selangor';
}

function isDuplicateMarket(
  candidateName: string,
  candidatePos: GeoPoint,
  existing: ExistingMarketRef[],
): boolean {
  const normCandidate = normalizeName(candidateName);
  for (const m of existing) {
    if (m.lat != null && m.lng != null) {
      const distKm = haversineKm(candidatePos, { lat: m.lat, lng: m.lng });
      if (distKm < 0.15) return true;
      if (distKm < 0.8 && normalizeName(m.name) === normCandidate) return true;
    }
    if (normCandidate.length >= 6 && normalizeName(m.name) === normCandidate) {
      return true;
    }
  }
  return false;
}

/**
 * Pure parser: turns raw OpenStreetMap Overpass elements into clean PasarKira
 * market candidates, excluding pasar malam, out-of-area points, and duplicates.
 */
export function parseOsmMarkets(
  elements: OsmElement[],
  origin: GeoPoint,
  existing: ExistingMarketRef[],
  limit = 20,
): DiscoveredMarket[] {
  const seen: ExistingMarketRef[] = [...existing];
  const out: DiscoveredMarket[] = [];

  for (const el of elements) {
    const tags = el.tags ?? {};
    const name = (tags.name ?? tags['name:ms'] ?? tags['name:en'] ?? '').trim();
    if (!name || name.length < 3 || name.length > 120) continue;
    if (PASAR_MALAM_RE.test(name)) continue;

    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    if (typeof lat !== 'number' || typeof lng !== 'number') continue;
    const pos = { lat, lng };
    if (!isInServiceArea(pos)) continue;

    if (isDuplicateMarket(name, pos, seen)) continue;
    seen.push({ name, lat, lng });

    const { market_type, market_subtype } = classifyElement(tags, name);
    const hours_json: Record<string, unknown> = {};
    if (tags.opening_hours) {
      hours_json.osm_opening_hours = tags.opening_hours;
    }

    out.push({
      osm_id: `${el.type}/${el.id}`,
      name,
      market_type,
      market_subtype,
      district: extractDistrict(tags),
      address: formatOsmAddress(tags),
      lat: Math.round(lat * 100000) / 100000,
      lng: Math.round(lng * 100000) / 100000,
      distance_km: Math.round(haversineKm(origin, pos) * 10) / 10,
      hours_json,
    });
  }

  return out
    .sort((a, b) => {
      // Wet markets first if similarly close, then nearest overall.
      if (a.market_type !== b.market_type && Math.abs(a.distance_km - b.distance_km) < 1.5) {
        return a.market_type === 'pasar_basah' ? -1 : 1;
      }
      return a.distance_km - b.distance_km;
    })
    .slice(0, limit);
}

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];

interface NominatimSearchHit {
  place_id: number;
  osm_type?: string;
  osm_id?: number;
  lat: string;
  lon: string;
  name?: string;
  display_name?: string;
  class?: string;
  type?: string;
  address?: Record<string, string>;
}

/**
 * Fallback discovery via OpenStreetMap Nominatim bounded search (fast, free,
 * zero API key, works reliably from cloud serverless IPs when Overpass throttles).
 */
async function discoverViaNominatim(
  origin: GeoPoint,
  radiusMeters: number,
  existing: ExistingMarketRef[],
): Promise<DiscoveredMarket[]> {
  const latDelta = Math.min(0.12, Math.max(0.03, radiusMeters / 111_000));
  const lngDelta = latDelta;
  const viewbox = [
    (origin.lng - lngDelta).toFixed(4),
    (origin.lat + latDelta).toFixed(4),
    (origin.lng + lngDelta).toFixed(4),
    (origin.lat - latDelta).toFixed(4),
  ].join(',');

  const queries = ['pasar', 'supermarket'];
  const elements: OsmElement[] = [];

  await Promise.all(
    queries.map(async (q) => {
      const url = new URL('https://nominatim.openstreetmap.org/search');
      url.searchParams.set('q', q);
      url.searchParams.set('format', 'jsonv2');
      url.searchParams.set('addressdetails', '1');
      url.searchParams.set('countrycodes', 'my');
      url.searchParams.set('viewbox', viewbox);
      url.searchParams.set('bounded', '1');
      url.searchParams.set('limit', '25');

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      try {
        const res = await fetch(url.toString(), {
          headers: {
            'accept-language': 'ms,en',
            'user-agent': 'PasarKira/1.0 (https://pasarkira.vercel.app)',
          },
          signal: controller.signal,
        });
        if (!res.ok) return;
        const hits = (await res.json()) as NominatimSearchHit[];
        for (const h of hits) {
          const lat = Number(h.lat);
          const lon = Number(h.lon);
          if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
          const name = (h.name || h.display_name?.split(',')[0] || '').trim();
          if (!name) continue;
          const isMarketplace =
            h.type === 'marketplace' ||
            h.class === 'amenity' ||
            /\bpasar\s*(basah|pagi|awam|borong|harian|tani|besar)\b/i.test(name);
          const isSupermarket =
            h.type === 'supermarket' ||
            h.type === 'greengrocer' ||
            h.class === 'shop' ||
            q === 'supermarket';
          if (!isMarketplace && !isSupermarket) continue;

          const addr = h.address ?? {};
          elements.push({
            id: h.osm_id ?? h.place_id,
            type: h.osm_type === 'way' ? 'way' : 'node',
            lat,
            lon,
            tags: {
              name,
              ...(isMarketplace ? { amenity: 'marketplace' } : { shop: 'supermarket' }),
              ...(addr.road ? { 'addr:street': addr.road } : {}),
              ...(addr.suburb ? { 'addr:suburb': addr.suburb } : {}),
              ...(addr.city ?? addr.town ? { 'addr:city': addr.city ?? addr.town } : {}),
              ...(addr.state ? { 'addr:state': addr.state } : {}),
            },
          });
        }
      } catch {
        // ignore individual query failure
      } finally {
        clearTimeout(timer);
      }
    }),
  );

  return parseOsmMarkets(elements, origin, existing);
}

async function fetchOverpassMirror(endpoint: string, query: string): Promise<OsmElement[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'content-type': 'application/x-www-form-urlencoded;charset=UTF-8',
        'user-agent': 'PasarKira/1.0 (https://pasarkira.vercel.app)',
      },
      body: `data=${encodeURIComponent(query)}`,
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`Overpass ${res.status}`);
    const data = (await res.json()) as { elements?: OsmElement[] };
    if (!Array.isArray(data.elements) || data.elements.length === 0) {
      throw new Error('empty');
    }
    return data.elements;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Queries OpenStreetMap Overpass mirrors in parallel (fast 3.5s budget) with
 * automatic fallback to Nominatim bounded search (both 100% free, zero API key)
 * so discovery stays fast even inside Vercel's 10s serverless timeout.
 */
export async function discoverNearbyOsmMarkets(
  origin: GeoPoint,
  radiusMeters: number,
  existing: ExistingMarketRef[],
): Promise<DiscoveredMarket[]> {
  const clampedRadius = Math.min(10000, Math.max(1000, Math.round(radiusMeters)));
  const query = `
[out:json][timeout:6];
(
  node["amenity"="marketplace"](around:${clampedRadius},${origin.lat},${origin.lng});
  way["amenity"="marketplace"](around:${clampedRadius},${origin.lat},${origin.lng});
  node["shop"="supermarket"](around:${clampedRadius},${origin.lat},${origin.lng});
  way["shop"="supermarket"](around:${clampedRadius},${origin.lat},${origin.lng});
);
out center tags 60;
`.trim();

  try {
    const elements = await Promise.any(
      OVERPASS_ENDPOINTS.map((endpoint) => fetchOverpassMirror(endpoint, query)),
    );
    return parseOsmMarkets(elements, origin, existing);
  } catch {
    // Fallback to Nominatim bounded search (fast & reliable from Vercel serverless IPs).
    return discoverViaNominatim(origin, clampedRadius, existing);
  }
}
