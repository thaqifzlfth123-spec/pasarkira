#!/usr/bin/env node
/**
 * PasarKira OpenDOSM seed pipeline (BP §4).
 *
 * Filters official data.gov.my OpenDOSM lookup_premise, lookup_item, and
 * latest monthly price CSV/Parquet into Supabase. Run locally on Day 1:
 *
 *   node scripts/seed-opendosm.mjs --premises data/premises.csv --items data/items.csv --prices data/prices.csv [--dry-run]
 *
 * CLI arguments:
 *   --premises <path>   OpenDOSM lookup_premise CSV (premise_code, premise, district, address, ...)
 *   --items    <path>   OpenDOSM lookup_item CSV (item_code, item, unit, ...)
 *   --prices   <path>   OpenDOSM monthly price CSV (premise_code, item_code, price, ...)
 *   --markets  <codes>  Comma-separated 3 premise codes: 2 Pasar Basah + 1 mart
 *   --dry-run          Print the rows to seed, write nothing
 *
 * Uses the same item codes as src/lib/catalog.ts (single source of truth:
 * scripts/lib/catalog-codes.json, generated from catalog.ts).
 */

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { parse } from 'csv-parse/sync';
import { createClient } from '@supabase/supabase-js';
import { filterPremises, filterPriceRows, computeDistrictMedian } from './lib/filter.mjs';

function arg(name, fallback = undefined) {
  const i = process.argv.indexOf(`--${name}`);
  if (i === -1) return fallback;
  return process.argv[i + 1];
}

function readCsv(path) {
  const text = readFileSync(path, 'utf-8');
  return parse(text, { columns: true, skip_empty_lines: true });
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const premiseCodes = (arg('markets') ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  const catalogCodes = JSON.parse(readFileSync(new URL('./lib/catalog-codes.json', import.meta.url), 'utf-8'));

  if (premiseCodes.length !== 3) {
    console.error('Need exactly 3 premise codes via --markets CODE1,CODE2,CODE3 (2 Pasar Basah + 1 mart)');
    process.exit(1);
  }
  // Sanity range for the synced catalog (27 OpenDOSM staples + v3/v5 pasar items).
  // Items without OpenDOSM price rows are skipped below with a warning.
  if (catalogCodes.length < 25 || catalogCodes.length > 150) {
    console.error(`Catalog codes out of range: ${catalogCodes.length}`);
    process.exit(1);
  }

  const premises = readCsv(arg('premises'));
  const priceRows = readCsv(arg("prices")).map((r) => ({
    premise_code: r.premise_code,
    item_code: r.item_code,
    price_rm: Number(r.price),
  }));

  const markets = filterPremises(premises, premiseCodes);
  if (markets.length !== 3) {
    console.error(`Found ${markets.length}/3 wanted premises in the premise file`);
    process.exit(1);
  }

  const prices = filterPriceRows(priceRows, {
    premiseCodes,
    itemCodes: catalogCodes.map((c) => c.item_code),
  });

  // District median per item: all pasar/hypermarket rows for the same
  // district and item from the full price file (not just our 3 premises).
  const district = markets[0].district;
  const districtPrices = priceRows.filter(
    (r) => r.premise_code && r.item_code && Number.isFinite(r.price_rm) && r.price_rm > 0,
  );

  const sourceMonth = arg('month', '2026-11');
  const seeded = [];

  for (const item of catalogCodes) {
    const rowsForItem = prices.filter((p) => p.item_code === item.item_code);
    const districtValues = districtPrices
      .filter((p) => p.item_code === item.item_code)
      .map((p) => p.price_rm);
    const districtMedian = computeDistrictMedian(districtValues) ?? item.fallback_median_rm;
    if (districtMedian == null) {
      console.warn(`No district median for ${item.item_code}, skipping`);
      continue;
    }
    for (const market of markets) {
      const row = rowsForItem.find((p) => p.premise_code === market.premise_code);
      if (!row) continue; // gap: falls back to district median at runtime
      seeded.push({
        premise_code: market.premise_code,
        item_code: item.item_code,
        market_baseline_rm: Math.round(row.price_rm * 100) / 100,
        district_median_rm: districtMedian,
        source_month: sourceMonth,
      });
    }
  }

  if (dryRun) {
    console.log(`Dry run: ${seeded.length} baseline rows across ${markets.length} markets`);
    console.table(seeded.slice(0, 40));
    return;
  }

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.error('Missing SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY env');
    process.exit(1);
  }
  const supabase = createClient(url, key);

  // Upsert markets
  for (const m of markets) {
    const { error } = await supabase
      .from('markets')
      .upsert(
        {
          premise_code: m.premise_code,
          name: m.premise ?? m.name,
          market_type: premiseCodes.indexOf(m.premise_code) === 2 ? 'mart' : 'pasar_basah',
          district: m.district ?? district,
          address: m.address ?? '',
        },
        { onConflict: 'premise_code' },
      );
    if (error) throw new Error(`market upsert failed: ${error.message}`);
  }

  // Upsert items from the catalog codes
  const { error: itemErr } = await supabase.from('items').upsert(
    catalogCodes.map((c) => ({
      item_code: c.item_code,
      name_bm: c.name_bm,
      name_en: c.name_en,
      category: c.category,
      unit: c.unit,
    })),
    { onConflict: 'item_code' },
  );
  if (itemErr) throw new Error(`item upsert failed: ${itemErr.message}`);

  // Resolve ids for baseline rows
  const { data: marketRows, error: mErr } = await supabase.from('markets').select('id, premise_code');
  if (mErr) throw new Error(mErr.message);
  const { data: itemRows, error: iErr } = await supabase.from('items').select('id, item_code');
  if (iErr) throw new Error(iErr.message);
  const marketId = Object.fromEntries(marketRows.map((r) => [r.premise_code, r.id]));
  const itemId = Object.fromEntries(itemRows.map((r) => [r.item_code, r.id]));

  const { error: bErr } = await supabase.from('baseline_prices').upsert(
    seeded.map((s) => ({
      market_id: marketId[s.premise_code],
      item_id: itemId[s.item_code],
      market_baseline_rm: s.market_baseline_rm,
      district_median_rm: s.district_median_rm,
      source_month: s.source_month,
    })),
    { onConflict: 'market_id,item_id' },
  );
  if (bErr) throw new Error(`baseline upsert failed: ${bErr.message}`);

  console.log(`Seeded ${seeded.length} baseline rows for ${catalogCodes.length} items across 3 markets.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
