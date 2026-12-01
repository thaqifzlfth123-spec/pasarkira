import { describe, it, expect, beforeEach } from 'vitest';
import { loadBasket, saveBasket, loadLang, saveLang } from './basket-store';

describe('basket-store', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('returns empty array on empty storage', () => {
    expect(loadBasket()).toEqual([]);
  });

  it('save/load roundtrip', () => {
    saveBasket([
      { item_id: 'i1', qty: 2 },
      { item_id: 'i2', qty: 1 },
    ]);
    expect(loadBasket()).toEqual([
      { item_id: 'i1', qty: 2 },
      { item_id: 'i2', qty: 1 },
    ]);
  });

  it('corrupt JSON returns empty array without throwing', () => {
    localStorage.setItem('pasarkira_basket_v1', '{not json');
    expect(loadBasket()).toEqual([]);
  });

  it('drops entries with invalid shape', () => {
    localStorage.setItem(
      'pasarkira_basket_v1',
      JSON.stringify([{ item_id: 'i1', qty: 0 }, { qty: 1 }, 'junk']),
    );
    expect(loadBasket()).toEqual([]);
  });

  it('lang defaults to ms, roundtrips', () => {
    expect(loadLang()).toBe('ms');
    saveLang('en');
    expect(loadLang()).toBe('en');
  });
});
