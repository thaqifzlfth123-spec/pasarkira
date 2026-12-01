'use client';

import { useCallback, useEffect, useState } from 'react';
import { t } from '@/lib/i18n';
import { loadLang, saveLang } from '@/lib/basket-store';
import type { AdminQueueEntry } from '@/app/api/admin/route';
import type { Lang } from '@/lib/types';
import { FlaggedQueue } from '@/components/FlaggedQueue';

type Screen =
  | { kind: 'locked' }
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'ready'; entries: AdminQueueEntry[] };

export default function AdminPage() {
  const [lang, setLang] = useState<Lang>('ms');
  const [pin, setPin] = useState('');
  const [screen, setScreen] = useState<Screen>({ kind: 'locked' });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setLang(loadLang());
  }, []);

  const loadQueue = useCallback(async (thePin: string) => {
    setScreen({ kind: 'loading' });
    try {
      const res = await fetch('/api/admin', { headers: { 'x-admin-pin': thePin } });
      if (res.status === 401) {
        setScreen({ kind: 'locked' });
        return;
      }
      if (!res.ok) throw new Error('queue failed');
      const body = (await res.json()) as { reports: AdminQueueEntry[] };
      setScreen({ kind: 'ready', entries: body.reports });
    } catch {
      setScreen({ kind: 'error' });
    }
  }, []);

  const decide = useCallback(
    async (reportId: string, decision: 'approve' | 'reject') => {
      setBusy(true);
      try {
        await fetch('/api/admin', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-admin-pin': pin },
          body: JSON.stringify({ report_id: reportId, decision }),
        });
        await loadQueue(pin);
      } catch {
        setScreen({ kind: 'error' });
      } finally {
        setBusy(false);
      }
    },
    [pin, loadQueue],
  );

  return (
    <main className="mx-auto max-w-md px-4 py-4 flex flex-col gap-4">
      <header>
        <h1 className="text-[28px] font-bold text-emerald">{t(lang, 'adminTitle')}</h1>
      </header>

      {screen.kind === 'locked' && (
        <form
          className="bg-card border border-line rounded-card p-4 flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (pin) loadQueue(pin);
          }}
        >
          <label className="text-[14px] font-medium text-muted">
            {t(lang, 'adminPin')}
            <input
              type="password"
              inputMode="numeric"
              autoComplete="off"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              className="mt-1 block w-full min-h-[48px] rounded-control border border-line bg-card px-3 text-[16px] text-ink"
            />
          </label>
          <button
            type="submit"
            disabled={pin === ''}
            className="min-h-[48px] rounded-control bg-emerald text-white text-[16px] font-bold disabled:opacity-40"
          >
            {t(lang, 'unlock')}
          </button>
        </form>
      )}

      {screen.kind === 'loading' && (
        <p role="status" className="text-[16px] font-medium text-muted py-4">
          {t(lang, 'adminLoading')}
        </p>
      )}

      {screen.kind === 'error' && (
        <div role="alert" className="bg-card border border-line rounded-card p-4">
          <p className="text-[16px] font-bold">{t(lang, 'errorTitle')}</p>
          <button
            type="button"
            onClick={() => loadQueue(pin)}
            className="mt-2 h-12 px-4 rounded-control bg-emerald text-white text-[16px] font-bold"
          >
            {t(lang, 'errorRetry')}
          </button>
        </div>
      )}

      {screen.kind === 'ready' && (
        <FlaggedQueue
          lang={lang}
          entries={screen.entries}
          onDecision={decide}
          busy={busy}
        />
      )}

      <a
        href="/"
        className="min-h-[48px] flex items-center justify-center rounded-control border border-line bg-card text-emerald text-[16px] font-bold"
        onClick={() => saveLang(lang)}
      >
        {t(lang, 'backToBasket')}
      </a>
    </main>
  );
}
