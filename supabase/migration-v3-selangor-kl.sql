-- PasarKira v3 Kuala Lumpur 10 Wet Markets + Pasar Staples Migration (idempotent).
--
-- What this migration does:
--   1. Standardizes hours_json on existing markets (PB01-PB06, MT01) to structured
--      schedules so BM/EN formatting and "Open now" badges work consistently.
--   2. Hides any legacy pasar_malam rows so only wet markets and marts appear.
--   3. Adds 10 real DBKL Kuala Lumpur wet markets (PB07-PB16), each paired with
--      a dedicated storefront image in public/markets/PB07.jpg..PB16.jpg:
--        PB07: Pasar Pudu
--        PB08: Pasar Wirawati Kampung Pandan
--        PB09: Pasar Besar Cheras
--        PB10: Pasar Besar Gombak
--        PB11: Pasar Pagi Taman OUG
--        PB12: Pasar Batu 4½ Jalan Klang Lama
--        PB13: Pasar Air Panas
--        PB14: Pasar Jinjang Utara
--        PB15: Pasar Kampung Baru Salak Selatan
--        PB16: Pasar Pekan Sungai Besi
--   4. Adds 15 everyday Malaysian pasar items & real pasar units (1 papan eggs,
--      ikat greens, 1kg oil packet, 10kg rice, tauhu, tempe, kelapa parut, sotong, etc.).
--   5. Seeds Klang Valley baseline_prices (source_month = '2026-11') across PB01-PB16 & MT01.
--   6. Adds an index on price_reports(user_hash, reported_at desc) for /me contributions.
--
-- Safe to re-run in the Supabase SQL Editor.

-- 1. Standardize hours_json on existing markets so BM & EN render cleanly.
update public.markets
set hours_json = '{"schedule":[{"days":[0,1,2,3,4,5,6],"open":"06:00","close":"15:00"}]}'::jsonb
where premise_code = 'PB01';

update public.markets
set hours_json = '{"schedule":[{"days":[0,1,2,3,4,5,6],"open":"06:00","close":"13:00"}]}'::jsonb
where premise_code = 'PB02';

update public.markets
set hours_json = '{"schedule":[{"days":[0,1,2,3,4,5,6],"open":"08:00","close":"22:00"}]}'::jsonb
where premise_code = 'MT01';

update public.markets
set hours_json = '{"schedule":[{"days":[0,1,2,3,4,5,6],"open":"06:00","close":"19:00"}]}'::jsonb
where premise_code = 'PB03';

update public.markets
set hours_json = '{"schedule":[{"days":[2,3,4,5,6,0],"open":"06:00","close":"12:00"}]}'::jsonb
where premise_code = 'PB04';

update public.markets
set hours_json = '{"schedule":[{"days":[2,3,4,5,6,0],"open":"06:00","close":"14:00"}]}'::jsonb
where premise_code = 'PB05';

update public.markets
set hours_json = '{"schedule":[{"days":[0,1,2,3,4,5,6],"open":"00:00","close":"24:00"}]}'::jsonb
where premise_code = 'PB06';

-- 2. Hide any legacy night-market entries.
update public.markets
set status = 'hidden'
where market_subtype = 'pasar_malam';

