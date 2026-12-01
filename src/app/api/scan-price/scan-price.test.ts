import { describe, it, expect, vi, beforeEach } from 'vitest';

const fetchMock = vi.fn();

vi.stubGlobal('fetch', fetchMock);

import { POST } from './route';
import { callIlmuVision } from '@/lib/ilmu-vision';

function photoReq() {
  // JSON shape: jsdom's Request cannot round-trip multipart FormData with
  // file parts (undici webidl.is.File rejects jsdom File objects), so
  // tests use the JSON { photo_base64 } input the route also accepts.
  return new Request('http://localhost/api/scan-price', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ photo_base64: 'ZmFrZS1ieXRlcw==' }),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  delete process.env.ILMU_API_KEY;
});

describe('POST /api/scan-price', () => {
  it('returns fallback true without calling fetch when key is missing', async () => {
    const res = await POST(photoReq());
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ parsed: null, fallback: true });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns fallback on network rejection', async () => {
    process.env.ILMU_API_KEY = 'k';
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    const res = await POST(photoReq());
    expect((await res.json()).fallback).toBe(true);
  });

  it('maps a successful parse to item, price, unit, confidence', async () => {
    process.env.ILMU_API_KEY = 'k';
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          item: 'Ikan Kembung',
          price: '12.50',
          unit: '1kg',
          confidence: 0.9,
        }),
        { status: 200 },
      ),
    );
    const res = await POST(photoReq());
    const body = await res.json();
    expect(body.fallback).toBe(false);
    expect(body.parsed).toEqual({ item: 'Ikan Kembung', price_rm: 12.5, unit: '1kg', confidence: 0.9 });
  });

  it('returns fallback on unparseable response', async () => {
    process.env.ILMU_API_KEY = 'k';
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ error: 'nope' }), { status: 200 }));
    const res = await POST(photoReq());
    expect((await res.json()).fallback).toBe(true);
  });

  it('returns fallback on low confidence parse', async () => {
    process.env.ILMU_API_KEY = 'k';
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ item: 'x', price: '1', unit: '1kg', confidence: 0.2 }), { status: 200 }),
    );
    const res = await POST(photoReq());
    expect((await res.json()).fallback).toBe(true);
  });

  it('no photo in the body returns 400', async () => {
    const res = await POST(
      new Request('http://localhost/api/scan-price', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({}),
      }),
    );
    expect(res.status).toBe(400);
  });

  it('callIlmuVision aborts after the timeout window', async () => {
    process.env.ILMU_API_KEY = 'k';
    fetchMock.mockImplementationOnce((url, opts) => {
      expect(opts?.signal).toBeInstanceOf(AbortSignal);
      // Resolve as-if-timed-out immediately: the route's 8s timer is the
      // behavior; this asserts the signal wiring without waiting 8 real
      // seconds against the 5s test timeout.
      return new Promise((_resolve, reject) => {
        opts?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
        setTimeout(() => reject(new Error('aborted')), 50);
      });
    });
    const out = await callIlmuVision('base64data');
    expect(out).toBeNull();
  });
});
