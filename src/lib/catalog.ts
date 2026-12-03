import type { Item, ItemCategory, Lang } from './types';

/**
 * Staple catalog mapped to OpenDOSM / pasar item codes.
 * The first 27 entries are the original OpenDOSM codes; the remaining 15 add
 * everyday Malaysian wet-market items and realistic pasar pack sizes (papan, ikat, pek, 1kg oil, 10kg rice).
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
  // Extra OpenDOSM staples
  { item_code: 'od-telurgredb2', name_bm: 'Telur Gred A', name_en: 'Telur Gred A', category: 'ayam', unit: '10 pcs' },
  { item_code: 'od-lobakputih', name_bm: 'Lobak Putih', name_en: 'Lobak Putih', category: 'sayur', unit: '1kg' },
  { item_code: 'od-daunketumbar', name_bm: 'Daun Ketumbar', name_en: 'Daun Ketumbar', category: 'sayur', unit: '100g' },
  // v3 everyday wet-market items & real pasar units
  { item_code: 'od-telur30b', name_bm: 'Telur Gred B (1 Papan)', name_en: 'Grade B Eggs (Tray)', category: 'ayam', unit: '30 pcs' },
  { item_code: 'od-ayamkampung', name_bm: 'Ayam Kampung', name_en: 'Free-Range Chicken', category: 'ayam', unit: '1kg' },
  { item_code: 'od-pahaayam', name_bm: 'Paha Ayam', name_en: 'Chicken Drumstick', category: 'ayam', unit: '1kg' },
  { item_code: 'od-ikancencaru', name_bm: 'Ikan Cencaru', name_en: 'Hardtail Scad', category: 'ikan', unit: '1kg' },
  { item_code: 'od-sotong', name_bm: 'Sotong', name_en: 'Squid', category: 'ikan', unit: '1kg' },
  { item_code: 'od-kangkungikat', name_bm: 'Kangkung (Ikat)', name_en: 'Water Spinach (Bunch)', category: 'sayur', unit: '1 ikat' },
  { item_code: 'od-sawiikat', name_bm: 'Sawi (Ikat)', name_en: 'Mustard Greens (Bunch)', category: 'sayur', unit: '1 ikat' },
  { item_code: 'od-taugeh', name_bm: 'Taugeh', name_en: 'Bean Sprouts', category: 'sayur', unit: '500g' },
  { item_code: 'od-kacangpanjang', name_bm: 'Kacang Panjang', name_en: 'Long Beans', category: 'sayur', unit: '1 ikat' },
  { item_code: 'od-pisangberangan', name_bm: 'Pisang Berangan', name_en: 'Berangan Banana', category: 'sayur', unit: '1kg' },
  { item_code: 'od-tauhu', name_bm: 'Tauhu', name_en: 'Firm Tofu', category: 'kering', unit: '1 pek' },
  { item_code: 'od-tempe', name_bm: 'Tempe', name_en: 'Tempeh', category: 'kering', unit: '1 pek' },
  { item_code: 'od-kelapaparut', name_bm: 'Kelapa Parut', name_en: 'Grated Coconut', category: 'kering', unit: '1 biji' },
  { item_code: 'od-minyak1kg', name_bm: 'Minyak Masak Paket', name_en: 'Cooking Oil Packet', category: 'kering', unit: '1kg' },
  { item_code: 'od-beras10kg', name_bm: 'Beras (10kg)', name_en: 'Rice (10kg)', category: 'kering', unit: '10kg' },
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
  { id: 'ikan', label_bm: 'Ikan & Laut', label_en: 'Fish & Seafood' },
  { id: 'sayur', label_bm: 'Sayur & Buah', label_en: 'Veg & Fruit' },
  { id: 'ayam', label_bm: 'Ayam & Telur', label_en: 'Chicken & Eggs' },
  { id: 'kering', label_bm: 'Barang Kering', label_en: 'Dry Goods' },
];

/** Category-level search terms so typing "sayur", "ikan", "ayam", "kering" finds every item in that group. */
export const CATEGORY_SEARCH_TERMS: Record<ItemCategory, string[]> = {
  ikan: ['ikan', 'fish', 'seafood', 'laut', 'makanan laut'],
  sayur: ['sayur', 'sayuran', 'vege', 'vegetable', 'vegetables', 'veggie', 'veg', 'buah', 'fruit', 'ulam', 'herba'],
  ayam: ['ayam', 'chicken', 'poultry', 'daging', 'meat', 'telur', 'egg', 'eggs'],
  kering: ['kering', 'barang kering', 'dry', 'dry goods', 'pantry', 'dapur'],
};