-- 3. Upsert 10 Kuala Lumpur wet markets (PB07-PB16).
insert into public.markets (
  premise_code,
  name,
  market_type,
  market_subtype,
  district,
  address,
  lat,
  lng,
  hours_json,
  status
)
values
  (
    'PB07',
    'Pasar Pudu',
    'pasar_basah',
    null,
    'WP KL',
    'Jalan Pasar Baharu, Pudu, 55100 Kuala Lumpur',
    3.1342,
    101.7168,
    '{"schedule":[{"days":[0,1,2,3,4,5,6],"open":"06:00","close":"14:00"}]}'::jsonb,
    'active'
  ),
  (
    'PB08',
    'Pasar Wirawati Kampung Pandan',
    'pasar_basah',
    null,
    'WP KL',
    'Jalan Wirawati, Kampung Pandan, 55100 Kuala Lumpur',
    3.1385,
    101.7342,
    '{"schedule":[{"days":[0,1,2,3,4,5,6],"open":"06:00","close":"14:00"}]}'::jsonb,
    'active'
  ),
  (
    'PB09',
    'Pasar Besar Cheras',
    'pasar_basah',
    null,
    'WP KL',
    'Taman Tenaga, Cheras, 56000 Kuala Lumpur',
    3.1129,
    101.7241,
    '{"schedule":[{"days":[2,3,4,5,6,0],"open":"06:00","close":"13:00"}]}'::jsonb,
    'active'
  ),
  (
    'PB10',
    'Pasar Besar Gombak',
    'pasar_basah',
    null,
    'WP KL',
    'Batu 5, Jalan Gombak, 53100 Kuala Lumpur',
    3.2095,
    101.7040,
    '{"schedule":[{"days":[0,1,2,3,4,5,6],"open":"06:00","close":"13:00"}]}'::jsonb,
    'active'
  ),
  (
    'PB11',
    'Pasar Pagi Taman OUG',
    'pasar_basah',
    null,
    'WP KL',
    'Medan Hujan Rahmat, Taman OUG, 58200 Kuala Lumpur',
    3.0742,
    101.6729,
    '{"schedule":[{"days":[2,3,4,5,6,0],"open":"06:00","close":"12:30"}]}'::jsonb,
    'active'
  ),
  (
    'PB12',
    'Pasar Batu 4½ Jalan Klang Lama',
    'pasar_basah',
    null,
    'WP KL',
    'Batu 4½, Jalan Klang Lama, 58000 Kuala Lumpur',
    3.0897,
    101.6716,
    '{"schedule":[{"days":[2,3,4,5,6,0],"open":"06:00","close":"12:30"}]}'::jsonb,
    'active'
  ),
  (
    'PB13',
    'Pasar Air Panas',
    'pasar_basah',
    null,
    'WP KL',
    'Jalan Ayer Jerneh, Kampung Baru Air Panas, 53200 Kuala Lumpur',
    3.1893,
    101.7187,
    '{"schedule":[{"days":[0,1,2,3,4,5,6],"open":"06:00","close":"13:00"}]}'::jsonb,
    'active'
  ),
  (
    'PB14',
    'Pasar Jinjang Utara',
    'pasar_basah',
    null,
    'WP KL',
    'Jalan Jinjang Indah 1, Jinjang Utara, 52000 Kuala Lumpur',
    3.2116,
    101.6583,
    '{"schedule":[{"days":[2,3,4,5,6,0],"open":"06:00","close":"13:00"}]}'::jsonb,
    'active'
  ),
  (
    'PB15',
    'Pasar Kampung Baru Salak Selatan',
    'pasar_basah',
    null,
    'WP KL',
    'Jalan 9, Kampung Baru Salak Selatan, 57100 Kuala Lumpur',
    3.0899,
    101.7067,
    '{"schedule":[{"days":[0,1,2,3,4,5,6],"open":"06:00","close":"13:00"}]}'::jsonb,
    'active'
  ),
  (
    'PB16',
    'Pasar Pekan Sungai Besi',
    'pasar_basah',
    null,
    'WP KL',
    'Jalan Suasa, Pekan Sungai Besi, 57000 Kuala Lumpur',
    3.0605,
    101.7097,
    '{"schedule":[{"days":[0,1,2,3,4,5,6],"open":"06:00","close":"13:00"}]}'::jsonb,
    'active'
  )
on conflict (premise_code) do update set
  name = excluded.name,
  market_type = excluded.market_type,
  market_subtype = excluded.market_subtype,
  district = excluded.district,
  address = excluded.address,
  lat = excluded.lat,
  lng = excluded.lng,
  hours_json = excluded.hours_json,
  status = excluded.status;

-- 4. Upsert 15 everyday Malaysian pasar items & real pasar units.
insert into public.items (item_code, name_bm, name_en, category, unit)
values
  ('od-telur30b', 'Telur Gred B (1 Papan)', 'Grade B Eggs (Tray)', 'ayam', '30 pcs'),
  ('od-ayamkampung', 'Ayam Kampung', 'Free-Range Chicken', 'ayam', '1kg'),
  ('od-pahaayam', 'Paha Ayam', 'Chicken Drumstick', 'ayam', '1kg'),
  ('od-ikancencaru', 'Ikan Cencaru', 'Hardtail Scad', 'ikan', '1kg'),
  ('od-sotong', 'Sotong', 'Squid', 'ikan', '1kg'),
  ('od-kangkungikat', 'Kangkung (Ikat)', 'Water Spinach (Bunch)', 'sayur', '1 ikat'),
  ('od-sawiikat', 'Sawi (Ikat)', 'Mustard Greens (Bunch)', 'sayur', '1 ikat'),
  ('od-taugeh', 'Taugeh', 'Bean Sprouts', 'sayur', '500g'),
  ('od-kacangpanjang', 'Kacang Panjang', 'Long Beans', 'sayur', '1 ikat'),
  ('od-pisangberangan', 'Pisang Berangan', 'Berangan Banana', 'sayur', '1kg'),
  ('od-tauhu', 'Tauhu', 'Firm Tofu', 'kering', '1 pek'),
  ('od-tempe', 'Tempe', 'Tempeh', 'kering', '1 pek'),
  ('od-kelapaparut', 'Kelapa Parut', 'Grated Coconut', 'kering', '1 biji'),
  ('od-minyak1kg', 'Minyak Masak Paket', 'Cooking Oil Packet', 'kering', '1kg'),
  ('od-beras10kg', 'Beras (10kg)', 'Rice (10kg)', 'kering', '10kg')
