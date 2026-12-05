'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronDown, ChevronUp, ChevronRight, BadgeCheck, MapPin, Store, ListChecks, Route } from 'lucide-react';
import type { CompareItem, CompareMarket } from '@/app/api/compare/route';
import type { ItemCategory, Lang } from '@/lib/types';
import { t, tf } from '@/lib/i18n';
import { formatItemUnit } from '@/lib/catalog';
import { hasAnyPrice } from '@/lib/compare-filters';
import { buildItemMatrix, splitTripCheck } from '@/lib/split-trip';
import { ItemRow } from './ItemRow';
import { ItemIcon } from './ItemIcon';
import { MarketImage } from './MarketImage';
import { WazeLink } from './WazeLink';
import { OpenBadge } from './OpenBadge';
import { FavouriteButton } from './FavouriteButton';
import { SpikeBadge, SourceBadge } from './StatusBadge';

export type DisplayMarket = CompareMarket & { distance_km?: number | null };

export interface CompareItemMeta {
  id: string;
  item_code?: string;
  name_bm: string;
  name_en: string;
  unit: string;
  category: string;
}

interface Props {
  lang: Lang;
  /** Already filtered and sorted markets (display order). */
  markets: DisplayMarket[];
  /** Local Trader Spotlight for the filtered markets. */
  spotlight: { winner: DisplayMarket; mart: DisplayMarket; savingsRm: number } | null;
  itemsMeta: CompareItemMeta[];
  hideSavingsBanner?: boolean;
}

const FOCUS = 'focus-visible:ring-2 focus-visible:ring-emerald/40';

/** Cells shown per item before "Show all N markets". */
const MATRIX_PREVIEW = 4;

function hoursSince(iso: string): number {
  return Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / (1000 * 60 * 60)));
}

function DistanceTag({ km }: { km: number | null | undefined }) {
  if (km == null) return null;
  return (
    <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-ink">
      <MapPin size={12} aria-hidden="true" className="text-emerald" />
      <span className="rm-nums">{km.toFixed(1)} km</span>
    </span>
  );
}

/**
 * Market comparison (design doc §03): savings banner and ranked totals
 * before detailed prices; item breakdown is collapsible with a By Market /
 * By Item toggle; every item shows dated freshness, localized unit, and
 * 1-tap update link.
 */
