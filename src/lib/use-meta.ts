'use client';

import { useEffect, useState } from 'react';
import { CATALOG_BY_CODE } from '@/lib/catalog';
import type { Item, Lang, Market } from '@/lib/types';

export interface MetaState {
  markets: Array<{ id: string; name: string; market_type: string }>;
  items: Item[];
}

/**
 * DB bootstrap: maps the catalog's stable item_codes to the DB's uuid ids
 * and returns the real market list. Until meta loads, idByCode is empty and
 * consumers show a loading state (never fabricated ids).
 */
export function useMeta() {
  const [meta, setMeta] = useState<MetaState | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    fetch('/api/meta')
      .then((res) => {
        if (!res.ok) throw new Error('meta failed');
        return res.json() as Promise<MetaState>;
      })
      .then(setMeta)
      .catch(() => setError(true));
  }, []);

  const idByCode: Record<string, string> = Object.fromEntries(
    (meta?.items ?? []).map((i) => [i.item_code, i.id]),
  );
  // Catalog metadata (bilingual names, units) enriches DB rows by code.
  const dbItemsWithCatalog: Item[] = (meta?.items ?? []).map((i) => {
    const local = CATALOG_BY_CODE[i.item_code];
    return local ? { ...i, name_bm: local.name_bm, name_en: local.name_en } : i;
  });

  return { meta, idByCode, items: dbItemsWithCatalog, error };
}

export type { Market, Lang };
