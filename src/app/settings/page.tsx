'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronDown, ChevronRight, LogOut, UserRound } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { t } from '@/lib/i18n';
import {
  applyTextScale,
  loadLang,
  loadTextScale,
  saveLang,
  saveTextScale,
  subscribeLang,
  subscribeTextScale,
  type TextScale,
} from '@/lib/basket-store';
import { AREAS, findArea } from '@/lib/areas';
import { loadLocation, saveLocation, type LocationSetting } from '@/lib/location-store';
import { useUserPosition } from '@/lib/use-user-position';
import type { Lang } from '@/lib/types';

type Perm = 'granted' | 'denied' | 'prompt' | 'unknown';

const STRINGS = {
  ms: {
    title: 'Tetapan',
    language: 'Bahasa',
    malay: 'Bahasa Melayu',
    english: 'English',
    textSize: 'Saiz teks',
    textNormal: 'Normal (A)',
    textLarge: 'Besar (A+)',
    textHint: 'Saiz besar memudahkan bacaan di pasar pagi.',
    location: 'Lokasi (KL & Selangor)',
    locAuto: 'Kesan lokasi',
    locManual: 'Pilih kawasan',
    locArea: 'Kawasan',
    locAutoNote: 'Liputan semasa adalah Kuala Lumpur & Selangor sahaja. Jika anda di luar kawasan ini, pusat KL digunakan.',
    locManualNote: 'Jarak pasar dan peta akan berpusat di kawasan pilihan anda.',
    locGranted: 'Dibenarkan',
    locDenied: 'Ditolak. Benarkan dalam tetapan pelayar anda.',
    locPrompt: 'Belum ditetapkan',
    locUnknown: 'Tidak diketahui',
    allowLocation: 'Benarkan lokasi',
    about: 'Tentang',
    app: 'PasarKira (Kuala Lumpur & Selangor)',
    dataSource: 'Sumber data: OpenDOSM & komuniti pasar',
  },
  en: {
    title: 'Settings',
    language: 'Language',
    malay: 'Bahasa Melayu',
    english: 'English',
    textSize: 'Text size',
    textNormal: 'Normal (A)',
    textLarge: 'Large (A+)',
    textHint: 'Larger text makes prices easier to read outdoors.',
    location: 'Location (KL & Selangor)',
    locAuto: 'Auto-detect',
    locManual: 'Pick an area',
    locArea: 'Area',
    locAutoNote: 'Current coverage is Kuala Lumpur & Selangor only. If you are outside this area, KL centre is used.',
    locManualNote: 'Market distances and the map will centre around your chosen area.',
    locGranted: 'Allowed',
    locDenied: 'Blocked. Allow it in your browser settings.',
    locPrompt: 'Not set yet',
    locUnknown: 'Unknown',
    allowLocation: 'Allow location',
    about: 'About',
    app: 'PasarKira (Kuala Lumpur & Selangor)',
    dataSource: 'Data source: OpenDOSM & market community',
  },
} as const;

