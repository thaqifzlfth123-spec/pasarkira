'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Scale, MapPin, Camera, User } from 'lucide-react';
import { t } from '@/lib/i18n';
import { loadLang } from '@/lib/basket-store';
import type { Lang } from '@/lib/types';
import { useEffect, useState } from 'react';

/**
 * Shared navigation (design doc §05):
 * - Laptop: sticky top navbar with links. Language is set in Settings.
 * - Phone: fixed bottom navbar (see BottomNav.tsx); this bar is lg+ only.
 */
const TABS = [
  { href: '/', key: 'navHome', Icon: Home },
  { href: '/compare', key: 'navCompare', Icon: Scale },
  { href: '/map', key: 'navMap', Icon: MapPin },
  { href: '/snap', key: 'navSnap', Icon: Camera },
  { href: '/me', key: 'navMe', Icon: User },
];

export function TopNav() {
  const pathname = usePathname();
  const [lang, setLang] = useState<Lang>('ms');

  useEffect(() => {
    setLang(loadLang());
  }, []);

  return (
    <nav
      aria-label="primary"
      className="sticky top-0 z-40 hidden border-b border-line/60 bg-card/95 backdrop-blur lg:block"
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
      </div>
    </nav>
  );
}