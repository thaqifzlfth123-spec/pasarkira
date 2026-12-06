import { describe, it, expect } from 'vitest';
import { parseOsmMarkets, type OsmElement } from './osm-discover';

const ORIGIN = { lat: 3.139, lng: 101.6869 };

describe('parseOsmMarkets', () => {
  it('classifies wet markets, hypermarkets, and supermarkets and drops pasar malam', () => {
    const elements: OsmElement[] = [
      {
        id: 1,
        type: 'node',
        lat: 3.145,
        lon: 101.69,
        tags: {
          amenity: 'marketplace',
          name: 'Pasar Pagi Kampung Baru',
          'addr:street': 'Jalan Raja Alang',
          'addr:city': 'Kuala Lumpur',
        },
      },
      {
        id: 2,
        type: 'way',
        center: { lat: 3.148, lon: 101.695 },
        tags: {
          shop: 'supermarket',
          name: 'Mydin Sinar Kota',
          'addr:city': 'Kuala Lumpur',
        },
      },
      {
        id: 3,
        type: 'node',
        lat: 3.142,
        lon: 101.688,
        tags: {
          amenity: 'marketplace',
          name: 'Pasar Malam Taman Connaught',
        },
      },
      {
        id: 4,
        type: 'node',
        lat: 2.7297,
        lon: 101.9381, // Seremban (outside KL & Selangor)
        tags: {
          amenity: 'marketplace',
          name: 'Pasar Besar Seremban',
        },
      },
    ];

    const out = parseOsmMarkets(elements, ORIGIN, []);
    expect(out).toHaveLength(2);
    expect(out[0]).toMatchObject({
      name: 'Pasar Pagi Kampung Baru',
      market_type: 'pasar_basah',
      market_subtype: null,
      address: 'Jalan Raja Alang, Kuala Lumpur',
    });
    expect(out[1]).toMatchObject({
      name: 'Mydin Sinar Kota',
      market_type: 'mart',
      market_subtype: 'hypermarket',
    });
  });

  it('filters out near-duplicates already in the database', () => {
    const elements: OsmElement[] = [
      {
        id: 10,
        type: 'node',
        lat: 3.1656,
        lon: 101.6953,
        tags: { amenity: 'marketplace', name: 'Pasar Chow Kit' },
      },
      {
        id: 11,
        type: 'node',
        lat: 3.166,
        lon: 101.6955, // <100m from Chow Kit
        tags: { amenity: 'marketplace', name: 'Chow Kit Wet Market' },
      },
      {
        id: 12,
        type: 'node',
        lat: 3.18,
        lon: 101.7,
        tags: { amenity: 'marketplace', name: 'Pasar Sentul Baru' },
      },
    ];

    const existing = [{ name: 'Pasar Chow Kit', lat: 3.1656, lng: 101.6953 }];
    const out = parseOsmMarkets(elements, ORIGIN, existing);
    expect(out).toHaveLength(1);
    expect(out[0].name).toBe('Pasar Sentul Baru');
  });
});
