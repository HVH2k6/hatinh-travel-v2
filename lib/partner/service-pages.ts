import prisma from '@/lib/prisma';
import { isUuid } from '@/lib/favorites';
import { getAttractionPickerOptions } from '@/lib/data/attractions';
import { pickTranslation } from '@/lib/data/translation';
import { canCreateService } from '@/lib/partner/services';
import { MAX_SERVICES_PER_OWNER } from '@/lib/service-constants';
import type { ServiceFormValues } from '@/components/partner/service-form-types';

/** Dữ liệu cho các trang quản lý cơ sở dịch vụ của chủ cơ sở (/account/services). */

export async function getOwnerServices(userId: string) {
  const [rows, permission] = await Promise.all([
    prisma.service_Provider.findMany({
      where: { owner_id: userId },
      orderBy: { created_at: 'desc' },
      include: {
        translations: { select: { language_code: true, name: true, slug: true } },
        _count: { select: { booking_requests: { where: { status: 'pending' } } } },
      },
    }),
    canCreateService(userId),
  ]);
  return {
    canCreate: permission.allowed && permission.owned < MAX_SERVICES_PER_OWNER,
    isPartner: permission.allowed,
    services: rows.map((p) => {
      const vi = p.translations.find((t) => t.language_code === 'vi') || p.translations[0];
      return {
        id: p.id,
        kind: p.kind,
        name: vi?.name || '',
        slug: vi?.slug || p.id,
        languages: p.translations.map((t) => t.language_code),
        district: p.district,
        address: p.address,
        cover_image: p.cover_image,
        price_min: Number(p.price_min || 0),
        price_max: Number(p.price_max || 0),
        rating_avg: Number(p.rating_avg || 0),
        reviews_count: p.reviews_count,
        is_active: p.is_active,
        is_verified: p.is_verified,
        pending_bookings: p._count.booking_requests,
        updated_at: p.updated_at,
      };
    }),
  };
}

export type OwnerService = Awaited<ReturnType<typeof getOwnerServices>>['services'][number];

/** Giá trị form sửa cơ sở; null nếu không phải chủ. */
export async function getOwnedServiceForm(userId: string, id: string): Promise<(ServiceFormValues & { id: string; is_active: boolean; is_verified: boolean; slug: string }) | null> {
  if (!isUuid(id)) return null;
  const p = await prisma.service_Provider.findFirst({ where: { id, owner_id: userId }, include: { translations: true } });
  if (!p) return null;
  const vi = p.translations.find((t) => t.language_code === 'vi') || p.translations[0];

  return {
    id: p.id,
    slug: vi?.slug || p.id,
    is_active: p.is_active,
    is_verified: p.is_verified,
    kind: p.kind,
    translations: Object.fromEntries(
      p.translations.map((t) => [
        t.language_code,
        { name: t.name, description: t.description || '', address: t.address || '', policies: t.policies || '' },
      ]),
    ),
    phone: p.phone,
    email: p.email || '',
    website: p.website || '',
    district: p.district || '',
    address: p.address,
    lat: p.lat != null ? String(p.lat) : '',
    lng: p.lng != null ? String(p.lng) : '',
    price_min: p.price_min ? String(Number(p.price_min)) : '',
    price_max: p.price_max ? String(Number(p.price_max)) : '',
    cover_image: p.cover_image || '',
    gallery: (p.gallery as string[]) || [],
    amenities: (p.amenities as string[]) || [],
    room_types: ((p.room_types as { name?: string; price?: number; capacity?: number; description?: string }[]) || []).map((r) => ({
      name: r.name || '',
      price: r.price != null ? String(r.price) : '',
      capacity: r.capacity != null ? String(r.capacity) : '',
      description: r.description || '',
    })),
    opening_hours: p.opening_hours || '',
    related_attraction_id: p.related_attraction_id || '',
    related_specialty_ids: (p.related_specialty_ids as string[]) || [],
  };
}

/** Danh sách địa điểm / đặc sản để chọn liên kết ("Dịch vụ gần đây", "Ăn ở đâu"). */
export async function getRelationOptions(locale: string) {
  const [attractions, specialties] = await Promise.all([
    getAttractionPickerOptions(locale),
    prisma.local_Specialty.findMany({
      where: { OR: [{ status: 'active' }, { status: null }] },
      select: { id: true, translations: { select: { language_code: true, name: true } } },
    }),
  ]);
  return {
    attractions: attractions.map((a) => ({ id: a.id, name: a.name, district: a.district })),
    specialties: specialties
      .map((s) => ({ id: s.id, name: pickTranslation(s.translations, locale)?.name || '' }))
      .filter((s) => s.name)
      .sort((a, b) => a.name.localeCompare(b.name, locale)),
  };
}

export type RelationOptions = Awaited<ReturnType<typeof getRelationOptions>>;
