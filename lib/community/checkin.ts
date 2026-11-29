import { createHmac, timingSafeEqual } from 'crypto';
import prisma from '@/lib/prisma';

/**
 * Check-in tại địa điểm (Phase 9):
 * - QR: mã in tại điểm chứa `<attractionId>.<chữ ký HMAC>` → không đoán / tự tạo được mã của điểm khác.
 * - GPS: toạ độ người dùng phải nằm trong bán kính COMMUNITY_CHECKIN_RADIUS_M (mặc định 500m) quanh địa điểm.
 */

export const CHECKIN_RADIUS_M = Number(process.env.COMMUNITY_CHECKIN_RADIUS_M) || 500;
/** Độ chính xác GPS tối thiểu chấp nhận (m). Sai số lớn hơn → yêu cầu thử lại ngoài trời / quét QR. */
export const MAX_GPS_ACCURACY_M = 200;

function secret() {
  const s = process.env.CHECKIN_QR_SECRET || process.env.JWT_SECRET;
  if (!s) throw new Error('Thiếu CHECKIN_QR_SECRET (hoặc JWT_SECRET) để ký mã QR check-in');
  return s;
}

const sign = (attractionId: string) => createHmac('sha256', secret()).update(`checkin:${attractionId}`).digest('base64url').slice(0, 22);

export function makeCheckinToken(attractionId: string) {
  return `${attractionId}.${sign(attractionId)}`;
}

/** Trả về attractionId nếu mã QR hợp lệ, ngược lại null. */
export function verifyCheckinToken(token: unknown): string | null {
  if (typeof token !== 'string') return null;
  const m = /^([0-9a-f-]{36})\.([A-Za-z0-9_-]{22})$/i.exec(token.trim());
  if (!m) return null;
  const expected = Buffer.from(sign(m[1]));
  const given = Buffer.from(m[2]);
  return expected.length === given.length && timingSafeEqual(expected, given) ? m[1] : null;
}

/** Khoảng cách (m) giữa hai toạ độ — công thức Haversine. */
export function distanceMeters(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6_371_000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(a)));
}

/** Địa điểm đang hiển thị kèm toạ độ (lấy từ Address). */
export async function attractionForCheckin(id: string) {
  const a = await prisma.tourist_Attraction.findFirst({
    where: { id, is_active: true },
    select: {
      id: true,
      image: true,
      address: { select: { latitude: true, longitude: true } },
      translations: { select: { language_code: true, name: true, slug: true } },
    },
  });
  if (!a) return null;
  const lat = a.address?.latitude != null ? Number(a.address.latitude) : null;
  const lng = a.address?.longitude != null ? Number(a.address.longitude) : null;
  return { ...a, lat, lng };
}

/** Ngày hiện tại theo giờ Việt Nam (mỗi địa điểm check-in 1 lần / ngày). */
export function todayInVietnam() {
  const d = new Date(Date.now() + 7 * 3_600_000);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}
