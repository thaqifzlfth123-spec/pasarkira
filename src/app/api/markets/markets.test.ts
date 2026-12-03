import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/db', () => ({
  getMarkets: vi.fn(),
  insertMarket: vi.fn(),
}));

import { GET, POST } from './route';
import { getMarkets, insertMarket } from '@/lib/db';
import type { Market } from '@/lib/types';

const seeded: Market[] = [
  { id: 'm1', premise_code: 'PB01', name: 'Pasar Chow Kit', market_type: 'pasar_basah', district: 'WP KL', address: 'Jalan Raja Laut', lat: 3.1528, lng: 101.6893, hours_json: {}, status: 'active', market_subtype: null, confirm_count: 0 },
  { id: 'm2', premise_code: 'MT01', name: 'Mart KL', market_type: 'mart', district: 'WP KL', address: 'Jalan Kuching', lat: 3.1667, lng: 101.68, hours_json: {}, status: 'active', market_subtype: null, confirm_count: 0 },
];

function req(body: unknown) {
  return new Request('http://localhost/api/markets', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getMarkets).mockResolvedValue(seeded);
  vi.mocked(insertMarket).mockImplementation(async (row) => ({
    id: 'm-new',
    premise_code: row.premise_code,
    name: row.name,
    market_type: row.market_type,
    district: row.district ?? '',
    address: row.address ?? '',
    lat: row.lat ?? null,
    lng: row.lng ?? null,
    hours_json: (row.hours_json ?? {}) as Record<string, string>,
    status: 'pending',
    market_subtype: row.market_subtype ?? null,
    confirm_count: 0,
  }));
});

describe('GET /api/markets', () => {
  it('returns active and pending wet markets/marts while excluding hidden and pasar_malam', async () => {
    vi.mocked(getMarkets).mockResolvedValueOnce([
      ...seeded,
      { id: 'm3', premise_code: 'PB99', name: 'Pasar Pagi Baru', market_type: 'pasar_basah', district: 'WP KL', address: '', lat: 3.14, lng: 101.7, hours_json: {}, status: 'pending', market_subtype: null, confirm_count: 0 },
      { id: 'm4', premise_code: 'HD01', name: 'Hidden Market', market_type: 'pasar_basah', district: 'WP KL', address: '', lat: 3.14, lng: 101.7, hours_json: {}, status: 'hidden', market_subtype: null, confirm_count: 0 },
      { id: 'm5', premise_code: 'PM01', name: 'Old Night Market', market_type: 'pasar_basah', district: 'WP KL', address: '', lat: 3.14, lng: 101.7, hours_json: {}, status: 'active', market_subtype: 'pasar_malam', confirm_count: 0 },
    ]);
    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.markets).toHaveLength(3);
    expect(body.markets[0].premise_code).toBe('PB01');
    expect(body.markets[0].lat).toBe(3.1528);
    expect(body.markets.some((m: { id: string }) => m.id === 'm3')).toBe(true);
    expect(body.markets.some((m: { id: string }) => m.id === 'm4')).toBe(false);
    expect(body.markets.some((m: { id: string }) => m.id === 'm5')).toBe(false);
  });
});

describe('POST /api/markets (add your market)', () => {
  it('inserts a valid new market as pending', async () => {
    const res = await POST(req({
      name: 'Pasar Pagi Taman Kota',
      market_type: 'pasar_basah',
      market_subtype: null,
      lat: 3.10,
      lng: 101.75,
      district: 'WP KL',
      address: 'Jalan 1',
      hours_json: { daily: '06:00-12:00' },
    }));
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.market.status).toBe('pending');
    expect(body.duplicate_warning).toBeFalsy();
  });

  it('warns when the pin is within 50m of an existing market', async () => {
    const res = await POST(req({
      name: 'Chow Kit Duplicate',
      market_type: 'pasar_basah',
      lat: 3.1529,
      lng: 101.6893,
      district: 'WP KL',
    }));
    expect(res.status).toBe(409);
    const body = await res.json();
    expect(body.error).toMatch(/50 m/i);
    expect(body.existing.name).toBe('Pasar Chow Kit');
    expect(insertMarket).not.toHaveBeenCalled();
  });

  it('rejects missing name, type, or coordinates', async () => {
    expect((await POST(req({ market_type: 'pasar_basah', lat: 3, lng: 101 }))).status).toBe(400);
    expect((await POST(req({ name: 'X', lat: 3, lng: 101 }))).status).toBe(400);
    expect((await POST(req({ name: 'X', market_type: 'pasar_basah' }))).status).toBe(400);
  });

  it('rejects coordinates outside KL and Selangor', async () => {
    expect((await POST(req({ name: 'London Mart', market_type: 'mart', lat: 51.5, lng: -0.1, district: 'X' }))).status).toBe(400);
    // Penang is in Malaysia but outside the KL & Selangor launch area
    expect((await POST(req({ name: 'Pasar Chowrasta', market_type: 'pasar_basah', lat: 5.417, lng: 100.331, district: 'Penang' }))).status).toBe(400);
  });
});
