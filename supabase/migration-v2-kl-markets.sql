-- PasarKira v2 KL Wet Markets seed migration (idempotent).
-- Adds 4 Klang Valley wet markets:
--   PB03: Pasar Basah Dato Keramat
--   PB04: Pasar Basah Pagi Alam Damai
--   PB05: Pasar Besar Taman Tun Dr. Ismail
--   PB06: Pasar Harian Selayang
-- Safe to re-run; upserts markets by premise_code and baseline_prices by (market_id, item_id).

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
    'PB03',
    'Pasar Basah Dato Keramat',
    'pasar_basah',
    null,
    'WP KL',
    'Lorong Keramat Dalam 8, Kampung Datuk Keramat, 54000 Kuala Lumpur',
    3.1659,
    101.7315,
    '{"daily": "6:00 AM - 7:00 PM"}'::jsonb,
    'active'
  ),
  (
    'PB04',
    'Pasar Basah Pagi Alam Damai',
    'pasar_basah',
    null,
    'WP KL',
    '12, Jalan Damai Puspa 4, Alam Damai, 56000 Kuala Lumpur',
    3.0572,
    101.7452,
    '{"tue_sun": "6:00 AM - 12:00 PM"}'::jsonb,
    'active'
  ),
  (
    'PB05',
    'Pasar Besar Taman Tun Dr. Ismail',
    'pasar_basah',
    null,
    'WP KL',
    'Pasar Besar, Jalan Wan Kadir, Taman Tun Dr Ismail, 60000 Kuala Lumpur',
    3.1389,
    101.6281,
    '{"tue_sun": "6:00 AM - 2:00 PM"}'::jsonb,
    'active'
  ),
  (
    'PB06',
    'Pasar Harian Selayang',
    'pasar_basah',
    null,
    'Selangor',
    'Jalan Selayang Baru, 68100 Batu Caves, Selangor',
    3.2432,
    101.6655,
    '{"daily": "Open 24 hours"}'::jsonb,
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

-- Seed baseline prices for the 4 new markets derived from existing OpenDOSM
-- district medians (matches the existing PB01/PB02/MT01 baseline structure).
with item_medians as (
  select distinct on (bp.item_id)
    bp.item_id,
    i.category,
    bp.district_median_rm,
    bp.source_month
  from public.baseline_prices bp
  join public.items i on i.id = bp.item_id
  order by bp.item_id, bp.source_month desc
),
market_multipliers (premise_code, ikan_m, ayam_m, sayur_m, kering_m) as (
  values
    ('PB03', 0.94::numeric, 0.97::numeric, 0.91::numeric, 1.02::numeric),
    ('PB04', 0.96::numeric, 0.98::numeric, 0.93::numeric, 1.01::numeric),
    ('PB05', 1.03::numeric, 1.02::numeric, 1.02::numeric, 1.04::numeric),
    ('PB06', 0.90::numeric, 0.94::numeric, 0.86::numeric, 0.98::numeric)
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
  im.item_id,
  round(
    im.district_median_rm * case im.category
      when 'ikan' then mm.ikan_m
      when 'ayam' then mm.ayam_m
      when 'sayur' then mm.sayur_m
      when 'kering' then mm.kering_m
      else 1.00::numeric
    end,
    2
  ),
  im.district_median_rm,
  im.source_month
from market_multipliers mm
join public.markets m on m.premise_code = mm.premise_code
cross join item_medians im
on conflict (market_id, item_id) do update set
  market_baseline_rm = excluded.market_baseline_rm,
  district_median_rm = excluded.district_median_rm,
  source_month = excluded.source_month;

notify pgrst, 'reload schema';
