'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { Search, Plus, Crosshair, ChevronDown, ChevronUp, X, Clock } from 'lucide-react';
import { t } from '@/lib/i18n';
import { DEFAULT_BASKET_CODES, loadBasket, loadLang, saveLang, subscribeLang } from '@/lib/basket-store';
import { haversineKm, type GeoPoint } from '@/lib/geo';
import { filterMarkets, type SearchableMarket } from '@/lib/market-search';
import { useMeta } from '@/lib/use-meta';
import { LanguageToggle } from '@/components/LanguageToggle';
import { BottomNav } from '@/components/BottomNav';
import { MarketImage } from '@/components/MarketImage';
import { WazeLink } from '@/components/WazeLink';
import type { CompareResponse } from '@/app/api/compare/route';
import type { Lang } from '@/lib/types';

// Leaflet needs window; load the map only in the browser.
const MarketsMap = dynamic(
  () => import('@/components/MarketsMap').then((m) => m.MarketsMap),
  { ssr: false, loading: () => <div className="w-full h-full bg-paper" /> },
);

type MarketPin = SearchableMarket & {
  hours_json?: Record<string, string>;
  distance_km?: number;
  basket_total_rm?: number;
};

const DEFAULT_CENTER: GeoPoint = { lat: 3.139, lng: 101.6869 };

function hoursSummary(market: MarketPin, lang: Lang): string {
  const entries = Object.values(market.hours_json ?? {}).filter(Boolean);
  if (entries.length > 0) return entries[0];
  return market.market_type === 'mart' ? t(lang, 'typicalMartHours') : t(lang, 'typicalWetHours');
}

/**
 * Market discovery (design doc §04):
 * - Laptop: split view with searchable market list, filters, and add-market left;
 *   large map with pins right.
 * - Phone: full-screen map above BottomNav, search/filters on top, collapsible
 *   bottom sheet with distance, typical opening hours, and basket totals.
 */
