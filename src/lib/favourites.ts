const FAV_KEY = 'pasarkira_favourites_v1';
const FAV_EVENT = 'pasarkira:favourites';

/** Favourite market ids, saved on this phone only (no login). */
export function loadFavourites(): string[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(FAV_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string' && v !== '') : [];
  } catch {
    return [];
  }
}

export function isFavourite(id: string): boolean {
  return loadFavourites().includes(id);
}

export function toggleFavourite(id: string): string[] {
  const current = loadFavourites();
  const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
  localStorage.setItem(FAV_KEY, JSON.stringify(next));
  window.dispatchEvent(new CustomEvent<string[]>(FAV_EVENT, { detail: next }));
  return next;
}

export function subscribeFavourites(callback: (ids: string[]) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onCustom = (e: Event) => callback((e as CustomEvent<string[]>).detail);
  const onStorage = (e: StorageEvent) => {
    if (e.key === FAV_KEY) callback(loadFavourites());
  };
  window.addEventListener(FAV_EVENT, onCustom);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(FAV_EVENT, onCustom);
    window.removeEventListener('storage', onStorage);
  };
}
