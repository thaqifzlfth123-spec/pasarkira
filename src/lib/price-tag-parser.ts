import { CATALOG, ITEM_SEARCH_ALIASES, findMatchingCatalogItem } from './catalog';
import type { ParsedTag } from './ilmu-vision';

const UNIT_PATTERNS: Array<{ re: RegExp; unit: string }> = [
  { re: /\b(?:1\s*)?kg\b|\bkilogram\b|\bkilo\b/i, unit: '1kg' },
  { re: /\b500\s*g\b|\bsetengah\s*kilo\b/i, unit: '500g' },
  { re: /\b250\s*g\b/i, unit: '250g' },
  { re: /\b100\s*g\b/i, unit: '100g' },
  { re: /\b30\s*(?:biji|pcs|butir|telur)\b|\b1\s*papan\b|\bsepapan\b|\btray\b/i, unit: '30 pcs' },
  { re: /\b15\s*(?:biji|pcs)\b/i, unit: '15 pcs' },
  { re: /\b10\s*(?:biji|pcs|butir)\b/i, unit: '10 pcs' },
  { re: /\b4\s*(?:biji|pcs)\b/i, unit: '4 pcs' },
  { re: /\bikat\b|\bbunch\b/i, unit: '1 ikat' },
  { re: /\bpek\b|\bpack\b|\bbungkus\b/i, unit: '1 pek' },
  { re: /\bbiji\b|\bpiece\b|\bpc\b/i, unit: '1 biji' },
  { re: /\btiub\b|\btube\b/i, unit: '1 tiub' },
  { re: /\b10\s*kg\b/i, unit: '10kg' },
  { re: /\b5\s*kg\b/i, unit: '5kg' },
];

/**
 * Extracts a likely Malaysian wet-market price in RM from raw OCR text.
 * Prefers explicit "RM X.XX" patterns, then standalone decimal numbers.
 */
function extractPriceRm(raw: string): number | null {
  const cleaned = raw.replace(/,/g, '.');

  // 1. Explicit RM prefix (handles OCR quirks like "RM 12.50", "R M 9.80", "RM14")
  const rmMatch = cleaned.match(/R\s*M\s*[:.]?\s*(\d{1,3}(?:\.\d{1,2})?)/i);
  if (rmMatch) {
    const val = Number(rmMatch[1]);
    if (Number.isFinite(val) && val >= 0.3 && val <= 300) {
      return Math.round(val * 100) / 100;
    }
  }

  // 2. Price followed by "/kg", "/ikat", "/pek", etc.
  const slashMatch = cleaned.match(/(\d{1,3}(?:\.\d{1,2})?)\s*\/\s*(?:kg|g|ikat|pek|biji|ekor|papan)/i);
  if (slashMatch) {
    const val = Number(slashMatch[1]);
    if (Number.isFinite(val) && val >= 0.3 && val <= 300) {
      return Math.round(val * 100) / 100;
    }
  }

  // 3. Standalone decimal price (e.g. "12.50" or "9.80")
  const decMatches = Array.from(cleaned.matchAll(/\b(\d{1,3}\.\d{2})\b/g));
  for (const m of decMatches) {
    const val = Number(m[1]);
    if (Number.isFinite(val) && val >= 0.3 && val <= 300) {
      return Math.round(val * 100) / 100;
    }
  }

  return null;
}

function extractUnit(raw: string): string | null {
  for (const { re, unit } of UNIT_PATTERNS) {
    if (re.test(raw)) return unit;
  }
  return null;
}

function matchCatalogItemFromText(raw: string): { name: string; unit: string } | null {
  const lines = raw
    .split(/[\r\n]+/)
    .map((l) => l.replace(/R\s*M\s*[\d.,]+/gi, '').replace(/\d+(?:\.\d+)?\s*(?:kg|g|rm|sen|biji|pcs)/gi, '').trim())
    .filter((l) => l.length >= 3);

  // Try full cleaned lines first against catalog aliases.
  for (const line of lines) {
    const found = findMatchingCatalogItem(CATALOG, line);
    if (found) return { name: found.name_bm, unit: found.unit };
  }

  // Try full text against each catalog item's name & search terms.
  const lower = raw.toLowerCase();
  let best: { name: string; unit: string; score: number } | null = null;
  for (const item of CATALOG) {
    const candidates = [item.name_bm, item.name_en, ...(ITEM_SEARCH_ALIASES[item.item_code] ?? [])];
    for (const term of candidates) {
      const t = term.toLowerCase().trim();
      if (t.length < 3) continue;
      if (lower.includes(t) && (!best || t.length > best.score)) {
        best = { name: item.name_bm, unit: item.unit, score: t.length };
      }
    }
  }
  return best ? { name: best.name, unit: best.unit } : null;
}

/**
 * Parses raw OCR text from a Malaysian wet-market price sign into a structured
 * ParsedTag. Returns null if no valid RM price can be extracted.
 */
export function parsePriceTagText(rawText: string): ParsedTag | null {
  if (!rawText || rawText.trim().length < 2) return null;
  const price_rm = extractPriceRm(rawText);
  if (price_rm == null) return null;

  const matchedItem = matchCatalogItemFromText(rawText);
  const explicitUnit = extractUnit(rawText);

  const fallbackName =
    rawText
      .split(/[\r\n]+/)
      .map((l) => l.replace(/R\s*M\s*[:.]?\s*[\d.,]+/gi, '').replace(/[^a-zA-Z\s&/-]/g, '').trim())
      .find((l) => l.length >= 3) ?? 'Barang Pasar';

  return {
    item: matchedItem?.name ?? fallbackName,
    price_rm,
    unit: explicitUnit ?? matchedItem?.unit ?? '1kg',
    confidence: matchedItem ? 0.8 : 0.6,
  };
}
