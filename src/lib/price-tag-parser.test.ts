import { describe, it, expect } from 'vitest';
import { parsePriceTagText } from './price-tag-parser';

describe('parsePriceTagText', () => {
  it('parses a Malay wet-market fish price sign', () => {
    const out = parsePriceTagText('IKAN KEMBUNG SEGAR\nRM 14.50 / KG');
    expect(out).toMatchObject({
      item: 'Ikan Kembung',
      price_rm: 14.5,
      unit: '1kg',
    });
  });

  it('parses chicken sign with 500g unit and no space after RM', () => {
    const out = parsePriceTagText('Dada Ayam\nRM7.50 500g');
    expect(out).toMatchObject({
      item: 'Dada Ayam',
      price_rm: 7.5,
      unit: '500g',
    });
  });

  it('parses vegetable bunch price sign with comma decimal', () => {
    const out = parsePriceTagText('Kangkung\nRM 2,50 / ikat');
    expect(out).toMatchObject({
      price_rm: 2.5,
      unit: '1 ikat',
    });
  });

  it('falls back to standalone decimal price when RM prefix is missing', () => {
    const out = parsePriceTagText('Cili Merah\n12.80');
    expect(out).toMatchObject({
      item: 'Cili Merah',
      price_rm: 12.8,
    });
  });

  it('keeps exact cents when OCR inserts spaces or dot-like symbols in supermarket tags (e.g. RM 3.69)', () => {
    expect(parsePriceTagText('TIMUN - KG\n(3586)\nRM 3. 69 /KG')).toMatchObject({
      item: 'Timun',
      price_rm: 3.69,
      unit: '1kg',
    });
    expect(parsePriceTagText('TIMUN - KG\nRM 3 · 69 /KG')).toMatchObject({
      item: 'Timun',
      price_rm: 3.69,
      unit: '1kg',
    });
    expect(parsePriceTagText('TIMUN - KG\nRM 3 69 /KG\nPRODUCT SKU 7478')).toMatchObject({
      item: 'Timun',
      price_rm: 3.69,
      unit: '1kg',
    });
    expect(parsePriceTagText('TIMUN - KG\nfw 3.69 /KG')).toMatchObject({
      item: 'Timun',
      price_rm: 3.69,
      unit: '1kg',
    });
    expect(parsePriceTagText('TIMUN - KG\nRM 3\n3.69 /KG')).toMatchObject({
      item: 'Timun',
      price_rm: 3.69,
      unit: '1kg',
    });
  });

  it('still supports whole-Ringgit signs like RM 12 /KG', () => {
    expect(parsePriceTagText('Ayam Standard\nRM 12 /KG')).toMatchObject({
      item: 'Ayam Standard',
      price_rm: 12,
      unit: '1kg',
    });
  });

  it('returns null when no valid price is present', () => {
    expect(parsePriceTagText('Pasar Chow Kit Buka 6 pagi')).toBeNull();
    expect(parsePriceTagText('')).toBeNull();
  });
});
