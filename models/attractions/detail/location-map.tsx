'use client';

import { MapView } from '@/components/map/map-view';

// Bản đồ nhỏ 1 ghim cho trang chi tiết
export function LocationMap({ lat, lng, title, subtitle }: { lat: number; lng: number; title: string; subtitle?: string }) {
  return (
    <div className="h-72 overflow-hidden rounded-xl border border-slate-200">
      <MapView markers={[{ id: 'here', lat, lng, title, subtitle }]} center={[lat, lng]} zoom={14} fitToMarkers={false} />
    </div>
  );
}
