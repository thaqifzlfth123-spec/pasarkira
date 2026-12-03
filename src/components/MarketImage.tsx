'use client';

import { useState } from 'react';
import {
  marketFallbackImageSrc,
  marketImageSrc,
  type MarketImageSubject,
} from '@/lib/market-images';

interface Props {
  market: MarketImageSubject & { id?: string; name?: string };
  variant?: 'thumb' | 'banner';
  alt?: string;
  className?: string;
}

const VARIANT_CLASSES: Record<'thumb' | 'banner', string> = {
  thumb: 'h-12 w-12 shrink-0 rounded-control border border-line/60 bg-paper object-cover',
  banner: 'h-40 w-full rounded-control border border-line/60 bg-paper object-cover sm:h-48',
};

/**
 * Renders a market illustration ("gambar") keyed by premise_code with automatic
 * subtype/type fallback on load failure. Resets cleanly when the market prop changes.
 */
export function MarketImage({ market, variant = 'thumb', alt = '', className }: Props) {
  const marketKey = market.premise_code?.trim() || market.id || market.name || '';
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const src =
    failedKey !== null && failedKey === marketKey
      ? marketFallbackImageSrc(market)
      : marketImageSrc(market);
  const decorative = alt === '';

  return (
    <img
      src={src}
      onError={() => {
        if (marketKey) setFailedKey(marketKey);
      }}
      alt={alt}
      aria-hidden={decorative ? 'true' : undefined}
      loading="lazy"
      className={className ? `${VARIANT_CLASSES[variant]} ${className}` : VARIANT_CLASSES[variant]}
    />
  );
}
