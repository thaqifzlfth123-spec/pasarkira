'use client';

import { useCallback, useEffect, useState } from 'react';
import { t } from '@/lib/i18n';
import { loadBasket, saveBasket, loadLang, saveLang, type BasketEntry } from '@/lib/basket-store';
import { useMeta } from '@/lib/use-meta';
import type { Lang } from '@/lib/types';
import type { CompareResponse } from '../api/compare/route';
import { BasketPicker } from '@/components/BasketPicker';
import { MarketCompare } from '@/components/MarketCompare';
import { LanguageToggle } from '@/components/LanguageToggle';
import { BottomNav } from '@/components/BottomNav';

const DEFAULT_CODES = [
  'od-ikankembung', 'od-ayamstandard', 'od-telurgredb', 'od-kangkung', 'od-sawi', 'od-beras',
];

type FetchState =
  | { kind: 'empty' }
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'ok'; data: CompareResponse };

/**
 * Basket + market comparison (design doc §03): on laptops the editable
 * basket sits left and comparison results right (lg:grid-cols-12 5/7);
 * on phones the sections stack.
 */
export default function ComparePage() {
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

  const shareText = (() => {
    if (state.kind !== 'ok') return '';
    const winner = state.data.markets[0];
    if (!winner) return '';
    const lines = state.data.items_meta.map((i) => {
      const row = winner.items.find((x) => x.item_id === i.id);
      const price = row?.price_rm != null ? `RM ${(row.price_rm * row.qty).toFixed(2)}` : '-';
      return `- ${lang === 'ms' ? i.name_bm : i.name_en} (${i.unit}) ${price}`;
    });
    return `PasarKira: ${winner.name} RM ${winner.basket_total_rm.toFixed(2)}\n${lines.join('\n')}`;
  })();

  const metaPending = !meta && !metaError;

  return (
    <div className="flex flex-col gap-5">
      {/* Phone header (top navbar covers lg+) */}
      <header className="flex items-center justify-between gap-2 lg:hidden">
        <h1 className="text-xl font-extrabold text-emerald">{t(lang, 'appTitle')}</h1>
        <LanguageToggle lang={lang} onToggle={onLangToggle} />
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: editable basket (design doc §03, §06) */}
        <section className="lg:col-span-5">
          <div aria-live="polite">
            {(metaPending || state.kind === 'loading') && (
              <p className="mb-3 text-base font-medium text-muted" role="status">
                {t(lang, 'loadingPrices')}
              </p>
            )}
            {(metaError || state.kind === 'error') && (
              <div className="mb-3 rounded-card border border-line bg-card p-4" role="alert">
                <p className="text-base font-bold">{t(lang, 'errorTitle')}</p>
                <button
                  type="button"
                  onClick={() => location.reload()}
                  className="mt-2 h-12 rounded-control bg-emerald px-4 text-base font-bold text-white"
                >
                  {t(lang, 'errorRetry')}
                </button>
              </div>
            )}
            {meta && state.kind === 'empty' && !metaPending && basket.length === 0 && (
              <p className="mb-3 text-base font-medium text-muted">{t(lang, 'emptyBasket')}</p>
            )}
          </div>

          {meta && (
            <BasketPicker lang={lang} basket={basket} allItems={items} onChange={onBasketChange} />
          )}
        </section>

        {/* Right: savings + ranked comparison (design doc §03, §06) */}
        <section className="lg:col-span-7">
          {state.kind === 'ok' && (
            <MarketCompare lang={lang} data={state.data} itemsMeta={state.data.items_meta as never} />
          )}

          {state.kind === 'ok' && (
            <div className="mt-6 flex gap-3">
              <a
                href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-12 flex-1 items-center justify-center rounded-control bg-emerald text-base font-bold text-white hover:bg-emerald-hover"
              >
                {t(lang, 'shareWhatsapp')}
              </a>
              <a
                href="/update"
                className="flex h-12 flex-1 items-center justify-center rounded-control border border-terracotta bg-card text-base font-bold text-terracotta hover:bg-terracotta-tint"
              >
                {t(lang, 'updatePrice')}
              </a>
            </div>
          )}
        </section>
      </div>

      <footer className="hidden border-t border-line/60 pt-4 text-center text-sm font-medium text-muted lg:block">
        {t(lang, 'appTitle')} · OpenDOSM
      </footer>
      <BottomNav lang={lang} />
    </div>
  );
}
