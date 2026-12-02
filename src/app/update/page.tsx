'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ChevronDown, Camera, CheckCircle2, Sparkles, Minus, Plus, Flag, X } from 'lucide-react';
import { CATALOG_BY_CODE } from '@/lib/catalog';
import { t, tf } from '@/lib/i18n';
import { loadLang, saveLang, subscribeLang } from '@/lib/basket-store';
import { clientHash } from '@/lib/client-hash';
import { useMeta } from '@/lib/use-meta';
import type { Lang } from '@/lib/types';
import type { CompareResponse } from '@/app/api/compare/route';
import { MarketItemPicker } from '@/components/MarketItemPicker';
import { VerdictBanner, type ReportOutcome } from '@/components/VerdictBanner';
import { LanguageToggle } from '@/components/LanguageToggle';
import { BottomNav } from '@/components/BottomNav';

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

/**
 * Price update at the market (design doc §05): market + item with the
 * measurement unit locked and visible, reference price, exact numeric
 * entry plus ±RM 0.50 adjustments, optional AI-assisted photo with a
 * mandatory review step, one primary Submit action, and a separate
 * secondary wrong-price report.
 */
function UpdateScreen() {
  const params = useSearchParams();
  const [lang, setLang] = useState<Lang>('ms');
  const { meta, idByCode, items, error: metaError } = useMeta();
  const [marketId, setMarketId] = useState('');
  const [itemCode, setItemCode] = useState('');
  const [priceText, setPriceText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [outcome, setOutcome] = useState<ReportOutcome | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanFailed, setScanFailed] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const [detected, setDetected] = useState<number | null>(null);
  const [reviewed, setReviewed] = useState(false);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    setLang(loadLang());
    return subscribeLang(setLang);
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

  // Bootstrap the current effective price for market+item so the entry
  // starts from real data, never a fabricated default.
  useEffect(() => {
    if (!itemId || !marketId) return;
    setPriceText('');
    setTouched(false);
    fetch(`/api/compare?items=${encodeURIComponent(`${itemId}:1`)}`)
      .then((res) => {
        if (!res.ok) throw new Error('price probe failed');
        return res.json() as Promise<CompareResponse>;
      })
      .then((data) => {
        const market = data.markets.find((m) => m.id === marketId);
        const row = market?.items.find((i) => i.item_id === itemId);
        if (row?.price_rm != null) setPriceText(row.price_rm.toFixed(2));
      })
      .catch(() => setLoadError(true));
  }, [itemId, marketId]);

  const refRm = useMemo(() => {
    const n = parseFloat(priceText);
    return Number.isFinite(n) ? n : null;
  }, [priceText]);

  const valid = refRm != null && refRm > 0 && refRm < 1000;

  function adjust(delta: number) {
    const base = refRm ?? 0;
    const next = Math.max(0, Math.round((base + delta) * 100) / 100);
    setPriceText(next.toFixed(2));
    setTouched(true);
    setDetected(null);
    setReviewed(false);
  }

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
        setPhoto(dataUrl);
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
          // Only propose when the AI-read item matches the selected item;
          // the price is never auto-applied without user review.
          const readName = body.parsed.item.toLowerCase();
          const selected =
            item && (item.name_bm.toLowerCase() === readName || item.name_en.toLowerCase() === readName);
          if (selected) {
            setDetected(body.parsed.price_rm);
            setReviewed(false);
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
      <div role="alert" className="rounded-card border border-line bg-card p-4">
        <p className="text-base font-bold">{t(lang, 'errorTitle')}</p>
        <button
          type="button"
          onClick={() => location.reload()}
          className="mt-2 h-12 rounded-control bg-emerald px-4 text-base font-bold text-white"
        >
          {t(lang, 'errorRetry')}
        </button>
      </div>
    );
  }

  const metaPending = !meta;

  return (
    <div className="flex flex-col gap-5">
      {/* Phone header (top navbar covers lg+) */}
      <header className="flex items-center justify-between gap-2 lg:hidden">
        <h1 className="text-xl font-extrabold text-emerald">{t(lang, 'appTitle')}</h1>
        <LanguageToggle
          lang={lang}
          onToggle={(l) => {
            setLang(l);
            saveLang(l);
          }}
        />
      </header>

      <div className="mx-auto w-full max-w-xl">
        <h2 className="text-2xl font-extrabold text-emerald">{t(lang, 'updateTitle')}</h2>
        <p className="mt-1 text-sm font-medium text-muted">{t(lang, 'updateSub')}</p>

        {metaPending ? (
          <p role="status" className="py-4 text-base font-medium text-muted">
            {t(lang, 'loadingPrices')}
          </p>
        ) : (
          <div className="mt-5 flex flex-col gap-5 rounded-card border border-line bg-card p-5 shadow-sm">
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

            {/* Reference price (design doc §05) */}
            {refRm != null && (
              <div className="rounded-control bg-savings p-4">
                <p className="text-xs font-semibold text-muted">{t(lang, 'updateReference')}</p>
                <p className="rm-nums mt-0.5 text-xl font-extrabold text-emerald">
                  RM {refRm.toFixed(2)} {item ? `/ ${item.unit}` : ''}
                </p>
              </div>
            )}

            {/* Exact numeric entry + ±RM 0.50 (design doc §05) */}
            <div>
              <label htmlFor="price" className="text-sm font-bold text-muted">
                {t(lang, 'updateTodayPrice')}
              </label>
              <div className="mt-1 flex items-stretch gap-2">
                <button
                  type="button"
                  aria-label={tf(lang, 'adjustRm', { step: STEP.toFixed(2) }) + ' −'}
                  onClick={() => adjust(-STEP)}
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-control border border-line text-ink active:scale-95"
                >
                  <Minus size={18} aria-hidden="true" />
                </button>
                <input
                  id="price"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  value={priceText}
                  onChange={(e) => {
                    setPriceText(e.target.value);
                    setTouched(true);
                    setDetected(null);
                    setReviewed(false);
                  }}
                  placeholder="0.00"
                  aria-describedby="price-hint"
                  className="rm-nums h-12 w-full rounded-control border border-line bg-card px-4 text-center text-2xl font-extrabold text-ink outline-none focus:border-emerald"
                />
                <button
                  type="button"
                  aria-label={tf(lang, 'adjustRm', { step: STEP.toFixed(2) }) + ' +'}
                  onClick={() => adjust(STEP)}
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-control border border-line text-ink active:scale-95"
                >
                  <Plus size={18} aria-hidden="true" />
                </button>
              </div>
              <p id="price-hint" className="mt-1.5 text-xs font-medium text-muted">
                {touched && valid && refRm != null && parseFloat(priceText) === refRm && !detected
                  ? t(lang, 'updateSame')
                  : t(lang, 'updateExactHint')}
              </p>
            </div>

            {/* One-tap same-price confirmation */}
            <button
              type="button"
              disabled={submitting || refRm == null}
              onClick={() => refRm != null && submit(refRm, 'still_same')}
              className="min-h-[48px] w-full rounded-control bg-savings text-base font-bold text-emerald disabled:opacity-40"
            >
              {refRm != null ? tf(lang, 'stillSame', { rm: refRm.toFixed(2) }) : t(lang, 'loadingPrices')}
            </button>

            {/* Optional AI-assisted photo with mandatory review */}
            <div>
              <label className="flex cursor-pointer items-center gap-3 rounded-control border border-dashed border-emerald/40 bg-savings/50 p-4">
                <Camera size={22} aria-hidden="true" className="text-emerald" />
                <span>
                  <span className="block text-sm font-bold text-emerald">{t(lang, 'snapPrice')}</span>
                  <span className="block text-xs font-medium text-muted">{t(lang, 'updatePhotoHint')}</span>
                </span>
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
                <p role="status" className="mt-2 text-sm font-medium text-muted">
                  {t(lang, 'scanUploading')}
                </p>
              )}
              {scanFailed && (
                <p role="alert" className="mt-2 text-sm font-bold text-high">
                  {t(lang, 'scanFallback')}
                </p>
              )}

              {photo && detected != null && (
                <div className="mt-3 rounded-control border border-line bg-card p-3">
                  <div className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photo}
                      alt={t(lang, 'scanHint')}
                      className="h-16 w-16 rounded-control object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1 text-sm font-bold">
                        <Sparkles size={14} aria-hidden="true" className="text-terracotta" />
                        {tf(lang, 'updatePhotoDetected', { price: `RM ${detected.toFixed(2)}` })}
                      </p>
                      <p className="text-xs font-medium text-muted">{t(lang, 'updateReview')}</p>
                    </div>
                    <button
                      type="button"
                      aria-label={t(lang, 'removeItem')}
                      onClick={() => {
                        setPhoto(null);
                        setDetected(null);
                        setReviewed(false);
                      }}
                      className="flex h-11 w-11 items-center justify-center rounded-control text-muted/60 hover:bg-savings"
                    >
                      <X size={18} aria-hidden="true" />
                    </button>
                  </div>
                  {!reviewed && (
                    <button
                      type="button"
                      onClick={() => {
                        setPriceText(detected.toFixed(2));
                        setTouched(true);
                        setReviewed(true);
                      }}
                      className="mt-2 h-11 w-full rounded-control bg-terracotta text-sm font-bold text-white hover:bg-terracotta/90"
                    >
                      {lang === 'ms' ? 'Guna harga ini' : 'Use this price'}
                    </button>
                  )}
                  {reviewed && (
                    <p className="mt-2 flex items-center gap-1 text-xs font-bold text-emerald">
                      <CheckCircle2 size={14} aria-hidden="true" />
                      {lang === 'ms' ? 'Disemak dan digunakan' : 'Reviewed and applied'}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* ONE primary action (design doc §05) */}
            <button
              type="button"
              disabled={submitting || !valid}
              onClick={() => refRm != null && submit(parseFloat(priceText), detected != null && reviewed ? 'ai_snap' : 'tap')}
              className="h-12 w-full rounded-control bg-emerald text-base font-bold text-white shadow-sm hover:bg-emerald-hover disabled:opacity-40"
            >
              {submitting ? t(lang, 'updating') : t(lang, 'updateSubmit')}
            </button>

            {/* Separate secondary wrong-price report */}
            <div className="border-t border-line/60 pt-4">
              <button
                type="button"
                disabled={submitting}
                onClick={flag}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-control text-sm font-semibold text-muted hover:bg-savings hover:text-emerald disabled:opacity-40"
              >
                <Flag size={14} aria-hidden="true" />
                {t(lang, 'wrongPrice')}
              </button>
              <p className="mt-1 text-center text-xs font-medium text-muted">{t(lang, 'updateWrongHint')}</p>
            </div>
          </div>
        )}

        <div aria-live="polite" className="mt-4">
          {submitting && <p role="status">{t(lang, 'updating')}</p>}
        </div>
        <div className="mt-2">
          <VerdictBanner lang={lang} outcome={outcome} />
        </div>
      </div>

      <BottomNav lang={lang} />
    </div>
  );
}

export default function UpdatePage() {
  return (
    <Suspense fallback={<p className="text-base font-medium text-muted p-4">Loading...</p>}>
      <UpdateScreen />
    </Suspense>
  );
}