export default function MapPage() {
  const [lang, setLang] = useState<Lang>('ms');
  const [markets, setMarkets] = useState<MarketPin[]>([]);
  const [compare, setCompare] = useState<CompareResponse | null>(null);
  const [error, setError] = useState(false);
  const [me, setMe] = useState<GeoPoint | null>(null);
  const [locating, setLocating] = useState(false);
  const [filter, setFilter] = useState<'all' | 'pasar' | 'mart'>('all');
  const [query, setQuery] = useState('');
  const [sheetOpen, setSheetOpen] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const { meta, idByCode, items } = useMeta();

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

  // Load basket comparison totals so every market shows RM total and cheapest status.
  useEffect(() => {
    if (!meta) return;
    const stored = loadBasket().filter((b) => items.some((i) => i.id === b.item_id));
    const effectiveBasket =
      stored.length > 0
        ? stored
        : DEFAULT_BASKET_CODES.map((c) => idByCode[c])
            .filter(Boolean)
            .map((id) => ({ item_id: id as string, qty: 1 }));
    if (effectiveBasket.length === 0) return;

    const itemsQ = effectiveBasket.map((b) => `${b.item_id}:${b.qty}`).join(',');
    const controller = new AbortController();
    fetch(`/api/compare?items=${encodeURIComponent(itemsQ)}`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('compare failed'))))
      .then((d: CompareResponse) => setCompare(d))
      .catch(() => {});
    return () => controller.abort();
  }, [meta, idByCode, items]);

  function nearMe() {
    setLocating(true);
    if (!('geolocation' in navigator)) {
      setLocating(false);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setMe({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
      },
      () => setLocating(false),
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

  const lowestMarketId = useMemo(() => {
    if (!compare) return null;
    const priced = compare.markets
      .filter((m) => m.items.some((i) => i.price_rm != null))
      .sort((a, b) => a.basket_total_rm - b.basket_total_rm);
    return priced[0]?.id ?? null;
  }, [compare]);

  const refPoint = me ?? DEFAULT_CENTER;

  const results = useMemo(() => {
    const searched = filterMarkets(markets, query);
    return searched
      .filter((m) => {
        if (filter === 'all') return true;
        const group = m.market_subtype ?? m.market_type;
        if (filter === 'pasar') return group === 'pasar_basah' || group === 'pasar_malam';
        return (
          group === 'mart' ||
          group === 'hypermarket' ||
          group === 'mini_mart' ||
          group === 'supermarket'
        );
      })
      .map((m) => ({
        ...m,
        distance_km:
          m.lat != null && m.lng != null
            ? Math.round(haversineKm(refPoint, { lat: m.lat, lng: m.lng }) * 10) / 10
            : undefined,
        basket_total_rm: basketTotalById[m.id],
      }))
      .sort((a, b) => {
        if (a.distance_km != null && b.distance_km != null) return a.distance_km - b.distance_km;
        if (a.distance_km != null) return -1;
        if (b.distance_km != null) return 1;
        return a.name.localeCompare(b.name);
      });
  }, [markets, filter, query, refPoint, basketTotalById]);

  const center: GeoPoint = me ?? DEFAULT_CENTER;
  const searchPlaceholder = t(lang, 'mapSearchMobile');
  const selectedMarket = selected ? results.find((m) => m.id === selected) ?? null : null;
  const countUnit = results.length === 1 ? t(lang, 'marketSingular') : t(lang, 'marketsCount');

  const filterChips = (
    [
      ['all', 'allLabel'],
      ['pasar', 'filterPasarBasah'],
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
          className={`h-10 whitespace-nowrap rounded-control px-4 text-sm font-bold shadow-sm transition active:scale-95 ${
            filter === value
              ? 'bg-emerald text-white'
              : 'border border-line bg-card text-ink'
          }`}
        >
          {t(lang, key)}
        </button>
      ))}
    </div>
  );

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
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">{searchBox}</div>
            <LanguageToggle
              lang={lang}
              onToggle={(l) => {
                setLang(l);
                saveLang(l);
              }}
            />
          </div>
          {chips}
        </div>

        <div
          className="map-mobile-chrome absolute inset-x-0 top-0 bottom-[56px] z-0"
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
            <p role="status" className="absolute top-32 inset-x-3 z-20 rounded-control bg-card/90 px-3 py-2 text-base font-medium text-muted shadow-sm">
              {t(lang, 'mapLoading')}
            </p>
          ) : (
            <MarketsMap
              center={center}
              markets={results}
              lang={lang}
              onSelectMarket={(id) => {
                setSelected(id);
                setSheetOpen(true);
              }}
            />
          )}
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
                        <div className="flex min-w-0 items-start gap-3">
                          <MarketImage market={selectedMarket} variant="thumb" className="h-14 w-14" />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] font-bold tracking-wide text-muted">
                                {t(lang, selectedMarket.market_type === 'mart' ? 'typeMart' : 'typeWet')}
                              </span>
                              {selectedMarket.id === lowestMarketId && (
                                <span className="rounded-badge bg-savings px-2 py-0.5 text-[11px] font-bold text-emerald">
                                  {t(lang, 'compareCheapest')}
                                </span>
                              )}
                            </div>
                            <h2 className="text-xl font-bold">{selectedMarket.name}</h2>
                            <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm font-medium text-muted">
                              {selectedMarket.distance_km != null && (
                                <span className="rm-nums">
                                  {selectedMarket.distance_km.toFixed(1)} {t(lang, 'distanceKm')}
                                </span>
                              )}
                              <span className="inline-flex items-center gap-1">
                                <Clock size={13} aria-hidden="true" />
                                {hoursSummary(selectedMarket, lang)}
                              </span>
                            </div>
                            {selectedMarket.basket_total_rm != null && (
                              <p className="rm-nums mt-1 text-base font-extrabold text-emerald">
                                {t(lang, 'homeBasketTotal')}: RM {selectedMarket.basket_total_rm.toFixed(2)}
                              </p>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          aria-label={t(lang, 'closeLabel')}
                          onClick={() => setSelected(null)}
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control text-muted hover:bg-savings"
                        >
                          <X size={18} aria-hidden="true" />
                        </button>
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
                      <ul className="mt-2 flex max-h-[30vh] flex-col gap-1.5 overflow-y-auto pb-1">
                        {results.length === 0 && (
                          <li className="py-4 text-base font-medium text-muted">
                            {t(lang, 'noPricesYet')}
                          </li>
                        )}
                        {results.slice(0, 12).map((m) => (
                          <li key={m.id} className="flex items-center gap-2 rounded-control border border-line px-2.5 py-2">
                            <button
                              type="button"
                              onClick={() => setSelected(m.id)}
                              className="flex min-h-[44px] min-w-0 flex-1 items-center justify-between gap-2 text-left"
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                <MarketImage market={m} variant="thumb" className="h-10 w-10" />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span className="truncate text-base font-semibold">{m.name}</span>
                                    {m.id === lowestMarketId && (
                                      <span className="shrink-0 rounded-badge bg-savings px-1.5 py-0.5 text-[11px] font-bold text-emerald">
                                        {t(lang, 'mapLowest')}
                                      </span>
                                    )}
                                  </div>
                                  <p className="mt-0.5 flex items-center gap-2 text-xs font-medium text-muted">
                                    {m.distance_km != null && (
                                      <span className="rm-nums">
                                        {m.distance_km.toFixed(1)} {t(lang, 'distanceKm')}
                                      </span>
                                    )}
                                    <span className="truncate">{hoursSummary(m, lang)}</span>
                                  </p>
                                </div>
                              </div>
                              {m.basket_total_rm != null && (
                                <span className="rm-nums shrink-0 text-sm font-extrabold text-emerald">
                                  RM {m.basket_total_rm.toFixed(2)}
                                </span>
                              )}
                            </button>
                            <WazeLink market={m} lang={lang} variant="compact" className="shrink-0" />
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
            <p role="status" className="text-base font-medium text-muted">
              {t(lang, 'loadingMarkets')}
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
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-bold tracking-wide text-muted">
                          {t(lang, m.market_type === 'mart' ? 'typeMart' : 'typeWet')}
                        </span>
                        {m.id === lowestMarketId && (
                          <span className="rounded-badge bg-savings px-2 py-0.5 text-[11px] font-bold text-emerald">
                            {t(lang, 'compareCheapest')}
                          </span>
                        )}
                      </div>
                      <h3 className="text-lg font-bold">{m.name}</h3>
                      <p className="mt-0.5 flex items-center gap-1 text-xs font-medium text-muted">
                        <Clock size={12} aria-hidden="true" />
                        {hoursSummary(m, lang)}
                      </p>
                      {m.status === 'pending' && (
                        <span className="rounded-badge border border-high px-2 text-xs font-bold text-high">
                          {t(lang, 'newMarketLabel')}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    {m.basket_total_rm != null && (
                      <p className="rm-nums text-base font-extrabold text-emerald">
                        RM {m.basket_total_rm.toFixed(2)}
                      </p>
                    )}
                    {m.distance_km != null && (
                      <span className="rm-nums text-xs font-bold text-muted">
                        {m.distance_km.toFixed(1)} {t(lang, 'distanceKm')}
                      </span>
                    )}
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
          <div className="h-full min-h-[560px] overflow-hidden rounded-card border border-line shadow-sm" role="application" aria-label={t(lang, 'mapTitle')}>
            {markets.length > 0 && !error ? (
              <MarketsMap center={center} markets={results} lang={lang} onSelectMarket={setSelected} />
            ) : (
              <div className="flex h-full items-center justify-center text-base font-medium text-muted">
                {t(lang, 'mapLoading')}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
