'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Camera, ImagePlus, Sparkles } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { t } from '@/lib/i18n';
import { loadLang, subscribeLang } from '@/lib/basket-store';
import { findMatchingCatalogItem, formatItemUnit } from '@/lib/catalog';
import { clientHash } from '@/lib/client-hash';
import { recordContribution } from '@/lib/contributions';
import { parsePriceTagText } from '@/lib/price-tag-parser';
import type { EffectiveBadge, ItemCategory, Lang } from '@/lib/types';
import type { CompareResponse } from '@/app/api/compare/route';
import { MarketItemPicker } from '@/components/MarketItemPicker';
import { RmStepper } from '@/components/RmStepper';
import { SourceBadge } from '@/components/StatusBadge';
import { VerdictBanner, type ReportOutcome } from '@/components/VerdictBanner';
import { LoadingCard, Spinner } from '@/components/LoadingState';

async function compressToDataUrl(
  file: File,
  maxEdge = 1280,
): Promise<{ colorUrl: string; ocrUrl: string }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx?.drawImage(bitmap, 0, 0, w, h);
  const colorUrl = canvas.toDataURL('image/jpeg', 0.88);

  // Create a grayscale high-contrast copy for on-device OCR so decimal dots
  // and dark shelf-label digits stand out cleanly against stainless steel/glare.
  let ocrUrl = colorUrl;
  if (ctx) {
    try {
      const imgData = ctx.getImageData(0, 0, w, h);
      const d = imgData.data;
      const contrast = 1.35;
      for (let i = 0; i < d.length; i += 4) {
        const gray = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        const boosted = Math.max(0, Math.min(255, (gray - 128) * contrast + 128));
        d[i] = boosted;
        d[i + 1] = boosted;
        d[i + 2] = boosted;
      }
      ctx.putImageData(imgData, 0, 0);
      ocrUrl = canvas.toDataURL('image/png');
    } catch {
      ocrUrl = colorUrl;
    }
  }

  bitmap.close();
  return { colorUrl, ocrUrl };
}

interface ParsedTag {
  item: string;
  price_rm: number;
  unit: string;
  confidence: number;
}

interface SnapItemMeta {
  id: string;
  item_code: string;
  name_bm: string;
  name_en: string;
  unit: string;
  category?: ItemCategory;
}

function hoursSince(iso: string): number {
  return Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / (1000 * 60 * 60)));
}

