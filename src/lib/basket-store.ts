import type { Lang } from './types';

const BASKET_KEY = 'pasarkira_basket_v1';
const LANG_KEY = 'pasarkira_lang';

export interface BasketEntry {
  item_id: string;
  qty: number;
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

export function saveBasket(basket: BasketEntry[]): void {
  localStorage.setItem(BASKET_KEY, JSON.stringify(basket.filter(isEntry)));
}

export function loadLang(): Lang {
  const raw = localStorage.getItem(LANG_KEY);
  return raw === 'en' ? 'en' : 'ms';
}

export function saveLang(lang: Lang): void {
  localStorage.setItem(LANG_KEY, lang);
}
