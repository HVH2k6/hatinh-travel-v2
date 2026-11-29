import { cache } from 'react';
import prisma from '@/lib/prisma';
import { isUuid } from '@/lib/favorites';
import { resolveLatLng } from '@/lib/geo';
import { pickTranslation } from './translation';

export interface SharedItineraryItem {
  id: string;
  day_number: number;
  order_index: number;
  attraction_id: string | null;
  title: string;
  slug: string | null;
  image: string | null;
  notes: string | null;
  start_time: string | null;
  end_time: string | null;
  estimated_cost: number;
  lat: number | null;
  lng: number | null;
}

export interface SharedItinerary {
  id: string;
  title: string;
  description: string | null;
  total_days: number;
  adults_count: number;
  children_count: number;
  estimated_budget: number;
  actual_cost: number;
  share_token: string;
  created_at: string;
  author: string | null;
  items: SharedItineraryItem[];
}

// Lịch trình theo link chia sẻ (share_token) hoặc slug; tên địa điểm theo ngôn ngữ đang xem
export const getSharedItinerary = cache(async (token: string, locale: string): Promise<SharedItinerary | null> => {
  const key = decodeURIComponent(token);
  const row = await prisma.itinerary.findFirst({
    where: { OR: [{ share_token: key }, { slug: key }, ...(isUuid(key) ? [{ id: key }] : [])] },
    include: {
      user: { select: { username: true } },
      items: {
        orderBy: [{ day_number: 'asc' }, { order_index: 'asc' }],
        include: { attraction: { include: { translations: true, address: true } } },
      },
    },
  });
  // Lịch trình riêng tư chỉ mở được bằng link chia sẻ (share_token), không mở bằng slug / id
  if (!row || (!row.is_public && row.share_token !== key)) return null;

  return {
    id: row.id,
    title: row.title,
    description: row.description,
    total_days: row.total_days,
    adults_count: row.adults_count,
    children_count: row.children_count,
    estimated_budget: Number(row.estimated_budget || 0),
    actual_cost: Number(row.actual_cost || 0),
    share_token: row.share_token,
    created_at: row.created_at.toISOString(),
    author: row.user?.username ?? null,
    items: row.items.map((it) => {
      const tr = pickTranslation(it.attraction?.translations, locale);
      const point = it.lat != null && it.lng != null ? [it.lat, it.lng] : resolveLatLng(it.attraction?.address);
      return {
        id: it.id,
        day_number: it.day_number,
        order_index: it.order_index,
        attraction_id: it.attraction_id,
        // Tên do người lập tự đặt được ưu tiên; không có thì dùng tên địa điểm theo ngôn ngữ
        title: it.custom_title || tr?.name || '',
        slug: tr?.slug ?? null,
        image: it.attraction?.image ?? null,
        notes: it.notes,
        start_time: it.start_time,
        end_time: it.end_time,
        estimated_cost: Number(it.estimated_cost || 0),
        lat: point ? point[0] : null,
        lng: point ? point[1] : null,
      };
    }),
  };
});
