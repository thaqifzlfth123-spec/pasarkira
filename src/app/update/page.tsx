'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Camera, CheckCircle2, Sparkles, Minus, Plus, Flag, X } from 'lucide-react';
import { findMatchingCatalogItem, formatItemUnit } from '@/lib/catalog';
import { t, tf } from '@/lib/i18n';
import { loadLang, subscribeLang } from '@/lib/basket-store';
import { clientHash } from '@/lib/client-hash';
import { recordContribution } from '@/lib/contributions';
import { useMeta } from '@/lib/use-meta';
import type { EffectiveBadge, ItemCategory, Lang } from '@/lib/types';
import type { CompareResponse } from '@/app/api/compare/route';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { MarketItemPicker } from '@/components/MarketItemPicker';
import { SourceBadge } from '@/components/StatusBadge';
import { VerdictBanner, type ReportOutcome } from '@/components/VerdictBanner';
import { LoadingCard, Spinner } from '@/components/LoadingState';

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

function hoursSince(iso: string): number {
  return Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / (1000 * 60 * 60)));
}

/**
 * Price update at the market (design doc §05): market + item with the
 * localized unit locked and visible, dated reference price, 1-tap same-price
 * confirmation, ±RM 0.50 steppers, optional AI photo, and wrong-price flag.
 */
