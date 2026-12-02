import type { Lang } from './types';

const BASKET_KEY = 'pasarkira_basket_v1';
const LANG_KEY = 'pasarkira_lang';
const LANG_EVENT = 'pasarkira:lang';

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
  if (typeof window !== 'undefined') {
    document.documentElement.lang = lang;
    window.dispatchEvent(new CustomEvent<Lang>(LANG_EVENT, { detail: lang }));
  }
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
