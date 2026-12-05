import type { Lang } from './types';
import type { I18nKey } from './i18n';

const BASKET_KEY = 'pasarkira_basket_v1';
const BASKET_EVENT = 'pasarkira:basket';
const LANG_KEY = 'pasarkira_lang';
const LANG_EVENT = 'pasarkira:lang';
const TEXT_SCALE_KEY = 'pasarkira_text_scale';
const TEXT_SCALE_EVENT = 'pasarkira:text-scale';
export const SYNC_DIRTY_EVENT = 'pasarkira:sync-dirty';

export type ChangeSource = 'local' | 'remote';
export type TextScale = 'normal' | 'large';

function notifySyncDirty(source: ChangeSource): void {
  if (source === 'local' && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SYNC_DIRTY_EVENT));
  }
}

export const DEFAULT_BASKET_CODES = [
  'od-ikankembung',
  'od-ayamstandard',
  'od-telurgredb',
  'od-kangkung',
  'od-sawi',
  'od-beras',
] as const;

export interface BasketEntry {
  item_id: string;
  qty: number;
}

export type BasketPresetId = 'family_weekly' | 'bujang';

export interface BasketPreset {
  id: BasketPresetId;
  /** i18n keys for the bilingual pill label and one-line description. */
  labelKey: I18nKey;
  descKey: I18nKey;
  codes: readonly string[];
}

/** 1-tap Malaysian meal & household baskets, mapped by stable catalog item_code. */
export const BASKET_PRESETS: readonly BasketPreset[] = [
  {
    id: 'family_weekly',
    labelKey: 'presetFamilyWeekly',
    descKey: 'presetFamilyWeeklyDesc',
    codes: [
      'od-ayamstandard',
      'od-ikankembung',
      'od-telur30b',
      'od-kangkungikat',
      'od-sawiikat',
      'od-bawangmerah',
      'od-bawangputih',
      'od-beras10kg',
      'od-minyaksawit',
    ],
  },
  {
    id: 'bujang',
    labelKey: 'presetBujang',
    descKey: 'presetBujangDesc',
    codes: [
      'od-pahaayam',
      'od-telurgredb',
      'od-tauhu',
      'od-tempe',
      'od-sawiikat',
      'od-minyak1kg',
      'od-beras',
    ],
  },
];

/** Preset codes -> basket entries (qty 1); codes missing from the DB are skipped. */
export function presetToBasket(
  preset: Pick<BasketPreset, 'codes'>,
  idByCode: Record<string, string>,
): BasketEntry[] {
  const seen = new Set<string>();
  const out: BasketEntry[] = [];
  for (const code of preset.codes) {
    const id = idByCode[code];
    if (id && !seen.has(id)) {
      seen.add(id);
      out.push({ item_id: id, qty: 1 });
    }
  }
  return out;
}

/** Add new items to the basket; items already in it keep their quantity. */
export function mergeBaskets(current: BasketEntry[], additions: BasketEntry[]): BasketEntry[] {
  const have = new Set(current.map((b) => b.item_id));
  return [...current, ...additions.filter((a) => !have.has(a.item_id))];
}

/**
 * Swap one basket item for another in place, keeping its quantity. If the
 * replacement is already in the basket, quantities are combined (max 99).
 */
export function replaceBasketItem(basket: BasketEntry[], fromId: string, toId: string): BasketEntry[] {
  const from = basket.find((b) => b.item_id === fromId);
  if (!from || fromId === toId) return basket;
  const existing = basket.find((b) => b.item_id === toId);
  if (existing) {
    return basket
      .filter((b) => b.item_id !== fromId)
      .map((b) => (b.item_id === toId ? { ...b, qty: Math.min(99, b.qty + from.qty) } : b));
  }
  return basket.map((b) => (b.item_id === fromId ? { item_id: toId, qty: from.qty } : b));
}

function isEntry(v: unknown): v is BasketEntry {
  return (
    typeof v === 'object' &&
    v !== null &&
    typeof (v as BasketEntry).item_id === 'string' &&
    (v as BasketEntry).item_id !== '' &&
    Number.isInteger((v as BasketEntry).qty) &&
    (v as BasketEntry).qty > 0 &&
    (v as BasketEntry).qty <= 99
  );
}

export function loadBasket(): BasketEntry[] {
  try {
    const raw = localStorage.getItem(BASKET_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isEntry);
  } catch {
    return [];
  }
}

export function saveBasket(basket: BasketEntry[], source: ChangeSource = 'local'): void {
  const cleaned = basket.filter(isEntry);
  localStorage.setItem(BASKET_KEY, JSON.stringify(cleaned));
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<BasketEntry[]>(BASKET_EVENT, { detail: cleaned }));
  }
  notifySyncDirty(source);
}

export function subscribeBasket(callback: (basket: BasketEntry[]) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onCustom = (e: Event) => callback((e as CustomEvent<BasketEntry[]>).detail);
  const onStorage = (e: StorageEvent) => {
    if (e.key === BASKET_KEY) callback(loadBasket());
  };
  window.addEventListener(BASKET_EVENT, onCustom);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(BASKET_EVENT, onCustom);
    window.removeEventListener('storage', onStorage);
  };
}

export function loadLang(): Lang {
  const raw = localStorage.getItem(LANG_KEY);
  return raw === 'en' ? 'en' : 'ms';
}

export function saveLang(lang: Lang, source: ChangeSource = 'local'): void {
  localStorage.setItem(LANG_KEY, lang);
  if (typeof window !== 'undefined') {
    document.documentElement.lang = lang;
    window.dispatchEvent(new CustomEvent<Lang>(LANG_EVENT, { detail: lang }));
  }
  notifySyncDirty(source);
}

export function subscribeLang(callback: (lang: Lang) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onCustom = (e: Event) => {
    const next = (e as CustomEvent<Lang>).detail;
    callback(next === 'en' ? 'en' : 'ms');
  };
  const onStorage = (e: StorageEvent) => {
    if (e.key === LANG_KEY) callback(loadLang());
  };
  window.addEventListener(LANG_EVENT, onCustom);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(LANG_EVENT, onCustom);
    window.removeEventListener('storage', onStorage);
  };
}

export function loadTextScale(): TextScale {
  if (typeof localStorage === 'undefined') return 'normal';
  return localStorage.getItem(TEXT_SCALE_KEY) === 'large' ? 'large' : 'normal';
}

export function applyTextScale(scale: TextScale): void {
  if (typeof document === 'undefined') return;
  if (scale === 'large') {
    document.documentElement.dataset.textScale = 'large';
  } else {
    delete document.documentElement.dataset.textScale;
  }
}

export function saveTextScale(scale: TextScale, source: ChangeSource = 'local'): void {
  localStorage.setItem(TEXT_SCALE_KEY, scale);
  applyTextScale(scale);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<TextScale>(TEXT_SCALE_EVENT, { detail: scale }));
  }
  notifySyncDirty(source);
}

export function subscribeTextScale(callback: (scale: TextScale) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onCustom = (e: Event) => {
    const next = (e as CustomEvent<TextScale>).detail;
    callback(next === 'large' ? 'large' : 'normal');
  };
  const onStorage = (e: StorageEvent) => {
    if (e.key === TEXT_SCALE_KEY) {
      const next = loadTextScale();
      applyTextScale(next);
      callback(next);
    }
  };
  window.addEventListener(TEXT_SCALE_EVENT, onCustom);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(TEXT_SCALE_EVENT, onCustom);
    window.removeEventListener('storage', onStorage);
  };
}
