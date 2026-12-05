-- PasarKira v5 Everyday Wet-Market Items Migration (idempotent).
--
-- What this migration does:
--   1. Adds 44 everyday Klang Valley wet-market items that were missing from the
--      catalog (chicken cuts, offal, mutton, salted & quail eggs, local fish,
--      shellfish, crab, ulam, herbs & aromatics, citrus, fresh santan, tofu and
--      wet noodles), matching src/lib/catalog.ts and public/items/<item_code>.svg.
--   2. Seeds Klang Valley baseline_prices (source_month = '2026-12') for the new
--      items across PB01-PB16 & MT01 using the same per-category market
--      multipliers as migration-v3-selangor-kl.sql.
--
-- Existing items, prices and price reports are left untouched.
-- Safe to re-run in the Supabase SQL Editor.

-- 1. Upsert the 44 new pasar items.
insert into public.items (item_code, name_bm, name_en, category, unit)
values
  ('od-dadaayam', 'Dada Ayam', 'Chicken Breast', 'ayam', '1kg'),
  ('od-kepakayam', 'Kepak Ayam', 'Chicken Wings', 'ayam', '1kg'),
  ('od-kakiayam', 'Kaki Ayam', 'Chicken Feet', 'ayam', '1kg'),
  ('od-hatipedal', 'Hati & Pedal Ayam', 'Chicken Liver & Gizzard', 'ayam', '500g'),
  ('od-dagingkisar', 'Daging Kisar', 'Minced Beef', 'ayam', '500g'),
  ('od-tulanglembu', 'Tulang Lembu', 'Beef Bones', 'ayam', '1kg'),
  ('od-dagingkambing', 'Daging Kambing', 'Mutton', 'ayam', '1kg'),
  ('od-telurmasin', 'Telur Masin', 'Salted Eggs', 'ayam', '4 pcs'),
  ('od-telurpuyuh', 'Telur Puyuh', 'Quail Eggs', 'ayam', '15 pcs'),
  ('od-ikanselar', 'Ikan Selar', 'Yellowtail Scad', 'ikan', '1kg'),
  ('od-ikankeli', 'Ikan Keli', 'Catfish', 'ikan', '1kg'),
  ('od-ikanpatin', 'Ikan Patin', 'Silver Catfish', 'ikan', '1kg'),
  ('od-ikantilapia', 'Ikan Tilapia', 'Tilapia', 'ikan', '1kg'),
  ('od-ikantenggiri', 'Ikan Tenggiri', 'Spanish Mackerel', 'ikan', '1kg'),
  ('od-ikanmerah', 'Ikan Merah', 'Red Snapper', 'ikan', '1kg'),
  ('od-kerang', 'Kerang', 'Blood Cockles', 'ikan', '1kg'),
  ('od-lala', 'Lala / Kepah', 'Clams', 'ikan', '1kg'),
  ('od-ketam', 'Ketam Bunga', 'Flower Crab', 'ikan', '1kg'),
  ('od-bayam', 'Bayam', 'Spinach', 'sayur', '1 ikat'),
  ('od-kobisbunga', 'Kubis Bunga', 'Cauliflower', 'sayur', '1kg'),
  ('od-brokoli', 'Brokoli', 'Broccoli', 'sayur', '1 biji'),
  ('od-kacangbuncis', 'Kacang Buncis', 'French Beans', 'sayur', '500g'),
  ('od-bendi', 'Bendi', 'Okra', 'sayur', '500g'),
  ('od-terung', 'Terung', 'Eggplant', 'sayur', '1kg'),
  ('od-lobakmerah', 'Lobak Merah', 'Carrot', 'sayur', '1kg'),
  ('od-daunsup', 'Daun Sup & Daun Bawang', 'Celery & Spring Onion', 'sayur', '1 ikat'),
  ('od-daunpudina', 'Daun Pudina', 'Mint Leaves', 'sayur', '1 ikat'),
  ('od-ulamraja', 'Ulam Raja', 'Ulam Raja', 'sayur', '1 ikat'),
  ('od-petai', 'Petai', 'Stink Beans', 'sayur', '1 ikat'),
  ('od-bawangbesar', 'Bawang Besar', 'Large Onion', 'sayur', '1kg'),
  ('od-lengkuas', 'Lengkuas', 'Galangal', 'sayur', '500g'),
  ('od-kunyithidup', 'Kunyit Hidup', 'Fresh Turmeric', 'sayur', '250g'),
  ('od-serai', 'Serai', 'Lemongrass', 'sayur', '1 ikat'),
  ('od-cilihijau', 'Cili Hijau', 'Green Chili', 'sayur', '500g'),
  ('od-limaunipis', 'Limau Nipis', 'Lime', 'sayur', '500g'),
  ('od-limaukasturi', 'Limau Kasturi', 'Calamansi Lime', 'sayur', '500g'),
  ('od-daunpandan', 'Daun Pandan', 'Pandan Leaves', 'sayur', '1 ikat'),
  ('od-daunlimaupurut', 'Daun Limau Purut', 'Kaffir Lime Leaves', 'sayur', '1 pek'),
  ('od-daunkari', 'Daun Kari', 'Curry Leaves', 'sayur', '1 ikat'),
  ('od-santansegar', 'Santan Segar', 'Fresh Coconut Milk', 'kering', '500g'),
  ('od-tauhulembut', 'Tauhu Lembut', 'Egg Tofu', 'kering', '1 tiub'),
  ('od-tauhupok', 'Tauhu Pok', 'Fried Tofu Puffs', 'kering', '1 pek'),
  ('od-mikuning', 'Mi Kuning', 'Yellow Noodles', 'kering', '1 pek'),
  ('od-kuetiau', 'Kuetiau Basah', 'Flat Rice Noodles', 'kering', '1 pek')
