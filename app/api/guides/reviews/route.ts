import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { checkUser } from '@/lib/auth';
import { createNotification } from '@/lib/notifications';

// POST: Du khách đánh giá hướng dẫn viên sau khi hoàn thành chuyến đi
export async function POST(request: Request) {
  try {
    const userId = await checkUser();
    if (!userId) {
      return NextResponse.json({ success: false, message: 'Vui lòng đăng nhập để gửi đánh giá' }, { status: 401 });
    }

    const body = await request.json();
    const { booking_id, rating, comment } = body;

    if (!booking_id || !rating || rating < 1 || rating > 5) {
      return NextResponse.json({ success: false, message: 'Vui lòng chọn số sao đánh giá hợp lệ (1-5 sao)' }, { status: 400 });
    }

    // 1. Kiểm tra booking
    const booking = await prisma.guide_Booking.findUnique({
      where: { id: booking_id },
      include: {
        guide: true,
        review: true,
      },
    });

    if (!booking) {
      return NextResponse.json({ success: false, message: 'Không tìm thấy lịch hẹn' }, { status: 404 });
    }

    if (booking.user_id !== userId) {
      return NextResponse.json({ success: false, message: 'Bạn không có quyền đánh giá lịch hẹn này' }, { status: 403 });
    }

    if (booking.status !== 'completed') {
      return NextResponse.json(
        { success: false, message: 'Chỉ có thể đánh giá sau khi chuyến đi đã hoàn thành' },
        { status: 400 }
      );
    }

    if (booking.review) {
      return NextResponse.json({ success: false, message: 'Bạn đã đánh giá chuyến đi này rồi' }, { status: 400 });
    }

    // 2. Tạo review
    const review = await prisma.guide_Review.create({
      data: {
        booking_id,
        guide_id: booking.guide_id,
        user_id: userId,
        rating: parseInt(rating, 10),
        comment: comment || null,
      },
    });

    // 3. Tính lại rating_avg và reviews_count cho HDV
    const allReviews = await prisma.guide_Review.findMany({
      where: { guide_id: booking.guide_id },
      select: { rating: true },
    });

    const totalRating = allReviews.reduce((sum, r) => sum + r.rating, 0);
    const avgRating = totalRating / allReviews.length;

    await prisma.guide_Profile.update({
      where: { id: booking.guide_id },
      data: {
        rating_avg: avgRating,
        reviews_count: allReviews.length,
        updated_at: new Date(),
      },
    });

    // 4. Gửi thông báo in-app cho HDV (Tiêu chí 2)
    await createNotification({
      userId: booking.guide.user_id,
      title: 'Bạn nhận được đánh giá mới từ du khách!',
      content: `Du khách ${booking.customer_name} vừa đánh giá ${rating}⭐ cho chuyến đi mã ${booking.booking_code}. "${comment ? comment.slice(0, 80) : ''}"`,
      type: 'system',
      link: '/account/bookings',
    });

    return NextResponse.json({
      success: true,
      message: 'Gửi đánh giá hướng dẫn viên thành công!',
      data: review,
    }, { status: 201 });
  } catch (error) {
    console.error('Lỗi khi gửi đánh giá HDV:', error);
    return NextResponse.json({ success: false, message: 'Lỗi server khi gửi đánh giá' }, { status: 500 });
  }
}
