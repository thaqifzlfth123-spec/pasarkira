'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/AppShell';
import { t } from '@/lib/i18n';
import { loadLang } from '@/lib/basket-store';
import type { Lang } from '@/lib/types';

const KL_DEFAULT = { lat: 3.16, lng: 101.69 };

export default function NewMarketPage() {
  const [lang, setLang] = useState<Lang>('ms');
  const [name, setName] = useState('');
  const [marketType, setMarketType] = useState<'pasar_basah' | 'mart'>('pasar_basah');
  const [subtype, setSubtype] = useState('');
  const [pin, setPin] = useState(KL_DEFAULT);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    setLang(loadLang());
  }, []);

  function pickPin() {
    if (!('geolocation' in navigator)) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => setPin({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => undefined,
      { timeout: 10000, maximumAge: 60000 },
    );
  }

  async function submit() {
    setSubmitting(true);
    setResult(null);
    try {
      const res = await fetch('/api/markets', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name,
          market_type: marketType,
          market_subtype: subtype || null,
          lat: pin.lat,
          lng: pin.lng,
        }),
      });
      const body = (await res.json()) as { error?: string; market?: { name: string } };
      if (res.ok) {
        setResult({
          ok: true,
          message: `${body.market?.name} · ${t(lang, 'pendingReview')}`,
        });
      } else {
        setResult({ ok: false, message: body.error ?? t(lang, 'errorTitle') });
      }
    } catch {
      setResult({ ok: false, message: t(lang, 'errorTitle') });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell title={t(lang, 'addMarket')}>
      <section className="bg-card border border-line rounded-card p-4 flex flex-col gap-3">
        <label className="text-[14px] font-medium text-muted">
          {t(lang, 'snapItemLabel')}
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 block w-full min-h-[48px] rounded-control border border-line bg-card px-3 text-[16px] text-ink"
            placeholder={lang === 'ms' ? 'Contoh: Pasar Malam Taman Kota' : 'E.g. Taman Kota Night Market'}
          />
        </label>

        <fieldset className="flex gap-2">
          <legend className="sr-only">{t(lang, 'navCompare')}</legend>
          {(
            [
              ['pasar_basah', 'filterPasarBasah'],
              ['mart', 'filterMart'],
            ] as const
          ).map(([value, key]) => (
            <button
              key={value}
              type="button"
              aria-pressed={marketType === value}
              onClick={() => setMarketType(value)}
              className={`flex-1 min-h-[48px] rounded-control border text-[16px] font-bold ${
                marketType === value ? 'bg-emerald text-white border-emerald' : 'bg-card border-line text-ink'
              }`}
            >
              {t(lang, key)}
            </button>
          ))}
        </fieldset>

        {marketType === 'pasar_basah' && (
          <label className="text-[14px] font-medium text-muted">
            {t(lang, 'filterPasarMalam')}
            <select
              value={subtype}
              onChange={(e) => setSubtype(e.target.value)}
              className="mt-1 block w-full min-h-[48px] rounded-control border border-line bg-card px-3 text-[16px] text-ink"
            >
              <option value="">-</option>
              <option value="pasar_malam">{t(lang, 'filterPasarMalam')}</option>
              <option value="hypermarket">{t(lang, 'filterHypermarket')}</option>
              <option value="mini_mart">Mini Mart</option>
            </select>
          </label>
        )}

        <button
          type="button"
          onClick={pickPin}
          className="min-h-[48px] rounded-control bg-card border border-line text-[16px] font-bold text-emerald"
        >
          {t(lang, 'nearMe')} ({pin.lat.toFixed(4)}, {pin.lng.toFixed(4)})
        </button>

        <button
          type="button"
          disabled={submitting || name.trim() === ''}
          onClick={submit}
          className="min-h-[48px] rounded-control bg-terracotta text-white text-[16px] font-bold disabled:opacity-40"
        >
          {submitting ? t(lang, 'updating') : t(lang, 'confirmPin')}
        </button>

        {result && (
          <p role={result.ok ? 'status' : 'alert'} className={`text-[16px] font-bold ${result.ok ? 'text-fair' : 'text-spike'}`}>
            {result.message}
          </p>
        )}
      </section>

      <Link
        href="/map"
        className="min-h-[48px] flex items-center justify-center rounded-control border border-line bg-card text-emerald text-[16px] font-bold"
      >
        {t(lang, 'navMap')}
      </Link>
    </AppShell>
  );
}
