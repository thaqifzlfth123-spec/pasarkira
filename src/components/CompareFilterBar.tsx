'use client';

import type { ReactNode } from 'react';
import { Check, Heart, MapPin, Clock3, Navigation, ArrowDownWideNarrow, RotateCcw } from 'lucide-react';
import type { Lang } from '@/lib/types';
import { t, tf, type I18nKey } from '@/lib/i18n';
import {
  isDefaultFilters,
  type CompareFilters,
  type CompareScope,
  type CompareSort,
  type CompareTypeFilter,
} from '@/lib/compare-filters';

interface Props {
  lang: Lang;
  filters: CompareFilters;
  onChange: (next: CompareFilters) => void;
  onReset: () => void;
  shownCount: number;
  totalCount: number;
  /** Where distances are measured from, already localized. */
  originLabel: string;
}

const FOCUS = 'focus-visible:ring-2 focus-visible:ring-emerald/40';

const SCOPES: Array<{ id: CompareScope; key: I18nKey; icon?: ReactNode }> = [
  { id: 'all', key: 'allLabel' },
  { id: 'nearest5', key: 'filterNearest5', icon: <Navigation size={14} aria-hidden="true" /> },
  { id: 'within10', key: 'filterWithin10', icon: <MapPin size={14} aria-hidden="true" /> },
  { id: 'favourites', key: 'filterFavourites', icon: <Heart size={14} aria-hidden="true" /> },
  { id: 'openNow', key: 'openNowFilter', icon: <Clock3 size={14} aria-hidden="true" /> },
];

const TYPES: Array<{ id: CompareTypeFilter; key: I18nKey }> = [
  { id: 'all', key: 'allLabel' },
  { id: 'pasar_basah', key: 'filterPasarBasah' },
  { id: 'mart', key: 'filterMart' },
];

const SORTS: Array<{ id: CompareSort; key: I18nKey }> = [
  { id: 'cheapest', key: 'sortCheapest' },
  { id: 'nearest', key: 'sortNearest' },
];

/** Primary scope pill: solid emerald when active, soft paper surface at rest. */
function ScopePill({
  active,
  icon,
  onClick,
  children,
}: {
  active: boolean;
  icon?: ReactNode;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-sm transition-all duration-150 active:scale-95 sm:min-h-[38px] ${FOCUS} ${
        active
          ? 'border-emerald bg-emerald font-extrabold text-white shadow-sm'
          : 'border-line/80 bg-paper/80 font-bold text-ink/80 hover:border-emerald/30 hover:bg-savings'
      }`}
    >
      {/* One icon only: chips with their own icon keep it; text-only chips get a check when active. */}
      {icon ?? (active ? <Check size={14} aria-hidden="true" /> : null)}
      {children}
    </button>
  );
}

/** Secondary segmented control: the selected segment is an elevated white pill. */
function Segmented<T extends string>({
  label,
  options,
  value,
  onSelect,
  lang,
}: {
  label: string;
  options: Array<{ id: T; key: I18nKey }>;
  value: T;
  onSelect: (id: T) => void;
  lang: Lang;
}) {
  return (
    <div
      className="inline-flex max-w-full rounded-full border border-line/70 bg-paper p-1"
      role="group"
      aria-label={label}
    >
      {options.map((o) => {
        const active = value === o.id;
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={active}
            onClick={() => onSelect(o.id)}
            className={`inline-flex min-h-[44px] items-center justify-center whitespace-nowrap rounded-full border px-3.5 text-sm transition-all duration-150 sm:min-h-[34px] ${FOCUS} ${
              active
                ? 'border-emerald/25 bg-card font-extrabold text-emerald shadow-sm'
                : 'border-transparent font-bold text-muted hover:text-emerald'
            }`}
          >
            {t(lang, o.key)}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Smart compare filters (Section A.1): distance scope (primary emerald pills),
 * market type and sort (light segmented toggles). Every option keeps
 * aria-pressed plus a non-colour cue (check, weight or elevation).
 */
export function CompareFilterBar({
  lang,
  filters,
  onChange,
  onReset,
  shownCount,
  totalCount,
  originLabel,
}: Props) {
  return (
    <section
      aria-label={t(lang, 'filtersTitle')}
      className="rounded-card border border-line bg-card p-3 shadow-sm sm:p-3.5"
    >
      <div className="flex flex-col gap-2.5">
        <div>
          <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-muted">
            {t(lang, 'filterScopeLabel')}
          </p>
          <div
            className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5"
            role="group"
            aria-label={t(lang, 'filterScopeLabel')}
          >
            {SCOPES.map((s) => (
              <ScopePill
                key={s.id}
                active={filters.scope === s.id}
                icon={s.icon}
                onClick={() => onChange({ ...filters, scope: s.id })}
              >
                {t(lang, s.key)}
              </ScopePill>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-end sm:gap-x-5">
          <div className="min-w-0">
            <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-muted">
              {t(lang, 'filterTypeLabel')}
            </p>
            <Segmented
              label={t(lang, 'filterTypeLabel')}
              options={TYPES}
              value={filters.type}
              onSelect={(type) => onChange({ ...filters, type })}
              lang={lang}
            />
          </div>

          <div className="min-w-0">
            <p className="mb-1 flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-muted">
              <ArrowDownWideNarrow size={12} aria-hidden="true" />
              {t(lang, 'sortLabel')}
            </p>
            <Segmented
              label={t(lang, 'sortLabel')}
              options={SORTS}
              value={filters.sort}
              onSelect={(sort) => onChange({ ...filters, sort })}
              lang={lang}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-t border-line/60 pt-2">
          <p className="text-xs font-semibold text-muted" aria-live="polite">
            <span className="rm-nums">
              {tf(lang, 'filterShowing', { n: shownCount, total: totalCount })}
            </span>
            {' · '}
            {tf(lang, 'distanceFrom', { place: originLabel })}
          </p>
          {!isDefaultFilters(filters) && (
            <button
              type="button"
              onClick={onReset}
              className={`inline-flex min-h-[44px] items-center gap-1 rounded-full border border-line/80 bg-paper px-3 text-xs font-bold text-muted transition-all duration-150 hover:border-emerald/40 hover:text-emerald sm:min-h-[30px] ${FOCUS}`}
            >
              <RotateCcw size={13} aria-hidden="true" />
              {t(lang, 'resetFilters')}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
