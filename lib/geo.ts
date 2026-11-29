export type LatLng = [number, number];

const valid = (lat: number, lng: number) =>
  Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);

// Đọc toạ độ từ link Google Maps cũ (…/@18.33,105.9,15z | ?q=18.33,105.9 | !3d18.33!4d105.9 | ll=…)
export function parseLatLngFromUrl(url: string | null | undefined): LatLng | null {
  if (!url) return null;
  let decoded = url;
  try {
    decoded = decodeURIComponent(url);
  } catch {}
  const patterns = [
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
    /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
    /[?&](?:q|query|ll|destination|center)=(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/,
  ];
  for (const re of patterns) {
    const m = decoded.match(re);
    if (m && valid(Number(m[1]), Number(m[2]))) return [Number(m[1]), Number(m[2])];
  }
  return null;
}

// Ưu tiên cột latitude/longitude, sau đó mới đoán từ map_url
export function resolveLatLng(
  address: { latitude?: unknown; longitude?: unknown; map_url?: string | null } | null | undefined,
): LatLng | null {
  if (!address) return null;
  const lat = address.latitude == null ? NaN : Number(address.latitude);
  const lng = address.longitude == null ? NaN : Number(address.longitude);
  if (valid(lat, lng)) return [lat, lng];
  return parseLatLngFromUrl(address.map_url);
}

// Khoảng cách theo đường chim bay (km)
export function distanceKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function formatDistance(km: number, locale: string) {
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: km < 10 ? 1 : 0 }).format(km)} km`;
}

// Link chỉ đường mở Google Maps (app trên điện thoại, web trên máy tính)
export function directionsUrl(point: LatLng | null, fallbackUrl?: string | null, label?: string) {
  if (point) return `https://www.google.com/maps/dir/?api=1&destination=${point[0]},${point[1]}`;
  if (fallbackUrl) return fallbackUrl;
  if (label) return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(label)}`;
  return null;
}
