import { describe, it, expect, beforeEach } from 'vitest';
import {
  addBasketHistoryEntry,
  deleteBasketHistoryEntry,
  loadBasketHistory,
  saveBasketHistory,
  sanitizeHistoryList,
} from './basket-history';

beforeEach(() => {
  localStorage.clear();
});

describe('basket-history store', () => {
  it('adds, loads, and deletes saved basket snapshots', () => {
    expect(loadBasketHistory()).toEqual([]);

    const afterAdd = addBasketHistoryEntry({
      items: [{ item_id: 'i1', qty: 2 }],
      bestMarketName: 'Pasar Chow Kit',
      bestTotalRm: 45.5,
    });
    expect(afterAdd).toHaveLength(1);
    expect(afterAdd[0]).toMatchObject({
      items: [{ item_id: 'i1', qty: 2 }],
      bestMarketName: 'Pasar Chow Kit',
      bestTotalRm: 45.5,
    });

    const afterDelete = deleteBasketHistoryEntry(afterAdd[0].id);
    expect(afterDelete).toEqual([]);
  });

  it('sanitizes malformed entries and caps list at 20 newest', () => {
    const clean = sanitizeHistoryList([
      null,
      { id: '', savedAt: '2026-12-06T00:00:00Z', items: [{ item_id: 'i1', qty: 1 }] },
      { id: 'ok-1', savedAt: '2026-12-06T01:00:00Z', items: [{ item_id: 'i1', qty: 1 }] },
      { id: 'ok-2', savedAt: '2026-12-06T02:00:00Z', items: [{ item_id: 'i2', qty: 3 }], bestTotalRm: 20.129 },
    ]);
    expect(clean.map((e) => e.id)).toEqual(['ok-2', 'ok-1']);
    expect(clean[0].bestTotalRm).toBe(20.13);

    saveBasketHistory(clean, 'remote');
    expect(loadBasketHistory()).toHaveLength(2);
  });
});
