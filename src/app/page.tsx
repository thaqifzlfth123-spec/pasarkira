'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ShoppingBasket, MapPin, ChevronRight, Clock, Heart, BookOpen } from 'lucide-react';
import { t, tf } from '@/lib/i18n';
import {
  loadBasket,
  loadLang,
  subscribeBasket,
  subscribeLang,
  type BasketEntry,
} from '@/lib/basket-store';
import { useMeta } from '@/lib/use-meta';
import { useUserPosition } from '@/lib/use-user-position';
import { loadFavourites, subscribeFavourites } from '@/lib/favourites';
import { formatSchedule, getSchedule } from '@/lib/hours';
import { BottomNav } from '@/components/BottomNav';
import { MarketImage } from '@/components/MarketImage';
import { WazeLink } from '@/components/WazeLink';
import { OpenBadge } from '@/components/OpenBadge';
import { FavouriteButton } from '@/components/FavouriteButton';
import { MarketCardsSkeleton, Spinner } from '@/components/LoadingState';
import { useAuth } from '@/components/AuthProvider';
import type { Lang } from '@/lib/types';
import type { CompareResponse } from './api/compare/route';
import { haversineKm } from '@/lib/geo';

/** Only markets within this distance of the user are shown as "nearby". */
const MAX_DISTANCE_KM = 8.8;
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
  hours_json?: Record<string, unknown>;
}

function marketTypeBadge(m: MarketRow, lang: Lang): string {
  return t(lang, m.market_type === 'mart' ? 'typeMart' : 'typeWet');
}

/**
 * Homepage dashboard (design doc §02): hero + two actions, savings verdict,
 * favourite shortcuts, and markets within 30 km of the user.
 */
