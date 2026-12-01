'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { CATALOG_BY_CODE } from '@/lib/catalog';
import { t, tf } from '@/lib/i18n';
import { loadLang, saveLang } from '@/lib/basket-store';
import { clientHash } from '@/lib/client-hash';
import { useMeta } from '@/lib/use-meta';
import type { Lang } from '@/lib/types';
import type { CompareResponse } from '@/app/api/compare/route';
import { MarketItemPicker } from '@/components/MarketItemPicker';
import { RmStepper } from '@/components/RmStepper';
import { VerdictBanner, type ReportOutcome } from '@/components/VerdictBanner';
import { LanguageToggle } from '@/components/LanguageToggle';

const STEP = 0.5;

async function compressToDataUrl(file: File, maxEdge = 1024): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', 0.85);
}

function UpdateScreen() {
  const params = useSearchParams();
  const [lang, setLang] = useState<Lang>('ms');
  const { meta, idByCode, items, error: metaError } = useMeta();
  const [marketId, setMarketId] = useState('');
  const [itemCode, setItemCode] = useState('');
  const [rm, setRm] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [outcome, setOutcome] = useState<ReportOutcome | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanFailed, setScanFailed] = useState(false);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    setLang(loadLang());
  }, []);

  // Default market + item once meta arrives; URL deep-link uses DB ids.
  useEffect(() => {
    if (!meta || marketId) return;
    const fromUrl = params.get('market');
    setMarketId(fromUrl && meta.markets.some((m) => m.id === fromUrl) ? fromUrl : meta.markets[0]?.id ?? '');
  }, [meta, marketId, params]);

  useEffect(() => {
    if (items.length === 0 || itemCode) return;
    const fromUrl = params.get('item');
    const fromUrlCode = fromUrl ? items.find((i) => i.id === fromUrl)?.item_code : undefined;
    setItemCode(fromUrlCode ?? items[0].item_code);
  }, [items, itemCode, params]);

  const itemId = idByCode[itemCode] ?? '';
  const item = CATALOG_BY_CODE[itemCode];

  // Bootstrap the current effective price for market+item so the stepper
  // and 1-tap confirm start from real data, never a fabricated default.
  useEffect(() => {
    if (!itemId || !marketId) return;
    setRm(null);
    fetch(`/api/compare?items=${encodeURIComponent(`${itemId}:1`)}`)
      .then((res) => {
        if (!res.ok) throw new Error('price probe failed');
        return res.json() as Promise<CompareResponse>;
      })
      .then((data) => {
        const market = data.markets.find((m) => m.id === marketId);
        const row = market?.items.find((i) => i.item_id === itemId);
        if (row?.price_rm != null) setRm(row.price_rm);
      })
      .catch(() => setLoadError(true));
  }, [itemId, marketId]);

  const stillSameLabel = useMemo(
    () => (rm != null ? tf(lang, 'stillSame', { rm: rm.toFixed(2) }) : t(lang, 'loadingPrices')),
    [rm, lang],
  );

  const submit = useCallback(
    async (priceRm: number, sourceType: 'still_same' | 'tap' | 'ai_snap') => {
      if (!marketId || !itemId) return;
      setSubmitting(true);
      setOutcome(null);
      try {
        const res = await fetch('/api/report', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ market_id: marketId, item_id: itemId, price_rm: priceRm, source_type: sourceType }),
        });
        if (!res.ok) throw new Error('report failed');
        setOutcome((await res.json()) as ReportOutcome);
      } catch {
        setLoadError(true);
      } finally {
        setSubmitting(false);
      }
    },
    [marketId, itemId],
  );

  const flag = useCallback(async () => {
    if (!marketId || !itemId) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/flag', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          report_id: `latest:${marketId}:${itemId}`,
          reason: 'wrong_price',
          client_hash: clientHash(),
        }),
      });
      if (!res.ok && res.status !== 404) throw new Error('flag failed');
    } catch {
      setLoadError(true);
    } finally {
      setSubmitting(false);
    }
  }, [marketId, itemId]);

  const snapPhoto = useCallback(
    async (file: File) => {
      setScanning(true);
      setScanFailed(false);
      try {
        const dataUrl = await compressToDataUrl(file);
        const res = await fetch('/api/scan-price', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ photo_base64: dataUrl.split(',')[1] }),
        });
        if (!res.ok) throw new Error('scan failed');
        const body = (await res.json()) as {
          parsed: { item: string; price_rm: number; confidence: number } | null;
          fallback: boolean;
        };
        if (body.parsed) {
          // Only prefill when the AI-read item matches the selected item;
          // otherwise the price would silently apply to the wrong staple.
          const readName = body.parsed.item.toLowerCase();
          const selected =
            item && (item.name_bm.toLowerCase() === readName || item.name_en.toLowerCase() === readName);
          if (selected) {
            setRm(body.parsed.price_rm);
          } else {
            setScanFailed(true);
          }
        } else {
          setScanFailed(true);
        }
      } catch {
        setScanFailed(true);
      } finally {
        setScanning(false);
      }
    },
    [item],
  );

  if (metaError || loadError) {
    return (
      <div role="alert" className="bg-card border border-line rounded-card p-4">
        <p className="text-[16px] font-bold">{t(lang, 'errorTitle')}</p>
        <button
          type="button"
          onClick={() => location.reload()}
          className="mt-2 h-12 px-4 rounded-control bg-emerald text-white text-[16px] font-bold"
        >
          {t(lang, 'errorRetry')}
        </button>
      </div>
    );
  }

  const metaPending = !meta;

  return (
    <div className="flex flex-col gap-4">
      <header className="flex items-center justify-between gap-2">
        <h1 className="text-[28px] font-bold text-emerald">{t(lang, 'updateAtMarket')}</h1>
        <LanguageToggle
          lang={lang}
          onToggle={(l) => {
            setLang(l);
            saveLang(l);
          }}
        />
      </header>

      {metaPending ? (
        <p role="status" className="text-[16px] font-medium text-muted py-4">
          {t(lang, 'loadingPrices')}
        </p>
      ) : (
        <>
          <MarketItemPicker
            lang={lang}
            markets={
              meta?.markets.map((m) => ({
                id: m.id,
                premise_code: '',
                name: m.name,
                market_type: m.market_type as 'pasar_basah' | 'mart',
                district: '',
                address: '',
                lat: null,
                lng: null,
                hours_json: {},
                status: 'active' as const,
                market_subtype: null,
                confirm_count: 0,
              })) ?? []
            }
            items={items}
            marketId={marketId}
            itemId={itemCode}
            onMarketChange={setMarketId}
            onItemChange={setItemCode}
          />

          <section className="bg-card border border-line rounded-card p-4 flex flex-col gap-4">
            <h2 className="text-[19px] font-bold">{t(lang, 'stillSame').split(':')[0]}</h2>
            <button
              type="button"
              disabled={submitting || rm == null}
              onClick={() => rm != null && submit(rm, 'still_same')}
              className="min-h-[48px] rounded-control bg-emerald text-white text-[19px] font-bold disabled:opacity-40 w-full"
            >
              {stillSameLabel}
            </button>

            <div>
              <h3 className="text-[16px] font-semibold mb-2">{tf(lang, 'adjustRm', { step: STEP.toFixed(2) })}</h3>
              {rm == null ? (
                <p role="status" className="text-[16px] font-medium text-muted py-2">
                  {t(lang, 'loadingPrices')}
                </p>
              ) : (
                <RmStepper lang={lang} initialRm={rm} step={STEP} onChange={setRm} />
              )}
              <button
                type="button"
                disabled={submitting || rm == null}
                onClick={() => rm != null && submit(rm, 'tap')}
                className="mt-3 min-h-[48px] rounded-control bg-emerald text-white text-[16px] font-bold disabled:opacity-40 w-full"
              >
                {submitting ? t(lang, 'updating') : t(lang, 'confirmUpdate')}
              </button>
            </div>

            <div>
              <h3 className="text-[16px] font-semibold mb-1">{t(lang, 'snapPrice')}</h3>
              <p className="text-[14px] font-medium text-muted mb-2">{t(lang, 'scanHint')}</p>
              <label className="block min-h-[48px] rounded-control bg-terracotta text-white text-[16px] font-bold flex items-center justify-center">
                {t(lang, 'scanTitle')}
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) snapPhoto(file);
                  }}
                />
              </label>
              {scanning && (
                <p role="status" className="text-[14px] font-medium text-muted mt-2">
                  {t(lang, 'scanUploading')}
                </p>
              )}
              {scanFailed && (
                <p role="alert" className="text-[14px] font-bold text-high mt-2">
                  {t(lang, 'scanFallback')}
                </p>
              )}
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={flag}
              className="min-h-[48px] rounded-control bg-card border border-spike text-spike text-[16px] font-bold disabled:opacity-40"
            >
              {t(lang, 'wrongPrice')}
            </button>
          </section>

          <div aria-live="polite">{submitting && <p role="status">{t(lang, 'updating')}</p>}</div>
          <VerdictBanner lang={lang} outcome={outcome} />
          <a
            href="/"
            className="min-h-[48px] flex items-center justify-center rounded-control border border-line bg-card text-emerald text-[16px] font-bold"
          >
            {t(lang, 'backToBasket')}
          </a>
        </>
      )}
    </div>
  );
}

export default function UpdatePage() {
  return (
    <Suspense fallback={<p className="text-[16px] font-medium text-muted p-4">Loading...</p>}>
      <main className="mx-auto max-w-md px-4 py-4">
        <UpdateScreen />
      </main>
    </Suspense>
  );
}
