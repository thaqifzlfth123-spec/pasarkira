'use client';

import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import Link from 'next/link';
import type { GeoPoint } from '@/lib/geo';

interface MapMarket {
  id: string;
  name: string;
  status: string;
  lat: number | null;
  lng: number | null;
}

/**
 * Leaflet map, browser-only (imported by /map which renders it client-side;
 * Leaflet requires window and must never prerender on the server).
 */
export function MarketsMap({ center, markets }: { center: GeoPoint; markets: MapMarket[] }) {
  const pins = markets.filter((m) => m.lat != null && m.lng != null);

  function pinIcon(status: string): L.DivIcon {
    const color = status === 'pending' ? '#B45309' : '#166534';
    return L.divIcon({
      className: '',
      html: `<div style="width:22px;height:22px;border-radius:50%;background:${color};border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,0.35)"></div>`,
      iconSize: [22, 22],
      iconAnchor: [11, 11],
    });
  }

  return (
    <MapContainer center={[center.lat, center.lng]} zoom={12} style={{ height: '100%' }}>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {pins.map((m) => (
        <Marker key={m.id} position={[m.lat as number, m.lng as number]} icon={pinIcon(m.status)}>
          <Popup>
            <span className="font-bold">{m.name}</span>
            {m.status === 'pending' ? ' (New)' : ''}
            <br />
            <Link href={`/market/${m.id}`}>Details</Link>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
