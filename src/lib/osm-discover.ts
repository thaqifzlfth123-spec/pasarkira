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
  'https://overpass.kumi.systems/api/interpreter',
];

/**
 * Queries OpenStreetMap Overpass API (free, no API key) for wet markets and
 * supermarkets around `origin` within `radiusMeters`.
 */
export async function discoverNearbyOsmMarkets(
  origin: GeoPoint,
  radiusMeters: number,
  existing: ExistingMarketRef[],
): Promise<DiscoveredMarket[]> {
  const clampedRadius = Math.min(10000, Math.max(1000, Math.round(radiusMeters)));
  const query = `
[out:json][timeout:12];
(
  node["amenity"="marketplace"](around:${clampedRadius},${origin.lat},${origin.lng});
  way["amenity"="marketplace"](around:${clampedRadius},${origin.lat},${origin.lng});
  node["shop"="supermarket"](around:${clampedRadius},${origin.lat},${origin.lng});
  way["shop"="supermarket"](around:${clampedRadius},${origin.lat},${origin.lng});
);
out center tags 80;
`.trim();

  let lastErr: unknown = null;
  for (const endpoint of OVERPASS_ENDPOINTS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'content-type': 'application/x-www-form-urlencoded;charset=UTF-8',
          'user-agent': 'PasarKira/1.0 (KL & Selangor Wet Market Price Comparison)',
        },
        body: `data=${encodeURIComponent(query)}`,
        signal: controller.signal,
      });
      if (!res.ok) {
        lastErr = new Error(`Overpass HTTP ${res.status}`);
        continue;
      }
      const data = (await res.json()) as { elements?: OsmElement[] };
      return parseOsmMarkets(data.elements ?? [], origin, existing);
    } catch (err) {
      lastErr = err;
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastErr ?? new Error('Overpass discovery failed');
}