on conflict (item_code) do update set
  name_bm = excluded.name_bm,
  name_en = excluded.name_en,
  category = excluded.category,
  unit = excluded.unit;

-- 5. Seed baseline prices for all new items across PB01-PB16 & MT01,
--    and all existing items across the 10 new Kuala Lumpur wet markets.
with new_item_medians (item_code, district_median_rm, source_month) as (
  values
    ('od-telur30b', 12.60::numeric, '2026-11'),
    ('od-ayamkampung', 17.50::numeric, '2026-11'),
    ('od-pahaayam', 12.00::numeric, '2026-11'),
    ('od-ikancencaru', 11.50::numeric, '2026-11'),
    ('od-sotong', 34.00::numeric, '2026-11'),
    ('od-kangkungikat', 2.00::numeric, '2026-11'),
    ('od-sawiikat', 2.50::numeric, '2026-11'),
    ('od-taugeh', 2.20::numeric, '2026-11'),
    ('od-kacangpanjang', 3.00::numeric, '2026-11'),
    ('od-pisangberangan', 6.50::numeric, '2026-11'),
    ('od-tauhu', 2.50::numeric, '2026-11'),
    ('od-tempe', 2.00::numeric, '2026-11'),
    ('od-kelapaparut', 3.50::numeric, '2026-11'),
    ('od-minyak1kg', 2.50::numeric, '2026-11'),
    ('od-beras10kg', 34.00::numeric, '2026-11')
),
existing_medians as (
  select distinct on (bp.item_id)
    bp.item_id,
    bp.district_median_rm,
    bp.source_month
  from public.baseline_prices bp
  order by bp.item_id, bp.source_month desc
),
all_medians as (
  select i.id as item_id, i.category, nim.district_median_rm, nim.source_month
  from new_item_medians nim
  join public.items i on i.item_code = nim.item_code
  union all
  select em.item_id, i.category, em.district_median_rm, em.source_month
  from existing_medians em
  join public.items i on i.id = em.item_id
  where not exists (select 1 from new_item_medians nim where nim.item_code = i.item_code)
),
market_multipliers (premise_code, ikan_m, ayam_m, sayur_m, kering_m) as (
  values
    ('PB01', 0.95::numeric, 0.97::numeric, 0.92::numeric, 1.00::numeric),
    ('PB02', 0.96::numeric, 0.98::numeric, 0.94::numeric, 1.01::numeric),
    ('PB03', 0.94::numeric, 0.97::numeric, 0.91::numeric, 1.02::numeric),
    ('PB04', 0.96::numeric, 0.98::numeric, 0.93::numeric, 1.01::numeric),
    ('PB05', 1.03::numeric, 1.02::numeric, 1.02::numeric, 1.04::numeric),
    ('PB06', 0.90::numeric, 0.94::numeric, 0.86::numeric, 0.98::numeric),
    ('PB07', 0.92::numeric, 0.96::numeric, 0.90::numeric, 1.00::numeric),
    ('PB08', 0.95::numeric, 0.97::numeric, 0.92::numeric, 1.01::numeric),
    ('PB09', 0.94::numeric, 0.97::numeric, 0.91::numeric, 1.00::numeric),
    ('PB10', 0.93::numeric, 0.96::numeric, 0.90::numeric, 0.99::numeric),
    ('PB11', 0.98::numeric, 0.99::numeric, 0.95::numeric, 1.02::numeric),
    ('PB12', 0.96::numeric, 0.98::numeric, 0.93::numeric, 1.01::numeric),
    ('PB13', 0.95::numeric, 0.97::numeric, 0.92::numeric, 1.00::numeric),
    ('PB14', 0.93::numeric, 0.95::numeric, 0.89::numeric, 0.99::numeric),
    ('PB15', 0.94::numeric, 0.96::numeric, 0.91::numeric, 1.00::numeric),
    ('PB16', 0.92::numeric, 0.95::numeric, 0.89::numeric, 0.99::numeric),
    ('MT01', 1.12::numeric, 1.06::numeric, 1.10::numeric, 1.02::numeric)
)
insert into public.baseline_prices (
  market_id,
  item_id,
  market_baseline_rm,
  district_median_rm,
  source_month
)
select
  m.id,
  am.item_id,
  round(
    am.district_median_rm * case am.category
      when 'ikan' then mm.ikan_m
      when 'ayam' then mm.ayam_m
      when 'sayur' then mm.sayur_m
      when 'kering' then mm.kering_m
      else 1.00::numeric
    end,
    2
  ),
  am.district_median_rm,
  am.source_month
from market_multipliers mm
join public.markets m on m.premise_code = mm.premise_code
cross join all_medians am
on conflict (market_id, item_id) do nothing;

-- 6. Fast lookup of user contributions by user_hash for /me.
create index if not exists idx_reports_user_hash_time
  on public.price_reports (user_hash, reported_at desc)
  where user_hash is not null;

notify pgrst, 'reload schema';
