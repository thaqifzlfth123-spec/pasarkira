'use client';

import { useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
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
    location: 'Lokasi',
    locGranted: 'Dibenarkan',
    locDenied: 'Ditolak. Benarkan dalam tetapan pelayar anda.',
    locPrompt: 'Belum ditetapkan',
    locUnknown: 'Tidak diketahui',
    allowLocation: 'Benarkan lokasi',
    locNote: 'Pasar dalam radius 30 km dari anda akan dipaparkan.',
    about: 'Tentang',
    app: 'PasarKira',
    dataSource: 'Sumber data: OpenDOSM',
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
    location: 'Location',
    locGranted: 'Allowed',
    locDenied: 'Blocked. Allow it in your browser settings.',
    locPrompt: 'Not set yet',
    locUnknown: 'Unknown',
    allowLocation: 'Allow location',
    locNote: 'Markets within 30 km of you are shown.',
    about: 'About',
    app: 'PasarKira',
    dataSource: 'Data source: OpenDOSM',
  },
} as const;

export default function SettingsPage() {
  const [lang, setLang] = useState<Lang>('ms');
  const [textScale, setTextScale] = useState<TextScale>('normal');
  const [perm, setPerm] = useState<Perm>('unknown');

  useEffect(() => {
    setLang(loadLang());
    const initialScale = loadTextScale();
    setTextScale(initialScale);
    applyTextScale(initialScale);
    const unsubLang = subscribeLang(setLang);
    const unsubScale = subscribeTextScale(setTextScale);
    return () => {
      unsubLang();
      unsubScale();
    };
  }, []);

  // Read the current location permission, if the browser reports it.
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

  const changeLang = (next: Lang) => {
    setLang(next);
    saveLang(next);
    document.documentElement.lang = next;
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
      <section className="bg-card border border-line rounded-card p-4 flex flex-col gap-3">
        <h2 className="text-[19px] font-bold">{s.language}</h2>
        <div className="flex gap-2">
          {(['ms', 'en'] as const).map((code) => {
            const active = lang === code;
            return (
              <button
                key={code}
                type="button"
                onClick={() => changeLang(code)}
                aria-pressed={active}
                className={`flex-1 min-h-[48px] rounded-control border text-[16px] font-bold ${
                  active
                    ? 'bg-emerald text-white border-emerald'
                    : 'bg-card text-ink border-line'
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
        <div className="flex gap-2">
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
                className={`flex-1 min-h-[48px] rounded-control border text-[16px] font-bold transition active:scale-[0.98] ${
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

      <section className="bg-card border border-line rounded-card p-4 flex flex-col gap-3">
        <h2 className="text-[19px] font-bold">{s.location}</h2>
        <p className="text-[16px]">{permLabel[perm]}</p>
        <p className="text-[14px] font-medium text-muted">{s.locNote}</p>
        {perm !== 'granted' && perm !== 'denied' && (
          <button
            type="button"
            onClick={askLocation}
            className="min-h-[48px] rounded-control bg-emerald text-white text-[16px] font-bold"
          >
            {s.allowLocation}
          </button>
        )}
      </section>

      <section className="bg-card border border-line rounded-card p-4 flex flex-col gap-2">
        <h2 className="text-[19px] font-bold">{s.about}</h2>
        <p className="text-[16px]">{s.app}</p>
        <p className="text-[14px] font-medium text-muted">{s.dataSource}</p>
      </section>
    </AppShell>
  );
}