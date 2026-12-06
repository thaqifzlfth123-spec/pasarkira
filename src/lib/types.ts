export type MarketType = 'pasar_basah' | 'mart';
export type MarketSubtype = 'pasar_malam' | 'hypermarket' | 'mini_mart' | 'supermarket' | null;
export type MarketStatus = 'pending' | 'active' | 'hidden';
export type ItemCategory = 'ikan' | 'sayur' | 'ayam' | 'kering';
export type PriceSourceType = 'still_same' | 'tap' | 'ai_snap';
export type ReportStatus = 'live' | 'needs_check' | 'reverted';
export type FlagReason = 'wrong_price' | 'wrong_unit';
export type SpikeTier = 'fair' | 'high' | 'spike';
export type EffectiveBadge = 'live' | 'baseline' | 'estimated' | 'none';
export type Lang = 'ms' | 'en';

export interface Market {
  id: string;
  premise_code: string;
  name: string;
  market_type: MarketType;
  district: string;
  address: string;
  lat: number | null;
  lng: number | null;
  hours_json: Record<string, unknown>;
  status: MarketStatus;
  market_subtype: MarketSubtype;
  confirm_count: number;
}

export interface Item {
  id: string;
  item_code: string;
  name_bm: string;
  name_en: string;
  category: ItemCategory;
  unit: string;
}

export interface BaselinePrice {
  id: string;
  market_id: string;
  item_id: string;
  market_baseline_rm: number;
  district_median_rm: number;
  source_month: string;
}

export interface PriceReport {
  id: string;
  market_id: string;
  item_id: string;
  price_rm: number;
  source_type: PriceSourceType;
  status: ReportStatus;
  flag_count: number;
  reported_at: string;
  user_hash?: string | null;
  user_id?: string | null;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
}

export interface BasketHistoryEntry {
  id: string;
  savedAt: string;
  items: Array<{ item_id: string; qty: number }>;
  bestMarketName?: string | null;
  bestTotalRm?: number | null;
}

export interface UserProfileRow {
  user_id: string;
  email: string | null;
  full_name: string | null;
  avatar_url: string | null;
  favourite_market_ids: string[];
  basket: Array<{ item_id: string; qty: number }>;
  basket_history?: BasketHistoryEntry[];
  lang: Lang;
  text_scale: 'normal' | 'large';
  linked_client_hashes: string[];
  updated_at: string;
}

export interface PriceFlag {
  id: string;
  report_id: string;
  reason: FlagReason;
  client_hash: string;
  created_at: string;
}
