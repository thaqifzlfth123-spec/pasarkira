'use client';

import type { EffectiveBadge, ItemCategory, Lang, SpikeTier } from '@/lib/types';
import { t } from '@/lib/i18n';
import { SpikeBadge, SourceBadge } from './StatusBadge';
import { ItemIcon } from './ItemIcon';

interface Props {
  lang: Lang;
  name: string;
  unit: string;
  qty: number;
  price: number | null;
  badge: EffectiveBadge;
  hoursAgo?: number;
  tier: SpikeTier | null;
  pct: number | null;
  expanded: boolean;
  onToggle: () => void;
  /** Item identity for the decorative icon; icon is omitted without both. */
  item_code?: string;
  category?: ItemCategory;
}

export function ItemRow(props: Props) {
  const { lang, name, unit, qty, price, badge, hoursAgo, tier, pct, expanded, onToggle, item_code, category } = props;
  return (
    <div className="border border-line rounded-control">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        className="w-full flex items-center justify-between gap-2 px-3 min-h-[48px] text-left"
      >
        <span className="flex items-center gap-2 min-w-0">
          {item_code && category && <ItemIcon item={{ item_code, category }} />}
          <span className="text-[16px] font-semibold truncate">
            {name} <span className="text-[14px] font-medium text-muted">×{qty}</span>
          </span>
        </span>
        <span className="rm-nums text-[16px] font-bold">
          {price != null ? `RM ${(price * qty).toFixed(2)}` : t(lang, 'noPrice')}
        </span>
      </button>
      {expanded && (
        <div className="px-3 pb-3 flex items-center gap-2 flex-wrap">
          <SourceBadge lang={lang} badge={badge} hoursAgo={hoursAgo} />
          {tier && <SpikeBadge lang={lang} tier={tier} pct={pct} />}
          <span className="text-[14px] font-medium text-muted">({unit})</span>
        </div>
      )}
    </div>
  );
}
