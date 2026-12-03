'use client';

import { useRef, useState } from 'react';
import { Search, Plus, Minus, Trash2, ChevronDown, ChevronUp } from 'lucide-react';
import type { Item, ItemCategory, Lang } from '@/lib/types';
import { t } from '@/lib/i18n';
import { CATEGORIES, formatItemUnit, matchesItemQuery } from '@/lib/catalog';
import type { BasketEntry } from '@/lib/basket-store';
import { ItemIcon } from './ItemIcon';

interface Props {
  lang: Lang;
  basket: BasketEntry[];
  allItems: Item[];
  onChange: (basket: BasketEntry[]) => void;
  onFillStarter?: () => void;
}

const POPULAR_EXTRA_CODES = [
  'od-minyaksawit',
  'od-minyak1kg',
  'od-telur30b',
  'od-bawangmerah',
  'od-bawangputih',
  'od-chilipadi',
  'od-gulapasir',
  'od-telurgredb2',
  'od-ikansiakap',
  'od-sotong',
  'od-tauhu',
  'od-tempe',
  'od-kelapaparut',
  'od-tomato',
  'od-halia',
  'od-kentang',
  'od-santan',
  'od-ikanbilis',
];

/**
 * Editable basket (design doc §03):
 * - Mobile-first rows with localized pasar units & >= 44x44px tap targets.
 * - Bilingual EN/BM + category keyword search ("sayur", "ikan", "ayam", "kering").
 * - Expandable category browser so all catalog items are reachable in 1 tap.
 */
