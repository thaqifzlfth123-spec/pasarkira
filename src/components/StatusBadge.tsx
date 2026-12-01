import type { Lang, SpikeTier } from '@/lib/types';
import { t } from '@/lib/i18n';

const TIER_CLASS: Record<SpikeTier, string> = {
  fair: 'bg-card text-fair border-fair',
  high: 'bg-card text-high border-high',
  spike: 'bg-card text-spike border-spike',
};

/**
 * R-25: spike tier is never color alone; the tier word and pct always
 * render as text next to the colored badge.
 */
export function SpikeBadge({ lang, tier, pct }: { lang: Lang; tier: SpikeTier; pct: number | null }) {
  const label = t(lang, tier);
  const pctText = pct != null && pct > 0 ? ` +${pct}%` : pct != null && pct < 0 ? ` ${pct}%` : '';
  return (
    <span
      className={`inline-block rounded-badge border px-2 py-0.5 text-[14px] font-bold ${TIER_CLASS[tier]}`}
    >
      {label}
      {pctText}
    </span>
  );
}

export function SourceBadge({ lang, badge, hoursAgo }: { lang: Lang; badge: 'live' | 'baseline' | 'estimated' | 'none'; hoursAgo?: number }) {
  if (badge === 'live') {
    return (
      <span className="inline-block rounded-badge border border-emerald text-emerald px-2 py-0.5 text-[14px] font-bold bg-card">
        {hoursAgo != null && hoursAgo < 1
          ? t(lang, 'liveJustNow')
          : t(lang, 'liveBadge').replace('{h}', String(hoursAgo ?? 1))}
      </span>
    );
  }
  if (badge === 'baseline') {
    return (
      <span className="inline-block rounded-badge border border-muted text-muted px-2 py-0.5 text-[14px] font-bold bg-card">
        {t(lang, 'baselineBadge')}
      </span>
    );
  }
  if (badge === 'estimated') {
    return (
      <span className="inline-block rounded-badge border border-high text-high px-2 py-0.5 text-[14px] font-bold bg-card">
        {t(lang, 'estimatedBadge')}
      </span>
    );
  }
  return (
    <span className="inline-block rounded-badge border border-line text-muted px-2 py-0.5 text-[14px] font-bold bg-card">
      {t(lang, 'noPrice')}
    </span>
  );
}
