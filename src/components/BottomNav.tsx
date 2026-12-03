'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Scale, MapPin, Camera, User } from 'lucide-react';
import type { Lang } from '@/lib/types';
import { t } from '@/lib/i18n';

/**
 * Phone: fixed bottom navbar (design doc §05) with the five primary
 * destinations, Lucide icons paired with labels, current page marked.
 * Snap sits in the middle. Hidden on lg+ where the sticky TopNav takes over.
 */
const TABS = [
  { href: '/', key: 'navHome' as const, Icon: Home },
  { href: '/compare', key: 'navCompare' as const, Icon: Scale },
  { href: '/snap', key: 'navSnap' as const, Icon: Camera },
  { href: '/map', key: 'navMap' as const, Icon: MapPin },
  { href: '/me', key: 'navMe' as const, Icon: User },
];

export function BottomNav({ lang }: { lang: Lang }) {
  const pathname = usePathname();
  return (
    <nav
      aria-label="primary"
      className="glass-bar fixed bottom-0 inset-x-0 z-[1100] border-t border-ink/10 shadow-[0_-1px_0_rgba(255,255,255,0.65)_inset] lg:hidden safe-bottom"
    >
      <ul className="mx-auto grid max-w-md grid-cols-5">
        {TABS.map((tab) => {
          const active =
            tab.href === '/'
              ? pathname === '/'
              : pathname === tab.href || pathname.startsWith(tab.href + '/');
          return (
            <li key={tab.href} className="flex-1">
              <Link
                href={tab.href}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-[58px] flex-col items-center justify-center gap-1 px-1 transition active:scale-[0.95] ${
                  active ? 'text-emerald' : 'text-muted'
                }`}
              >
                <tab.Icon size={21} strokeWidth={active ? 2.4 : 1.9} aria-hidden="true" />
                <span className="text-[11px] font-bold leading-none">{t(lang, tab.key)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}