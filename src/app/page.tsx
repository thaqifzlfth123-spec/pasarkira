'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { t } from '@/lib/i18n';
import { loadLang, saveLang } from '@/lib/basket-store';
import { LanguageToggle } from '@/components/LanguageToggle';
import type { Lang } from '@/lib/types';

interface MarketRow {
  id: string;
  name: string;
  status: string;
}

export default function Home() {
  const [lang, setLang] = useState<Lang>('ms');
  const [markets, setMarkets] = useState<MarketRow[]>([]);

  useEffect(() => {
    setLang(loadLang());
    fetch('/api/markets')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('failed'))))
      .then((d: { markets: MarketRow[] }) => setMarkets(d.markets))
      .catch(() => setMarkets([]));
  }, []);

  return (
    <div className="mx-auto max-w-md px-4 py-6 flex flex-col gap-5">
      <header className="flex items-center justify-between gap-2">
        <h1 className="text-[28px] font-bold text-emerald">{t(lang, 'appTitle')}</h1>
        <LanguageToggle
          lang={lang}
          onToggle={(l) => {
            setLang(l);
            saveLang(l);
            document.documentElement.lang = l;
          }}
        />
      </header>

      <main className="flex flex-col gap-4">
        <section className="bg-card border border-line rounded-card p-5">
          <h2 className="text-[23px] font-bold leading-tight">
            {lang === 'ms'
              ? 'Banding harga bakul penuh merentas pasar berdekatan.'
              : 'Compare full-basket prices across nearby markets.'}
          </h2>
          <p className="text-[16px] font-medium text-muted mt-2">
            {lang === 'ms'
              ? 'PasarKira mengira jumlah RM bakul anda di setiap pasar, menandakan lonjakan harga, dan menunjukkan penjimatan sebenar.'
              : 'PasarKira totals your basket RM at each market, flags price spikes, and shows real savings.'}
          </p>
          <div className="flex gap-2 mt-4">
            <Link
              href="/compare"
              className="flex-1 min-h-[48px] flex items-center justify-center rounded-control bg-emerald text-white text-[16px] font-bold"
            >
              {t(lang, 'compareTitle')}
            </Link>
            <Link
              href="/map"
              className="flex-1 min-h-[48px] flex items-center justify-center rounded-control bg-terracotta text-white text-[16px] font-bold"
            >
              {t(lang, 'navMap')}
            </Link>
          </div>
        </section>

        {markets.length > 0 && (
          <section aria-label={t(lang, 'mapTitle')}>
            <h3 className="text-[19px] font-bold mb-2">{t(lang, 'mapTitle')}</h3>
            <ul className="flex flex-col gap-2">
              {markets.slice(0, 3).map((m) => (
                <li key={m.id} className="bg-card border border-line rounded-card p-3">
                  <Link href={`/market/${m.id}`} className="text-[16px] font-semibold flex items-center justify-between">
                    {m.name}
                    <span className="text-[14px] font-bold text-emerald">{t(lang, 'marketDetails')}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>

      <footer className="text-[14px] font-medium text-muted">PasarKira · OpenDOSM</footer>
    </div>
  );
}
