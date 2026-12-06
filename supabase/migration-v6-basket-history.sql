-- PasarKira v6 Past Basket History Migration (idempotent).
-- Adds a cloud-synced basket_history JSONB column to public.user_profiles
-- so signed-in Google users can save and reload past shopping baskets.
-- Safe to re-run.

alter table public.user_profiles
  add column if not exists basket_history jsonb not null default '[]'::jsonb;

notify pgrst, 'reload schema';
