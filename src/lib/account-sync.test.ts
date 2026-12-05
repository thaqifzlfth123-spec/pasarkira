import { describe, it, expect } from 'vitest';
import {
  mergeBaskets,
  mergeClientHashes,
  mergeFavourites,
  sanitizeBasket,
  sanitizeFavourites,
} from './account-sync';
import { sanitizeNextPath } from './supabase-browser';

describe('account sync helpers', () => {
  it('sanitizes and deduplicates favourites', () => {
    expect(sanitizeFavourites(['m1', ' m2 ', '', 'm1', 123, null])).toEqual(['m1', 'm2']);
  });

  it('sanitizes basket entries and drops invalid quantities', () => {
    expect(
      sanitizeBasket([
        { item_id: 'i1', qty: 2 },
        { item_id: 'i2', qty: 0 },
        { item_id: 'i3', qty: 100 },
        { item_id: 'i4', qty: 1.5 },
        { item_id: '', qty: 3 },
        { item_id: 'i1', qty: 4 },
      ]),
    ).toEqual([{ item_id: 'i1', qty: 4 }]);
  });

  it('merges remote and local favourites without duplicates', () => {
    expect(mergeFavourites(['m1', 'm2'], ['m2', 'm3'])).toEqual(['m1', 'm2', 'm3']);
  });

  it('merges remote and local baskets taking max qty for overlaps', () => {
    expect(
      mergeBaskets(
        [
          { item_id: 'i1', qty: 2 },
          { item_id: 'i2', qty: 1 },
        ],
        [
          { item_id: 'i2', qty: 3 },
          { item_id: 'i3', qty: 1 },
        ],
      ),
    ).toEqual([
      { item_id: 'i1', qty: 2 },
      { item_id: 'i2', qty: 3 },
      { item_id: 'i3', qty: 1 },
    ]);
  });

  it('merges linked client hashes', () => {
    expect(mergeClientHashes(['h1', 'h2'], 'h3')).toEqual(['h1', 'h2', 'h3']);
    expect(mergeClientHashes(['h1'], 'h1')).toEqual(['h1']);
  });

  it('prevents open redirects in sanitizeNextPath', () => {
    expect(sanitizeNextPath('/settings')).toBe('/settings');
    expect(sanitizeNextPath('/compare?tab=1')).toBe('/compare?tab=1');
    expect(sanitizeNextPath('https://evil.example')).toBe('/me');
    expect(sanitizeNextPath('//evil.example')).toBe('/me');
    expect(sanitizeNextPath('/\\evil.example')).toBe('/me');
    expect(sanitizeNextPath(null)).toBe('/me');
  });
});
