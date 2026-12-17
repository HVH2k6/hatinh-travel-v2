import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { GUIDE_USER_AVATAR, guideAvatarUrl } from '@/lib/guides/avatar';
import { checkUser } from '@/lib/auth';

// GET: Lấy danh sách "Lịch hẹn của tôi" cho du khách và HDV
export async function GET(request: Request) {
  try {
    const userId = await checkUser();
    if (!userId) {
      return NextResponse.json({ success: false, message: 'Vui lòng đăng nhập' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const role = searchParams.get('role'); // 'guide' | 'customer' | null
    const status = searchParams.get('status');

    // Kiểm tra xem user có phải là HDV không
    const guideProfile = await prisma.guide_Profile.findUnique({
      where: { user_id: userId },
      select: { id: true },
    });

    const where: any = {};

    if (role === 'guide') {
      if (!guideProfile) {
        return NextResponse.json({ success: true, data: [] });
      }
      where.guide_id = guideProfile.id;
    } else if (role === 'customer') {
      where.user_id = userId;
    } else {
      // Mặc định lấy cả tour đã đặt và tour được giao (nếu là HDV)
      where.OR = [
        { user_id: userId },
        ...(guideProfile ? [{ guide_id: guideProfile.id }] : []),
      ];
    }

    if (status && status !== 'all') {
      where.status = status;
    }

    const bookings = await prisma.guide_Booking.findMany({
      where,
      include: {
        guide: {
          select: {
            id: true,
            full_name: true,
            slug: true,
            phone: true,
            avatar_url: true,
            ...GUIDE_USER_AVATAR,
            card_type: true,
          },
        },
        user: {
          select: {
            id: true,
            username: true,
            avatar: true,
            phoneNumber: true,
          },
        },
        review: true,
      },
      orderBy: { created_at: 'desc' },
    });

    const formatted = bookings.map((b) => ({
      id: b.id,
      booking_code: b.booking_code,
      tour_date: b.tour_date,
      end_date: b.end_date,
      session: b.session,
      itinerary_route: b.itinerary_route,
      group_size: b.group_size,
      notes: b.notes,
      total_price: Number(b.total_price),
      status: b.status,
      rejection_reason: b.rejection_reason,
      cancellation_reason: b.cancellation_reason,
      cancelled_by: b.cancelled_by,
      created_at: b.created_at,
      customer: {
        id: b.user.id,
        name: b.customer_name || b.user.username || 'Du khách',
        phone: b.customer_phone || b.user.phoneNumber,
        email: b.customer_email,
        avatar: b.user.avatar,
      },
      guide: {
        id: b.guide.id,
        name: b.guide.full_name,
        slug: b.guide.slug,
        phone: b.guide.phone,
        avatar_url: guideAvatarUrl(b.guide),
        card_type: b.guide.card_type,
      },
      has_reviewed: !!b.review,
      review: b.review
        ? {
            id: b.review.id,
            rating: b.review.rating,
            comment: b.review.comment,
            created_at: b.review.created_at,
          }
        : null,
    }));

    return NextResponse.json({ success: true, data: formatted });
  } catch (error) {
    console.error('Lỗi lấy danh sách lịch hẹn HDV:', error);
    return NextResponse.json({ success: false, message: 'Lỗi server' }, { status: 500 });
  }
}
