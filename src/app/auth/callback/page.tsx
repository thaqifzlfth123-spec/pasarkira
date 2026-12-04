'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertCircle } from 'lucide-react';
import { getBrowserSupabase, sanitizeNextPath } from '@/lib/supabase-browser';
import { loadLang, subscribeLang } from '@/lib/basket-store';
import { t } from '@/lib/i18n';
import { Spinner } from '@/components/LoadingState';
import type { Lang } from '@/lib/types';

function AuthCallbackContent() {
  const router = useRouter();
  const params = useSearchParams();
  const [lang, setLang] = useState<Lang>('ms');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const handledRef = useRef(false);

  useEffect(() => {
    setLang(loadLang());
    return subscribeLang(setLang);
  }, []);

  useEffect(() => {
    if (handledRef.current) return;
    handledRef.current = true;

    const safeNext = sanitizeNextPath(params.get('next'), '/');
    const oauthError = params.get('error_description') ?? params.get('error');
    if (oauthError) {
      setErrorMsg(oauthError);
      return;
    }

    const supabase = getBrowserSupabase();
    if (!supabase) {
      setErrorMsg('not_configured');
      return;
    }

    const code = params.get('code');

    async function completeAuth() {
      if (!supabase) return;
      // With detectSessionInUrl: true, getSession() automatically completes PKCE
      // or implicit callback parsing in @supabase/supabase-js v2.
      const { data: initial, error: initialErr } = await supabase.auth.getSession();
      if (initial.session) {
        router.replace(safeNext);
        return;
      }

      if (code) {
        const { data: exchanged, error: exchangeErr } =
          await supabase.auth.exchangeCodeForSession(code);
        if (exchanged.session) {
          router.replace(safeNext);
          return;
        }
        if (exchangeErr) {
          setErrorMsg(exchangeErr.message);
          return;
        }
      }

      if (initialErr) {
        setErrorMsg(initialErr.message);
        return;
      }

      router.replace(safeNext);
    }

    void completeAuth();
  }, [params, router]);

  if (errorMsg) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-4 text-center">
        <div className="flex w-full flex-col items-center gap-3 rounded-card border border-line bg-card p-6 shadow-sm">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-terracotta-tint text-terracotta">
            <AlertCircle size={24} aria-hidden="true" />
          </div>
          <h1 className="text-lg font-extrabold text-ink">{t(lang, 'googleAuthError')}</h1>
          {errorMsg !== 'not_configured' && (
            <p className="text-xs font-medium text-muted">{errorMsg}</p>
          )}
          <Link
            href="/welcome"
            className="mt-2 flex min-h-[48px] w-full items-center justify-center rounded-control bg-emerald px-4 text-base font-bold text-white hover:bg-emerald-hover"
          >
            {t(lang, 'authCallbackBack')}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-4 text-center">
      <div className="flex w-full flex-col items-center gap-3 rounded-card border border-line bg-card p-6 shadow-sm">
        <Spinner size={32} />
        <h1 className="text-lg font-extrabold text-ink">{t(lang, 'authCallbackTitle')}</h1>
        <p className="text-sm font-medium text-muted">{t(lang, 'authCallbackHint')}</p>
      </div>
    </div>
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center">
          <Spinner size={32} />
        </div>
      }
    >
      <AuthCallbackContent />
    </Suspense>
  );
}
