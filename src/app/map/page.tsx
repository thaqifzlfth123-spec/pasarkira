'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useSearchParams } from 'next/navigation';
import { Search, Plus, Crosshair, ChevronDown, ChevronUp, X, Clock } from 'lucide-react';
import { t, tf } from '@/lib/i18n';
import { loadBasket, loadLang, subscribeLang } from '@/lib/basket-store';
import { haversineKm, type GeoPoint } from '@/lib/geo';
import { filterMarkets, type SearchableMarket } from '@/lib/market-search';
import { formatSchedule, getSchedule, openStatus } from '@/lib/hours';
import { isInServiceArea } from '@/lib/region';
import { reverseGeocode } from '@/lib/reverse-geocode';
import { useUserPosition } from '@/lib/use-user-position';
import { useMeta } from '@/lib/use-meta';
import { BottomNav } from '@/components/BottomNav';
import { MarketImage } from '@/components/MarketImage';
import { WazeLink } from '@/components/WazeLink';
import { OpenBadge } from '@/components/OpenBadge';
import { FavouriteButton } from '@/components/FavouriteButton';
import { LoadingCard, Spinner } from '@/components/LoadingState';
import type { CompareResponse } from '@/app/api/compare/route';
import type { Lang } from '@/lib/types';

// Leaflet needs window; load the map only in the browser with a clean spinner fallback.
const MarketsMap = dynamic(
  () => import('@/components/MarketsMap').then((m) => m.MarketsMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-paper">
        <Spinner size={32} />
      </div>
    ),
  },
);

/** Only markets within this distance of the user are shown on the map and list. */
const MAX_DISTANCE_KM = 8.8;

type MarketPin = SearchableMarket & {
  hours_json?: Record<string, unknown>;
  distance_km?: number;
  basket_total_rm?: number;
};

type MapFilter = 'all' | 'pasar_basah' | 'mart';

function marketTypeTag(m: MarketPin, lang: Lang): string {
  return t(lang, m.market_type === 'mart' ? 'typeMart' : 'typeWet');
}

