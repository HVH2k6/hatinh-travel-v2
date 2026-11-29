import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { checkUser, checkAdmin } from '@/lib/auth';
import { createNotification } from '@/lib/notifications';
import { isUuid } from '@/lib/favorites';

interface Context {
  params: Promise<{ id: string }>;
}

export async function GET(request: Request, context: Context) {
  try {
    const { id } = await context.params;
    const userId = await checkUser();
    if (!userId) {
      return NextResponse.json({ success: false, message: 'Vui lòng đăng nhập' }, { status: 401 });
    }
    if (!isUuid(id)) {
      return NextResponse.json({ success: false, message: 'Không tìm thấy lịch hẹn' }, { status: 404 });
    }

    const booking = await prisma.guide_Booking.findUnique({
      where: { id },
      include: {
        guide: true,
        user: { select: { id: true, username: true, email: true, avatar: true } },
        review: true,
      },
    });

    // Chỉ du khách, HDV của lịch hẹn hoặc admin mới xem được (có SĐT / email khách)
    if (!booking || (booking.user_id !== userId && booking.guide.user_id !== userId && !(await checkAdmin()))) {
      return NextResponse.json({ success: false, message: 'Không tìm thấy lịch hẹn' }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: booking });
  } catch (error) {
    console.error('Lỗi lấy chi tiết lịch hẹn HDV:', error);
    return NextResponse.json({ success: false, message: 'Lỗi server' }, { status: 500 });
  }
}

