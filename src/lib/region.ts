import type { GeoPoint } from './geo';

/**
 * Service area for now: Kuala Lumpur + Selangor (Klang Valley).
 * Bounding box around Selangor + KL, excluding the Negeri Sembilan
 * southeast corner (Nilai / Seremban) so GPS outside KL & Selangor
 * cleanly falls back to KL centre.
 */
export const SERVICE_AREA = {
  minLat: 2.6,
  maxLat: 3.87,
  minLng: 100.78,
  maxLng: 101.97,
} as const;

export const KL_CENTRE: GeoPoint = { lat: 3.139, lng: 101.6869 };

export function isInServiceArea(p: GeoPoint): boolean {
  if (
    !Number.isFinite(p.lat) ||
    !Number.isFinite(p.lng) ||
    p.lat < SERVICE_AREA.minLat ||
    p.lat > SERVICE_AREA.maxLat ||
    p.lng < SERVICE_AREA.minLng ||
    p.lng > SERVICE_AREA.maxLng
  ) {
    return false;
  }
  // Exclude Negeri Sembilan (Nilai ~2.815,101.797 & Seremban ~2.730,101.938)
  // while keeping Sepang/KLIA, Cyberjaya, Bangi, Kajang, Semenyih, and Banting.
  if (p.lat < 2.88 && p.lng > 101.75) {
    return false;
  }
  return true;
}
