'use client';

import { useEffect, useState } from 'react';
import {
  formatOpenStatus,
  getSchedule,
  openStatus,
  type HoursSubject,
  type OpenStatus,
} from '@/lib/hours';
import type { Lang } from '@/lib/types';

interface Props {
  market: HoursSubject;
  lang: Lang;
  /** Compact mode shows a concise badge (Open now / Closing soon / Closed). */
  compact?: boolean;
  className?: string;
}

export function OpenBadge({ market, lang, compact = false, className = '' }: Props) {
  const [status, setStatus] = useState<OpenStatus | null>(null);

  useEffect(() => {
    const compute = () => setStatus(openStatus(getSchedule(market)));
    compute();
    const timer = setInterval(compute, 60_000);
    return () => clearInterval(timer);
  }, [market]);

  if (!status) return null;

  const tone = status.open
    ? status.closingSoon
      ? 'border-high/35 bg-terracotta-tint text-high'
      : 'border-emerald/25 bg-savings text-emerald'
    : 'border-line bg-paper text-muted';

  const dot = status.open
    ? status.closingSoon
      ? 'bg-terracotta'
      : 'bg-emerald'
    : 'bg-muted/60';

  const label = compact
    ? status.open
      ? status.is24h
        ? lang === 'ms'
          ? 'Buka 24 jam'
          : 'Open 24h'
        : status.closingSoon
          ? lang === 'ms'
            ? 'Hampir tutup'
            : 'Closing soon'
          : lang === 'ms'
            ? 'Buka sekarang'
            : 'Open now'
      : lang === 'ms'
        ? 'Tutup'
        : 'Closed'
    : formatOpenStatus(status, lang);

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-badge border px-2 py-0.5 text-[11px] font-bold leading-snug ${tone} ${className}`}
    >
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