export async function PATCH(request: Request, context: Context) {
  try {
    const { id } = await context.params;
    const userId = await checkUser();
    const isAdmin = await checkAdmin();

    if (!userId) {
      return NextResponse.json({ success: false, message: 'Vui lòng đăng nhập' }, { status: 401 });
    }
    if (!isUuid(id)) {
      return NextResponse.json({ success: false, message: 'Không tìm thấy lịch hẹn' }, { status: 404 });
    }

    const booking = await prisma.guide_Booking.findUnique({
      where: { id },
      include: {
        guide: true,
        user: true,
      },
    });

    if (!booking) {
      return NextResponse.json({ success: false, message: 'Không tìm thấy lịch hẹn' }, { status: 404 });
    }

    const isGuide = booking.guide.user_id === userId;
    const isCustomer = booking.user_id === userId;

    if (!isGuide && !isCustomer && !isAdmin) {
      return NextResponse.json({ success: false, message: 'Bạn không có quyền thao tác trên lịch hẹn này' }, { status: 403 });
    }

    const body = await request.json();
    const { action, reason } = body;
    // action: 'confirm', 'reject', 'cancel', 'complete'

    let newStatus = booking.status;
    let notifTitle = '';
    let notifContent = '';
    let notifType: any = 'system';
    let targetUserId: string | null = null;

    if (action === 'confirm') {
      if (!isGuide && !isAdmin) {
        return NextResponse.json({ success: false, message: 'Chỉ hướng dẫn viên mới có thể xác nhận lịch tour' }, { status: 403 });
      }

      newStatus = 'confirmed';

      // Tự động đánh dấu ngày đó bận trong Guide_Availability để khách khác không đặt trùng
      await prisma.guide_Availability.upsert({
        where: {
          guide_id_date: {
            guide_id: booking.guide_id,
            date: booking.tour_date,
          },
        },
        create: {
          guide_id: booking.guide_id,
          date: booking.tour_date,
          all_day_busy: booking.session === 'all_day' || booking.session === 'multi_day',
          morning_busy: booking.session === 'morning',
          afternoon_busy: booking.session === 'afternoon',
          notes: `Lịch tour ${booking.booking_code}`,
        },
        update: {
          all_day_busy: booking.session === 'all_day' || booking.session === 'multi_day',
          morning_busy: booking.session === 'morning',
          afternoon_busy: booking.session === 'afternoon',
          notes: `Lịch tour ${booking.booking_code}`,
          updated_at: new Date(),
        },
      });

      // Thông báo cho du khách (Tiêu chí 2: Du khách đặt HDV → HDV xác nhận)
      notifTitle = 'Hướng dẫn viên đã xác nhận lịch hẹn của bạn!';
      notifContent = `HDV ${booking.guide.full_name} đã xác nhận dẫn tour ngày ${booking.tour_date.toLocaleDateString('vi-VN')} (Mã: ${booking.booking_code}). Chúc bạn có chuyến đi nhiều kỷ niệm đẹp!`;
      notifType = 'booking_confirmed';
      targetUserId = booking.user_id;

    } else if (action === 'reject') {
      if (!isGuide && !isAdmin) {
        return NextResponse.json({ success: false, message: 'Chỉ hướng dẫn viên mới có thể từ chối lịch tour' }, { status: 403 });
      }

      if (!reason) {
        return NextResponse.json({ success: false, message: 'Vui lòng cung cấp lý do từ chối' }, { status: 400 });
      }

      newStatus = 'rejected';

      notifTitle = 'Lịch hẹn hướng dẫn viên bị từ chối';
      notifContent = `HDV ${booking.guide.full_name} rất tiếc chưa thể nhận lịch tour mã ${booking.booking_code}. Lý do: ${reason}`;
      notifType = 'booking_rejected';
      targetUserId = booking.user_id;

    } else if (action === 'cancel') {
      if (!reason) {
        return NextResponse.json({ success: false, message: 'Vui lòng cung cấp lý do huỷ tour' }, { status: 400 });
      }

      newStatus = 'cancelled';

      // Nếu khách huỷ: thông báo cho HDV; nếu HDV huỷ: thông báo cho khách
      if (isCustomer) {
        notifTitle = `Du khách đã huỷ tour mã ${booking.booking_code}`;
        notifContent = `Khách hàng ${booking.customer_name} vừa huỷ chuyến đi. Lý do: ${reason}`;
        notifType = 'booking_cancelled';
        targetUserId = booking.guide.user_id;
      } else {
        notifTitle = `Chuyến đi mã ${booking.booking_code} đã bị huỷ bởi HDV`;
        notifContent = `HDV ${booking.guide.full_name} đã huỷ lịch hẹn. Lý do: ${reason}. Xin chân thành cáo lỗi cùng quý khách!`;
        notifType = 'booking_cancelled';
        targetUserId = booking.user_id;
      }

      // Xoá lịch bận tự động nếu có
      await prisma.guide_Availability.deleteMany({
        where: {
          guide_id: booking.guide_id,
          date: booking.tour_date,
          notes: `Lịch tour ${booking.booking_code}`,
        },
      });

    } else if (action === 'complete') {
      if (!isGuide && !isAdmin) {
        return NextResponse.json({ success: false, message: 'Chỉ hướng dẫn viên mới có thể xác nhận hoàn thành tour' }, { status: 403 });
      }

      newStatus = 'completed';

      // Thông báo cho du khách mời đánh giá chuyến đi (Tiêu chí 2: hoàn thành → du khách đánh giá)
      notifTitle = 'Chuyến tham quan đã hoàn thành!';
      notifContent = `Tour du lịch cùng HDV ${booking.guide.full_name} đã hoàn tất. Bạn hãy dành chút thời gian gửi đánh giá cảm nhận về chuyến đi nhé!`;
      notifType = 'booking_completed';
      targetUserId = booking.user_id;

    } else {
      return NextResponse.json({ success: false, message: 'Hành động không hợp lệ' }, { status: 400 });
    }

    const updated = await prisma.guide_Booking.update({
      where: { id },
      data: {
        status: newStatus,
        rejection_reason: action === 'reject' ? reason : booking.rejection_reason,
        cancellation_reason: action === 'cancel' ? reason : booking.cancellation_reason,
        cancelled_by:
          action === 'cancel' ? (isCustomer ? 'customer' : isGuide ? 'guide' : 'admin') : booking.cancelled_by,
        updated_at: new Date(),
      },
    });

    // Gửi thông báo hai chiều in-app (Tiêu chí 2)
    if (targetUserId) {
      await createNotification({
        userId: targetUserId,
        title: notifTitle,
        content: notifContent,
        type: notifType,
        link: '/account/bookings',
      });
    }

    return NextResponse.json({
      success: true,
      message: 'Cập nhật trạng thái lịch hẹn thành công!',
      data: updated,
    });
  } catch (error) {
    console.error('Lỗi khi cập nhật trạng thái lịch hẹn HDV:', error);
    return NextResponse.json({ success: false, message: 'Lỗi server' }, { status: 500 });
  }
}
