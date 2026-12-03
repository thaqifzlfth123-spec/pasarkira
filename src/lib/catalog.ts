import type { Item, ItemCategory } from './types';

/**
 * Locked staple catalog, BP §1, mapped to OpenDOSM lookup_item codes.
 * Codes follow the `od-<code>` placeholder format until the exact codes
 * chosen during 26-30 Nov onboarding are substituted on Day 1 (plan Task 3).
 */

const RAW: Array<Omit<Item, 'id'>> = [
  // Proteins
  { item_code: 'od-ikankembung', name_bm: 'Ikan Kembung', name_en: 'Ikan Kembung', category: 'ikan', unit: '1kg' },
  { item_code: 'od-ikansiakap', name_bm: 'Ikan Siakap', name_en: 'Ikan Siakap', category: 'ikan', unit: '1kg' },
  { item_code: 'od-ikanselayang', name_bm: 'Ikan Selayang', name_en: 'Ikan Selayang', category: 'ikan', unit: '1kg' },
  { item_code: 'od-udangsederhana', name_bm: 'Udang Sederhana', name_en: 'Udang Sederhana', category: 'ikan', unit: '1kg' },
  { item_code: 'od-ayamstandard', name_bm: 'Ayam Standard', name_en: 'Ayam Standard', category: 'ayam', unit: '1kg' },
  { item_code: 'od-telurgredb', name_bm: 'Telur Gred B', name_en: 'Telur Gred B', category: 'ayam', unit: '10 pcs' },
  { item_code: 'od-daginglembu', name_bm: 'Daging Lembu', name_en: 'Daging Lembu', category: 'ayam', unit: '1kg' },
  // Vegetables & aromatics
  { item_code: 'od-kangkung', name_bm: 'Kangkung', name_en: 'Kangkung', category: 'sayur', unit: '1kg' },
  { item_code: 'od-sawi', name_bm: 'Sawi', name_en: 'Sawi', category: 'sayur', unit: '1kg' },
  { item_code: 'od-kobisbulat', name_bm: 'Kobis Bulat', name_en: 'Kobis Bulat', category: 'sayur', unit: '1kg' },
  { item_code: 'od-tomato', name_bm: 'Tomato', name_en: 'Tomato', category: 'sayur', unit: '1kg' },
  { item_code: 'od-timun', name_bm: 'Timun', name_en: 'Timun', category: 'sayur', unit: '1kg' },
  { item_code: 'od-chilipadi', name_bm: 'Cili Padi', name_en: 'Cili Padi', category: 'sayur', unit: '100g' },
  { item_code: 'od-cilimerah', name_bm: 'Cili Merah', name_en: 'Cili Merah', category: 'sayur', unit: '1kg' },
  { item_code: 'od-bawangmerah', name_bm: 'Bawang Merah', name_en: 'Bawang Merah', category: 'sayur', unit: '1kg' },
  { item_code: 'od-bawangputih', name_bm: 'Bawang Putih', name_en: 'Bawang Putih', category: 'sayur', unit: '1kg' },
  { item_code: 'od-halia', name_bm: 'Halia', name_en: 'Halia', category: 'sayur', unit: '1kg' },
  { item_code: 'od-kentang', name_bm: 'Kentang', name_en: 'Kentang', category: 'sayur', unit: '1kg' },
  // Dry kitchen staples
  { item_code: 'od-minyaksawit', name_bm: 'Minyak Masak Sawit', name_en: 'Minyak Masak Sawit', category: 'kering', unit: '5kg' },
  { item_code: 'od-beras', name_bm: 'Beras Tempatan/Import', name_en: 'Beras Tempatan/Import', category: 'kering', unit: '5kg' },
  { item_code: 'od-gulapasir', name_bm: 'Gula Pasir', name_en: 'Gula Pasir', category: 'kering', unit: '1kg' },
  { item_code: 'od-tepunggandum', name_bm: 'Tepung Gandum', name_en: 'Tepung Gandum', category: 'kering', unit: '1kg' },
  { item_code: 'od-santan', name_bm: 'Santan Kotak', name_en: 'Santan Kotak', category: 'kering', unit: '200ml' },
  { item_code: 'od-ikanbilis', name_bm: 'Ikan Bilis', name_en: 'Ikan Bilis', category: 'kering', unit: '100g' },
  // Extra staples to hit the 25-30 range with basket staples parents buy weekly
  { item_code: 'od-telurgredb2', name_bm: 'Telur Gred A', name_en: 'Telur Gred A', category: 'ayam', unit: '10 pcs' },
  { item_code: 'od-lobakputih', name_bm: 'Lobak Putih', name_en: 'Lobak Putih', category: 'sayur', unit: '1kg' },
  { item_code: 'od-daunketumbar', name_bm: 'Daun Ketumbar', name_en: 'Daun Ketumbar', category: 'sayur', unit: '100g' },
];

export const CATALOG: Item[] = RAW.map((r, i) => ({ ...r, id: `itm-${i + 1}` }));

export const CATALOG_BY_ID: Record<string, Item> = Object.fromEntries(
  CATALOG.map((item) => [item.id, item]),
);

