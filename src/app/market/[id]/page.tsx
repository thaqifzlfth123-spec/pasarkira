'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { AppShell } from '@/components/AppShell';
import { t } from '@/lib/i18n';
import { loadLang } from '@/lib/basket-store';
import type { Lang } from '@/lib/types';

interface MarketDetail {
  id: string;
  name: string;
  market_type: string;
  market_subtype: string | null;
  status: string;
  address: string;
  district: string;
}

export default function MarketDetailPage() {
  const params = useParams<{ id: string }>();
  const [lang, setLang] = useState<Lang>('ms');
  const [market, setMarket] = useState<MarketDetail | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    setLang(loadLang());
  }, []);

  useEffect(() => {
    fetch('/api/markets')
      .then((r) => {
        if (!r.ok) throw new Error('markets failed');
        return r.json() as Promise<{ markets: MarketDetail[] }>;
      })
      .then((d) => {
        const found = d.markets.find((m) => m.id === params.id);
        if (!found) throw new Error('not found');
        setMarket(found);
      })
      .catch(() => setError(true));
  }, [params.id]);

  return (
    <AppShell title={market?.name ?? t(lang, 'marketDetails')}>
      {error && (
        <div role="alert" className="bg-card border border-line rounded-card p-4">
          <p className="text-[16px] font-bold">{t(lang, 'errorTitle')}</p>
        </div>
      )}
      {!market && !error && (
        <p role="status" className="text-[16px] font-medium text-muted py-4">
          {t(lang, 'mapLoading')}
        </p>
      )}
      {market && (
        <section className="bg-card border border-line rounded-card p-4 flex flex-col gap-2">
          {market.status === 'pending' && (
            <p className="text-[14px] font-bold text-high">{t(lang, 'pendingReview')}</p>
          )}
          <p className="text-[16px]">{market.address || market.district}</p>
          <p className="text-[14px] font-medium text-muted">
            {market.market_subtype ?? market.market_type}
          </p>
          <div className="flex gap-2 mt-2">
            <Link
              href="/compare"
              className="flex-1 min-h-[48px] flex items-center justify-center rounded-control bg-emerald text-white text-[16px] font-bold"
            >
              {t(lang, 'compareTitle')}
            </Link>
            <Link
              href={`/snap?market=${market.id}`}
              className="flex-1 min-h-[48px] flex items-center justify-center rounded-control bg-terracotta text-white text-[16px] font-bold"
            >
              {t(lang, 'navSnap')}
            </Link>
          </div>
        </section>
      )}
    </AppShell>
  );
}
