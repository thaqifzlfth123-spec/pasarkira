'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Settings as SettingsIcon, Heart, ShoppingBasket, PlusCircle, ChevronRight, UserRound, LogOut, Cloud, CheckCircle2 } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { OpenBadge } from '@/components/OpenBadge';
import { FavouriteButton } from '@/components/FavouriteButton';
import { useAuth } from '@/components/AuthProvider';
import { t } from '@/lib/i18n';
import { loadLang, loadBasket, subscribeBasket, subscribeLang } from '@/lib/basket-store';
import { loadFavourites, subscribeFavourites } from '@/lib/favourites';
import { loadContributions, subscribeContributions, type LocalContribution } from '@/lib/contributions';
import { formatItemUnit } from '@/lib/catalog';
import { useMeta } from '@/lib/use-meta';
import type { Lang } from '@/lib/types';

interface RemoteContribution {
  id: string;
  kind: 'price';
  marketId: string;
  marketName: string;
  itemId: string;
  itemNameBm: string;
  itemNameEn: string;
  unit: string;
  priceRm: number;
  status: string;
  createdAt: string;
}

function formatWhen(iso: string, lang: Lang): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(0, Math.round(diffMs / 60000));
  if (mins < 60) return lang === 'ms' ? 'Baru saja' : 'Just now';
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return lang === 'ms' ? `${hrs}j lalu` : `${hrs}h ago`;
  const days = Math.max(1, Math.round(hrs / 24));
  return lang === 'ms' ? `${days} hari lalu` : `${days}d ago`;
}

