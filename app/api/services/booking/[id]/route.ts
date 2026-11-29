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
      return NextResponse.json({ success: false, message: 'Không tìm thấy yêu cầu đặt' }, { status: 404 });
    }

    const booking = await prisma.booking_Request.findUnique({
      where: { id },
      include: {
        provider: {
          include: {
            translations: { where: { language_code: 'vi' } },
          },
        },
      },
    });

    // Chỉ khách đặt, chủ cơ sở hoặc admin được xem (có thông tin liên hệ của khách)
    const allowed =
      booking && (booking.user_id === userId || booking.provider.owner_id === userId || (await checkAdmin()));
    if (!booking || !allowed) {
      return NextResponse.json({ success: false, message: 'Không tìm thấy yêu cầu đặt' }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: booking });
  } catch (error) {
    console.error('Lỗi lấy chi tiết booking:', error);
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
      return NextResponse.json({ success: false, message: 'Không tìm thấy yêu cầu đặt' }, { status: 404 });
    }

    const booking = await prisma.booking_Request.findUnique({
      where: { id },
      include: {
        provider: {
          include: {
            translations: { where: { language_code: 'vi' } },
          },
        },
      },
    });

    if (!booking) {
      return NextResponse.json({ success: false, message: 'Không tìm thấy yêu cầu đặt' }, { status: 404 });
    }

    const isOwner = booking.provider.owner_id === userId;
    const isCustomer = booking.user_id === userId;

    if (!isOwner && !isCustomer && !isAdmin) {
      return NextResponse.json({ success: false, message: 'Bạn không có quyền thao tác trên yêu cầu này' }, { status: 403 });
    }

    const body = await request.json();
    const { action, rejection_reason } = body;
    // action: 'confirm', 'reject', 'cancel', 'complete'

    let newStatus = booking.status;
    let notifTitle = '';
    let notifContent = '';
    let notifType: any = 'system';
    let targetUserId: string | null = null;

    const providerName = booking.provider.translations[0]?.name || 'Cơ sở dịch vụ';

    if (action === 'confirm') {
      if (!isOwner && !isAdmin) {
        return NextResponse.json({ success: false, message: 'Chỉ chủ cơ sở mới có thể xác nhận đặt chỗ' }, { status: 403 });
      }
      newStatus = 'confirmed';
      notifTitle = `Yêu cầu đặt tại ${providerName} đã được xác nhận!`;
      notifContent = `Yêu cầu đặt mã ${booking.booking_code} của bạn đã được chủ cơ sở phê duyệt. Chúc bạn có kỳ nghỉ tuyệt vời!`;
      notifType = 'booking_confirmed';
      targetUserId = booking.user_id;
    } else if (action === 'reject') {
      if (!isOwner && !isAdmin) {
        return NextResponse.json({ success: false, message: 'Chỉ chủ cơ sở mới có thể từ chối đặt chỗ' }, { status: 403 });
      }
      newStatus = 'rejected';
      notifTitle = `Yêu cầu đặt tại ${providerName} bị từ chối`;
      notifContent = `Rất tiếc, yêu cầu đặt mã ${booking.booking_code} bị từ chối.${rejection_reason ? ` Lý do: ${rejection_reason}` : ''}`;
      notifType = 'booking_rejected';
      targetUserId = booking.user_id;
    } else if (action === 'cancel') {
      newStatus = 'cancelled';
      notifTitle = `Khách hàng đã huỷ yêu cầu đặt tại ${providerName}`;
      notifContent = `Khách hàng ${booking.customer_name} vừa huỷ yêu cầu đặt mã ${booking.booking_code}.${rejection_reason ? ` Lý do: ${rejection_reason}` : ''}`;
      notifType = 'booking_cancelled';
      targetUserId = booking.provider.owner_id;
    } else if (action === 'complete') {
      if (!isOwner && !isAdmin) {
        return NextResponse.json({ success: false, message: 'Chỉ chủ cơ sở mới có thể đánh dấu hoàn thành' }, { status: 403 });
      }
      newStatus = 'completed';
      notifTitle = `Dịch vụ tại ${providerName} đã hoàn thành!`;
      notifContent = `Chuyến đi đã hoàn thành! Bạn hãy dành ít phút để đánh giá trải nghiệm tại ${providerName} nhé!`;
      notifType = 'booking_completed';
      targetUserId = booking.user_id;
    } else {
      return NextResponse.json({ success: false, message: 'Hành động không hợp lệ' }, { status: 400 });
    }

    const updated = await prisma.booking_Request.update({
      where: { id },
      data: {
        status: newStatus,
        // Lưu lý do cho cả từ chối (chủ cơ sở) lẫn huỷ (khách) để hai bên cùng thấy
        rejection_reason:
          (action === 'reject' || action === 'cancel') && rejection_reason ? rejection_reason : booking.rejection_reason,
        updated_at: new Date(),
      },
    });

    // Gửi thông báo in-app
    if (targetUserId) {
      await createNotification({
        userId: targetUserId,
        title: notifTitle,
        content: notifContent,
        type: notifType,
        link: `/account/bookings?code=${booking.booking_code}`,
      });
    }

    return NextResponse.json({
      success: true,
      message: 'Cập nhật trạng thái đặt dịch vụ thành công!',
      data: updated,
    });
  } catch (error) {
    console.error('Lỗi khi cập nhật trạng thái booking:', error);
    return NextResponse.json({ success: false, message: 'Lỗi server' }, { status: 500 });
  }
}
