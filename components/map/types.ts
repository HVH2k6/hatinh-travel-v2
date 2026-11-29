export interface MapMarker {
  id: string;
  lat: number;
  lng: number;
  title: string;
  subtitle?: string | null;
  href?: string;
  // Nhóm để tô màu ghim (vd. loại hình)
  group?: string | null;
  // Màu ghim cố định (ưu tiên hơn màu tự chọn theo group)
  color?: string;
}

export interface MapViewProps {
  markers: MapMarker[];
  center?: [number, number];
  zoom?: number;
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  userLocation?: [number, number] | null;
  // Tự thu phóng cho vừa tất cả ghim
  fitToMarkers?: boolean;
  // Nhãn link trong popup
  linkLabel?: string;
  className?: string;
  // Tắt cuộn chuột để không "kẹt" khi cuộn trang (bản đồ nhúng)
  scrollWheelZoom?: boolean;
}

// Trung tâm tỉnh Hà Tĩnh
export const HA_TINH_CENTER: [number, number] = [18.3333, 105.9];

export const GROUP_COLORS = ['#C2410C', '#0F766E', '#1D4ED8', '#7C3AED', '#B45309', '#BE123C', '#475569'];
