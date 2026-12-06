'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, ChevronDown, Download, MapPin, Radar } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { Spinner } from '@/components/LoadingState';
import { t, tf } from '@/lib/i18n';
import { loadLang, subscribeLang } from '@/lib/basket-store';
import { AREAS } from '@/lib/areas';
import { clientHash } from '@/lib/client-hash';
import { recordContribution } from '@/lib/contributions';
import { isInServiceArea, KL_CENTRE } from '@/lib/region';
import { useUserPosition } from '@/lib/use-user-position';
import type { DiscoveredMarket } from '@/lib/osm-discover';
import type { Lang } from '@/lib/types';

export default function NewMarketPage() {
  const { accessToken } = useAuth();
  const { pos: userPos, ready: posReady } = useUserPosition();
  const [lang, setLang] = useState<Lang>('ms');
  const [name, setName] = useState('');
  const [marketType, setMarketType] = useState<'pasar_basah' | 'mart'>('pasar_basah');
  const [subtype, setSubtype] = useState('');
  const [areaId, setAreaId] = useState(AREAS[0].id);
  const [address, setAddress] = useState('');
  const [pin, setPin] = useState(KL_CENTRE);
  const [pinTouched, setPinTouched] = useState(false);
  const [pinNote, setPinNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

  // Auto-discovery state (free OpenStreetMap Overpass API)
  const [discovering, setDiscovering] = useState(false);
  const [discoverError, setDiscoverError] = useState<string | null>(null);
  const [discovered, setDiscovered] = useState<DiscoveredMarket[] | null>(null);
  const [importedIds, setImportedIds] = useState<Record<string, boolean>>({});
  const [importingId, setImportingId] = useState<string | null>(null);
  const [importingAll, setImportingAll] = useState(false);

  useEffect(() => {
    setLang(loadLang());
    return subscribeLang(setLang);
  }, []);

  useEffect(() => {
    if (posReady && !pinTouched && isInServiceArea(userPos)) {
      setPin(userPos);
    }
  }, [posReady, pinTouched, userPos]);

  function onSelectArea(id: string) {
    setAreaId(id);
    const area = AREAS.find((a) => a.id === id);
    if (area) {
      setPin({ lat: area.lat, lng: area.lng });
      setPinTouched(true);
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
          setPinTouched(true);
          setPinNote('');
        } else {
          setPinNote(t(lang, 'onlyKlSelangorHint'));
        }
      },
      () => undefined,
      { timeout: 10000, maximumAge: 60000 },
    );
  }

  async function runAutoDiscover() {
    setDiscovering(true);
    setDiscoverError(null);
    try {
      const res = await fetch(
        `/api/markets/discover?lat=${encodeURIComponent(pin.lat)}&lng=${encodeURIComponent(pin.lng)}&radius=6000`,
      );
      if (!res.ok) throw new Error('discover failed');
      const body = (await res.json()) as { markets?: DiscoveredMarket[] };
      setDiscovered(body.markets ?? []);
    } catch {
      setDiscoverError(t(lang, 'autoDiscoverError'));
    } finally {
      setDiscovering(false);
    }
  }

  async function importDiscoveredMarket(m: DiscoveredMarket): Promise<boolean> {
    if (importedIds[m.osm_id]) return true;
    setImportingId(m.osm_id);
    try {
      const res = await fetch('/api/markets', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify({
          name: m.name,
          market_type: m.market_type,
          market_subtype: m.market_subtype,
          district: m.district,
          address: m.address,
          lat: m.lat,
          lng: m.lng,
          hours_json: m.hours_json,
          client_hash: clientHash(),
        }),
      });
      if (res.ok || res.status === 409) {
        const body = (await res.json().catch(() => ({}))) as { market?: { id: string; name: string } };
        setImportedIds((prev) => ({ ...prev, [m.osm_id]: true }));
        if (res.ok) {
          recordContribution({
            kind: 'market',
            marketId: body.market?.id,
            marketName: body.market?.name ?? m.name,
            status: 'pending',
          });
        }
        return true;
      }
      return false;
    } catch {
      return false;
    } finally {
      setImportingId(null);
    }
  }

  async function importAllDiscovered() {
    if (!discovered) return;
    const pending = discovered.filter((m) => !importedIds[m.osm_id]);
    if (pending.length === 0) return;
    setImportingAll(true);
    try {
      for (const m of pending) {
        await importDiscoveredMarket(m);
      }
    } finally {
      setImportingAll(false);
    }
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

    try {
      const res = await fetch('/api/markets', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify({
          name,
          market_type: marketType,
          market_subtype: marketType === 'mart' && subtype ? subtype : null,
          district,
          address,
          lat: pin.lat,
          lng: pin.lng,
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

  const martSubtypes = [
    { value: '', label: t(lang, 'filterMart') },
    { value: 'supermarket', label: 'Supermarket' },
    { value: 'hypermarket', label: t(lang, 'filterHypermarket') },
    { value: 'mini_mart', label: 'Mini Mart' },
  ];

  const remainingDiscoverCount = (discovered ?? []).filter((m) => !importedIds[m.osm_id]).length;

  return (
    <AppShell title={t(lang, 'addMarket')}>
      {/* Free OpenStreetMap Overpass auto-discovery: bulk-add real markets without typing one by one */}
      <section className="flex flex-col gap-3 rounded-card border border-emerald/25 bg-card p-4 shadow-sm sm:p-5">
        <div className="flex items-start gap-2.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-savings text-emerald">
            <Radar size={20} aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-extrabold text-ink">{t(lang, 'autoDiscoverTitle')}</h2>
            <p className="mt-0.5 text-xs font-medium text-muted">{t(lang, 'autoDiscoverDesc')}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void runAutoDiscover()}
          disabled={discovering}
          className="flex min-h-[48px] items-center justify-center gap-2 rounded-control bg-emerald px-4 text-sm font-bold text-white transition hover:bg-emerald-hover active:scale-[0.98] disabled:opacity-60"
        >
          {discovering ? <Spinner size={18} /> : <Radar size={18} aria-hidden="true" />}
          <span>{discovering ? t(lang, 'autoDiscoverSearching') : t(lang, 'autoDiscoverBtn')}</span>
        </button>

        {discoverError && (
          <p role="alert" className="text-xs font-bold text-spike">
            {discoverError}
          </p>
        )}

        {discovered && discovered.length === 0 && (
          <p role="status" className="rounded-control bg-paper px-3 py-2.5 text-xs font-semibold text-muted">
            {t(lang, 'autoDiscoverEmpty')}
          </p>
        )}

        {discovered && discovered.length > 0 && (
          <div className="flex flex-col gap-2">
            {remainingDiscoverCount > 1 && (
              <button
                type="button"
                onClick={() => void importAllDiscovered()}
                disabled={importingAll}
                className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-control border border-emerald/40 bg-savings px-3 text-xs font-extrabold text-emerald hover:bg-emerald hover:text-white disabled:opacity-50"
              >
                <Download size={14} aria-hidden="true" />
                {tf(lang, 'autoDiscoverImportAll', { n: remainingDiscoverCount })}
              </button>
            )}
            <ul className="flex max-h-72 flex-col gap-2 overflow-y-auto pr-0.5">
              {discovered.map((m) => {
                const done = Boolean(importedIds[m.osm_id]);
                const busy = importingId === m.osm_id;
                return (
                  <li
                    key={m.osm_id}
                    className="flex items-center justify-between gap-2 rounded-control border border-line bg-paper/70 px-3 py-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-ink">{m.name}</p>
                      <p className="truncate text-xs font-medium text-muted">
                        {t(lang, m.market_type === 'mart' ? 'typeMartLabel' : 'typeWetLabel')} ·{' '}
                        <span className="rm-nums">{m.distance_km.toFixed(1)} km</span>
                        {m.address ? ` · ${m.address}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={done || busy || importingAll}
                      onClick={() => void importDiscoveredMarket(m)}
                      className={`inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-control px-3 text-xs font-bold transition ${
                        done
                          ? 'bg-savings text-emerald'
                          : 'bg-emerald text-white hover:bg-emerald-hover disabled:opacity-50'
                      }`}
                    >
                      {done ? <Check size={14} aria-hidden="true" /> : <Download size={14} aria-hidden="true" />}
                      {done ? t(lang, 'autoDiscoverImported') : t(lang, 'autoDiscoverImport')}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </section>

      <section className="flex flex-col gap-4 rounded-card border border-line bg-card p-4 shadow-sm sm:p-5">
        <h2 className="text-base font-extrabold text-ink">{t(lang, 'autoDiscoverManualTitle')}</h2>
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
            placeholder={lang === 'ms' ? 'Contoh: Pasar Pagi Seksyen 17' : 'E.g. Seksyen 17 Wet Market'}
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

        {marketType === 'mart' && (
          <fieldset className="flex flex-col gap-1.5">
            <legend className="text-[14px] font-bold text-muted">{t(lang, 'marketSubtypeLabel')}</legend>
            <div className="flex flex-wrap gap-2">
              {martSubtypes.map((opt) => (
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
          className="min-h-[48px] rounded-control bg-terracotta text-[16px] font-bold text-white transition hover:opacity-95 disabled:bg-line disabled:text-muted disabled:opacity-100"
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
