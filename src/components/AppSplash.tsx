'use client';

import { useEffect, useState } from 'react';
import { ShoppingBasket } from 'lucide-react';
import { loadLang } from '@/lib/basket-store';
import { t } from '@/lib/i18n';
import type { Lang } from '@/lib/types';

const SPLASH_KEY = 'pasarkira_splash_seen';

/**
 * First-open branded launch splash animation.
 * Plays once per browser tab session when opening the app, then fades away
 * smoothly so subsequent in-app navigation stays fast.
 */
export function AppSplash() {
  const [phase, setPhase] = useState<'idle' | 'show' | 'fade' | 'done'>('idle');
  const [lang, setLang] = useState<Lang>('ms');

  useEffect(() => {
    try {
      setLang(loadLang());
      if (sessionStorage.getItem(SPLASH_KEY)) {
        setPhase('done');
        return;
      }
      sessionStorage.setItem(SPLASH_KEY, '1');
    } catch {
      setPhase('done');
      return;
    }

    setPhase('show');
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const holdMs = reduced ? 250 : 900;
    const fadeMs = reduced ? 120 : 320;

    const t1 = setTimeout(() => setPhase('fade'), holdMs);
    const t2 = setTimeout(() => setPhase('done'), holdMs + fadeMs);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  if (phase === 'idle' || phase === 'done') return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="PasarKira"
      className={`hero-emerald fixed inset-0 z-[2000] flex flex-col items-center justify-center px-6 text-white transition-opacity duration-300 ${
        phase === 'fade' ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      <div className="pk-float flex h-20 w-20 items-center justify-center rounded-3xl bg-white/15 shadow-lg ring-1 ring-white/25 backdrop-blur-sm">
        <ShoppingBasket size={40} strokeWidth={2.2} className="text-white" aria-hidden="true" />
      </div>

      <h1 className="optical-title mt-5 text-3xl font-extrabold tracking-tight text-white">
        {t(lang, 'appTitle')}
      </h1>
      <p className="mt-1.5 text-sm font-semibold text-white/85">
        {t(lang, 'splashTagline')}
      </p>

      {/* Clean indeterminate launch progress pill */}
      <div className="mt-6 h-1.5 w-36 overflow-hidden rounded-full bg-white/20">
        <div className="pk-progress-bar h-full w-2/3 rounded-full bg-white" />
      </div>
    </div>
  );
}
