import { describe, it, expect } from 'vitest';
import { filterPremises, filterPriceRows, computeDistrictMedian } from './filter.mjs';

const premises = [
  { premise_code: 'P001', district: 'KL' },
  { premise_code: 'P002', district: 'KL' },
  { premise_code: 'P003', district: 'KL' },
  { premise_code: 'P999', district: 'JB' },
];

const priceRows = [
  { premise_code: 'P001', item_code: 'od-kangkung', price_rm: 3.5 },
  { premise_code: 'P002', item_code: 'od-kangkung', price_rm: 4.0 },
  { premise_code: 'P003', item_code: 'od-kangkung', price_rm: 5.25 },
  { premise_code: 'P001', item_code: 'od-sawi', price_rm: 4.0 },
  { premise_code: 'P999', item_code: 'od-sawi', price_rm: 99 },
  { premise_code: 'P001', item_code: 'od-tomato', price_rm: -2 },
  { premise_code: 'P002', item_code: 'od-tomato', price_rm: 6 },
];

describe('filterPremises', () => {
  it('keeps only the wanted premise codes', () => {
    const out = filterPremises(premises, ['P001', 'P002', 'P003']);
    expect(out.map((p) => p.premise_code).sort()).toEqual(['P001', 'P002', 'P003']);
  });

  it('drops unknown codes', () => {
    const out = filterPremises(premises, ['P001']);
    expect(out).toHaveLength(1);
  });
});

describe('filterPriceRows', () => {
  it('filters by premise and item codes', () => {
    const out = filterPriceRows(priceRows, {
      premiseCodes: ['P001', 'P002'],
      itemCodes: ['od-kangkung', 'od-sawi'],
    });
    expect(out).toHaveLength(3);
  });

  it('drops negative price rows', () => {
    const out = filterPriceRows(priceRows, {
      premiseCodes: ['P001', 'P002'],
      itemCodes: ['od-tomato'],
    });
    expect(out).toHaveLength(1);
    expect(out[0].price_rm).toBe(6);
  });
});

describe('computeDistrictMedian', () => {
  it('returns the middle value for odd counts', () => {
    expect(computeDistrictMedian([3.5, 4.0, 5.25])).toBe(4.0);
  });

  it('averages the two middle values for even counts', () => {
    expect(computeDistrictMedian([3.5, 4.0, 5.0, 6.0])).toBe(4.5);
  });

  it('rounds to 2 decimals', () => {
    expect(computeDistrictMedian([3.0, 4.0, 5.333])).toBe(4.0);
    expect(computeDistrictMedian([1.0, 1.005, 2.0])).toBe(1.0);
  });

  it('returns null for empty input', () => {
    expect(computeDistrictMedian([])).toBeNull();
  });

  it('handles identical values', () => {
    expect(computeDistrictMedian([2.5, 2.5, 2.5])).toBe(2.5);
  });
});
