/**
 * api.ilmu.ai multimodal call, server-only. Returns null on any failure:
 * missing key, network error, timeout, or unparseable/low-confidence
 * response. The manual stepper is the fallback for every null (BP §3).
 */

const TIMEOUT_MS = 8000;
const MIN_CONFIDENCE = 0.5;

export interface ParsedTag {
  item: string;
  price_rm: number;
  unit: string;
  confidence: number;
}

interface IlmuResponse {
  item?: unknown;
  price?: unknown;
  unit?: unknown;
  confidence?: unknown;
}

interface GeminiCandidateResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
}

async function callGeminiVision(imageBase64: string, apiKey: string): Promise<ParsedTag | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: 'Read this Malaysian wet-market price tag. Reply ONLY with compact JSON: {"item":"<name in Malay>","price":<number in RM>,"unit":"<e.g. 1kg, 500g, 1 ikat, 10 pcs>","confidence":<0 to 1>}.',
              },
              {
                inlineData: {
                  mimeType: 'image/jpeg',
                  data: imageBase64,
                },
              },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: 'application/json',
        },
      }),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const body = (await res.json()) as GeminiCandidateResponse;
    const raw = body.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!raw) return null;
    const data = JSON.parse(raw) as IlmuResponse;
    const price = Number(data.price);
    const confidence = Number(data.confidence);
    if (
      typeof data.item !== 'string' ||
      data.item.trim() === '' ||
      !Number.isFinite(price) ||
      price <= 0 ||
      typeof data.unit !== 'string' ||
      !Number.isFinite(confidence) ||
      confidence < MIN_CONFIDENCE
    ) {
      return null;
    }
    return {
      item: data.item.trim(),
      price_rm: Math.round(price * 100) / 100,
      unit: data.unit.trim() || '1kg',
      confidence,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function callIlmuVision(imageBase64: string): Promise<ParsedTag | null> {
  const key = process.env.ILMU_API_KEY;
  if (!key) {
    const geminiKey = process.env.GEMINI_API_KEY;
    if (geminiKey) return callGeminiVision(imageBase64, geminiKey);
    return null;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch('https://api.ilmu.ai/v1/vision', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${key}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        image_base64: imageBase64,
        prompt:
          'Read this Malaysian wet-market price tag. Reply with item name, price in RM, unit, and your confidence from 0 to 1.',
      }),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as IlmuResponse;
    const price = Number(data.price);
    const confidence = Number(data.confidence);
    if (
      typeof data.item !== 'string' ||
      data.item === '' ||
      !Number.isFinite(price) ||
      price <= 0 ||
      typeof data.unit !== 'string' ||
      !Number.isFinite(confidence) ||
      confidence < MIN_CONFIDENCE
    ) {
      return null;
    }
    return {
      item: data.item,
      price_rm: Math.round(price * 100) / 100,
      unit: data.unit,
      confidence,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
