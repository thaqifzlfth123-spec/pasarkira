'use client';

import { useState, type FormEvent } from 'react';
import { Wallet, CheckCircle2, AlertTriangle, X, Check, SlidersHorizontal } from 'lucide-react';
import type { Lang } from '@/lib/types';
import { t, tf } from '@/lib/i18n';
import { BUDGET_QUICK_CHIPS, budgetStatus, parseBudgetInput } from '@/lib/trip-budget';

interface Props {
  lang: Lang;
  budget: number | null;
  onBudgetChange: (budget: number | null) => void;
  /** Basket total at the winning (cheapest filtered) market. */
  total: number | null;
  marketName: string | null;
}

const FOCUS = 'focus-visible:ring-2 focus-visible:ring-emerald/40';
const PILL = `inline-flex min-h-[44px] items-center gap-1 whitespace-nowrap rounded-full border px-3.5 text-sm font-bold transition-all duration-150 active:scale-95 sm:min-h-[36px] ${FOCUS}`;

function rm(n: number): string {
  return n.toFixed(2);
}

/**
 * Trip budget bar (Section A.3): optional RM target with quick chips and a
 * custom amount, compared against the cheapest filtered market's total.
 * Idle (no budget) it collapses to a compact strip; once set it expands to
 * a progress bar. Under / over budget is always spelled out in words with an
 * icon, never colour alone.
 */
