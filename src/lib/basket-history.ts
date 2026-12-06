import { SYNC_DIRTY_EVENT, type BasketEntry, type ChangeSource } from './basket-store';
import type { BasketHistoryEntry } from './types';

const HISTORY_KEY = 'pasarkira_basket_history_v1';
const HISTORY_EVENT = 'pasarkira:basket-history';
const MAX_HISTORY = 20;

function isValidBasketItem(v: unknown): v is BasketEntry {
  return (
    typeof v === 'object' &&
    v !== null &&
    typeof (v as BasketEntry).item_id === 'string' &&
    (v as BasketEntry).item_id.trim() !== '' &&
    Number.isInteger((v as BasketEntry).qty) &&
    (v as BasketEntry).qty > 0 &&
    (v as BasketEntry).qty <= 99
  );
}

export function sanitizeHistoryList(input: unknown): BasketHistoryEntry[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const out: BasketHistoryEntry[] = [];
  for (const row of input) {
    if (typeof row !== 'object' || row === null) continue;
    const r = row as Record<string, unknown>;
    const id = typeof r.id === 'string' ? r.id.trim().slice(0, 80) : '';
    const savedAt = typeof r.savedAt === 'string' ? r.savedAt.trim() : '';
    const items = Array.isArray(r.items) ? r.items.filter(isValidBasketItem) : [];
    if (!id || !savedAt || Number.isNaN(Date.parse(savedAt)) || items.length === 0) continue;
    if (seen.has(id)) continue;
    seen.add(id);

    const bestMarketName =
      typeof r.bestMarketName === 'string' && r.bestMarketName.trim() !== ''
        ? r.bestMarketName.trim().slice(0, 120)
        : null;
    const bestTotalRm =
      typeof r.bestTotalRm === 'number' && Number.isFinite(r.bestTotalRm) && r.bestTotalRm >= 0
        ? Math.round(r.bestTotalRm * 100) / 100
        : null;

    out.push({
      id,
      savedAt,
      items: items.map((i) => ({ item_id: i.item_id.trim(), qty: i.qty })),
      bestMarketName,
      bestTotalRm,
    });
  }
  return out
    .sort((a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime())
    .slice(0, MAX_HISTORY);
}

export function loadBasketHistory(): BasketHistoryEntry[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    return sanitizeHistoryList(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function saveBasketHistory(
  entries: BasketHistoryEntry[],
  source: ChangeSource = 'local',
): BasketHistoryEntry[] {
  const cleaned = sanitizeHistoryList(entries);
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(cleaned));
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<BasketHistoryEntry[]>(HISTORY_EVENT, { detail: cleaned }));
    if (source === 'local') {
      window.dispatchEvent(new CustomEvent(SYNC_DIRTY_EVENT));
    }
  }
  return cleaned;
}

export function addBasketHistoryEntry(input: {
  items: BasketEntry[];
  bestMarketName?: string | null;
  bestTotalRm?: number | null;
}): BasketHistoryEntry[] {
  const items = input.items.filter(isValidBasketItem);
  if (items.length === 0) return loadBasketHistory();
  const entry: BasketHistoryEntry = {
    id: `bh-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    savedAt: new Date().toISOString(),
    items: items.map((i) => ({ item_id: i.item_id, qty: i.qty })),
    bestMarketName: input.bestMarketName ?? null,
    bestTotalRm:
      typeof input.bestTotalRm === 'number' && Number.isFinite(input.bestTotalRm)
        ? Math.round(input.bestTotalRm * 100) / 100
        : null,
  };
  return saveBasketHistory([entry, ...loadBasketHistory()], 'local');
}

export function deleteBasketHistoryEntry(id: string): BasketHistoryEntry[] {
  return saveBasketHistory(
    loadBasketHistory().filter((e) => e.id !== id),
    'local',
  );
}

export function subscribeBasketHistory(
  callback: (entries: BasketHistoryEntry[]) => void,
): () => void {
  if (typeof window === 'undefined') return () => {};
  const onCustom = (e: Event) => callback((e as CustomEvent<BasketHistoryEntry[]>).detail);
  const onStorage = (e: StorageEvent) => {
    if (e.key === HISTORY_KEY) callback(loadBasketHistory());
  };
  window.addEventListener(HISTORY_EVENT, onCustom);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(HISTORY_EVENT, onCustom);
    window.removeEventListener('storage', onStorage);
  };
}