export default function SettingsPage() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const [lang, setLang] = useState<Lang>('ms');
  const [textScale, setTextScale] = useState<TextScale>('normal');
  const [perm, setPerm] = useState<Perm>('unknown');
  const [location, setLocation] = useState<LocationSetting>({ mode: 'auto' });
  const [signingOut, setSigningOut] = useState(false);
  const { label: detectedLabel, source: posSource, outOfArea, ready: posReady } = useUserPosition();

  useEffect(() => {
    setLang(loadLang());
    const initialScale = loadTextScale();
    setTextScale(initialScale);
    applyTextScale(initialScale);
    setLocation(loadLocation());
    const unsubLang = subscribeLang(setLang);
    const unsubScale = subscribeTextScale(setTextScale);
    return () => {
      unsubLang();
      unsubScale();
    };
  }, []);

  useEffect(() => {
    if (!navigator.permissions) return;
    navigator.permissions
      .query({ name: 'geolocation' as PermissionName })
      .then((status) => {
        setPerm(status.state as Perm);
        status.onchange = () => setPerm(status.state as Perm);
      })
      .catch(() => setPerm('unknown'));
  }, []);

  const s = STRINGS[lang === 'en' ? 'en' : 'ms'];
  const matchedArea =
    location.mode === 'manual'
      ? AREAS.find(
          (a) =>
            a.name === location.label ||
            (Math.abs(a.lat - location.lat) < 0.001 && Math.abs(a.lng - location.lng) < 0.001),
        )
      : undefined;
  const currentAreaId = matchedArea?.id ?? AREAS[0].id;
  const klAreas = AREAS.filter((a) => a.state === 'KL');
  const selangorAreas = AREAS.filter((a) => a.state === 'Selangor');

  const changeLang = (next: Lang) => {
    setLang(next);
    saveLang(next);
    document.documentElement.lang = next;
  };

  const chooseAuto = () => {
    const next: LocationSetting = { mode: 'auto' };
    setLocation(next);
    saveLocation(next);
  };

  const chooseArea = (areaId: string) => {
    const area = findArea(areaId);
    if (!area) return;
    const next: LocationSetting = {
      mode: 'manual',
      label: area.name,
      lat: area.lat,
      lng: area.lng,
    };
    setLocation(next);
    saveLocation(next);
  };

  const askLocation = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      () => setPerm('granted'),
      () => setPerm('denied'),
    );
  };

  const permLabel: Record<Perm, string> = {
    granted: s.locGranted,
    denied: s.locDenied,
    prompt: s.locPrompt,
    unknown: s.locUnknown,
  };

  return (
    <AppShell title={s.title}>
      <section className="flex flex-col gap-3 rounded-card border border-line bg-card p-4">
        <h2 className="text-[19px] font-bold">{s.language}</h2>
        <div className="grid grid-cols-2 gap-2">
          {(['ms', 'en'] as const).map((code) => {
            const active = lang === code;
            return (
              <button
                key={code}
                type="button"
                onClick={() => changeLang(code)}
                aria-pressed={active}
                className={`min-h-[48px] rounded-control border px-3 py-2 text-sm font-bold leading-snug sm:text-base ${
                  active
                    ? 'border-emerald bg-emerald text-white'
                    : 'border-line bg-card text-ink'
                }`}
              >
                {code === 'ms' ? s.malay : s.english}
              </button>
            );
          })}
        </div>
      </section>

      <section className="flex flex-col gap-3 rounded-card border border-line bg-card p-4">
        <h2 className="text-[19px] font-bold">{s.textSize}</h2>
        <div className="grid grid-cols-2 gap-2">
          {(['normal', 'large'] as const).map((code) => {
            const active = textScale === code;
            return (
              <button
                key={code}
                type="button"
                onClick={() => {
                  setTextScale(code);
                  saveTextScale(code);
                }}
                aria-pressed={active}
                className={`min-h-[48px] rounded-control border px-3 py-2 text-sm font-bold leading-snug transition active:scale-[0.98] sm:text-base ${
                  active
                    ? 'border-emerald bg-emerald text-white'
                    : 'border-line bg-card text-ink'
                }`}
              >
                {code === 'normal' ? s.textNormal : s.textLarge}
              </button>
            );
          })}
        </div>
        <p className="text-[14px] font-medium text-muted">{s.textHint}</p>
      </section>

      <section className="flex flex-col gap-3 rounded-card border border-line bg-card p-4">
        <h2 className="text-[19px] font-bold">{s.location}</h2>

        <div className="grid grid-cols-2 gap-2">
          {(['auto', 'manual'] as const).map((mode) => {
            const active = location.mode === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => (mode === 'auto' ? chooseAuto() : chooseArea(currentAreaId))}
                aria-pressed={active}
                className={`min-h-[48px] rounded-control border px-3 py-2 text-sm font-bold leading-snug sm:text-base ${
                  active ? 'border-emerald bg-emerald text-white' : 'border-line bg-card text-ink'
                }`}
              >
                {mode === 'auto' ? s.locAuto : s.locManual}
              </button>
            );
          })}
        </div>

        {location.mode === 'auto' ? (
          <>
            <p className="text-[15px] font-medium">{permLabel[perm]}</p>
            <div className="rounded-control border border-line bg-paper px-3 py-2.5 text-sm">
              <span className="font-semibold text-muted">{t(lang, 'settingsDetectedArea')}: </span>
              <span className="font-bold text-ink">
                {!posReady
                  ? t(lang, 'settingsDetecting')
                  : outOfArea
                    ? t(lang, 'mapAreaFallback')
                    : detectedLabel ?? (posSource === 'gps' ? t(lang, 'settingsDetecting') : t(lang, 'mapAreaFallback'))}
              </span>
              {outOfArea && (
                <p className="mt-1 text-xs font-semibold text-high">
                  {t(lang, 'outOfAreaNotice')}
                </p>
              )}
            </div>
            <p className="text-[14px] font-medium text-muted">{s.locAutoNote}</p>
            {perm !== 'granted' && perm !== 'denied' && (
              <button
                type="button"
                onClick={askLocation}
                className="min-h-[48px] rounded-control bg-emerald px-4 text-[16px] font-bold text-white"
              >
                {s.allowLocation}
              </button>
            )}
          </>
        ) : (
          <>
            <div className="flex flex-col gap-1">
              <label htmlFor="settings-area" className="text-[14px] font-bold text-muted">
                {s.locArea}
              </label>
              <div className="relative">
                <select
                  id="settings-area"
                  value={matchedArea ? matchedArea.id : '__custom__'}
                  onChange={(e) => chooseArea(e.target.value)}
                  className="min-h-[48px] w-full appearance-none rounded-control border border-line bg-card py-2.5 pl-3 pr-10 text-[16px] font-medium leading-normal text-ink"
                  style={{ WebkitAppearance: 'none', MozAppearance: 'none', appearance: 'none' }}
                >
                  {!matchedArea && (
                    <option value="__custom__">{location.label}</option>
                  )}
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
            <p className="text-[14px] font-medium text-muted">{s.locManualNote}</p>
          </>
        )}
      </section>

      <section className="flex flex-col gap-3 rounded-card border border-line bg-card p-4">
        <h2 className="text-[19px] font-bold">{t(lang, 'accountTitle')}</h2>
        {user ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-[15px] font-bold text-ink">{user.name}</p>
              {user.email && <p className="truncate text-xs font-medium text-muted">{user.email}</p>}
            </div>
            <button
              type="button"
              disabled={signingOut}
              onClick={async () => {
                setSigningOut(true);
                try {
                  await signOut();
                  router.replace('/welcome');
                } finally {
                  setSigningOut(false);
                }
              }}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-control border border-line bg-paper px-3.5 text-sm font-bold text-muted hover:border-spike/40 hover:text-spike disabled:opacity-50"
            >
              <LogOut size={15} aria-hidden="true" />
              {signingOut ? t(lang, 'signingOut') : t(lang, 'signOut')}
            </button>
          </div>
        ) : (
          <Link
            href="/welcome?next=/settings"
            className="flex min-h-[48px] items-center justify-between gap-2 rounded-control border border-line bg-paper px-3.5 text-sm font-bold text-ink hover:border-emerald/40"
          >
            <span className="inline-flex items-center gap-2">
              <UserRound size={17} className="text-emerald" aria-hidden="true" />
              {t(lang, 'guestModeLabel')}
            </span>
            <span className="inline-flex items-center gap-1 text-emerald">
              {t(lang, 'switchToGoogle')}
              <ChevronRight size={15} aria-hidden="true" />
            </span>
          </Link>
        )}
      </section>

      <section className="flex flex-col gap-2 rounded-card border border-line bg-card p-4">
        <h2 className="text-[19px] font-bold">{s.about}</h2>
        <p className="text-[16px] font-semibold">{s.app}</p>
        <p className="text-[14px] font-medium text-muted">{s.dataSource}</p>
      </section>
    </AppShell>
  );
}
