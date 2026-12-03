'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronDown, ChevronUp, BadgeCheck } from 'lucide-react';
import type { CompareMarket, CompareResponse } from '@/app/api/compare/route';
import type { Item, Lang } from '@/lib/types';
import { t, tf } from '@/lib/i18n';
import { ItemRow } from './ItemRow';
import { MarketImage } from './MarketImage';
import { WazeLink } from './WazeLink';
import { OpenBadge } from './OpenBadge';
import { FavouriteButton } from './FavouriteButton';

interface Props {
  lang: Lang;
  data: CompareResponse | null;
  itemsMeta: Item[];
  hideSavingsBanner?: boolean;
}

function hoursSince(iso: string): number {
  return Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / (1000 * 60 * 60)));
}

/**
 * Market comparison (design doc §03): savings banner and ranked totals
 * before detailed prices; item breakdown is collapsible; every item shows
 * dated freshness, localized unit, and 1-tap update link.
 */
export function MarketCompare({ lang, data, itemsMeta, hideSavingsBanner = false }: Props) {
  const [openItem, setOpenItem] = useState<string | null>(null);
  const [showBreakdown, setShowBreakdown] = useState(false);
  if (!data) return null;

  const byId = Object.fromEntries(itemsMeta.map((i) => [i.id, i]));
  const spotlight = data.spotlight;
  const winner = spotlight ? data.markets.find((m) => m.id === spotlight.winnerMarketId) : null;
  const mart = data.markets.find((m) => m.market_type === 'mart');
  const ranked = [...data.markets].sort((a, b) => a.basket_total_rm - b.basket_total_rm);
  const maxTotal = Math.max(...data.markets.map((m) => m.basket_total_rm), 0.01);

  const compareHeading = tf(lang, 'compareMarketsTitle', { n: ranked.length });

  return (
    <section aria-label={compareHeading} className="flex flex-col gap-5">
      <h2 className="optical-title text-2xl font-extrabold">{compareHeading}</h2>

      {/* Savings banner (shown when parent does not render the top Pagi Pasar hero) */}
      {!hideSavingsBanner && spotlight && winner && mart && spotlight.savingsRm > 0 && (
        <div className="hero-emerald rounded-card p-5 text-white sm:p-6">
          <p className="optical-kicker text-xs font-bold uppercase opacity-90">
            {t(lang, 'savingsTitle')}
          </p>
          <p className="optical-num mt-1 text-4xl font-extrabold">
            RM {spotlight.savingsRm.toFixed(2)}
          </p>
          <p className="mt-1 text-sm font-medium opacity-90">
            {tf(lang, 'savingsSub', { market: winner.name })}
          </p>
        </div>
      )}

      {/* Ranked totals with Pagi Pasar 1.5px winner border & proportion bars */}
      <ol className="flex flex-col gap-3.5">
        {ranked.map((m, rank) => {
          const widthPct = Math.max(10, (m.basket_total_rm / maxTotal) * 100);
          const isBest = rank === 0;
          return (
            <li
              key={m.id}
              className={`rounded-card border bg-card p-4 shadow-sm ${
                isBest ? 'border-[1.5px] border-emerald' : 'border-line'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <Link href={`/market/${m.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                  <MarketImage market={m} variant="thumb" className="h-12 w-12" />
                  <div className="min-w-0">
                    <h3 className="flex min-w-0 items-center gap-1.5 text-base font-extrabold leading-snug sm:text-lg">
                      <span className="truncate">{m.name}</span>
                      {isBest && (
                        <BadgeCheck
                          size={18}
                          className="shrink-0 text-emerald"
                          aria-label={t(lang, 'compareCheapest')}
                        />
                      )}
                    </h3>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <OpenBadge market={m} lang={lang} compact />
                      {m.district && (
                        <span className="text-[11px] font-semibold text-muted">{m.district}</span>
                      )}
                    </div>
                  </div>
                </Link>
                <div className="flex shrink-0 items-center gap-2">
                  <p className={`optical-num whitespace-nowrap text-lg font-extrabold sm:text-xl ${isBest ? 'text-emerald' : 'text-ink'}`}>
                    RM {m.basket_total_rm.toFixed(2)}
                  </p>
                  <FavouriteButton marketId={m.id} lang={lang} />
                </div>
              </div>
              <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#E8EFE9]">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${isBest ? 'bg-emerald' : 'bg-[#9AA9A1]'}`}
                  style={{ width: `${widthPct}%` }}
                  aria-hidden="true"
                />
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <p className={`text-xs font-bold ${isBest ? 'text-emerald' : 'text-muted'}`}>
                  {isBest
                    ? t(lang, 'compareLowest')
                    : tf(lang, 'compareMore', { amount: `RM ${(m.basket_total_rm - ranked[0].basket_total_rm).toFixed(2)}` })}
                </p>
                <div className="flex items-center gap-2">
                  <Link
                    href={`/market/${m.id}`}
                    className="text-xs font-bold text-emerald hover:underline"
                  >
                    {t(lang, 'marketDetails')}
                  </Link>
                  <WazeLink market={m} lang={lang} variant="compact" />
                </div>
              </div>
              {m.estimated_count > 0 && (
                <p className="mt-1 text-xs font-medium text-muted">
                  {m.estimated_count} × {t(lang, 'estimatedBadge')} · {t(lang, 'estimatedNote')}
                </p>
              )}
            </li>
          );
        })}
      </ol>

      {/* Collapsible item breakdown */}
      <div className="rounded-card border border-line bg-card p-4 shadow-sm">
        <button
          type="button"
          onClick={() => setShowBreakdown(!showBreakdown)}
          aria-expanded={showBreakdown}
          className="flex h-11 w-full items-center justify-center gap-1.5 rounded-control bg-[#EEF5F0] text-sm font-bold text-emerald transition hover:bg-savings active:scale-[0.98]"
        >
          {showBreakdown ? <ChevronUp size={16} aria-hidden="true" /> : <ChevronDown size={16} aria-hidden="true" />}
          {showBreakdown ? t(lang, 'compareHide') : t(lang, 'compareBreakdown')}
        </button>

        {showBreakdown && (
          <div className="mt-3 flex flex-col gap-3">
            {ranked.map((m: CompareMarket) => (
              <div key={m.id}>
                <h4 className="mb-1.5 flex items-center justify-between gap-1.5 text-base font-bold">
                  <Link href={`/market/${m.id}`} className="hover:text-emerald hover:underline">
                    {m.name}
                  </Link>
                  <span className="rm-nums whitespace-nowrap text-sm font-bold text-emerald">
                    RM {m.basket_total_rm.toFixed(2)}
                  </span>
                </h4>
                <ul className="flex flex-col gap-1">
                  {m.items.map((i) => {
                    const meta = byId[i.item_id];
                    if (!meta) return null;
                    const name = lang === 'ms' ? meta.name_bm : meta.name_en;
                    const open = openItem === `${m.id}:${i.item_id}`;
                    return (
                      <li key={`${m.id}:${i.item_id}`}>
                        <ItemRow
                          lang={lang}
                          name={name}
                          unit={meta.unit}
                          item_code={meta.item_code}
                          category={meta.category}
                          qty={i.qty}
                          price={i.price_rm}
                          badge={i.badge}
                          hoursAgo={i.reported_at ? hoursSince(i.reported_at) : undefined}
                          sourceMonth={i.source_month}
                          tier={i.tier}
                          pct={i.pct}
                          expanded={open}
                          onToggle={() => setOpenItem(open ? null : `${m.id}:${i.item_id}`)}
                          updateHref={`/update?market=${m.id}&item=${i.item_id}`}
                        />
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Local Trader Spotlight (retained feature) */}
      {spotlight && winner && mart && (
        <div className="rounded-card border border-terracotta/40 bg-terracotta-tint p-5">
          <h3 className="text-lg font-bold text-terracotta">{t(lang, 'spotlightTitle')}</h3>
          <p className="rm-nums mt-1 text-lg font-bold">
            {tf(lang, 'spotlightBasket', {
              market: winner.name,
              total: winner.basket_total_rm.toFixed(2),
              n: winner.items.length,
              total_items: winner.items.length,
            })}
          </p>
          <p className="rm-nums mt-0.5 text-base font-medium text-terracotta">
            {tf(lang, 'spotlightBeats', {
              mart: mart.name,
              martTotal: mart.basket_total_rm.toFixed(2),
              savings: spotlight.savingsRm.toFixed(2),
            })}
          </p>
        </div>
      )}
    </section>
  );
}
