'use client';

import type { Item, Lang, Market } from '@/lib/types';
import { t } from '@/lib/i18n';
import { ItemIcon } from './ItemIcon';

interface Props {
  lang: Lang;
  markets: Market[];
  items: Item[];
  marketId: string;
  itemId: string;
  onMarketChange: (id: string) => void;
  onItemChange: (id: string) => void;
}

export function MarketItemPicker({ lang, markets, items, marketId, itemId, onMarketChange, onItemChange }: Props) {
  const item = items.find((i) => i.id === itemId);
  return (
    <section aria-label={t(lang, 'marketItemLabel')} className="bg-card border border-line rounded-card p-4">
      <h2 className="text-[19px] font-bold mb-3">{t(lang, 'marketItemLabel')}</h2>
      <div className="flex flex-col gap-3">
        <label className="text-[14px] font-medium text-muted">
          {lang === 'ms' ? 'Pasar' : 'Market'}
          <select
            value={marketId}
            onChange={(e) => onMarketChange(e.target.value)}
            className="mt-1 block w-full min-h-[48px] rounded-control border border-line bg-card px-3 text-[16px] text-ink"
          >
            {markets.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-[14px] font-medium text-muted">
          {lang === 'ms' ? 'Barang' : 'Item'}
          <select
            value={itemId}
            onChange={(e) => onItemChange(e.target.value)}
            className="mt-1 block w-full min-h-[48px] rounded-control border border-line bg-card px-3 text-[16px] text-ink"
          >
            {items.map((i) => (
              <option key={i.id} value={i.id}>
                {lang === 'ms' ? i.name_bm : i.name_en}
              </option>
            ))}
          </select>
        </label>
        {item && (
          <p className="flex items-center gap-2 min-w-0 text-[16px] font-semibold">
            <ItemIcon item={item} />
            <span className="truncate">
              {lang === 'ms' ? item.name_bm : item.name_en}{' '}
              <span className="text-[14px] font-medium text-muted">({item.unit})</span>
            </span>
          </p>
        )}
      </div>
    </section>
  );
}
