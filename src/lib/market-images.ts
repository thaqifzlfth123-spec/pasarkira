import type { MarketSubtype, MarketType } from './types';

export type MarketImageKey = MarketType | Exclude<MarketSubtype, null>;

/**
 * premise_codes that have a dedicated image file in public/markets/.
 * Supports both real photos (.jpg/.webp) and vector illustrations (.svg).
 * Any other market (user-added `user-*` or other OpenDOSM premise codes)
 * falls back to its subtype/type illustration (`/markets/_type-<key>.svg`).
 */
export const MARKET_IMAGE_FILES: Readonly<Record<string, string>> = {
  PB01: 'PB01.jpg',
  PB02: 'PB02.jpg',
  MT01: 'MT01.svg',
  PB03: 'PB03.jpg', // Pasar Basah Dato Keramat
  PB04: 'PB04.jpg', // Pasar Basah Pagi Alam Damai
  PB05: 'PB05.jpg', // Pasar Besar Taman Tun Dr. Ismail
  PB06: 'PB06.jpg', // Pasar Harian Selayang
};

export const MARKET_IMAGE_CODES: ReadonlySet<string> = new Set<string>(
  Object.keys(MARKET_IMAGE_FILES),
);

export const MARKET_FALLBACK_KEYS: readonly MarketImageKey[] = [
  'pasar_basah',
  'pasar_malam',
  'mart',
  'hypermarket',
  'supermarket',
  'mini_mart',
];

const VALID_FALLBACK_KEYS: ReadonlySet<string> = new Set<string>(MARKET_FALLBACK_KEYS);

export interface MarketImageSubject {
  premise_code?: string | null;
  market_type?: MarketType | string | null;
  market_subtype?: MarketSubtype | string | null;
}

/** Fallback illustration path chosen by market_subtype first, then market_type. */
export function marketFallbackImageSrc(
  market: Pick<MarketImageSubject, 'market_type' | 'market_subtype'>,
): string {
  if (market.market_subtype && VALID_FALLBACK_KEYS.has(market.market_subtype)) {
    return `/markets/_type-${market.market_subtype}.svg`;
  }
  if (market.market_type && VALID_FALLBACK_KEYS.has(market.market_type)) {
    return `/markets/_type-${market.market_type}.svg`;
  }
  return '/markets/_type-pasar_basah.svg';
}

/** Per-market image path when available, otherwise the subtype/type fallback. */
export function marketImageSrc(market: MarketImageSubject): string {
  const code = market.premise_code?.trim();
  if (code && Object.prototype.hasOwnProperty.call(MARKET_IMAGE_FILES, code)) {
    return `/markets/${MARKET_IMAGE_FILES[code]}`;
  }
  return marketFallbackImageSrc(market);
}
