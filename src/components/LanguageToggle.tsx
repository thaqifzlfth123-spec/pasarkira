'use client';

import type { Lang } from '@/lib/types';

export function LanguageToggle({ lang, onToggle }: { lang: Lang; onToggle: (lang: Lang) => void }) {
  return (
    <button
      type="button"
      aria-label={lang === 'ms' ? 'Switch to English' : 'Tukar ke Bahasa Melayu'}
      onClick={() => onToggle(lang === 'ms' ? 'en' : 'ms')}
      className="h-12 px-4 rounded-control border border-line bg-card text-[16px] font-bold text-emerald"
    >
      {lang === 'ms' ? 'BM | EN' : 'EN | BM'}
    </button>
  );
}
