/**
 * Trip budget (Section A.3): an optional RM target saved in localStorage
 * and compared against the winning filtered market's basket total.
 */

const BUDGET_KEY = 'pasarkira_trip_budget_v1';

export const BUDGET_QUICK_CHIPS = [50, 80, 100] as const;
export const MIN_BUDGET = 1;
export const MAX_BUDGET = 9999;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function isValidBudget(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n) && n >= MIN_BUDGET && n <= MAX_BUDGET;
}

/** "80", "RM 80.50", "rm80,5" -> 80 / 80.5; anything else (or out of range) -> null. */
export function parseBudgetInput(raw: string): number | null {
  const cleaned = raw.trim().replace(/^rm\s*/i, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const n = round2(Number(cleaned));
  return isValidBudget(n) ? n : null;
}

export function loadTripBudget(): number | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(BUDGET_KEY) ?? 'null');
    return isValidBudget(parsed) ? round2(parsed) : null;
  } catch {
    return null;
  }
}

export function saveTripBudget(budget: number | null): void {
  if (typeof localStorage === 'undefined') return;
  if (budget == null || !isValidBudget(budget)) {
    localStorage.removeItem(BUDGET_KEY);
    return;
  }
  localStorage.setItem(BUDGET_KEY, JSON.stringify(round2(budget)));
}

export type BudgetState = 'under' | 'exact' | 'over';

export interface BudgetStatus {
  budget: number;
  total: number;
  state: BudgetState;
  /** Absolute RM difference between total and budget, 2 decimals. */
  diffRm: number;
  /** Share of budget used, clamped to 0-100 for the progress bar. */
  usedPct: number;
}

export function budgetStatus(total: number, budget: number | null): BudgetStatus | null {
  if (!isValidBudget(budget) || !Number.isFinite(total) || total < 0) return null;
  const t = round2(total);
  const b = round2(budget);
  const diff = round2(t - b);
  return {
    budget: b,
    total: t,
    state: diff > 0 ? 'over' : diff < 0 ? 'under' : 'exact',
    diffRm: Math.abs(diff),
    // Integer sen maths so 71.60 / 80.00 is exactly 89.5% (rounds to 90).
    usedPct: Math.min(100, Math.max(0, Math.round((Math.round(t * 100) * 100) / Math.round(b * 100)))),
  };
}
