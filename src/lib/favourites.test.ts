import { describe, it, expect, beforeEach } from 'vitest';
import { isFavourite, loadFavourites, toggleFavourite } from './favourites';
import { loadContributions, recordContribution } from './contributions';

beforeEach(() => {
  localStorage.clear();
});

describe('favourites store', () => {
  it('toggles favourite market ids cleanly', () => {
    expect(loadFavourites()).toEqual([]);
    expect(isFavourite('m1')).toBe(false);
    toggleFavourite('m1');
    expect(isFavourite('m1')).toBe(true);
    toggleFavourite('m2');
    expect(loadFavourites()).toEqual(['m1', 'm2']);
    toggleFavourite('m1');
    expect(loadFavourites()).toEqual(['m2']);
  });
});

describe('contributions store', () => {
  it('records and orders newest contributions first', () => {
    recordContribution({
      kind: 'price',
      marketId: 'm1',
      marketName: 'Pasar Chow Kit',
      itemName: 'Ikan Kembung',
      priceRm: 12,
      status: 'live',
    });
    recordContribution({
      kind: 'market',
      marketName: 'Pasar Malam SS2',
      status: 'pending',
    });
    const list = loadContributions();
    expect(list).toHaveLength(2);
    expect(list[0].marketName).toBe('Pasar Malam SS2');
    expect(list[1].priceRm).toBe(12);
  });
});
