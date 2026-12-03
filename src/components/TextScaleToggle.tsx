'use client';

import { useEffect, useState } from 'react';
import { Type } from 'lucide-react';
import {
  applyTextScale,
  loadTextScale,
  saveTextScale,
  subscribeTextScale,
  type TextScale,
} from '@/lib/basket-store';
import type { Lang } from '@/lib/types';

/**
 * 1-tap Dynamic Type toggle (Apple HIG §15) for elders & bright-sunlight reading.
 */
export function TextScaleToggle({ lang }: { lang: Lang }) {
  const [scale, setScale] = useState<TextScale>('normal');

  useEffect(() => {
    const initial = loadTextScale();
    setScale(initial);
    applyTextScale(initial);
    return subscribeTextScale(setScale);
  }, []);

  const isLarge = scale === 'large';

  return (
    <button
      type="button"
      aria-pressed={isLarge}
      aria-label={
        lang === 'ms'
          ? isLarge
            ? 'Saiz teks normal'
            : 'Besarkan saiz teks'
          : isLarge
            ? 'Switch to normal text size'
            : 'Switch to larger text size'
      }
      onClick={() => {
        const next: TextScale = isLarge ? 'normal' : 'large';
        setScale(next);
        saveTextScale(next);
      }}
      className={`flex h-11 shrink-0 items-center gap-1 rounded-control border px-3 text-sm font-bold transition active:scale-[0.97] ${
        isLarge
          ? 'border-emerald bg-savings text-emerald'
          : 'border-line bg-card text-emerald hover:border-emerald/50'
      }`}
    >
      <Type size={16} aria-hidden="true" />
      <span>{isLarge ? 'A+' : 'A'}</span>
    </button>
  );
}
