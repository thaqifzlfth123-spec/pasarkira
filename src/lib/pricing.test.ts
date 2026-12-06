import { describe, it, expect } from 'vitest';
import { resolveEffectivePrice, spikeShield, basketTotal, spotlightDelta, guardReport, formatSourceMonth } from './pricing';
import type { BaselinePrice, PriceReport } from './types';

const NOW = new Date('2026-12-05T10:00:00Z');

function report(over: Partial<PriceReport>): PriceReport {
  return {
    id: 'r1',
    market_id: 'm1',
    item_id: 'i1',
    price_rm: 10,
    source_type: 'tap',
    status: 'live',
    flag_count: 0,
    reported_at: new Date(NOW.getTime() - 2 * 60 * 60 * 1000).toISOString(),
    ...over,
  };
}

function baseline(over: Partial<BaselinePrice> = {}): BaselinePrice {
  return {
    id: 'b1',
    market_id: 'm1',
    item_id: 'i1',
    market_baseline_rm: 9,
    district_median_rm: 8,
    source_month: '2026-11',
    ...over,
  };
}

describe('resolveEffectivePrice', () => {
  it('live report beats baseline', () => {
    const out = resolveEffectivePrice('m1', 'i1', {
      liveReports: [report({ price_rm: 12 })],
      baselines: [baseline()],
      now: NOW,
    });
    expect(out.price_rm).toBe(12);
    expect(out.badge).toBe('live');
  });

  it('live report 7 days + 1 hour old is ignored, baseline wins', () => {
    const stale = new Date(NOW.getTime() - (7 * 24 * 60 + 61) * 60 * 1000);
    const out = resolveEffectivePrice('m1', 'i1', {
      liveReports: [report({ price_rm: 12, reported_at: stale.toISOString() })],
      baselines: [baseline()],
      now: NOW,
    });
    expect(out.price_rm).toBe(9);
    expect(out.badge).toBe('baseline');
  });

  it('needs_check and reverted reports never win', () => {
    for (const status of ['needs_check', 'reverted'] as const) {
      const out = resolveEffectivePrice('m1', 'i1', {
        liveReports: [report({ price_rm: 12, status })],
        baselines: [baseline()],
        now: NOW,
      });
      expect(out.badge).toBe('baseline');
      expect(out.price_rm).toBe(9);
    }
  });

  it('missing baseline row falls to district median with estimated badge', () => {
    const out = resolveEffectivePrice('m1', 'i1', {
      liveReports: [],
      baselines: [baseline({ market_baseline_rm: null as unknown as number })],
      now: NOW,
    });
    expect(out.price_rm).toBe(8);
    expect(out.badge).toBe('estimated');
  });

  it('no data at all returns null price with none badge', () => {
    const out = resolveEffectivePrice('m1', 'i1', { liveReports: [], baselines: [], now: NOW });
    expect(out.price_rm).toBeNull();
    expect(out.badge).toBe('none');
  });

  it('newest of two live reports wins', () => {
    const out = resolveEffectivePrice('m1', 'i1', {
      liveReports: [
        report({ price_rm: 10, reported_at: new Date(NOW.getTime() - 5 * 60 * 60 * 1000).toISOString() }),
        report({ price_rm: 11, reported_at: new Date(NOW.getTime() - 1 * 60 * 60 * 1000).toISOString() }),
      ],
      baselines: [baseline()],
      now: NOW,
    });
    expect(out.price_rm).toBe(11);
  });

  it('reports for other market or item are ignored', () => {
    const out = resolveEffectivePrice('m1', 'i1', {
      liveReports: [report({ price_rm: 50, market_id: 'm2' }), report({ price_rm: 51, item_id: 'i2' })],
      baselines: [baseline()],
      now: NOW,
    });
    expect(out.badge).toBe('baseline');
    expect(out.source_month).toBe('2026-11');
  });
});

describe('formatSourceMonth', () => {
  it('formats YYYY-MM bilingually', () => {
    expect(formatSourceMonth('2026-11', 'ms')).toBe('Nov 2026');
    expect(formatSourceMonth('2026-12', 'ms')).toBe('Dis 2026');
    expect(formatSourceMonth('2026-12', 'en')).toBe('Dec 2026');
    expect(formatSourceMonth(undefined, 'ms')).toBeNull();
  });
});

describe('spikeShield', () => {
  it('9.4% rounds to fair, 10% is high', () => {
    expect(spikeShield(10.94, 10).tier).toBe('fair');
    expect(spikeShield(11.0, 10).tier).toBe('high');
  });

  it('24.5% is high, 25% is spike', () => {
    expect(spikeShield(12.45, 10).tier).toBe('high');
    expect(spikeShield(12.5, 10).tier).toBe('spike');
  });

  it('negative pct is fair', () => {
    const out = spikeShield(9.6, 10);
    expect(out.tier).toBe('fair');
    expect(out.pct).toBe(-4);
  });

  it('pct is rounded to whole numbers', () => {
    expect(spikeShield(11.0, 10).pct).toBe(10);
    expect(spikeShield(10.999, 10).pct).toBe(10);
  });
});

describe('basketTotal', () => {
  it('sums price x qty with 2-decimal rounding', () => {
    expect(basketTotal([{ price_rm: 12.345, qty: 1 }, { price_rm: 4.1, qty: 3 }])).toBe(24.65);
  });

  it('empty basket is 0', () => {
    expect(basketTotal([])).toBe(0);
  });
});

describe('guardReport', () => {
  it('accepts prices within 0 < p <= 3x median', () => {
    expect(guardReport(9, 10)).toBe('accept');
    expect(guardReport(30, 10)).toBe('accept');
    expect(guardReport(0.01, 10)).toBe('accept');
  });

  it('holds 0, negative, and >3x median for review', () => {
    expect(guardReport(0, 10)).toBe('needs_check');
    expect(guardReport(-5, 10)).toBe('needs_check');
    expect(guardReport(30.01, 10)).toBe('needs_check');
  });
});

describe('spotlightDelta', () => {
  it('cheapest pasar beating cheapest mart returns winner and savings', () => {
    const out = spotlightDelta(
      [
        { marketId: 'p1', total: 41.2 },
        { marketId: 'p2', total: 43.0 },
      ],
      [{ marketId: 'm1', total: 49.8 }],
    );
    expect(out).toEqual({ winnerMarketId: 'p1', savingsRm: 8.6 });
  });

  it('mart cheaper returns null', () => {
    expect(
      spotlightDelta(
        [{ marketId: 'p1', total: 50 }],
        [{ marketId: 'm1', total: 45 }],
      ),
    ).toBeNull();
  });

  it('empty pasar list returns null', () => {
    expect(spotlightDelta([], [{ marketId: 'm1', total: 45 }])).toBeNull();
  });
});
