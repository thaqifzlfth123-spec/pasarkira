'use client';

import type { Lang } from '@/lib/types';
import { t, tf } from '@/lib/i18n';

export interface Verdict {
  cheaper_by_rm?: number;
  higher_by_rm?: number;
  vs_market_name: string;
}

export interface ReportOutcome {
  status: 'live' | 'needs_check';
  price_rm?: number;
  verdict: Verdict | null;
}

export function VerdictBanner({ lang, outcome }: { lang: Lang; outcome: ReportOutcome | null }) {
  if (!outcome) return null;
  if (outcome.status === 'needs_check') {
    return (
      <div role="alert" className="bg-card border border-high rounded-card p-4">
        <p className="text-[16px] font-bold text-high">{t(lang, 'high')} · {t(lang, 'needsCheckWarning')}</p>
      </div>
    );
  }
  const v = outcome.verdict;
  if (!v) {
    return (
      <div role="status" className="bg-card border border-fair rounded-card p-4">
        <p className="text-[16px] font-bold text-fair">{t(lang, 'updateSuccess')}</p>
      </div>
    );
  }
  if (v.cheaper_by_rm != null) {
    return (
      <div role="status" className="bg-card border border-fair rounded-card p-4">
        <p className="rm-nums text-[19px] font-bold text-fair">
          {tf(lang, 'verdictCheaper', { rm: v.cheaper_by_rm.toFixed(2), market: v.vs_market_name })}
        </p>
      </div>
    );
  }
  if (v.higher_by_rm != null) {
    return (
      <div role="status" className="bg-card border border-spike rounded-card p-4">
        <p className="rm-nums text-[19px] font-bold text-spike">
          {tf(lang, 'verdictHigher', { rm: v.higher_by_rm.toFixed(2), market: v.vs_market_name })}
        </p>
      </div>
    );
  }
  return null;
}
