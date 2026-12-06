'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ShoppingBasket, SearchX, RotateCcw, BookmarkCheck, BookmarkPlus, Lock } from 'lucide-react';
import { t } from '@/lib/i18n';
import {
  DEFAULT_BASKET_CODES,
  loadBasket,
  saveBasket,
  loadLang,
  replaceBasketItem,
  subscribeBasket,
  subscribeLang,
  type BasketEntry,
} from '@/lib/basket-store';
import { addBasketHistoryEntry } from '@/lib/basket-history';
import { useAuth } from '@/components/AuthProvider';
import { CATALOG_BY_CODE, formatItemUnit } from '@/lib/catalog';
import {
  DEFAULT_COMPARE_FILTERS,
  applyCompareFilters,
  loadCompareFilters,
  saveCompareFilters,
  summarizeMarkets,
  withDistances,
  type CompareFilters,
} from '@/lib/compare-filters';
import { loadFavourites, subscribeFavourites } from '@/lib/favourites';
import { loadTripBudget, saveTripBudget } from '@/lib/trip-budget';
import { findSmartSwaps, needsSwapBoard, type SwapCandidate } from '@/lib/smart-swaps';
import { useMeta } from '@/lib/use-meta';
import { useUserPosition } from '@/lib/use-user-position';
import type { Lang } from '@/lib/types';
import type { CompareResponse } from '../api/compare/route';
import type { MarketDetailResponse } from '../api/market/[id]/route';
import { BasketPicker } from '@/components/BasketPicker';
import { MarketCompare } from '@/components/MarketCompare';
import { CompareFilterBar } from '@/components/CompareFilterBar';
import { TripBudgetBar } from '@/components/TripBudgetBar';
import { SwapSuggestions } from '@/components/SwapSuggestions';
import { LoadingCard, Spinner } from '@/components/LoadingState';
import { BottomNav } from '@/components/BottomNav';

/**
 * Basket + market comparison (design doc §03):
 * Starts empty on first visit so shoppers pick their own items first
 * (with 1-tap starter and Malaysian preset baskets). Debounces rapid +/- taps.
 * Section A: smart filters + distance, trip budget, swap-to-save tips and a
 * By Item matrix, all driven by the currently filtered markets.
 */
