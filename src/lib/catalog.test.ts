import { describe, it, expect } from 'vitest';
import {
  CATALOG,
  CATALOG_BY_ID,
  CATEGORIES,
  itemCodeById,
  matchesItemQuery,
  findMatchingCatalogItem,
  formatItemUnit,
} from './catalog';
import type { ItemCategory } from './types';

const VALID_CATEGORIES: ItemCategory[] = ['ikan', 'sayur', 'ayam', 'kering'];

describe('staple catalog', () => {
  it('holds 25 to 30 items', () => {
    expect(CATALOG.length).toBeGreaterThanOrEqual(25);
    expect(CATALOG.length).toBeLessThanOrEqual(30);
  });

  it('has unique item codes', () => {
    const codes = CATALOG.map((i) => i.item_code);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it('every entry has non-empty bilingual names, unit, and valid category', () => {
    for (const item of CATALOG) {
      expect(item.name_bm.trim()).not.toBe('');
      expect(item.name_en.trim()).not.toBe('');
      expect(item.unit.trim()).not.toBe('');
      expect(VALID_CATEGORIES).toContain(item.category);
    }
  });

  it('locks units for spot-checked BP §1 staples', () => {
    const byEn = (en: string) => CATALOG.find((i) => i.name_en === en);
    expect(byEn('Telur Gred B')?.unit).toBe('10 pcs');
    expect(byEn('Cili Padi')?.unit).toBe('100g');
    expect(byEn('Minyak Masak Sawit')?.unit).toBe('5kg');
    expect(byEn('Beras Tempatan/Import')?.unit).toBe('5kg');
    expect(byEn('Santan Kotak')?.unit).toBe('200ml');
    expect(byEn('Ikan Bilis')?.unit).toBe('100g');
  });

  it('covers the 7 proteins, 11 vegetables, and dry staples from BP §1', () => {
    const en = new Set(CATALOG.map((i) => i.name_en));
    for (const name of [
      'Ikan Kembung', 'Ikan Siakap', 'Ikan Selayang', 'Udang Sederhana',
      'Ayam Standard', 'Telur Gred B', 'Daging Lembu',
      'Kangkung', 'Sawi', 'Kobis Bulat', 'Tomato', 'Timun',
      'Cili Padi', 'Cili Merah', 'Bawang Merah', 'Bawang Putih',
      'Halia', 'Kentang',
      'Minyak Masak Sawit', 'Beras Tempatan/Import', 'Gula Pasir',
      'Tepung Gandum', 'Santan Kotak', 'Ikan Bilis',
    ]) {
      expect(en.has(name), `missing: ${name}`).toBe(true);
    }
  });

  it('contains no em dash in any name (R-02)', () => {
    for (const item of CATALOG) {
      expect(item.name_bm.includes('\u2014')).toBe(false);
      expect(item.name_en.includes('\u2014')).toBe(false);
    }
  });

  it('CATALOG_BY_ID indexes every item', () => {
    for (const item of CATALOG) {
      expect(CATALOG_BY_ID[item.id]).toBe(item);
    }
  });

  it('CATEGORIES covers all four categories bilingually', () => {
    expect(CATEGORIES.map((c) => c.id).sort()).toEqual([...VALID_CATEGORIES].sort());
    for (const c of CATEGORIES) {
      expect(c.label_bm.trim()).not.toBe('');
      expect(c.label_en.trim()).not.toBe('');
    }
  });

  it('itemCodeById exposes the stable item_code for every catalog id', () => {
    for (const [id, code] of Object.entries(itemCodeById)) {
      expect(code).toMatch(/^od-/);
      expect(id).toMatch(/^itm-/);
    }
    expect(Object.keys(itemCodeById).length).toBeGreaterThanOrEqual(25);
  });

  it('matchesItemQuery matches both Malay names and common English keywords', () => {
    const chicken = CATALOG.find((i) => i.item_code === 'od-ayamstandard')!;
    const oil = CATALOG.find((i) => i.item_code === 'od-minyaksawit')!;
    const onion = CATALOG.find((i) => i.item_code === 'od-bawangmerah')!;
    expect(matchesItemQuery(chicken, 'chicken')).toBe(true);
    expect(matchesItemQuery(chicken, 'ayam')).toBe(true);
    expect(matchesItemQuery(oil, 'cooking oil')).toBe(true);
    expect(matchesItemQuery(onion, 'shallot')).toBe(true);
    expect(matchesItemQuery(chicken, 'fish')).toBe(false);
  });

  it('formatItemUnit normalizes legacy ambiguous cooking oil unit to 5kg', () => {
    expect(formatItemUnit({ item_code: 'od-minyaksawit', unit: '5kg / 1kg' })).toBe('5kg');
    expect(formatItemUnit({ item_code: 'od-ayamstandard', unit: '1kg' })).toBe('1kg');
  });

  it('findMatchingCatalogItem matches AI-detected Malay and English price tag labels', () => {
    expect(findMatchingCatalogItem(CATALOG, 'Ayam Standard 1kg')?.item_code).toBe('od-ayamstandard');
    expect(findMatchingCatalogItem(CATALOG, 'Fresh Chicken')?.item_code).toBe('od-ayamstandard');
    expect(findMatchingCatalogItem(CATALOG, 'Bawang Putih')?.item_code).toBe('od-bawangputih');
    expect(findMatchingCatalogItem(CATALOG, 'Telur Gred A')?.item_code).toBe('od-telurgredb2');
    expect(findMatchingCatalogItem(CATALOG, 'Palm Cooking Oil 5kg')?.item_code).toBe('od-minyaksawit');
    expect(findMatchingCatalogItem(CATALOG, 'Unknown Mystery Gadget')).toBeNull();
  });
});
