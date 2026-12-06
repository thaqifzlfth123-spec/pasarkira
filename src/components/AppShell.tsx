'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { loadLang, subscribeLang } from '@/lib/basket-store';
import { useUserPosition } from '@/lib/use-user-position';
import { BottomNav } from './BottomNav';
import { BackButton } from './BackButton';
import { t } from '@/lib/i18n';
import type { Lang } from '@/lib/types';

/**
 * Shared responsive shell (design doc §06): phone header with active area,
 * A/A+ toggle, 1-tap BM | EN, back button on subpages, and fixed bottom nav.
 */
export function AppShell({ title, children }: { title: string; children: ReactNode }) {
  const [lang, setLang] = useState<Lang>('ms');
  const pathname = usePathname();
  const showBack = pathname !== '/';
  const { label: areaLabel } = useUserPosition();

  useEffect(() => {
    setLang(loadLang());
    return subscribeLang(setLang);
  }, []);

  return (
    <div className="flex flex-col gap-5">
      <header className="flex items-center justify-between gap-2 lg:hidden">
        <div>
          <Link
            href="/settings"
            className="optical-kicker block text-[11px] font-bold uppercase text-muted hover:text-emerald"
          >
            {areaLabel ?? t(lang, 'klSelangor')}
          </Link>
          <h1 className="optical-title text-xl font-extrabold leading-tight text-emerald">
            {t(lang, 'appTitle')}
          </h1>
        </div>
      </header>

      {showBack && <BackButton lang={lang} fallbackHref="/" />}

      <h2 className="optical-title hidden text-2xl font-extrabold lg:block">{title}</h2>

      <div className="flex flex-col gap-4">{children}</div>

      <footer className="border-t border-line/60 pt-4 text-sm font-medium text-muted">
        {t(lang, 'appTitle')} · {t(lang, 'klSelangor')} · OpenDOSM
      </footer>
      <BottomNav lang={lang} />
    </div>
  );
}
