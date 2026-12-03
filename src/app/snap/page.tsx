'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Camera } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { t } from '@/lib/i18n';
import { loadLang, subscribeLang } from '@/lib/basket-store';
import { findMatchingCatalogItem } from '@/lib/catalog';
import type { ItemCategory, Lang } from '@/lib/types';
import type { CompareResponse } from '@/app/api/compare/route';
import { MarketItemPicker } from '@/components/MarketItemPicker';
import { RmStepper } from '@/components/RmStepper';
import { VerdictBanner, type ReportOutcome } from '@/components/VerdictBanner';

async function compressToDataUrl(file: File, maxEdge = 1280): Promise<string> {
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

function SnapScreen() {
  const params = useSearchParams();
  const [lang, setLang] = useState<Lang>('ms');
  const [markets, setMarkets] = useState<Array<{ id: string; name: string; market_type: 'pasar_basah' | 'mart' }>>([]);
  const [items, setItems] = useState<SnapItemMeta[]>([]);
  const [marketId, setMarketId] = useState('');
  const [itemCode, setItemCode] = useState('');
  const [rm, setRm] = useState<number>(10);
  const [priceText, setPriceText] = useState<string>('10.00');
  const [refPrice, setRefPrice] = useState<number | null>(null);
  const [scanning, setScanning] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ParsedTag | null>(null);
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
      })
      .catch(() => setScanFailed(true));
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
        const current = market?.items[0]?.price_rm ?? null;
        setRefPrice(current);
        if (skipNextRefPrefill.current) {
          skipNextRefPrefill.current = false;
          return;
        }
        if (current != null) {
          setRm(current);
          setPriceText(current.toFixed(2));
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [marketId, itemCode, items]);

  const snap = useCallback(
    async (file: File) => {
      setScanning(true);
      setScanFailed(false);
      setSubmitError(false);
      setOutcome(null);
      setParsed(null);
      try {
        const dataUrl = await compressToDataUrl(file);
        setPhoto(dataUrl);
        const res = await fetch('/api/scan-price', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ photo_base64: dataUrl.split(',')[1] }),
        });
        if (!res.ok) throw new Error('scan failed');
        const body = (await res.json()) as { parsed: ParsedTag | null; fallback: boolean };
        if (body.parsed) {
          // AI proposes, the user confirms: prefill price and auto-match item, never auto-save.
          setParsed(body.parsed);
          const detectedPrice = Math.round(body.parsed.price_rm * 100) / 100;
          setRm(detectedPrice);
          setPriceText(detectedPrice.toFixed(2));
          const matched = findMatchingCatalogItem(items, body.parsed.item);
          if (matched && matched.item_code !== itemCode) {
            skipNextRefPrefill.current = true;
            setItemCode(matched.item_code);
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
      const parsedNum = Number(priceText);
      const finalPrice = Number.isFinite(parsedNum) && parsedNum > 0 ? parsedNum : rm;
      if (!item || !marketId || !(finalPrice > 0)) return;
      setSubmitting(true);
      setSubmitError(false);
      setOutcome(null);
      try {
        const res = await fetch('/api/report', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            market_id: marketId,
            item_id: item.id,
            price_rm: Math.round(finalPrice * 100) / 100,
            source_type: source,
          }),
        });
        if (!res.ok) throw new Error('report failed');
        setOutcome((await res.json()) as ReportOutcome);
        setScanFailed(false);
      } catch {
        setSubmitError(true);
      } finally {
        setSubmitting(false);
      }
    },
    [items, itemCode, marketId, priceText, rm],
  );

  const marketItems = items.map((i) => ({
    id: i.item_code,
    item_code: i.item_code,
    name_bm: i.name_bm,
    name_en: i.name_en,
    unit: i.unit,
    category: (i.category ?? 'ikan') as ItemCategory,
  }));

  const validPrice = Number.isFinite(Number(priceText)) && Number(priceText) > 0;

  return (
    <AppShell title={t(lang, 'navSnap')}>
      <section className="flex flex-col gap-4 rounded-card border border-line bg-card p-4 shadow-sm">
        <p className="text-[14px] font-medium text-muted">{t(lang, 'scanHint')}</p>
        <label className="flex min-h-[48px] items-center justify-center gap-2 rounded-control bg-terracotta text-[16px] font-bold text-white transition active:scale-[0.98]">
          <Camera size={18} aria-hidden="true" />
          {t(lang, 'scanTitle')}
          <input
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) snap(file);
            }}
          />
        </label>
        {scanning && (
          <p role="status" className="text-[14px] font-medium text-muted">
            {t(lang, 'scanUploading')}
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
          <h2 className="text-[18px] font-bold text-emerald">{t(lang, 'snapConfirmTitle')}</h2>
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

      {/* Always-available manual & confirm price controls so fallback never dead-ends */}
      {items.length > 0 && (
        <section className="flex flex-col gap-3 rounded-card border border-line bg-card p-4 shadow-sm">
          <div className="flex items-baseline justify-between gap-2">
            <label htmlFor="snap-price-input" className="text-[15px] font-bold">
              {t(lang, 'updateTodayPrice')}
            </label>
            {refPrice != null && (
              <span className="rm-nums text-xs font-semibold text-muted">
                {t(lang, 'updateReference')}: RM {refPrice.toFixed(2)}
              </span>
            )}
          </div>

          <input
            id="snap-price-input"
            type="number"
            inputMode="decimal"
            step="0.10"
            min="0.10"
            value={priceText}
            onChange={(e) => onPriceInputChange(e.target.value)}
            className="rm-nums h-12 w-full rounded-control border border-line bg-paper px-3 text-center text-xl font-extrabold text-ink outline-none focus:border-emerald"
          />

          <RmStepper lang={lang} initialRm={rm} step={0.5} onChange={onStepperChange} />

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
    <Suspense fallback={<p className="p-4 text-[16px] font-medium text-muted">Loading...</p>}>
      <SnapScreen />
    </Suspense>
  );
}
