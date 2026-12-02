'use client';

import type { Lang } from '@/lib/types';

export function LanguageToggle({ lang, onToggle }: { lang: Lang; onToggle: (lang: Lang) => void }) {
  return (
    <button
      type="button"
      aria-label={lang === 'ms' ? 'Switch to English' : 'Tukar ke Bahasa Melayu'}
      onClick={() => onToggle(lang === 'ms' ? 'en' : 'ms')}
      className="h-11 shrink-0 px-3.5 rounded-control border border-line bg-card text-sm font-bold text-emerald transition active:scale-95 hover:border-emerald/50"
    >
      {lang === 'ms' ? 'BM | EN' : 'EN | BM'}
    </button>
  );
}
