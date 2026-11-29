import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { checkUser } from '@/lib/auth';
import { isUuid } from '@/lib/favorites';
import { formatReviewDate, isReviewType, reviewStoredType, reviewTypeValues } from '@/lib/reviews';
import { rateLimit } from '@/lib/rate-limit';

export async function POST(request: Request) {
  try {
    const userId = await checkUser();
    if (!userId) {
      return NextResponse.json({ success: false, message: 'Vui lòng đăng nhập để đánh giá' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const { type, id, review_content, list_image } = body ?? {};
    const rating = Number(body?.rating);

    if (!isReviewType(type) || !isUuid(id) || !Number.isInteger(rating) || rating < 1 || rating > 5) {
      return NextResponse.json({ success: false, message: 'Thiếu dữ liệu bắt buộc' }, { status: 400 });
    }
    if (typeof review_content === 'string' && review_content.length > 2000) {
      return NextResponse.json({ success: false, message: 'Nội dung quá dài' }, { status: 400 });
    }

    // Mỗi người chỉ 1 đánh giá cho mỗi đối tượng → muốn đổi thì sửa đánh giá cũ
    const existing = await prisma.review.findFirst({
      where: { user_id: userId, reviewable_id: id, reviewable_type: { in: reviewTypeValues(type) } },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json(
        { success: false, code: 'already_reviewed', review_id: existing.id, message: 'Bạn đã đánh giá mục này. Hãy sửa đánh giá cũ.' },
        { status: 409 },
      );
    }

    if (!rateLimit(`review:${userId}`, 10, 60 * 60 * 1000).ok) {
      return NextResponse.json({ success: false, message: 'Bạn gửi quá nhiều đánh giá, thử lại sau.' }, { status: 429 });
    }

    const imagesArray =
      typeof list_image === 'string'
        ? list_image.split(',').map((s) => s.trim()).filter((s) => /^https?:\/\//.test(s)).slice(0, 5)
        : [];

    const newReview = await prisma.review.create({
      data: {
        user_id: userId,
        reviewable_id: id,
        reviewable_type: reviewStoredType(type),
        rating,
        review_content: typeof review_content === 'string' && review_content.trim() ? review_content.trim() : null,
        list_image: imagesArray.length > 0 ? imagesArray : undefined,
        pin: false,
        is_approved: true,
      },
      include: { user: { select: { username: true, avatar: true } } },
    });

    return NextResponse.json(
      {
        success: true,
        message: 'Gửi đánh giá thành công!',
        data: {
          id: newReview.id,
          user: {
            id: newReview.user_id,
            name: newReview.user?.username || 'Khách hàng ẩn danh',
            avatar_url: newReview.user?.avatar || '/default-avatar.png',
          },
          rating: newReview.rating,
          review_content: newReview.review_content,
          list_image: imagesArray,
          reply_message: null,
          pin: false,
          helpful_count: 0,
          is_helpful: false,
          created_at: formatReviewDate(newReview.created_at),
        },
      },
      { status: 201 },
    );
  } catch (error) {
    console.error('Lỗi khi lưu review:', error);
    return NextResponse.json({ success: false, message: 'Lỗi server khi lưu đánh giá' }, { status: 500 });
  }
}
