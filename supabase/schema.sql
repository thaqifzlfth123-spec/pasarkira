-- PasarKira schema (BP §4 ERD, 5 core tables)
-- Apply once in the Supabase SQL editor before running scripts/seed-opendosm.mjs.

create extension if not exists "pgcrypto";

create table if not exists markets (
  id uuid primary key default gen_random_uuid(),
  premise_code text not null unique,
  name text not null,
  market_type text not null check (market_type in ('pasar_basah', 'mart')),
  district text not null,
  address text not null default ''
);

create table if not exists items (
  id uuid primary key default gen_random_uuid(),
  item_code text not null unique,
  name_bm text not null,
  name_en text not null,
  category text not null check (category in ('ikan', 'sayur', 'ayam', 'kering')),
  unit text not null
);

create table if not exists baseline_prices (
  id uuid primary key default gen_random_uuid(),
  market_id uuid not null references markets(id) on delete cascade,
  item_id uuid not null references items(id) on delete cascade,
  market_baseline_rm numeric(8,2) not null,
  district_median_rm numeric(8,2) not null,
  source_month text not null,
  unique (market_id, item_id)
);

create table if not exists price_reports (
  id uuid primary key default gen_random_uuid(),
  market_id uuid not null references markets(id) on delete cascade,
  item_id uuid not null references items(id) on delete cascade,
  -- No CHECK on price_rm: out-of-range prices are stored as needs_check
  -- for the admin queue (BP §4 guardrail), not rejected by the DB.
  price_rm numeric(8,2) not null,
  source_type text not null check (source_type in ('still_same', 'tap', 'ai_snap')),
  status text not null default 'live' check (status in ('live', 'needs_check', 'reverted')),
  flag_count int not null default 0,
  reported_at timestamptz not null default now()
);

create index if not exists idx_reports_market_item_time
  on price_reports (market_id, item_id, reported_at desc);

create table if not exists price_flags (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references price_reports(id) on delete cascade,
  reason text not null check (reason in ('wrong_price', 'wrong_unit')),
  client_hash text not null,
  created_at timestamptz not null default now(),
  unique (report_id, client_hash)
);
