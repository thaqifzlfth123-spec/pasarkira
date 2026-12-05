import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  CATALOG,
  CATALOG_BY_ID,
  CATEGORIES,
  ITEM_SEARCH_ALIASES,
  itemCodeById,
  matchesItemQuery,
  findMatchingCatalogItem,
  formatItemUnit,
} from './catalog';
import type { ItemCategory } from './types';

const VALID_CATEGORIES: ItemCategory[] = ['ikan', 'sayur', 'ayam', 'kering'];

describe('staple catalog', () => {
  it('holds at least 40 pasar staples', () => {
    expect(CATALOG.length).toBeGreaterThanOrEqual(40);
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

  it('matchesItemQuery matches Malay names, English keywords, and category terms', () => {
    const chicken = CATALOG.find((i) => i.item_code === 'od-ayamstandard')!;
    const oil = CATALOG.find((i) => i.item_code === 'od-minyaksawit')!;
    const onion = CATALOG.find((i) => i.item_code === 'od-bawangmerah')!;
    const kangkung = CATALOG.find((i) => i.item_code === 'od-kangkung')!;
    const udang = CATALOG.find((i) => i.item_code === 'od-udangsederhana')!;
    expect(matchesItemQuery(chicken, 'chicken')).toBe(true);
    expect(matchesItemQuery(chicken, 'ayam')).toBe(true);
    expect(matchesItemQuery(oil, 'cooking oil')).toBe(true);
    expect(matchesItemQuery(onion, 'shallot')).toBe(true);
    expect(matchesItemQuery(kangkung, 'sayur')).toBe(true);
    expect(matchesItemQuery(udang, 'ikan')).toBe(true);
    expect(matchesItemQuery(chicken, 'fish')).toBe(false);
  });

  it('formatItemUnit normalizes legacy cooking oil unit and localizes pasar units', () => {
    expect(formatItemUnit({ item_code: 'od-minyaksawit', unit: '5kg / 1kg' })).toBe('5kg');
    expect(formatItemUnit({ item_code: 'od-ayamstandard', unit: '1kg' })).toBe('1kg');
    expect(formatItemUnit({ item_code: 'od-telurgredb', unit: '10 pcs' }, 'ms')).toBe('10 biji');
    expect(formatItemUnit({ item_code: 'od-telurgredb', unit: '10 pcs' }, 'en')).toBe('10 pcs');
    expect(formatItemUnit({ item_code: 'od-telur30b', unit: '30 pcs' }, 'ms')).toBe('1 papan (30 biji)');
    expect(formatItemUnit({ item_code: 'od-telur30b', unit: '30 pcs' }, 'en')).toBe('1 tray (30 pcs)');
    expect(formatItemUnit({ item_code: 'od-kangkungikat', unit: '1 ikat' }, 'en')).toBe('1 bunch');
  });

  it('includes the 44 v5 Klang Valley wet-market items with pasar units', () => {
    const byCode = Object.fromEntries(CATALOG.map((i) => [i.item_code, i]));
    const expected: Array<[string, ItemCategory, string]> = [
      ['od-dadaayam', 'ayam', '1kg'], ['od-kepakayam', 'ayam', '1kg'], ['od-kakiayam', 'ayam', '1kg'],
      ['od-hatipedal', 'ayam', '500g'], ['od-dagingkisar', 'ayam', '500g'], ['od-tulanglembu', 'ayam', '1kg'],
      ['od-dagingkambing', 'ayam', '1kg'], ['od-telurmasin', 'ayam', '4 pcs'], ['od-telurpuyuh', 'ayam', '15 pcs'],
      ['od-ikanselar', 'ikan', '1kg'], ['od-ikankeli', 'ikan', '1kg'], ['od-ikanpatin', 'ikan', '1kg'],
      ['od-ikantilapia', 'ikan', '1kg'], ['od-ikantenggiri', 'ikan', '1kg'], ['od-ikanmerah', 'ikan', '1kg'],
      ['od-kerang', 'ikan', '1kg'], ['od-lala', 'ikan', '1kg'], ['od-ketam', 'ikan', '1kg'],
      ['od-bayam', 'sayur', '1 ikat'], ['od-kobisbunga', 'sayur', '1kg'], ['od-brokoli', 'sayur', '1 biji'],
      ['od-kacangbuncis', 'sayur', '500g'], ['od-bendi', 'sayur', '500g'], ['od-terung', 'sayur', '1kg'],
      ['od-lobakmerah', 'sayur', '1kg'], ['od-daunsup', 'sayur', '1 ikat'], ['od-daunpudina', 'sayur', '1 ikat'],
      ['od-ulamraja', 'sayur', '1 ikat'], ['od-petai', 'sayur', '1 ikat'], ['od-bawangbesar', 'sayur', '1kg'],
      ['od-lengkuas', 'sayur', '500g'], ['od-kunyithidup', 'sayur', '250g'], ['od-serai', 'sayur', '1 ikat'],
      ['od-cilihijau', 'sayur', '500g'], ['od-limaunipis', 'sayur', '500g'], ['od-limaukasturi', 'sayur', '500g'],
      ['od-daunpandan', 'sayur', '1 ikat'], ['od-daunlimaupurut', 'sayur', '1 pek'], ['od-daunkari', 'sayur', '1 ikat'],
      ['od-santansegar', 'kering', '500g'], ['od-tauhulembut', 'kering', '1 tiub'], ['od-tauhupok', 'kering', '1 pek'],
      ['od-mikuning', 'kering', '1 pek'], ['od-kuetiau', 'kering', '1 pek'],
    ];
    expect(expected).toHaveLength(44);
    for (const [code, category, unit] of expected) {
      expect(byCode[code], code).toBeDefined();
      expect(byCode[code].category, code).toBe(category);
      expect(byCode[code].unit, code).toBe(unit);
      expect(ITEM_SEARCH_ALIASES[code]?.length, `${code} aliases`).toBeGreaterThan(0);
    }
    expect(CATALOG).toHaveLength(86);
    expect(byCode['od-dadaayam'].name_bm).toBe('Dada Ayam');
    expect(byCode['od-kuetiau'].name_en).toBe('Flat Rice Noodles');
  });

  it('localizes the new pasar units (biji / pcs, tiub / tube)', () => {
    expect(formatItemUnit({ item_code: 'od-telurmasin', unit: '4 pcs' }, 'ms')).toBe('4 biji');
    expect(formatItemUnit({ item_code: 'od-telurmasin', unit: '4 pcs' }, 'en')).toBe('4 pcs');
    expect(formatItemUnit({ item_code: 'od-telurpuyuh', unit: '15 pcs' }, 'ms')).toBe('15 biji');
    expect(formatItemUnit({ item_code: 'od-telurpuyuh', unit: '15 pcs' }, 'en')).toBe('15 pcs');
    expect(formatItemUnit({ item_code: 'od-tauhulembut', unit: '1 tiub' }, 'ms')).toBe('1 tiub');
    expect(formatItemUnit({ item_code: 'od-tauhulembut', unit: '1 tiub' }, 'en')).toBe('1 tube');
    expect(formatItemUnit({ item_code: 'od-daunlimaupurut', unit: '1 pek' }, 'en')).toBe('1 pack');
    expect(formatItemUnit({ item_code: 'od-brokoli', unit: '1 biji' }, 'ms')).toBe('1 biji');
  });

  it('finds the new items by everyday BM and EN search words', () => {
    const byCode = (code: string) => CATALOG.find((i) => i.item_code === code)!;
    const cases: Array<[string, string]> = [
      ['isi ayam', 'od-dadaayam'],
      ['chicken wings', 'od-kepakayam'],
      ['selar kuning', 'od-ikanselar'],
      ['jenahak', 'od-ikanmerah'],
      ['cockles', 'od-kerang'],
      ['crab', 'od-ketam'],
      ['cauliflower', 'od-kobisbunga'],
      ['lady finger', 'od-bendi'],
      ['brinjal', 'od-terung'],
      ['holland onion', 'od-bawangbesar'],
      ['lemongrass', 'od-serai'],
      ['ulam', 'od-ulamraja'],
      ['santan perah', 'od-santansegar'],
      ['egg tofu', 'od-tauhulembut'],
      ['kway teow', 'od-kuetiau'],
      ['mee', 'od-mikuning'],
      ['ikan', 'od-ikantenggiri'],
      ['sayur', 'od-serai'],
    ];
    for (const [q, code] of cases) {
      expect(matchesItemQuery(byCode(code), q), `${q} -> ${code}`).toBe(true);
    }
    // Short aliases would leak into unrelated searches; "minyak" must not hit Mi Kuning.
    expect(matchesItemQuery(byCode('od-mikuning'), 'minyak')).toBe(false);
    expect(matchesItemQuery(byCode('od-serai'), 'chicken')).toBe(false);
  });

  it('keeps v5 search aliases at least 4 characters long', () => {
    const v5 = CATALOG.slice(CATALOG.findIndex((i) => i.item_code === 'od-dadaayam'));
    expect(v5).toHaveLength(44);
    for (const item of v5) {
      for (const a of ITEM_SEARCH_ALIASES[item.item_code]) {
        expect(a.length, `${item.item_code}: "${a}"`).toBeGreaterThanOrEqual(4);
      }
    }
  });

  it('keeps scripts/lib/catalog-codes.json in sync with CATALOG', () => {
    const json = JSON.parse(
      readFileSync(resolve(__dirname, '..', '..', 'scripts', 'lib', 'catalog-codes.json'), 'utf8'),
    ) as Array<{ item_code: string; name_bm: string; name_en: string; category: string; unit: string }>;
    expect(json.map((j) => j.item_code)).toEqual(CATALOG.map((i) => i.item_code));
    for (const item of CATALOG) {
      const row = json.find((j) => j.item_code === item.item_code)!;
      expect([row.name_bm, row.name_en, row.category, row.unit]).toEqual([
        item.name_bm,
        item.name_en,
        item.category,
        item.unit,
      ]);
    }
  });

  it('findMatchingCatalogItem resolves new-item price tags', () => {
    expect(findMatchingCatalogItem(CATALOG, 'Ikan Tenggiri 1kg')?.item_code).toBe('od-ikantenggiri');
    expect(findMatchingCatalogItem(CATALOG, 'Kway Teow Basah')?.item_code).toBe('od-kuetiau');
    expect(findMatchingCatalogItem(CATALOG, 'Dada Ayam')?.item_code).toBe('od-dadaayam');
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
