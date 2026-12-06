'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Check, Plus, Search } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { ItemIcon } from '@/components/ItemIcon';
import { LoadingCard } from '@/components/LoadingState';
import {
  loadBasket,
  loadLang,
  saveBasket,
  subscribeBasket,
  subscribeLang,
  type BasketEntry,
} from '@/lib/basket-store';
import { CATEGORIES, formatItemUnit, matchesItemQuery } from '@/lib/catalog';
import { t, tf } from '@/lib/i18n';
import type { CatalogueItemSummary } from '@/app/api/catalogue/route';
import type { ItemCategory, Lang } from '@/lib/types';

export default function CataloguePage() {
  const [lang, setLang] = useState<Lang>('ms');
  const [items, setItems] = useState<CatalogueItemSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState<'all' | ItemCategory>('all');
  const [basket, setBasket] = useState<BasketEntry[]>([]);

  useEffect(() => {
    setLang(loadLang());
    setBasket(loadBasket());
    const unsubLang = subscribeLang(setLang);
    const unsubBasket = subscribeBasket(setBasket);

    fetch('/api/catalogue')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('catalogue failed'))))
      .then((d: { items: CatalogueItemSummary[] }) => setItems(d.items ?? []))
      .catch(() => setError(true))
      .finally(() => setLoading(false));

    return () => {
      unsubLang();
      unsubBasket();
    };
  }, []);

  const basketIds = useMemo(() => new Set(basket.map((b) => b.item_id)), [basket]);

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (cat !== 'all' && item.category !== cat) return false;
      if (!query.trim()) return true;
      return matchesItemQuery(item, query);
    });
  }, [items, cat, query]);

  const addOne = (itemId: string) => {
    if (basketIds.has(itemId)) return;
    const next = [...basket, { item_id: itemId, qty: 1 }];
    setBasket(next);
    saveBasket(next);
  };

  return (
    <AppShell title={t(lang, 'catalogueTitle')}>
      <p className="text-sm font-medium text-muted">{t(lang, 'catalogueSub')}</p>

      <div className="flex min-h-[46px] items-center gap-2 rounded-control border border-line bg-card px-3 shadow-sm">
        <Search size={18} aria-hidden="true" className="shrink-0 text-emerald" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={lang === 'ms' ? 'Cari ikan, ayam, sayur, rempah...' : 'Search fish, chicken, veg, herbs...'}
          aria-label={t(lang, 'catalogueTitle')}
          className="min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-muted"
        />
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="categories">
        <button
          type="button"
          aria-pressed={cat === 'all'}
          onClick={() => setCat('all')}
          className={`h-9 whitespace-nowrap rounded-full px-3.5 text-xs font-bold transition ${
            cat === 'all' ? 'bg-emerald text-white' : 'border border-line bg-card text-ink'
          }`}
        >
          {t(lang, 'allLabel')} ({items.length})
        </button>
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={cat === c.id}
            onClick={() => setCat(c.id)}
            className={`h-9 whitespace-nowrap rounded-full px-3.5 text-xs font-bold transition ${
              cat === c.id ? 'bg-emerald text-white' : 'border border-line bg-card text-ink'
            }`}
          >
            {lang === 'ms' ? c.label_bm : c.label_en}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingCard lang={lang} label={t(lang, 'loadingPrices')} />
      ) : error ? (
        <div role="alert" className="rounded-card border border-line bg-card p-4">
          <p className="text-base font-bold">{t(lang, 'errorTitle')}</p>
        </div>
      ) : filtered.length === 0 ? (
        <p role="status" className="rounded-card border border-line bg-card p-6 text-center text-sm font-medium text-muted">
          {t(lang, 'noMatchingItems')}
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => {
            const inBasket = basketIds.has(item.id);
            const name = lang === 'ms' ? item.name_bm : item.name_en;
            const altName = lang === 'ms' ? item.name_en : item.name_bm;
            return (
              <li
                key={item.id}
                className="flex flex-col justify-between gap-3 rounded-card border border-line bg-card p-4 shadow-sm"
              >
                <div className="flex items-start gap-3">
                  <ItemIcon item={{ item_code: item.item_code, category: item.category }} size={36} />
                  <div className="min-w-0 flex-1">
                    <p className="text-base font-bold leading-snug text-ink">{name}</p>
                    <p className="text-xs font-medium text-muted">
                      {altName !== name ? `${altName} · ` : ''}
                      {formatItemUnit(item, lang)}
                    </p>
                  </div>
                </div>

                <div className="rounded-control bg-paper/80 px-3 py-2">
                  {item.min_rm != null && item.max_rm != null ? (
                    <>
                      <p className="rm-nums text-base font-extrabold text-emerald">
                        {item.min_rm === item.max_rm
                          ? `RM ${item.min_rm.toFixed(2)}`
                          : tf(lang, 'cataloguePriceRange', {
                              min: item.min_rm.toFixed(2),
                              max: item.max_rm.toFixed(2),
                            })}
                      </p>
                      {item.cheapest_market_name && item.cheapest_market_id && (
                        <Link
                          href={`/market/${item.cheapest_market_id}`}
                          className="mt-0.5 block truncate text-xs font-semibold text-muted hover:text-emerald hover:underline"
                        >
                          {t(lang, 'compareCheapest')}: {item.cheapest_market_name}
                        </Link>
                      )}
                    </>
                  ) : (
                    <p className="text-xs font-medium text-muted">{t(lang, 'noPricesYet')}</p>
                  )}
                </div>

                <button
                  type="button"
                  disabled={inBasket}
                  onClick={() => addOne(item.id)}
                  className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-control px-3 text-xs font-bold transition ${
                    inBasket
                      ? 'bg-savings text-emerald'
                      : 'border border-emerald/40 bg-card text-emerald hover:bg-emerald hover:text-white'
                  }`}
                >
                  {inBasket ? <Check size={14} aria-hidden="true" /> : <Plus size={14} aria-hidden="true" />}
                  {inBasket ? t(lang, 'catalogueInBasket') : t(lang, 'catalogueAddToBasket')}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </AppShell>
  );
}
