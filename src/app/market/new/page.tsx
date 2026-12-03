'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, MapPin } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { t } from '@/lib/i18n';
import { loadLang, subscribeLang } from '@/lib/basket-store';
import { AREAS } from '@/lib/areas';
import { dayName } from '@/lib/hours';
import { clientHash } from '@/lib/client-hash';
import { recordContribution } from '@/lib/contributions';
import { isInServiceArea, KL_CENTRE } from '@/lib/region';
import type { Lang } from '@/lib/types';

const NIGHT_DAYS = [1, 2, 3, 4, 5, 6, 0];

export default function NewMarketPage() {
  const [lang, setLang] = useState<Lang>('ms');
  const [name, setName] = useState('');
  const [marketType, setMarketType] = useState<'pasar_basah' | 'mart'>('pasar_basah');
  const [subtype, setSubtype] = useState('');
  const [nightDays, setNightDays] = useState<number[]>([6]);
  const [areaId, setAreaId] = useState(AREAS[0].id);
  const [address, setAddress] = useState('');
  const [pin, setPin] = useState(KL_CENTRE);
  const [pinNote, setPinNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    setLang(loadLang());
    return subscribeLang(setLang);
  }, []);

  function onSelectArea(id: string) {
    setAreaId(id);
    const area = AREAS.find((a) => a.id === id);
    if (area) {
      setPin({ lat: area.lat, lng: area.lng });
      setPinNote('');
    }
  }

  function pickPin() {
    if (!('geolocation' in navigator)) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const pt = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        if (isInServiceArea(pt)) {
          setPin(pt);
          setPinNote('');
        } else {
          setPinNote(t(lang, 'onlyKlSelangorHint'));
        }
      },
      () => undefined,
      { timeout: 10000, maximumAge: 60000 },
    );
  }

  function toggleNightDay(day: number) {
    setNightDays((prev) =>
      prev.includes(day) ? (prev.length > 1 ? prev.filter((d) => d !== day) : prev) : [...prev, day],
    );
  }

  async function submit() {
    setSubmitting(true);
    setResult(null);
    const selectedArea = AREAS.find((a) => a.id === areaId);
    const district = selectedArea
      ? selectedArea.state === 'KL'
        ? 'WP KL'
        : `${selectedArea.name}, Selangor`
      : 'WP KL';
    const hoursJson =
      marketType === 'pasar_basah' && subtype === 'pasar_malam'
        ? { schedule: [{ days: nightDays, open: '17:00', close: '22:00' }] }
        : {};

    try {
      const res = await fetch('/api/markets', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name,
          market_type: marketType,
          market_subtype: subtype || null,
          district,
          address,
          lat: pin.lat,
          lng: pin.lng,
          hours_json: hoursJson,
          client_hash: clientHash(),
        }),
      });
      const body = (await res.json()) as { error?: string; market?: { id: string; name: string } };
      if (res.ok) {
        const addedName = body.market?.name ?? name.trim();
        setResult({
          ok: true,
          message: `${addedName} · ${t(lang, 'pendingReview')}`,
        });
        recordContribution({
          kind: 'market',
          marketId: body.market?.id,
          marketName: addedName,
          status: 'pending',
        });
        setName('');
        setAddress('');
      } else {
        setResult({ ok: false, message: body.error ?? t(lang, 'errorTitle') });
      }
    } catch {
      setResult({ ok: false, message: t(lang, 'errorTitle') });
    } finally {
      setSubmitting(false);
    }
  }

  const klAreas = AREAS.filter((a) => a.state === 'KL');
  const selangorAreas = AREAS.filter((a) => a.state === 'Selangor');

  const subtypeOptions =
    marketType === 'pasar_basah'
      ? [
          { value: '', label: t(lang, 'filterPasarBasah') },
          { value: 'pasar_malam', label: t(lang, 'filterPasarMalam') },
        ]
      : [
          { value: '', label: t(lang, 'filterMart') },
          { value: 'supermarket', label: 'Supermarket' },
          { value: 'hypermarket', label: t(lang, 'filterHypermarket') },
          { value: 'mini_mart', label: 'Mini Mart' },
        ];

  return (
    <AppShell title={t(lang, 'addMarket')}>
      <section className="flex flex-col gap-4 rounded-card border border-line bg-card p-4 shadow-sm sm:p-5">
        <p className="rounded-control bg-savings/70 px-3 py-2 text-xs font-bold text-emerald">
          {t(lang, 'onlyKlSelangorHint')}
        </p>

        <label className="flex flex-col gap-1 text-[14px] font-bold text-muted">
          {t(lang, 'marketNameLabel')}
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="min-h-[48px] w-full rounded-control border border-line bg-card px-3 text-[16px] font-normal text-ink outline-none focus:border-emerald"
            placeholder={lang === 'ms' ? 'Contoh: Pasar Malam Seksyen 17' : 'E.g. Seksyen 17 Night Market'}
          />
        </label>

        <fieldset className="flex flex-col gap-1.5">
          <legend className="text-[14px] font-bold text-muted">{t(lang, 'marketTypeLabel')}</legend>
          <div className="flex gap-2">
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
                onClick={() => {
                  setMarketType(value);
                  setSubtype('');
                }}
                className={`flex-1 min-h-[48px] rounded-control border px-3 text-[15px] font-bold transition ${
                  marketType === value ? 'border-emerald bg-emerald text-white' : 'border-line bg-card text-ink'
                }`}
              >
                {t(lang, key)}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-1.5">
          <legend className="text-[14px] font-bold text-muted">{t(lang, 'marketSubtypeLabel')}</legend>
          <div className="flex flex-wrap gap-2">
            {subtypeOptions.map((opt) => (
              <button
                key={opt.value || 'default'}
                type="button"
                aria-pressed={subtype === opt.value}
                onClick={() => setSubtype(opt.value)}
                className={`min-h-[42px] rounded-control border px-3.5 text-sm font-bold transition ${
                  subtype === opt.value
                    ? 'border-emerald bg-savings text-emerald'
                    : 'border-line bg-card text-ink'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </fieldset>

        {marketType === 'pasar_basah' && subtype === 'pasar_malam' && (
          <fieldset className="flex flex-col gap-1.5">
            <legend className="text-[14px] font-bold text-muted">{t(lang, 'pasarMalamDaysLabel')}</legend>
            <div className="flex flex-wrap gap-1.5">
              {NIGHT_DAYS.map((d) => {
                const active = nightDays.includes(d);
                return (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleNightDay(d)}
                    className={`min-h-[40px] rounded-control border px-3 text-xs font-bold transition ${
                      active
                        ? 'border-[#6D28D9] bg-[#EDE9FE] text-[#6D28D9]'
                        : 'border-line bg-card text-ink'
                    }`}
                  >
                    {dayName(d, lang, false)}
                  </button>
                );
              })}
            </div>
          </fieldset>
        )}

        <div className="flex flex-col gap-1">
          <label htmlFor="new-market-area" className="text-[14px] font-bold text-muted">
            {t(lang, 'marketDistrictLabel')}
          </label>
          <div className="relative">
            <select
              id="new-market-area"
              value={areaId}
              onChange={(e) => onSelectArea(e.target.value)}
              className="min-h-[48px] w-full appearance-none rounded-control border border-line bg-card py-2.5 pl-3 pr-10 text-[16px] leading-normal text-ink"
              style={{ WebkitAppearance: 'none', MozAppearance: 'none', appearance: 'none' }}
            >
              <optgroup label="Kuala Lumpur">
                {klAreas.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} (KL)
                  </option>
                ))}
              </optgroup>
              <optgroup label="Selangor">
                {selangorAreas.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} (Selangor)
                  </option>
                ))}
              </optgroup>
            </select>
            <ChevronDown
              size={18}
              aria-hidden="true"
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted"
            />
          </div>
        </div>

        <label className="flex flex-col gap-1 text-[14px] font-bold text-muted">
          {t(lang, 'marketAddressLabel')}
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="min-h-[48px] w-full rounded-control border border-line bg-card px-3 text-[16px] font-normal text-ink outline-none focus:border-emerald"
            placeholder={lang === 'ms' ? 'Contoh: Jalan SS2/61, Petaling Jaya' : 'E.g. Jalan SS2/61, Petaling Jaya'}
          />
        </label>

        <button
          type="button"
          onClick={pickPin}
          className="flex min-h-[48px] items-center justify-center gap-2 rounded-control border border-line bg-card px-3 text-[15px] font-bold text-emerald"
        >
          <MapPin size={16} aria-hidden="true" />
          <span className="rm-nums">
            {t(lang, 'nearMe')} ({pin.lat.toFixed(4)}, {pin.lng.toFixed(4)})
          </span>
        </button>

        {pinNote && <p className="text-xs font-semibold text-high">{pinNote}</p>}

        <button
          type="button"
          disabled={submitting || name.trim() === ''}
          onClick={submit}
          className="min-h-[48px] rounded-control bg-terracotta text-[16px] font-bold text-white disabled:opacity-40"
        >
          {submitting ? t(lang, 'updating') : t(lang, 'confirmPin')}
        </button>

        {result && (
          <p role={result.ok ? 'status' : 'alert'} className={`text-[15px] font-bold ${result.ok ? 'text-fair' : 'text-spike'}`}>
            {result.message}
          </p>
        )}
      </section>

      <Link
        href="/map"
        className="flex min-h-[48px] items-center justify-center rounded-control border border-line bg-card text-[16px] font-bold text-emerald"
      >
        {t(lang, 'navMap')}
      </Link>
    </AppShell>
  );
}
