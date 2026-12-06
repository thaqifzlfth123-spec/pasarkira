export type LocationSetting =
  | { mode: 'auto' }
  | { mode: 'manual'; label: string; lat: number; lng: number };

const KEY = 'pasarkira.location';
const LOCATION_EVENT = 'pasarkira:location';

export function loadLocation(): LocationSetting {
  if (typeof window === 'undefined') return { mode: 'auto' };
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return { mode: 'auto' };
    const p = JSON.parse(raw) as Record<string, unknown>;
    if (
      p.mode === 'manual' &&
      typeof p.label === 'string' &&
      typeof p.lat === 'number' &&
      typeof p.lng === 'number'
    ) {
      return { mode: 'manual', label: p.label, lat: p.lat, lng: p.lng };
    }
    return { mode: 'auto' };
  } catch {
    return { mode: 'auto' };
  }
}

export function saveLocation(setting: LocationSetting): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(KEY, JSON.stringify(setting));
  window.dispatchEvent(new CustomEvent<LocationSetting>(LOCATION_EVENT, { detail: setting }));
}

export function subscribeLocation(callback: (setting: LocationSetting) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onCustom = (e: Event) => callback((e as CustomEvent<LocationSetting>).detail);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) callback(loadLocation());
  };
  window.addEventListener(LOCATION_EVENT, onCustom);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(LOCATION_EVENT, onCustom);
    window.removeEventListener('storage', onStorage);
  };
}