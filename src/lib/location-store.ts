export type LocationSetting =
  | { mode: 'auto' }
  | { mode: 'manual'; label: string; lat: number; lng: number };

const KEY = 'pasarkira.location';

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
  window.localStorage.setItem(KEY, JSON.stringify(setting));
}