/** catalog id -> stable item_code (the DB join key). */
export const itemCodeById: Record<string, string> = Object.fromEntries(
  CATALOG.map((item) => [item.id, item.item_code]),
);

/** item_code -> full catalog entry. */
export const CATALOG_BY_CODE: Record<string, Item> = Object.fromEntries(
  CATALOG.map((item) => [item.item_code, item]),
);

export const CATEGORIES: Array<{ id: ItemCategory; label_bm: string; label_en: string }> = [
  { id: 'ikan', label_bm: 'Ikan', label_en: 'Fish' },
  { id: 'sayur', label_bm: 'Sayur', label_en: 'Vegetables' },
  { id: 'ayam', label_bm: 'Ayam & Telur', label_en: 'Chicken & Eggs' },
  { id: 'kering', label_bm: 'Barang Kering', label_en: 'Dry Goods' },
];

/**
 * Bilingual search aliases keyed by item_code so English shoppers can search
 * "chicken", "oil", "eggs", "onion", "fish" even when DB rows store Malay names.
 */
export const ITEM_SEARCH_ALIASES: Record<string, string[]> = {
  'od-ikankembung': ['mackerel', 'fish', 'ikan'],
  'od-ikansiakap': ['seabass', 'sea bass', 'barramundi', 'fish', 'ikan'],
  'od-ikanselayang': ['sardine', 'scad', 'fish', 'ikan'],
  'od-udangsederhana': ['prawn', 'prawns', 'shrimp', 'seafood'],
  'od-ayamstandard': ['chicken', 'poultry', 'meat'],
  'od-telurgredb': ['egg', 'eggs', 'grade b'],
  'od-telurgredb2': ['egg', 'eggs', 'grade a'],
  'od-daginglembu': ['beef', 'meat'],
  'od-kangkung': ['water spinach', 'morning glory', 'spinach', 'vege', 'vegetable', 'veggie'],
  'od-sawi': ['mustard greens', 'choy sum', 'greens', 'vege', 'vegetable', 'veggie'],
  'od-kobisbulat': ['cabbage', 'round cabbage', 'vege', 'vegetable'],
  'od-tomato': ['tomatoes', 'vege', 'vegetable'],
  'od-timun': ['cucumber', 'vege', 'vegetable'],
  'od-chilipadi': ['chilli', 'chili', 'bird eye chili', 'spicy'],
  'od-cilimerah': ['red chilli', 'red chili', 'chilli', 'chili'],
  'od-bawangmerah': ['red onion', 'shallot', 'shallots', 'onion', 'onions'],
  'od-bawangputih': ['garlic', 'onion'],
  'od-halia': ['ginger'],
  'od-kentang': ['potato', 'potatoes'],
  'od-minyaksawit': ['cooking oil', 'palm oil', 'oil'],
  'od-beras': ['rice', 'white rice', 'local rice'],
  'od-gulapasir': ['sugar', 'white sugar'],
  'od-tepunggandum': ['flour', 'wheat flour'],
  'od-santan': ['coconut milk', 'coconut cream'],
  'od-ikanbilis': ['anchovies', 'anchovy', 'dried fish'],
  'od-lobakputih': ['radish', 'white radish', 'daikon', 'vege', 'vegetable'],
  'od-daunketumbar': ['coriander', 'cilantro', 'herb'],
};

export function matchesItemQuery(
  item: Pick<Item, 'item_code' | 'name_bm' | 'name_en'>,
  rawQuery: string,
): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;
  if (item.name_bm.toLowerCase().includes(q) || item.name_en.toLowerCase().includes(q)) {
    return true;
  }
  const aliases = ITEM_SEARCH_ALIASES[item.item_code];
  return aliases ? aliases.some((a) => a.includes(q) || q.includes(a)) : false;
}

/**
 * Resolve an AI-scanned price tag label (e.g. "Ayam Standard 1kg", "Fresh Chicken",
 * "Telur Gred A") to the best-matching catalog item, preferring longest exact/phrase match.
 */
export function findMatchingCatalogItem<
  T extends Pick<Item, 'item_code' | 'name_bm' | 'name_en'>,
>(items: T[], rawLabel: string): T | null {
  const label = rawLabel.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!label) return null;

  let bestItem: T | null = null;
  let bestScore = 0;

  for (const item of items) {
    const terms = [
      item.name_bm.toLowerCase(),
      item.name_en.toLowerCase(),
      ...(ITEM_SEARCH_ALIASES[item.item_code] ?? []),
    ];

    for (const term of terms) {
      if (!term) continue;
      let score = 0;
      if (label === term) {
        score = 1000 + term.length;
      } else if (label.includes(term)) {
        score = 100 + term.length;
      } else if (term.includes(label) && label.length >= 3) {
        score = 50 + label.length;
      }
      if (score > bestScore) {
        bestScore = score;
        bestItem = item;
      }
    }
  }

  return bestItem;
}

/** Normalize legacy ambiguous DB units like "5kg / 1kg" for cooking oil. */
export function formatItemUnit(item: { item_code?: string; unit: string }): string {
  if (item.item_code === 'od-minyaksawit' && item.unit.trim() === '5kg / 1kg') {
    return '5kg';
  }
  return item.unit;
}