function UpdateScreen() {
  const params = useSearchParams();
  const [lang, setLang] = useState<Lang>('ms');
  const { accessToken } = useAuth();
  const { meta, idByCode, items, error: metaError } = useMeta();
  const [marketId, setMarketId] = useState('');
  const [itemCode, setItemCode] = useState('');
  const [priceText, setPriceText] = useState('');
  const [refInfo, setRefInfo] = useState<{
    price: number;
    badge: EffectiveBadge;
    reportedAt?: string;
    sourceMonth?: string;
  } | null>(null);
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
  const item = items.find((i) => i.item_code === itemCode);

  // Bootstrap the current effective price & freshness date for market+item.
  useEffect(() => {
    if (!itemId || !marketId) return;
    setPriceText('');
    setRefInfo(null);
    setTouched(false);
    const controller = new AbortController();
    fetch(`/api/compare?items=${encodeURIComponent(`${itemId}:1`)}`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error('price probe failed');
        return res.json() as Promise<CompareResponse>;
      })
      .then((data) => {
        const market = data.markets.find((m) => m.id === marketId);
        const row = market?.items.find((i) => i.item_id === itemId);
        if (row && row.price_rm != null) {
          setPriceText(row.price_rm.toFixed(2));
          setRefInfo({
            price: row.price_rm,
            badge: row.badge,
            reportedAt: row.reported_at,
            sourceMonth: row.source_month,
          });
        }
      })
      .catch((e) => {
        if (e?.name !== 'AbortError') setLoadError(true);
      });
    return () => controller.abort();
  }, [itemId, marketId]);

  const inputRm = useMemo(() => {
    const n = parseFloat(priceText);
    return Number.isFinite(n) ? n : null;
  }, [priceText]);

  const valid = inputRm != null && inputRm > 0 && inputRm < 1000;

  function adjust(delta: number) {
    const base = inputRm ?? 0;
    const next = Math.max(0, Math.round((base + delta) * 100) / 100);
    setPriceText(next.toFixed(2));
    setTouched(true);
    setDetected(null);
    setReviewed(false);
  }

  const submit = useCallback(
    async (priceRm: number, sourceType: 'still_same' | 'tap' | 'ai_snap') => {
      if (!marketId || !itemId) return;
      const market = meta?.markets.find((m) => m.id === marketId);
      setSubmitting(true);
      setOutcome(null);
      try {
        const res = await fetch('/api/report', {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
          },
          body: JSON.stringify({
            market_id: marketId,
            item_id: itemId,
            price_rm: priceRm,
            source_type: sourceType,
            user_hash: clientHash(),
          }),
        });
        if (!res.ok) throw new Error('report failed');
        const data = (await res.json()) as ReportOutcome;
        setOutcome(data);
        recordContribution({
          kind: 'price',
          marketId,
          marketName: market?.name ?? 'Pasar',
          itemId,
          itemName: item ? (lang === 'ms' ? item.name_bm : item.name_en) : '',
          unit: item?.unit,
          priceRm: data.price_rm,
          status: data.status,
        });
      } catch {
        setLoadError(true);
      } finally {
        setSubmitting(false);
      }
    },
    [marketId, itemId, meta, item, lang, accessToken],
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
          const matched = findMatchingCatalogItem(items, body.parsed.item);
          if (matched) {
            if (matched.item_code !== itemCode) setItemCode(matched.item_code);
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
    [items, itemCode],
  );

  // Key MarketItemPicker options by item_code so itemId and onItemChange match consistently.
  const pickerItems = useMemo(
    () =>
      items.map((i) => ({
        ...i,
        id: i.item_code,
        category: i.category as ItemCategory,
      })),
    [items],
  );

  const metaPending = !meta;

  return (
    <AppShell title={t(lang, 'updateTitle')}>
      {metaError || loadError ? (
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
      ) : (
        <div className="mx-auto w-full max-w-xl">
          <h2 className="text-2xl font-extrabold text-emerald lg:hidden">{t(lang, 'updateTitle')}</h2>
          <p className="mt-1 text-sm font-medium text-muted">{t(lang, 'updateSub')}</p>

          {metaPending ? (
            <LoadingCard lang={lang} label={t(lang, 'loadingPrices')} className="mt-4" />
          ) : (
            <div className="mt-4 flex flex-col gap-5 rounded-card border border-line bg-card p-4 shadow-sm sm:p-5">
              <MarketItemPicker
                lang={lang}
                markets={
                  meta.markets.map((m) => ({
                    id: m.id,
                    premise_code: m.premise_code ?? '',
                    name: m.name,
                    market_type: m.market_type as 'pasar_basah' | 'mart',
                    district: m.district ?? '',
                    address: m.address ?? '',
                    lat: m.lat ?? null,
                    lng: m.lng ?? null,
                    hours_json: m.hours_json ?? {},
                    status: 'active' as const,
                    market_subtype: m.market_subtype ?? null,
                    confirm_count: 0,
                  }))
                }
                items={pickerItems}
                marketId={marketId}
                itemId={itemCode}
                onMarketChange={setMarketId}
                onItemChange={setItemCode}
              />

              {/* Reference price with source date */}
              {refInfo && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-control bg-savings p-4">
                  <div>
                    <p className="text-xs font-semibold text-muted">{t(lang, 'updateReference')}</p>
                    <p className="rm-nums mt-0.5 text-xl font-extrabold text-emerald">
                      RM {refInfo.price.toFixed(2)}{' '}
                      {item ? `/ ${formatItemUnit(item, lang)}` : ''}
                    </p>
                  </div>
                  <SourceBadge
                    lang={lang}
                    badge={refInfo.badge}
                    hoursAgo={refInfo.reportedAt ? hoursSince(refInfo.reportedAt) : undefined}
                    sourceMonth={refInfo.sourceMonth}
                  />
                </div>
              )}

              {/* Exact numeric entry + ±RM 0.50 */}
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
                  {touched && valid && refInfo && parseFloat(priceText) === refInfo.price && !detected
                    ? t(lang, 'updateSame')
                    : t(lang, 'updateExactHint')}
                </p>
              </div>

              {/* One-tap same-price confirmation */}
              <button
                type="button"
                disabled={submitting || !refInfo}
                onClick={() => refInfo && submit(refInfo.price, 'still_same')}
                className="min-h-[48px] w-full rounded-control bg-savings px-3 text-base font-bold text-emerald disabled:opacity-40"
              >
                {refInfo ? tf(lang, 'stillSame', { rm: refInfo.price.toFixed(2) }) : t(lang, 'loadingPrices')}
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

              {/* ONE primary action */}
              <button
                type="button"
                disabled={submitting || !valid}
                onClick={() => inputRm != null && submit(inputRm, detected != null && reviewed ? 'ai_snap' : 'tap')}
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
      )}
    </AppShell>
  );
}

export default function UpdatePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[55vh] items-center justify-center">
          <Spinner size={32} />
        </div>
      }
    >
      <UpdateScreen />
    </Suspense>
  );
}
