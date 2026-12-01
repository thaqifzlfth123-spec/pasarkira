'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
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

export default function MapPage() {
  const [lang, setLang] = useState<Lang>('ms');
  const [markets, setMarkets] = useState<MarketPin[]>([]);
  const [error, setError] = useState(false);
  const [me, setMe] = useState<GeoPoint | null>(null);
  const [locating, setLocating] = useState(false);
  const [filter, setFilter] = useState<'all' | 'pasar' | 'mart'>('all');
  const [query, setQuery] = useState('');
  const [sheetOpen, setSheetOpen] = useState(true);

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
  const searchPlaceholder = lang === 'ms' ? 'Cari pasar di sini' : 'Search markets here';

  return (
    <div className="fixed inset-0 flex flex-col">
      {/* Floating search bar + chips, Google-Maps-style over full-bleed map */}
      <div className="absolute top-3 inset-x-3 z-[1000] flex flex-col gap-2 pointer-events-none">
        <div className="flex gap-2 pointer-events-auto">
          <div className="flex-1 bg-card rounded-control border border-line shadow-sm flex items-center min-h-[48px] px-3 gap-2">
            <span aria-hidden="true" className="text-emerald text-[19px] leading-none">⌕</span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="flex-1 bg-transparent text-[16px] text-ink outline-none placeholder:text-muted"
            />
          </div>
          <LanguageToggle
            lang={lang}
            onToggle={(l) => {
              setLang(l);
              saveLang(l);
              document.documentElement.lang = l;
            }}
          />
        </div>

        <div className="flex gap-2 overflow-x-auto pointer-events-auto pb-1" role="group" aria-label="filters">
          {(
            [
              ['all', 'allLabel'],
              ['pasar', 'filterPasarBasah'],
              ['mart', 'filterMart'],
            ] as const
          ).map(([value, key]) => (
            <button
              key={value}
              type="button"
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
              className={`min-h-[48px] whitespace-nowrap px-4 rounded-control border text-[16px] font-bold shadow-sm ${
                filter === value
                  ? 'bg-emerald text-white border-emerald'
                  : 'bg-card border-line text-ink'
              }`}
            >
              {t(lang, key)}
            </button>
          ))}
        </div>
      </div>

      {/* Full-bleed map */}
      <div className="absolute inset-0" role="application" aria-label={t(lang, 'mapTitle')}>
        {error ? (
          <div role="alert" className="absolute top-24 inset-x-3 bg-card border border-line rounded-card p-4 z-[1001]">
            <p className="text-[16px] font-bold">{t(lang, 'mapError')}</p>
            <button
              type="button"
              onClick={() => location.reload()}
              className="mt-2 h-12 px-4 rounded-control bg-emerald text-white text-[16px] font-bold"
            >
              {t(lang, 'errorRetry')}
            </button>
          </div>
        ) : markets.length === 0 ? (
          <p role="status" className="absolute top-24 inset-x-3 text-[16px] font-medium text-muted z-[1001]">
            {t(lang, 'mapLoading')}
          </p>
        ) : (
          <MarketsMap center={center} markets={results} lang={lang} />
        )}
      </div>

      {/* Floating locate button, right side above the sheet (Maps pattern) */}
      <button
        type="button"
        onClick={nearMe}
        disabled={locating}
        aria-label={t(lang, 'nearMe')}
        className="absolute right-3 bottom-[210px] z-[1000] w-12 h-12 rounded-full bg-card border border-line shadow-md text-emerald text-[19px] font-bold flex items-center justify-center disabled:opacity-40"
      >
        {locating ? '...' : '◎'}
      </button>

      {/* Bottom sheet: nearby results, Google-Maps-style handle */}
      <div className="absolute bottom-0 inset-x-0 z-[1000]">
        <div className="bg-card border-t border-line rounded-t-card shadow-lg mx-auto max-w-md">
          <button
            type="button"
            onClick={() => setSheetOpen(!sheetOpen)}
            aria-expanded={sheetOpen}
            className="w-full min-h-[48px] flex items-center justify-center"
          >
            <span aria-hidden="true" className="w-10 h-1 rounded-full bg-line block" />
          </button>
          <div className="px-4 pb-2 flex items-center justify-between">
            <h2 className="text-[19px] font-bold">{t(lang, 'nearMe')}</h2>
            <span className="rm-nums text-[14px] font-bold text-muted">
              {results.length} {t(lang, 'itemsCount')}
            </span>
          </div>
          {sheetOpen && (
            <ul className="px-4 pb-2 flex flex-col gap-1 max-h-[38vh] overflow-y-auto">
              {results.length === 0 && (
                <li className="py-4 text-[16px] font-medium text-muted">{t(lang, 'noPricesYet')}</li>
              )}
              {results.slice(0, 12).map((m) => (
                <li key={m.id} className="border border-line rounded-control px-3 min-h-[48px]">
                  <Link href={`/market/${m.id}`} className="flex items-center justify-between gap-2 h-full">
                    <span className="text-[16px] font-semibold">
                      {m.name}
                      {m.status === 'pending' && (
                        <span className="ml-2 rounded-badge border border-high text-high px-2 text-[14px] font-bold">
                          {t(lang, 'newMarketLabel')}
                        </span>
                      )}
                    </span>
                    {m.distance_km != null && (
                      <span className="rm-nums text-[14px] font-bold text-muted">
                        {m.distance_km} {t(lang, 'distanceKm')}
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <div className="px-4 pb-3">
            <Link
              href="/market/new"
              className="min-h-[48px] flex items-center justify-center rounded-control bg-terracotta text-white text-[16px] font-bold"
            >
              {t(lang, 'addMarket')}
            </Link>
          </div>
        </div>
      </div>

      <BottomNav lang={lang} />
    </div>
  );
}
