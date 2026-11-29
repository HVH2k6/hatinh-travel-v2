'use client';

import 'leaflet/dist/leaflet.css';
import * as React from 'react';
import L from 'leaflet';
import { CircleMarker, MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import { cn } from '@/lib/utils';
import { GROUP_COLORS, HA_TINH_CENTER, type MapMarker, type MapViewProps } from './types';

// Ghim vẽ bằng HTML/CSS → không phụ thuộc ảnh marker mặc định của Leaflet (hay lỗi đường dẫn khi bundle)
function pinIcon(color: string, active: boolean) {
  const size = active ? 34 : 28;
  return L.divIcon({
    className: '',
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    popupAnchor: [0, -size + 4],
    html: `<span style="position:relative;display:block;width:${size}px;height:${size}px;transform:rotate(-45deg);border-radius:50% 50% 50% 0;background:${color};border:2px solid #fff;box-shadow:0 1px 4px rgba(15,23,42,.35)"><span style="position:absolute;inset:0;margin:auto;width:${size / 3}px;height:${size / 3}px;border-radius:9999px;background:#fff"></span></span>`,
  });
}

function FitBounds({ markers, userLocation }: { markers: MapMarker[]; userLocation?: [number, number] | null }) {
  const map = useMap();
  const key = markers.map((m) => m.id).join(',') + (userLocation ? userLocation.join(',') : '');
  React.useEffect(() => {
    const points: [number, number][] = markers.map((m) => [m.lat, m.lng]);
    if (userLocation) points.push(userLocation);
    if (points.length === 0) return;
    if (points.length === 1) map.setView(points[0], Math.max(map.getZoom(), 13));
    else map.fitBounds(L.latLngBounds(points), { padding: [32, 32], maxZoom: 14 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, map]);
  return null;
}

function FlyToSelected({ marker }: { marker?: MapMarker }) {
  const map = useMap();
  React.useEffect(() => {
    if (marker) map.flyTo([marker.lat, marker.lng], Math.max(map.getZoom(), 13), { duration: 0.6 });
  }, [marker, map]);
  return null;
}

export default function LeafletMap({
  markers,
  center,
  zoom = 10,
  selectedId,
  onSelect,
  userLocation,
  fitToMarkers = true,
  linkLabel,
  className,
  scrollWheelZoom = false,
}: MapViewProps) {
  const groups = React.useMemo(() => [...new Set(markers.map((m) => m.group ?? ''))], [markers]);
  const colorOf = (group?: string | null) => GROUP_COLORS[Math.max(0, groups.indexOf(group ?? '')) % GROUP_COLORS.length];
  const selected = markers.find((m) => m.id === selectedId);

  return (
    <MapContainer
      center={center ?? (markers[0] ? [markers[0].lat, markers[0].lng] : HA_TINH_CENTER)}
      zoom={zoom}
      scrollWheelZoom={scrollWheelZoom}
      className={cn('z-0 h-full w-full', className)}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {fitToMarkers && <FitBounds markers={markers} userLocation={userLocation} />}
      {onSelect && <FlyToSelected marker={selected} />}
      {markers.map((m) => (
        <Marker
          key={m.id}
          position={[m.lat, m.lng]}
          icon={pinIcon(m.color ?? colorOf(m.group), m.id === selectedId)}
          zIndexOffset={m.id === selectedId ? 1000 : 0}
          eventHandlers={onSelect ? { click: () => onSelect(m.id) } : undefined}
        >
          <Popup>
            <div className="flex min-w-40 flex-col gap-1">
              <strong className="text-sm text-slate-900">{m.title}</strong>
              {m.subtitle && <span className="text-xs text-slate-500">{m.subtitle}</span>}
              {m.href && linkLabel && (
                <a href={m.href} className="text-xs font-semibold text-orange-700! hover:underline">
                  {linkLabel} →
                </a>
              )}
            </div>
          </Popup>
        </Marker>
      ))}
      {userLocation && (
        <CircleMarker center={userLocation} radius={8} pathOptions={{ color: '#fff', weight: 3, fillColor: '#1D4ED8', fillOpacity: 1 }} />
      )}
    </MapContainer>
  );
}
