'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { t } from '@/lib/i18n';
import {
  DEFAULT_BASKET_CODES,
  loadBasket,
  saveBasket,
  loadLang,
  saveLang,
  subscribeLang,
  type BasketEntry,
} from '@/lib/basket-store';
import { formatItemUnit } from '@/lib/catalog';
import { useMeta } from '@/lib/use-meta';
import { useUserPosition } from '@/lib/use-user-position';
import type { Lang } from '@/lib/types';
import type { CompareResponse } from '../api/compare/route';
import { BasketPicker } from '@/components/BasketPicker';
import { MarketCompare } from '@/components/MarketCompare';
import { LanguageToggle } from '@/components/LanguageToggle';
import { TextScaleToggle } from '@/components/TextScaleToggle';
import { BottomNav } from '@/components/BottomNav';

/**
 * Basket + market comparison (design doc §03): on laptops the editable
 * basket sits left and comparison results right (lg:grid-cols-12 5/7);
 * on phones the sections stack. Debounces rapid quantity taps to avoid
 * overlapping aborted compare requests.
 */
export default function ComparePage() {
  const [lang, setLang] = useState<Lang>('ms');
  const [basket, setBasket] = useState<BasketEntry[]>([]);
  const [data, setData] = useState<CompareResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState(false);
  const { meta, idByCode, items, error: metaError } = useMeta();
  const { label: areaLabel } = useUserPosition();

  useEffect(() => {
    setLang(loadLang());
    return subscribeLang(setLang);
  }, []);

  // Bootstrap default 6 staples on first visit once meta resolves item ids.
  const [basketLoaded, setBasketLoaded] = useState(false);
  useEffect(() => {
    if (!meta || basketLoaded) return;
    setBasketLoaded(true);
    const stored = loadBasket().filter((b) => items.some((i) => i.id === b.item_id));
    if (stored.length > 0) {
      setBasket(stored);
    } else {
      const defaults = DEFAULT_BASKET_CODES.map((c) => idByCode[c])
        .filter(Boolean)
        .map((id) => ({ item_id: id as string, qty: 1 }));
      if (defaults.length > 0) {
        setBasket(defaults);
        saveBasket(defaults);
      }
    }
  }, [meta, idByCode, items, basketLoaded]);

  useEffect(() => {
    if (!meta || basket.length === 0) {
      setData(null);
      setLoading(false);
      setFetchError(false);
      return;
    }
    const controller = new AbortController();
    const itemsQ = basket.map((b) => `${b.item_id}:${b.qty}`).join(',');
    setLoading(true);
    setFetchError(false);

    // Debounce slightly after the initial load so fast +/- tapping sends one clean request.
    const delay = data ? 220 : 0;
    const timer = setTimeout(() => {
      fetch(`/api/compare?items=${encodeURIComponent(itemsQ)}`, { signal: controller.signal })
        .then(async (res) => {
          if (!res.ok) throw new Error('compare failed');
          return res.json() as Promise<CompareResponse>;
        })
        .then((next) => {
          setData(next);
          setLoading(false);
        })
        .catch((e) => {
          if (e.name !== 'AbortError') {
            setFetchError(true);
            setLoading(false);
          }
        });
    }, delay);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [basket, meta]);

  const onBasketChange = useCallback((next: BasketEntry[]) => {
    setBasket(next);
    saveBasket(next);
  }, []);

  const onLangToggle = useCallback((next: Lang) => {
    setLang(next);
    saveLang(next);
  }, []);

  const shareText = (() => {
    if (!data) return '';
    const winner = data.markets[0];
    if (!winner) return '';
    const lines = data.items_meta.map((i) => {
      const row = winner.items.find((x) => x.item_id === i.id);
      const price = row?.price_rm != null ? `RM ${(row.price_rm * row.qty).toFixed(2)}` : '-';
      const qtyTag = row && row.qty > 1 ? ` ×${row.qty}` : '';
      return `- ${lang === 'ms' ? i.name_bm : i.name_en} (${formatItemUnit(i, lang)})${qtyTag} ${price}`;
    });
    return `PasarKira: ${winner.name} RM ${winner.basket_total_rm.toFixed(2)}\n${lines.join('\n')}`;
  })();

  const metaPending = !meta && !metaError;
  const totalQty = basket.reduce((sum, b) => sum + b.qty, 0);
  const pricedMarkets = data
    ? [...data.markets]
        .filter((m) => m.items.some((i) => i.price_rm != null))
        .sort((a, b) => a.basket_total_rm - b.basket_total_rm)
    : [];
  const heroBest = pricedMarkets[0] ?? null;
  const heroHighest = pricedMarkets.length > 1 ? pricedMarkets[pricedMarkets.length - 1] : null;
  const heroSavings =
    heroBest && heroHighest ? Math.max(0, heroHighest.basket_total_rm - heroBest.basket_total_rm) : 0;

  return (
    <div className="flex flex-col gap-5">
      {/* Pagi Pasar mobile header (TopNav covers lg+) */}
      <header className="flex items-center justify-between gap-2 lg:hidden">
        <div>
          <Link href="/settings" className="optical-kicker block text-[11px] font-bold uppercase text-muted hover:text-emerald">
            {areaLabel ?? t(lang, 'klSelangor')}
          </Link>
          <h1 className="optical-title text-xl font-extrabold leading-tight text-emerald">
            {t(lang, 'appTitle')}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <TextScaleToggle lang={lang} />
          <LanguageToggle lang={lang} onToggle={onLangToggle} />
        </div>
      </header>

      {/* Pagi Pasar hero verdict card: winning market, total & savings at a glance */}
      {heroBest && (
        <section
          className={`hero-emerald rounded-card p-5 text-white sm:p-6 ${
            loading ? 'opacity-75 transition-opacity' : 'transition-opacity'
          }`}
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="optical-kicker text-xs font-bold uppercase opacity-90">
              {t(lang, 'compareLowest')}
            </span>
            <span className="rm-nums rounded-full bg-white/15 px-2.5 py-1 text-xs font-bold">
              {totalQty} {t(lang, 'itemsCount')}
            </span>
          </div>

          <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-sm font-medium opacity-90">{heroBest.name}</p>
              <p
                className="optical-num font-extrabold leading-none"
                style={{ fontSize: 'clamp(2rem, 6vw, 2.75rem)' }}
              >
                RM {heroBest.basket_total_rm.toFixed(2)}
              </p>
            </div>
            {heroSavings > 0 && (
              <div className="rounded-control bg-white/15 px-3.5 py-2 backdrop-blur-sm">
                <p className="text-xs font-semibold opacity-90">{t(lang, 'savingsToday')}</p>
                <p className="optical-num text-xl font-extrabold">RM {heroSavings.toFixed(2)}</p>
              </div>
            )}
          </div>

          {heroHighest && heroSavings > 0 && (
            <p className="mt-2.5 text-xs font-medium opacity-90">
              {heroBest.name} {t(lang, 'compareVs')} {heroHighest.name} (RM{' '}
              {heroHighest.basket_total_rm.toFixed(2)})
            </p>
          )}
        </section>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: editable basket */}
        <section className="lg:col-span-5">
          <div aria-live="polite">
            {metaPending && (
              <p className="mb-3 text-base font-medium text-muted" role="status">
                {t(lang, 'loadingPrices')}
              </p>
            )}
            {(metaError || fetchError) && (
              <div className="mb-3 rounded-card border border-line bg-card p-4" role="alert">
                <p className="text-base font-bold">{t(lang, 'errorTitle')}</p>
                <button
                  type="button"
                  onClick={() => location.reload()}
                  className="mt-2 h-12 rounded-control bg-emerald px-4 text-base font-bold text-white"
                >
                  {t(lang, 'errorRetry')}
                </button>
              </div>
            )}
            {meta && !metaPending && basket.length === 0 && (
              <p className="mb-3 text-base font-medium text-muted">{t(lang, 'emptyBasket')}</p>
            )}
          </div>

          {meta && (
            <BasketPicker lang={lang} basket={basket} allItems={items} onChange={onBasketChange} />
          )}
        </section>

        {/* Right: savings + ranked comparison (kept mounted while refreshing to avoid CLS) */}
        <section className="lg:col-span-7">
          {loading && !data && (
            <div className="rounded-card border border-line bg-card p-6 shadow-sm" role="status">
              <p className="text-base font-medium text-muted">{t(lang, 'loadingPrices')}</p>
            </div>
          )}

          {data && (
            <div className={loading ? 'opacity-65 transition-opacity' : 'transition-opacity'}>
              {loading && (
                <p className="mb-2 text-sm font-semibold text-emerald" role="status">
                  {t(lang, 'refreshingPrices')}
                </p>
              )}
              <MarketCompare
                lang={lang}
                data={data}
                itemsMeta={data.items_meta as never}
                hideSavingsBanner={Boolean(heroBest)}
              />

              <div className="mt-6 flex gap-3">
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex h-12 flex-1 items-center justify-center rounded-control bg-emerald px-3 text-center text-sm font-bold text-white hover:bg-emerald-hover sm:text-base"
                >
                  {t(lang, 'shareWhatsapp')}
                </a>
                <Link
                  href="/update"
                  className="flex h-12 flex-1 items-center justify-center rounded-control border border-terracotta bg-card px-3 text-center text-sm font-bold text-terracotta hover:bg-terracotta-tint sm:text-base"
                >
                  {t(lang, 'updatePrice')}
                </Link>
              </div>
            </div>
          )}
        </section>
      </div>

      <footer className="hidden border-t border-line/60 pt-4 text-center text-sm font-medium text-muted lg:block">
        {t(lang, 'appTitle')} · {t(lang, 'klSelangor')} · OpenDOSM
      </footer>
      <BottomNav lang={lang} />
    </div>
  );
}