export default function MePage() {
  const router = useRouter();
  const [lang, setLang] = useState<Lang>('ms');
  const [basketCount, setBasketCount] = useState<number | null>(null);
  const [clientId, setClientId] = useState('');
  const [favIds, setFavIds] = useState<string[]>([]);
  const [localContribs, setLocalContribs] = useState<LocalContribution[]>([]);
  const [remoteContribs, setRemoteContribs] = useState<RemoteContribution[]>([]);
  const [avatarBroken, setAvatarBroken] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const { meta } = useMeta();
  const { user, accessToken, syncStatus, signOut } = useAuth();

  useEffect(() => {
    setLang(loadLang());
    setBasketCount(loadBasket().length);
    setFavIds(loadFavourites());
    setLocalContribs(loadContributions());

    const unsubLang = subscribeLang(setLang);
    const unsubFav = subscribeFavourites(setFavIds);
    const unsubBasket = subscribeBasket((next) => setBasketCount(next.length));
    const unsubContrib = subscribeContributions(setLocalContribs);
    return () => {
      unsubLang();
      unsubFav();
      unsubBasket();
      unsubContrib();
    };
  }, []);

  useEffect(() => {
    let active = true;
    import('@/lib/client-hash').then(({ clientHash }) => {
      if (!active) return;
      const hash = clientHash();
      setClientId(hash.slice(0, 8));
      const headers: HeadersInit = accessToken
        ? { authorization: `Bearer ${accessToken}` }
        : {};
      fetch(`/api/contributions?user_hash=${encodeURIComponent(hash)}`, { headers })
        .then((r) => (r.ok ? r.json() : { contributions: [] }))
        .then((d: { contributions: RemoteContribution[] }) => {
          if (active) setRemoteContribs(d.contributions ?? []);
        })
        .catch(() => {});
    });
    return () => {
      active = false;
    };
  }, [accessToken, user?.id]);

  const favMarkets = useMemo(() => {
    const all = meta?.markets ?? [];
    return favIds
      .map((id) => all.find((m) => m.id === id))
      .filter((m): m is NonNullable<typeof m> => Boolean(m));
  }, [favIds, meta]);

  // Merge DB-backed reports with instant local log, deduping closely matched reports.
  const contributions = useMemo(() => {
    const merged: LocalContribution[] = remoteContribs.map((r) => ({
      id: r.id,
      kind: 'price',
      marketId: r.marketId,
      marketName: r.marketName,
      itemId: r.itemId,
      itemName: lang === 'ms' ? r.itemNameBm : r.itemNameEn,
      unit: r.unit,
      priceRm: r.priceRm,
      status: r.status,
      createdAt: r.createdAt,
    }));

    for (const loc of localContribs) {
      const duplicate = merged.some(
        (m) =>
          m.kind === loc.kind &&
          m.marketId === loc.marketId &&
          m.itemId === loc.itemId &&
          m.priceRm === loc.priceRm &&
          Math.abs(new Date(m.createdAt).getTime() - new Date(loc.createdAt).getTime()) < 60_000,
      );
      if (!duplicate) merged.push(loc);
    }

    return merged.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [remoteContribs, localContribs, lang]);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      router.replace('/welcome');
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <AppShell title={t(lang, 'meTitle')}>
      {/* Signed-in Google profile bar (only shown when signed in; guest entry lives on /welcome) */}
      {user && (
        <section className="flex flex-col gap-3 rounded-card border border-emerald/25 bg-card p-4 shadow-sm">
          <div className="flex items-center gap-3">
            {user.avatarUrl && !avatarBroken ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={user.avatarUrl}
                alt={user.name}
                width={44}
                height={44}
                referrerPolicy="no-referrer"
                onError={() => setAvatarBroken(true)}
                className="h-11 w-11 shrink-0 rounded-full border border-line object-cover"
              />
            ) : (
              <div
                aria-hidden="true"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald text-base font-extrabold text-white"
              >
                {(user.name || user.email || 'P').charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <p className="truncate text-base font-extrabold text-ink">{user.name}</p>
                <span className="inline-flex items-center gap-1 rounded-badge bg-savings px-2 py-0.5 text-[11px] font-bold text-emerald">
                  <CheckCircle2 size={11} aria-hidden="true" />
                  {t(lang, 'accountConnectedBadge')}
                </span>
              </div>
              {user.email && <p className="truncate text-xs font-medium text-muted">{user.email}</p>}
            </div>
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-line/70 pt-2.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted">
              <Cloud size={14} className="text-emerald" aria-hidden="true" />
              {syncStatus === 'syncing'
                ? t(lang, 'syncStatusSyncing')
                : syncStatus === 'error'
                  ? t(lang, 'syncStatusError')
                  : t(lang, 'syncStatusSynced')}
            </span>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              disabled={signingOut}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-control border border-line bg-paper px-3 text-xs font-bold text-muted transition hover:border-spike/40 hover:text-spike disabled:opacity-50"
            >
              <LogOut size={13} aria-hidden="true" />
              {signingOut ? t(lang, 'signingOut') : t(lang, 'signOut')}
            </button>
          </div>
        </section>
      )}

      {/* Favourite Markets */}
      <section className="flex flex-col gap-3 rounded-card border border-line bg-card p-4 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-[19px] font-bold">
            <Heart size={18} className="fill-terracotta text-terracotta" aria-hidden="true" />
            {t(lang, 'favouritesTitle')}
          </h2>
          <span className="rm-nums text-sm font-bold text-muted">{favMarkets.length}</span>
        </div>

        {favMarkets.length === 0 ? (
          <p className="text-sm font-medium text-muted">{t(lang, 'favouritesEmpty')}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {favMarkets.map((m) => (
              <li
                key={m.id}
                className="flex items-center justify-between gap-2 rounded-control border border-line bg-paper/60 p-3"
              >
                <Link href={`/market/${m.id}`} className="min-w-0 flex-1">
                  <p className="truncate text-base font-bold text-ink hover:text-emerald">{m.name}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <OpenBadge market={m} lang={lang} compact />
                    {m.district && (
                      <span className="text-xs font-medium text-muted">{m.district}</span>
                    )}
                  </div>
                </Link>
                <FavouriteButton marketId={m.id} lang={lang} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* My Contributions */}
      <section className="flex flex-col gap-3 rounded-card border border-line bg-card p-4 shadow-sm">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-[19px] font-bold">{t(lang, 'myContributions')}</h2>
          <span className="rm-nums rounded-badge bg-savings px-2.5 py-0.5 text-xs font-bold text-emerald">
            {contributions.length} {t(lang, 'contributionsCount')}
          </span>
        </div>

        {contributions.length === 0 ? (
          <p className="text-sm font-medium text-muted">{t(lang, 'contributionsEmpty')}</p>
        ) : (
          <ul className="divide-y divide-line/60">
            {contributions.slice(0, 10).map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-2 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-ink">
                    {c.kind === 'market' ? `${t(lang, 'addMarket')}: ${c.marketName}` : c.itemName || c.marketName}
                  </p>
                  <p className="truncate text-xs font-medium text-muted">
                    {c.kind === 'price' ? `${c.marketName}${c.unit ? ` · ${formatItemUnit({ unit: c.unit }, lang)}` : ''}` : t(lang, 'pendingReview')}
                    {' · '}
                    {formatWhen(c.createdAt, lang)}
                  </p>
                </div>
                {c.priceRm != null && (
                  <span className="rm-nums shrink-0 whitespace-nowrap text-sm font-extrabold text-emerald">
                    RM {c.priceRm.toFixed(2)}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}

        <div className="grid grid-cols-2 gap-2 pt-1">
          <Link
            href="/update"
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-control bg-emerald px-3 text-sm font-bold text-white"
          >
            <PlusCircle size={16} aria-hidden="true" />
            {t(lang, 'goToUpdate')}
          </Link>
          <Link
            href="/market/new"
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-control border border-line bg-card px-3 text-sm font-bold text-ink hover:border-emerald/40"
          >
            {t(lang, 'addMarket')}
          </Link>
        </div>
      </section>

      {/* Saved Basket + Device Summary */}
      <section className="flex flex-col gap-3 rounded-card border border-line bg-card p-4 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShoppingBasket size={18} className="text-emerald" aria-hidden="true" />
            <span className="text-base font-bold">{t(lang, 'savedBaskets')}</span>
          </div>
          <span className="rm-nums text-base font-extrabold text-emerald">
            {basketCount != null ? basketCount : '-'}
          </span>
        </div>
        <p className="text-xs font-medium text-muted">
          {user ? (
            t(lang, 'syncedToGoogle')
          ) : (
            <>
              {t(lang, 'savedLocally')}
              {clientId ? ` · ID ${clientId}` : ''}
            </>
          )}
        </p>
        <Link
          href="/compare"
          className="inline-flex items-center gap-1 text-sm font-bold text-emerald hover:underline"
        >
          {t(lang, 'goToCompare')}
          <ChevronRight size={14} aria-hidden="true" />
        </Link>
      </section>

      {!user && (
        <Link
          href="/welcome?next=/me"
          className="flex min-h-[48px] items-center justify-between gap-2 rounded-control border border-line bg-card px-4 text-sm font-bold text-ink hover:border-emerald/40"
        >
          <span className="inline-flex items-center gap-2">
            <UserRound size={18} className="text-emerald" aria-hidden="true" />
            <span>{t(lang, 'guestModeLabel')}</span>
          </span>
          <span className="inline-flex items-center gap-1 text-emerald">
            {t(lang, 'switchToGoogle')}
            <ChevronRight size={15} aria-hidden="true" />
          </span>
        </Link>
      )}

      <Link
        href="/settings"
        className="flex min-h-[48px] items-center justify-center gap-2 rounded-control border border-line bg-card text-[16px] font-bold text-ink hover:border-emerald/40"
      >
        <SettingsIcon size={20} aria-hidden="true" />
        {lang === 'en' ? 'Settings' : 'Tetapan'}
      </Link>
    </AppShell>
  );
}
