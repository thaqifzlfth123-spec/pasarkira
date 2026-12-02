'use client';

import type { EffectiveBadge, ItemCategory, Lang, SpikeTier } from '@/lib/types';
import { t } from '@/lib/i18n';
import { formatItemUnit } from '@/lib/catalog';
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

/**
 * Breakdown item row: always surfaces unit, honest freshness, and Spike Shield
 * badges inline so shoppers never have to guess-tap to verify price quality.
 */
export function ItemRow(props: Props) {
  const { lang, name, unit, qty, price, badge, hoursAgo, tier, pct, item_code, category } = props;
  const displayUnit = formatItemUnit({ item_code, unit });
  return (
    <div className="rounded-control border border-line bg-card px-3 py-2.5">
      <div className="flex items-start justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2">
          {item_code && category && <ItemIcon item={{ item_code, category }} />}
          <span className="text-[15px] font-semibold leading-snug">
            {name}{' '}
            <span className="text-xs font-medium text-muted">
              ({displayUnit}) ×{qty}
            </span>
          </span>
        </span>
        <span className="rm-nums shrink-0 text-[15px] font-bold text-ink">
          {price != null ? `RM ${(price * qty).toFixed(2)}` : t(lang, 'noPrice')}
        </span>
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-1.5 pl-0 sm:pl-8">
        <SourceBadge lang={lang} badge={badge} hoursAgo={hoursAgo} />
        {tier && <SpikeBadge lang={lang} tier={tier} pct={pct} />}
      </div>
    </div>
  );
}
