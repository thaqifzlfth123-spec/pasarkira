import type { GeoPoint } from './geo';

/**
 * Service area for now: Kuala Lumpur + Selangor (Klang Valley).
 * A generous bounding box around Selangor, which fully contains KL.
 */
export const SERVICE_AREA = {
  minLat: 2.55,
  maxLat: 3.9,
  minLng: 100.7,
  maxLng: 102.05,
} as const;

export const KL_CENTRE: GeoPoint = { lat: 3.139, lng: 101.6869 };

export function isInServiceArea(p: GeoPoint): boolean {
  return (
    Number.isFinite(p.lat) &&
    Number.isFinite(p.lng) &&
    p.lat >= SERVICE_AREA.minLat &&
    p.lat <= SERVICE_AREA.maxLat &&
    p.lng >= SERVICE_AREA.minLng &&
    p.lng <= SERVICE_AREA.maxLng
  );
}
