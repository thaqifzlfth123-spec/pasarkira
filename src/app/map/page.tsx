'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { Search, Plus, Crosshair, ChevronDown, X } from 'lucide-react';
import { t } from '@/lib/i18n';
import { loadLang, saveLang } from '@/lib/basket-store';
import { marketsWithin, type GeoPoint } from '@/lib/geo';
import { filterMarkets, type SearchableMarket } from '@/lib/market-search';
import { LanguageToggle } from '@/components/LanguageToggle';
import { BottomNav } from '@/components/BottomNav';
import type { Lang } from '@/lib/types';

// Leaflet needs window; load the map only in the browser.
const MarketsMap = dynamic(
  () => import('@/components/MarketsMap').then((m) => m.MarketsMap),
  { ssr: false, loading: () => <div className="w-full h-full bg-paper" /> },
);

type MarketPin = SearchableMarket & { distance_km?: number };

const DEFAULT_CENTER: GeoPoint = { lat: 3.16, lng: 101.69 };

/**
 * Market discovery (design doc §04):
 * - Laptop: split view — searchable market list, filters and add-market on
 *   the left; large map with pins on the right.
 * - Phone: full-screen map, search and filters on top, draggable bottom
 *   sheet showing one selected market or the nearby list.
 */
export default function MapPage() {
  const [lang, setLang] = useState<Lang>('ms');
  const [markets, setMarkets] = useState<MarketPin[]>([]);
  const [error, setError] = useState(false);
  const [me, setMe] = useState<GeoPoint | null>(null);
  const [locating, setLocating] = useState(false);
  const [filter, setFilter] = useState<'all' | 'pasar' | 'mart'>('all');
  const [query, setQuery] = useState('');
  const [sheetOpen, setSheetOpen] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    setLang(loadLang());
    fetch('/api/markets')
      .then((r) => {
        if (!r.ok) throw new Error('markets failed');
        return r.json() as Promise<{ markets: MarketPin[] }>;
      })
      .then((d) => setMarkets(d.markets))
      .catch(() => setError(true));
  }, []);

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

  const visible = useMemo(() => {
    const searched = filterMarkets(markets, query);
    return searched
      .filter((m) => m.lat != null && m.lng != null)
      .filter((m) => {
        if (filter === 'all') return true;
        const group = m.market_subtype ?? m.market_type;
        if (filter === 'pasar') return group === 'pasar_basah' || group === 'pasar_malam';
        return group === 'mart' || group === 'hypermarket' || group === 'mini_mart';
      })
      .sort((a, b) => {
        if (!me) return 0;
        const da = Math.hypot((a.lat as number) - me.lat, (a.lng as number) - me.lng);
        const db = Math.hypot((b.lat as number) - me.lat, (b.lng as number) - me.lng);
        return da - db;
      });
  }, [markets, filter, me, query]);

  const results = me
    ? (marketsWithin(visible as never, me, 100) as Array<MarketPin & { distance_km: number }>)
    : (visible as Array<MarketPin & { distance_km?: number }>);

  const center: GeoPoint = me ?? DEFAULT_CENTER;
  const searchPlaceholder = lang === 'ms' ? t(lang, 'mapSearchMobile') : t(lang, 'mapSearchMobile');
  const selectedMarket = selected ? markets.find((m) => m.id === selected) : null;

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
          className={`h-10 whitespace-nowrap rounded-control px-4 text-sm font-bold shadow-sm ${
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
    <div className="flex min-h-[48px] items-center gap-2 rounded-control border border-line bg-card px-3 shadow-sm">
      <Search size={18} aria-hidden="true" className="text-emerald" />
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
      {/* ===== Phone: full-screen map, search/filters on top ===== */}
      <div className="flex flex-1 flex-col lg:hidden">
        <div className="absolute top-3 inset-x-3 z-[1000] flex flex-col gap-2">
          <div className="flex gap-2">
            <div className="flex-1">{searchBox}</div>
            <LanguageToggle
              lang={lang}
              onToggle={(l) => {
                setLang(l);
                saveLang(l);
                document.documentElement.lang = l;
              }}
            />
          </div>
          {chips}
        </div>

        <div className="absolute inset-0" role="application" aria-label={t(lang, 'mapTitle')}>
          {error ? (
            <div role="alert" className="absolute top-28 inset-x-3 z-[1001] rounded-card border border-line bg-card p-4">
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
            <p role="status" className="absolute top-28 inset-x-3 z-[1001] text-base font-medium text-muted">
              {t(lang, 'mapLoading')}
            </p>
          ) : (
            <MarketsMap center={center} markets={results} lang={lang} />
          )}
        </div>

        {/* Locate button, right side above the sheet */}
        <button
          type="button"
          onClick={nearMe}
          disabled={locating}
          aria-label={t(lang, 'nearMe')}
          className="absolute bottom-[240px] right-3 z-[1000] flex h-11 w-11 items-center justify-center rounded-control border border-line bg-card text-emerald shadow-md disabled:opacity-40"
        >
          <Crosshair size={20} aria-hidden="true" />
        </button>

        {/* Draggable bottom sheet: one selected market or the nearby list */}
        <div className="absolute bottom-14 inset-x-0 z-[1000]">
          <div className="mx-auto max-w-md rounded-t-card border-t border-line bg-card shadow-2xl safe-bottom">
            <button
              type="button"
              onClick={() => setSheetOpen(!sheetOpen)}
              aria-expanded={sheetOpen}
              className="flex min-h-[44px] w-full items-center justify-center"
              aria-label={selected ? t(lang, 'marketDetails') : t(lang, 'nearMe')}
            >
              <ChevronDown size={20} aria-hidden="true" className="text-muted" />
            </button>

            {sheetOpen && (
              <div className="px-4 pb-3">
                {selectedMarket ? (
                  <div>
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="text-[11px] font-bold tracking-wide text-muted">
                          {t(lang, selectedMarket.market_type === 'mart' ? 'typeMart' : 'typeWet')}
                        </span>
                        <h2 className="text-xl font-bold">{selectedMarket.name}</h2>
                        {selectedMarket.distance_km != null && (
                          <p className="text-sm font-medium text-muted">
                            {selectedMarket.distance_km} {t(lang, 'distanceKm')}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        aria-label={t(lang, 'snapEdit')}
                        onClick={() => setSelected(null)}
                        className="flex h-11 w-11 items-center justify-center rounded-control text-muted hover:bg-savings"
                      >
                        <X size={18} aria-hidden="true" />
                      </button>
                    </div>
                    <Link
                      href={`/market/${selectedMarket.id}`}
                      className="mt-3 flex h-12 items-center justify-center rounded-control bg-emerald text-base font-bold text-white"
                    >
                      {t(lang, 'marketDetails')}
                    </Link>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between">
                      <h2 className="text-lg font-bold">{t(lang, 'nearMe')}</h2>
                      <span className="rm-nums text-sm font-bold text-muted">
                        {results.length} {t(lang, 'itemsCount')}
                      </span>
                    </div>
                    <ul className="mt-2 flex max-h-[34vh] flex-col gap-1 overflow-y-auto pb-1">
                      {results.length === 0 && (
                        <li className="py-4 text-base font-medium text-muted">
                          {t(lang, 'noPricesYet')}
                        </li>
                      )}
                      {results.slice(0, 12).map((m) => (
                        <li key={m.id} className="rounded-control border border-line px-3">
                          <button
                            type="button"
                            onClick={() => setSelected(m.id)}
                            className="flex min-h-[48px] w-full items-center justify-between gap-2"
                          >
                            <span className="text-base font-semibold">{m.name}</span>
                            {m.distance_km != null && (
                              <span className="rm-nums text-sm font-bold text-muted">
                                {m.distance_km} {t(lang, 'distanceKm')}
                              </span>
                            )}
                          </button>
                        </li>
                      ))}
                    </ul>
                    <Link
                      href="/market/new"
                      className="mt-2 flex min-h-[48px] items-center justify-center rounded-control bg-emerald text-base font-bold text-white"
                    >
                      {t(lang, 'addMarket')}
                    </Link>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        <BottomNav lang={lang} />
      </div>

      {/* ===== Laptop: split view — list left, large map right ===== */}
      <div className="hidden grid-cols-12 gap-6 lg:grid">
        <section className="col-span-5 flex flex-col gap-4">
          <h1 className="text-2xl font-bold">{t(lang, 'mapTitle')}</h1>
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
              {t(lang, 'mapLoading')}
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
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-[11px] font-bold tracking-wide text-muted">
                      {t(lang, m.market_type === 'mart' ? 'typeMart' : 'typeWet')}
                    </span>
                    <h3 className="text-lg font-bold">{m.name}</h3>
                    {m.status === 'pending' && (
                      <span className="rounded-badge border border-high px-2 text-xs font-bold text-high">
                        {t(lang, 'newMarketLabel')}
                      </span>
                    )}
                  </div>
                  {m.distance_km != null && (
                    <span className="rm-nums text-sm font-bold text-muted">
                      {m.distance_km} {t(lang, 'distanceKm')}
                    </span>
                  )}
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <Link
                    href={`/market/${m.id}`}
                    className="text-sm font-semibold text-emerald hover:underline"
                  >
                    {t(lang, 'marketDetails')}
                  </Link>
                  {m.lat != null && m.lng != null && (
                    <a
                      href={`https://www.openstreetmap.org/?mlat=${m.lat}&mlon=${m.lng}#map=17/${m.lat}/${m.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm font-medium text-muted hover:text-emerald"
                    >
                      {lang === 'ms' ? 'Arah' : 'Directions'}
                    </a>
                  )}
                </div>
              </li>
            ))}
          </ul>

          <button
            type="button"
            onClick={() => (window.location.href = '/market/new')}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-control bg-emerald text-base font-bold text-white hover:bg-emerald-hover"
          >
            <Plus size={18} aria-hidden="true" />
            {t(lang, 'addMarket')}
          </button>
        </section>

        <section className="col-span-7">
          <div className="h-full min-h-[560px] overflow-hidden rounded-card border border-line shadow-sm" role="application" aria-label={t(lang, 'mapTitle')}>
            {markets.length > 0 && !error ? (
              <MarketsMap center={center} markets={results} lang={lang} />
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
