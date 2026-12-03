'use client';

import { useEffect, useState } from 'react';
import { t } from '@/lib/i18n';
import type { Lang } from '@/lib/types';

/** Spring-eased emerald spinner for short & route-transition waits. */
export function Spinner({ size = 28, className = '' }: { size?: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size }}
      className={`pk-spinner inline-block shrink-0 rounded-full border-[3px] border-emerald/20 border-t-emerald ${className}`}
    />
  );
}

/**
 * Normal loading card with spinner, label, and slow-network reassurance
 * if a load crosses 5 seconds.
 */
export function LoadingCard({
  lang,
  label,
  className = '',
}: {
  lang: Lang;
  label?: string;
  className?: string;
}) {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 5000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      className={`pk-fade-in flex flex-col items-center justify-center gap-3 rounded-card border border-line bg-card p-6 text-center shadow-sm ${className}`}
    >
      <Spinner size={30} />
      <p className="text-sm font-bold text-ink">{label ?? t(lang, 'loadingPage')}</p>
      {slow && (
        <p className="text-xs font-medium text-muted">{t(lang, 'loadingSlowHint')}</p>
      )}
    </div>
  );
}

/** Subtle shimmer skeleton matching market / basket cards to avoid layout shift. */
export function MarketCardsSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div
      role="status"
      aria-label="Loading"
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="flex flex-col gap-3 rounded-card border border-line bg-card p-4 shadow-sm"
        >
          <div className="pk-shimmer h-28 w-full rounded-control" />
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-1 flex-col gap-2">
              <div className="pk-shimmer h-3 w-24 rounded-full" />
              <div className="pk-shimmer h-5 w-40 rounded-full" />
              <div className="pk-shimmer h-3 w-32 rounded-full" />
            </div>
            <div className="pk-shimmer h-6 w-20 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}
