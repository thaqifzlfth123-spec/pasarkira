'use client';

import { useRef, useState } from 'react';
import { Search, Plus, Minus, Trash2, ChevronDown, ChevronUp, Sparkles } from 'lucide-react';
import type { Item, ItemCategory, Lang } from '@/lib/types';
import { t, tf } from '@/lib/i18n';
import { CATEGORIES, formatItemUnit, matchesItemQuery } from '@/lib/catalog';
import {
  BASKET_PRESETS,
  mergeBaskets,
  presetToBasket,
  type BasketEntry,
  type BasketPreset,
} from '@/lib/basket-store';
import { ItemIcon } from './ItemIcon';

interface Props {
  lang: Lang;
  basket: BasketEntry[];
  allItems: Item[];
  onChange: (basket: BasketEntry[]) => void;
  onFillStarter?: () => void;
}

const FOCUS = 'focus-visible:ring-2 focus-visible:ring-emerald/40';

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
  const [showPresets, setShowPresets] = useState(false);
  const [pendingPreset, setPendingPreset] = useState<BasketPreset | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const idByCode = Object.fromEntries(allItems.map((i) => [i.item_code, i.id]));
  const presets = BASKET_PRESETS.map((p) => ({ preset: p, entries: presetToBasket(p, idByCode) })).filter(
    (p) => p.entries.length > 0,
  );

  function applyPreset(preset: BasketPreset, mode: 'merge' | 'replace') {
    const entries = presetToBasket(preset, idByCode);
    if (entries.length === 0) return;
    onChange(mode === 'merge' ? mergeBaskets(basket, entries) : entries);
    setPendingPreset(null);
    setShowPresets(false);
  }

  /** Empty basket: 1 tap fills it. Non-empty: ask to merge or replace first. */
  function pickPreset(preset: BasketPreset) {
    if (basket.length === 0) applyPreset(preset, 'replace');
    else setPendingPreset(preset);
  }

  const presetPills = presets.length > 0 && (
    <div>
      <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-muted">{t(lang, 'presetsTitle')}</p>
      <ul className="flex flex-col gap-2 sm:flex-row sm:flex-wrap lg:flex-col xl:flex-row">
        {presets.map(({ preset, entries }) => {
          const selected = pendingPreset?.id === preset.id;
          return (
            <li key={preset.id} className="sm:flex-1 lg:flex-none xl:flex-1">
              <button
                type="button"
                onClick={() => pickPreset(preset)}
                aria-pressed={selected}
                className={`flex min-h-[44px] w-full flex-col items-start rounded-full border px-4 py-2 text-left transition-all duration-150 hover:-translate-y-px hover:shadow-sm active:scale-[0.98] ${FOCUS} ${
                  selected
                    ? 'border-[1.5px] border-emerald bg-savings shadow-sm'
                    : 'border-emerald/25 bg-card hover:bg-savings'
                }`}
              >
                <span className="flex w-full items-baseline justify-between gap-2">
                  <span className="text-sm font-extrabold text-emerald">{t(lang, preset.labelKey)}</span>
                  <span className="rm-nums shrink-0 text-[11px] font-bold text-ink">
                    {tf(lang, 'presetItemsCount', { n: entries.length })}
                  </span>
                </span>
                <span className="text-xs font-medium leading-snug text-muted">{t(lang, preset.descKey)}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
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
              className={`min-h-[44px] self-start rounded-full border border-emerald/30 bg-card px-4 py-1.5 text-xs font-bold text-emerald transition-all duration-150 hover:-translate-y-px hover:bg-savings hover:shadow-sm active:scale-95 sm:min-h-[36px] ${FOCUS}`}
            >
              {t(lang, 'fillStarterBasket')}
            </button>
          )}
          {presetPills}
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
              <div className="flex items-center justify-end gap-1 sm:shrink-0">
                {/* Unified quantity capsule: [ − qty + ] */}
                <div className="inline-flex items-center rounded-full border border-line bg-paper/70 p-0.5">
                  <button
                    type="button"
                    aria-label={`${t(lang, 'qty')}: ${name} -1`}
                    onClick={() => setQty(entry.item_id, entry.qty - 1)}
                    className={`flex h-11 w-11 items-center justify-center rounded-full text-ink transition-all duration-150 hover:bg-card hover:text-emerald hover:shadow-sm active:scale-95 sm:h-10 sm:w-10 ${FOCUS}`}
                  >
                    <Minus size={17} aria-hidden="true" />
                  </button>
                  <span className="rm-nums w-8 text-center text-base font-extrabold" aria-live="polite">
                    {entry.qty}
                  </span>
                  <button
                    type="button"
                    aria-label={`${t(lang, 'qty')}: ${name} +1`}
                    onClick={() => setQty(entry.item_id, entry.qty + 1)}
                    className={`flex h-11 w-11 items-center justify-center rounded-full text-ink transition-all duration-150 hover:bg-card hover:text-emerald hover:shadow-sm active:scale-95 sm:h-10 sm:w-10 ${FOCUS}`}
                  >
                    <Plus size={17} aria-hidden="true" />
                  </button>
                </div>
                <button
                  type="button"
                  aria-label={`${t(lang, 'removeItem')}: ${name}`}
                  onClick={() => setQty(entry.item_id, 0)}
                  className={`flex h-11 w-11 items-center justify-center rounded-full text-muted/70 transition-all duration-150 hover:bg-spike/10 hover:text-spike active:scale-95 sm:h-10 sm:w-10 ${FOCUS}`}
                >
                  <Trash2 size={17} aria-hidden="true" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      {/* Presets for a non-empty basket: explicit merge / replace so items are never lost by accident */}
      {basket.length > 0 && presets.length > 0 && (
        <div className="mt-2">
          <button
            type="button"
            aria-expanded={showPresets}
            onClick={() => {
              setShowPresets((v) => !v);
              setPendingPreset(null);
            }}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-emerald/20 bg-savings/60 px-3.5 py-1.5 text-sm font-bold text-emerald transition-all duration-150 hover:bg-savings hover:shadow-sm active:scale-95 sm:min-h-[36px] ${FOCUS}`}
          >
            <Sparkles size={16} aria-hidden="true" />
            {t(lang, 'presetsToggle')}
            {showPresets ? <ChevronUp size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />}
          </button>
          {showPresets && (
            <div className="mt-2 flex flex-col gap-2.5 rounded-card border border-line/70 bg-paper/70 p-3">
              {presetPills}
              {pendingPreset && (
                <div
                  className="rounded-control border border-terracotta/40 bg-terracotta-tint p-3"
                  role="group"
                  aria-label={tf(lang, 'presetApplyTitle', { name: t(lang, pendingPreset.labelKey) })}
                >
                  <p className="text-sm font-extrabold text-ink">
                    {tf(lang, 'presetApplyTitle', { name: t(lang, pendingPreset.labelKey) })}
                  </p>
                  <p className="rm-nums mt-0.5 text-xs font-medium text-muted">
                    {tf(lang, 'presetApplyHint', { n: basket.length })}
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => applyPreset(pendingPreset, 'merge')}
                      className={`inline-flex min-h-[44px] items-center gap-1 rounded-full bg-emerald px-4 text-sm font-bold text-white transition-all duration-150 hover:bg-emerald-hover active:scale-95 sm:min-h-[38px] ${FOCUS}`}
                    >
                      <Plus size={16} aria-hidden="true" />
                      {t(lang, 'presetMerge')}
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPreset(pendingPreset, 'replace')}
                      className={`inline-flex min-h-[44px] items-center rounded-full border border-terracotta bg-card px-4 text-sm font-bold text-high transition-all duration-150 hover:bg-terracotta-tint active:scale-95 sm:min-h-[38px] ${FOCUS}`}
                    >
                      {t(lang, 'presetReplace')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingPreset(null)}
                      className={`inline-flex min-h-[44px] items-center rounded-full px-3.5 text-sm font-bold text-muted transition-all duration-150 hover:bg-card hover:text-ink sm:min-h-[38px] ${FOCUS}`}
                    >
                      {t(lang, 'presetCancel')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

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
              className={`min-h-[44px] whitespace-nowrap rounded-full px-3.5 text-xs font-bold transition-all duration-150 sm:min-h-[32px] ${FOCUS} ${
                catTab === 'all'
                  ? 'bg-emerald text-white shadow-sm'
                  : 'border border-line bg-card text-ink hover:border-emerald/40 hover:text-emerald'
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
                className={`min-h-[44px] whitespace-nowrap rounded-full px-3.5 text-xs font-bold transition-all duration-150 sm:min-h-[32px] ${FOCUS} ${
                  catTab === c.id
                    ? 'bg-emerald text-white shadow-sm'
                    : 'border border-line bg-card text-ink hover:border-emerald/40 hover:text-emerald'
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
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-line bg-card px-3.5 py-1.5 text-sm font-semibold text-ink transition-all duration-150 hover:-translate-y-px hover:border-emerald/50 hover:bg-savings hover:shadow-sm active:scale-95 sm:min-h-[38px] ${FOCUS}`}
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
