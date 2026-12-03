import type { Lang, SpikeTier } from '@/lib/types';
import { t, tf } from '@/lib/i18n';
import { formatSourceMonth } from '@/lib/pricing';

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
      className={`inline-block rounded-badge border px-2 py-0.5 text-xs font-bold ${TIER_CLASS[tier]}`}
    >
      {label}
      {pctText}
    </span>
  );
}

export function SourceBadge({
  lang,
  badge,
  hoursAgo,
  sourceMonth,
}: {
  lang: Lang;
  badge: 'live' | 'baseline' | 'estimated' | 'none';
  hoursAgo?: number;
  sourceMonth?: string;
}) {
  if (badge === 'live') {
    const h = hoursAgo ?? 0;
    const isOld = h >= 24;
    const label =
      h < 1
        ? t(lang, 'liveJustNow')
        : isOld
          ? t(lang, 'priceDaysAgo').replace('{d}', String(Math.max(1, Math.round(h / 24))))
          : t(lang, 'liveBadge').replace('{h}', String(Math.max(1, h)));
    return (
      <span
        className={`inline-block rounded-badge border px-2 py-0.5 text-xs font-bold bg-card ${
          isOld ? 'border-muted text-muted' : 'border-emerald text-emerald'
        }`}
      >
        {label}
      </span>
    );
  }
  const monthLabel = formatSourceMonth(sourceMonth, lang);
  if (badge === 'baseline') {
    return (
      <span className="inline-block rounded-badge border border-muted text-muted px-2 py-0.5 text-xs font-bold bg-card">
        {monthLabel ? tf(lang, 'sourceDateBaseline', { month: monthLabel }) : t(lang, 'baselineBadge')}
      </span>
    );
  }
  if (badge === 'estimated') {
    return (
      <span className="inline-block rounded-badge border border-high text-high px-2 py-0.5 text-xs font-bold bg-card">
        {monthLabel ? tf(lang, 'sourceDateEstimated', { month: monthLabel }) : t(lang, 'estimatedBadge')}
      </span>
    );
  }
  return (
    <span className="inline-block rounded-badge border border-line text-muted px-2 py-0.5 text-xs font-bold bg-card">
      {t(lang, 'noPrice')}
    </span>
  );
}
