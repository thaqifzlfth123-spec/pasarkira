const CONTRIB_KEY = 'pasarkira_contributions_v1';
const CONTRIB_EVENT = 'pasarkira:contributions';
const MAX_ENTRIES = 50;

export interface LocalContribution {
  id: string;
  kind: 'price' | 'market';
  marketId?: string;
  marketName: string;
  itemId?: string;
  itemName?: string;
  unit?: string;
  priceRm?: number;
  status: string;
  createdAt: string;
}

export function loadContributions(): LocalContribution[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(CONTRIB_KEY) ?? '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (x): x is LocalContribution =>
        typeof x === 'object' &&
        x !== null &&
        typeof (x as LocalContribution).id === 'string' &&
        typeof (x as LocalContribution).marketName === 'string' &&
        typeof (x as LocalContribution).createdAt === 'string',
    );
  } catch {
    return [];
  }
}

export function recordContribution(entry: Omit<LocalContribution, 'id' | 'createdAt'> & { id?: string; createdAt?: string }): LocalContribution[] {
  const nextItem: LocalContribution = {
    ...entry,
    id: entry.id ?? `c-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: entry.createdAt ?? new Date().toISOString(),
  };
  const next = [nextItem, ...loadContributions()].slice(0, MAX_ENTRIES);
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(CONTRIB_KEY, JSON.stringify(next));
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<LocalContribution[]>(CONTRIB_EVENT, { detail: next }));
  }
  return next;
}

export function subscribeContributions(callback: (entries: LocalContribution[]) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onCustom = (e: Event) => callback((e as CustomEvent<LocalContribution[]>).detail);
  const onStorage = (e: StorageEvent) => {
    if (e.key === CONTRIB_KEY) callback(loadContributions());
  };
  window.addEventListener(CONTRIB_EVENT, onCustom);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(CONTRIB_EVENT, onCustom);
    window.removeEventListener('storage', onStorage);
  };
}