export function TripBudgetBar({ lang, budget, onBudgetChange, total, marketName }: Props) {
  const [customOpen, setCustomOpen] = useState(false);
  const [customValue, setCustomValue] = useState('');
  const [invalid, setInvalid] = useState(false);
  const status = total != null ? budgetStatus(total, budget) : null;
  const isQuick = budget != null && (BUDGET_QUICK_CHIPS as readonly number[]).includes(budget);
  const customActive = budget != null && !isQuick;

  function onSubmitCustom(e: FormEvent) {
    e.preventDefault();
    const parsed = parseBudgetInput(customValue);
    if (parsed == null) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    setCustomOpen(false);
    setCustomValue('');
    onBudgetChange(parsed);
  }

  const statusText =
    status && marketName
      ? status.state === 'over'
        ? tf(lang, 'budgetOver', { amount: rm(status.diffRm), market: marketName })
        : status.state === 'exact'
          ? tf(lang, 'budgetExact', { market: marketName })
          : tf(lang, 'budgetUnder', { amount: rm(status.diffRm), market: marketName })
      : null;
  const progressText = status
    ? tf(lang, 'budgetProgress', { total: rm(status.total), budget: rm(status.budget) })
    : '';
  const expanded = Boolean(status && statusText);

  const heading = (
    <h2 className="flex flex-wrap items-center gap-2 text-base font-extrabold text-ink">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-savings text-emerald">
        <Wallet size={15} aria-hidden="true" />
      </span>
      {t(lang, 'budgetTitle')}
      {budget != null ? (
        <span className="rm-nums rounded-full bg-savings px-2.5 py-0.5 text-sm font-extrabold text-emerald">
          RM {rm(budget)}
        </span>
      ) : (
        <span className="rounded-full border border-line px-2 py-0.5 text-[11px] font-bold uppercase text-muted">
          {t(lang, 'budgetOptional')}
        </span>
      )}
    </h2>
  );

  const clearButton = budget != null && (
    <button
      type="button"
      onClick={() => onBudgetChange(null)}
      className={`inline-flex min-h-[44px] items-center gap-1 rounded-full px-2.5 text-xs font-bold text-muted transition-all duration-150 hover:bg-paper hover:text-emerald sm:min-h-[32px] ${FOCUS}`}
    >
      <X size={14} aria-hidden="true" />
      {t(lang, 'budgetClear')}
    </button>
  );

  const chips = (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={t(lang, 'budgetTitle')}>
      {BUDGET_QUICK_CHIPS.map((amount) => {
        const active = budget === amount;
        return (
          <button
            key={amount}
            type="button"
            aria-pressed={active}
            onClick={() => {
              setCustomOpen(false);
              setInvalid(false);
              onBudgetChange(amount);
            }}
            className={`rm-nums ${PILL} ${
              active
                ? 'border-emerald bg-emerald text-white shadow-sm'
                : 'border-line bg-paper/80 text-ink hover:border-emerald/40 hover:bg-savings hover:text-emerald'
            }`}
          >
            {active && <Check size={14} aria-hidden="true" />}
            RM {amount}
          </button>
        );
      })}
      <button
        type="button"
        aria-expanded={customOpen}
        aria-pressed={customActive}
        onClick={() => setCustomOpen((v) => !v)}
        className={`${PILL} ${
          customActive
            ? 'border-emerald bg-emerald text-white shadow-sm'
            : 'border-dashed border-emerald/40 bg-card text-emerald hover:bg-savings'
        }`}
      >
        {customActive ? (
          <Check size={14} aria-hidden="true" />
        ) : (
          <SlidersHorizontal size={14} aria-hidden="true" />
        )}
        {t(lang, 'budgetCustom')}
      </button>
    </div>
  );

  const customForm = customOpen && (
    <form onSubmit={onSubmitCustom} className="mt-2.5 flex flex-col gap-1.5" noValidate>
      <label htmlFor="trip-budget-custom" className="text-sm font-semibold text-ink">
        {t(lang, 'budgetCustomLabel')}
      </label>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-muted">
            RM
          </span>
          <input
            id="trip-budget-custom"
            inputMode="decimal"
            autoComplete="off"
            value={customValue}
            onChange={(e) => {
              setCustomValue(e.target.value);
              setInvalid(false);
            }}
            aria-invalid={invalid}
            aria-describedby={invalid ? 'trip-budget-error' : undefined}
            placeholder="120"
            className="rm-nums h-11 w-full rounded-full border border-line bg-paper pl-12 pr-4 text-base outline-none focus:border-emerald"
          />
        </div>
        <button
          type="submit"
          className={`h-11 rounded-full bg-emerald px-5 text-sm font-bold text-white transition-all duration-150 hover:bg-emerald-hover active:scale-95 ${FOCUS}`}
        >
          {t(lang, 'budgetSave')}
        </button>
      </div>
      {invalid && (
        <p id="trip-budget-error" className="text-sm font-semibold text-spike" role="alert">
          {t(lang, 'budgetInvalid')}
        </p>
      )}
    </form>
  );

  return (
    <section
      aria-label={t(lang, 'budgetTitle')}
      className="rounded-card border border-line bg-card p-3.5 shadow-sm sm:p-4"
    >
      {expanded && status ? (
        <>
          <div className="flex items-center justify-between gap-2">
            {heading}
            {clearButton}
          </div>
          <div className="mt-2.5">
            <p
              className={`flex items-start gap-2 text-sm font-bold ${
                status.state === 'over' ? 'text-spike' : 'text-emerald'
              }`}
              role="status"
            >
              {status.state === 'over' ? (
                <AlertTriangle size={18} className="mt-px shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2 size={18} className="mt-px shrink-0" aria-hidden="true" />
              )}
              <span className="rm-nums">{statusText}</span>
            </p>
            <div
              className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#E8EFE9]"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={status.usedPct}
              aria-label={progressText}
            >
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  status.state === 'over' ? 'bg-spike' : 'bg-emerald'
                }`}
                style={{ width: `${status.usedPct}%` }}
              />
            </div>
            <p className="rm-nums mt-1 text-xs font-semibold text-muted">{progressText}</p>
          </div>
          <div className="mt-2.5">{chips}</div>
        </>
      ) : (
        // Idle: one compact strip (heading + hint left, chips right on sm+).
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-2">
              {heading}
              {clearButton}
            </div>
            <p className="mt-1 text-xs font-medium text-muted">{t(lang, 'budgetPrompt')}</p>
          </div>
          <div className="sm:shrink-0">{chips}</div>
        </div>
      )}
      {customForm}
    </section>
  );
}
