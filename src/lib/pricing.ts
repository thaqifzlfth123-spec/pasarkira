import type { BaselinePrice, EffectiveBadge, PriceReport, SpikeTier } from './types';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export interface EffectivePrice {
  price_rm: number | null;
  badge: EffectiveBadge;
  reported_at?: string;
  source_month?: string;
}

const MONTHS_MS = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'];
const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Format YYYY-MM (e.g. "2026-11") as "Nov 2026" / "Dis 2026". */
export function formatSourceMonth(sourceMonth: string | undefined, lang: 'ms' | 'en'): string | null {
  if (!sourceMonth) return null;
  const m = sourceMonth.trim().match(/^(\d{4})-(\d{2})$/);
  if (!m) return sourceMonth.trim() || null;
  const idx = Number(m[2]) - 1;
  if (idx < 0 || idx > 11) return sourceMonth.trim();
  const names = lang === 'ms' ? MONTHS_MS : MONTHS_EN;
  return `${names[idx]} ${m[1]}`;
}

/**
 * Effective price priority per BP §4:
 * 1. Newest live price_report aged <= 7 days
 * 2. baseline_prices.market_baseline_rm
 * 3. baseline_prices.district_median_rm (badge: estimated)
 */
export function resolveEffectivePrice(
  marketId: string,
  itemId: string,
  ctx: {
    liveReports: PriceReport[];
    baselines: BaselinePrice[];
    now?: Date;
  },
): EffectivePrice {
  const now = ctx.now ?? new Date();
  const candidates = ctx.liveReports
    .filter(
      (r) =>
        r.market_id === marketId &&
        r.item_id === itemId &&
        r.status === 'live' &&
        now.getTime() - new Date(r.reported_at).getTime() <= SEVEN_DAYS_MS,
    )
    .sort((a, b) => new Date(b.reported_at).getTime() - new Date(a.reported_at).getTime());
  if (candidates.length > 0) {
    return { price_rm: candidates[0].price_rm, badge: 'live', reported_at: candidates[0].reported_at };
  }

  const base = ctx.baselines.find((b) => b.market_id === marketId && b.item_id === itemId);
  if (base && base.market_baseline_rm != null) {
    return { price_rm: base.market_baseline_rm, badge: 'baseline', source_month: base.source_month };
  }
  const anyDistrict = ctx.baselines.find((b) => b.item_id === itemId);
  if (anyDistrict && anyDistrict.district_median_rm != null) {
    return {
      price_rm: anyDistrict.district_median_rm,
      badge: 'estimated',
      source_month: anyDistrict.source_month,
    };
  }
  return { price_rm: null, badge: 'none' };
}

/**
 * Spike Shield, BP §4: pct = (effective - median) / median * 100, rounded
 * to whole numbers. Fair <= 9, High 10-24, Spike >= 25. Negative is fair.
 */
export function spikeShield(effectiveRm: number, districtMedianRm: number): {
  tier: SpikeTier;
  pct: number;
} {
  const pct = Math.round(((effectiveRm - districtMedianRm) / districtMedianRm) * 100);
  if (pct >= 25) return { tier: 'spike', pct };
  if (pct >= 10) return { tier: 'high', pct };
  return { tier: 'fair', pct };
}

/**
 * Report sanity guardrail, BP §4: accept only 0 < price_rm <= 3x district
 * median; anything else is held in needs_check for the admin queue.
 */
export function guardReport(
  priceRm: number,
  districtMedianRm: number,
): 'accept' | 'needs_check' {
  if (!(priceRm > 0) || priceRm > 3 * districtMedianRm) {
    return 'needs_check';
  }
  return 'accept';
}

/** 2-decimal basket sum. */
export function basketTotal(entries: Array<{ price_rm: number; qty: number }>): number {
  return Math.round(entries.reduce((sum, e) => sum + e.price_rm * e.qty, 0) * 100) / 100;
}

/**
 * Local Trader Spotlight, BP §4: banner only when the cheapest pasar_basah
 * basket beats the cheapest mart basket.
 */
export function spotlightDelta(
  pasarTotals: Array<{ marketId: string; total: number }>,
  martTotals: Array<{ marketId: string; total: number }>,
): { winnerMarketId: string; savingsRm: number } | null {
  if (pasarTotals.length === 0 || martTotals.length === 0) return null;
  const cheapestPasar = pasarTotals.reduce((a, b) => (b.total < a.total ? b : a));
  const cheapestMart = martTotals.reduce((a, b) => (b.total < a.total ? b : a));
  if (cheapestPasar.total >= cheapestMart.total) return null;
  return {
    winnerMarketId: cheapestPasar.marketId,
    savingsRm: Math.round((cheapestMart.total - cheapestPasar.total) * 100) / 100,
  };
}
