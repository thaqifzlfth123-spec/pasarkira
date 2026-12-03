import { describe, it, expect } from 'vitest';
import { readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  MARKET_FALLBACK_KEYS,
  MARKET_IMAGE_CODES,
  MARKET_IMAGE_FILES,
  marketFallbackImageSrc,
  marketImageSrc,
} from './market-images';

const ROOT = resolve(__dirname, '..', '..');
const marketsDir = resolve(ROOT, 'public', 'markets');

function expectValidMarketSvg(filename: string) {
  const path = resolve(marketsDir, filename);
  const size = statSync(path).size;
  expect(size).toBeGreaterThan(0);
  expect(size).toBeLessThan(4096);
  const svg = readFileSync(path, 'utf8');
  expect(svg.trimStart().startsWith('<svg')).toBe(true);
  expect(svg).toContain('viewBox="0 0 320 180"');
  expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');
}

function expectValidMarketAsset(filename: string) {
  if (filename.endsWith('.svg')) {
    expectValidMarketSvg(filename);
    return;
  }
  const path = resolve(marketsDir, filename);
  const buf = readFileSync(path);
  expect(buf.length).toBeGreaterThan(0);
  expect(buf.length).toBeLessThan(512 * 1024);
  if (filename.endsWith('.jpg') || filename.endsWith('.jpeg')) {
    // JPEG SOI marker: 0xFF 0xD8
    expect(buf[0]).toBe(0xff);
    expect(buf[1]).toBe(0xd8);
  }
}

describe('market image files and resolver', () => {
  it('has a valid image file for every code in MARKET_IMAGE_CODES', () => {
    expect(MARKET_IMAGE_CODES.size).toBeGreaterThanOrEqual(3);
    for (const code of MARKET_IMAGE_CODES) {
      expectValidMarketAsset(MARKET_IMAGE_FILES[code]);
    }
  });

  it('has a valid fallback SVG for every market type and subtype', () => {
    for (const key of MARKET_FALLBACK_KEYS) {
      expectValidMarketSvg(`_type-${key}.svg`);
    }
  });

  it('returns the dedicated per-market image for known premise codes', () => {
    expect(marketImageSrc({ premise_code: 'PB01', market_type: 'pasar_basah', market_subtype: null })).toBe(
      '/markets/PB01.jpg',
    );
    expect(marketImageSrc({ premise_code: 'PB02', market_type: 'pasar_basah', market_subtype: null })).toBe(
      '/markets/PB02.jpg',
    );
    expect(marketImageSrc({ premise_code: 'PB07', market_type: 'pasar_basah', market_subtype: null })).toBe(
      '/markets/PB07.jpg',
    );
    expect(marketImageSrc({ premise_code: 'PB16', market_type: 'pasar_basah', market_subtype: null })).toBe(
      '/markets/PB16.jpg',
    );
    expect(marketImageSrc({ premise_code: 'MT01', market_type: 'mart', market_subtype: 'hypermarket' })).toBe(
      '/markets/MT01.svg',
    );
  });

  it('falls back to market_subtype before market_type for user-added and unknown codes', () => {
    expect(
      marketImageSrc({ premise_code: 'user-abc123', market_type: 'pasar_basah', market_subtype: 'pasar_malam' }),
    ).toBe('/markets/_type-pasar_malam.svg');
    expect(
      marketImageSrc({ premise_code: 'OD999', market_type: 'mart', market_subtype: 'supermarket' }),
    ).toBe('/markets/_type-supermarket.svg');
    expect(
      marketImageSrc({ premise_code: 'OD999', market_type: 'mart', market_subtype: 'mini_mart' }),
    ).toBe('/markets/_type-mini_mart.svg');
  });

  it('falls back to market_type when subtype is null, and pasar_basah when unknown', () => {
    expect(
      marketImageSrc({ premise_code: 'user-xyz', market_type: 'mart', market_subtype: null }),
    ).toBe('/markets/_type-mart.svg');
    expect(
      marketFallbackImageSrc({ market_type: undefined, market_subtype: null }),
    ).toBe('/markets/_type-pasar_basah.svg');
  });
});
