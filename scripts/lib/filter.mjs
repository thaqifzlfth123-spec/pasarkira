/**
 * Pure filtering and math helpers for the OpenDOSM seed pipeline.
 * Shared by scripts/seed-opendosm.mjs and filter.test.mjs; no IO here.
 */

/**
 * @param {Array<{premise_code: string, district?: string, [k: string]: unknown}>} rows
 * @param {string[]} wantedPremiseCodes
 */
export function filterPremises(rows, wantedPremiseCodes) {
  const wanted = new Set(wantedPremiseCodes);
  return rows.filter((r) => wanted.has(r.premise_code));
}

/**
 * @param {Array<{premise_code: string, item_code: string, price_rm: number}>} rows
 * @param {{premiseCodes: string[], itemCodes: string[]}} opts
 */
export function filterPriceRows(rows, { premiseCodes, itemCodes }) {
  const premises = new Set(premiseCodes);
  const items = new Set(itemCodes);
  return rows.filter(
    (r) =>
      premises.has(r.premise_code) &&
      items.has(r.item_code) &&
      Number.isFinite(r.price_rm) &&
      r.price_rm > 0,
  );
}

/**
 * Median of price values, 2-decimal rounding; null when empty.
 * @param {number[]} values
 * @returns {number | null}
 */
export function computeDistrictMedian(values) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  return Math.round(median * 100) / 100;
}
