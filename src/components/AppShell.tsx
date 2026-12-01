'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { loadLang, saveLang } from '@/lib/basket-store';
import { BottomNav } from './BottomNav';
import { LanguageToggle } from './LanguageToggle';
import { t } from '@/lib/i18n';
import type { Lang } from '@/lib/types';

/**
 * Shared mobile shell: header with language toggle, content, bottom tab
 * bar (v2 plan §3: Map, Compare, Snap, Me). Every v2 page renders inside
 * this so navigation is one tap away everywhere.
 */
export function AppShell({ title, children }: { title: string; children: ReactNode }) {
  const [lang, setLang] = useState<Lang>('ms');

  useEffect(() => {
    setLang(loadLang());
  }, []);

  return (
    <div className="mx-auto max-w-md px-4 pt-4 pb-20 flex flex-col gap-4">
      <header className="flex items-center justify-between gap-2">
        <h1 className="text-[23px] font-bold text-emerald">{title}</h1>
        <LanguageToggle
          lang={lang}
          onToggle={(l) => {
            setLang(l);
            saveLang(l);
            document.documentElement.lang = l;
          }}
        />
      </header>
      <main className="flex flex-col gap-4">{children}</main>
      <footer className="text-[14px] font-medium text-muted">{t(lang, 'appTitle')} · OpenDOSM</footer>
      <BottomNav lang={lang} />
    </div>
  );
}
