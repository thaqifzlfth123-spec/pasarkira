'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { t } from '@/lib/i18n';
import { loadBasket, saveBasket, loadLang, saveLang, type BasketEntry } from '@/lib/basket-store';
import { useMeta } from '@/lib/use-meta';
import type { Lang } from '@/lib/types';
import type { CompareResponse } from '../api/compare/route';
import { BasketPicker } from '@/components/BasketPicker';
import { MarketCompare } from '@/components/MarketCompare';
import { LanguageToggle } from '@/components/LanguageToggle';

const DEFAULT_CODES = [
  'od-ikankembung', 'od-ayamstandard', 'od-telurgredb', 'od-kangkung', 'od-sawi', 'od-beras',
];

type FetchState =
  | { kind: 'empty' }
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'ok'; data: CompareResponse };

export default function Home() {
  const [lang, setLang] = useState<Lang>('ms');
  const [basket, setBasket] = useState<BasketEntry[]>([]);
  const [state, setState] = useState<FetchState>({ kind: 'empty' });
  const { meta, idByCode, items, error: metaError } = useMeta();

  useEffect(() => {
    setLang(loadLang());
  }, []);

  // Basket persists DB item ids. Storage holds DB uuids after the first
  // visit; codes only bootstrap the very first visit, after meta resolves
  // them to ids.
  const [basketLoaded, setBasketLoaded] = useState(false);
  useEffect(() => {
    if (!meta || basketLoaded) return;
    setBasketLoaded(true);
    const stored = loadBasket().filter((b) => items.some((i) => i.id === b.item_id));
    if (stored.length > 0) {
      setBasket(stored);
    } else {
      const defaults = DEFAULT_CODES.map((c) => idByCode[c])
        .filter(Boolean)
        .map((id) => ({ item_id: id as string, qty: 1 }));
      if (defaults.length > 0) setBasket(defaults);
    }
  }, [meta, idByCode, items, basketLoaded]);

  useEffect(() => {
    if (!meta || basket.length === 0) {
      setState({ kind: 'empty' });
      return;
    }
    const controller = new AbortController();
    const itemsQ = basket.map((b) => `${b.item_id}:${b.qty}`).join(',');
    setState({ kind: 'loading' });
    fetch(`/api/compare?items=${encodeURIComponent(itemsQ)}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error('compare failed');
        return res.json() as Promise<CompareResponse>;
      })
      .then((data) => setState({ kind: 'ok', data }))
      .catch((e) => {
        if (e.name !== 'AbortError') setState({ kind: 'error' });
      });
    return () => controller.abort();
  }, [basket, meta]);

  const onBasketChange = useCallback((next: BasketEntry[]) => {
    setBasket(next);
    saveBasket(next);
  }, []);

  const onLangToggle = useCallback((next: Lang) => {
    setLang(next);
    saveLang(next);
    document.documentElement.lang = next;
  }, []);

  const shareText = useMemo(() => {
    if (state.kind !== 'ok') return '';
    const winner = state.data.markets[0];
    if (!winner) return '';
    const lines = state.data.items_meta.map((i) => {
      const row = winner.items.find((x) => x.item_id === i.id);
      const price = row?.price_rm != null ? `RM ${(row.price_rm * row.qty).toFixed(2)}` : '-';
      return `- ${lang === 'ms' ? i.name_bm : i.name_en} (${i.unit}) ${price}`;
    });
    return `PasarKira: ${winner.name} RM ${winner.basket_total_rm.toFixed(2)}\n${lines.join('\n')}`;
  }, [state, lang]);

  const metaPending = !meta && !metaError;

  return (
    <div className="mx-auto max-w-md px-4 py-4 flex flex-col gap-4">
      <header className="flex items-center justify-between gap-2">
        <h1 className="text-[28px] font-bold text-emerald">{t(lang, 'appTitle')}</h1>
        <LanguageToggle lang={lang} onToggle={onLangToggle} />
      </header>

      <main className="flex flex-col gap-4">
        <div aria-live="polite">
          {(metaPending || state.kind === 'loading') && (
            <p className="text-[16px] font-medium text-muted py-2" role="status">
              {t(lang, 'loadingPrices')}
            </p>
          )}
          {(metaError || state.kind === 'error') && (
            <div className="bg-card border border-line rounded-card p-4" role="alert">
              <p className="text-[16px] font-bold">{t(lang, 'errorTitle')}</p>
              <button
                type="button"
                onClick={() => location.reload()}
                className="mt-2 h-12 px-4 rounded-control bg-emerald text-white text-[16px] font-bold"
              >
                {t(lang, 'errorRetry')}
              </button>
            </div>
          )}
          {meta && state.kind === 'empty' && !metaPending && basket.length === 0 && (
            <p className="text-[16px] font-medium text-muted py-2">{t(lang, 'emptyBasket')}</p>
          )}
        </div>

        {meta && basket.length > 0 && (
          <BasketPicker lang={lang} basket={basket} allItems={items} onChange={onBasketChange} />
        )}

        {state.kind === 'ok' && (
          <MarketCompare lang={lang} data={state.data} itemsMeta={state.data.items_meta as never} />
        )}

        {state.kind === 'ok' && (
          <div className="flex gap-2">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 min-h-[48px] flex items-center justify-center rounded-control bg-emerald text-white text-[16px] font-bold"
            >
              {t(lang, 'shareWhatsapp')}
            </a>
            <a
              href="/update"
              className="flex-1 min-h-[48px] flex items-center justify-center rounded-control bg-terracotta text-white text-[16px] font-bold"
            >
              {t(lang, 'updatePrice')}
            </a>
          </div>
        )}
      </main>

      <footer className="text-[14px] font-medium text-muted">PasarKira · OpenDOSM</footer>
    </div>
  );
}
