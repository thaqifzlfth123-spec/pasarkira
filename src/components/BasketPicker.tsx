'use client';

import { useState } from 'react';
import { Search, Plus, Minus, Trash2 } from 'lucide-react';
import type { Item, Lang } from '@/lib/types';
import { t } from '@/lib/i18n';
import type { BasketEntry } from '@/lib/basket-store';
import { ItemIcon } from './ItemIcon';

interface Props {
  lang: Lang;
  basket: BasketEntry[];
  allItems: Item[];
  onChange: (basket: BasketEntry[]) => void;
}

/**
 * Editable basket (design doc §03): compact quantity controls, searchable
 * add-item selection, device-local persistence handled by the parent.
 */
export function BasketPicker({ lang, basket, allItems, onChange }: Props) {
  const [query, setQuery] = useState('');
  const byId = Object.fromEntries(allItems.map((i) => [i.id, i]));
  const inBasket = new Set(basket.map((b) => b.item_id));
  const results = query
    ? allItems.filter(
        (i) =>
          !inBasket.has(i.id) &&
          (i.name_en.toLowerCase().includes(query.toLowerCase()) ||
            i.name_bm.toLowerCase().includes(query.toLowerCase())),
      )
    : [];

  function setQty(itemId: string, qty: number) {
    if (qty <= 0) {
      onChange(basket.filter((b) => b.item_id !== itemId));
    } else {
      onChange(basket.map((b) => (b.item_id === itemId ? { ...b, qty } : b)));
    }
  }

  function addItem(itemId: string) {
    if (itemId) {
      onChange([...basket, { item_id: itemId, qty: 1 }]);
      setQuery('');
    }
  }

  const searchLabel = lang === 'ms' ? 'Cari barang' : 'Search groceries';

  return (
    <section aria-label={t(lang, 'basketTitle')} className="rounded-card border border-line bg-card p-5 shadow-sm">
      <h2 className="text-2xl font-bold">{t(lang, 'basketTitle')}</h2>
      <p className="mt-0.5 text-sm font-medium text-muted">
        {basket.length} {t(lang, 'itemsCount')} · {t(lang, 'savedLocally')}
      </p>

      {basket.length === 0 && (
        <p className="py-4 text-base font-medium text-muted">{t(lang, 'emptyBasket')}</p>
      )}

      <ul className="mt-4 flex flex-col divide-y divide-line/60">
        {basket.map((entry) => {
          const item = byId[entry.item_id];
          if (!item) return null;
          const name = lang === 'ms' ? item.name_bm : item.name_en;
          return (
            <li key={entry.item_id} className="flex items-center justify-between gap-3 py-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <ItemIcon item={item} />
                <div className="min-w-0">
                  <p className="truncate text-base font-semibold">{name}</p>
                  <p className="text-sm font-medium text-muted">({item.unit})</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label={`${t(lang, 'qty')}: ${name} -1`}
                  onClick={() => setQty(entry.item_id, entry.qty - 1)}
                  className="flex h-11 w-11 items-center justify-center rounded-control border border-line text-[19px] font-bold active:scale-95 active:bg-paper"
                >
                  <Minus size={18} aria-hidden="true" />
                </button>
                <span className="rm-nums w-8 text-center text-base font-bold" aria-live="polite">
                  {entry.qty}
                </span>
                <button
                  type="button"
                  aria-label={`${t(lang, 'qty')}: ${name} +1`}
                  onClick={() => setQty(entry.item_id, entry.qty + 1)}
                  className="flex h-11 w-11 items-center justify-center rounded-control border border-line text-[19px] font-bold active:scale-95 active:bg-paper"
                >
                  <Plus size={18} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label={`${t(lang, 'removeItem')}: ${name}`}
                  onClick={() => setQty(entry.item_id, 0)}
                  className="flex h-11 w-11 items-center justify-center rounded-control text-muted/60 hover:bg-savings hover:text-emerald"
                >
                  <Trash2 size={18} aria-hidden="true" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      {/* Searchable add-item (design doc §03: searchable add-item selection) */}
      <div className="relative mt-4">
        <Search
          size={18}
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={searchLabel}
          aria-label={searchLabel}
          className="h-12 w-full rounded-control border border-line bg-paper pl-10 pr-4 text-base outline-none placeholder:text-muted focus:border-emerald"
        />
        {results.length > 0 && (
          <ul
            className="absolute z-10 mt-1 max-h-56 w-full overflow-auto rounded-control border border-line bg-card shadow-lg"
            role="listbox"
            aria-label={t(lang, 'addItem')}
          >
            {results.map((i) => (
              <li key={i.id}>
                <button
                  type="button"
                  onClick={() => addItem(i.id)}
                  className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-semibold hover:bg-savings"
                >
                  <span>{lang === 'ms' ? i.name_bm : i.name_en}</span>
                  <span className="font-medium text-muted">({i.unit})</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <button
        type="button"
        onClick={(e) => (e.currentTarget.previousElementSibling?.querySelector('input') as HTMLInputElement | null)?.focus()}
        className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-control bg-savings text-base font-bold text-emerald"
      >
        <Plus size={18} aria-hidden="true" />
        {t(lang, 'addItem')}
      </button>
    </section>
  );
}
