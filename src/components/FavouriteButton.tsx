'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { Heart, Lock, X } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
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
  const { user } = useAuth();
  const [saved, setSaved] = useState(false);
  const [showGate, setShowGate] = useState(false);

  useEffect(() => {
    if (!user) {
      setSaved(false);
      return;
    }
    setSaved(loadFavourites().includes(marketId));
    return subscribeFavourites((ids) => setSaved(ids.includes(marketId)));
  }, [marketId, user]);

  useEffect(() => {
    if (!showGate) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowGate(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showGate]);

  const box = size === 'md' ? 'h-11 w-11' : 'h-9 w-9';
  const iconSize = size === 'md' ? 20 : 17;
  const currentPath =
    typeof window !== 'undefined' && window.location.pathname
      ? window.location.pathname
      : '/';

  const gateModal = showGate ? (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t(lang, 'signInRequiredTitle')}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setShowGate(false);
      }}
      className="fixed inset-0 z-[1300] flex items-center justify-center bg-ink/45 p-4 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        className="w-full max-w-sm rounded-card border border-line bg-card p-5 shadow-xl"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-savings text-emerald">
              <Lock size={17} aria-hidden="true" />
            </div>
            <h3 className="text-base font-extrabold text-ink">
              {t(lang, 'signInRequiredTitle')}
            </h3>
          </div>
          <button
            type="button"
            aria-label={t(lang, 'closeLabel')}
            onClick={() => setShowGate(false)}
            className="flex h-8 w-8 items-center justify-center rounded-control text-muted hover:bg-paper"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        <p className="mt-2.5 text-sm font-medium text-muted">
          {t(lang, 'favouriteSignInHint')}
        </p>
        <div className="mt-4 flex gap-2">
          <Link
            href={`/welcome?next=${encodeURIComponent(currentPath)}`}
            onClick={() => setShowGate(false)}
            className="flex min-h-[44px] flex-1 items-center justify-center rounded-control bg-emerald px-3 text-sm font-bold text-white hover:bg-emerald-hover"
          >
            {t(lang, 'switchToGoogle')}
          </Link>
          <button
            type="button"
            onClick={() => setShowGate(false)}
            className="min-h-[44px] rounded-control border border-line bg-paper px-4 text-sm font-bold text-muted hover:text-ink"
          >
            {t(lang, 'laterBtn')}
          </button>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <>
      <button
        type="button"
        aria-pressed={user ? saved : false}
        aria-label={
          !user
            ? `${t(lang, 'favouriteAdd')} (${t(lang, 'signInRequiredTitle')})`
            : saved
              ? t(lang, 'favouriteRemove')
              : t(lang, 'favouriteAdd')
        }
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (!user) {
            setShowGate(true);
            return;
          }
          const next = toggleFavourite(marketId);
          setSaved(next.includes(marketId));
        }}
        className={`inline-flex shrink-0 items-center justify-center rounded-control border transition active:scale-95 ${box} ${
          user && saved
            ? 'border-terracotta/40 bg-terracotta-tint text-terracotta'
            : 'border-line bg-card text-muted hover:border-emerald/40 hover:text-emerald'
        } ${className}`}
      >
        <Heart size={iconSize} className={user && saved ? 'fill-current' : ''} aria-hidden="true" />
      </button>

      {gateModal && (typeof document !== 'undefined' ? createPortal(gateModal, document.body) : gateModal)}
    </>
  );
}