export default function ComparePage() {
  const { user } = useAuth();
  const [lang, setLang] = useState<Lang>('ms');
  const [basket, setBasket] = useState<BasketEntry[]>([]);
  const [savedHistoryToast, setSavedHistoryToast] = useState(false);
  const [data, setData] = useState<CompareResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState(false);
  const { meta, idByCode, items, error: metaError } = useMeta();
  const { pos, label: areaLabel, source: posSource } = useUserPosition();
  const [favourites, setFavourites] = useState<string[]>([]);
  const [filters, setFilters] = useState<CompareFilters>(DEFAULT_COMPARE_FILTERS);
  const [budget, setBudget] = useState<number | null>(null);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    setLang(loadLang());
    return subscribeLang(setLang);
  }, []);

  // Saved preferences: favourites (live), filter defaults and trip budget.
  useEffect(() => {
    setFavourites(loadFavourites());
    setFilters(loadCompareFilters());
    setBudget(loadTripBudget());
    return subscribeFavourites(setFavourites);
  }, []);

  // Re-check "Open now" every minute.
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  // Load saved basket if the shopper already picked items; otherwise start empty.
  const [basketLoaded, setBasketLoaded] = useState(false);
  useEffect(() => {
    if (!meta) return;
    if (!basketLoaded) {
      setBasketLoaded(true);
      const stored = loadBasket().filter((b) => items.some((i) => i.id === b.item_id));
      if (stored.length > 0) {
        setBasket(stored);
      }
    }
    return subscribeBasket((next) => {
      setBasket(next.filter((b) => items.some((i) => i.id === b.item_id)));
    });
  }, [meta, items, basketLoaded]);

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

  const onFillStarter = useCallback(() => {
    const defaults = DEFAULT_BASKET_CODES.map((c) => idByCode[c])
      .filter(Boolean)
      .map((id) => ({ item_id: id as string, qty: 1 }));
    if (defaults.length > 0) {
      setBasket(defaults);
      saveBasket(defaults);
    }
  }, [idByCode]);

  const updateFilters = useCallback((next: CompareFilters) => {
    setFilters(next);
    saveCompareFilters(next);
  }, []);
  const resetFilters = useCallback(() => updateFilters({ ...DEFAULT_COMPARE_FILTERS }), [updateFilters]);

  const updateBudget = useCallback((next: number | null) => {
    setBudget(next);
    saveTripBudget(next);
  }, []);

  // Filtered markets drive the hero, savings, spotlight, budget and swaps.
  const marketsWithDistance = useMemo(
    () => (data ? withDistances(data.markets, pos) : []),
    [data, pos],
  );
  const activeFavourites = useMemo(() => (user ? favourites : []), [user, favourites]);
  const filtered = useMemo(
    () => applyCompareFilters(marketsWithDistance, filters, { favourites: activeFavourites, now }),
    [marketsWithDistance, filters, activeFavourites, now],
  );
  const summary = useMemo(() => summarizeMarkets(filtered), [filtered]);
  const heroBest = summary.best;
  const heroHighest = summary.highest;
  const heroSavings = summary.savingsRm;

  // Swap-to-save: one cached price-board fetch for the winning market, only
  // when one of its basket lines is rated High / Spike.
  const boardCache = useRef(new Map<string, SwapCandidate[]>());
  const [board, setBoard] = useState<{ marketId: string; items: SwapCandidate[] } | null>(null);
  const winnerId = heroBest?.id ?? null;
  const wantsBoard = heroBest != null && needsSwapBoard(heroBest.items);
  useEffect(() => {
    if (!winnerId || !wantsBoard) return;
    const cached = boardCache.current.get(winnerId);
    if (cached) {
      setBoard({ marketId: winnerId, items: cached });
      return;
    }
    const controller = new AbortController();
    fetch(`/api/market/${encodeURIComponent(winnerId)}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error('market board failed');
        return res.json() as Promise<MarketDetailResponse>;
      })
      .then((body) => {
        // Prefer catalog bilingual names over raw DB names.
        const enriched = body.items.map((i) => {
          const local = CATALOG_BY_CODE[i.item_code];
          return local ? { ...i, name_bm: local.name_bm, name_en: local.name_en } : i;
        });
        boardCache.current.set(winnerId, enriched);
        setBoard({ marketId: winnerId, items: enriched });
      })
      .catch(() => {
        // Swap tips are optional; fail silently.
      });
    return () => controller.abort();
  }, [winnerId, wantsBoard]);

  const swaps = useMemo(
    () =>
      heroBest && wantsBoard && board?.marketId === heroBest.id
        ? findSmartSwaps(heroBest.items, board.items)
        : [],
    [heroBest, wantsBoard, board],
  );

  const onSwap = useCallback(
    (fromId: string, toId: string) => onBasketChange(replaceBasketItem(basket, fromId, toId)),
    [basket, onBasketChange],
  );

  const originLabel =
    areaLabel ?? (posSource === 'gps' ? t(lang, 'distanceFromGps') : t(lang, 'distanceFromKl'));

  const shareText = (() => {
    if (!data || !heroBest) return '';
    const winner = heroBest;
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

  return (
    <div className="flex flex-col gap-5">
      {/* Pagi Pasar mobile header (TopNav covers lg+; language & text size live in Settings) */}
      <header className="flex items-center justify-between gap-2 lg:hidden">
        <div>
          <Link href="/settings" className="optical-kicker block text-[11px] font-bold uppercase text-muted hover:text-emerald">
            {areaLabel ?? t(lang, 'klSelangor')}
          </Link>
          <h1 className="optical-title text-xl font-extrabold leading-tight text-emerald">
            {t(lang, 'appTitle')}
          </h1>
        </div>
      </header>

      {/* Pagi Pasar hero verdict card: winning filtered market, total & savings at a glance */}
      {heroBest && (
        <section
          className={`hero-emerald pk-fade-in rounded-card p-5 text-white sm:p-6 ${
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
              <p className="text-sm font-medium opacity-90">
                {heroBest.name}
                {heroBest.distance_km != null && (
                  <span className="rm-nums"> · {heroBest.distance_km.toFixed(1)} km</span>
                )}
              </p>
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
              <LoadingCard lang={lang} label={t(lang, 'loadingPrices')} className="mb-3" />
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
          </div>

          {meta && (
            <BasketPicker
              lang={lang}
              basket={basket}
              allItems={items}
              onChange={onBasketChange}
              onFillStarter={onFillStarter}
            />
          )}
        </section>

        {/* Right: empty prompt, loader, or filtered comparison */}
        <section className="lg:col-span-7">
          {meta && basket.length === 0 && !loading && (
            <div className="flex flex-col items-center justify-center gap-3 rounded-card border border-line bg-card p-8 text-center shadow-sm">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-savings text-emerald">
                <ShoppingBasket size={24} aria-hidden="true" />
              </div>
              <h2 className="text-lg font-extrabold text-ink">{t(lang, 'compareTitle')}</h2>
              <p className="max-w-sm text-sm font-medium text-muted">
                {t(lang, 'emptyCompareHint')}
              </p>
            </div>
          )}

          {loading && !data && (
            <LoadingCard lang={lang} label={t(lang, 'loadingPrices')} />
          )}

          {data && (
            <div
              className={`flex flex-col gap-4 ${
                loading ? 'opacity-65 transition-opacity' : 'pk-fade-in transition-opacity'
              }`}
            >
              {loading && (
                <p className="flex items-center gap-2 text-sm font-semibold text-emerald" role="status">
                  <Spinner size={16} />
                  <span>{t(lang, 'refreshingPrices')}</span>
                </p>
              )}

              <CompareFilterBar
                lang={lang}
                filters={filters}
                onChange={updateFilters}
                onReset={resetFilters}
                shownCount={filtered.length}
                totalCount={data.markets.length}
                originLabel={originLabel}
              />

              {filters.scope === 'favourites' && !user ? (
                <div
                  className="flex flex-col items-center gap-3 rounded-card border border-line bg-card p-8 text-center shadow-sm"
                  role="status"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-savings text-emerald">
                    <Lock size={22} aria-hidden="true" />
                  </div>
                  <h2 className="text-lg font-extrabold text-ink">{t(lang, 'signInRequiredTitle')}</h2>
                  <p className="max-w-sm text-sm font-medium text-muted">
                    {t(lang, 'favouriteFilterGuestHint')}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <Link
                      href="/welcome?next=/compare"
                      className="inline-flex h-12 items-center gap-2 rounded-full bg-emerald px-6 text-sm font-bold text-white shadow-sm hover:bg-emerald-hover"
                    >
                      {t(lang, 'switchToGoogle')}
                    </Link>
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="inline-flex h-12 items-center gap-1.5 rounded-full border border-line bg-paper px-4 text-sm font-bold text-muted hover:text-ink"
                    >
                      <RotateCcw size={15} aria-hidden="true" />
                      {t(lang, 'resetFilters')}
                    </button>
                  </div>
                </div>
              ) : filtered.length === 0 ? (
                <div
                  className="flex flex-col items-center gap-3 rounded-card border border-line bg-card p-8 text-center shadow-sm"
                  role="status"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-paper text-muted">
                    <SearchX size={24} aria-hidden="true" />
                  </div>
                  <h2 className="text-lg font-extrabold text-ink">{t(lang, 'filtersEmptyTitle')}</h2>
                  <p className="max-w-sm text-sm font-medium text-muted">{t(lang, 'filtersEmptyHint')}</p>
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="inline-flex h-12 items-center gap-2 rounded-full bg-emerald px-6 text-base font-bold text-white shadow-sm transition-all duration-150 hover:bg-emerald-hover active:scale-95 focus-visible:ring-2 focus-visible:ring-emerald/40"
                  >
                    <RotateCcw size={18} aria-hidden="true" />
                    {t(lang, 'resetFilters')}
                  </button>
                </div>
              ) : (
                <>
                  {heroBest && (
                    <TripBudgetBar
                      lang={lang}
                      budget={budget}
                      onBudgetChange={updateBudget}
                      total={heroBest.basket_total_rm}
                      marketName={heroBest.name}
                    />
                  )}

                  {heroBest && (
                    <SwapSuggestions
                      lang={lang}
                      marketName={heroBest.name}
                      suggestions={swaps}
                      onSwap={onSwap}
                    />
                  )}

                  <MarketCompare
                    lang={lang}
                    markets={filtered}
                    spotlight={summary.spotlight}
                    itemsMeta={data.items_meta}
                    hideSavingsBanner={Boolean(heroBest)}
                  />

                  <div className="mt-2 flex flex-wrap gap-2.5">
                    {user ? (
                      <button
                        type="button"
                        onClick={() => {
                          addBasketHistoryEntry({
                            items: basket,
                            bestMarketName: heroBest?.name ?? null,
                            bestTotalRm: heroBest?.basket_total_rm ?? null,
                          });
                          setSavedHistoryToast(true);
                          setTimeout(() => setSavedHistoryToast(false), 2500);
                        }}
                        className="flex h-12 flex-1 min-w-[160px] items-center justify-center gap-1.5 rounded-full border border-emerald/40 bg-savings px-4 text-sm font-bold text-emerald transition hover:bg-emerald hover:text-white active:scale-[0.98]"
                      >
                        {savedHistoryToast ? (
                          <BookmarkCheck size={17} aria-hidden="true" />
                        ) : (
                          <BookmarkPlus size={17} aria-hidden="true" />
                        )}
                        {savedHistoryToast
                          ? t(lang, 'savedBasketHistory')
                          : t(lang, 'saveBasketHistory')}
                      </button>
                    ) : (
                      <Link
                        href="/welcome?next=/compare"
                        className="flex h-12 flex-1 min-w-[160px] items-center justify-center gap-1.5 rounded-full border border-line bg-paper px-4 text-sm font-bold text-muted transition hover:border-emerald/40 hover:text-emerald"
                      >
                        <Lock size={15} aria-hidden="true" />
                        {t(lang, 'saveBasketHistory')}
                      </Link>
                    )}
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex h-12 flex-1 min-w-[160px] items-center justify-center rounded-full bg-emerald px-3 text-center text-sm font-bold text-white shadow-sm transition-all duration-150 hover:bg-emerald-hover active:scale-[0.98] sm:text-base focus-visible:ring-2 focus-visible:ring-emerald/40"
                    >
                      {t(lang, 'shareWhatsapp')}
                    </a>
                    <Link
                      href="/update"
                      className="flex h-12 flex-1 min-w-[140px] items-center justify-center rounded-full border border-terracotta bg-card px-3 text-center text-sm font-bold text-terracotta transition-all duration-150 hover:bg-terracotta-tint active:scale-[0.98] sm:text-base focus-visible:ring-2 focus-visible:ring-emerald/40"
                    >
                      {t(lang, 'updatePrice')}
                    </Link>
                  </div>
                </>
              )}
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