function SnapScreen() {
  const params = useSearchParams();
  const { accessToken } = useAuth();
  const [lang, setLang] = useState<Lang>('ms');
  const [markets, setMarkets] = useState<Array<{ id: string; name: string; market_type: 'pasar_basah' | 'mart' }>>([]);
  const [items, setItems] = useState<SnapItemMeta[]>([]);
  const [metaLoaded, setMetaLoaded] = useState(false);
  const [marketId, setMarketId] = useState('');
  const [itemCode, setItemCode] = useState('');
  const [rm, setRm] = useState<number>(10);
  const [priceText, setPriceText] = useState<string>('10.00');
  const [refInfo, setRefInfo] = useState<{
    price: number;
    badge: EffectiveBadge;
    reportedAt?: string;
    sourceMonth?: string;
  } | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanStage, setScanStage] = useState<'ai' | 'ocr' | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ParsedTag | null>(null);
  const [parsedVia, setParsedVia] = useState<'ai' | 'ocr' | null>(null);
  const [scanFailed, setScanFailed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(false);
  const [outcome, setOutcome] = useState<ReportOutcome | null>(null);
  const skipNextRefPrefill = useRef(false);

  useEffect(() => {
    setLang(loadLang());
    const unsub = subscribeLang(setLang);
    fetch('/api/meta')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('meta failed'))))
      .then((d: { markets: typeof markets; items: SnapItemMeta[] }) => {
        setMarkets(d.markets);
        setItems(d.items);
        const fromUrl = params.get('market');
        setMarketId(fromUrl && d.markets.some((m) => m.id === fromUrl) ? fromUrl : d.markets[0]?.id ?? '');
        setItemCode(d.items[0]?.item_code ?? '');
        setMetaLoaded(true);
      })
      .catch(() => {
        setScanFailed(true);
        setMetaLoaded(true);
      });
    return unsub;
  }, [params]);

  // Prefill the manual RM input & stepper with the selected market+item's current price.
  useEffect(() => {
    const item = items.find((i) => i.item_code === itemCode);
    if (!marketId || !item) return;
    const controller = new AbortController();
    fetch(`/api/compare?items=${encodeURIComponent(`${item.id}:1`)}`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('compare failed'))))
      .then((d: CompareResponse) => {
        const market = d.markets.find((m) => m.id === marketId);
        const row = market?.items[0];
        if (row && row.price_rm != null) {
          setRefInfo({
            price: row.price_rm,
            badge: row.badge,
            reportedAt: row.reported_at,
            sourceMonth: row.source_month,
          });
          if (skipNextRefPrefill.current) {
            skipNextRefPrefill.current = false;
            return;
          }
          setRm(row.price_rm);
          setPriceText(row.price_rm.toFixed(2));
        } else {
          setRefInfo(null);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [marketId, itemCode, items]);

  const applyParsedTag = useCallback(
    (tag: ParsedTag, via: 'ai' | 'ocr') => {
      setParsed(tag);
      setParsedVia(via);
      const detectedPrice = Math.round(tag.price_rm * 100) / 100;
      setRm(detectedPrice);
      setPriceText(detectedPrice.toFixed(2));
      const matched = findMatchingCatalogItem(items, tag.item);
      if (matched && matched.item_code !== itemCode) {
        skipNextRefPrefill.current = true;
        setItemCode(matched.item_code);
      }
    },
    [items, itemCode],
  );

  const snap = useCallback(
    async (file: File) => {
      setScanning(true);
      setScanStage('ai');
      setScanFailed(false);
      setSubmitError(false);
      setOutcome(null);
      setParsed(null);
      setParsedVia(null);
      try {
        const { colorUrl, ocrUrl } = await compressToDataUrl(file);
        setPhoto(colorUrl);
        let serverParsed: ParsedTag | null = null;
        try {
          const res = await fetch('/api/scan-price', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ photo_base64: colorUrl.split(',')[1] }),
          });
          if (res.ok) {
            const body = (await res.json()) as { parsed: ParsedTag | null; fallback: boolean };
            serverParsed = body.parsed;
          }
        } catch {
          // Fall through to on-device OCR.
        }

        if (serverParsed) {
          applyParsedTag(serverParsed, 'ai');
          return;
        }

        // On-device OCR fallback (Tesseract.js, loaded lazily only when needed)
        // so Snap works immediately even when no server AI vision key is configured.
        setScanStage('ocr');
        const tesseract = await import('tesseract.js');
        const ocr = await tesseract.recognize(ocrUrl, 'eng');
        const localTag = parsePriceTagText(ocr.data?.text ?? '');
        if (localTag) {
          applyParsedTag(localTag, 'ocr');
        } else {
          setScanFailed(true);
        }
      } catch {
        setScanFailed(true);
      } finally {
        setScanning(false);
        setScanStage(null);
      }
    },
    [applyParsedTag],
  );

  const onPriceInputChange = (raw: string) => {
    setPriceText(raw);
    const val = Number(raw);
    if (Number.isFinite(val) && val > 0) {
      setRm(Math.round(val * 100) / 100);
    }
  };

  const onStepperChange = (next: number) => {
    setRm(next);
    setPriceText(next.toFixed(2));
  };

  const submit = useCallback(
    async (source: 'ai_snap' | 'tap') => {
      const item = items.find((i) => i.item_code === itemCode);
      const market = markets.find((m) => m.id === marketId);
      const parsedNum = Number(priceText);
      const finalPrice = Number.isFinite(parsedNum) && parsedNum > 0 ? parsedNum : rm;
      if (!item || !marketId || !(finalPrice > 0)) return;
      setSubmitting(true);
      setSubmitError(false);
      setOutcome(null);
      try {
        const rounded = Math.round(finalPrice * 100) / 100;
        const res = await fetch('/api/report', {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
          },
          body: JSON.stringify({
            market_id: marketId,
            item_id: item.id,
            price_rm: rounded,
            source_type: source,
            user_hash: clientHash(),
          }),
        });
        if (!res.ok) throw new Error('report failed');
        const data = (await res.json()) as ReportOutcome;
        setOutcome(data);
        setScanFailed(false);
        recordContribution({
          kind: 'price',
          marketId,
          marketName: market?.name ?? 'Pasar',
          itemId: item.id,
          itemName: lang === 'ms' ? item.name_bm : item.name_en,
          unit: item.unit,
          priceRm: data.price_rm,
          status: data.status,
        });
      } catch {
        setSubmitError(true);
      } finally {
        setSubmitting(false);
      }
    },
    [items, markets, itemCode, marketId, priceText, rm, lang, accessToken],
  );

  const marketItems = items.map((i) => ({
    id: i.item_code,
    item_code: i.item_code,
    name_bm: i.name_bm,
    name_en: i.name_en,
    unit: i.unit,
    category: (i.category ?? 'ikan') as ItemCategory,
  }));

  const activeItem = items.find((i) => i.item_code === itemCode);
  const validPrice = Number.isFinite(Number(priceText)) && Number(priceText) > 0;

  return (
    <AppShell title={t(lang, 'navSnap')}>
      <section className="flex flex-col gap-4 rounded-card border border-line bg-card p-4 shadow-sm">
        <p className="text-[14px] font-medium text-muted">{t(lang, 'scanHint')}</p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <label className="flex min-h-[48px] items-center justify-center gap-2 rounded-control bg-terracotta px-3 text-[15px] font-bold text-white transition active:scale-[0.98]">
            <Camera size={18} aria-hidden="true" />
            {t(lang, 'snapCameraBtn')}
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) void snap(file);
              }}
            />
          </label>
          <label className="flex min-h-[48px] items-center justify-center gap-2 rounded-control border border-line bg-paper px-3 text-[15px] font-bold text-ink transition hover:border-emerald/40 active:scale-[0.98]">
            <ImagePlus size={18} aria-hidden="true" className="text-emerald" />
            {t(lang, 'snapGalleryBtn')}
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) void snap(file);
              }}
            />
          </label>
        </div>
        {scanning && (
          <p role="status" className="flex items-center gap-2 text-[14px] font-semibold text-emerald">
            <Spinner size={16} />
            <span>
              {scanStage === 'ocr' ? t(lang, 'snapLocalOcrStatus') : t(lang, 'scanUploading')}
            </span>
          </p>
        )}
        {photo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={photo}
            alt={t(lang, 'scanTitle')}
            width={640}
            height={480}
            className="h-auto w-full rounded-control border border-line"
          />
        )}
        {scanFailed && (
          <p role="alert" className="text-[14px] font-bold text-high">
            {t(lang, 'scanFallback')}
          </p>
        )}
      </section>

      {parsed && (
        <section className="flex flex-col gap-2 rounded-card border border-emerald/40 bg-savings/50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[18px] font-bold text-emerald">{t(lang, 'snapConfirmTitle')}</h2>
            {parsedVia && (
              <span className="inline-flex items-center gap-1 rounded-badge bg-card px-2.5 py-0.5 text-[11px] font-bold text-emerald">
                <Sparkles size={12} aria-hidden="true" />
                {parsedVia === 'ocr' ? t(lang, 'snapLocalOcrBadge') : t(lang, 'snapAiBadge')}
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 gap-1 text-[15px]">
            <p>
              <span className="font-bold">{t(lang, 'snapItemLabel')}:</span> {parsed.item}
            </p>
            <p className="rm-nums">
              <span className="font-bold">{t(lang, 'snapPriceLabel')}:</span> RM{' '}
              {parsed.price_rm.toFixed(2)}
            </p>
            <p>
              <span className="font-bold">{t(lang, 'snapUnitLabel')}:</span> {parsed.unit}
            </p>
          </div>
          <p className="text-xs font-medium text-muted">{t(lang, 'updateReview')}</p>
        </section>
      )}

      {/* Mount picker only once options have loaded so native selects always paint selected text */}
      {!metaLoaded ? (
        <LoadingCard lang={lang} label={t(lang, 'loadingMarkets')} />
      ) : markets.length > 0 && items.length > 0 ? (
        <MarketItemPicker
          lang={lang}
          markets={markets.map((m) => ({
            id: m.id,
            premise_code: '',
            name: m.name,
            market_type: m.market_type,
            district: '',
            address: '',
            lat: null,
            lng: null,
            hours_json: {},
            status: 'active' as const,
            market_subtype: null,
            confirm_count: 0,
          }))}
          items={marketItems}
          marketId={marketId}
          itemId={itemCode}
          onMarketChange={setMarketId}
          onItemChange={setItemCode}
        />
      ) : null}

      {/* Always-available manual & confirm price controls so fallback never dead-ends */}
      {items.length > 0 && (
        <section className="flex flex-col gap-3 rounded-card border border-line bg-card p-4 shadow-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <label htmlFor="snap-price-input" className="text-[15px] font-bold">
              {t(lang, 'updateTodayPrice')}
              {activeItem ? ` (${formatItemUnit(activeItem, lang)})` : ''}
            </label>
            {refInfo && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rm-nums text-xs font-semibold text-muted">
                  {t(lang, 'updateReference')}: RM {refInfo.price.toFixed(2)}
                </span>
                <SourceBadge
                  lang={lang}
                  badge={refInfo.badge}
                  hoursAgo={refInfo.reportedAt ? hoursSince(refInfo.reportedAt) : undefined}
                  sourceMonth={refInfo.sourceMonth}
                />
              </div>
            )}
          </div>

          <input
            id="snap-price-input"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0.10"
            value={priceText}
            onChange={(e) => onPriceInputChange(e.target.value)}
            className="rm-nums h-12 w-full rounded-control border border-line bg-paper px-3 text-center text-xl font-extrabold text-ink outline-none focus:border-emerald"
          />

          <RmStepper lang={lang} initialRm={rm} step={0.5} onChange={onStepperChange} />

          {activeItem?.unit === '1kg' && (
            <button
              type="button"
              onClick={() => onStepperChange(Math.round(rm * 2 * 100) / 100)}
              className="min-h-[40px] rounded-control border border-line bg-paper px-3 text-xs font-bold text-muted hover:border-emerald/40 hover:text-emerald"
            >
              {lang === 'ms'
                ? 'Papan tanda bagi 500g? Gandakan ×2 ke 1kg'
                : 'Sign is per 500g? Double ×2 to 1kg'}
            </button>
          )}

          <button
            type="button"
            disabled={submitting || !validPrice || !marketId || !itemCode}
            onClick={() => submit(parsed ? 'ai_snap' : 'tap')}
            className="min-h-[48px] rounded-control bg-emerald text-[16px] font-bold text-white transition hover:bg-emerald-hover active:scale-[0.98] disabled:opacity-40"
          >
            {submitting ? t(lang, 'updating') : t(lang, 'snapSubmit')}
          </button>

          {submitError && (
            <p role="alert" className="text-sm font-bold text-spike">
              {t(lang, 'errorTitle')}
            </p>
          )}
        </section>
      )}

      <div aria-live="polite">
        <VerdictBanner lang={lang} outcome={outcome} />
      </div>
    </AppShell>
  );
}

export default function SnapPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[55vh] items-center justify-center">
          <Spinner size={32} />
        </div>
      }
    >
      <SnapScreen />
    </Suspense>
  );
}