/**
 * Bilingual search aliases keyed by item_code so shoppers can search
 * "chicken", "oil", "eggs", "onion", "fish", "tofu", "papan" in either language.
 */
export const ITEM_SEARCH_ALIASES: Record<string, string[]> = {
  'od-ikankembung': ['mackerel', 'fish', 'ikan'],
  'od-ikansiakap': ['seabass', 'sea bass', 'barramundi', 'fish', 'ikan'],
  'od-ikanselayang': ['sardine', 'scad', 'fish', 'ikan'],
  'od-udangsederhana': ['prawn', 'prawns', 'shrimp', 'seafood'],
  'od-ayamstandard': ['chicken', 'poultry', 'meat'],
  'od-telurgredb': ['egg', 'eggs', 'grade b', 'biji'],
  'od-telurgredb2': ['egg', 'eggs', 'grade a', 'biji'],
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
  'od-telur30b': ['egg', 'eggs', 'tray', 'papan', '30 biji', 'grade b'],
  'od-ayamkampung': ['chicken', 'kampung', 'free range', 'village chicken'],
  'od-pahaayam': ['chicken', 'drumstick', 'thigh', 'leg', 'paha'],
  'od-ikancencaru': ['fish', 'cencaru', 'scad', 'ikan jaket'],
  'od-sotong': ['squid', 'calamari', 'seafood'],
  'od-kangkungikat': ['water spinach', 'kangkung', 'ikat', 'bunch'],
  'od-sawiikat': ['mustard greens', 'choy sum', 'sawi', 'ikat', 'bunch'],
  'od-taugeh': ['bean sprouts', 'sprouts', 'tauge'],
  'od-kacangpanjang': ['long beans', 'yardlong beans', 'beans', 'ikat', 'bunch'],
  'od-pisangberangan': ['banana', 'pisang', 'buah', 'fruit'],
  'od-tauhu': ['tofu', 'bean curd', 'beancurd'],
  'od-tempe': ['tempeh', 'soy'],
  'od-kelapaparut': ['grated coconut', 'coconut', 'kelapa'],
  'od-minyak1kg': ['cooking oil', 'oil packet', 'minyak peket', 'subsidy oil', 'minyak subsidi'],
  'od-beras10kg': ['rice', '10kg rice', 'beras 10kg'],
};

export function matchesItemQuery(
  item: Pick<Item, 'item_code' | 'name_bm' | 'name_en'> & { category?: ItemCategory },
  rawQuery: string,
): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;
  if (item.name_bm.toLowerCase().includes(q) || item.name_en.toLowerCase().includes(q)) {
    return true;
  }
  const aliases = ITEM_SEARCH_ALIASES[item.item_code];
  if (aliases && aliases.some((a) => a.includes(q) || q.includes(a))) {
    return true;
  }
  const category = item.category ?? CATALOG_BY_CODE[item.item_code]?.category;
  if (category) {
    const catTerms = CATEGORY_SEARCH_TERMS[category];
    if (catTerms.some((term) => term === q || term.includes(q) || (q.length >= 4 && q.includes(term)))) {
      return true;
    }
  }
  return false;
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

/**
 * Normalize legacy ambiguous DB units and localize pasar units for BM / EN
 * (e.g. "10 pcs" -> "10 biji" in BM, "30 pcs" -> "1 papan (30 biji)" / "1 tray (30 pcs)").
 */
export function formatItemUnit(
  item: { item_code?: string; unit: string },
  lang: Lang = 'ms',
): string {
  const raw = item.unit.trim();
  if (item.item_code === 'od-minyaksawit' && raw === '5kg / 1kg') {
    return '5kg';
  }
  const lower = raw.toLowerCase();
  if (lower === '10 pcs') return lang === 'ms' ? '10 biji' : '10 pcs';
  if (lower === '30 pcs') return lang === 'ms' ? '1 papan (30 biji)' : '1 tray (30 pcs)';
  if (lower === '1 ikat') return lang === 'ms' ? '1 ikat' : '1 bunch';
  if (lower === '1 pek') return lang === 'ms' ? '1 pek' : '1 pack';
  if (lower === '1 biji') return lang === 'ms' ? '1 biji' : '1 whole';
  return raw;
}
