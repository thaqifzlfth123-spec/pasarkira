'use client';

import { useState } from 'react';
import { CheckCircle2, Cloud, LogOut, RefreshCw } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { Spinner } from '@/components/LoadingState';
import { t } from '@/lib/i18n';
import type { Lang } from '@/lib/types';

function GoogleLogo() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.44a5.51 5.51 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.57-5.15 3.57-8.65z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3a7.17 7.17 0 0 1-10.67-3.77H1.4v3.09A12 12 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.39 14.32a7.2 7.2 0 0 1 0-4.64V6.59H1.4a12 12 0 0 0 0 10.82l3.99-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.4 6.59l3.99 3.09A7.17 7.17 0 0 1 12 4.75z"
      />
    </svg>
  );
}

interface Props {
  lang: Lang;
  nextPath?: string;
  compact?: boolean;
}

export function GoogleAccountCard({ lang, nextPath, compact = false }: Props) {
  const { user, loading, configured, syncStatus, signInWithGoogle, signOut, syncNow } = useAuth();
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [avatarBroken, setAvatarBroken] = useState(false);

  const handleSignIn = async () => {
    setBusy(true);
    setErrorMsg(null);
    const res = await signInWithGoogle(nextPath);
    if (res.error) {
      setErrorMsg(
        res.error === 'not_configured'
          ? t(lang, 'googleAuthNotConfigured')
          : t(lang, 'googleAuthError'),
      );
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await signOut();
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <section className="flex items-center gap-3 rounded-card border border-line bg-card p-4 shadow-sm">
        <Spinner size={20} />
        <span className="text-sm font-semibold text-muted">{t(lang, 'loadingPage')}</span>
      </section>
    );
  }

  if (user) {
    const initial = (user.name || user.email || 'P').charAt(0).toUpperCase();
    return (
      <section className="flex flex-col gap-3 rounded-card border border-emerald/25 bg-card p-4 shadow-sm">
        <div className="flex items-center gap-3">
          {user.avatarUrl && !avatarBroken ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={user.avatarUrl}
              alt={user.name}
              width={48}
              height={48}
              referrerPolicy="no-referrer"
              onError={() => setAvatarBroken(true)}
              className="h-12 w-12 shrink-0 rounded-full border border-line object-cover"
            />
          ) : (
            <div
              aria-hidden="true"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald text-lg font-extrabold text-white"
            >
              {initial}
            </div>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="truncate text-base font-extrabold text-ink">{user.name}</p>
              <span className="inline-flex items-center gap-1 rounded-badge bg-savings px-2 py-0.5 text-[11px] font-bold text-emerald">
                <CheckCircle2 size={12} aria-hidden="true" />
                {t(lang, 'accountConnectedBadge')}
              </span>
            </div>
            {user.email && <p className="truncate text-xs font-medium text-muted">{user.email}</p>}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line/70 pt-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-muted">
            <Cloud size={14} className="text-emerald" aria-hidden="true" />
            <span>
              {syncStatus === 'syncing'
                ? t(lang, 'syncStatusSyncing')
                : syncStatus === 'error'
                  ? t(lang, 'syncStatusError')
                  : t(lang, 'syncStatusSynced')}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void syncNow()}
              disabled={syncStatus === 'syncing' || busy}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-control border border-line bg-paper px-3 text-xs font-bold text-ink transition hover:border-emerald/40 hover:text-emerald disabled:opacity-50"
            >
              <RefreshCw
                size={13}
                aria-hidden="true"
                className={syncStatus === 'syncing' ? 'animate-spin' : ''}
              />
              {t(lang, 'syncNow')}
            </button>

            <button
              type="button"
              onClick={() => void handleSignOut()}
              disabled={busy}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-control border border-line bg-card px-3 text-xs font-bold text-muted transition hover:border-spike/40 hover:text-spike disabled:opacity-50"
            >
              <LogOut size={13} aria-hidden="true" />
              {busy ? t(lang, 'signingOut') : t(lang, 'signOut')}
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-3 rounded-card border border-line bg-card p-4 shadow-sm">
      <div className="flex flex-col gap-1">
        <h2 className={compact ? 'text-[19px] font-bold' : 'text-[19px] font-extrabold text-ink'}>
          {compact ? t(lang, 'accountTitle') : t(lang, 'accountGuestTitle')}
        </h2>
        <p className="text-sm font-medium text-muted">{t(lang, 'accountGuestDesc')}</p>
      </div>

      <button
        type="button"
        onClick={() => void handleSignIn()}
        disabled={busy || !configured}
        className="flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-control border border-line bg-white px-4 text-[15px] font-bold text-ink shadow-sm transition hover:border-emerald/40 hover:bg-paper/60 active:scale-[0.99] disabled:opacity-60"
      >
        {busy ? <Spinner size={18} /> : <GoogleLogo />}
        <span>{busy ? t(lang, 'connectingGoogle') : t(lang, 'continueWithGoogle')}</span>
      </button>

      {!configured && (
        <p role="note" className="rounded-control bg-paper px-3 py-2 text-xs font-medium text-muted">
          {t(lang, 'googleAuthNotConfigured')}
        </p>
      )}

      {errorMsg && (
        <p role="alert" className="text-xs font-bold text-spike">
          {errorMsg}
        </p>
      )}
    </section>
  );
}
