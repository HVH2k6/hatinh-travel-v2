import { NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';
import { checkUser } from '@/lib/auth';
import { isUuid } from '@/lib/favorites';
import { formatReviewDate, isReviewType, reviewTypeValues } from '@/lib/reviews';

// Danh sách đánh giá công khai. Lọc: rating=1..5, has_image=1. Sắp xếp: sort=newest|helpful
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type');
    const id = searchParams.get('id');
    const rating = Number(searchParams.get('rating'));
    const hasImage = searchParams.get('has_image') === '1';
    const sort = searchParams.get('sort') === 'helpful' ? 'helpful' : 'newest';
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
    const limit = Math.min(20, Math.max(1, parseInt(searchParams.get('limit') || '5', 10) || 5));

    if (!isReviewType(type) || !isUuid(id)) {
      return NextResponse.json({ success: false, message: 'Thiếu hoặc sai tham số type / id' }, { status: 400 });
    }

    const and: Prisma.ReviewWhereInput[] = [
      { reviewable_type: { in: reviewTypeValues(type) }, reviewable_id: id, is_approved: true },
    ];
    if (Number.isInteger(rating) && rating >= 1 && rating <= 5) and.push({ rating });
    if (hasImage) {
      and.push({ list_image: { not: Prisma.AnyNull } }, { NOT: { list_image: { equals: [] } } });
    }
    const where: Prisma.ReviewWhereInput = { AND: and };

    const orderBy: Prisma.ReviewOrderByWithRelationInput[] =
      sort === 'helpful'
        ? [{ pin: 'desc' }, { helpful_count: 'desc' }, { created_at: 'desc' }]
        : [{ pin: 'desc' }, { created_at: 'desc' }];

    const [reviews, total, userId] = await Promise.all([
      prisma.review.findMany({
        where,
        include: { user: { select: { username: true, avatar: true } } },
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.review.count({ where }),
      checkUser(),
    ]);

    // Những đánh giá người đang xem đã bấm "Hữu ích"
    const voted = userId
      ? new Set(
          (
            await prisma.review_Helpful.findMany({
              where: { user_id: userId, review_id: { in: reviews.map((r) => r.id) } },
              select: { review_id: true },
            })
          ).map((v) => v.review_id),
        )
      : new Set<string>();

    const data = reviews.map((review) => ({
      id: review.id,
      user: {
        id: review.user_id,
        name: review.user?.username || 'Khách hàng ẩn danh',
        avatar_url: review.user?.avatar || '/default-avatar.png',
      },
      rating: review.rating,
      review_content: review.review_content,
      list_image: Array.isArray(review.list_image) ? review.list_image : [],
      reply_message: review.reply_message,
      pin: review.pin || false,
      helpful_count: review.helpful_count,
      is_helpful: voted.has(review.id),
      created_at: formatReviewDate(review.created_at),
    }));

    return NextResponse.json({
      success: true,
      data: { data, current_page: page, last_page: Math.ceil(total / limit) || 1, total },
    });
  } catch (error) {
    console.error('Lỗi lấy reviews:', error);
    return NextResponse.json({ success: false, message: 'Lỗi server' }, { status: 500 });
  }
}
