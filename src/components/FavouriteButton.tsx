'use client';

import { useEffect, useState } from 'react';
import { Heart } from 'lucide-react';
import { loadFavourites, subscribeFavourites, toggleFavourite } from '@/lib/favourites';
import { t } from '@/lib/i18n';
import type { Lang } from '@/lib/types';

interface Props {
  marketId: string;
  lang: Lang;
  size?: 'sm' | 'md';
  className?: string;
}

export function FavouriteButton({ marketId, lang, size = 'sm', className = '' }: Props) {
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setSaved(loadFavourites().includes(marketId));
    return subscribeFavourites((ids) => setSaved(ids.includes(marketId)));
  }, [marketId]);

  const box = size === 'md' ? 'h-11 w-11' : 'h-9 w-9';
  const iconSize = size === 'md' ? 20 : 17;

  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={saved ? t(lang, 'favouriteRemove') : t(lang, 'favouriteAdd')}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        const next = toggleFavourite(marketId);
        setSaved(next.includes(marketId));
      }}
      className={`inline-flex shrink-0 items-center justify-center rounded-control border transition active:scale-95 ${box} ${
        saved
          ? 'border-terracotta/40 bg-terracotta-tint text-terracotta'
          : 'border-line bg-card text-muted hover:border-emerald/40 hover:text-emerald'
      } ${className}`}
    >
      <Heart size={iconSize} className={saved ? 'fill-current' : ''} aria-hidden="true" />
    </button>
  );
}