function useIsDesktop(): boolean | null {
  const [desktop, setDesktop] = useState<boolean | null>(null);
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const update = () => setDesktop(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return desktop;
}

function MapScreen() {
  const searchParams = useSearchParams();
  const isDesktop = useIsDesktop();
  const [lang, setLang] = useState<Lang>('ms');
  const [markets, setMarkets] = useState<MarketPin[]>([]);
  const [compare, setCompare] = useState<CompareResponse | null>(null);
  const [error, setError] = useState(false);
  const [me, setMe] = useState<GeoPoint | null>(null);
  const [meLabel, setMeLabel] = useState<string | null>(null);
  const [locateNotice, setLocateNotice] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [filter, setFilter] = useState<MapFilter>('all');
  const [openOnly, setOpenOnly] = useState(false);
  const [showAllAreas, setShowAllAreas] = useState(false);
  const [query, setQuery] = useState('');
  const [sheetOpen, setSheetOpen] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const { pos: userPos, label: areaLabel, source: userPosSource, outOfArea } = useUserPosition();
  const { meta, items } = useMeta();

  useEffect(() => {
    const f = searchParams.get('filter');
    if (f === 'pasar_basah' || f === 'mart') {
      setFilter(f);
    }
  }, [searchParams]);

  useEffect(() => {
    setLang(loadLang());
    const unsub = subscribeLang(setLang);
    fetch('/api/markets')
      .then((r) => {
        if (!r.ok) throw new Error('markets failed');
        return r.json() as Promise<{ markets: MarketPin[] }>;
      })
      .then((d) => setMarkets(d.markets))
      .catch(() => setError(true));
    return unsub;
  }, []);

  // Load basket comparison totals only when the shopper has chosen basket items.
  useEffect(() => {
    if (!meta) return;
    const stored = loadBasket().filter((b) => items.some((i) => i.id === b.item_id));
    if (stored.length === 0) return;

    const itemsQ = stored.map((b) => `${b.item_id}:${b.qty}`).join(',');
    const controller = new AbortController();
    fetch(`/api/compare?items=${encodeURIComponent(itemsQ)}`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('compare failed'))))
      .then((d: CompareResponse) => setCompare(d))
      .catch(() => {});
    return () => controller.abort();
  }, [meta, items]);

  function nearMe() {
    setLocating(true);
    setLocateNotice(null);
    if (!('geolocation' in navigator)) {
      setLocateNotice(t(lang, 'locationDeniedNotice'));
      setLocating(false);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const pt = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        if (isInServiceArea(pt)) {
          setMe(pt);
          setLocateNotice(null);
          reverseGeocode(pt).then((name) => {
            if (name) setMeLabel(name);
          });
        } else {
          setLocateNotice(t(lang, 'outOfAreaNotice'));
        }
        setLocating(false);
      },
      () => {
        setLocateNotice(t(lang, 'locationDeniedNotice'));
        setLocating(false);
      },
      { timeout: 10000 },
    );
  }

  const basketTotalById = useMemo(() => {
    if (!compare) return {} as Record<string, number>;
    return Object.fromEntries(
      compare.markets
        .filter((m) => m.items.some((i) => i.price_rm != null))
        .map((m) => [m.id, m.basket_total_rm]),
    );
  }, [compare]);

  const refPoint = me ?? userPos;
  const activeUserLabel = me ? meLabel ?? areaLabel : areaLabel;
  const activeUserSource = me ? 'gps' : userPosSource;
  const radiusEnforced = !showAllAreas && query.trim() === '';

  // Markets within 8.8 km by default (or all KL & Selangor when searching or "All KL & Selangor" toggled).
  // With a basket: cheapest first, then nearest. Without a basket: nearest first.
  const results = useMemo(() => {
    const searched = filterMarkets(markets, query);
    return searched
      .filter((m) => {
        if (filter === 'pasar_basah') {
          return m.market_type === 'pasar_basah';
        }
        if (filter === 'mart') {
          const group = m.market_subtype ?? m.market_type;
          return (
            group === 'mart' ||
            group === 'hypermarket' ||
            group === 'mini_mart' ||
            group === 'supermarket'
          );
        }
        return true;
      })
      .filter((m) => {
        if (!openOnly) return true;
        return openStatus(getSchedule(m)).open;
      })
      .filter((m) => m.lat != null && m.lng != null)
      .map((m) => ({
        ...m,
        distance_km:
          Math.round(haversineKm(refPoint, { lat: m.lat as number, lng: m.lng as number }) * 10) / 10,
        basket_total_rm: basketTotalById[m.id],
      }))
      .filter((m) => !radiusEnforced || m.distance_km <= MAX_DISTANCE_KM)
      .sort((a, b) => {
        const aPrice = a.basket_total_rm;
        const bPrice = b.basket_total_rm;
        if (aPrice != null && bPrice != null && aPrice !== bPrice) return aPrice - bPrice;
        if (aPrice != null && bPrice == null) return -1;
        if (aPrice == null && bPrice != null) return 1;
        return a.distance_km - b.distance_km;
      });
  }, [markets, filter, openOnly, query, refPoint, basketTotalById, radiusEnforced]);

  // "Cheapest" badge goes only to the cheapest market that is actually shown (within 30 km).
  const lowestMarketId = useMemo(() => {
    const priced = results.filter((m) => m.basket_total_rm != null);
    if (priced.length === 0) return null;
    return priced.reduce((best, m) =>
      (m.basket_total_rm as number) < (best.basket_total_rm as number) ? m : best,
    ).id;
  }, [results]);

  const center: GeoPoint = me ?? userPos;
  const searchPlaceholder = t(lang, 'mapSearchMobile');
  const selectedMarket = selected ? results.find((m) => m.id === selected) ?? null : null;
  const countUnit = results.length === 1 ? t(lang, 'marketSingular') : t(lang, 'marketsCount');

  const filterChips = (
    [
      ['all', 'allLabel'],
      ['pasar_basah', 'filterPasarBasah'],
      ['mart', 'filterMart'],
    ] as const
  ).map(([value, key]) => ({ value, key }));

  const chips = (
    <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="filters">
      {filterChips.map(({ value, key }) => (
        <button
          key={value}
          type="button"
          aria-pressed={filter === value}
          onClick={() => setFilter(value)}
          className={`h-10 whitespace-nowrap rounded-control px-3.5 text-sm font-bold shadow-sm transition active:scale-95 ${
            filter === value
              ? 'bg-emerald text-white'
              : 'border border-line bg-card text-ink'
          }`}
        >
          {t(lang, key)}
        </button>
      ))}
      <button
        type="button"
        aria-pressed={openOnly}
        onClick={() => setOpenOnly((v) => !v)}
        className={`h-10 whitespace-nowrap rounded-control px-3.5 text-sm font-bold shadow-sm transition active:scale-95 ${
          openOnly
            ? 'bg-terracotta text-white'
            : 'border border-line bg-card text-ink'
        }`}
      >
        {t(lang, 'openNowFilter')}
      </button>
      <button
        type="button"
        aria-pressed={showAllAreas}
        onClick={() => setShowAllAreas((v) => !v)}
        className={`h-10 whitespace-nowrap rounded-control px-3.5 text-sm font-bold shadow-sm transition active:scale-95 ${
          showAllAreas
            ? 'bg-emerald text-white'
            : 'border border-line bg-card text-ink'
        }`}
      >
        {showAllAreas
          ? t(lang, 'mapAllAreas')
          : tf(lang, 'mapWithinRadius', { km: MAX_DISTANCE_KM })}
      </button>
    </div>
  );

  const activeNotice = locateNotice ?? (outOfArea ? t(lang, 'outOfAreaNotice') : null);

  const searchBox = (
    <div className="flex min-h-[44px] items-center gap-2 rounded-control border border-line bg-card px-3 shadow-sm">
      <Search size={18} aria-hidden="true" className="shrink-0 text-emerald" />
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={searchPlaceholder}
        aria-label={searchPlaceholder}
        className="min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-muted"
      />
    </div>
  );

  return (
    <div className="fixed inset-0 flex flex-col bg-paper lg:static lg:inset-auto">
      {/* ===== Phone: full-screen map above BottomNav ===== */}
      <div className="relative flex flex-1 flex-col lg:hidden">
        <div className="absolute top-3 inset-x-3 z-20 flex flex-col gap-2">
          {searchBox}
          {chips}
          {activeNotice && (
            <div
              role="status"
              className="flex items-center justify-between gap-2 rounded-control border border-line bg-card/95 px-3 py-2 text-xs font-semibold text-ink shadow-sm"
            >
              <span>{activeNotice}</span>
              {locateNotice && (
                <button
                  type="button"
                  onClick={() => setLocateNotice(null)}
                  aria-label={t(lang, 'closeLabel')}
                  className="shrink-0 text-muted hover:text-ink"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              )}
            </div>
          )}
        </div>

        <div
          className={`map-mobile-chrome absolute inset-x-0 top-0 bottom-[56px] z-0${activeNotice ? ' has-notice' : ''}`}
          role="application"
          aria-label={t(lang, 'mapTitle')}
        >
          {error ? (
            <div role="alert" className="absolute top-32 inset-x-3 z-20 rounded-card border border-line bg-card p-4 shadow-md">
              <p className="text-base font-bold">{t(lang, 'mapError')}</p>
              <button
                type="button"
                onClick={() => location.reload()}
                className="mt-2 h-12 rounded-control bg-emerald px-4 text-base font-bold text-white"
              >
                {t(lang, 'errorRetry')}
              </button>
            </div>
          ) : markets.length === 0 ? (
            <div className="flex h-full items-center justify-center px-6">
              <LoadingCard lang={lang} label={t(lang, 'mapLoading')} className="w-full max-w-[260px]" />
            </div>
          ) : isDesktop === false ? (
            <MarketsMap
              center={center}
              userPosition={refPoint}
              userLabel={activeUserLabel}
              userPositionSource={activeUserSource}
              radiusKm={radiusEnforced ? MAX_DISTANCE_KM : null}
              markets={results}
              lang={lang}
              onSelectMarket={(id) => {
                setSelected(id);
                setSheetOpen(true);
              }}
            />
          ) : null}
        </div>

        {/* Bottom sheet docked cleanly above BottomNav; locate button floats above sheet */}
        <div className="pointer-events-none absolute inset-x-0 bottom-[calc(56px+env(safe-area-inset-bottom,0px))] z-20">
          <div className="relative mx-auto max-w-md">
            <button
              type="button"
              onClick={nearMe}
              disabled={locating}
              aria-label={t(lang, 'nearMe')}
              className="pointer-events-auto absolute -top-14 right-3 flex h-11 w-11 items-center justify-center rounded-control border border-line bg-card text-emerald shadow-md transition active:scale-95 disabled:opacity-40"
            >
              <Crosshair size={20} aria-hidden="true" />
            </button>

            <div className="glass-bar pointer-events-auto rounded-t-card border-t border-ink/10 shadow-2xl">
              <button
                type="button"
                onClick={() => setSheetOpen(!sheetOpen)}
                aria-expanded={sheetOpen}
                className="flex min-h-[44px] w-full items-center justify-center gap-1.5 text-xs font-bold text-muted"
                aria-label={selected ? t(lang, 'marketDetails') : t(lang, 'nearMe')}
              >
                {sheetOpen ? (
                  <ChevronDown size={20} aria-hidden="true" />
                ) : (
                  <>
                    <ChevronUp size={20} aria-hidden="true" />
                    <span>
                      {results.length} {countUnit}
                    </span>
                  </>
                )}
              </button>

              {sheetOpen && (
                <div className="px-4 pb-3">
                  {selectedMarket ? (
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 flex-1 items-start gap-3">
                          <MarketImage market={selectedMarket} variant="thumb" className="h-14 w-14" />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-[11px] font-bold tracking-wide text-muted">
                                {marketTypeTag(selectedMarket, lang)}
                              </span>
                              {selectedMarket.id === lowestMarketId && (
                                <span className="rounded-badge bg-savings px-2 py-0.5 text-[11px] font-bold text-emerald">
                                  {t(lang, 'compareCheapest')}
                                </span>
                              )}
                              {selectedMarket.status === 'pending' && (
                                <span className="rounded-badge border border-high px-1.5 py-0.5 text-[11px] font-bold text-high">
                                  {t(lang, 'newMarketLabel')}
                                </span>
                              )}
                            </div>
                            <h2 className="mt-0.5 text-lg font-bold leading-snug">{selectedMarket.name}</h2>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              <OpenBadge market={selectedMarket} lang={lang} />
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs font-medium text-muted">
                              {selectedMarket.distance_km != null && (
                                <span className="rm-nums whitespace-nowrap">
                                  {selectedMarket.distance_km.toFixed(1)} {t(lang, 'distanceKm')}
                                </span>
                              )}
                              <span className="inline-flex items-center gap-1">
                                <Clock size={12} aria-hidden="true" className="shrink-0" />
                                {formatSchedule(getSchedule(selectedMarket), lang)}
                              </span>
                            </div>
                            {selectedMarket.basket_total_rm != null && (
                              <p className="rm-nums mt-1.5 text-sm font-extrabold text-emerald">
                                {t(lang, 'homeBasketTotal')}:{' '}
                                <span className="whitespace-nowrap">
                                  RM {selectedMarket.basket_total_rm.toFixed(2)}
                                </span>
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="flex shrink-0 flex-col items-center gap-1">
                          <button
                            type="button"
                            aria-label={t(lang, 'closeLabel')}
                            onClick={() => setSelected(null)}
                            className="flex h-9 w-9 items-center justify-center rounded-control text-muted hover:bg-savings"
                          >
                            <X size={18} aria-hidden="true" />
                          </button>
                          <FavouriteButton marketId={selectedMarket.id} lang={lang} />
                        </div>
                      </div>
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <Link
                          href={`/market/${selectedMarket.id}`}
                          className="flex h-12 items-center justify-center rounded-control bg-emerald px-3 text-sm font-bold text-white sm:text-base"
                        >
                          {t(lang, 'marketDetails')}
                        </Link>
                        <WazeLink market={selectedMarket} lang={lang} variant="button" className="w-full" />
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center justify-between">
                        <h2 className="text-lg font-bold">{t(lang, 'nearMe')}</h2>
                        <span className="rm-nums text-sm font-bold text-muted">
                          {results.length} {countUnit}
                        </span>
                      </div>
                      <ul className="mt-2 flex max-h-[34vh] flex-col gap-2 overflow-y-auto pb-1">
                        {results.length === 0 && (
                          <li className="py-4 text-sm font-medium text-muted">
                            {t(lang, 'noMatchingMarkets')}
                          </li>
                        )}
                        {results.slice(0, 20).map((m) => (
                          <li
                            key={m.id}
                            className="flex flex-col gap-2 rounded-control border border-line bg-card/90 p-2.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => setSelected(m.id)}
                                className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                              >
                                <MarketImage market={m} variant="thumb" className="h-11 w-11" />
                                <div className="min-w-0 flex-1">
                                  <p className="text-sm font-bold leading-snug text-ink">{m.name}</p>
                                  <p className="mt-0.5 text-xs font-medium text-muted">
                                    {m.distance_km != null && (
                                      <span className="rm-nums whitespace-nowrap">
                                        {m.distance_km.toFixed(1)} {t(lang, 'distanceKm')} ·{' '}
                                      </span>
                                    )}
                                    <span>{formatSchedule(getSchedule(m), lang)}</span>
                                  </p>
                                </div>
                              </button>
                              <div className="flex shrink-0 flex-col items-end gap-1">
                                {m.basket_total_rm != null && (
                                  <span className="rm-nums whitespace-nowrap text-sm font-extrabold text-emerald">
                                    RM {m.basket_total_rm.toFixed(2)}
                                  </span>
                                )}
                                {m.id === lowestMarketId && (
                                  <span className="rounded-badge bg-savings px-1.5 py-0.5 text-[10px] font-bold text-emerald">
                                    {t(lang, 'mapLowest')}
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <OpenBadge market={m} lang={lang} compact />
                                {m.status === 'pending' && (
                                  <span className="rounded-badge border border-high px-1.5 py-0.5 text-[10px] font-bold text-high">
                                    {t(lang, 'newMarketLabel')}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5">
                                <WazeLink market={m} lang={lang} variant="compact" />
                                <FavouriteButton marketId={m.id} lang={lang} />
                              </div>
                            </div>
                          </li>
                        ))}
                      </ul>
                      <Link
                        href="/market/new"
                        className="mt-2 flex min-h-[44px] items-center justify-center rounded-control bg-emerald text-base font-bold text-white"
                      >
                        {t(lang, 'addMarket')}
                      </Link>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        <BottomNav lang={lang} />
      </div>

      {/* ===== Laptop: split view with list left, large map right ===== */}
      <div className="hidden grid-cols-12 gap-6 lg:grid">
        <section className="col-span-5 flex flex-col gap-4">
          <div className="flex items-baseline justify-between">
            <h1 className="text-2xl font-bold">{t(lang, 'mapTitle')}</h1>
            <span className="rm-nums text-sm font-bold text-muted">
              {results.length} {countUnit}
            </span>
          </div>
          {searchBox}
          {chips}
          {activeNotice && (
            <div
              role="status"
              className="flex items-center justify-between gap-2 rounded-control border border-line bg-card px-3 py-2 text-xs font-semibold text-ink shadow-sm"
            >
              <span>{activeNotice}</span>
              {locateNotice && (
                <button
                  type="button"
                  onClick={() => setLocateNotice(null)}
                  aria-label={t(lang, 'closeLabel')}
                  className="shrink-0 text-muted hover:text-ink"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          {error && (
            <div role="alert" className="rounded-card border border-line bg-card p-4">
              <p className="text-base font-bold">{t(lang, 'mapError')}</p>
              <button
                type="button"
                onClick={() => location.reload()}
                className="mt-2 h-12 rounded-control bg-emerald px-4 text-base font-bold text-white"
              >
                {t(lang, 'errorRetry')}
              </button>
            </div>
          )}

          {!error && markets.length === 0 && (
            <LoadingCard lang={lang} label={t(lang, 'loadingMarkets')} />
          )}

          {!error && markets.length > 0 && results.length === 0 && (
            <p role="status" className="rounded-card border border-line bg-card p-4 text-sm font-medium text-muted">
              {t(lang, 'noMatchingMarkets')}
            </p>
          )}

          <ul id="market-list" className="flex flex-col gap-3">
            {results.map((m) => (
              <li
                key={m.id}
                className={`rounded-card border bg-card p-4 shadow-sm ${
                  selected === m.id ? 'border-emerald' : 'border-line'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <MarketImage market={m} variant="thumb" className="h-14 w-14" />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-bold tracking-wide text-muted">
                          {marketTypeTag(m, lang)}
                        </span>
                        {m.id === lowestMarketId && (
                          <span className="rounded-badge bg-savings px-2 py-0.5 text-[11px] font-bold text-emerald">
                            {t(lang, 'compareCheapest')}
                          </span>
                        )}
                        {m.status === 'pending' && (
                          <span className="rounded-badge border border-high px-2 py-0.5 text-[11px] font-bold text-high">
                            {t(lang, 'newMarketLabel')}
                          </span>
                        )}
                      </div>
                      <h3 className="mt-0.5 text-lg font-bold leading-snug">{m.name}</h3>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <OpenBadge market={m} lang={lang} compact />
                      </div>
                      <p className="mt-1 flex items-center gap-1 text-xs font-medium text-muted">
                        <Clock size={12} aria-hidden="true" className="shrink-0" />
                        <span>{formatSchedule(getSchedule(m), lang)}</span>
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    {m.basket_total_rm != null && (
                      <p className="rm-nums whitespace-nowrap text-base font-extrabold text-emerald">
                        RM {m.basket_total_rm.toFixed(2)}
                      </p>
                    )}
                    {m.distance_km != null && (
                      <span className="rm-nums whitespace-nowrap text-xs font-bold text-muted">
                        {m.distance_km.toFixed(1)} {t(lang, 'distanceKm')}
                      </span>
                    )}
                    <FavouriteButton marketId={m.id} lang={lang} />
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <Link
                    href={`/market/${m.id}`}
                    className="text-sm font-semibold text-emerald hover:underline"
                  >
                    {t(lang, 'marketDetails')}
                  </Link>
                  <WazeLink market={m} lang={lang} variant="compact" />
                </div>
              </li>
            ))}
          </ul>

          <Link
            href="/market/new"
            className="flex h-12 w-full items-center justify-center gap-2 rounded-control bg-emerald text-base font-bold text-white hover:bg-emerald-hover"
          >
            <Plus size={18} aria-hidden="true" />
            {t(lang, 'addMarket')}
          </Link>
        </section>

        <section className="col-span-7">
          <div className="relative sticky top-20 h-[calc(100vh-7rem)] min-h-[560px] overflow-hidden rounded-card border border-line shadow-sm" role="application" aria-label={t(lang, 'mapTitle')}>
            {markets.length > 0 && !error ? (
              isDesktop === true ? (
                <MarketsMap
                  center={center}
                  userPosition={refPoint}
                  userLabel={activeUserLabel}
                  userPositionSource={activeUserSource}
                  radiusKm={radiusEnforced ? MAX_DISTANCE_KM : null}
                  markets={results}
                  lang={lang}
                  onSelectMarket={setSelected}
                />
              ) : null
            ) : (
              <div className="flex h-full items-center justify-center bg-paper p-6">
                <LoadingCard lang={lang} label={t(lang, 'mapLoading')} className="w-full max-w-[260px]" />
              </div>
            )}
            <button
              type="button"
              onClick={nearMe}
              disabled={locating}
              aria-label={t(lang, 'nearMe')}
              title={t(lang, 'nearMe')}
              className="absolute bottom-4 right-4 z-[450] flex h-11 w-11 items-center justify-center rounded-control border border-line bg-card text-emerald shadow-md transition hover:border-emerald/50 active:scale-95 disabled:opacity-40"
            >
              <Crosshair size={20} aria-hidden="true" />
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}

export default function MapPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center">
          <Spinner size={32} />
        </div>
      }
    >
      <MapScreen />
    </Suspense>
  );
}