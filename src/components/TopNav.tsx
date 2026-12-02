'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Scale, MapPin, Camera, User } from 'lucide-react';
import { t } from '@/lib/i18n';
import { loadLang, saveLang, subscribeLang } from '@/lib/basket-store';
import type { Lang } from '@/lib/types';
import { useEffect, useState } from 'react';
import { LanguageToggle } from './LanguageToggle';

/**
 * Shared navigation (design doc §05):
 * - Laptop: sticky top navbar with links and a 1-tap BM | EN toggle.
 * - Phone: fixed bottom navbar (see BottomNav.tsx); this bar is lg+ only.
 */
const TABS = [
  { href: '/', key: 'navHome' as const, Icon: Home },
  { href: '/compare', key: 'navCompare' as const, Icon: Scale },
  { href: '/map', key: 'navMap' as const, Icon: MapPin },
  { href: '/snap', key: 'navSnap' as const, Icon: Camera },
  { href: '/me', key: 'navMe' as const, Icon: User },
];

export function TopNav() {
  const pathname = usePathname();
  const [lang, setLang] = useState<Lang>('ms');

  useEffect(() => {
    setLang(loadLang());
    return subscribeLang(setLang);
  }, []);

  return (
    <nav
      aria-label="primary"
      className="sticky top-0 z-[1100] hidden border-b border-line/60 bg-card/95 backdrop-blur lg:block"
    >
      <div className="mx-auto flex h-16 w-full max-w-dashboard items-center justify-between px-8">
        <div className="flex items-center gap-8">
          <Link href="/" className="text-xl font-extrabold text-emerald">
            PasarKira
          </Link>
          <ul className="flex items-center gap-6">
            {TABS.map((tab) => {
              const active =
                tab.href === '/'
                  ? pathname === '/'
                  : pathname === tab.href || pathname.startsWith(tab.href + '/');
              return (
                <li key={tab.href}>
                  <Link
                    href={tab.href}
                    aria-current={active ? 'page' : undefined}
                    className={`flex items-center gap-1.5 text-base font-semibold ${
                      active ? 'text-emerald' : 'text-ink/70 hover:text-emerald'
                    }`}
                  >
                    <tab.Icon size={18} aria-hidden="true" />
                    {t(lang, tab.key)}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
        <LanguageToggle
          lang={lang}
          onToggle={(next) => {
            setLang(next);
            saveLang(next);
          }}
        />
      </div>
    </nav>
  );
}