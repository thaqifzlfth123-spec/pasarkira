'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Settings as SettingsIcon } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { t } from '@/lib/i18n';
import { loadLang, loadBasket, subscribeLang } from '@/lib/basket-store';
import type { Lang } from '@/lib/types';

export default function MePage() {
  const [lang, setLang] = useState<Lang>('ms');
  const [basketCount, setBasketCount] = useState<number | null>(null);
  const [clientId, setClientId] = useState('');

  useEffect(() => {
    // localStorage only exists in the browser; never read during prerender.
    setLang(loadLang());
    setBasketCount(loadBasket().length);
    import('@/lib/client-hash').then(({ clientHash }) => setClientId(clientHash().slice(0, 8)));
    return subscribeLang(setLang);
  }, []);

  // No account: contributions are keyed to this phone via clientHash and
  // shown honestly as local stats (v2 plan §2: browse free, no login).
  return (
    <AppShell title={t(lang, 'meTitle')}>
      <section className="bg-card border border-line rounded-card p-4 flex flex-col gap-3">
        <h2 className="text-[19px] font-bold">{t(lang, 'myContributions')}</h2>
        <p className="text-[16px] font-medium text-muted">{t(lang, 'savedLocally')}</p>
        {basketCount != null ? (
          <dl className="flex flex-col gap-2 text-[16px]">
            <div className="flex justify-between">
              <dt className="font-semibold">{t(lang, 'savedBaskets')}</dt>
              <dd className="rm-nums font-bold">{basketCount}</dd>
            </div>
          </dl>
        ) : (
          <p role="status" className="text-[16px] font-medium text-muted">
            {t(lang, 'loadingMarkets')}
          </p>
        )}
        {clientId && (
          <p className="text-[14px] font-medium text-muted">
            ID: <span className="rm-nums">{clientId}</span>
          </p>
        )}
      </section>

      <Link
        href="/settings"
        className="mt-4 flex min-h-[48px] items-center justify-center gap-2 rounded-control border border-line bg-card text-[16px] font-bold text-ink hover:border-emerald/40"
      >
        <SettingsIcon size={20} aria-hidden="true" />
        {lang === 'en' ? 'Settings' : 'Tetapan'}
      </Link>
    </AppShell>
  );
}