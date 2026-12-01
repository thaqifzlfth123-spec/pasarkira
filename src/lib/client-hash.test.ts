import { describe, it, expect, beforeEach } from 'vitest';
import { clientHash } from './client-hash';

describe('clientHash', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('is stable across calls', () => {
    const a = clientHash();
    const b = clientHash();
    expect(a).toBe(b);
  });

  it('is a non-empty string', () => {
    expect(typeof clientHash()).toBe('string');
    expect(clientHash().length).toBeGreaterThan(0);
  });

  it('gives a fresh value per storage key', () => {
    const a = clientHash();
    localStorage.removeItem('pasarkira_client_hash');
    const b = clientHash();
    expect(a).not.toBe(b);
  });
});
