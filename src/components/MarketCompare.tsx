'use client';

import { useState } from 'react';
import type { CompareMarket, CompareResponse } from '@/app/api/compare/route';
import type { Item, Lang } from '@/lib/types';
import { t, tf } from '@/lib/i18n';
import { ItemRow } from './ItemRow';

interface Props {
  lang: Lang;
  data: CompareResponse | null;
  itemsMeta: Item[];
}

function hoursSince(iso: string): number {
  return Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / (1000 * 60 * 60)));
}

export function MarketCompare({ lang, data, itemsMeta }: Props) {
  const [openItem, setOpenItem] = useState<string | null>(null);
  if (!data) return null;

  const byId = Object.fromEntries(itemsMeta.map((i) => [i.id, i]));
  const spotlight = data.spotlight;
  const winner = spotlight ? data.markets.find((m) => m.id === spotlight.winnerMarketId) : null;
  const mart = data.markets.find((m) => m.market_type === 'mart');

  return (
    <section aria-label={t(lang, 'compareTitle')} className="flex flex-col gap-3">
      <h2 className="text-[23px] font-bold">{t(lang, 'compareTitle')}</h2>

      {spotlight && winner && mart && (
        <div className="bg-terracotta-tint border border-terracotta rounded-card p-4">
          <h3 className="text-[19px] font-bold text-terracotta">{t(lang, 'spotlightTitle')}</h3>
          <p className="rm-nums text-[19px] font-bold text-ink mt-1">
            {tf(lang, 'spotlightBasket', {
              market: winner.name,
              total: winner.basket_total_rm.toFixed(2),
              n: winner.items.length,
              total_items: winner.items.length,
            })}
          </p>
          <p className="rm-nums text-[16px] font-medium text-terracotta">
            {tf(lang, 'spotlightBeats', {
              mart: mart.name,
              martTotal: mart.basket_total_rm.toFixed(2),
              savings: spotlight.savingsRm.toFixed(2),
            })}
          </p>
        </div>
      )}

      <ol className="flex flex-col gap-3">
        {data.markets.map((m: CompareMarket, rank: number) => (
          <li
            key={m.id}
            className={`bg-card rounded-card border p-4 ${rank === 0 ? 'border-emerald' : 'border-line'}`}
          >
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-[19px] font-bold">
                {rank + 1}. {m.name}
              </h3>
              <p className="rm-nums text-[23px] font-bold text-emerald">
                RM {m.basket_total_rm.toFixed(2)}
              </p>
            </div>
            {m.estimated_count > 0 && (
              <p className="text-[14px] font-medium text-muted mt-1">
                {m.estimated_count} × {t(lang, 'estimatedBadge')} · {t(lang, 'estimatedNote')}
              </p>
            )}
            <ul className="mt-2 flex flex-col gap-1">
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
                      tier={i.tier}
                      pct={i.pct}
                      expanded={open}
                      onToggle={() =>
                        setOpenItem(open ? null : `${m.id}:${i.item_id}`)
                      }
                    />
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ol>
    </section>
  );
}
