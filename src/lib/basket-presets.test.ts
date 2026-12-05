import { describe, it, expect } from 'vitest';
import {
  BASKET_PRESETS,
  mergeBaskets,
  presetToBasket,
  replaceBasketItem,
} from './basket-store';
import { CATALOG, CATALOG_BY_CODE } from './catalog';
import { DICT_EN, DICT_MS } from './i18n';

const idByCode = Object.fromEntries(CATALOG.map((i) => [i.item_code, i.id]));

describe('BASKET_PRESETS', () => {
  it('ships the 2 Malaysian presets with the requested item codes', () => {
    expect(BASKET_PRESETS.map((p) => p.id)).toEqual(['family_weekly', 'bujang']);
    expect(BASKET_PRESETS[0].codes).toEqual([
      'od-ayamstandard',
      'od-ikankembung',
      'od-telur30b',
      'od-kangkungikat',
      'od-sawiikat',
      'od-bawangmerah',
      'od-bawangputih',
      'od-beras10kg',
      'od-minyaksawit',
    ]);
    expect(BASKET_PRESETS[1].codes).toHaveLength(7);
    expect(BASKET_PRESETS[1].codes).toContain('od-pahaayam');
  });

  it('every preset code exists in the catalog', () => {
    for (const p of BASKET_PRESETS) {
      for (const code of p.codes) {
        expect(CATALOG_BY_CODE[code], `${p.id}: ${code}`).toBeDefined();
      }
    }
  });

  it('every preset label and description is translated in BM and EN', () => {
    for (const p of BASKET_PRESETS) {
      for (const key of [p.labelKey, p.descKey]) {
        expect(DICT_MS[key]).toBeTruthy();
        expect(DICT_EN[key]).toBeTruthy();
      }
    }
  });
});

describe('presetToBasket', () => {
  it('maps codes to DB ids at qty 1', () => {
    const out = presetToBasket(BASKET_PRESETS[1], idByCode);
    expect(out).toHaveLength(7);
    expect(out.every((e) => e.qty === 1)).toBe(true);
    expect(out[0].item_id).toBe(idByCode['od-pahaayam']);
  });

  it('skips codes missing from the DB and de-duplicates ids', () => {
    const out = presetToBasket({ codes: ['od-tauhu', 'od-missing', 'od-tauhu'] }, idByCode);
    expect(out).toEqual([{ item_id: idByCode['od-tauhu'], qty: 1 }]);
    expect(presetToBasket(BASKET_PRESETS[0], {})).toEqual([]);
  });
});

describe('mergeBaskets', () => {
  it('appends new items and keeps existing quantities', () => {
    const current = [
      { item_id: 'a', qty: 3 },
      { item_id: 'b', qty: 1 },
    ];
    expect(
      mergeBaskets(current, [
        { item_id: 'b', qty: 1 },
        { item_id: 'c', qty: 1 },
      ]),
    ).toEqual([
      { item_id: 'a', qty: 3 },
      { item_id: 'b', qty: 1 },
      { item_id: 'c', qty: 1 },
    ]);
  });
});

describe('replaceBasketItem', () => {
  const basket = [
    { item_id: 'a', qty: 2 },
    { item_id: 'b', qty: 1 },
  ];

  it('swaps in place and keeps quantity and order', () => {
    expect(replaceBasketItem(basket, 'a', 'z')).toEqual([
      { item_id: 'z', qty: 2 },
      { item_id: 'b', qty: 1 },
    ]);
  });

  it('combines quantities when the replacement is already in the basket', () => {
    expect(replaceBasketItem(basket, 'a', 'b')).toEqual([{ item_id: 'b', qty: 3 }]);
    expect(replaceBasketItem([{ item_id: 'a', qty: 60 }, { item_id: 'b', qty: 60 }], 'a', 'b')).toEqual([
      { item_id: 'b', qty: 99 },
    ]);
  });

  it('is a no-op for unknown or identical ids', () => {
    expect(replaceBasketItem(basket, 'nope', 'z')).toBe(basket);
    expect(replaceBasketItem(basket, 'a', 'a')).toBe(basket);
  });
});
