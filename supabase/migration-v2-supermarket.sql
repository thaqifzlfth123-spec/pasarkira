-- Allow 'supermarket' as a valid market_subtype on existing databases (idempotent).
do $$
declare
  constraint_name text;
begin
  for constraint_name in
    select con.conname
    from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    join pg_namespace nsp on nsp.oid = rel.relnamespace
    where nsp.nspname = 'public'
      and rel.relname = 'markets'
      and con.contype = 'c'
      and pg_get_constraintdef(con.oid) ilike '%market_subtype%'
  loop
    execute format('alter table public.markets drop constraint if exists %I', constraint_name);
  end loop;
end $$;

alter table public.markets
  add constraint markets_market_subtype_check
  check (market_subtype in ('pasar_malam', 'hypermarket', 'mini_mart', 'supermarket') or market_subtype is null);

notify pgrst, 'reload schema';
