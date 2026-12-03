import { describe, it, expect } from 'vitest';
import { haversineKm, marketsWithin, isNearDuplicate, wazeUrl } from './geo';

const KL = { lat: 3.1528, lng: 101.6893 }; // Pasar Chow Kit area
const SENTUL = { lat: 3.1748, lng: 101.6934 };

describe('haversineKm', () => {
  it('computes distance between two known points (Chow Kit to Sentul ~2.5km)', () => {
    const d = haversineKm(KL, SENTUL);
    expect(d).toBeGreaterThan(2);
    expect(d).toBeLessThan(3);
  });

  it('same point is zero', () => {
    expect(haversineKm(KL, KL)).toBe(0);
  });
});

describe('marketsWithin', () => {
  const markets = [
    { id: 'm1', lat: KL.lat, lng: KL.lng },
    { id: 'm2', lat: 3.4, lng: 101.7 }, // ~27km away
  ];
  it('filters and sorts by distance', () => {
    const out = marketsWithin(markets, KL, 5);
    expect(out.map((m) => m.id)).toEqual(['m1']);
  });

  it('keeps all when radius is large', () => {
    expect(marketsWithin(markets, KL, 50)).toHaveLength(2);
  });
});

describe('isNearDuplicate', () => {
  it('flags a pin within 50m of an existing market', () => {
    const existing = [{ lat: KL.lat, lng: KL.lng }];
    const nearby = { lat: KL.lat + 0.0002, lng: KL.lng }; // ~22m
    expect(isNearDuplicate(nearby, existing)).toBe(true);
  });

  it('passes a pin 200m away', () => {
    const existing = [{ lat: KL.lat, lng: KL.lng }];
    const far = { lat: KL.lat + 0.0018, lng: KL.lng }; // ~200m
    expect(isNearDuplicate(far, existing)).toBe(false);
  });
});

describe('wazeUrl', () => {
  it('uses exact coordinates when finite lat and lng are present', () => {
    expect(wazeUrl({ lat: 3.1528, lng: 101.6893, name: 'Pasar Chow Kit' })).toBe(
      'https://waze.com/ul?ll=3.1528,101.6893&navigate=yes',
    );
    expect(wazeUrl({ lat: 0, lng: 0 })).toBe('https://waze.com/ul?ll=0,0&navigate=yes');
  });

  it('falls back to encoded query from name, address, and district when coordinates are missing', () => {
    expect(
      wazeUrl({ lat: null, lng: null, name: 'Pasar Chow Kit', address: 'Jalan Raja Laut', district: 'WP KL' }),
    ).toBe('https://waze.com/ul?q=Pasar%20Chow%20Kit%2C%20Jalan%20Raja%20Laut%2C%20WP%20KL&navigate=yes');
    expect(wazeUrl({ lat: 3.15, lng: null, name: 'Pasar & Mart' })).toBe(
      'https://waze.com/ul?q=Pasar%20%26%20Mart&navigate=yes',
    );
  });

  it('returns null when neither coordinates nor searchable text exist', () => {
    expect(wazeUrl({ lat: null, lng: null, name: '  ', address: '', district: '' })).toBeNull();
    expect(wazeUrl({})).toBeNull();
  });
});
