import { NextResponse } from 'next/server';
import { getAuthUserFromRequest } from '@/lib/auth-server';
import { backfillReportsForUser, getUserProfile, upsertUserProfile } from '@/lib/db';
import {
  mergeBasketHistory,
  mergeBaskets,
  mergeClientHashes,
  mergeFavourites,
  sanitizeBasket,
  sanitizeBasketHistory,
  sanitizeFavourites,
  sanitizeLang,
  sanitizeTextScale,
} from '@/lib/account-sync';

function isMissingTableError(err: unknown): boolean {
  const e = err as { code?: string; message?: string } | null;
  if (!e) return false;
  return (
    e.code === '42P01' ||
    e.code === 'PGRST205' ||
    (typeof e.message === 'string' && /relation .* does not exist|Could not find the table/i.test(e.message))
  );
}

export async function GET(request: Request): Promise<NextResponse> {
  const authUser = await getAuthUserFromRequest(request);
  if (!authUser) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  try {
    const profile = await getUserProfile(authUser.id);
    if (!profile) {
      return NextResponse.json({ profile: null });
    }
    return NextResponse.json({
      profile: {
        favourites: sanitizeFavourites(profile.favourite_market_ids),
        basket: sanitizeBasket(profile.basket),
        basketHistory: sanitizeBasketHistory(profile.basket_history),
        lang: sanitizeLang(profile.lang),
        textScale: sanitizeTextScale(profile.text_scale),
        updatedAt: profile.updated_at,
      },
    });
  } catch (e) {
    if (isMissingTableError(e)) {
      return NextResponse.json({ error: 'sync_table_missing' }, { status: 503 });
    }
    console.error('account sync get failed', e);
    return NextResponse.json({ error: 'sync_failed' }, { status: 500 });
  }
}

interface SyncBody {
  mode?: unknown;
  favourites?: unknown;
  basket?: unknown;
  basketHistory?: unknown;
  lang?: unknown;
  textScale?: unknown;
  clientHash?: unknown;
}

export async function POST(request: Request): Promise<NextResponse> {
  const authUser = await getAuthUserFromRequest(request);
  if (!authUser) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  let body: SyncBody;
  try {
    body = (await request.json()) as SyncBody;
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 });
  }

  const mode = body.mode === 'replace' ? 'replace' : 'merge';
  const localFavourites = sanitizeFavourites(body.favourites);
  const localBasket = sanitizeBasket(body.basket);
  const localHistory = sanitizeBasketHistory(body.basketHistory);
  const localLang = sanitizeLang(body.lang);
  const localTextScale = sanitizeTextScale(body.textScale);
  const clientHash =
    typeof body.clientHash === 'string' ? body.clientHash.trim().slice(0, 128) : '';

  try {
    const existing = await getUserProfile(authUser.id);

    const nextFavourites =
      mode === 'merge' && existing
        ? mergeFavourites(existing.favourite_market_ids ?? [], localFavourites)
        : localFavourites;

    const nextBasket =
      mode === 'merge' && existing
        ? mergeBaskets(existing.basket ?? [], localBasket)
        : localBasket;

    const nextHistory =
      mode === 'merge' && existing
        ? mergeBasketHistory(existing.basket_history ?? [], localHistory)
        : localHistory;

    const nextLang =
      mode === 'merge' && existing?.lang ? sanitizeLang(existing.lang) : localLang;

    const nextTextScale =
      mode === 'merge' && existing?.text_scale
        ? sanitizeTextScale(existing.text_scale)
        : localTextScale;

    const linkedHashes = mergeClientHashes(existing?.linked_client_hashes, clientHash);

    const saved = await upsertUserProfile({
      user_id: authUser.id,
      email: authUser.email || null,
      full_name: authUser.name || null,
      avatar_url: authUser.avatarUrl,
      favourite_market_ids: nextFavourites,
      basket: nextBasket,
      basket_history: nextHistory,
      lang: nextLang,
      text_scale: nextTextScale,
      linked_client_hashes: linkedHashes,
    });

    if (clientHash) {
      await backfillReportsForUser(authUser.id, clientHash);
    }

    return NextResponse.json({
      favourites: sanitizeFavourites(saved.favourite_market_ids),
      basket: sanitizeBasket(saved.basket),
      basketHistory: sanitizeBasketHistory(saved.basket_history),
      lang: sanitizeLang(saved.lang),
      textScale: sanitizeTextScale(saved.text_scale),
      updatedAt: saved.updated_at,
    });
  } catch (e) {
    if (isMissingTableError(e)) {
      return NextResponse.json({ error: 'sync_table_missing' }, { status: 503 });
    }
    console.error('account sync post failed', e);
    return NextResponse.json({ error: 'sync_failed' }, { status: 500 });
  }
}