export default function Home() {
  const router = useRouter();
  const { user, entryReady, guestMode } = useAuth();
  const [lang, setLang] = useState<Lang>('ms');
  const [markets, setMarkets] = useState<MarketRow[]>([]);
  const [marketsLoaded, setMarketsLoaded] = useState(false);
  const [basket, setBasket] = useState<BasketEntry[]>([]);
  const [basketLoaded, setBasketLoaded] = useState(false);
  const [compare, setCompare] = useState<CompareResponse | null>(null);
  const [favourites, setFavourites] = useState<string[]>([]);
  const { pos: userPos, label: areaLabel, outOfArea } = useUserPosition();
  const { meta, items } = useMeta();

  // First-page gate: outside entry page (/welcome) lets users choose Google or guest.
  // If Supabase redirected an OAuth callback (?code=... or ?error=...) to root,
  // forward directly to /auth/callback instead of bouncing to /welcome.
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const qs = new URLSearchParams(window.location.search);
      if (qs.has('code') || qs.has('error') || qs.has('error_description')) {
        router.replace(`/auth/callback${window.location.search}${window.location.hash}`);
        return;
      }
    }
    if (entryReady && !user && !guestMode) {
      router.replace('/welcome');
    }
  }, [entryReady, user, guestMode, router]);

  useEffect(() => {
    setLang(loadLang());
    setFavourites(loadFavourites());
    const unsubLang = subscribeLang(setLang);
    const unsubFav = subscribeFavourites(setFavourites);
    fetch('/api/markets')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('failed'))))
      .then((d: { markets: MarketRow[] }) => setMarkets(d.markets))
      .catch(() => setMarkets([]))
      .finally(() => setMarketsLoaded(true));
    return () => {
      unsubLang();
      unsubFav();
    };
  }, []);

  // Load the shopper's saved basket if they have picked items; never auto-seed items.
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

  // Dashboard metrics from the live compare API for the saved basket.
  useEffect(() => {
    if (basket.length === 0) return;
    const itemsQ = basket.map((b) => `${b.item_id}:${b.qty}`).join(',');
    const controller = new AbortController();
    fetch(`/api/compare?items=${encodeURIComponent(itemsQ)}`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('failed'))))
      .then((d: CompareResponse) => setCompare(d))
      .catch((e) => {
        if (e?.name !== 'AbortError') setCompare(null);
      });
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

  // Every market that has coordinates, with its distance from the user, nearest first.
  const withDistance = useMemo(
    () =>
      markets
        .filter((m) => m.lat != null && m.lng != null)
        .map((m) => ({ ...m, km: haversineKm(userPos, { lat: m.lat!, lng: m.lng! }) as number }))
        .sort((a, b) => a.km - b.km),
    [markets, userPos],
  );

  // Only markets within 30 km. No fallback to far-away markets.
  const nearby = useMemo(
    () => withDistance.filter((m) => m.km <= MAX_DISTANCE_KM),
    [withDistance],
  );
  const visibleNearby = nearby.slice(0, NEARBY_PREVIEW_COUNT);

  // Favourites always show (the user chose them), even if they are further than 30 km.
  const favMarkets = useMemo(
    () =>
      favourites
        .map((id) => withDistance.find((m) => m.id === id))
        .filter((m): m is (typeof withDistance)[number] => Boolean(m)),
    [favourites, withDistance],
  );

  const locationHeader = areaLabel ?? t(lang, 'klSelangor');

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

  if (!entryReady || (!user && !guestMode)) {
    return (
      <div className="flex min-h-[65vh] items-center justify-center">
        <Spinner size={32} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      {/* Pagi Pasar mobile header (language & text size live in Settings) */}
      <header className="flex items-center justify-between gap-2 lg:hidden">
        <div>
          <Link href="/settings" className="optical-kicker block text-[11px] font-bold uppercase text-muted hover:text-emerald">
            {locationHeader}
          </Link>
          <h1 className="optical-title text-xl font-extrabold leading-tight text-emerald">
            {t(lang, 'appTitle')}
          </h1>
        </div>
      </header>

      {/* Hero */}
      <section className="text-center lg:pt-8 lg:pb-4">
        <p className="optical-kicker hidden text-sm font-semibold uppercase text-muted lg:block">
          {locationHeader}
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
          <Link
            href="/catalogue"
            className="flex h-12 w-full items-center justify-center gap-2 rounded-control border border-line bg-card px-5 text-base font-bold text-emerald transition hover:border-emerald/40 active:scale-[0.98] sm:w-auto"
          >
            <BookOpen size={19} aria-hidden="true" />
            {t(lang, 'catalogueLink')}
          </Link>
        </div>
      </section>

      {outOfArea && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-line bg-card px-3.5 py-2.5 text-xs font-medium text-muted">
          <span>{t(lang, 'outOfAreaNotice')}</span>
          <Link href="/settings" className="font-bold text-emerald hover:underline">
            {t(lang, 'changeArea')}
          </Link>
        </div>
      )}

      {/* Mobile: Pagi Pasar emerald gradient verdict card (distinct header & savings pill) */}
      {savings != null && lowest && (
        <section className="sm:hidden">
          <Link
            href="/compare"
            className="hero-emerald block rounded-card p-5 text-white transition active:scale-[0.99]"
          >
            <div className="flex items-baseline justify-between gap-2">
              <p className="optical-kicker text-xs font-bold uppercase opacity-90">
                {t(lang, 'cheapestBasketKicker')}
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

      {/* Favourite markets quick strip (signed-in users only) */}
      {user && favMarkets.length > 0 && (
        <section>
          <div className="mb-2.5 flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-lg font-bold">
              <Heart size={16} className="fill-terracotta text-terracotta" aria-hidden="true" />
              {t(lang, 'favouritesTitle')}
            </h3>
            <Link href="/me" className="text-sm font-bold text-emerald hover:underline">
              {t(lang, 'navMe')}
            </Link>
          </div>
          <div className="flex gap-3 overflow-x-auto pb-1">
            {favMarkets.map((m) => {
              const row = compare?.markets.find((c) => c.id === m.id);
              return (
                <Link
                  key={m.id}
                  href={`/market/${m.id}`}
                  className="flex min-w-[210px] shrink-0 flex-col gap-1.5 rounded-card border border-line bg-card p-3.5 shadow-sm transition hover:border-emerald/50"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-bold">{m.name}</span>
                    {row && (
                      <span className="rm-nums shrink-0 text-sm font-extrabold text-emerald">
                        RM {row.basket_total_rm.toFixed(2)}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <OpenBadge market={m} lang={lang} compact />
                    <span className="rm-nums text-xs font-semibold text-muted">
                      {m.km.toFixed(1)} {t(lang, 'distanceKm')}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Markets within 30 km, with live basket totals, open-now badge & localized schedule */}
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
          <MarketCardsSkeleton count={3} />
        ) : nearby.length === 0 ? (
          <p role="status" className="py-4 text-base font-medium text-muted">
            {t(lang, 'noNearbyMarkets')}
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
                  <div className="relative mb-3">
                    <Link href={`/market/${m.id}`} className="block">
                      <MarketImage market={m} variant="banner" className="h-32 w-full" />
                    </Link>
                    <FavouriteButton
                      marketId={m.id}
                      lang={lang}
                      className="absolute right-2 top-2 shadow-sm"
                    />
                  </div>
                  <Link href={`/market/${m.id}`} className="block">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-bold tracking-wide text-muted">
                            {marketTypeBadge(m, lang)}
                          </span>
                          <span className="rm-nums text-[11px] font-bold text-muted">
                            {m.km.toFixed(1)} {t(lang, 'distanceKm')}
                          </span>
                        </div>
                        <p className="text-lg font-bold leading-snug">{m.name}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <OpenBadge market={m} lang={lang} compact />
                        </div>
                        <p className="mt-1 flex items-center gap-1 text-xs font-medium text-muted">
                          <Clock size={12} aria-hidden="true" className="shrink-0" />
                          <span className="truncate">{formatSchedule(getSchedule(m), lang)}</span>
                        </p>
                      </div>
                      {basket.length > 0 && (
                        <div className="shrink-0 text-right">
                          {row ? (
                            <>
                              <p className={`rm-nums whitespace-nowrap text-lg font-extrabold ${isLowest ? 'text-emerald' : 'text-ink'}`}>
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
                      )}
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
        {t(lang, 'appTitle')} · {t(lang, 'klSelangor')} · OpenDOSM
      </footer>
      <footer className="hidden border-t border-line/60 pt-4 pb-0 text-center text-sm font-medium text-muted lg:block">
        {t(lang, 'appTitle')} · {t(lang, 'klSelangor')} · OpenDOSM · {t(lang, 'savedLocally')}
      </footer>

      <BottomNav lang={lang} />
    </div>
  );
}