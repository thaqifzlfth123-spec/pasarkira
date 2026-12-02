'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Navigation, MapPin, Clock } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { t } from '@/lib/i18n';
import { DEFAULT_BASKET_CODES, loadBasket, loadLang, subscribeLang } from '@/lib/basket-store';
import { formatItemUnit } from '@/lib/catalog';
import { haversineKm } from '@/lib/geo';
import { useMeta } from '@/lib/use-meta';
import { ItemIcon } from '@/components/ItemIcon';
import { SourceBadge, SpikeBadge } from '@/components/StatusBadge';
import type { CompareMarket, CompareResponse } from '@/app/api/compare/route';
import type { ItemCategory, Lang } from '@/lib/types';

interface MarketDetail {
  id: string;
  name: string;
  market_type: string;
  market_subtype: string | null;
  status: string;
  address: string;
  district: string;
  lat: number | null;
  lng: number | null;
  hours_json?: Record<string, string>;
}

const KL_CENTRE = { lat: 3.139, lng: 101.6869 };

const TYPE_LABELS: Record<string, { ms: string; en: string }> = {
  pasar_basah: { ms: 'Pasar basah', en: 'Wet market' },
  mart: { ms: 'Mart', en: 'Mart' },
  pasar_malam: { ms: 'Pasar malam', en: 'Night market' },
  hypermarket: { ms: 'Hypermarket', en: 'Hypermarket' },
  supermarket: { ms: 'Supermarket', en: 'Supermarket' },
  mini_mart: { ms: 'Speedmart', en: 'Speedmart' },
};

const STRINGS = {
  ms: {
    waze: 'Waze',
    gmaps: 'Google Maps',
    directions: 'Arah ke pasar',
  },
  en: {
    waze: 'Waze',
    gmaps: 'Google Maps',
    directions: 'Directions',
  },
} as const;

function marketLabel(market: MarketDetail, lang: Lang): string {
  const key = market.market_subtype ?? market.market_type;
  const labels = TYPE_LABELS[key];
  return labels ? labels[lang === 'en' ? 'en' : 'ms'] : key;
}

function hoursText(market: MarketDetail, lang: Lang): string {
  const vals = Object.values(market.hours_json ?? {}).filter(Boolean);
  if (vals.length > 0) return vals.join(' · ');
  return market.market_type === 'mart' ? t(lang, 'typicalMartHours') : t(lang, 'typicalWetHours');
}

function hoursSince(iso: string): number {
  return Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / (1000 * 60 * 60)));
}