export function MarketCompare({ lang, markets, spotlight, itemsMeta, hideSavingsBanner = false }: Props) {
  const [openItem, setOpenItem] = useState<string | null>(null);
  const [showBreakdown, setShowBreakdown] = useState(false);
  const [view, setView] = useState<'market' | 'item'>('market');
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
  if (markets.length === 0) return null;

  const byId = Object.fromEntries(itemsMeta.map((i) => [i.id, i]));
  const nameOf = (id: string) => {
    const meta = byId[id];
    if (!meta) return id;
    return lang === 'ms' ? meta.name_bm : meta.name_en;
  };
  const priced = markets
    .filter(hasAnyPrice)
    .sort((a, b) => a.basket_total_rm - b.basket_total_rm);
  const cheapest = priced[0] ?? null;
  const maxTotal = Math.max(...priced.map((m) => m.basket_total_rm), 0.01);
  const itemIds = (markets[0]?.items ?? []).map((i) => i.item_id);

  const compareHeading = tf(lang, 'compareMarketsTitle', { n: markets.length });

  function toggleRow(itemId: string) {
    setExpandedRows((prev) => {
      const next = new Set(prev);
      if (next.has(itemId)) next.delete(itemId);
      else next.add(itemId);
      return next;
    });
  }

  return (
    <section aria-label={compareHeading} className="flex flex-col gap-5">
      <h2 className="optical-title text-2xl font-extrabold">{compareHeading}</h2>

      {/* Savings banner (shown when parent does not render the top Pagi Pasar hero) */}
      {!hideSavingsBanner && spotlight && spotlight.savingsRm > 0 && (
        <div className="hero-emerald rounded-card p-5 text-white sm:p-6">
          <p className="optical-kicker text-xs font-bold uppercase opacity-90">
            {t(lang, 'savingsTitle')}
          </p>
          <p className="optical-num mt-1 text-4xl font-extrabold">
            RM {spotlight.savingsRm.toFixed(2)}
          </p>
          <p className="mt-1 text-sm font-medium opacity-90">
            {tf(lang, 'savingsSub', { market: spotlight.winner.name })}
          </p>
        </div>
      )}

      {/* Ranked totals with Pagi Pasar 1.5px winner border & proportion bars */}
      <ol className="flex flex-col gap-3.5">
        {markets.map((m) => {
          const isPriced = hasAnyPrice(m);
          const isBest = cheapest != null && m.id === cheapest.id;
          const widthPct = isPriced ? Math.max(10, (m.basket_total_rm / maxTotal) * 100) : 0;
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
                      <DistanceTag km={m.distance_km} />
                      {m.district && (
                        <span className="text-[11px] font-semibold text-muted">{m.district}</span>
                      )}
                    </div>
                  </div>
                </Link>
                <div className="flex shrink-0 items-center gap-2">
                  {isPriced ? (
                    <p
                      className={`optical-num whitespace-nowrap text-lg font-extrabold sm:text-xl ${
                        isBest ? 'text-emerald' : 'text-ink'
                      }`}
                    >
                      RM {m.basket_total_rm.toFixed(2)}
                    </p>
                  ) : (
                    <p className="whitespace-nowrap text-sm font-bold text-muted">{t(lang, 'noPricesYet')}</p>
                  )}
                  <FavouriteButton marketId={m.id} lang={lang} />
                </div>
              </div>
              {isPriced && (
                <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#E8EFE9]">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${isBest ? 'bg-emerald' : 'bg-[#9AA9A1]'}`}
                    style={{ width: `${widthPct}%` }}
                    aria-hidden="true"
                  />
                </div>
              )}
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <p className={`text-xs font-bold ${isBest ? 'text-emerald' : 'text-muted'}`}>
                  {!isPriced || !cheapest
                    ? ''
                    : isBest
                      ? t(lang, 'compareLowest')
                      : tf(lang, 'compareMore', {
                          amount: `RM ${(m.basket_total_rm - cheapest.basket_total_rm).toFixed(2)}`,
                        })}
                </p>
                <div className="flex items-center gap-1.5">
                  <Link
                    href={`/market/${m.id}`}
                    className={`inline-flex min-h-[44px] items-center gap-0.5 whitespace-nowrap rounded-full bg-savings/70 py-1.5 pl-3 pr-2 text-xs font-bold text-emerald transition-all duration-150 hover:bg-savings active:scale-95 sm:min-h-[34px] ${FOCUS}`}
                  >
                    {t(lang, 'marketDetails')}
                    <ChevronRight size={14} aria-hidden="true" />
                  </Link>
                  <WazeLink
                    market={m}
                    lang={lang}
                    variant="compact"
                    className={`!min-h-[44px] !rounded-full !px-3 transition-all duration-150 active:scale-95 sm:!min-h-[34px] ${FOCUS}`}
                  />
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

      {/* Collapsible item breakdown with By Market / By Item toggle */}
      <div className="rounded-card border border-line bg-card p-4 shadow-sm">
        <button
          type="button"
          onClick={() => setShowBreakdown(!showBreakdown)}
          aria-expanded={showBreakdown}
          className={`flex h-11 w-full items-center justify-center gap-1.5 rounded-full bg-[#EEF5F0] text-sm font-bold text-emerald transition-all duration-150 hover:bg-savings active:scale-[0.98] ${FOCUS}`}
        >
          {showBreakdown ? <ChevronUp size={16} aria-hidden="true" /> : <ChevronDown size={16} aria-hidden="true" />}
          {showBreakdown ? t(lang, 'compareHide') : t(lang, 'compareBreakdown')}
        </button>

        {showBreakdown && (
          <div className="mt-3 flex flex-col gap-3">
            <div
              className="grid grid-cols-2 rounded-full border border-line/70 bg-paper p-1"
              role="group"
              aria-label={t(lang, 'breakdownViewLabel')}
            >
              {(
                [
                  { id: 'market', label: t(lang, 'viewByMarket'), icon: <Store size={16} aria-hidden="true" /> },
                  { id: 'item', label: t(lang, 'viewByItem'), icon: <ListChecks size={16} aria-hidden="true" /> },
                ] as const
              ).map((opt) => {
                const active = view === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setView(opt.id)}
                    className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border text-sm transition-all duration-150 sm:min-h-[36px] ${FOCUS} ${
                      active
                        ? 'border-emerald/25 bg-card font-extrabold text-emerald shadow-sm'
                        : 'border-transparent font-bold text-muted hover:text-emerald'
                    }`}
                  >
                    {opt.icon}
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {view === 'market' &&
              markets.map((m) => (
                <div key={m.id}>
                  <h4 className="mb-1.5 flex items-center justify-between gap-1.5 text-base font-bold">
                    <Link href={`/market/${m.id}`} className="hover:text-emerald hover:underline">
                      {m.name}
                    </Link>
                    {hasAnyPrice(m) ? (
                      <span className="rm-nums whitespace-nowrap text-sm font-bold text-emerald">
                        RM {m.basket_total_rm.toFixed(2)}
                      </span>
                    ) : (
                      <span className="whitespace-nowrap text-sm font-bold text-muted">
                        {t(lang, 'noPricesYet')}
                      </span>
                    )}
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
                            category={meta.category as ItemCategory}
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

            {view === 'item' && (
              <ItemMatrixView
                lang={lang}
                markets={markets}
                itemIds={itemIds}
                byId={byId}
                nameOf={nameOf}
                expandedRows={expandedRows}
                onToggleRow={toggleRow}
              />
            )}
          </div>
        )}
      </div>

      {/* Local Trader Spotlight (retained feature, recomputed for filtered markets) */}
      {spotlight && (
        <div className="rounded-card border border-terracotta/40 bg-terracotta-tint p-5">
          <h3 className="text-lg font-bold text-terracotta">{t(lang, 'spotlightTitle')}</h3>
          <p className="rm-nums mt-1 text-lg font-bold">
            {tf(lang, 'spotlightBasket', {
              market: spotlight.winner.name,
              total: spotlight.winner.basket_total_rm.toFixed(2),
              n: spotlight.winner.items.filter((i) => i.price_rm != null).length,
              total_items: spotlight.winner.items.length,
            })}
          </p>
          <p className="rm-nums mt-0.5 text-base font-medium text-terracotta">
            {tf(lang, 'spotlightBeats', {
              mart: spotlight.mart.name,
              martTotal: spotlight.mart.basket_total_rm.toFixed(2),
              savings: spotlight.savingsRm.toFixed(2),
            })}
          </p>
        </div>
      )}
    </section>
  );
}

function ItemMatrixView({
  lang,
  markets,
  itemIds,
  byId,
  nameOf,
  expandedRows,
  onToggleRow,
}: {
  lang: Lang;
  markets: DisplayMarket[];
  itemIds: string[];
  byId: Record<string, CompareItemMeta>;
  nameOf: (id: string) => string;
  expandedRows: Set<string>;
  onToggleRow: (itemId: string) => void;
}) {
  const rows = buildItemMatrix<CompareItem, DisplayMarket>(markets, itemIds);
  const split = splitTripCheck<CompareItem, DisplayMarket>(markets, itemIds);

  return (
    <div className="flex flex-col gap-3">
      {/* Split-Trip Check summary */}
      <div
        className={`rounded-control border p-3.5 ${
          split?.worthIt ? 'border-terracotta/40 bg-terracotta-tint' : 'border-emerald/30 bg-savings/50'
        }`}
        role="status"
      >
        <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-muted">
          <Route size={14} aria-hidden="true" />
          {t(lang, 'splitTripTitle')}
        </p>
        {!split || !split.split ? (
          <p className="mt-1 text-sm font-semibold text-ink">{t(lang, 'splitTripNone')}</p>
        ) : split.worthIt ? (
          <>
            <p className="rm-nums mt-1 text-base font-extrabold text-high">
              {tf(lang, 'splitTripWorth', { amount: split.savingsRm.toFixed(2) })}
            </p>
            <p className="rm-nums mt-0.5 text-xs font-semibold text-muted">
              {tf(lang, 'splitTripCompare', {
                split: split.split.totalRm.toFixed(2),
                single: split.single.totalRm.toFixed(2),
                market: split.single.market.name,
              })}
            </p>
            <ul className="mt-2 flex flex-col gap-1">
              {split.split.plan.map((p) => (
                <li key={p.market.id} className="text-sm text-ink">
                  <span className="font-bold">{tf(lang, 'splitTripBuyAt', { market: p.market.name })}</span>{' '}
                  <span className="font-medium">{p.itemIds.map(nameOf).join(', ')}</span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="mt-1 flex items-start gap-1.5 text-sm font-bold text-emerald">
            <BadgeCheck size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            {tf(lang, 'splitTripSingleBest', { market: split.single.market.name })}
          </p>
        )}
        <p className="mt-1.5 text-[11px] font-medium text-muted">{t(lang, 'splitTripNote')}</p>
      </div>

      {rows.map((row) => {
        const meta = byId[row.item_id];
        if (!meta) return null;
        const expanded = expandedRows.has(row.item_id);
        const visible = expanded ? row.cells : row.cells.slice(0, MATRIX_PREVIEW);
        const hidden = row.cells.length - MATRIX_PREVIEW;
        return (
          <div key={row.item_id} className="rounded-control border border-line p-3">
            <h4 className="mb-2 flex items-center gap-2">
              {meta.item_code && (
                <ItemIcon item={{ item_code: meta.item_code, category: meta.category as ItemCategory }} />
              )}
              <span className="text-[15px] font-bold leading-snug">
                {nameOf(row.item_id)}{' '}
                <span className="text-xs font-medium text-muted">
                  ({formatItemUnit(meta, lang)}) ×{row.qty}
                </span>
              </span>
            </h4>
            <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {visible.map(({ market, line, isCheapest }) => (
                <li
                  key={market.id}
                  className={`flex items-start justify-between gap-2 rounded-control px-3 py-2 ${
                    isCheapest ? 'border-[1.5px] border-emerald bg-savings/40' : 'border border-line bg-card'
                  }`}
                >
                  <div className="min-w-0">
                    <Link
                      href={`/market/${market.id}`}
                      className="block truncate text-sm font-bold hover:text-emerald hover:underline"
                    >
                      {market.name}
                    </Link>
                    <div className="mt-1 flex flex-wrap items-center gap-1">
                      {isCheapest && (
                        <span className="inline-flex items-center gap-0.5 rounded-badge bg-emerald px-1.5 py-0.5 text-xs font-bold text-white">
                          <BadgeCheck size={12} aria-hidden="true" />
                          {t(lang, 'compareCheapest')}
                        </span>
                      )}
                      {line?.tier && <SpikeBadge lang={lang} tier={line.tier} pct={line.pct} />}
                      {line && (
                        <SourceBadge
                          lang={lang}
                          badge={line.badge}
                          hoursAgo={line.reported_at ? hoursSince(line.reported_at) : undefined}
                          sourceMonth={line.source_month}
                        />
                      )}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    {line?.price_rm != null ? (
                      <>
                        <p className={`optical-num text-base font-extrabold ${isCheapest ? 'text-emerald' : 'text-ink'}`}>
                          RM {line.price_rm.toFixed(2)}
                        </p>
                        {line.qty > 1 && (
                          <p className="rm-nums text-[11px] font-semibold text-muted">
                            ×{line.qty} = RM {(line.price_rm * line.qty).toFixed(2)}
                          </p>
                        )}
                      </>
                    ) : (
                      <p className="text-xs font-bold text-muted">{t(lang, 'noPrice')}</p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            {hidden > 0 && (
              <button
                type="button"
                onClick={() => onToggleRow(row.item_id)}
                aria-expanded={expanded}
                className="mt-1.5 inline-flex min-h-[44px] items-center gap-1 rounded-full border border-line/80 bg-paper px-3 text-xs font-bold text-emerald transition-all duration-150 hover:border-emerald/40 hover:bg-savings sm:min-h-[32px] focus-visible:ring-2 focus-visible:ring-emerald/40"
              >
                {expanded ? <ChevronUp size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />}
                {expanded ? t(lang, 'showFewerMarkets') : tf(lang, 'showAllMarkets', { n: row.cells.length })}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
