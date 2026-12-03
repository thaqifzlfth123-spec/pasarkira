'use client';

import { Navigation } from 'lucide-react';
import { wazeUrl, type WazeMarketTarget } from '@/lib/geo';
import { t, tf } from '@/lib/i18n';
import type { Lang } from '@/lib/types';

interface Props {
  market: WazeMarketTarget;
  lang: Lang;
  variant?: 'button' | 'compact';
  className?: string;
}

const VARIANT_CLASSES: Record<'button' | 'compact', string> = {
  button:
    'inline-flex min-h-[48px] items-center justify-center gap-1.5 whitespace-nowrap rounded-control border border-line bg-card px-3 text-sm font-bold text-ink transition hover:border-emerald/40 hover:text-emerald sm:text-base',
  compact:
    'inline-flex min-h-[34px] items-center justify-center gap-1 whitespace-nowrap rounded-control border border-line bg-card px-2.5 text-xs font-bold text-emerald transition hover:border-emerald/40 hover:bg-savings',
};

/**
 * External deep link to open turn-by-turn directions for a market in Waze.
 * Falls back to Waze text search when coordinates are missing; renders null if
 * neither coordinates nor searchable market metadata exist.
 */
export function WazeLink({ market, lang, variant = 'compact', className }: Props) {
  const href = wazeUrl(market);
  if (!href) return null;

  const ariaLabel = market.name?.trim()
    ? tf(lang, 'wazeDirections', { market: market.name.trim() })
    : t(lang, 'openInWaze');

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={ariaLabel}
      onClick={(e) => e.stopPropagation()}
      className={className ? `${VARIANT_CLASSES[variant]} ${className}` : VARIANT_CLASSES[variant]}
    >
      <Navigation size={variant === 'button' ? 16 : 13} aria-hidden="true" className="shrink-0" />
      <span>{t(lang, 'openInWaze')}</span>
    </a>
  );
}
