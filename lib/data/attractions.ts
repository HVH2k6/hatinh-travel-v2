import type { Prisma } from '@prisma/client';
import { cache } from 'react';
import prisma from '@/lib/prisma';
import { TouristAttraction } from '@/interface/IAttraction';
import { resolveLatLng, distanceKm, type LatLng } from '@/lib/geo';
import { getRatingMap, withRatings } from '@/lib/reviews';
import { sanitizeRichText } from '@/lib/sanitize';
import { pickLocalized, pickTranslation } from './translation';

export const attractionInclude = {
  translations: true,
  category: { include: { translations: true } },
  type: { include: { translations: true } },
  address: { include: { ward: true, translations: true } },
} satisfies Prisma.Tourist_AttractionInclude;

type AttractionRow = Prisma.Tourist_AttractionGetPayload<{ include: typeof attractionInclude }>;

export function mapAttraction(attr: AttractionRow, locale: string): TouristAttraction {
  const translation = pickTranslation(attr.translations, locale);
  const catTrans = pickTranslation(attr.category?.translations, locale);
  const typeTrans = pickTranslation(attr.type?.translations, locale);
  const addrTrans = pickTranslation(attr.address?.translations, locale);
  const point = resolveLatLng(attr.address);

  return {
    type_id: attr.type_id,
    location: point ? { lat: point[0], lng: point[1] } : null,
    status: attr.status,
    status_note: pickLocalized(attr.status_note, locale),
    best_months: attr.best_months ?? [],
    id: attr.id,
    image: attr.image,
    sub_image: attr.sub_image as string[] | null,
    name: translation?.name || '',
    slug: translation?.slug || '',
    description: translation?.description || '',
    category: catTrans?.name || null,
    type: typeTrans?.name || null,
    address: {
      ward: attr.address?.ward?.name || null,
      district: attr.address?.ward?.district_name || null,
      address_detail: addrTrans?.detail || '',
      map_url: attr.address?.map_url || null,
    },
    opening_time: attr.opening_time ? attr.opening_time.toISOString() : null,
    closing_time: attr.closing_time ? attr.closing_time.toISOString() : null,
    min_price: attr.min_price ? Number(attr.min_price) : 0,
    max_price: attr.max_price ? Number(attr.max_price) : 0,
    phone_number: attr.phone_number,
    website: attr.website,
    is_featured: attr.is_featured || false,
    view_count: attr.view_count || 0,
  };
}

export async function getPopularAttractions(locale: string, take = 8): Promise<TouristAttraction[]> {
  const rows = await prisma.tourist_Attraction.findMany({
    where: { is_active: true },
    take,
    orderBy: [{ is_featured: 'desc' }, { view_count: 'desc' }],
    include: attractionInclude,
  });
  return withRatings('location', rows.map((row) => mapAttraction(row, locale)));
}

const detailInclude = {
  ...attractionInclude,
  amenities: { include: { amenity: true }, orderBy: { amenity: { position: 'asc' } } },
  tickets: { orderBy: { position: 'asc' } },
  exhibit_spaces: {
    where: { is_active: true },
    include: {
      translations: true,
      items: { where: { is_active: true }, select: { id: true } },
    },
  },
} satisfies Prisma.Tourist_AttractionInclude;

// Chi tiết theo slug (bất kỳ ngôn ngữ nào). cache() để generateMetadata và page dùng chung 1 query
export const getAttractionBySlug = cache(async (slug: string, locale: string): Promise<TouristAttraction | null> => {
  // Thử cả slug gốc và encoded (vì slug tiếng không Latin được lưu dạng encoded trong DB)
  const encodedSlug = encodeURIComponent(slug);
  const translation = await prisma.tourist_Attraction_Translation.findFirst({
    where: { OR: [{ slug }, { slug: encodedSlug }] },
    select: { attraction_id: true }
  });
  if (!translation) return null;

  const row = await prisma.tourist_Attraction.findUnique({
    where: { id: translation.attraction_id, is_active: true },
    include: detailInclude,
  });
  if (!row) return null;

  const base = mapAttraction(row, locale);
  const ratings = await getRatingMap('location', [row.id]);
  return {
    ...base,
    description: sanitizeRichText(base.description),
    slugs: Object.fromEntries(row.translations.map((t) => [t.language_code, t.slug])),
    rating: ratings.get(row.id),
    amenities: row.amenities.map(({ amenity }) => ({
      code: amenity.code,
      icon: amenity.icon,
      name: pickLocalized(amenity.name, locale) || amenity.code,
    })),
    tickets: row.tickets.map((ticket) => ({
      id: ticket.id,
      label: pickLocalized(ticket.label, locale) || '',
      note: pickLocalized(ticket.note, locale),
      price: Number(ticket.price),
    })),
    exhibit_spaces: (row as any).exhibit_spaces?.map((space: any) => {
      const trans = space.translations?.find((t: any) => t.language_code === locale) || space.translations?.[0];
      return {
        id: space.id,
        slug: space.slug,
        name: trans?.name || 'Không gian trưng bày hiện vật',
        item_count: space.items?.length || 0,
        cover_image: space.cover_image,
      };
    }),
  };
});

