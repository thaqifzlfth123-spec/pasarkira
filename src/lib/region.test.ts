import { describe, it, expect } from 'vitest';
import { isInServiceArea, KL_CENTRE } from './region';

describe('KL & Selangor service area', () => {
  it('accepts KL and Selangor towns', () => {
    expect(isInServiceArea(KL_CENTRE)).toBe(true);
    expect(isInServiceArea({ lat: 3.0733, lng: 101.5185 })).toBe(true); // Shah Alam
    expect(isInServiceArea({ lat: 3.0512, lng: 101.4488 })).toBe(true); // Klang
    expect(isInServiceArea({ lat: 2.9922, lng: 101.7879 })).toBe(true); // Kajang
    expect(isInServiceArea({ lat: 3.2432, lng: 101.6655 })).toBe(true); // Selayang
    expect(isInServiceArea({ lat: 2.9213, lng: 101.6559 })).toBe(true); // Cyberjaya
    expect(isInServiceArea({ lat: 2.7456, lng: 101.7072 })).toBe(true); // Sepang / KLIA
  });

  it('rejects locations outside KL and Selangor', () => {
    expect(isInServiceArea({ lat: 2.7297, lng: 101.9381 })).toBe(false); // Seremban (Negeri Sembilan)
    expect(isInServiceArea({ lat: 2.815, lng: 101.797 })).toBe(false); // Nilai (Negeri Sembilan)
    expect(isInServiceArea({ lat: 5.417, lng: 100.331 })).toBe(false); // Penang
    expect(isInServiceArea({ lat: 1.4927, lng: 103.7414 })).toBe(false); // Johor Bahru
    expect(isInServiceArea({ lat: 51.5, lng: -0.1 })).toBe(false); // London
  });
});
