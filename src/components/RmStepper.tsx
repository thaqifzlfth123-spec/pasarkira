'use client';

import type { Lang } from '@/lib/types';

const FLOOR = 0.1;

interface Props {
  lang: Lang;
  initialRm: number;
  step: number;
  onChange: (rm: number) => void;
}

export function RmStepper({ lang, initialRm, step, onChange }: Props) {
  const rm = Math.round(initialRm * 100) / 100;
  const stepLabel = step.toFixed(2);

  function bump(delta: number) {
    const next = Math.round((rm + delta) * 100) / 100;
    onChange(Math.max(FLOOR, next));
  }

  return (
    <div className="flex items-center justify-center gap-3" role="group">
      <button
        type="button"
        aria-label={`- RM ${stepLabel}`}
        onClick={() => bump(-step)}
        disabled={rm <= FLOOR}
        className="w-16 h-12 rounded-control bg-card border border-line text-[19px] font-bold disabled:opacity-40 active:scale-95 active:bg-paper"
      >
        − {stepLabel}
      </button>
      <output
        className="rm-nums text-[28px] font-bold text-ink min-w-[7rem] text-center"
        aria-live="polite"
      >
        RM {rm.toFixed(2)}
      </output>
      <button
        type="button"
        aria-label={`+ RM ${stepLabel}`}
        onClick={() => bump(step)}
        className="w-16 h-12 rounded-control bg-card border border-line text-[19px] font-bold active:scale-95 active:bg-paper"
      >
        + {stepLabel}
      </button>
    </div>
  );
}
