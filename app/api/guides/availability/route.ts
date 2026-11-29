import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { checkUser } from '@/lib/auth';

// POST: HDV cập nhật ngày bận/rảnh
export async function POST(request: Request) {
  try {
    const userId = await checkUser();
    if (!userId) {
      return NextResponse.json({ success: false, message: 'Vui lòng đăng nhập' }, { status: 401 });
    }

    const guide = await prisma.guide_Profile.findUnique({
      where: { user_id: userId },
    });

    if (!guide) {
      return NextResponse.json({ success: false, message: 'Bạn chưa có hồ sơ hướng dẫn viên' }, { status: 403 });
    }

    const body = await request.json();
    const { date, morning_busy = false, afternoon_busy = false, all_day_busy = true, notes } = body;

    if (!date) {
      return NextResponse.json({ success: false, message: 'Vui lòng chọn ngày cần cấu hình' }, { status: 400 });
    }

    const targetDate = new Date(date);

    const record = await prisma.guide_Availability.upsert({
      where: {
        guide_id_date: {
          guide_id: guide.id,
          date: targetDate,
        },
      },
      create: {
        guide_id: guide.id,
        date: targetDate,
        morning_busy: Boolean(morning_busy),
        afternoon_busy: Boolean(afternoon_busy),
        all_day_busy: Boolean(all_day_busy),
        notes: notes || null,
      },
      update: {
        morning_busy: Boolean(morning_busy),
        afternoon_busy: Boolean(afternoon_busy),
        all_day_busy: Boolean(all_day_busy),
        notes: notes || null,
        updated_at: new Date(),
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Cập nhật lịch bận thành công!',
      data: record,
    });
  } catch (error) {
    console.error('Lỗi cấu hình lịch bận HDV:', error);
    return NextResponse.json({ success: false, message: 'Lỗi server' }, { status: 500 });
  }
}

// DELETE: HDV mở lại ngày rảnh
export async function DELETE(request: Request) {
  try {
    const userId = await checkUser();
    if (!userId) {
      return NextResponse.json({ success: false, message: 'Vui lòng đăng nhập' }, { status: 401 });
    }

    const guide = await prisma.guide_Profile.findUnique({
      where: { user_id: userId },
    });

    if (!guide) {
      return NextResponse.json({ success: false, message: 'Bạn chưa có hồ sơ hướng dẫn viên' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const dateParam = searchParams.get('date');

    if (!dateParam) {
      return NextResponse.json({ success: false, message: 'Vui lòng cung cấp ngày cần mở lịch' }, { status: 400 });
    }

    await prisma.guide_Availability.deleteMany({
      where: {
        guide_id: guide.id,
        date: new Date(dateParam),
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Đã mở lại ngày rảnh thành công!',
    });
  } catch (error) {
    console.error('Lỗi khi mở lại ngày rảnh:', error);
    return NextResponse.json({ success: false, message: 'Lỗi server' }, { status: 500 });
  }
}
