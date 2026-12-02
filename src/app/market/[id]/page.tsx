'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Navigation, MapPin } from 'lucide-react';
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
  lat: number | null;
  lng: number | null;
}

// Readable labels for each market type/subtype, in Malay and English.
const TYPE_LABELS: Record<string, { ms: string; en: string }> = {
  pasar_basah: { ms: 'Pasar basah', en: 'Wet market' },
  mart: { ms: 'Mart', en: 'Mart' },
  pasar_malam: { ms: 'Pasar malam', en: 'Night market' },
  hypermarket: { ms: 'Hypermarket', en: 'Hypermarket' },
  supermarket: { ms: 'Supermarket', en: 'Supermarket' },
  mini_mart: { ms: 'Speedmart', en: 'Speedmart' },
};

const STRINGS = {
  ms: {
    waze: 'Buka di Waze',
    gmaps: 'Cari di Google Maps',
    directions: 'Arah',
  },
  en: {
    waze: 'Open in Waze',
    gmaps: 'Search in Google Maps',
    directions: 'Directions',
  },
} as const;

function marketLabel(market: MarketDetail, lang: Lang): string {
  const key = market.market_subtype ?? market.market_type;
  const labels = TYPE_LABELS[key];
  return labels ? labels[lang === 'en' ? 'en' : 'ms'] : key;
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

  const s = STRINGS[lang === 'en' ? 'en' : 'ms'];
  const hasCoords = market?.lat != null && market?.lng != null;

  // Google Maps search: the market's name plus its address, so the search opens with the market already filled in.
  const searchQuery = market
    ? encodeURIComponent(`${market.name} ${market.address || market.district} Kuala Lumpur`)
    : '';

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
          <p className="text-[14px] font-medium text-muted">{marketLabel(market, lang)}</p>

          <div className="mt-2 flex flex-col gap-2">
            <p className="text-[14px] font-bold text-muted">{s.directions}</p>
            <div className="flex gap-2">
              {hasCoords && (
                <a
                  href={`https://waze.com/ul?ll=${market.lat},${market.lng}&navigate=yes`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 min-h-[48px] flex items-center justify-center gap-2 rounded-control border border-line bg-card text-[16px] font-bold text-ink hover:border-emerald/40"
                >
                  <Navigation size={18} aria-hidden="true" />
                  {s.waze}
                </a>
              )}
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${searchQuery}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 min-h-[48px] flex items-center justify-center gap-2 rounded-control border border-line bg-card text-[16px] font-bold text-ink hover:border-emerald/40"
              >
                <MapPin size={18} aria-hidden="true" />
                {s.gmaps}
              </a>
            </div>
          </div>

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