const HASH_KEY = 'pasarkira_client_hash';

/**
 * Stable per-browser id used to dedupe crowd flags
 * (UNIQUE(report_id, client_hash) in the schema).
 */
export function clientHash(): string {
  let existing = localStorage.getItem(HASH_KEY);
  if (!existing) {
    existing =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `c-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    localStorage.setItem(HASH_KEY, existing);
  }
  return existing;
}
