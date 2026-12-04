'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, CheckCircle2, LogOut, ShoppingBasket, UserRound } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { Spinner } from '@/components/LoadingState';
import { loadLang, saveLang, subscribeLang } from '@/lib/basket-store';
import { sanitizeNextPath } from '@/lib/supabase-browser';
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

function WelcomeScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const nextTarget = sanitizeNextPath(params.get('next'), '/');

  const { user, loading, signInWithGoogle, enterAsGuest, signOut } = useAuth();
  const [lang, setLang] = useState<Lang>('ms');
  const [busyGoogle, setBusyGoogle] = useState(false);
  const [busySignOut, setBusySignOut] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [avatarBroken, setAvatarBroken] = useState(false);

  useEffect(() => {
    setLang(loadLang());
    return subscribeLang(setLang);
  }, []);

  const toggleLang = (next: Lang) => {
    setLang(next);
    saveLang(next);
  };

  const handleGoogle = async () => {
    setBusyGoogle(true);
    setErrorMsg(null);
    const res = await signInWithGoogle(nextTarget);
    if (res.error) {
      setErrorMsg(
        res.error === 'not_configured'
          ? t(lang, 'googleAuthNotConfigured')
          : t(lang, 'googleAuthError'),
      );
      setBusyGoogle(false);
    }
  };

  const handleGuest = () => {
    enterAsGuest();
    router.replace(nextTarget);
  };

  const handleContinueSignedIn = () => {
    router.replace(nextTarget);
  };

  const handleSwitchAccount = async () => {
    setBusySignOut(true);
    setErrorMsg(null);
    try {
      await signOut();
    } finally {
      setBusySignOut(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-paper px-4 py-6 sm:px-6">
      {/* Minimal top strip: region label + 1-tap BM | EN toggle */}
      <header className="mx-auto flex w-full max-w-md items-center justify-between">
        <span className="optical-kicker text-[11px] font-bold uppercase text-muted">
          {t(lang, 'klSelangor')}
        </span>
        <div
          role="group"
          aria-label="Language"
          className="inline-flex rounded-control border border-line bg-card p-0.5 shadow-sm"
        >
          {(['ms', 'en'] as const).map((code) => {
            const active = lang === code;
            return (
              <button
                key={code}
                type="button"
                aria-pressed={active}
                onClick={() => toggleLang(code)}
                className={`min-h-[34px] rounded-[8px] px-3 text-xs font-extrabold transition ${
                  active ? 'bg-emerald text-white' : 'text-muted hover:text-ink'
                }`}
              >
                {code === 'ms' ? 'BM' : 'EN'}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main centered standalone entry card */}
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-8">
        <div className="overflow-hidden rounded-[24px] border border-line bg-card shadow-sm">
          {/* Branded emerald header */}
          <div className="hero-emerald px-6 py-7 text-center text-white">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-white/15 shadow-md ring-1 ring-white/25 backdrop-blur-sm">
              <ShoppingBasket size={32} strokeWidth={2.2} aria-hidden="true" />
            </div>
            <h1 className="optical-title mt-4 text-3xl font-extrabold tracking-tight">
              {t(lang, 'appTitle')}
            </h1>
            <p className="mt-1.5 text-sm font-semibold text-white/90">
              {t(lang, 'homeHeadline')}
            </p>
          </div>

          {/* Entry choice body */}
          <div className="flex flex-col gap-4 p-6">
            {loading ? (
              <div className="flex flex-col items-center gap-3 py-8">
                <Spinner size={28} />
                <p className="text-sm font-semibold text-muted">{t(lang, 'loadingPage')}</p>
              </div>
            ) : user ? (
              <div className="flex flex-col gap-4">
                <div className="flex items-center gap-3 rounded-control border border-emerald/25 bg-savings/40 p-3.5">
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
                    {user.email && (
                      <p className="truncate text-xs font-medium text-muted">{user.email}</p>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleContinueSignedIn}
                  className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-control bg-emerald px-4 text-base font-bold text-white shadow-sm transition hover:bg-emerald-hover active:scale-[0.99]"
                >
                  <span>{t(lang, 'welcomeEnterApp')}</span>
                  <ArrowRight size={18} aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => void handleSwitchAccount()}
                  disabled={busySignOut}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-control border border-line bg-paper px-4 text-sm font-bold text-muted transition hover:border-emerald/40 hover:text-ink disabled:opacity-50"
                >
                  <LogOut size={16} aria-hidden="true" />
                  <span>{busySignOut ? t(lang, 'signingOut') : t(lang, 'welcomeSwitchAccount')}</span>
                </button>
              </div>
            ) : (
              <>
                <p className="text-center text-sm font-semibold text-muted">
                  {t(lang, 'welcomeChoosePrompt')}
                </p>

                {/* Option 1: Real Google Account */}
                <div className="flex flex-col gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleGoogle()}
                    disabled={busyGoogle}
                    className="flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-control border border-line bg-white px-4 text-[15px] font-bold text-ink shadow-sm transition hover:border-emerald/50 hover:bg-paper/60 active:scale-[0.99] disabled:opacity-60"
                  >
                    {busyGoogle ? <Spinner size={18} /> : <GoogleLogo />}
                    <span>
                      {busyGoogle ? t(lang, 'connectingGoogle') : t(lang, 'continueWithGoogle')}
                    </span>
                  </button>
                  <p className="px-1 text-center text-xs font-medium text-muted">
                    {t(lang, 'welcomeGoogleBenefit')}
                  </p>
                </div>

                {errorMsg && (
                  <p
                    role="alert"
                    className="rounded-control border border-spike/25 bg-terracotta-tint px-3 py-2.5 text-center text-xs font-bold text-spike"
                  >
                    {errorMsg}
                  </p>
                )}

                {/* Divider */}
                <div className="flex items-center gap-3 py-1" aria-hidden="true">
                  <div className="h-px flex-1 bg-line" />
                  <span className="text-xs font-bold uppercase tracking-wider text-muted">
                    {t(lang, 'welcomeOr')}
                  </span>
                  <div className="h-px flex-1 bg-line" />
                </div>

                {/* Option 2: Unknown / Guest User */}
                <div className="flex flex-col gap-1.5">
                  <button
                    type="button"
                    onClick={handleGuest}
                    className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-control bg-emerald px-4 text-[15px] font-bold text-white shadow-sm transition hover:bg-emerald-hover active:scale-[0.99]"
                  >
                    <UserRound size={18} aria-hidden="true" />
                    <span>{t(lang, 'continueAsGuest')}</span>
                  </button>
                  <p className="px-1 text-center text-xs font-medium text-muted">
                    {t(lang, 'welcomeGuestHint')}
                  </p>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <footer className="mx-auto w-full max-w-md text-center text-xs font-medium text-muted">
        {t(lang, 'appTitle')} · {t(lang, 'klSelangor')} · OpenDOSM
      </footer>
    </div>
  );
}

export default function WelcomePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-paper">
          <Spinner size={32} />
        </div>
      }
    >
      <WelcomeScreen />
    </Suspense>
  );
}
