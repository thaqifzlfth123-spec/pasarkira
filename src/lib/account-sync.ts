import type { BasketEntry, TextScale } from './basket-store';
import { sanitizeHistoryList } from './basket-history';
import type { BasketHistoryEntry, Lang } from './types';

export function sanitizeFavourites(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  return Array.from(
    new Set(
      input
        .filter((v): v is string => typeof v === 'string' && v.trim() !== '' && v.length <= 128)
        .map((v) => v.trim()),
    ),
  ).slice(0, 200);
}

export function sanitizeBasket(input: unknown): BasketEntry[] {
  if (!Array.isArray(input)) return [];
  const byId = new Map<string, number>();
  for (const row of input) {
    if (typeof row !== 'object' || row === null) continue;
    const itemId = (row as { item_id?: unknown }).item_id;
    const qty = (row as { qty?: unknown }).qty;
    if (typeof itemId !== 'string' || itemId.trim() === '' || itemId.length > 128) continue;
    if (typeof qty !== 'number' || !Number.isInteger(qty) || qty <= 0 || qty > 99) continue;
    byId.set(itemId.trim(), qty);
  }
  return Array.from(byId.entries())
    .slice(0, 100)
    .map(([item_id, qty]) => ({ item_id, qty }));
}

export function sanitizeLang(input: unknown): Lang {
  return input === 'en' ? 'en' : 'ms';
}

export function sanitizeTextScale(input: unknown): TextScale {
  return input === 'large' ? 'large' : 'normal';
}

export function mergeFavourites(remote: string[], local: string[]): string[] {
  return Array.from(new Set([...sanitizeFavourites(remote), ...sanitizeFavourites(local)])).slice(
    0,
    200,
  );
}

export function mergeBaskets(remote: BasketEntry[], local: BasketEntry[]): BasketEntry[] {
  const cleanRemote = sanitizeBasket(remote);
  const cleanLocal = sanitizeBasket(local);
  if (cleanRemote.length === 0) return cleanLocal;
  if (cleanLocal.length === 0) return cleanRemote;

  const merged = new Map<string, number>();
  for (const entry of cleanRemote) {
    merged.set(entry.item_id, entry.qty);
  }
  for (const entry of cleanLocal) {
    const prev = merged.get(entry.item_id) ?? 0;
    merged.set(entry.item_id, Math.min(99, Math.max(prev, entry.qty)));
  }
  return Array.from(merged.entries())
    .slice(0, 100)
    .map(([item_id, qty]) => ({ item_id, qty }));
}

export function sanitizeBasketHistory(input: unknown): BasketHistoryEntry[] {
  return sanitizeHistoryList(input);
}

export function mergeBasketHistory(
  remote: BasketHistoryEntry[],
  local: BasketHistoryEntry[],
): BasketHistoryEntry[] {
  return sanitizeHistoryList([...sanitizeHistoryList(remote), ...sanitizeHistoryList(local)]);
}

export function mergeClientHashes(existing: unknown, candidate: unknown): string[] {
  const list = Array.isArray(existing)
    ? existing.filter((v): v is string => typeof v === 'string' && v.trim() !== '')
    : [];
  const next = new Set(list.map((v) => v.trim()));
  if (typeof candidate === 'string' && candidate.trim() !== '' && candidate.length <= 128) {
    next.add(candidate.trim());
  }
  return Array.from(next).slice(0, 20);
}
