'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { MapPin, Navigation, Search } from 'lucide-react';
import { loadLang, subscribeLang } from '@/lib/basket-store';
import { AREAS } from '@/lib/areas';
import { loadLocation, saveLocation, type LocationSetting } from '@/lib/location-store';
import { searchPlace, type PlaceResult } from '@/lib/geocode';
import type { Lang } from '@/lib/types';

const KL_CENTRE = { lat: 3.139, lng: 101.6869 };

const STRINGS = {
  ms: {
    showing: 'Papar pasar dekat',
    change: 'Tukar',
    close: 'Tutup',
    detect: 'Kesan lokasi saya',
    placeholder: 'Taip kawasan, cth. Shah Alam',
    search: 'Cari',
    searchFail: 'Carian gagal. Cuba lagi.',
    noResults: 'Tiada kawasan dijumpai.',
    quick: 'Pilihan pantas',
    auto: 'Lokasi semasa',
    credit: 'Sumber peta: OpenStreetMap contributors',
  },
  en: {
    showing: 'Showing markets near',
    change: 'Change',
    close: 'Close',
    detect: 'Detect my location',
    placeholder: 'Type an area, e.g. Shah Alam',
    search: 'Search',
    searchFail: 'Search failed. Try again.',
    noResults: 'No areas found.',
    quick: 'Quick picks',
    auto: 'Your location',
    credit: 'Map data: OpenStreetMap contributors',
  },
} as const;

interface LocationPickerProps {
  onChange: (pos: { lat: number; lng: number }) => void;
}

export function LocationPicker({ onChange }: LocationPickerProps) {
  const [lang, setLang] = useState<Lang>('ms');
  const [setting, setSetting] = useState<LocationSetting>({ mode: 'auto' });
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PlaceResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Keep the latest onChange without re-running the mount effect.
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const s = STRINGS[lang === 'en' ? 'en' : 'ms'];

  const detectMyLocation = () => {
    if (!navigator.geolocation) {
      onChangeRef.current(KL_CENTRE);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) => onChangeRef.current({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => onChangeRef.current(KL_CENTRE),
    );
  };

  useEffect(() => {
    setLang(loadLang());
    const unsub = subscribeLang(setLang);
    const saved = loadLocation();
    setSetting(saved);
    if (saved.mode === 'manual') {
      onChangeRef.current({ lat: saved.lat, lng: saved.lng });
    } else {
      detectMyLocation();
    }
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const chooseAuto = () => {
    const next: LocationSetting = { mode: 'auto' };
    saveLocation(next);
    setSetting(next);
    detectMyLocation();
  };

  const pickPlace = (place: { label: string; lat: number; lng: number }) => {
    const next: LocationSetting = { mode: 'manual', ...place };
    saveLocation(next);
    setSetting(next);
    onChangeRef.current({ lat: place.lat, lng: place.lng });
    setOpen(false);
    setQuery('');
    setResults([]);
    setError(null);
  };

  const runSearch = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const q = query.trim();
    if (q.length < 2) return;
    setSearching(true);
    setError(null);
    try {
      const found = await searchPlace(q);
      setResults(found);
      if (found.length === 0) setError(s.noResults);
    } catch {
      setError(s.searchFail);
    } finally {
      setSearching(false);
    }
  };

  const currentLabel = setting.mode === 'manual' ? setting.label : s.auto;

  return (
    <section className="rounded-card border border-line bg-card p-4 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <MapPin size={18} aria-hidden="true" className="shrink-0 text-emerald" />
          <p className="text-[14px] font-medium text-muted">{s.showing}</p>
          <p className="truncate text-[16px] font-bold">{currentLabel}</p>
        </div>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="min-h-[44px] shrink-0 rounded-control px-3 text-[16px] font-bold text-emerald hover:underline"
        >
          {open ? s.close : s.change}
        </button>
      </div>

      {open && (
        <div className="mt-4 flex flex-col gap-3">
          <button
            type="button"
            onClick={chooseAuto}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-control border border-line bg-card text-[16px] font-bold text-ink hover:border-emerald/40"
          >
            <Navigation size={18} aria-hidden="true" />
            {s.detect}
          </button>

          <form onSubmit={runSearch} className="flex gap-2">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={s.placeholder}
              aria-label={s.placeholder}
              className="min-h-[48px] min-w-0 flex-1 rounded-control border border-line bg-card px-3 text-[16px] text-ink"
            />
            <button
              type="submit"
              disabled={searching}
              className="flex min-h-[48px] items-center gap-2 rounded-control bg-emerald px-4 text-[16px] font-bold text-white disabled:opacity-60"
            >
              <Search size={18} aria-hidden="true" />
              {s.search}
            </button>
          </form>

          {error && (
            <p role="alert" className="text-[14px] font-medium text-muted">
              {error}
            </p>
          )}

          {results.length > 0 && (
            <ul className="flex flex-col gap-2">
              {results.map((r) => (
                <li key={`${r.lat},${r.lng}`}>
                  <button
                    type="button"
                    onClick={() => pickPlace(r)}
                    className="min-h-[48px] w-full rounded-control border border-line bg-card px-3 text-left text-[16px] font-medium text-ink hover:border-emerald/40"
                  >
                    {r.label}
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="flex flex-col gap-2">
            <p className="text-[14px] font-bold text-muted">{s.quick}</p>
            <div className="flex flex-wrap gap-2">
              {AREAS.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => pickPlace({ label: a.name, lat: a.lat, lng: a.lng })}
                  className="min-h-[40px] rounded-full border border-line bg-card px-3 text-[14px] font-semibold text-ink hover:border-emerald/40"
                >
                  {a.name}
                </button>
              ))}
            </div>
          </div>

          <p className="text-[12px] font-medium text-muted">{s.credit}</p>
        </div>
      )}
    </section>
  );
}