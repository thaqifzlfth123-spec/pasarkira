import type { Item, ItemCategory } from './types';

/**
 * item_codes that have a dedicated vector icon in public/items/.
 * Every catalog item should appear here; the category fallback
 * (`/items/_category-<category>.svg`) covers anything new or missing.
 */
export const ITEM_ICON_CODES: ReadonlySet<string> = new Set<string>([
  'od-ikankembung',
  'od-ikansiakap',
  'od-ikanselayang',
  'od-udangsederhana',
  'od-ayamstandard',
  'od-telurgredb',
  'od-telurgredb2',
  'od-daginglembu',
  'od-kangkung',
  'od-sawi',
  'od-kobisbulat',
  'od-tomato',
  'od-timun',
  'od-chilipadi',
  'od-cilimerah',
  'od-bawangmerah',
  'od-bawangputih',
  'od-halia',
  'od-kentang',
  'od-minyaksawit',
  'od-beras',
  'od-gulapasir',
  'od-tepunggandum',
  'od-santan',
  'od-ikanbilis',
  'od-lobakputih',
  'od-daunketumbar',
  // v3 pasar staples
  'od-telur30b',
  'od-ayamkampung',
  'od-pahaayam',
  'od-ikancencaru',
  'od-sotong',
  'od-kangkungikat',
  'od-sawiikat',
  'od-taugeh',
  'od-kacangpanjang',
  'od-pisangberangan',
  'od-tauhu',
  'od-tempe',
  'od-kelapaparut',
  'od-minyak1kg',
  'od-beras10kg',
]);

/** Path of the flat category fallback icon. */
export function categoryIconSrc(category: ItemCategory): string {
  return `/items/_category-${category}.svg`;
}

/** Per-item icon path when available, otherwise the category fallback. */
export function itemIconSrc(item: Pick<Item, 'item_code' | 'category'>): string {
  return ITEM_ICON_CODES.has(item.item_code)
    ? `/items/${item.item_code}.svg`
    : categoryIconSrc(item.category);
}
