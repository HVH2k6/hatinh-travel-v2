'use client';

import dynamic from 'next/dynamic';
import { Skeleton } from '@/components/ui/skeleton';
import type { MapViewProps } from './types';

// Leaflet cần window → chỉ tải ở trình duyệt
const LeafletMap = dynamic(() => import('./leaflet-map'), {
  ssr: false,
  loading: () => <Skeleton className="h-full w-full rounded-none" />,
});

export function MapView(props: MapViewProps) {
  return <LeafletMap {...props} />;
}