// Toạ độ của tất cả địa điểm đang hiện (dùng cho "Gần đây" và bản đồ). Bảng nhỏ (cấp tỉnh) nên lọc trong bộ nhớ.
export const getAttractionsWithLocation = cache(async (locale: string) => {
  const rows = await prisma.tourist_Attraction.findMany({ where: { is_active: true }, include: attractionInclude });
  return rows.map((row) => mapAttraction(row, locale)).filter((a) => a.location);
});

export interface AttractionPickerOption {
  id: string;
  name: string;
  slug: string;
  image: string | null;
  price: number;
  district: string | null;
  lat: number | null;
  lng: number | null;
}

// Danh sách gọn cho bộ chọn địa điểm khi lập lịch trình (công khai, không cần quyền admin)
export const getAttractionPickerOptions = cache(async (locale: string): Promise<AttractionPickerOption[]> => {
  const rows = await prisma.tourist_Attraction.findMany({
    where: { is_active: true },
    include: { translations: true, address: { include: { ward: true } } },
    orderBy: [{ is_featured: 'desc' }, { view_count: 'desc' }],
  });
  return rows
    .map((row) => {
      const tr = pickTranslation(row.translations, locale);
      const point = resolveLatLng(row.address);
      return {
        id: row.id,
        name: tr?.name || '',
        slug: tr?.slug || row.id,
        image: row.image,
        price: row.min_price ? Number(row.min_price) : 0,
        district: row.address?.ward?.district_name || null,
        lat: point ? point[0] : null,
        lng: point ? point[1] : null,
      };
    })
    .filter((a) => a.name);
});

export async function getNearbyAttractions(locale: string, from: LatLng, excludeId: string, take = 4, maxKm = 60) {
  const all = await getAttractionsWithLocation(locale);
  const nearby = all
    .filter((a) => a.id !== excludeId)
    .map((a) => ({ ...a, distance_km: distanceKm(from, [a.location!.lat, a.location!.lng]) }))
    .filter((a) => a.distance_km <= maxKm)
    .sort((a, b) => a.distance_km - b.distance_km)
    .slice(0, take);
  return withRatings('location', nearby);
}

export const ATTRACTION_SORTS = ['featured', 'views', 'newest', 'price'] as const;
export type AttractionSort = (typeof ATTRACTION_SORTS)[number];

export interface AttractionFilters {
  q?: string;
  type?: string;
  category?: string;
  ward?: number;
  price?: 'free' | 'paid';
  sort?: AttractionSort;
  page?: number;
  pageSize?: number;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function listAttractions(locale: string, filters: AttractionFilters) {
  const pageSize = filters.pageSize ?? 12;
  const and: Prisma.Tourist_AttractionWhereInput[] = [{ is_active: true }];

  if (filters.q) {
    and.push({ translations: { some: { name: { contains: filters.q, mode: 'insensitive' } } } });
  }
  if (filters.type && UUID_RE.test(filters.type)) and.push({ type_id: filters.type });
  if (filters.category && UUID_RE.test(filters.category)) and.push({ category_id: filters.category });
  if (filters.ward) and.push({ address: { ward_code: filters.ward } });
  if (filters.price === 'free') and.push({ OR: [{ max_price: 0 }, { max_price: null }] });
  if (filters.price === 'paid') and.push({ max_price: { gt: 0 } });

  const orderBy: Prisma.Tourist_AttractionOrderByWithRelationInput[] =
    filters.sort === 'views'
      ? [{ view_count: 'desc' }]
      : filters.sort === 'newest'
        ? [{ created_at: 'desc' }]
        : filters.sort === 'price'
          ? [{ min_price: 'asc' }, { view_count: 'desc' }]
          : [{ is_featured: 'desc' }, { view_count: 'desc' }];

  const where: Prisma.Tourist_AttractionWhereInput = { AND: and };
  const total = await prisma.tourist_Attraction.count({ where });
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(1, filters.page ?? 1), totalPages);

  const rows = await prisma.tourist_Attraction.findMany({
    where,
    orderBy,
    skip: (page - 1) * pageSize,
    take: pageSize,
    include: attractionInclude,
  });

  const items = await withRatings('location', rows.map((row) => mapAttraction(row, locale)));
  return { items, total, page, totalPages };
}

// Các lựa chọn cho bộ lọc: chỉ lấy loại hình / danh mục / phường đang có địa điểm
export async function getAttractionFacets(locale: string) {
  const activeAttraction = { some: { is_active: true } };
  const [types, categories, wards] = await Promise.all([
    prisma.attraction_Type.findMany({
      where: { is_active: true, tourist_attractions: activeAttraction },
      include: { translations: true },
    }),
    prisma.category.findMany({
      where: { is_active: true, tourist_attractions: activeAttraction },
      include: { translations: true },
      orderBy: { position: 'asc' },
    }),
    prisma.ward.findMany({
      where: { addresses: { some: { tourist_attractions: activeAttraction } } },
      orderBy: { name: 'asc' },
    }),
  ]);

  return {
    types: types.map((t) => ({ value: t.id, label: pickTranslation(t.translations, locale)?.name || '' })),
    categories: categories.map((c) => ({ value: c.id, label: pickTranslation(c.translations, locale)?.name || '' })),
    wards: wards.map((w) => ({ value: String(w.code), label: w.name })),
  };
}
