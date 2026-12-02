import { describe, it, expect } from 'vitest';
import { t, DICT_MS, DICT_EN, type Lang, type I18nKey } from './i18n';

describe('i18n dictionary', () => {
  it('returns non-empty strings for both languages', () => {
    expect(t('ms', 'basketTitle')).not.toBe('');
    expect(t('en', 'basketTitle')).not.toBe('');
  });

  it('ms and en dictionaries share the same key set', () => {
    expect(Object.keys(DICT_MS).sort()).toEqual(Object.keys(DICT_EN).sort());
  });

  it('every key resolves for both languages', () => {
    const keys = Object.keys(DICT_EN) as I18nKey[];
    expect(keys.length).toBeGreaterThan(30);
    for (const key of keys) {
      expect(t('ms', key)).not.toBe('');
      expect(t('en', key)).not.toBe('');
    }
  });

  it('contains no em dash in any UI string (R-02)', () => {
    for (const dict of [DICT_MS, DICT_EN]) {
      for (const value of Object.values(dict)) {
        expect(value.includes('\u2014')).toBe(false);
      }
    }
  });

  it('uses natural Malay shopper terms (Bakul, Sorotan, Pasar basah)', () => {
    expect(t('ms', 'basketTitle')).toContain('Bakul');
    expect(t('ms', 'spotlightTitle')).toContain('Sorotan');
    expect(t('ms', 'typeWetLabel')).toBe('Pasar basah');
    expect(t('ms', 'marketsCount')).toBe('pasar');
    expect(t('en', 'marketSingular')).toBe('market');
    expect(t('en', 'marketsCount')).toBe('markets');
  });
});
