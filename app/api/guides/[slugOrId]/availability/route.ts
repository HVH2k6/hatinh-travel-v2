import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { isUuid } from '@/lib/favorites';

interface Context {
  params: Promise<{ slugOrId: string }>;
}

export async function GET(request: Request, context: Context) {
  try {
    const { slugOrId } = await context.params;
    const { searchParams } = new URL(request.url);
    const startDateParam = searchParams.get('start_date'); // YYYY-MM-DD
    const endDateParam = searchParams.get('end_date'); // YYYY-MM-DD

    const guide = await prisma.guide_Profile.findFirst({
      where: {
        OR: isUuid(slugOrId) ? [{ id: slugOrId }, { slug: slugOrId }] : [{ slug: slugOrId }],
        is_active: true,
      },
      select: { id: true },
    });

    if (!guide) {
      return NextResponse.json({ success: false, message: 'Không tìm thấy hướng dẫn viên' }, { status: 404 });
    }

    const dateFilter: any = {};
    if (startDateParam) {
      dateFilter.gte = new Date(startDateParam);
    }
    if (endDateParam) {
      dateFilter.lte = new Date(endDateParam);
    }

    // 1. Lấy lịch bận do HDV tự đánh dấu
    const availabilities = await prisma.guide_Availability.findMany({
      where: {
        guide_id: guide.id,
        ...(Object.keys(dateFilter).length > 0 ? { date: dateFilter } : {}),
      },
    });

    // 2. Lấy các lịch hẹn đã xác nhận (confirmed)
    const confirmedBookings = await prisma.guide_Booking.findMany({
      where: {
        guide_id: guide.id,
        status: 'confirmed',
        ...(Object.keys(dateFilter).length > 0 ? { tour_date: dateFilter } : {}),
      },
      select: {
        tour_date: true,
        end_date: true,
        session: true,
      },
    });

    // Tập hợp danh sách các ngày bận (YYYY-MM-DD)
    const busyDaysMap = new Map<string, { morning: boolean; afternoon: boolean; all_day: boolean; reason: string }>();

    for (const a of availabilities) {
      const dateKey = a.date.toISOString().slice(0, 10);
      busyDaysMap.set(dateKey, {
        morning: a.morning_busy || a.all_day_busy,
        afternoon: a.afternoon_busy || a.all_day_busy,
        all_day: a.all_day_busy,
        reason: a.notes || 'Bận cá nhân',
      });
    }

    for (const b of confirmedBookings) {
      const start = new Date(b.tour_date);
      const end = b.end_date ? new Date(b.end_date) : start;

      const cur = new Date(start);
      while (cur <= end) {
        const dateKey = cur.toISOString().slice(0, 10);
        const existing = busyDaysMap.get(dateKey);
        const isMorning = b.session === 'morning' || b.session === 'all_day' || b.session === 'multi_day';
        const isAfternoon = b.session === 'afternoon' || b.session === 'all_day' || b.session === 'multi_day';

        busyDaysMap.set(dateKey, {
          morning: existing ? existing.morning || isMorning : isMorning,
          afternoon: existing ? existing.afternoon || isAfternoon : isAfternoon,
          all_day: existing ? existing.all_day || b.session === 'all_day' || b.session === 'multi_day' : b.session === 'all_day' || b.session === 'multi_day',
          reason: 'Đã có khách đặt tour',
        });
        cur.setDate(cur.getDate() + 1);
      }
    }

    const busyDates = Array.from(busyDaysMap.entries()).map(([date, details]) => ({
      date,
      ...details,
    }));

    return NextResponse.json({
      success: true,
      data: {
        guide_id: guide.id,
        busy_dates: busyDates,
      },
    });
  } catch (error) {
    console.error('Lỗi khi lấy lịch bận HDV:', error);
    return NextResponse.json({ success: false, message: 'Lỗi server' }, { status: 500 });
  }
}
