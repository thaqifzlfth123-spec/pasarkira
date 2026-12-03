'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ShoppingBasket, MapPin, ChevronRight, Clock } from 'lucide-react';
import { t, tf } from '@/lib/i18n';
import {
  DEFAULT_BASKET_CODES,
  loadBasket,
  saveBasket,
  loadLang,
  saveLang,
  subscribeLang,
  type BasketEntry,
} from '@/lib/basket-store';
import { useMeta } from '@/lib/use-meta';
import { BottomNav } from '@/components/BottomNav';
import { LanguageToggle } from '@/components/LanguageToggle';
import { TextScaleToggle } from '@/components/TextScaleToggle';
import { MarketImage } from '@/components/MarketImage';
import { WazeLink } from '@/components/WazeLink';
import type { Lang } from '@/lib/types';
import type { CompareResponse } from './api/compare/route';
import { haversineKm } from '@/lib/geo';
import { loadLocation } from '@/lib/location-store';

const KL_CENTRE = { lat: 3.139, lng: 101.6869 };
const MAX_DISTANCE_KM = 30;
/** Nearby cards shown on home; "Lihat semua" opens /map for the rest. */
const NEARBY_PREVIEW_COUNT = 3;

interface MarketRow {
  id: string;
  premise_code?: string;
  name: string;
  status: string;
  market_type?: string;
  market_subtype?: string | null;
  address?: string;
  district?: string;
  lat: number | null;
  lng: number | null;
  hours_json?: Record<string, string>;
}

function marketHoursLabel(m: MarketRow, lang: Lang): string {
  const vals = Object.values(m.hours_json ?? {}).filter(Boolean);
  if (vals.length > 0) return vals[0];
  return m.market_type === 'mart' ? t(lang, 'typicalMartHours') : t(lang, 'typicalWetHours');
}

/**
 * Homepage dashboard (design doc §02): hero + two actions, compact summary
 * metrics synced with the starter/saved basket, and nearby market cards with
 * live basket totals, distance, and typical opening hours.
 */
