import type { favorite_target } from '@prisma/client';
import prisma from '@/lib/prisma';
import { formatCurrency } from '@/lib/format-currency';
import { attractionInclude, mapAttraction } from '@/lib/data/attractions';
import { pickTranslation } from '@/lib/data/translation';

export const FAVORITE_TYPES = ['attraction', 'specialty', 'culture', 'product', 'shop'] as const satisfies readonly favorite_target[];
export type FavoriteType = (typeof FAVORITE_TYPES)[number];

export function isFavoriteType(value: unknown): value is FavoriteType {
  return typeof value === 'string' && (FAVORITE_TYPES as readonly string[]).includes(value);
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: unknown): value is string => typeof value === 'string' && UUID_RE.test(value);

// Bảng favorites đa hình, không có khoá ngoại tới đối tượng → kiểm tra tồn tại trước khi lưu
export async function favoriteTargetExists(type: FavoriteType, id: string): Promise<boolean> {
  const where = { where: { id }, select: { id: true } };
  switch (type) {
    case 'attraction': return !!(await prisma.tourist_Attraction.findUnique(where));
    case 'specialty': return !!(await prisma.local_Specialty.findUnique(where));
    case 'culture': return !!(await prisma.cultural_Art.findUnique(where));
    case 'product': return !!(await prisma.product.findUnique(where));
    case 'shop': return !!(await prisma.shop.findUnique(where));
  }
}

export interface TargetRef {
  type: FavoriteType;
  id: string;
}

export interface TargetCard extends TargetRef {
  href: string;
  title: string;
  image: string | null;
  badge?: string | null;
  location?: string | null;
  priceLabel?: string | null;
}

export const targetKey = (type: FavoriteType, id: string) => `${type}:${id}`;

// Tải dữ liệu hiển thị (tên, ảnh, link…) cho một danh sách đối tượng thuộc nhiều loại
export async function loadTargetCards(locale: string, refs: TargetRef[]): Promise<Map<string, TargetCard>> {
  const idsOf = (t: FavoriteType) => [...new Set(refs.filter((r) => r.type === t).map((r) => r.id))];
  const located = { include: { translations: true, category: { include: { translations: true } }, address: { include: { ward: true } } } };

  const [attractions, specialties, culture, products, shops] = await Promise.all([
    idsOf('attraction').length ? prisma.tourist_Attraction.findMany({ where: { id: { in: idsOf('attraction') } }, include: attractionInclude }) : [],
    idsOf('specialty').length ? prisma.local_Specialty.findMany({ where: { id: { in: idsOf('specialty') } }, ...located }) : [],
    idsOf('culture').length ? prisma.cultural_Art.findMany({ where: { id: { in: idsOf('culture') } }, ...located }) : [],
    idsOf('product').length
      ? prisma.product.findMany({ where: { id: { in: idsOf('product') }, status: 'active' }, include: { translations: true, shop: { include: { translations: true } } } })
      : [],
    idsOf('shop').length
      ? prisma.shop.findMany({ where: { id: { in: idsOf('shop') } }, include: { translations: true, address: { include: { ward: true } } } })
      : [],
  ]);

  const cards = new Map<string, TargetCard>();
  const put = (card: TargetCard) => {
    if (card.title) cards.set(targetKey(card.type, card.id), card);
  };

  for (const row of attractions) {
    const a = mapAttraction(row, locale);
    put({ type: 'attraction', id: a.id, href: `/tourist-attractions/${a.slug}`, title: a.name, image: a.image, badge: a.type || a.category, location: a.address.ward || a.address.address_detail });
  }
  for (const row of specialties) {
    const tr = pickTranslation(row.translations, locale);
    put({ type: 'specialty', id: row.id, href: `/local-specialty/${tr?.slug ?? ''}`, title: tr?.name ?? '', image: row.image, badge: pickTranslation(row.category?.translations, locale)?.name, location: row.address?.ward?.name });
  }
  for (const row of culture) {
    const tr = pickTranslation(row.translations, locale);
    put({ type: 'culture', id: row.id, href: `/cultural-arts/${tr?.slug ?? ''}`, title: tr?.name ?? '', image: row.image, badge: pickTranslation(row.category?.translations, locale)?.name, location: row.address?.ward?.name });
  }
  for (const row of products) {
    const tr = pickTranslation(row.translations, locale);
    put({
      type: 'product', id: row.id, href: `/products/${tr?.slug ?? ''}`, title: tr?.name ?? '', image: row.image,
      location: pickTranslation(row.shop?.translations, locale)?.name,
      priceLabel: Number(row.price) > 0 ? formatCurrency(Number(row.price), locale) : null,
    });
  }
  for (const row of shops) {
    const tr = pickTranslation(row.translations, locale);
    put({ type: 'shop', id: row.id, href: `/market/${tr?.slug ?? ''}`, title: tr?.name ?? '', image: row.logo_url || row.cover_image_url, location: row.address?.ward?.name });
  }
  return cards;
}

// Mục đã lưu của người dùng, mới nhất trước; đối tượng đã bị xoá thì bỏ qua
export async function loadFavoriteCards(userId: string, locale: string, type?: FavoriteType): Promise<TargetCard[]> {
  const favorites = await prisma.favorite.findMany({
    where: { user_id: userId, ...(type ? { target_type: type } : {}) },
    orderBy: { created_at: 'desc' },
  });
  const cards = await loadTargetCards(locale, favorites.map((f) => ({ type: f.target_type, id: f.target_id })));
  return favorites.map((f) => cards.get(targetKey(f.target_type, f.target_id))).filter((c): c is TargetCard => !!c);
}

// reviewable_type trong bảng reviews có nhiều cách ghi (dữ liệu cũ từ Laravel) → quy về FavoriteType
export function reviewTypeToTarget(reviewableType: string): FavoriteType | null {
  const name = reviewableType.replace(/^App\\+Models\\+/, '').toLowerCase();
  if (name === 'touristattraction' || name === 'location' || name === 'attraction') return 'attraction';
  if (name === 'localspecialty' || name === 'local-specialty') return 'specialty';
  if (name === 'culturalart' || name === 'cultural-art') return 'culture';
  if (name === 'product') return 'product';
  if (name === 'shop') return 'shop';
  return null;
}
