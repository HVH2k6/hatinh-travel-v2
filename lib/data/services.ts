import { cache } from 'react';
import prisma from '@/lib/prisma';
import { isUuid } from '@/lib/favorites';
import type { Prisma } from '@prisma/client';

export interface ServiceItem {
  id: string;
  kind: string;
  name: string;
  slug: string;
  description: string;
  address: string;
  district: string | null;
  phone: string;
  email: string | null;
  website: string | null;
  lat: number | null;
  lng: number | null;
  distance_km?: number | null;
  price_min: number;
  price_max: number;
  rating_avg: number;
  reviews_count: number;
  cover_image: string | null;
  gallery: string[];
  amenities: string[];
  room_types: { name: string; price: number; capacity?: number; description?: string }[];
  opening_hours: string | null;
  policies: string | null;
  is_verified: boolean;
}

const withTranslations = (locale: string) =>
  ({ translations: { where: { language_code: { in: [locale, 'vi'] } } } }) satisfies Prisma.Service_ProviderInclude;

type ProviderRow = Prisma.Service_ProviderGetPayload<{ include: ReturnType<typeof withTranslations> }>;

// Khoảng cách theo công thức Haversine (km, làm tròn 1 chữ số)
export function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

// Tên/mô tả lấy bản dịch đúng ngôn ngữ, thiếu thì dùng tiếng Việt
export function formatProvider(p: ProviderRow, locale: string): ServiceItem {
  const tr = p.translations.find((t) => t.language_code === locale) || p.translations.find((t) => t.language_code === 'vi');
  return {
    id: p.id,
    kind: p.kind,
    name: tr?.name || p.address,
    slug: tr?.slug || p.id,
    description: tr?.description || '',
    address: tr?.address || p.address,
    district: p.district,
    phone: p.phone,
    email: p.email,
    website: p.website,
    lat: p.lat,
    lng: p.lng,
    price_min: Number(p.price_min || 0),
    price_max: Number(p.price_max || 0),
    rating_avg: Number(p.rating_avg || 0),
    reviews_count: p.reviews_count,
    cover_image: p.cover_image,
    gallery: (p.gallery as string[]) || [],
    amenities: (p.amenities as string[]) || [],
    room_types: (p.room_types as ServiceItem['room_types']) || [],
    opening_hours: p.opening_hours,
    policies: tr?.policies || p.policies,
    is_verified: p.is_verified,
  };
}

export async function listServices(locale: string): Promise<ServiceItem[]> {
  const rows = await prisma.service_Provider.findMany({
    where: { is_active: true },
    include: withTranslations(locale),
    orderBy: [{ rating_avg: 'desc' }, { created_at: 'desc' }],
  });
  return rows.map((r) => formatProvider(r, locale));
}

// Chi tiết theo slug (mọi ngôn ngữ) hoặc id; cache() để metadata và trang dùng chung truy vấn
export const getServiceDetail = cache(async (slugOrId: string, locale: string) => {
  const key = decodeURIComponent(slugOrId);
  const row = await prisma.service_Provider.findFirst({
    where: {
      // Cột id là UUID: chỉ so khớp id khi đúng định dạng, tránh lỗi P2007
      OR: [...(isUuid(key) ? [{ id: key }] : []), { translations: { some: { slug: key } } }],
      is_active: true,
    },
    include: {
      ...withTranslations(locale),
      attraction: { include: { translations: { where: { language_code: { in: [locale, 'vi'] } } } } },
      reviews: {
        include: { user: { select: { id: true, username: true, avatar: true } } },
        orderBy: { created_at: 'desc' },
        take: 20,
      },
    },
  });
  if (!row) return null;

  const attrTr =
    row.attraction?.translations.find((t) => t.language_code === locale) ||
    row.attraction?.translations.find((t) => t.language_code === 'vi');

  return {
    ...formatProvider(row, locale),
    related_attraction: row.attraction && attrTr ? { name: attrTr.name, slug: attrTr.slug } : null,
    reviews: row.reviews.map((r) => ({
      id: r.id,
      rating: r.rating,
      comment: r.comment,
      created_at: r.created_at.toISOString(),
      username: r.user?.username ?? null,
    })),
  };
});

export type ServiceDetail = NonNullable<Awaited<ReturnType<typeof getServiceDetail>>>;

/**
 * "Dịch vụ gần đây" cho trang địa điểm: cơ sở gắn trực tiếp với địa điểm trước,
 * sau đó các cơ sở trong bán kính `radiusKm` tính theo toạ độ.
 */
export async function getNearbyServices(
  opts: { attractionId: string; lat?: number | null; lng?: number | null; radiusKm?: number; limit?: number },
  locale: string,
): Promise<ServiceItem[]> {
  const { attractionId, lat, lng, radiusKm = 15, limit = 6 } = opts;
  const hasPoint = typeof lat === 'number' && typeof lng === 'number';

  const rows = await prisma.service_Provider.findMany({
    where: {
      is_active: true,
      OR: [{ related_attraction_id: attractionId }, ...(hasPoint ? [{ lat: { not: null }, lng: { not: null } }] : [])],
    },
    include: withTranslations(locale),
    orderBy: [{ rating_avg: 'desc' }],
  });

  return rows
    .map((r) => {
      const item = formatProvider(r, locale);
      item.distance_km = hasPoint && item.lat !== null && item.lng !== null ? distanceKm(lat!, lng!, item.lat, item.lng) : null;
      return { item, linked: r.related_attraction_id === attractionId };
    })
    .filter(({ item, linked }) => linked || (item.distance_km !== null && item.distance_km! <= radiusKm))
    .sort((a, b) => Number(b.linked) - Number(a.linked) || (a.item.distance_km ?? 999) - (b.item.distance_km ?? 999))
    .slice(0, limit)
    .map(({ item }) => item);
}

// "Ăn ở đâu" cho trang đặc sản: cơ sở có `related_specialty_ids` chứa đặc sản này
export async function getServicesForSpecialty(specialtyId: string, locale: string, limit = 6): Promise<ServiceItem[]> {
  const rows = await prisma.service_Provider.findMany({
    where: { is_active: true, related_specialty_ids: { array_contains: [specialtyId] } },
    include: withTranslations(locale),
    orderBy: [{ rating_avg: 'desc' }],
    take: limit,
  });
  return rows.map((r) => formatProvider(r, locale));
}