on conflict (item_code) do update set
  name_bm = excluded.name_bm,
  name_en = excluded.name_en,
  category = excluded.category,
  unit = excluded.unit;

-- 2. Seed baseline prices for the new items across PB01-PB16 & MT01.
with new_item_medians (item_code, district_median_rm, source_month) as (
  values
    ('od-dadaayam', 14.50::numeric, '2026-12'),
    ('od-kepakayam', 13.00::numeric, '2026-12'),
    ('od-kakiayam', 6.50::numeric, '2026-12'),
    ('od-hatipedal', 4.50::numeric, '2026-12'),
    ('od-dagingkisar', 18.00::numeric, '2026-12'),
    ('od-tulanglembu', 12.00::numeric, '2026-12'),
    ('od-dagingkambing', 48.00::numeric, '2026-12'),
    ('od-telurmasin', 4.40::numeric, '2026-12'),
    ('od-telurpuyuh', 4.50::numeric, '2026-12'),
    ('od-ikanselar', 13.00::numeric, '2026-12'),
    ('od-ikankeli', 10.00::numeric, '2026-12'),
    ('od-ikanpatin', 14.00::numeric, '2026-12'),
    ('od-ikantilapia', 12.00::numeric, '2026-12'),
    ('od-ikantenggiri', 38.00::numeric, '2026-12'),
    ('od-ikanmerah', 32.00::numeric, '2026-12'),
    ('od-kerang', 14.00::numeric, '2026-12'),
    ('od-lala', 10.00::numeric, '2026-12'),
    ('od-ketam', 30.00::numeric, '2026-12'),
    ('od-bayam', 2.50::numeric, '2026-12'),
    ('od-kobisbunga', 9.00::numeric, '2026-12'),
    ('od-brokoli', 5.50::numeric, '2026-12'),
    ('od-kacangbuncis', 5.00::numeric, '2026-12'),
    ('od-bendi', 4.00::numeric, '2026-12'),
    ('od-terung', 6.00::numeric, '2026-12'),
    ('od-lobakmerah', 4.00::numeric, '2026-12'),
    ('od-daunsup', 2.00::numeric, '2026-12'),
    ('od-daunpudina', 2.00::numeric, '2026-12'),
    ('od-ulamraja', 1.50::numeric, '2026-12'),
    ('od-petai', 12.00::numeric, '2026-12'),
    ('od-bawangbesar', 4.50::numeric, '2026-12'),
    ('od-lengkuas', 4.00::numeric, '2026-12'),
    ('od-kunyithidup', 3.00::numeric, '2026-12'),
    ('od-serai', 2.00::numeric, '2026-12'),
    ('od-cilihijau', 7.00::numeric, '2026-12'),
    ('od-limaunipis', 4.50::numeric, '2026-12'),
    ('od-limaukasturi', 5.00::numeric, '2026-12'),
    ('od-daunpandan', 1.50::numeric, '2026-12'),
    ('od-daunlimaupurut', 2.00::numeric, '2026-12'),
    ('od-daunkari', 1.50::numeric, '2026-12'),
    ('od-santansegar', 5.50::numeric, '2026-12'),
    ('od-tauhulembut', 1.60::numeric, '2026-12'),
    ('od-tauhupok', 2.80::numeric, '2026-12'),
    ('od-mikuning', 2.50::numeric, '2026-12'),
    ('od-kuetiau', 2.50::numeric, '2026-12')
),
all_medians as (
  select i.id as item_id, i.category, nim.district_median_rm, nim.source_month
  from new_item_medians nim
  join public.items i on i.item_code = nim.item_code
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

notify pgrst, 'reload schema';
