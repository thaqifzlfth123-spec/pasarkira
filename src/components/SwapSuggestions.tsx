'use client';

import { ArrowRightLeft, TrendingUp } from 'lucide-react';
import type { Lang } from '@/lib/types';
import { t, tf } from '@/lib/i18n';
import { formatItemUnit } from '@/lib/catalog';
import type { SwapSuggestion } from '@/lib/smart-swaps';
import { SpikeBadge } from './StatusBadge';

interface Props {
  lang: Lang;
  marketName: string;
  suggestions: SwapSuggestion[];
  onSwap: (fromId: string, toId: string) => void;
}

/**
 * "Swap to Save" cards (Section A.3): up to 2 like-for-like swaps for items
 * rated High / Spike at the winning market, each with a 1-tap Swap button.
 */
export function SwapSuggestions({ lang, marketName, suggestions, onSwap }: Props) {
  if (suggestions.length === 0) return null;
  const nameOf = (i: { name_bm: string; name_en: string }) => (lang === 'ms' ? i.name_bm : i.name_en);

  return (
    <section
      aria-label={t(lang, 'swapTitle')}
      className="rounded-card border border-terracotta/40 bg-terracotta-tint p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-1">
        <h2 className="flex items-center gap-2 text-base font-extrabold text-ink">
          <TrendingUp size={18} className="text-high" aria-hidden="true" />
          {t(lang, 'swapTitle')}
        </h2>
        <p className="text-xs font-semibold text-muted">{tf(lang, 'swapAtMarket', { market: marketName })}</p>
      </div>
      <ul className="mt-3 flex flex-col gap-2.5">
        {suggestions.map((s) => {
          const from = nameOf(s.from);
          const to = nameOf(s.to);
          const amount = s.savingsRm.toFixed(2);
          const tip =
            s.pct != null && s.pct > 0
              ? tf(lang, 'swapTip', { from, pct: s.pct, to, amount })
              : tf(lang, 'swapTipNoPct', { from, to, amount });
          return (
            <li
              key={`${s.from.id}->${s.to.id}`}
              className="flex flex-col gap-2.5 rounded-control border border-line bg-card p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <div className="mb-1 flex flex-wrap items-center gap-1.5">
                  <SpikeBadge lang={lang} tier={s.tier} pct={s.pct} />
                  <span className="rm-nums text-xs font-semibold text-muted">
                    RM {s.from.price_rm?.toFixed(2)} → RM {s.to.price_rm?.toFixed(2)} (
                    {formatItemUnit(s.to, lang)})
                    {s.qty > 1 ? ` ×${s.qty}` : ''}
                  </span>
                </div>
                <p className="rm-nums text-sm font-semibold leading-snug text-ink">{tip}</p>
              </div>
              <button
                type="button"
                onClick={() => onSwap(s.from.id, s.to.id)}
                aria-label={tf(lang, 'swapAria', { from, to })}
                className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-emerald px-5 text-sm font-bold text-white shadow-sm transition-all duration-150 hover:bg-emerald-hover active:scale-95 sm:h-10 focus-visible:ring-2 focus-visible:ring-emerald/40"
              >
                <ArrowRightLeft size={16} aria-hidden="true" />
                {t(lang, 'swapButton')}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
