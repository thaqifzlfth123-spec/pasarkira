'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { MapPin, Clock } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { t, tf } from '@/lib/i18n';
import { DEFAULT_BASKET_CODES, loadBasket, loadLang, subscribeLang, type BasketEntry } from '@/lib/basket-store';
import { CATEGORIES, formatItemUnit } from '@/lib/catalog';
import { haversineKm } from '@/lib/geo';
import { formatSchedule, getSchedule } from '@/lib/hours';
import { useUserPosition } from '@/lib/use-user-position';
import { ItemIcon } from '@/components/ItemIcon';
import { MarketImage } from '@/components/MarketImage';
import { WazeLink } from '@/components/WazeLink';
import { OpenBadge } from '@/components/OpenBadge';
import { FavouriteButton } from '@/components/FavouriteButton';
import { SourceBadge, SpikeBadge } from '@/components/StatusBadge';
import type { MarketDetailResponse } from '@/app/api/market/[id]/route';
import type { ItemCategory, Lang } from '@/lib/types';

const TYPE_LABELS: Record<string, { ms: string; en: string }> = {
  pasar_basah: { ms: 'Pasar basah', en: 'Wet market' },
  mart: { ms: 'Mart', en: 'Mart' },
  pasar_malam: { ms: 'Pasar malam', en: 'Night market' },
  hypermarket: { ms: 'Hypermarket', en: 'Hypermarket' },
  supermarket: { ms: 'Supermarket', en: 'Supermarket' },
  mini_mart: { ms: 'Speedmart', en: 'Speedmart' },
};

function marketLabel(market: MarketDetailResponse['market'], lang: Lang): string {
  const key = market.market_subtype ?? market.market_type;
  const labels = TYPE_LABELS[key];
  return labels ? labels[lang === 'en' ? 'en' : 'ms'] : key;
}

function hoursSince(iso: string): number {
  return Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / (1000 * 60 * 60)));
}

