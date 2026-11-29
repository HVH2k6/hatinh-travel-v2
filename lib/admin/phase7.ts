import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

/** Tiện ích dùng chung cho các API admin Phase 7 (dịch vụ, HDV, booking, đánh giá). */

export const forbidden = () => NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 });
export const notFound = (message = 'Không tìm thấy') => NextResponse.json({ success: false, message }, { status: 404 });
export const badRequest = (message: string) => NextResponse.json({ success: false, message }, { status: 400 });

export function readPaging(searchParams: URLSearchParams, defaultLimit = 20) {
  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || String(defaultLimit), 10) || defaultLimit));
  return { page, limit, skip: (page - 1) * limit };
}

export const BOOKING_STATUSES = ['pending', 'confirmed', 'rejected', 'cancelled', 'completed'] as const;

export const userSummarySelect = {
  id: true,
  username: true,
  email: true,
  avatar: true,
  phoneNumber: true,
} as const;

/** Tính lại điểm trung bình và số đánh giá sau khi admin xoá đánh giá. */
export async function recomputeGuideRating(guideId: string) {
  const agg = await prisma.guide_Review.aggregate({ where: { guide_id: guideId }, _avg: { rating: true }, _count: true });
  await prisma.guide_Profile.update({
    where: { id: guideId },
    data: { rating_avg: agg._count ? Number((agg._avg.rating || 0).toFixed(2)) : 5, reviews_count: agg._count },
  });
}

export async function recomputeServiceRating(providerId: string) {
  const agg = await prisma.service_Review.aggregate({ where: { provider_id: providerId }, _avg: { rating: true }, _count: true });
  await prisma.service_Provider.update({
    where: { id: providerId },
    data: { rating_avg: agg._count ? Number((agg._avg.rating || 0).toFixed(2)) : 0, reviews_count: agg._count },
  });
}

export function pickTranslation<T extends { language_code: string }>(list: T[] | undefined, locale = 'vi'): T | undefined {
  return list?.find((t) => t.language_code === locale) || list?.[0];
}
