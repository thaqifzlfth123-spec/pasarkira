import { describe, it, expect, beforeEach } from 'vitest';
import { budgetStatus, loadTripBudget, parseBudgetInput, saveTripBudget } from './trip-budget';

describe('parseBudgetInput', () => {
  it('accepts plain, RM-prefixed and comma-decimal amounts', () => {
    expect(parseBudgetInput('80')).toBe(80);
    expect(parseBudgetInput(' RM 80.50 ')).toBe(80.5);
    expect(parseBudgetInput('rm120')).toBe(120);
    expect(parseBudgetInput('45,5')).toBe(45.5);
  });

  it('rejects empty, non-numeric, negative, zero and out-of-range input', () => {
    for (const raw of ['', 'abc', '-5', '0', '0.5', '10000', '12.345', '1e3']) {
      expect(parseBudgetInput(raw), raw).toBeNull();
    }
  });
});

describe('trip budget persistence', () => {
  beforeEach(() => localStorage.clear());

  it('returns null when unset or corrupt', () => {
    expect(loadTripBudget()).toBeNull();
    localStorage.setItem('pasarkira_trip_budget_v1', '{bad');
    expect(loadTripBudget()).toBeNull();
    localStorage.setItem('pasarkira_trip_budget_v1', '"80"');
    expect(loadTripBudget()).toBeNull();
  });

  it('round-trips and clears', () => {
    saveTripBudget(80);
    expect(loadTripBudget()).toBe(80);
    saveTripBudget(null);
    expect(loadTripBudget()).toBeNull();
    expect(localStorage.getItem('pasarkira_trip_budget_v1')).toBeNull();
  });

  it('refuses to store invalid amounts', () => {
    saveTripBudget(-1);
    expect(loadTripBudget()).toBeNull();
  });
});

describe('budgetStatus', () => {
  it('under budget', () => {
    expect(budgetStatus(71.6, 80)).toEqual({
      budget: 80,
      total: 71.6,
      state: 'under',
      diffRm: 8.4,
      usedPct: 90,
    });
  });

  it('over budget clamps the bar at 100%', () => {
    const s = budgetStatus(106.2, 100)!;
    expect(s.state).toBe('over');
    expect(s.diffRm).toBe(6.2);
    expect(s.usedPct).toBe(100);
  });

  it('exactly on budget', () => {
    expect(budgetStatus(50, 50)).toMatchObject({ state: 'exact', diffRm: 0, usedPct: 100 });
  });

  it('avoids floating-point noise in the difference', () => {
    expect(budgetStatus(0.1 + 0.2, 1)!.diffRm).toBe(0.7);
  });

  it('null without a valid budget or total', () => {
    expect(budgetStatus(40, null)).toBeNull();
    expect(budgetStatus(40, 0)).toBeNull();
    expect(budgetStatus(Number.NaN, 50)).toBeNull();
  });
});