export default function MarketDetailPage() {
  const params = useParams<{ id: string }>();
  const [lang, setLang] = useState<Lang>('ms');
  const [market, setMarket] = useState<MarketDetail | null>(null);
  const [compareData, setCompareData] = useState<CompareResponse | null>(null);
  const [error, setError] = useState(false);
  const { meta, idByCode, items } = useMeta();

  useEffect(() => {
    setLang(loadLang());
    return subscribeLang(setLang);
  }, []);

  useEffect(() => {
    fetch('/api/markets')
      .then((r) => {
        if (!r.ok) throw new Error('markets failed');
        return r.json() as Promise<{ markets: MarketDetail[] }>;
      })
      .then((d) => {
        const found = d.markets.find((m) => m.id === params.id);
        if (!found) throw new Error('not found');
        setMarket(found);
      })
      .catch(() => setError(true));
  }, [params.id]);

  // Fetch staple prices for this market using the saved or default starter basket.
  useEffect(() => {
    if (!meta) return;
    const stored = loadBasket().filter((b) => items.some((i) => i.id === b.item_id));
    const basket =
      stored.length > 0
        ? stored
        : DEFAULT_BASKET_CODES.map((c) => idByCode[c])
            .filter(Boolean)
            .map((id) => ({ item_id: id as string, qty: 1 }));
    if (basket.length === 0) return;

    const itemsQ = basket.map((b) => `${b.item_id}:${b.qty}`).join(',');
    const controller = new AbortController();
    fetch(`/api/compare?items=${encodeURIComponent(itemsQ)}`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('compare failed'))))
      .then((d: CompareResponse) => setCompareData(d))
      .catch(() => {});
    return () => controller.abort();
  }, [meta, idByCode, items]);

  const s = STRINGS[lang === 'en' ? 'en' : 'ms'];
  const hasCoords = market?.lat != null && market?.lng != null;
  const distanceKm = hasCoords
    ? Math.round(haversineKm(KL_CENTRE, { lat: market!.lat!, lng: market!.lng! }) * 10) / 10
    : null;

  const searchQuery = market
    ? encodeURIComponent(`${market.name} ${market.address || market.district} Kuala Lumpur`)
    : '';

  const marketCompare: CompareMarket | null =
    compareData && market ? compareData.markets.find((m) => m.id === market.id) ?? null : null;
  const metaById = Object.fromEntries((compareData?.items_meta ?? []).map((i) => [i.id, i]));

  return (
    <AppShell title={market?.name ?? t(lang, 'marketDetails')}>
      {error && (
        <div role="alert" className="rounded-card border border-line bg-card p-4">
          <p className="text-[16px] font-bold">{t(lang, 'errorTitle')}</p>
        </div>
      )}
      {!market && !error && (
        <p role="status" className="py-4 text-[16px] font-medium text-muted">
          {t(lang, 'loadingMarkets')}
        </p>
      )}
      {market && (
        <>
          <section className="flex flex-col gap-3 rounded-card border border-line bg-card p-4 shadow-sm sm:p-5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[11px] font-bold uppercase tracking-wide text-muted">
                  {marketLabel(market, lang)}
                  {distanceKm != null ? ` · ${distanceKm.toFixed(1)} ${t(lang, 'distanceKm')}` : ''}
                </span>
                <h1 className="mt-0.5 text-2xl font-extrabold text-ink lg:hidden">
                  {market.name}
                </h1>
              </div>
              {marketCompare && (
                <div className="shrink-0 text-right">
                  <p className="text-xs font-semibold text-muted">{t(lang, 'homeBasketTotal')}</p>
                  <p className="rm-nums text-xl font-extrabold text-emerald">
                    RM {marketCompare.basket_total_rm.toFixed(2)}
                  </p>
                </div>
              )}
            </div>

            {market.status === 'pending' && (
              <p className="text-[14px] font-bold text-high">{t(lang, 'pendingReview')}</p>
            )}
            <p className="text-[15px] text-ink">{market.address || market.district}</p>
            <p className="flex items-center gap-1.5 text-sm font-medium text-muted">
              <Clock size={15} aria-hidden="true" className="shrink-0 text-emerald" />
              <span>
                {t(lang, 'openHours')}: {hoursText(market, lang)}
              </span>
            </p>

            <div className="mt-1 flex flex-col gap-2">
              <p className="text-xs font-bold uppercase tracking-wide text-muted">{s.directions}</p>
              <div className="grid grid-cols-2 gap-2">
                {hasCoords && (
                  <a
                    href={`https://waze.com/ul?ll=${market.lat},${market.lng}&navigate=yes`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex min-h-[48px] items-center justify-center gap-1.5 whitespace-nowrap rounded-control border border-line bg-card px-3 text-sm font-bold text-ink hover:border-emerald/40 sm:text-base"
                  >
                    <Navigation size={16} aria-hidden="true" />
                    {s.waze}
                  </a>
                )}
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${searchQuery}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[48px] items-center justify-center gap-1.5 whitespace-nowrap rounded-control border border-line bg-card px-3 text-sm font-bold text-ink hover:border-emerald/40 sm:text-base"
                >
                  <MapPin size={16} aria-hidden="true" />
                  {s.gmaps}
                </a>
              </div>
            </div>

            <div className="mt-1 grid grid-cols-2 gap-2">
              <Link
                href="/compare"
                className="flex min-h-[48px] items-center justify-center rounded-control bg-emerald px-3 text-sm font-bold text-white sm:text-base"
              >
                {t(lang, 'compareTitle')}
              </Link>
              <Link
                href={`/snap?market=${market.id}`}
                className="flex min-h-[48px] items-center justify-center rounded-control bg-terracotta px-3 text-sm font-bold text-white sm:text-base"
              >
                {t(lang, 'scanTitle')}
              </Link>
            </div>
          </section>

          {marketCompare && (
            <section className="flex flex-col gap-3 rounded-card border border-line bg-card p-4 shadow-sm sm:p-5">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-lg font-bold">{t(lang, 'marketPricesTitle')}</h2>
                <span className="rm-nums text-sm font-bold text-emerald">
                  RM {marketCompare.basket_total_rm.toFixed(2)}
                </span>
              </div>
              <ul className="divide-y divide-line/60">
                {marketCompare.items.map((row) => {
                  const info = metaById[row.item_id];
                  if (!info) return null;
                  const name = lang === 'ms' ? info.name_bm : info.name_en;
                  const unit = formatItemUnit(info);
                  return (
                    <li key={row.item_id} className="flex flex-col gap-1.5 py-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex min-w-0 items-center gap-2">
                          {info.item_code && (
                            <ItemIcon item={{ item_code: info.item_code, category: info.category as ItemCategory }} />
                          )}
                          <span className="text-base font-semibold">
                            {name}{' '}
                            <span className="text-sm font-medium text-muted">({unit})</span>
                          </span>
                        </span>
                        <span className="rm-nums shrink-0 text-base font-bold text-ink">
                          {row.price_rm != null
                            ? `RM ${(row.price_rm * row.qty).toFixed(2)}`
                            : t(lang, 'noPrice')}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 pl-8">
                        <SourceBadge
                          lang={lang}
                          badge={row.badge}
                          hoursAgo={row.reported_at ? hoursSince(row.reported_at) : undefined}
                        />
                        {row.tier && <SpikeBadge lang={lang} tier={row.tier} pct={row.pct} />}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </>
      )}
    </AppShell>
  );
}
