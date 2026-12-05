'use client';

import { useEffect, useState } from 'react';
import type { GeoPoint } from './geo';
import { loadLocation } from './location-store';
import { KL_CENTRE, isInServiceArea } from './region';
import { reverseGeocode } from './reverse-geocode';

export interface UserPosition {
  pos: GeoPoint;
  /** Area name: the picked area in manual mode, or the detected city in GPS mode. */
  label: string | null;
  source: 'manual' | 'gps' | 'default';
  /** GPS position was outside KL & Selangor, so KL centre is used instead. */
  outOfArea: boolean;
  ready: boolean;
}

/**
 * Where to measure "nearby" from: the Settings area if picked, otherwise
 * browser location. Positions outside KL & Selangor fall back to KL centre
 * so the app never shows an empty list just because GPS is elsewhere.
 * In GPS mode the city name (e.g. "Kuala Lumpur") is looked up from the coordinates.
 */
export function useUserPosition(): UserPosition {
  const [state, setState] = useState<UserPosition>({
    pos: KL_CENTRE,
    label: null,
    source: 'default',
    outOfArea: false,
    ready: false,
  });

  useEffect(() => {
    let cancelled = false;

    const setting = loadLocation();
    if (setting.mode === 'manual') {
      setState({
        pos: { lat: setting.lat, lng: setting.lng },
        label: setting.label,
        source: 'manual',
        outOfArea: false,
        ready: true,
      });
      return;
    }
    if (!('geolocation' in navigator)) {
      setState((s) => ({ ...s, ready: true }));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) => {
        if (cancelled) return;
        const gps = { lat: p.coords.latitude, lng: p.coords.longitude };
        if (!isInServiceArea(gps)) {
          setState({ pos: KL_CENTRE, label: null, source: 'default', outOfArea: true, ready: true });
          return;
        }
        setState({ pos: gps, label: null, source: 'gps', outOfArea: false, ready: true });
        // Look up the city name for the detected position.
        reverseGeocode(gps).then((name) => {
          if (!cancelled && name) {
            setState((s) => (s.source === 'gps' ? { ...s, label: name } : s));
          }
        });
      },
      () => setState((s) => ({ ...s, ready: true })),
      { timeout: 8000, maximumAge: 5 * 60 * 1000 },
    );

    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}