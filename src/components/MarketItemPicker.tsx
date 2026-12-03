'use client';

import { ChevronDown } from 'lucide-react';
import type { Item, Lang, Market } from '@/lib/types';
import { t } from '@/lib/i18n';
import { formatItemUnit } from '@/lib/catalog';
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
    <section aria-label={t(lang, 'marketItemLabel')} className="rounded-card border border-line bg-card p-4">
      <h2 className="mb-3 text-[19px] font-bold">{t(lang, 'marketItemLabel')}</h2>
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor="picker-market" className="text-[14px] font-medium text-muted">
            {lang === 'ms' ? 'Pasar' : 'Market'}
          </label>
          <div className="relative">
            <select
              id="picker-market"
              value={marketId}
              onChange={(e) => onMarketChange(e.target.value)}
              className="min-h-[48px] w-full appearance-none rounded-control border border-line bg-card py-2.5 pl-3 pr-10 text-[16px] leading-normal text-ink"
              style={{ WebkitAppearance: 'none', MozAppearance: 'none', appearance: 'none' }}
            >
              {markets.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
            <ChevronDown
              size={18}
              aria-hidden="true"
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted"
            />
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="picker-item" className="text-[14px] font-medium text-muted">
            {lang === 'ms' ? 'Barang' : 'Item'}
          </label>
          <div className="relative">
            <select
              id="picker-item"
              value={itemId}
              onChange={(e) => onItemChange(e.target.value)}
              className="min-h-[48px] w-full appearance-none rounded-control border border-line bg-card py-2.5 pl-3 pr-10 text-[16px] leading-normal text-ink"
              style={{ WebkitAppearance: 'none', MozAppearance: 'none', appearance: 'none' }}
            >
              {items.map((i) => (
                <option key={i.id} value={i.id}>
                  {lang === 'ms' ? i.name_bm : i.name_en} ({formatItemUnit(i, lang)})
                </option>
              ))}
            </select>
            <ChevronDown
              size={18}
              aria-hidden="true"
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted"
            />
          </div>
        </div>
        {item && (
          <p className="flex min-w-0 items-center gap-2 text-[16px] font-semibold">
            <ItemIcon item={item} />
            <span className="truncate">
              {lang === 'ms' ? item.name_bm : item.name_en}{' '}
              <span className="text-[14px] font-medium text-muted">({formatItemUnit(item, lang)})</span>
            </span>
          </p>
        )}
      </div>
    </section>
  );
}
