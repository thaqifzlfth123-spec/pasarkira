'use client';

import { useEffect, useState } from 'react';
import type { GeoPoint } from './geo';
import { loadLocation, subscribeLocation, type LocationSetting } from './location-store';
import { KL_CENTRE, isInServiceArea } from './region';
import { reverseGeocode } from './reverse-geocode';

export interface UserPosition {
  pos: GeoPoint;
  /** Area name: the picked area in manual mode, or the detected "Daerah, Negeri" in GPS mode. */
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
 * In GPS mode the place name ("Daerah, Negeri") is looked up from coordinates.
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
    let runId = 0;

    const resolveSetting = (setting: LocationSetting) => {
      const myRun = ++runId;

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
        setState({ pos: KL_CENTRE, label: null, source: 'default', outOfArea: false, ready: true });
        return;
      }

      setState((prev) => ({ ...prev, ready: false }));

      navigator.geolocation.getCurrentPosition(
        (p) => {
          if (myRun !== runId) return;
          const gps = { lat: p.coords.latitude, lng: p.coords.longitude };
          if (!isInServiceArea(gps)) {
            setState({ pos: KL_CENTRE, label: null, source: 'default', outOfArea: true, ready: true });
            return;
          }
          setState({ pos: gps, label: null, source: 'gps', outOfArea: false, ready: true });
          reverseGeocode(gps).then((name) => {
            if (myRun === runId && name) {
              setState((s) => (s.source === 'gps' ? { ...s, label: name } : s));
            }
          });
        },
        () => {
          if (myRun !== runId) return;
          setState({ pos: KL_CENTRE, label: null, source: 'default', outOfArea: false, ready: true });
        },
        { timeout: 8000, maximumAge: 5 * 60 * 1000 },
      );
    };

    resolveSetting(loadLocation());
    const unsub = subscribeLocation(resolveSetting);

    return () => {
      runId++;
      unsub();
    };
  }, []);

  return state;
}