import { describe, it, expect } from 'vitest';
import { formatPlaceLabel } from './reverse-geocode';

describe('formatPlaceLabel', () => {
  it('formats suburb + Selangor as Daerah, Negeri', () => {
    expect(formatPlaceLabel({ suburb: 'Subang Jaya', state: 'Selangor' })).toBe(
      'Subang Jaya, Selangor',
    );
  });

  it('normalizes Wilayah Persekutuan Kuala Lumpur to Kuala Lumpur', () => {
    expect(
      formatPlaceLabel({
        suburb: 'Cheras',
        state: 'Wilayah Persekutuan Kuala Lumpur',
      }),
    ).toBe('Cheras, Kuala Lumpur');
  });

  it('deduplicates when locality and state are identical', () => {
    expect(
      formatPlaceLabel({
        city: 'Kuala Lumpur',
        state: 'Wilayah Persekutuan Kuala Lumpur',
      }),
    ).toBe('Kuala Lumpur');
  });

  it('returns null on empty address', () => {
    expect(formatPlaceLabel({})).toBeNull();
    expect(formatPlaceLabel(undefined)).toBeNull();
  });
});
