import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/auth-server', () => ({
  getAuthUserFromRequest: vi.fn(),
}));

vi.mock('@/lib/db', () => ({
  getUserProfile: vi.fn(),
  upsertUserProfile: vi.fn(),
  backfillReportsForUser: vi.fn(),
}));

import { GET, POST } from './route';
import { getAuthUserFromRequest } from '@/lib/auth-server';
import { backfillReportsForUser, getUserProfile, upsertUserProfile } from '@/lib/db';

const fakeUser = {
  id: 'u-google-1',
  email: 'ali@gmail.com',
  name: 'Ali Ahmad',
  avatarUrl: 'https://lh3.googleusercontent.com/a/example',
};

function postReq(body: unknown) {
  return new Request('http://localhost/api/account/sync', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: 'Bearer valid-jwt',
    },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getAuthUserFromRequest).mockResolvedValue(fakeUser);
  vi.mocked(getUserProfile).mockResolvedValue(null);
  vi.mocked(backfillReportsForUser).mockResolvedValue(undefined);
  vi.mocked(upsertUserProfile).mockImplementation(async (profile) => ({
    ...profile,
    updated_at: '2026-12-04T08:00:00.000Z',
  }));
});

describe('/api/account/sync', () => {
  it('returns 401 when unauthenticated', async () => {
    vi.mocked(getAuthUserFromRequest).mockResolvedValueOnce(null);
    const getRes = await GET(new Request('http://localhost/api/account/sync'));
    expect(getRes.status).toBe(401);

    vi.mocked(getAuthUserFromRequest).mockResolvedValueOnce(null);
    const postRes = await POST(postReq({ mode: 'merge' }));
    expect(postRes.status).toBe(401);
  });

  it('merges local favourites, basket, and client hash with existing cloud profile', async () => {
    vi.mocked(getUserProfile).mockResolvedValueOnce({
      user_id: fakeUser.id,
      email: fakeUser.email,
      full_name: fakeUser.name,
      avatar_url: fakeUser.avatarUrl,
      favourite_market_ids: ['m-remote'],
      basket: [{ item_id: 'i-remote', qty: 1 }],
      lang: 'en',
      text_scale: 'large',
      linked_client_hashes: ['hash-old'],
      updated_at: '2026-12-03T08:00:00.000Z',
    });

    const res = await POST(
      postReq({
        mode: 'merge',
        favourites: ['m-local', 'm-remote'],
        basket: [{ item_id: 'i-local', qty: 2 }],
        lang: 'ms',
        textScale: 'normal',
        clientHash: 'hash-new',
      }),
    );

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.favourites).toEqual(['m-remote', 'm-local']);
    expect(body.basket).toEqual([
      { item_id: 'i-remote', qty: 1 },
      { item_id: 'i-local', qty: 2 },
    ]);
    expect(body.lang).toBe('en');
    expect(body.textScale).toBe('large');
    expect(upsertUserProfile).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: fakeUser.id,
        linked_client_hashes: ['hash-old', 'hash-new'],
      }),
    );
    expect(backfillReportsForUser).toHaveBeenCalledWith(fakeUser.id, 'hash-new');
  });

  it('replace mode overwrites favourites and basket with latest local state', async () => {
    vi.mocked(getUserProfile).mockResolvedValueOnce({
      user_id: fakeUser.id,
      email: fakeUser.email,
      full_name: fakeUser.name,
      avatar_url: fakeUser.avatarUrl,
      favourite_market_ids: ['m-old'],
      basket: [{ item_id: 'i-old', qty: 3 }],
      lang: 'ms',
      text_scale: 'normal',
      linked_client_hashes: ['hash-old'],
      updated_at: '2026-12-03T08:00:00.000Z',
    });

    const res = await POST(
      postReq({
        mode: 'replace',
        favourites: [],
        basket: [{ item_id: 'i-only', qty: 1 }],
        lang: 'en',
        textScale: 'large',
        clientHash: 'hash-old',
      }),
    );

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.favourites).toEqual([]);
    expect(body.basket).toEqual([{ item_id: 'i-only', qty: 1 }]);
    expect(body.lang).toBe('en');
    expect(body.textScale).toBe('large');
  });

  it('returns 503 when user_profiles table has not been migrated yet', async () => {
    const err = Object.assign(new Error('relation "user_profiles" does not exist'), {
      code: '42P01',
    });
    vi.mocked(getUserProfile).mockRejectedValueOnce(err);

    const res = await POST(postReq({ mode: 'merge', favourites: [], basket: [] }));
    expect(res.status).toBe(503);
    expect((await res.json()).error).toBe('sync_table_missing');
  });
});