export default function Home() {
  const [lang, setLang] = useState<Lang>('ms');
  const [markets, setMarkets] = useState<MarketRow[]>([]);
  const [marketsLoaded, setMarketsLoaded] = useState(false);
  const [basket, setBasket] = useState<BasketEntry[]>([]);
  const [basketLoaded, setBasketLoaded] = useState(false);
  const [compare, setCompare] = useState<CompareResponse | null>(null);
  const [userPos, setUserPos] = useState(KL_CENTRE);
  const { meta, idByCode, items } = useMeta();

  useEffect(() => {
    setLang(loadLang());
    const unsub = subscribeLang(setLang);
    fetch('/api/markets')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('failed'))))
      .then((d: { markets: MarketRow[] }) => setMarkets(d.markets))
      .catch(() => setMarkets([]))
      .finally(() => setMarketsLoaded(true));
    return unsub;
  }, []);

  // Use manual location if set, otherwise browser geolocation (falling back to KL centre).
  useEffect(() => {
    const setting = loadLocation();
    if (setting.mode === 'manual') {
      setUserPos({ lat: setting.lat, lng: setting.lng });
      return;
    }
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (p) => setUserPos({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => setUserPos(KL_CENTRE),
    );
  }, []);

  // Bootstrap the same 6-staple starter basket as /compare on first visit.
  useEffect(() => {
    if (!meta || basketLoaded) return;
    setBasketLoaded(true);
    const stored = loadBasket().filter((b) => items.some((i) => i.id === b.item_id));
    if (stored.length > 0) {
      setBasket(stored);
      return;
    }
    const defaults = DEFAULT_BASKET_CODES.map((c) => idByCode[c])
      .filter(Boolean)
      .map((id) => ({ item_id: id as string, qty: 1 }));
    if (defaults.length > 0) {
      setBasket(defaults);
      saveBasket(defaults);
    }
  }, [meta, idByCode, items, basketLoaded]);

  // Dashboard metrics from the live compare API for the saved/starter basket.
  useEffect(() => {
    if (basket.length === 0) return;
    const itemsQ = basket.map((b) => `${b.item_id}:${b.qty}`).join(',');
    const controller = new AbortController();
    fetch(`/api/compare?items=${encodeURIComponent(itemsQ)}`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('failed'))))
      .then((d: CompareResponse) => setCompare(d))
      .catch(() => setCompare(null));
    return () => controller.abort();
  }, [basket]);

  const itemCount = basket.reduce((sum, b) => sum + b.qty, 0);
  const ranked = useMemo(
    () =>
      compare
        ? [...compare.markets]
            .filter((m) => m.items.some((i) => i.price_rm != null))
            .sort((a, b) => a.basket_total_rm - b.basket_total_rm)
        : [],
    [compare],
  );
  const lowest = ranked[0];
  const highest = ranked.length > 1 ? ranked[ranked.length - 1] : null;
  const savings = lowest && highest ? Math.max(0, highest.basket_total_rm - lowest.basket_total_rm) : null;

  // Nearby markets within 30 km (nearest first), plus any active markets without coords.
  const nearby = useMemo(() => {
    const withCoords = markets
      .filter((m) => m.lat != null && m.lng != null)
      .map((m) => ({ ...m, km: haversineKm(userPos, { lat: m.lat!, lng: m.lng! }) as number | null }))
      .filter((m) => (m.km ?? 0) <= MAX_DISTANCE_KM)
      .sort((a, b) => (a.km ?? 999) - (b.km ?? 999));
    const withoutCoords = markets
      .filter((m) => m.lat == null || m.lng == null)
      .map((m) => ({ ...m, km: null as number | null }));
    return [...withCoords, ...withoutCoords];
  }, [markets, userPos]);
  // Home shows only the nearest few; "Lihat semua" goes to /map for the full list.
  const visibleNearby = nearby.slice(0, NEARBY_PREVIEW_COUNT);

  const metrics = [
    { title: t(lang, 'homeMetricBasket'), value: String(itemCount), sub: t(lang, 'homeMetricReady') },
    {
      title: t(lang, 'homeMetricLowest'),
      value: lowest ? `RM ${lowest.basket_total_rm.toFixed(2)}` : '-',
      sub: lowest?.name ?? '',
    },
    {
      title: t(lang, 'homeMetricSavings'),
      value: savings != null ? `RM ${savings.toFixed(2)}` : '-',
      sub: highest
        ? tf(lang, 'homeMetricSavingsSub', { market: highest.name })
        : t(lang, 'homeMetricReady'),
    },
  ];

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      {/* Pagi Pasar mobile header with Dynamic Type (A/A+) and BM | EN */}
      <header className="flex items-center justify-between gap-2 lg:hidden">
        <div>
          <span className="optical-kicker block text-[11px] font-bold uppercase text-muted">
            {t(lang, 'homeLocation')}
          </span>
          <h1 className="optical-title text-xl font-extrabold leading-tight text-emerald">
            {t(lang, 'appTitle')}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <TextScaleToggle lang={lang} />
          <LanguageToggle
            lang={lang}
            onToggle={(next) => {
              setLang(next);
              saveLang(next);
            }}
          />
        </div>
      </header>

      {/* Hero */}
      <section className="text-center lg:pt-8 lg:pb-4">
        <p className="optical-kicker hidden text-sm font-semibold uppercase text-muted lg:block">
          {t(lang, 'homeLocation')}
        </p>
        <h2 className="optical-title mt-1 text-3xl font-extrabold text-emerald sm:text-4xl lg:mt-2 lg:text-5xl">
          {t(lang, 'homeHeadline')}
        </h2>
        <p className="mt-2.5 text-base font-medium text-muted lg:text-lg">
          <span className="lg:hidden">{t(lang, 'homeSubMobile')}</span>
          <span className="hidden lg:inline">{t(lang, 'homeSub')}</span>
        </p>
        <div className="mt-5 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            href="/compare"
            className="flex h-12 w-full items-center justify-center gap-2 rounded-control bg-emerald px-6 text-base font-bold text-white shadow-sm transition hover:bg-emerald-hover active:scale-[0.98] sm:w-auto"
          >
            <ShoppingBasket size={20} aria-hidden="true" />
            {t(lang, 'homeCompare')}
          </Link>
          <Link
            href="/map"
            className="flex h-12 w-full items-center justify-center gap-2 rounded-control border border-line bg-card px-6 text-base font-bold text-ink transition hover:border-emerald/40 active:scale-[0.98] sm:w-auto"
          >
            <MapPin size={20} aria-hidden="true" />
            {t(lang, 'homeExplore')}
          </Link>
        </div>
      </section>

      {/* Mobile: Pagi Pasar emerald gradient verdict card */}
      {savings != null && lowest && (
        <section className="sm:hidden">
          <Link
            href="/compare"
            className="hero-emerald block rounded-card p-5 text-white transition active:scale-[0.99]"
          >
            <div className="flex items-baseline justify-between gap-2">
              <p className="optical-kicker text-xs font-bold uppercase opacity-90">
                {t(lang, 'savingsToday')}
              </p>
              <span className="rm-nums rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-bold">
                {itemCount} {t(lang, 'itemsCount')}
              </span>
            </div>
            <div className="mt-2 flex items-end justify-between gap-3">
              <div>
                <p className="text-xs font-medium opacity-90">{lowest.name}</p>
                <p className="optical-num text-3xl font-extrabold leading-none">
                  RM {lowest.basket_total_rm.toFixed(2)}
                </p>
              </div>
              <div className="rounded-control bg-white/15 px-3 py-1.5 text-right backdrop-blur-sm">
                <p className="text-[11px] font-semibold opacity-90">{t(lang, 'savingsToday')}</p>
                <p className="optical-num text-lg font-extrabold">RM {savings.toFixed(2)}</p>
              </div>
            </div>
            {highest && (
              <p className="mt-2 text-xs font-medium opacity-90">
                {lowest.name} {t(lang, 'compareVs')} {highest.name} (RM {highest.basket_total_rm.toFixed(2)})
              </p>
            )}
          </Link>
        </section>
      )}

      {/* Tablet/Desktop: three summary metrics */}
      <section className="hidden grid-cols-3 gap-4 sm:grid">
        {metrics.map((m) => (
          <div key={m.title} className="rounded-card border border-line bg-card p-5 shadow-sm">
            <p className="text-sm font-semibold text-muted">{m.title}</p>
            <p className="optical-num mt-1 text-2xl font-extrabold text-emerald">{m.value}</p>
            <p className="mt-1 text-sm font-medium text-muted">{m.sub}</p>
          </div>
        ))}
      </section>

      {/* Nearby market cards with live basket totals, distance & typical opening hours */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-xl font-bold lg:text-2xl">
            <span className="lg:hidden">{t(lang, 'homeNearbyMobile')}</span>
            <span className="hidden lg:inline">{t(lang, 'homeNearby')}</span>
          </h3>
          <Link
            href="/map"
            className="flex items-center gap-1 text-sm font-bold text-emerald hover:underline"
          >
            {t(lang, 'homeViewAll')}
            <ChevronRight size={14} aria-hidden="true" />
          </Link>
        </div>
        {!marketsLoaded ? (
          <p role="status" className="py-4 text-base font-medium text-muted">
            {t(lang, 'loadingMarkets')}
          </p>
        ) : nearby.length === 0 ? (
          <p role="status" className="py-4 text-base font-medium text-muted">
            {t(lang, 'noPricesYet')}
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            {visibleNearby.map((m) => {
              const row = compare?.markets.find((c) => c.id === m.id);
              const isLowest = row != null && lowest != null && row.id === lowest.id;
              return (
                <article
                  key={m.id}
                  className={`flex flex-col overflow-hidden rounded-card border bg-card p-4 shadow-sm transition hover:border-emerald/50 ${
                    isLowest ? 'border-[1.5px] border-emerald' : 'border-line'
                  }`}
                >
                  <Link href={`/market/${m.id}`} className="block">
                    <MarketImage market={m} variant="banner" className="mb-3 h-32 w-full" />
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-bold tracking-wide text-muted">
                            {t(lang, m.market_type === 'mart' ? 'typeMart' : 'typeWet')}
                          </span>
                          {m.km != null && (
                            <span className="rm-nums text-[11px] font-bold text-muted">
                              {m.km.toFixed(1)} {t(lang, 'distanceKm')}
                            </span>
                          )}
                        </div>
                        <p className="text-lg font-bold">{m.name}</p>
                        <p className="mt-0.5 flex items-center gap-1 text-xs font-medium text-muted">
                          <Clock size={12} aria-hidden="true" className="shrink-0" />
                          <span className="truncate">{marketHoursLabel(m, lang)}</span>
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        {row ? (
                          <>
                            <p className={`rm-nums text-lg font-extrabold ${isLowest ? 'text-emerald' : 'text-ink'}`}>
                              RM {row.basket_total_rm.toFixed(2)}
                            </p>
                            <p className={`text-xs font-semibold ${isLowest ? 'text-emerald' : 'text-muted'}`}>
                              {isLowest ? t(lang, 'compareCheapest') : t(lang, 'homeBasketTotal')}
                            </p>
                          </>
                        ) : (
                          <p className="text-xs font-medium text-muted">
                            {compare ? t(lang, 'noPricesYet') : t(lang, 'loadingPrices')}
                          </p>
                        )}
                      </div>
                    </div>
                  </Link>
                  <div className="mt-3 flex items-center justify-between gap-2 pt-1">
                    <Link
                      href={`/market/${m.id}`}
                      className="inline-flex items-center gap-0.5 text-sm font-semibold text-emerald hover:underline"
                    >
                      {t(lang, 'homeDetails')}
                      <ChevronRight size={14} aria-hidden="true" />
                    </Link>
                    <WazeLink market={m} lang={lang} variant="compact" />
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <footer className="mt-2 border-t border-line/60 pt-4 text-center text-sm font-medium text-muted lg:hidden">
        {t(lang, 'appTitle')} · OpenDOSM
      </footer>
      <footer className="hidden border-t border-line/60 pt-4 pb-0 text-center text-sm font-medium text-muted lg:block">
        {t(lang, 'appTitle')} · OpenDOSM · {t(lang, 'savedLocally')}
      </footer>

      <BottomNav lang={lang} />
    </div>
  );
}
