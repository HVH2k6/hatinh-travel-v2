import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { checkUser } from '@/lib/auth';
import { isUuid } from '@/lib/favorites';

export async function POST(request: Request) {
  try {
    const userId = await checkUser();
    if (!userId) {
      return NextResponse.json({ success: false, message: 'Vui lòng đăng nhập để đánh giá' }, { status: 401 });
    }

    const body = await request.json();
    const { booking_id, rating, comment } = body;
    let provider_id: string | undefined = body.provider_id;

    if (!rating || rating < 1 || rating > 5) {
      return NextResponse.json({ success: false, message: 'Vui lòng chọn số sao đánh giá hợp lệ (1-5 sao)' }, { status: 400 });
    }

    // Đánh giá gắn với booking: chỉ khách của booking đã hoàn thành, mỗi booking một lần; cơ sở lấy từ booking
    if (booking_id) {
      if (!isUuid(booking_id)) {
        return NextResponse.json({ success: false, message: 'Không tìm thấy yêu cầu đặt' }, { status: 404 });
      }
      const booking = await prisma.booking_Request.findUnique({
        where: { id: booking_id },
        select: { user_id: true, status: true, provider_id: true, review: { select: { id: true } } },
      });
      if (!booking || booking.user_id !== userId) {
        return NextResponse.json({ success: false, message: 'Không tìm thấy yêu cầu đặt' }, { status: 404 });
      }
      if (booking.status !== 'completed') {
        return NextResponse.json({ success: false, message: 'Chỉ đánh giá được sau khi sử dụng dịch vụ' }, { status: 400 });
      }
      if (booking.review) {
        return NextResponse.json({ success: false, message: 'Bạn đã đánh giá lần đặt này' }, { status: 409 });
      }
      provider_id = booking.provider_id;
    }

    if (!provider_id || !isUuid(provider_id)) {
      return NextResponse.json({ success: false, message: 'Cơ sở dịch vụ không tồn tại' }, { status: 404 });
    }

    const provider = await prisma.service_Provider.findUnique({
      where: { id: provider_id },
    });

    if (!provider) {
      return NextResponse.json({ success: false, message: 'Cơ sở dịch vụ không tồn tại' }, { status: 404 });
    }

    const review = await prisma.service_Review.create({
      data: {
        provider_id,
        user_id: userId,
        booking_id: booking_id || null,
        rating: parseInt(rating, 10),
        comment: comment || null,
      },
    });

    // Cập nhật lại rating_avg và reviews_count cho cơ sở
    const allReviews = await prisma.service_Review.findMany({
      where: { provider_id },
      select: { rating: true },
    });

    const totalRating = allReviews.reduce((sum, r) => sum + r.rating, 0);
    const avgRating = totalRating / allReviews.length;

    await prisma.service_Provider.update({
      where: { id: provider_id },
      data: {
        rating_avg: avgRating,
        reviews_count: allReviews.length,
        updated_at: new Date(),
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Gửi đánh giá thành công!',
      data: review,
    }, { status: 201 });
  } catch (error) {
    console.error('Lỗi khi gửi đánh giá dịch vụ:', error);
    return NextResponse.json({ success: false, message: 'Lỗi server khi gửi đánh giá' }, { status: 500 });
  }
}
