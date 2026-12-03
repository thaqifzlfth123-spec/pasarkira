'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { loadLang, subscribeLang } from '@/lib/basket-store';
import { t } from '@/lib/i18n';
import type { Lang } from '@/lib/types';
import { Spinner } from './LoadingState';

/**
 * Global route-transition loader:
 * - Instant slim emerald progress bar at the top edge as soon as you tap any link.
 * - If navigation takes longer than 250ms (e.g. Imbas -> Peta or slow network),
 *   fades in a clean centered loading card with a spinner.
 * - After 6s, reassures the shopper that the connection may be slow and lets
 *   them dismiss the overlay if needed.
 */
function RouteLoaderInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [lang, setLang] = useState<Lang>('ms');
  const [navigating, setNavigating] = useState(false);
  const [showOverlay, setShowOverlay] = useState(false);
  const [slow, setSlow] = useState(false);
  const timersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);

  const clearTimers = () => {
    for (const id of timersRef.current) clearTimeout(id);
    timersRef.current = [];
  };

  useEffect(() => {
    setLang(loadLang());
    return subscribeLang(setLang);
  }, []);

  // Route arrived -> dismiss immediately.
  useEffect(() => {
    clearTimers();
    setNavigating(false);
    setShowOverlay(false);
    setSlow(false);
  }, [pathname, searchParams]);

  // Intercept internal link clicks to trigger the progress bar & delayed normal loader.
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }
      const target = (event.target as HTMLElement | null)?.closest('a[href]') as HTMLAnchorElement | null;
      if (!target) return;
      if (target.target && target.target !== '_self') return;
      if (target.hasAttribute('download')) return;

      let dest: URL;
      try {
        dest = new URL(target.href, window.location.href);
      } catch {
        return;
      }
      if (dest.origin !== window.location.origin) return;
      const current = `${window.location.pathname}${window.location.search}`;
      const next = `${dest.pathname}${dest.search}`;
      if (current === next) return;

      clearTimers();
      setNavigating(true);
      setSlow(false);

      // Show the full normal loading card only when navigation actually takes a moment.
      const overlayTimer = setTimeout(() => setShowOverlay(true), 250);
      const slowTimer = setTimeout(() => setSlow(true), 6000);
      // Failsafe: never stay stuck forever if a navigation is cancelled silently.
      const maxTimer = setTimeout(() => {
        setNavigating(false);
        setShowOverlay(false);
        setSlow(false);
      }, 20000);
      timersRef.current = [overlayTimer, slowTimer, maxTimer];
    };

    document.addEventListener('click', onClick, true);
    return () => {
      document.removeEventListener('click', onClick, true);
      clearTimers();
    };
  }, []);

  if (!navigating) return null;

  return (
    <>
      {/* Immediate slim top progress bar */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-[1500] h-[3px] overflow-hidden bg-emerald/15"
      >
        <div className="pk-progress-bar h-full w-1/2 bg-emerald" />
      </div>

      {/* Delayed normal loading overlay when a route transition takes noticeable time */}
      {showOverlay && (
        <div
          role="status"
          aria-live="polite"
          className="pk-fade-in fixed inset-0 z-[1400] flex items-center justify-center bg-paper/75 px-6 backdrop-blur-[2px]"
        >
          <div className="flex w-full max-w-[260px] flex-col items-center gap-3 rounded-card border border-line bg-card p-6 text-center shadow-lg">
            <Spinner size={32} />
            <p className="text-sm font-bold text-ink">{t(lang, 'loadingPage')}</p>
            {slow && (
              <>
                <p className="text-xs font-medium text-muted">{t(lang, 'loadingSlowHint')}</p>
                <button
                  type="button"
                  onClick={() => {
                    clearTimers();
                    setNavigating(false);
                    setShowOverlay(false);
                    setSlow(false);
                  }}
                  className="mt-1 rounded-control border border-line bg-paper px-3 py-1.5 text-xs font-bold text-ink hover:border-emerald/40"
                >
                  {t(lang, 'closeLabel')}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}

export function RouteLoader() {
  return (
    <Suspense fallback={null}>
      <RouteLoaderInner />
    </Suspense>
  );
}
