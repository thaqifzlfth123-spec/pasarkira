import type { Item, ItemCategory, Lang } from './types';

/**
 * Staple catalog mapped to OpenDOSM / pasar item codes.
 * The first 27 entries are the original OpenDOSM codes; the next 15 (v3) add
 * everyday Malaysian wet-market items and realistic pasar pack sizes (papan, ikat, pek, 1kg oil, 10kg rice).
 * The final 44 (v5, supabase/migration-v5-pasar-items.sql) add chicken cuts, offal, mutton,
 * local fish & shellfish, ulam, herbs & aromatics, citrus, fresh santan, tofu and wet noodles.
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
  // v5 everyday Klang Valley wet-market items
  // Ayam, daging & telur
  { item_code: 'od-dadaayam', name_bm: 'Dada Ayam', name_en: 'Chicken Breast', category: 'ayam', unit: '1kg' },
  { item_code: 'od-kepakayam', name_bm: 'Kepak Ayam', name_en: 'Chicken Wings', category: 'ayam', unit: '1kg' },
  { item_code: 'od-kakiayam', name_bm: 'Kaki Ayam', name_en: 'Chicken Feet', category: 'ayam', unit: '1kg' },
  { item_code: 'od-hatipedal', name_bm: 'Hati & Pedal Ayam', name_en: 'Chicken Liver & Gizzard', category: 'ayam', unit: '500g' },
  { item_code: 'od-dagingkisar', name_bm: 'Daging Kisar', name_en: 'Minced Beef', category: 'ayam', unit: '500g' },
  { item_code: 'od-tulanglembu', name_bm: 'Tulang Lembu', name_en: 'Beef Bones', category: 'ayam', unit: '1kg' },
  { item_code: 'od-dagingkambing', name_bm: 'Daging Kambing', name_en: 'Mutton', category: 'ayam', unit: '1kg' },
  { item_code: 'od-telurmasin', name_bm: 'Telur Masin', name_en: 'Salted Eggs', category: 'ayam', unit: '4 pcs' },
  { item_code: 'od-telurpuyuh', name_bm: 'Telur Puyuh', name_en: 'Quail Eggs', category: 'ayam', unit: '15 pcs' },
  // Ikan & makanan laut
  { item_code: 'od-ikanselar', name_bm: 'Ikan Selar', name_en: 'Yellowtail Scad', category: 'ikan', unit: '1kg' },
  { item_code: 'od-ikankeli', name_bm: 'Ikan Keli', name_en: 'Catfish', category: 'ikan', unit: '1kg' },
  { item_code: 'od-ikanpatin', name_bm: 'Ikan Patin', name_en: 'Silver Catfish', category: 'ikan', unit: '1kg' },
  { item_code: 'od-ikantilapia', name_bm: 'Ikan Tilapia', name_en: 'Tilapia', category: 'ikan', unit: '1kg' },
  { item_code: 'od-ikantenggiri', name_bm: 'Ikan Tenggiri', name_en: 'Spanish Mackerel', category: 'ikan', unit: '1kg' },
  { item_code: 'od-ikanmerah', name_bm: 'Ikan Merah', name_en: 'Red Snapper', category: 'ikan', unit: '1kg' },
  { item_code: 'od-kerang', name_bm: 'Kerang', name_en: 'Blood Cockles', category: 'ikan', unit: '1kg' },
  { item_code: 'od-lala', name_bm: 'Lala / Kepah', name_en: 'Clams', category: 'ikan', unit: '1kg' },
  { item_code: 'od-ketam', name_bm: 'Ketam Bunga', name_en: 'Flower Crab', category: 'ikan', unit: '1kg' },
  // Sayur, ulam, perencah & herba segar
  { item_code: 'od-bayam', name_bm: 'Bayam', name_en: 'Spinach', category: 'sayur', unit: '1 ikat' },
  { item_code: 'od-kobisbunga', name_bm: 'Kubis Bunga', name_en: 'Cauliflower', category: 'sayur', unit: '1kg' },
  { item_code: 'od-brokoli', name_bm: 'Brokoli', name_en: 'Broccoli', category: 'sayur', unit: '1 biji' },
  { item_code: 'od-kacangbuncis', name_bm: 'Kacang Buncis', name_en: 'French Beans', category: 'sayur', unit: '500g' },
  { item_code: 'od-bendi', name_bm: 'Bendi', name_en: 'Okra', category: 'sayur', unit: '500g' },
  { item_code: 'od-terung', name_bm: 'Terung', name_en: 'Eggplant', category: 'sayur', unit: '1kg' },
  { item_code: 'od-lobakmerah', name_bm: 'Lobak Merah', name_en: 'Carrot', category: 'sayur', unit: '1kg' },
  { item_code: 'od-daunsup', name_bm: 'Daun Sup & Daun Bawang', name_en: 'Celery & Spring Onion', category: 'sayur', unit: '1 ikat' },
  { item_code: 'od-daunpudina', name_bm: 'Daun Pudina', name_en: 'Mint Leaves', category: 'sayur', unit: '1 ikat' },
  { item_code: 'od-ulamraja', name_bm: 'Ulam Raja', name_en: 'Ulam Raja', category: 'sayur', unit: '1 ikat' },
  { item_code: 'od-petai', name_bm: 'Petai', name_en: 'Stink Beans', category: 'sayur', unit: '1 ikat' },
  { item_code: 'od-bawangbesar', name_bm: 'Bawang Besar', name_en: 'Large Onion', category: 'sayur', unit: '1kg' },
  { item_code: 'od-lengkuas', name_bm: 'Lengkuas', name_en: 'Galangal', category: 'sayur', unit: '500g' },
  { item_code: 'od-kunyithidup', name_bm: 'Kunyit Hidup', name_en: 'Fresh Turmeric', category: 'sayur', unit: '250g' },
  { item_code: 'od-serai', name_bm: 'Serai', name_en: 'Lemongrass', category: 'sayur', unit: '1 ikat' },
  { item_code: 'od-cilihijau', name_bm: 'Cili Hijau', name_en: 'Green Chili', category: 'sayur', unit: '500g' },
  { item_code: 'od-limaunipis', name_bm: 'Limau Nipis', name_en: 'Lime', category: 'sayur', unit: '500g' },
  { item_code: 'od-limaukasturi', name_bm: 'Limau Kasturi', name_en: 'Calamansi Lime', category: 'sayur', unit: '500g' },
  { item_code: 'od-daunpandan', name_bm: 'Daun Pandan', name_en: 'Pandan Leaves', category: 'sayur', unit: '1 ikat' },
  { item_code: 'od-daunlimaupurut', name_bm: 'Daun Limau Purut', name_en: 'Kaffir Lime Leaves', category: 'sayur', unit: '1 pek' },
  { item_code: 'od-daunkari', name_bm: 'Daun Kari', name_en: 'Curry Leaves', category: 'sayur', unit: '1 ikat' },
  // Bahan basah lain & santan
  { item_code: 'od-santansegar', name_bm: 'Santan Segar', name_en: 'Fresh Coconut Milk', category: 'kering', unit: '500g' },
  { item_code: 'od-tauhulembut', name_bm: 'Tauhu Lembut', name_en: 'Egg Tofu', category: 'kering', unit: '1 tiub' },
  { item_code: 'od-tauhupok', name_bm: 'Tauhu Pok', name_en: 'Fried Tofu Puffs', category: 'kering', unit: '1 pek' },
  { item_code: 'od-mikuning', name_bm: 'Mi Kuning', name_en: 'Yellow Noodles', category: 'kering', unit: '1 pek' },
  { item_code: 'od-kuetiau', name_bm: 'Kuetiau Basah', name_en: 'Flat Rice Noodles', category: 'kering', unit: '1 pek' },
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
  // v5 everyday wet-market items. Keep aliases >= 4 letters: a query that
  // contains an alias also matches (so "mi" would wrongly match "minyak").
  'od-dadaayam': ['chicken breast', 'breast', 'isi ayam', 'chicken fillet', 'fillet', 'dada'],
  'od-kepakayam': ['chicken wings', 'wings', 'wing', 'kepak', 'mid wing'],
  'od-kakiayam': ['chicken feet', 'feet', 'ceker', 'kaki ayam'],
  'od-hatipedal': ['liver', 'gizzard', 'hati ayam', 'pedal', 'offal', 'perut ayam'],
  'od-dagingkisar': ['minced beef', 'mince', 'ground beef', 'daging cincang', 'kisar'],
  'od-tulanglembu': ['beef bones', 'bones', 'tulang', 'sup tulang', 'soup bones'],
  'od-dagingkambing': ['mutton', 'lamb', 'goat', 'kambing'],
  'od-telurmasin': ['salted egg', 'salted eggs', 'telur itik masin', 'duck egg'],
  'od-telurpuyuh': ['quail egg', 'quail eggs', 'puyuh'],
  'od-ikanselar': ['yellowtail scad', 'selar kuning', 'selar', 'scad', 'fish'],
  'od-ikankeli': ['catfish', 'keli', 'fish'],
  'od-ikanpatin': ['silver catfish', 'pangasius', 'patin', 'catfish', 'fish'],
  'od-ikantilapia': ['tilapia', 'ikan nila', 'nila', 'fish'],
  'od-ikantenggiri': ['spanish mackerel', 'king mackerel', 'tenggiri', 'mackerel', 'fish'],
  'od-ikanmerah': ['red snapper', 'snapper', 'jenahak', 'fish'],
  'od-kerang': ['cockles', 'blood cockles', 'cockle', 'shellfish', 'seafood'],
  'od-lala': ['clams', 'clam', 'kepah', 'shellfish', 'seafood'],
  'od-ketam': ['crab', 'flower crab', 'blue crab', 'seafood'],
  'od-bayam': ['spinach', 'amaranth', 'bayam merah', 'bayam hijau', 'vege', 'vegetable'],
  'od-kobisbunga': ['cauliflower', 'kobis bunga', 'vege', 'vegetable'],
  'od-brokoli': ['broccoli', 'brocoli', 'vege', 'vegetable'],
  'od-kacangbuncis': ['french beans', 'green beans', 'buncis', 'beans'],
  'od-bendi': ['okra', 'lady finger', 'ladies fingers', 'ladyfinger'],
  'od-terung': ['eggplant', 'brinjal', 'aubergine', 'terung ungu'],
  'od-lobakmerah': ['carrot', 'carrots'],
  'od-daunsup': ['celery', 'spring onion', 'scallion', 'daun bawang', 'herb'],
  'od-daunpudina': ['mint', 'mint leaves', 'pudina', 'herb'],
  'od-ulamraja': ['ulam', 'cosmos', 'herb'],
  'od-petai': ['stink beans', 'stinky beans', 'bitter bean', 'parkia'],
  'od-bawangbesar': ['onion', 'onions', 'big onion', 'holland onion', 'bawang holland'],
  'od-lengkuas': ['galangal', 'blue ginger'],
  'od-kunyithidup': ['turmeric', 'fresh turmeric', 'kunyit'],
  'od-serai': ['lemongrass', 'lemon grass'],
  'od-cilihijau': ['green chilli', 'green chili', 'chilli', 'chili'],
  'od-limaunipis': ['lime', 'limes'],
  'od-limaukasturi': ['calamansi', 'kasturi', 'small lime', 'lime'],
  'od-daunpandan': ['pandan', 'screwpine', 'pandan leaves'],
  'od-daunlimaupurut': ['kaffir lime', 'kaffir lime leaves', 'lime leaves', 'limau purut', 'purut'],
  'od-daunkari': ['curry leaves', 'curry leaf'],
  'od-santansegar': ['fresh coconut milk', 'santan perah', 'coconut milk', 'santan'],
  'od-tauhulembut': ['egg tofu', 'silken tofu', 'japanese tofu', 'tauhu telur', 'tofu'],
  'od-tauhupok': ['tofu puff', 'tofu puffs', 'fried tofu', 'tau pok', 'tofu'],
  'od-mikuning': ['yellow noodles', 'mee kuning', 'hokkien mee', 'noodles'],
  'od-kuetiau': ['kway teow', 'kuey teow', 'flat noodles', 'rice noodles', 'noodles'],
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
  if (lower === '30 pcs') return lang === 'ms' ? '1 papan (30 biji)' : '1 tray (30 pcs)';
  const pcs = lower.match(/^(\d+) pcs$/);
  if (pcs) return lang === 'ms' ? `${pcs[1]} biji` : `${pcs[1]} pcs`;
  if (lower === '1 tiub') return lang === 'ms' ? '1 tiub' : '1 tube';
  if (lower === '1 ikat') return lang === 'ms' ? '1 ikat' : '1 bunch';
  if (lower === '1 pek') return lang === 'ms' ? '1 pek' : '1 pack';
  if (lower === '1 biji') return lang === 'ms' ? '1 biji' : '1 whole';
  return raw;
}
