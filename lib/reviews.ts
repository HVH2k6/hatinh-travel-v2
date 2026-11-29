import { cache } from 'react';
import prisma from '@/lib/prisma';

// Loại đối tượng dùng ở phía client (ReviewSection) → các giá trị reviewable_type có thể có trong DB
// (dữ liệu cũ từ Laravel mang tiền tố App\Models\)
export const REVIEW_TYPES = {
  product: ['Product', 'App\\Models\\Product'],
  shop: ['Shop', 'App\\Models\\Shop'],
  location: ['TouristAttraction', 'App\\Models\\TouristAttraction'],
  'local-specialty': ['LocalSpecialty', 'App\\Models\\LocalSpecialty'],
  'cultural-art': ['CulturalArt', 'App\\Models\\CulturalArt'],
} as const;

export type ReviewType = keyof typeof REVIEW_TYPES;

export const isReviewType = (value: unknown): value is ReviewType =>
  typeof value === 'string' && Object.prototype.hasOwnProperty.call(REVIEW_TYPES, value);

// Giá trị ghi vào DB khi tạo đánh giá mới
export const reviewStoredType = (type: ReviewType) => REVIEW_TYPES[type][0];
export const reviewTypeValues = (type: ReviewType) => [...REVIEW_TYPES[type]];

export interface RatingSummary {
  avg: number;
  count: number;
}

// Điểm trung bình + số đánh giá cho nhiều đối tượng cùng lúc (1 query groupBy)
export async function getRatingMap(type: ReviewType, ids: string[]): Promise<Map<string, RatingSummary>> {
  const unique = [...new Set(ids)].filter(Boolean);
  const map = new Map<string, RatingSummary>();
  if (unique.length === 0) return map;

  try {
    const rows = await prisma.review.groupBy({
      by: ['reviewable_id'],
      where: { reviewable_id: { in: unique }, reviewable_type: { in: reviewTypeValues(type) }, is_approved: true },
      _avg: { rating: true },
      _count: { _all: true },
    });
    for (const row of rows) {
      map.set(row.reviewable_id, { avg: Math.round((row._avg.rating ?? 0) * 10) / 10, count: row._count._all });
    }
  } catch (error) {
    // Không làm hỏng trang chỉ vì thiếu điểm sao
    console.error('getRatingMap error:', error);
  }
  return map;
}

// Gắn rating vào danh sách item có id
export async function withRatings<T extends { id: string }>(type: ReviewType, items: T[]): Promise<(T & { rating?: RatingSummary })[]> {
  const map = await getRatingMap(type, items.map((i) => i.id));
  return items.map((item) => ({ ...item, rating: map.get(item.id) }));
}

// Tóm tắt cho trang chi tiết: trung bình, tổng, phân bố theo sao, số có ảnh
export const getRatingBreakdown = cache(async (type: ReviewType, id: string) => {
  const where = { reviewable_id: id, reviewable_type: { in: reviewTypeValues(type) }, is_approved: true };
  try {
    const rows = await prisma.review.groupBy({ by: ['rating'], where, _count: { _all: true } });
    const distribution: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let total = 0;
    let sum = 0;
    for (const row of rows) {
      const star = Math.min(5, Math.max(1, row.rating)) as 1 | 2 | 3 | 4 | 5;
      distribution[star] += row._count._all;
      total += row._count._all;
      sum += row.rating * row._count._all;
    }
    return { avg: total ? Math.round((sum / total) * 10) / 10 : 0, count: total, distribution };
  } catch (error) {
    console.error('getRatingBreakdown error:', error);
    return { avg: 0, count: 0, distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } };
  }
});

export type RatingBreakdown = Awaited<ReturnType<typeof getRatingBreakdown>>;

export function formatReviewDate(date: Date) {
  return `${date.getDate()}/${date.getMonth() + 1}/${date.getFullYear()}`;
}
