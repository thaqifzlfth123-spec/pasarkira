'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ShoppingBasket, MapPin, ChevronRight } from 'lucide-react';
import { t, tf } from '@/lib/i18n';
import { loadBasket, loadLang, type BasketEntry } from '@/lib/basket-store';
import { BottomNav } from '@/components/BottomNav';
import type { Lang } from '@/lib/types';
import type { CompareResponse } from './api/compare/route';
import { haversineKm } from '@/lib/geo';

const KL_CENTRE = { lat: 3.139, lng: 101.6869 };
const MAX_DISTANCE_KM = 30;

interface MarketRow {
  id: string;
  name: string;
  status: string;
  market_type?: string;
  market_subtype?: string | null;
  lat: number | null;
  lng: number | null;
}

/**
 * Homepage dashboard (design doc §02): hero + two actions, three summary
 * metrics (basket, lowest total, potential savings) and nearby market
 * cards. Metrics come from the real compare API for the saved basket.
 */
export default function Home() {
  const [lang, setLang] = useState<Lang>('ms');
  const [markets, setMarkets] = useState<MarketRow[]>([]);
  const [basket, setBasket] = useState<BasketEntry[]>([]);
  const [compare, setCompare] = useState<CompareResponse | null>(null);
  const [userPos, setUserPos] = useState(KL_CENTRE);

  useEffect(() => {
    setLang(loadLang());
    setBasket(loadBasket());
    fetch('/api/markets')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('failed'))))
      .then((d: { markets: MarketRow[] }) => setMarkets(d.markets))
      .catch(() => setMarkets([]));
  }, []);

  // Use the browser's location; fall back to KL centre if permission is denied.
  useEffect(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (p) => setUserPos({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => setUserPos(KL_CENTRE),
    );
  }, []);

  // Default basket on first visit: the six staples from the old app.
  useEffect(() => {
    if (basket.length > 0 || markets.length === 0) return;
    const defaults = [
      'od-ikankembung', 'od-ayamstandard', 'od-telurgredb',
      'od-kangkung', 'od-sawi', 'od-beras',
    ];
    void defaults; // basket bootstrapping needs item ids; handled on /compare
  }, [basket.length, markets.length]);

  // Dashboard metrics from the live compare API for the saved basket.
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
    () => (compare ? [...compare.markets].sort((a, b) => a.basket_total_rm - b.basket_total_rm) : []),
    [compare],
  );
  const lowest = ranked[0];
  const highest = ranked.length > 1 ? ranked[ranked.length - 1] : null;
  const savings = lowest && highest ? Math.max(0, highest.basket_total_rm - lowest.basket_total_rm) : null;

  // Only markets with coordinates, within 30 km of the user, nearest first.
  const nearby = useMemo(
    () =>
      markets
        .filter((m) => m.lat != null && m.lng != null)
        .map((m) => ({ ...m, km: haversineKm(userPos, { lat: m.lat!, lng: m.lng! }) }))
        .filter((m) => m.km <= MAX_DISTANCE_KM)
        .sort((a, b) => a.km - b.km),
    [markets, userPos],
  );

  const metrics = [
    { title: t(lang, 'homeMetricBasket'), value: String(itemCount), sub: t(lang, 'homeMetricReady') },
    {
      title: t(lang, 'homeMetricLowest'),
      value: lowest ? `RM ${lowest.basket_total_rm.toFixed(2)}` : '—',
      sub: lowest?.name ?? '',
    },
    {
      title: t(lang, 'homeMetricSavings'),
      value: savings != null ? `RM ${savings.toFixed(2)}` : '—',
      sub: highest
        ? tf(lang, 'homeMetricSavingsSub', { market: highest.name })
        : t(lang, 'homeMetricReady'),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Phone header: logo only (language is now in Settings) */}
      <header className="flex items-center justify-between gap-2 lg:hidden">
        <h1 className="text-xl font-extrabold text-emerald">{t(lang, 'appTitle')}</h1>
      </header>

      {/* Hero (design doc §02) */}
      <section className="text-center lg:pt-8 lg:pb-4">
        <p className="text-sm font-semibold uppercase tracking-widest text-muted">
          {t(lang, 'homeLocation')}
        </p>
        <h2 className="mt-2 text-3xl font-extrabold text-emerald sm:text-4xl lg:text-5xl">
          {t(lang, 'homeHeadline')}
        </h2>
        <p className="mt-3 text-base font-medium text-muted lg:text-lg">
          <span className="lg:hidden">{t(lang, 'homeSubMobile')}</span>
          <span className="hidden lg:inline">{t(lang, 'homeSub')}</span>
        </p>
        <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            href="/compare"
            className="flex h-12 w-full items-center justify-center gap-2 rounded-control bg-emerald px-6 text-base font-bold text-white shadow-sm hover:bg-emerald-hover sm:w-auto"
          >
            <ShoppingBasket size={20} aria-hidden="true" />
            {t(lang, 'homeCompare')}
          </Link>
          <Link
            href="/map"
            className="flex h-12 w-full items-center justify-center gap-2 rounded-control border border-line bg-card px-6 text-base font-bold text-ink hover:border-emerald/40 sm:w-auto"
          >
            <MapPin size={20} aria-hidden="true" />
            {t(lang, 'homeExplore')}
          </Link>
        </div>
      </section>

      {/* Three summary metrics (laptop); savings banner (phone) */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {metrics.map((m) => (
          <div key={m.title} className="rounded-card border border-line bg-card p-5 shadow-sm">
            <p className="text-sm font-semibold text-muted">{m.title}</p>
            <p className="rm-nums mt-1 text-2xl font-extrabold text-emerald">{m.value}</p>
            <p className="mt-1 text-sm font-medium text-muted">{m.sub}</p>
          </div>
        ))}
      </section>

      {savings != null && (
        <section className="lg:hidden">
          <div className="rounded-card bg-emerald p-5 text-white shadow-sm">
            <p className="text-sm font-semibold uppercase tracking-wide opacity-90">
              {t(lang, 'savingsToday')}
            </p>
            <p className="rm-nums mt-1 text-3xl font-extrabold">RM {savings.toFixed(2)}</p>
            <p className="mt-1 text-sm font-medium opacity-90">
              {lowest?.name} {t(lang, 'compareVs')} {highest?.name}
            </p>
          </div>
        </section>
      )}

      {/* Nearby market cards with live basket totals */}
      <section>
        <div className="mb-4 flex items-center justify-between">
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
        {nearby.length === 0 ? (
          <p role="status" className="py-4 text-base font-medium text-muted">
            {t(lang, 'mapLoading')}
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {nearby.map((m) => {
              const row = compare?.markets.find((c) => c.id === m.id);
              const isLowest = row != null && lowest != null && row.id === lowest.id;
              return (
                <Link
                  key={m.id}
                  href={`/market/${m.id}`}
                  className="rounded-card border border-line bg-card p-4 shadow-sm transition hover:border-emerald/40"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-bold tracking-wide text-muted">
                        {t(lang, m.market_type === 'mart' ? 'typeMart' : 'typeWet')}
                      </span>
                      <p className="text-lg font-bold">{m.name}</p>
                      <p className="text-sm font-medium text-muted">
                        {row
                          ? isLowest
                            ? t(lang, 'compareLowest')
                            : t(lang, 'homeBasketTotal')
                          : t(lang, 'noPricesYet')}
                      </p>
                    </div>
                    {row && (
                      <p className={`rm-nums text-lg font-bold ${isLowest ? 'text-emerald' : 'text-ink'}`}>
                        RM {row.basket_total_rm.toFixed(2)}
                      </p>
                    )}
                  </div>
                  <span className="mt-2 inline-flex items-center gap-0.5 text-sm font-semibold text-emerald">
                    {t(lang, 'homeDetails')}
                    <ChevronRight size={14} aria-hidden="true" />
                  </span>
                </Link>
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