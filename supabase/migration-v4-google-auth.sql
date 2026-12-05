-- PasarKira v4 Google Account & Cloud Sync migration (idempotent).
-- Apply once in the Supabase SQL Editor before using Google sign-in sync.
-- Safe to re-run.

-- 1. Synced user profile & preferences (1 row per Google / Supabase auth user).
create table if not exists user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  avatar_url text,
  favourite_market_ids jsonb not null default '[]'::jsonb,
  basket jsonb not null default '[]'::jsonb,
  lang text not null default 'ms' check (lang in ('ms', 'en')),
  text_scale text not null default 'normal' check (text_scale in ('normal', 'large')),
  linked_client_hashes text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Enable RLS for defense-in-depth (server API routes verify the Supabase JWT
-- and use service_role; direct client reads/writes remain locked to auth.uid()).
alter table user_profiles enable row level security;

drop policy if exists "users_select_own_profile" on user_profiles;
create policy "users_select_own_profile"
  on user_profiles for select
  using (auth.uid() = user_id);

drop policy if exists "users_insert_own_profile" on user_profiles;
create policy "users_insert_own_profile"
  on user_profiles for insert
  with check (auth.uid() = user_id);

drop policy if exists "users_update_own_profile" on user_profiles;
create policy "users_update_own_profile"
  on user_profiles for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 2. Link price reports and user-submitted markets to real signed-in accounts.
alter table price_reports
  add column if not exists user_id uuid references auth.users(id) on delete set null;

create index if not exists idx_reports_user_id
  on price_reports (user_id, reported_at desc);

alter table markets
  add column if not exists created_by_user_id uuid references auth.users(id) on delete set null;

create index if not exists idx_markets_created_by_user_id
  on markets (created_by_user_id);

-- 3. REST access for the new table and columns.
grant select, insert, update, delete on all tables in schema public to service_role;
grant select, insert, update on user_profiles to authenticated;
notify pgrst, 'reload schema';
