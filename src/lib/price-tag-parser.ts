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
 * Parses a Ringgit + optional Sen pair into a valid Malaysian market price (RM 0.30 - RM 300.00).
 */
function toValidRm(wholeRaw: string, centsRaw?: string): number | null {
  const whole = Number(wholeRaw);
  if (!Number.isFinite(whole)) return null;
  let val = whole;
  if (centsRaw !== undefined && centsRaw !== '') {
    const cents = centsRaw.length === 1 ? Number(centsRaw) * 10 : Number(centsRaw);
    if (!Number.isFinite(cents)) return null;
    val = whole + cents / 100;
  }
  if (val < 0.3 || val > 300) return null;
  return Math.round(val * 100) / 100;
}

// Decimal separators commonly produced by OCR on bold supermarket/wet-market price tags
// (dots, commas, middots, bullets, degree signs, colons, hyphens, apostrophes, underscores).
const DEC_SEP = '[.,·•°:_\'\\-]';

/**
 * Extracts a likely Malaysian wet-market price in RM from raw OCR text.
 * Always prioritizes decimal prices (e.g. "RM 3.69", "RM 3. 69", "RM 3 69 /KG",
 * or standalone "3.69") over whole-number "RM 3" matches so OCR dot/spacing
 * glitches never truncate cents to ".00".
 */
function extractPriceRm(raw: string): number | null {
  // Strip parenthesized SKU/PLU codes like "(3586)" and "SKU 7478" so they never interfere.
  const cleaned = raw
    .replace(/\b(?:SKU|PLU|CODE|BARCODE)\s*[:#-]?\s*\d+/gi, ' ')
    .replace(/\(\s*\d{3,}\s*\)/g, ' ');

  // 1a. Explicit RM prefix WITH decimal separator (allows OCR spaces around dot/comma/middot, e.g. "RM 3. 69", "RM 3 · 69")
  const rmDec = cleaned.match(
    new RegExp(`R\\s*M\\s*[:.]?\\s*(\\d{1,3})\\s*${DEC_SEP}\\s*(\\d{1,2})(?!\\d)`, 'i'),
  );
  if (rmDec) {
    const val = toValidRm(rmDec[1], rmDec[2]);
    if (val != null) return val;
  }

  // 1b. Explicit RM prefix with superscript/spaced 2-digit cents where OCR dropped the dot
  //     e.g. "RM 3 69 /KG" or "RM 12 50" (exact 2 digits, not followed by a unit like "500g" or more digits)
  const rmSpacedCents = cleaned.match(
    /R\s*M\s*[:.]?\s*(\d{1,3})[ \t]+(\d{2})(?=$|[\s/]|(?:kg|ikat|pek|biji|ekor|papan)\b)/i,
  );
  if (rmSpacedCents) {
    const val = toValidRm(rmSpacedCents[1], rmSpacedCents[2]);
    if (val != null) return val;
  }

  // 2a. Decimal price right before "/kg", "/ikat", "/pek", etc. (works even when "RM" was misread as "fw")
  const slashDec = cleaned.match(
    new RegExp(
      `(?<!\\d)(\\d{1,3})\\s*${DEC_SEP}\\s*(\\d{1,2})\\s*\\/\\s*(?:kg|g|ikat|pek|biji|ekor|papan)`,
      'i',
    ),
  );
  if (slashDec) {
    const val = toValidRm(slashDec[1], slashDec[2]);
    if (val != null) return val;
  }

  // 2b. Spaced 2-digit cents right before "/kg" etc., e.g. "3 69 /KG"
  const slashSpaced = cleaned.match(
    /(?<!\d)(\d{1,3})[ \t]+(\d{2})\s*\/\s*(?:kg|g|ikat|pek|biji|ekor|papan)/i,
  );
  if (slashSpaced) {
    const val = toValidRm(slashSpaced[1], slashSpaced[2]);
    if (val != null) return val;
  }

  // 3. Standalone decimal price with 2 decimal digits (e.g. "3.69", "3. 69", "12,50")
  //    Checked BEFORE whole-integer "RM 3" so a misread "RM" prefix or split line still finds "3.69".
  const decRegex = new RegExp(`(?<!\\d)(\\d{1,3})\\s*[.,·•]\\s*(\\d{2})(?!\\d)`, 'g');
  for (const m of cleaned.matchAll(decRegex)) {
    const val = toValidRm(m[1], m[2]);
    if (val != null) return val;
  }

  // 4. Whole-ringgit explicit RM prefix (e.g. "RM 14" or "RM10 /KG")
  const rmInt = cleaned.match(/R\s*M\s*[:.]?\s*(\d{1,3})(?!\d)/i);
  if (rmInt) {
    const val = toValidRm(rmInt[1]);
    if (val != null) return val;
  }

  // 5. Whole-ringgit price right before "/kg", "/ikat", etc. (e.g. "12 /KG")
  const slashInt = cleaned.match(
    /(?<!\d)(\d{1,3})\s*\/\s*(?:kg|ikat|pek|biji|ekor|papan)/i,
  );
  if (slashInt) {
    const val = toValidRm(slashInt[1]);
    if (val != null) return val;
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
