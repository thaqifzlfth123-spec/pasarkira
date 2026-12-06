'use client';

import { useEffect } from 'react';
import { useMap, MapContainer, TileLayer, Marker, Popup, ZoomControl, Circle } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import Link from 'next/link';
import type { GeoPoint } from '@/lib/geo';
import { t } from '@/lib/i18n';
import type { Lang } from '@/lib/types';
import { MarketImage } from './MarketImage';
import { WazeLink } from './WazeLink';

interface MapMarket {
  id: string;
  premise_code?: string;
  name: string;
  status: string;
  lat: number | null;
  lng: number | null;
  market_type: string;
  market_subtype?: string | null;
  address?: string;
  district?: string;
  distance_km?: number;
  basket_total_rm?: number;
}

function pinIcon(status: string, marketType: string): L.DivIcon {
  // PasarKira identity: emerald pin for wet markets, terracotta for marts,
  // amber for pending user additions.
  const color =
    status === 'pending'
      ? '#B45309'
      : marketType === 'mart'
        ? '#C2410C'
        : '#166534';
  return L.divIcon({
    className: '',
    html: `
      <div style="position:relative;width:28px;height:40px">
        <div style="position:absolute;left:4px;top:0;width:20px;height:20px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${color};border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.35)"></div>
        <div style="position:absolute;left:11px;top:7px;width:6px;height:6px;border-radius:50%;background:#fff"></div>
      </div>`,
    iconSize: [28, 40],
    iconAnchor: [14, 40],
    popupAnchor: [0, -36],
  });
}

function userPinIcon(): L.DivIcon {
  // Unmistakable blue GPS pinpoint beacon with soft pulsing ring.
  return L.divIcon({
    className: 'pk-user-pin',
    html: `
      <div style="position:relative;width:32px;height:32px;display:flex;align-items:center;justify-content:center" aria-label="User location">
        <span class="pk-user-pulse" style="position:absolute;width:24px;height:24px;border-radius:9999px;background:rgba(37,99,235,0.35)"></span>
        <span style="position:relative;width:16px;height:16px;border-radius:9999px;background:#2563EB;border:3px solid #ffffff;box-shadow:0 2px 8px rgba(37,99,235,0.55)"></span>
      </div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -16],
  });
}

function MapRefly({ center }: { center: GeoPoint }) {
  const map = useMap();
  useEffect(() => {
    map.setView([center.lat, center.lng], map.getZoom(), { animate: true });
  }, [map, center.lat, center.lng]);
  return null;
}

/**
 * Leaflet map, browser-only (loaded via next/dynamic ssr:false).
 * Wrapped in an isolated stacking context so Leaflet panes never cover BottomNav.
 */
export function MarketsMap({
  center,
  userPosition,
  userLabel,
  userPositionSource = 'default',
  radiusKm,
  markets,
  lang,
  onSelectMarket,
}: {
  center: GeoPoint;
  userPosition?: GeoPoint | null;
  userLabel?: string | null;
  userPositionSource?: 'gps' | 'manual' | 'default';
  radiusKm?: number | null;
  markets: MapMarket[];
  lang: Lang;
  onSelectMarket?: (id: string) => void;
}) {
  const pins = markets.filter((m) => m.lat != null && m.lng != null);
  const activeUserPin = userPosition ?? center;
  const userSubLabel =
    userLabel ??
    (userPositionSource === 'default' ? t(lang, 'mapAreaFallback') : t(lang, 'klSelangor'));

  return (
    <div className="isolate h-full w-full">
      <MapContainer center={[center.lat, center.lng]} zoom={13} style={{ height: '100%', width: '100%' }} zoomControl={false}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <ZoomControl position="topright" />
        <MapRefly center={center} />

        {/* Subtle radius boundary around user's active position */}
        {radiusKm != null && radiusKm > 0 && (
          <Circle
            center={[activeUserPin.lat, activeUserPin.lng]}
            radius={radiusKm * 1000}
            pathOptions={{
              color: '#2563EB',
              weight: 1.5,
              opacity: 0.35,
              dashArray: '6 6',
              fillColor: '#2563EB',
              fillOpacity: 0.04,
            }}
          />
        )}

        {/* User location pinpoint indicator */}
        <Marker
          position={[activeUserPin.lat, activeUserPin.lng]}
          icon={userPinIcon()}
          zIndexOffset={1000}
        >
          <Popup>
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-extrabold text-ink">{t(lang, 'yourLocationPin')}</span>
              <span className="text-xs font-medium text-muted">{userSubLabel}</span>
            </div>
          </Popup>
        </Marker>

        {pins.map((m) => (
          <Marker
            key={m.id}
            position={[m.lat as number, m.lng as number]}
            icon={pinIcon(m.status, m.market_type)}
            eventHandlers={
              onSelectMarket
                ? {
                    click: () => onSelectMarket(m.id),
                  }
                : undefined
            }
          >
            <Popup>
              <div className="flex min-w-[200px] flex-col gap-2">
                <div className="flex items-start gap-2">
                  <MarketImage market={m} variant="thumb" className="h-11 w-11" />
                  <div className="min-w-0">
                    <span className="block font-bold leading-snug text-ink">{m.name}</span>
                    <span className="text-xs text-muted">
                      {m.status === 'pending' ? `${t(lang, 'newMarketLabel')}` : ''}
                      {m.status === 'pending' && m.distance_km != null ? ' · ' : ''}
                      {m.distance_km != null ? `${m.distance_km.toFixed(1)} ${t(lang, 'distanceKm')}` : ''}
                    </span>
                    {m.basket_total_rm != null ? (
                      <span className="block font-bold text-emerald">
                        RM {m.basket_total_rm.toFixed(2)}
                      </span>
                    ) : null}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <Link href={`/market/${m.id}`} className="text-xs font-bold !text-emerald hover:underline">
                    {t(lang, 'marketDetails')}
                  </Link>
                  <WazeLink market={m} lang={lang} variant="compact" className="!text-emerald" />
                </div>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
