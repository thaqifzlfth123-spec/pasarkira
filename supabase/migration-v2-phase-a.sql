-- PasarKira v2 Phase A migration (idempotent).
-- Adds geo columns, market status, market photos/hours, and user-created
-- markets support to the existing schema. Safe to re-run.

-- 1. Markets become geo-located rows (plan §5 markets table).
alter table markets
  add column if not exists lat double precision,
  add column if not exists lng double precision,
  add column if not exists hours_json jsonb default '{}',
  add column if not exists status text not null default 'active'
    check (status in ('pending', 'active', 'hidden')),
  add column if not exists created_by text,
  add column if not exists confirm_count int not null default 0,
  add column if not exists market_subtype text
    check (market_subtype in ('pasar_malam', 'hypermarket', 'mini_mart', 'supermarket') or market_subtype is null);

-- 2. Backfill coordinates for the 3 seeded markets (Chow Kit, Sentul, Mart KL).
update markets set lat = 3.1528, lng = 101.6893
  where premise_code = 'PB01' and lat is null;
update markets set lat = 3.1748, lng = 101.6934
  where premise_code = 'PB02' and lat is null;
update markets set lat = 3.1667, lng = 101.6800
  where premise_code = 'MT01' and lat is null;

-- 3. Photo proof table for the snap flow (plan §5 photos).
create table if not exists photos (
  id uuid primary key default gen_random_uuid(),
  storage_path text,
  market_id uuid references markets(id) on delete set null,
  ai_json jsonb,
  confirmed_by_user boolean not null default false,
  created_at timestamptz not null default now()
);

-- 4. Prices gain photo and user linkage (plan §5 prices).
alter table price_reports
  add column if not exists photo_id uuid references photos(id) on delete set null,
  add column if not exists user_hash text;

-- 5. REST access for the new table and columns.
grant select, insert, update, delete on all tables in schema public to service_role;
alter default privileges in schema public
  grant select, insert, update, delete on tables to service_role;
notify pgrst, 'reload schema';
