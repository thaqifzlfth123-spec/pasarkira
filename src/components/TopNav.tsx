'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Scale, MapPin, Camera, User } from 'lucide-react';
import { t } from '@/lib/i18n';
import {
  applyTextScale,
  loadLang,
  loadTextScale,
  subscribeLang,
  subscribeTextScale,
} from '@/lib/basket-store';
import { useAuth } from '@/components/AuthProvider';
import type { Lang } from '@/lib/types';
import { useEffect, useState } from 'react';

/**
 * Shared navigation (design doc §05):
 * - Laptop: sticky top navbar with links. Language and text size live in Settings.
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
  const [avatarBroken, setAvatarBroken] = useState(false);
  const { user, loading: authLoading } = useAuth();

  useEffect(() => {
    const initialLang = loadLang();
    setLang(initialLang);
    document.documentElement.lang = initialLang;
    applyTextScale(loadTextScale());
    const unsubLang = subscribeLang((next) => {
      setLang(next);
      document.documentElement.lang = next;
    });
    const unsubScale = subscribeTextScale(applyTextScale);
    return () => {
      unsubLang();
      unsubScale();
    };
  }, []);

  return (
    <nav
      aria-label="primary"
      className="glass-bar sticky top-0 z-[1100] hidden border-b border-ink/[0.08] lg:block"
    >
      <div className="mx-auto flex h-16 w-full max-w-dashboard items-center justify-between px-8">
        <div className="flex items-center gap-8">
          <Link href="/" className="optical-title text-xl font-extrabold text-emerald">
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
                    className={`flex items-center gap-1.5 text-base font-semibold transition ${
                      active ? 'text-emerald' : 'text-ink/75 hover:text-emerald'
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

        {!authLoading && (
          <Link
            href={user ? '/me' : '/welcome'}
            className="flex items-center gap-2 rounded-control border border-line bg-card/90 px-3 py-1.5 text-sm font-bold text-ink transition hover:border-emerald/40 hover:text-emerald"
          >
            {user ? (
              <>
                {user.avatarUrl && !avatarBroken ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.avatarUrl}
                    alt={user.name}
                    width={24}
                    height={24}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarBroken(true)}
                    className="h-6 w-6 rounded-full object-cover"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald text-xs font-extrabold text-white"
                  >
                    {(user.name || user.email || 'P').charAt(0).toUpperCase()}
                  </span>
                )}
                <span className="max-w-[140px] truncate">{user.name.split(' ')[0]}</span>
              </>
            ) : (
              <>
                <User size={15} className="text-emerald" aria-hidden="true" />
                <span>{t(lang, 'signInNav')}</span>
              </>
            )}
          </Link>
        )}
      </div>
    </nav>
  );
}