/**
 * Regenerates scripts/lib/catalog-codes.json from src/lib/catalog.ts so the
 * seed script and the app share one source of truth for item codes.
 * Run: npx tsx scripts/gen-catalog-json.ts
 */
import { writeFileSync } from 'node:fs';
import { CATALOG } from '../src/lib/catalog';

const codes = CATALOG.map(({ item_code, name_bm, name_en, category, unit }) => ({
  item_code,
  name_bm,
  name_en,
  category,
  unit,
  fallback_median_rm: null,
}));

writeFileSync(
  new URL('./lib/catalog-codes.json', import.meta.url),
  JSON.stringify(codes, null, 2) + '\n',
);
console.log(`Wrote ${codes.length} item codes`);
