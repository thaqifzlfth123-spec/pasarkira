'use client';

import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import type { Lang } from '@/lib/types';

const LABELS = {
  ms: 'Kembali',
  en: 'Back',
} as const;

/**
 * Goes back to the previous page. If there's no history (e.g. the page was
 * opened directly), it goes to the fallback href instead.
 */
export function BackButton({ lang, fallbackHref = '/' }: { lang: Lang; fallbackHref?: string }) {
  const router = useRouter();
  const label = LABELS[lang === 'en' ? 'en' : 'ms'];

  const goBack = () => {
    if (window.history.length > 1) {
      router.back();
    } else {
      router.push(fallbackHref);
    }
  };

  return (
    <button
      type="button"
      onClick={goBack}
      className="inline-flex min-h-[44px] items-center gap-2 self-start rounded-control px-2 text-[16px] font-bold text-emerald hover:underline"
    >
      <ArrowLeft size={20} aria-hidden="true" />
      {label}
    </button>
  );
}