'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { AppShell } from '@/components/AppShell';
import { t } from '@/lib/i18n';
import { loadLang, subscribeLang } from '@/lib/basket-store';
import type { Lang } from '@/lib/types';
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

function SnapScreen() {
  const params = useSearchParams();
  const [lang, setLang] = useState<Lang>('ms');
  const [markets, setMarkets] = useState<Array<{ id: string; name: string; market_type: 'pasar_basah' | 'mart' }>>([]);
  const [items, setItems] = useState<Array<{ id: string; item_code: string; name_bm: string; name_en: string; unit: string }>>([]);
  const [marketId, setMarketId] = useState('');
  const [itemCode, setItemCode] = useState('');
  const [rm, setRm] = useState<number | null>(null);
  const [scanning, setScanning] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ParsedTag | null>(null);
  const [scanFailed, setScanFailed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [outcome, setOutcome] = useState<ReportOutcome | null>(null);

  useEffect(() => {
    setLang(loadLang());
    const unsub = subscribeLang(setLang);
    fetch('/api/meta')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('meta failed'))))
      .then((d: { markets: typeof markets; items: typeof items }) => {
        setMarkets(d.markets);
        setItems(d.items);
        const fromUrl = params.get('market');
        setMarketId(fromUrl && d.markets.some((m) => m.id === fromUrl) ? fromUrl : d.markets[0]?.id ?? '');
        setItemCode(d.items[0]?.item_code ?? '');
      })
      .catch(() => setScanFailed(true));
    return unsub;
  }, [params]);

  const snap = useCallback(async (file: File) => {
    setScanning(true);
    setScanFailed(false);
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
        // AI proposes, the user confirms (plan §6): prefill, never auto-save.
        setParsed(body.parsed);
        setRm(body.parsed.price_rm);
      } else {
        setScanFailed(true);
      }
    } catch {
      setScanFailed(true);
    } finally {
      setScanning(false);
    }
  }, []);

  const submit = useCallback(
    async (source: 'ai_snap' | 'tap') => {
      const item = items.find((i) => i.item_code === itemCode);
      if (!item || !marketId || rm == null) return;
      setSubmitting(true);
      setOutcome(null);
      try {
        const res = await fetch('/api/report', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            market_id: marketId,
            item_id: item.id,
            price_rm: rm,
            source_type: source,
          }),
        });
        if (!res.ok) throw new Error('report failed');
        setOutcome((await res.json()) as ReportOutcome);
      } catch {
        setScanFailed(true);
      } finally {
        setSubmitting(false);
      }
    },
    [items, itemCode, marketId, rm],
  );

  const marketItems = items.map((i) => ({
    id: i.item_code,
    item_code: i.item_code,
    name_bm: i.name_bm,
    name_en: i.name_en,
    unit: i.unit,
    category: 'ikan' as const,
  }));

  return (
    <AppShell title={t(lang, 'navSnap')}>
      <section className="bg-card border border-line rounded-card p-4 flex flex-col gap-4">
        <p className="text-[14px] font-medium text-muted">{t(lang, 'scanHint')}</p>
        <label className="block min-h-[48px] rounded-control bg-terracotta text-white text-[16px] font-bold flex items-center justify-center">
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
          <img src={photo} alt={t(lang, 'scanTitle')} width={640} height={480} className="rounded-control border border-line w-full h-auto" />
        )}
        {scanFailed && (
          <p role="alert" className="text-[14px] font-bold text-high">
            {t(lang, 'scanFallback')}
          </p>
        )}
      </section>

      {parsed && (
        <section className="bg-card border border-line rounded-card p-4 flex flex-col gap-3">
          <h2 className="text-[19px] font-bold">{t(lang, 'snapConfirmTitle')}</h2>
          <div className="grid grid-cols-1 gap-2 text-[16px]">
            <p>
              <span className="font-bold">{t(lang, 'snapItemLabel')}:</span> {parsed.item}
            </p>
            <p className="rm-nums">
              <span className="font-bold">{t(lang, 'snapPriceLabel')}:</span> {parsed.price_rm.toFixed(2)}
            </p>
            <p>
              <span className="font-bold">{t(lang, 'snapUnitLabel')}:</span> {parsed.unit}
            </p>
          </div>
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

      {rm != null && (
        <section className="bg-card border border-line rounded-card p-4 flex flex-col gap-3">
          <RmStepper lang={lang} initialRm={rm} step={0.5} onChange={setRm} />
          <button
            type="button"
            disabled={submitting}
            onClick={() => submit(parsed ? 'ai_snap' : 'tap')}
            className="min-h-[48px] rounded-control bg-emerald text-white text-[16px] font-bold disabled:opacity-40"
          >
            {submitting ? t(lang, 'updating') : t(lang, 'snapSubmit')}
          </button>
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