function googleMapsUrl(market: MarketDetailResponse['market']): string {
  if (market.lat != null && market.lng != null) {
    return `https://www.google.com/maps/search/?api=1&query=${market.lat},${market.lng}`;
  }
  const parts = [market.name, market.address || market.district]
    .map((s) => s?.trim())
    .filter(Boolean);
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(parts.join(', '))}`;
}

export default function MarketDetailPage() {
  const params = useParams<{ id: string }>();
  const [lang, setLang] = useState<Lang>('ms');
  const [detail, setDetail] = useState<MarketDetailResponse | null>(null);
  const [basket, setBasket] = useState<BasketEntry[]>([]);
  const [priceTab, setPriceTab] = useState<'all' | 'basket'>('all');
  const [catFilter, setCatFilter] = useState<'all' | ItemCategory>('all');
  const [error, setError] = useState(false);
  const { pos: userPos } = useUserPosition();

  useEffect(() => {
    setLang(loadLang());
    return subscribeLang(setLang);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/market/${encodeURIComponent(params.id)}`, { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw new Error('not found');
        return r.json() as Promise<MarketDetailResponse>;
      })
      .then((data) => {
        setDetail(data);
        const stored = loadBasket().filter((b) => data.items.some((i) => i.id === b.item_id));
        if (stored.length > 0) {
          setBasket(stored);
        } else {
          const defaults = DEFAULT_BASKET_CODES.map((code) =>
            data.items.find((i) => i.item_code === code)?.id,
          )
            .filter((id): id is string => Boolean(id))
            .map((id) => ({ item_id: id, qty: 1 }));
          setBasket(defaults);
        }
      })
      .catch((e) => {
        if (e?.name !== 'AbortError') setError(true);
      });
    return () => controller.abort();
  }, [params.id]);

  const market = detail?.market ?? null;
  const allItems = useMemo(() => detail?.items ?? [], [detail]);

  const basketQtyById = useMemo(
    () => Object.fromEntries(basket.map((b) => [b.item_id, b.qty])),
    [basket],
  );

  const basketItems = useMemo(
    () => allItems.filter((i) => basketQtyById[i.id] != null),
    [allItems, basketQtyById],
  );

  const basketTotalRm = useMemo(() => {
    let sum = 0;
    let hasAny = false;
    for (const item of basketItems) {
      if (item.price_rm != null) {
        hasAny = true;
        sum += item.price_rm * (basketQtyById[item.id] ?? 1);
      }
    }
    return hasAny ? Math.round(sum * 100) / 100 : null;
  }, [basketItems, basketQtyById]);

  const displayedItems = useMemo(() => {
    const base = priceTab === 'basket' ? basketItems : allItems;
    if (priceTab === 'basket' || catFilter === 'all') return base;
    return base.filter((i) => i.category === catFilter);
  }, [priceTab, basketItems, allItems, catFilter]);

  const distanceKm =
    market && market.lat != null && market.lng != null
      ? Math.round(haversineKm(userPos, { lat: market.lat, lng: market.lng }) * 10) / 10
      : null;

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
            <MarketImage
              market={market}
              variant="banner"
              alt={tf(lang, 'marketImageAlt', { market: market.name })}
            />
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <span className="text-[11px] font-bold uppercase tracking-wide text-muted">
                  {marketLabel(market, lang)}
                  {market.district ? ` · ${market.district}` : ''}
                  {distanceKm != null ? ` · ${distanceKm.toFixed(1)} ${t(lang, 'distanceKm')}` : ''}
                </span>
                <h1 className="mt-0.5 text-2xl font-extrabold text-ink lg:hidden">
                  {market.name}
                </h1>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <OpenBadge market={market} lang={lang} />
                  {market.status === 'pending' && (
                    <span className="rounded-badge border border-high px-2 py-0.5 text-[11px] font-bold text-high">
                      {t(lang, 'pendingReview')}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex shrink-0 items-start gap-2">
                {basketTotalRm != null && (
                  <div className="text-right">
                    <p className="text-xs font-semibold text-muted">{t(lang, 'homeBasketTotal')}</p>
                    <p className="rm-nums whitespace-nowrap text-xl font-extrabold text-emerald">
                      RM {basketTotalRm.toFixed(2)}
                    </p>
                  </div>
                )}
                <FavouriteButton marketId={market.id} lang={lang} size="md" />
              </div>
            </div>

            {(market.address || market.district) && (
              <p className="text-[15px] text-ink">{market.address || market.district}</p>
            )}
            <p className="flex items-center gap-1.5 text-sm font-medium text-muted">
              <Clock size={15} aria-hidden="true" className="shrink-0 text-emerald" />
              <span>
                {t(lang, 'openHours')}: {formatSchedule(getSchedule(market), lang)}
              </span>
            </p>

            <div className="mt-1 flex flex-col gap-2">
              <p className="text-xs font-bold uppercase tracking-wide text-muted">
                {t(lang, 'marketDirections')}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <WazeLink market={market} lang={lang} variant="button" className="w-full" />
                <a
                  href={googleMapsUrl(market)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[48px] items-center justify-center gap-1.5 whitespace-nowrap rounded-control border border-line bg-card px-3 text-sm font-bold text-ink hover:border-emerald/40 sm:text-base"
                >
                  <MapPin size={16} aria-hidden="true" />
                  {t(lang, 'openInGoogleMaps')}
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
                href={`/update?market=${market.id}`}
                className="flex min-h-[48px] items-center justify-center rounded-control bg-terracotta px-3 text-sm font-bold text-white sm:text-base"
              >
                {t(lang, 'updatePrice')}
              </Link>
            </div>
          </section>

          {/* Complete price board with Basket / All Items toggle + category filters */}
          <section className="flex flex-col gap-3 rounded-card border border-line bg-card p-4 shadow-sm sm:p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-lg font-bold">{t(lang, 'marketPricesTitle')}</h2>
              {basketTotalRm != null && (
                <span className="rm-nums whitespace-nowrap text-sm font-bold text-emerald">
                  {t(lang, 'yourBasket')}: RM {basketTotalRm.toFixed(2)}
                </span>
              )}
            </div>

            <div className="flex gap-2" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={priceTab === 'all'}
                onClick={() => setPriceTab('all')}
                className={`flex-1 min-h-[40px] rounded-control border px-3 text-sm font-bold transition ${
                  priceTab === 'all'
                    ? 'border-emerald bg-emerald text-white'
                    : 'border-line bg-paper text-ink'
                }`}
              >
                {t(lang, 'allPricesTab')} ({allItems.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={priceTab === 'basket'}
                onClick={() => setPriceTab('basket')}
                className={`flex-1 min-h-[40px] rounded-control border px-3 text-sm font-bold transition ${
                  priceTab === 'basket'
                    ? 'border-emerald bg-emerald text-white'
                    : 'border-line bg-paper text-ink'
                }`}
              >
                {t(lang, 'basketPricesTab')} ({basketItems.length})
              </button>
            </div>

            {priceTab === 'all' && (
              <div className="flex gap-1.5 overflow-x-auto pb-1" role="group" aria-label="categories">
                <button
                  type="button"
                  aria-pressed={catFilter === 'all'}
                  onClick={() => setCatFilter('all')}
                  className={`h-8 whitespace-nowrap rounded-control px-3 text-xs font-bold ${
                    catFilter === 'all' ? 'bg-emerald text-white' : 'border border-line bg-paper text-ink'
                  }`}
                >
                  {t(lang, 'allLabel')}
                </button>
                {CATEGORIES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={catFilter === c.id}
                    onClick={() => setCatFilter(c.id)}
                    className={`h-8 whitespace-nowrap rounded-control px-3 text-xs font-bold ${
                      catFilter === c.id ? 'bg-emerald text-white' : 'border border-line bg-paper text-ink'
                    }`}
                  >
                    {lang === 'ms' ? c.label_bm : c.label_en}
                  </button>
                ))}
              </div>
            )}

            {displayedItems.length === 0 ? (
              <p className="py-4 text-sm font-medium text-muted">{t(lang, 'noPricesYet')}</p>
            ) : (
              <ul className="divide-y divide-line/60">
                {displayedItems.map((row) => {
                  const name = lang === 'ms' ? row.name_bm : row.name_en;
                  const unit = formatItemUnit(row, lang);
                  const qty = priceTab === 'basket' ? (basketQtyById[row.id] ?? 1) : 1;
                  return (
                    <li key={row.id} className="flex flex-col gap-1.5 py-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex min-w-0 items-center gap-2">
                          <ItemIcon item={{ item_code: row.item_code, category: row.category }} />
                          <span className="text-base font-semibold leading-snug">
                            {name}{' '}
                            <span className="text-sm font-medium text-muted">
                              ({unit}){qty > 1 ? ` ×${qty}` : ''}
                            </span>
                          </span>
                        </span>
                        <span className="rm-nums shrink-0 whitespace-nowrap text-base font-bold text-ink">
                          {row.price_rm != null
                            ? `RM ${(row.price_rm * qty).toFixed(2)}`
                            : t(lang, 'noPrice')}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 pl-8">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <SourceBadge
                            lang={lang}
                            badge={row.badge}
                            hoursAgo={row.reported_at ? hoursSince(row.reported_at) : undefined}
                            sourceMonth={row.source_month}
                          />
                          {row.tier && <SpikeBadge lang={lang} tier={row.tier} pct={row.pct} />}
                        </div>
                        <Link
                          href={`/update?market=${market.id}&item=${row.id}`}
                          className="text-xs font-bold text-emerald hover:underline"
                        >
                          {t(lang, 'updateThisPrice')}
                        </Link>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}
    </AppShell>
  );
}
