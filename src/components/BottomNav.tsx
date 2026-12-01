'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { Lang } from '@/lib/types';
import { t } from '@/lib/i18n';

const TABS = [
  { href: '/map', key: 'navMap' as const, symbol: '▣' },
  { href: '/compare', key: 'navCompare' as const, symbol: '≡' },
  { href: '/snap', key: 'navSnap' as const, symbol: '◉' },
  { href: '/me', key: 'navMe' as const, symbol: '☺' },
];

export function BottomNav({ lang }: { lang: Lang }) {
  const pathname = usePathname();
  return (
    <nav aria-label="primary" className="fixed bottom-0 inset-x-0 bg-card border-t border-line">
      <ul className="mx-auto max-w-md flex">
        {TABS.map((tab) => {
          const active = pathname === tab.href || pathname.startsWith(tab.href + '/');
          return (
            <li key={tab.href} className="flex-1">
              <Link
                href={tab.href}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center justify-center min-h-[56px] gap-0.5 ${
                  active ? 'text-emerald' : 'text-muted'
                }`}
              >
                <span aria-hidden="true" className="text-[19px] leading-none">{tab.symbol}</span>
                <span className="text-[14px] font-bold">{t(lang, tab.key)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
