import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { checkUser } from '@/lib/auth';
import { createNotification } from '@/lib/notifications';

// POST: Du khách đặt lịch hướng dẫn viên
export async function POST(request: Request) {
  try {
    const userId = await checkUser();
    if (!userId) {
      return NextResponse.json({ success: false, message: 'Vui lòng đăng nhập để đặt lịch hướng dẫn viên' }, { status: 401 });
    }

    const body = await request.json();
    const {
      guide_id,
      tour_date,
      end_date,
      session = 'all_day', // 'morning', 'afternoon', 'all_day', 'multi_day'
      itinerary_route,
      group_size = 1,
      notes,
      customer_name,
      customer_phone,
      customer_email,
    } = body;

    if (!guide_id || !tour_date || !customer_name || !customer_phone) {
      return NextResponse.json(
        { success: false, message: 'Vui lòng cung cấp đầy đủ thông tin: hướng dẫn viên, ngày khởi hành, họ tên và số điện thoại' },
        { status: 400 }
      );
    }

    const guide = await prisma.guide_Profile.findUnique({
      where: { id: guide_id },
      include: { user: true },
    });

    if (!guide || !guide.is_active) {
      return NextResponse.json({ success: false, message: 'Hướng dẫn viên không tồn tại hoặc đã tạm dừng nhận tour' }, { status: 404 });
    }

    if (guide.user_id === userId) {
      return NextResponse.json({ success: false, message: 'Bạn không thể tự đặt lịch cho chính mình' }, { status: 400 });
    }

    const targetDate = new Date(tour_date);
    const targetEndDate = end_date ? new Date(end_date) : targetDate;

    // =========================================================================
    // Tiêu chí 3: KIỂM TRA NGÀY HDV ĐÃ KÍN
    // =========================================================================
    // 1. Kiểm tra lịch bận do HDV cấu hình
    const busyRecord = await prisma.guide_Availability.findFirst({
      where: {
        guide_id,
        date: {
          gte: targetDate,
          lte: targetEndDate,
        },
        OR: [
          { all_day_busy: true },
          ...(session === 'morning' ? [{ morning_busy: true }] : []),
          ...(session === 'afternoon' ? [{ afternoon_busy: true }] : []),
          ...(session === 'all_day' || session === 'multi_day' ? [{ morning_busy: true }, { afternoon_busy: true }] : []),
        ],
      },
    });

    if (busyRecord) {
      return NextResponse.json(
        { success: false, message: 'Hướng dẫn viên đã kín lịch vào ngày này. Vui lòng chọn ngày khác hoặc liên hệ HDV!' },
        { status: 400 }
      );
    }

    // 2. Kiểm tra các booking đã được xác nhận (confirmed)
    const existingConfirmed = await prisma.guide_Booking.findFirst({
      where: {
        guide_id,
        status: 'confirmed',
        OR: [
          {
            tour_date: {
              gte: targetDate,
              lte: targetEndDate,
            },
          },
          {
            end_date: {
              gte: targetDate,
              lte: targetEndDate,
            },
          },
        ],
      },
    });

    if (existingConfirmed) {
      return NextResponse.json(
        { success: false, message: 'Hướng dẫn viên đã có lịch dẫn tour được xác nhận vào thời gian này. Vui lòng chọn ngày khác!' },
        { status: 400 }
      );
    }

    // =========================================================================
    // Tính toán tạm tính chi phí (total_price)
    // =========================================================================
    let totalPrice = 0;
    const dailyRate = Number(guide.daily_rate);
    const halfDayRate = Number(guide.half_day_rate || dailyRate * 0.6);

    if (session === 'morning' || session === 'afternoon') {
      totalPrice = halfDayRate;
    } else if (session === 'multi_day' && end_date) {
      const daysDiff = Math.max(1, Math.round((targetEndDate.getTime() - targetDate.getTime()) / (1000 * 3600 * 24)) + 1);
      totalPrice = daysDiff * dailyRate;
    } else {
      totalPrice = dailyRate;
    }

    // Sinh mã booking duy nhất
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const randStr = Math.random().toString(36).substring(2, 6).toUpperCase();
    const bookingCode = `GB-${dateStr}-${randStr}`;

    const booking = await prisma.guide_Booking.create({
      data: {
        booking_code: bookingCode,
        guide_id,
        user_id: userId,
        customer_name,
        customer_phone,
        customer_email: customer_email || null,
        tour_date: targetDate,
        end_date: session === 'multi_day' && end_date ? targetEndDate : null,
        session,
        itinerary_route: itinerary_route || null,
        group_size: parseInt(group_size, 10) || 1,
        notes: notes || null,
        total_price: totalPrice,
        status: 'pending',
      },
    });

    // Thông báo cho HDV (Tiêu chí 2: Thông báo hai chiều)
    await createNotification({
      userId: guide.user_id,
      title: 'Yêu cầu đặt hướng dẫn viên mới!',
      content: `Du khách ${customer_name} vừa đặt lịch tour ngày ${targetDate.toLocaleDateString('vi-VN')} (Mã: ${bookingCode}). Hãy kiểm tra và xác nhận lịch hẹn!`,
      type: 'booking_request',
      link: '/account/bookings',
    });

    return NextResponse.json({
      success: true,
      message: 'Đặt lịch hướng dẫn viên thành công! Vui lòng chờ HDV xác nhận trong ít phút.',
      data: booking,
    }, { status: 201 });
  } catch (error) {
    console.error('Lỗi khi đặt lịch HDV:', error);
    return NextResponse.json({ success: false, message: 'Lỗi server khi đặt lịch HDV' }, { status: 500 });
  }
}
