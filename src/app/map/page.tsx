'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { AppShell } from '@/components/AppShell';
import { t } from '@/lib/i18n';
import { loadLang } from '@/lib/basket-store';
import { marketsWithin, type GeoPoint } from '@/lib/geo';
import type { Lang } from '@/lib/types';

// Leaflet needs window; load the map only in the browser.
const MarketsMap = dynamic(
  () => import('@/components/MarketsMap').then((m) => m.MarketsMap),
  { ssr: false, loading: () => <p className="text-[16px] font-medium text-muted p-4">Loading map...</p> },
);

interface MarketPin {
  id: string;
  name: string;
  market_type: string;
  market_subtype: string | null;
  status: string;
  lat: number | null;
  lng: number | null;
  address: string;
}

export default function MapPage() {
  const [lang, setLang] = useState<Lang>('ms');
  const [markets, setMarkets] = useState<MarketPin[]>([]);
  const [error, setError] = useState(false);
  const [me, setMe] = useState<GeoPoint | null>(null);
  const [locating, setLocating] = useState(false);
  const [filter, setFilter] = useState<'all' | 'pasar' | 'mart'>('all');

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
    return markets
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
  }, [markets, filter, me]);

  const withDistance = me
    ? (marketsWithin(visible as never, me, 50) as Array<MarketPin & { distance_km: number }>)
    : (visible as Array<MarketPin & { distance_km?: number }>);

  const center: GeoPoint = me ?? { lat: 3.16, lng: 101.69 };

  return (
    <AppShell title={t(lang, 'mapTitle')}>
      <div className="flex gap-2 flex-wrap" role="group" aria-label="filters">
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
            className={`min-h-[48px] px-4 rounded-control border text-[16px] font-bold ${
              filter === value ? 'bg-emerald text-white border-emerald' : 'bg-card border-line text-ink'
            }`}
          >
            {t(lang, key)}
          </button>
        ))}
        <button
          type="button"
          onClick={nearMe}
          disabled={locating}
          className="min-h-[48px] px-4 rounded-control bg-card border border-line text-[16px] font-bold text-emerald"
        >
          {locating ? '...' : t(lang, 'nearMe')}
        </button>
      </div>

      {error && (
        <div role="alert" className="bg-card border border-line rounded-card p-4">
          <p className="text-[16px] font-bold">{t(lang, 'mapError')}</p>
          <button
            type="button"
            onClick={() => location.reload()}
            className="mt-2 h-12 px-4 rounded-control bg-emerald text-white text-[16px] font-bold"
          >
            {t(lang, 'errorRetry')}
          </button>
        </div>
      )}

      {markets.length === 0 && !error && (
        <p role="status" className="text-[16px] font-medium text-muted py-4">
          {t(lang, 'mapLoading')}
        </p>
      )}

      {markets.length > 0 && (
        <div
          className="rounded-card border border-line overflow-hidden"
          style={{ height: '56vh' }}
          role="application"
          aria-label={t(lang, 'mapTitle')}
        >
          <MarketsMap center={center} markets={withDistance} />
        </div>
      )}

      <ul className="flex flex-col gap-2">
        {withDistance.slice(0, 10).map((m) => (
          <li key={m.id} className="bg-card border border-line rounded-card p-3">
            <Link href={`/market/${m.id}`} className="flex items-center justify-between gap-2">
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

      <Link
        href="/market/new"
        className="min-h-[48px] flex items-center justify-center rounded-control bg-terracotta text-white text-[16px] font-bold"
      >
        {t(lang, 'addMarket')}
      </Link>
    </AppShell>
  );
}
