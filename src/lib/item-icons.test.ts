import { describe, it, expect } from 'vitest';
import { readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { CATALOG } from './catalog';
import { ITEM_ICON_CODES, itemIconSrc } from './item-icons';

const ROOT = resolve(__dirname, '..', '..');
const itemsDir = resolve(ROOT, 'public', 'items');

function readIcon(itemCode: string): string {
  return readFileSync(resolve(itemsDir, `${itemCode}.svg`), 'utf8');
}

describe('item icon files', () => {
  it('has an SVG file for every catalog item, valid and under 4096 bytes', () => {
    expect(CATALOG.length).toBeGreaterThan(0);
    for (const item of CATALOG) {
      const path = resolve(itemsDir, `${item.item_code}.svg`);
      const size = statSync(path).size;
      expect(size).toBeLessThan(4096);
      const svg = readIcon(item.item_code);
      expect(svg.trimStart().startsWith('<svg')).toBe(true);
      expect(svg).toContain('viewBox="0 0 64 64"');
      expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');
    }
  });

  it('keeps a category fallback SVG for all four categories', () => {
    for (const category of ['ikan', 'sayur', 'ayam', 'kering'] as const) {
      const path = resolve(itemsDir, `_category-${category}.svg`);
      const size = statSync(path).size;
      expect(size).toBeLessThan(4096);
      const svg = readFileSync(path, 'utf8');
      expect(svg.trimStart().startsWith('<svg')).toBe(true);
      expect(svg).toContain('viewBox="0 0 64 64"');
      expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');
    }
  });

  it('covers every catalog item in ITEM_ICON_CODES', () => {
    for (const item of CATALOG) {
      expect(ITEM_ICON_CODES.has(item.item_code)).toBe(true);
    }
  });

  it('returns the per-item file for a known item_code', () => {
    expect(itemIconSrc({ item_code: 'od-kangkung', category: 'sayur' })).toBe(
      '/items/od-kangkung.svg',
    );
  });

  it('falls back to the category icon for an unknown item_code', () => {
    expect(itemIconSrc({ item_code: 'od-nosuchthing', category: 'sayur' })).toBe(
      '/items/_category-sayur.svg',
    );
  });
});