export function BasketPicker({ lang, basket, allItems, onChange, onFillStarter }: Props) {
  const [query, setQuery] = useState('');
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [catTab, setCatTab] = useState<'all' | ItemCategory>('all');
  const inputRef = useRef<HTMLInputElement | null>(null);
  const drawerOpen = showQuickAdd || basket.length === 0;
  const byId = Object.fromEntries(allItems.map((i) => [i.id, i]));
  const inBasket = new Set(basket.map((b) => b.item_id));
  const trimmed = query.trim();

  const results = trimmed
    ? allItems.filter((i) => !inBasket.has(i.id) && matchesItemQuery(i, trimmed))
    : [];
  const alreadyInBasketMatch =
    trimmed && results.length === 0
      ? allItems.some((i) => inBasket.has(i.id) && matchesItemQuery(i, trimmed))
      : false;

  const availableItems = allItems.filter((i) => !inBasket.has(i.id));
  const orderedAvailable = [
    ...POPULAR_EXTRA_CODES.map((code) => availableItems.find((i) => i.item_code === code)).filter(
      (i): i is Item => Boolean(i),
    ),
    ...availableItems.filter((i) => !POPULAR_EXTRA_CODES.includes(i.item_code)),
  ];
  const quickPickItems =
    catTab === 'all'
      ? orderedAvailable
      : orderedAvailable.filter((i) => i.category === catTab);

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

  const searchLabel =
    lang === 'ms'
      ? 'Cari barang atau kategori (sayur, ikan, ayam, telur)'
      : 'Search item or category (veg, fish, chicken, egg)';

  return (
    <section aria-label={t(lang, 'basketTitle')} className="rounded-card border border-line bg-card p-4 shadow-sm sm:p-5">
      <h2 className="optical-title text-2xl font-extrabold">{t(lang, 'basketTitle')}</h2>
      <p className="mt-0.5 text-sm font-medium text-muted">
        {basket.length} {t(lang, 'itemsCount')} · {t(lang, 'savedLocally')}
      </p>

      {basket.length === 0 && (
        <div className="mt-3 flex flex-col gap-2.5 rounded-control border border-dashed border-emerald/35 bg-savings/35 p-3.5">
          <p className="text-sm font-semibold text-ink">{t(lang, 'emptyBasket')}</p>
          {onFillStarter && (
            <button
              type="button"
              onClick={onFillStarter}
              className="self-start rounded-control border border-emerald/30 bg-card px-3 py-1.5 text-xs font-bold text-emerald transition hover:bg-savings active:scale-95"
            >
              {t(lang, 'fillStarterBasket')}
            </button>
          )}
        </div>
      )}

      <ul className="mt-4 flex flex-col divide-y divide-line/60">
        {basket.map((entry) => {
          const item = byId[entry.item_id];
          if (!item) return null;
          const name = lang === 'ms' ? item.name_bm : item.name_en;
          const unit = formatItemUnit(item, lang);
          return (
            <li
              key={entry.item_id}
              className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <ItemIcon item={item} />
                <div className="min-w-0">
                  <p className="text-base font-semibold leading-snug">{name}</p>
                  <p className="text-sm font-medium text-muted">({unit})</p>
                </div>
              </div>
              <div className="flex items-center justify-end gap-1.5 sm:shrink-0">
                <button
                  type="button"
                  aria-label={`${t(lang, 'qty')}: ${name} -1`}
                  onClick={() => setQty(entry.item_id, entry.qty - 1)}
                  className="flex h-11 w-11 items-center justify-center rounded-control border border-line bg-paper text-[19px] font-bold transition active:scale-95"
                >
                  <Minus size={18} aria-hidden="true" />
                </button>
                <span className="rm-nums w-8 text-center text-base font-extrabold" aria-live="polite">
                  {entry.qty}
                </span>
                <button
                  type="button"
                  aria-label={`${t(lang, 'qty')}: ${name} +1`}
                  onClick={() => setQty(entry.item_id, entry.qty + 1)}
                  className="flex h-11 w-11 items-center justify-center rounded-control border border-line bg-paper text-[19px] font-bold transition active:scale-95"
                >
                  <Plus size={18} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label={`${t(lang, 'removeItem')}: ${name}`}
                  onClick={() => setQty(entry.item_id, 0)}
                  className="flex h-11 w-11 items-center justify-center rounded-control text-muted/60 transition hover:bg-savings hover:text-emerald active:scale-95"
                >
                  <Trash2 size={18} aria-hidden="true" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      {/* Searchable add-item: icon wrapped tightly around input so it never drifts in A+ mode */}
      <div className="mt-4">
        <div className="relative">
          <Search
            size={18}
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
          />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={searchLabel}
            aria-label={searchLabel}
            className="h-12 w-full rounded-control border border-line bg-paper pl-10 pr-4 text-base outline-none placeholder:text-muted focus:border-emerald"
          />
          {trimmed && results.length > 0 && (
            <ul
              className="absolute left-0 right-0 top-full z-20 mt-1 max-h-60 overflow-auto rounded-control border border-line bg-card shadow-lg"
              role="listbox"
              aria-label={t(lang, 'addItem')}
            >
              {results.map((i) => (
                <li key={i.id}>
                  <button
                    type="button"
                    onClick={() => addItem(i.id)}
                    className="flex min-h-[44px] w-full items-center justify-between gap-2 px-4 py-2.5 text-left text-sm font-semibold hover:bg-savings"
                  >
                    <span>{lang === 'ms' ? i.name_bm : i.name_en}</span>
                    <span className="shrink-0 font-medium text-muted">({formatItemUnit(i, lang)})</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        {trimmed && results.length === 0 && (
          <p className="mt-1.5 text-sm font-medium text-muted" role="status">
            {alreadyInBasketMatch
              ? lang === 'ms'
                ? 'Sudah ada dalam bakul anda'
                : 'Already in your basket'
              : t(lang, 'noMatchingItems')}
          </p>
        )}
      </div>

      {/* 1-tap category browser (auto-open when basket is empty so user picks items right away) */}
      {basket.length > 0 && (
        <button
          type="button"
          aria-expanded={drawerOpen}
          onClick={() => {
            setShowQuickAdd((v) => !v);
            if (!showQuickAdd) inputRef.current?.focus();
          }}
          className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-control bg-savings text-base font-bold text-emerald transition active:scale-[0.99]"
        >
          <Plus size={18} aria-hidden="true" />
          {t(lang, 'addItem')}
          {drawerOpen ? <ChevronUp size={16} aria-hidden="true" /> : <ChevronDown size={16} aria-hidden="true" />}
        </button>
      )}

      {drawerOpen && availableItems.length > 0 && (
        <div className="mt-3 rounded-control border border-line/70 bg-paper/70 p-3">
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">
            {t(lang, 'quickAddTitle')} ({availableItems.length})
          </p>
          <div className="mb-2.5 flex gap-1.5 overflow-x-auto pb-1" role="group" aria-label={t(lang, 'quickAddTitle')}>
            <button
              type="button"
              aria-pressed={catTab === 'all'}
              onClick={() => setCatTab('all')}
              className={`h-8 whitespace-nowrap rounded-control px-3 text-xs font-bold transition ${
                catTab === 'all' ? 'bg-emerald text-white' : 'border border-line bg-card text-ink'
              }`}
            >
              {t(lang, 'allLabel')}
            </button>
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={catTab === c.id}
                onClick={() => setCatTab(c.id)}
                className={`h-8 whitespace-nowrap rounded-control px-3 text-xs font-bold transition ${
                  catTab === c.id ? 'bg-emerald text-white' : 'border border-line bg-card text-ink'
                }`}
              >
                {lang === 'ms' ? c.label_bm : c.label_en}
              </button>
            ))}
          </div>
          <div className="flex max-h-64 flex-wrap gap-2 overflow-y-auto pr-0.5">
            {quickPickItems.map((i) => (
              <button
                key={i.id}
                type="button"
                onClick={() => addItem(i.id)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-control border border-line bg-card px-3 py-1.5 text-sm font-semibold text-ink transition hover:border-emerald/50 hover:bg-savings active:scale-95"
              >
                <Plus size={14} aria-hidden="true" className="shrink-0 text-emerald" />
                <span>{lang === 'ms' ? i.name_bm : i.name_en}</span>
                <span className="text-xs font-medium text-muted">({formatItemUnit(i, lang)})</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
