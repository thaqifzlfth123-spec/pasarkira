'use client';

import type { AdminQueueEntry } from '@/app/api/admin/route';
import type { Lang } from '@/lib/types';
import { t } from '@/lib/i18n';

interface Props {
  lang: Lang;
  entries: AdminQueueEntry[];
  onDecision: (reportId: string, decision: 'approve' | 'reject') => void;
  busy: boolean;
}

export function FlaggedQueue({ lang, entries, onDecision, busy }: Props) {
  if (entries.length === 0) {
    return (
      <p role="status" className="bg-card border border-line rounded-card p-4 text-[16px] font-medium text-muted">
        {t(lang, 'adminEmpty')}
      </p>
    );
  }
  return (
    <ul className="flex flex-col gap-3">
      {entries.map((e) => (
        <li key={e.id} className="bg-card border border-line rounded-card p-4">
          <h3 className="text-[16px] font-bold">{t(lang, 'flaggedEntry')}</h3>
          <p className="rm-nums text-[16px] font-semibold mt-1">
            {e.item_name} = RM {e.price_rm.toFixed(2)}
          </p>
          <p className="rm-nums text-[14px] font-medium text-muted">
            {e.market_name} · {t(lang, 'estimatedBadge')}: RM {e.district_median_rm.toFixed(2)}
          </p>
          <p className="text-[14px] font-medium text-high">
            {t(lang, 'heldNeedsCheck')} ({e.source_type})
          </p>
          <div className="flex gap-2 mt-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => onDecision(e.id, 'reject')}
              className="flex-1 min-h-[48px] rounded-control bg-card border border-spike text-spike text-[16px] font-bold disabled:opacity-40"
            >
              {t(lang, 'reject')}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onDecision(e.id, 'approve')}
              className="flex-1 min-h-[48px] rounded-control bg-emerald text-white text-[16px] font-bold disabled:opacity-40"
            >
              {t(lang, 'approve')}
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}
