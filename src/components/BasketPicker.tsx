'use client';

import type { Item, Lang } from '@/lib/types';
import { t } from '@/lib/i18n';
import type { BasketEntry } from '@/lib/basket-store';
import { ItemIcon } from './ItemIcon';

interface Props {
  lang: Lang;
  basket: BasketEntry[];
  allItems: Item[];
  onChange: (basket: BasketEntry[]) => void;
}

export function BasketPicker({ lang, basket, allItems, onChange }: Props) {
  const byId = Object.fromEntries(allItems.map((i) => [i.id, i]));
  const inBasket = new Set(basket.map((b) => b.item_id));
  const addable = allItems.filter((i) => !inBasket.has(i.id));

  function setQty(itemId: string, qty: number) {
    if (qty <= 0) {
      onChange(basket.filter((b) => b.item_id !== itemId));
    } else {
      onChange(basket.map((b) => (b.item_id === itemId ? { ...b, qty } : b)));
    }
  }

  function addItem(itemId: string) {
    if (itemId) onChange([...basket, { item_id: itemId, qty: 1 }]);
  }

  return (
    <section aria-label={t(lang, 'basketTitle')} className="bg-card border border-line rounded-card p-4">
      <h2 className="text-[23px] font-bold mb-3">{t(lang, 'basketTitle')}</h2>
      <p className="text-[14px] font-medium text-muted mb-3">
        {basket.length} {t(lang, 'itemsCount')} · {t(lang, 'savedLocally')}
      </p>
      {basket.length === 0 && (
        <p className="text-[16px] text-muted font-medium py-4">{t(lang, 'emptyBasket')}</p>
      )}
      <ul className="flex flex-col gap-2">
        {basket.map((entry) => {
          const item = byId[entry.item_id];
          if (!item) return null;
          const name = lang === 'ms' ? item.name_bm : item.name_en;
          return (
            <li
              key={entry.item_id}
              className="flex items-center justify-between gap-3 border border-line rounded-control px-3 min-h-[48px]"
            >
              <span className="flex items-center gap-2 min-w-0">
                <ItemIcon item={item} />
                <span className="text-[19px] font-semibold truncate">
                  {name} <span className="text-[14px] font-medium text-muted">({item.unit})</span>
                </span>
              </span>
              <span className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label={`${t(lang, 'qty')}: ${name} -1`}
                  onClick={() => setQty(entry.item_id, entry.qty - 1)}
                  className="w-12 h-12 rounded-control bg-card border border-line text-[19px] font-bold active:scale-95 active:bg-paper"
                >
                  −
                </button>
                <span className="rm-nums text-[19px] font-bold w-8 text-center" aria-live="polite">
                  {entry.qty}
                </span>
                <button
                  type="button"
                  aria-label={`${t(lang, 'qty')}: ${name} +1`}
                  onClick={() => setQty(entry.item_id, entry.qty + 1)}
                  className="w-12 h-12 rounded-control bg-card border border-line text-[19px] font-bold active:scale-95 active:bg-paper"
                >
                  +
                </button>
              </span>
            </li>
          );
        })}
      </ul>
      {addable.length > 0 && (
        <label className="block mt-4 text-[14px] font-medium text-muted">
          {t(lang, 'addItem')}
          <select
            className="mt-1 block w-full min-h-[48px] rounded-control border border-line bg-card px-3 text-[16px] text-ink"
            value=""
            onChange={(e) => addItem(e.target.value)}
          >
            <option value="">–</option>
            {addable.map((i) => (
              <option key={i.id} value={i.id}>
                {lang === 'ms' ? i.name_bm : i.name_en} ({i.unit})
              </option>
            ))}
          </select>
        </label>
      )}
    </section>
  );
}
