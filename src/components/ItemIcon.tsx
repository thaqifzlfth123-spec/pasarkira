'use client';

import { useState } from 'react';
import type { Item } from '@/lib/types';
import { itemIconSrc, categoryIconSrc } from '@/lib/item-icons';

interface Props {
  item: Pick<Item, 'item_code' | 'category'>;
  size?: number;
}

/**
 * Decorative item icon; the item name is always rendered next to it,
 * so the image itself is hidden from assistive tech.
 */
export function ItemIcon({ item, size = 32 }: Props) {
  // Track only WHICH item_code failed to load. Deriving the src from
  // props on every render means a new item resets to its own icon.
  const [failedCode, setFailedCode] = useState<string | null>(null);
  const src =
    failedCode === item.item_code ? categoryIconSrc(item.category) : itemIconSrc(item);

  return (
    <img
      src={src}
      onError={() => setFailedCode(item.item_code)}
      alt=""
      aria-hidden="true"
      width={size}
      height={size}
      className="shrink-0"
    />
  );
}
