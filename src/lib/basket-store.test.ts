import { describe, it, expect, beforeEach, vi } from 'vitest';
import { loadBasket, saveBasket, loadLang, saveLang, subscribeLang, DEFAULT_BASKET_CODES } from './basket-store';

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

  it('subscribeLang notifies listeners immediately when saveLang changes', () => {
    const spy = vi.fn();
    const unsub = subscribeLang(spy);
    saveLang('en');
    expect(spy).toHaveBeenCalledWith('en');
    unsub();
    saveLang('ms');
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('exposes the 6 starter staple codes', () => {
    expect(DEFAULT_BASKET_CODES).toHaveLength(6);
    expect(DEFAULT_BASKET_CODES).toContain('od-ayamstandard');
  });
});
