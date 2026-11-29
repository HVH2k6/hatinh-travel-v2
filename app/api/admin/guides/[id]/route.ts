import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { checkAdmin } from '@/lib/auth';
import { isUuid } from '@/lib/favorites';
import { createNotification } from '@/lib/notifications';
import { badRequest, forbidden, notFound } from '@/lib/admin/phase7';

interface Context {
  params: Promise<{ id: string }>;
}

// GET /api/admin/guides/[id]: lịch bận 60 ngày tới, lịch hẹn và đánh giá gần đây
export async function GET(_request: Request, context: Context) {
  if (!(await checkAdmin())) return forbidden();
  try {
    const { id } = await context.params;
    if (!isUuid(id)) return notFound();

    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const until = new Date(today);
    until.setUTCDate(until.getUTCDate() + 60);

    const guide = await prisma.guide_Profile.findUnique({
      where: { id },
      include: {
        availabilities: {
          where: { date: { gte: today, lte: until } },
          orderBy: { date: 'asc' },
        },
        bookings: {
          orderBy: { created_at: 'desc' },
          take: 10,
          select: {
            id: true,
            booking_code: true,
            customer_name: true,
            tour_date: true,
            session: true,
            group_size: true,
            total_price: true,
            status: true,
          },
        },
        reviews: {
          orderBy: { created_at: 'desc' },
          take: 10,
          include: { user: { select: { id: true, username: true, avatar: true } } },
        },
      },
    });
    if (!guide) return notFound('Không tìm thấy hướng dẫn viên');

    return NextResponse.json({
      success: true,
      data: {
        availabilities: guide.availabilities.map((a) => ({
          date: a.date,
          morning_busy: a.morning_busy,
          afternoon_busy: a.afternoon_busy,
          all_day_busy: a.all_day_busy,
          notes: a.notes,
        })),
        bookings: guide.bookings.map((b) => ({ ...b, total_price: Number(b.total_price || 0) })),
        reviews: guide.reviews,
      },
    });
  } catch (error) {
    console.error('[Admin guides] GET detail lỗi:', error);
    return NextResponse.json({ success: false, message: 'Lỗi hệ thống' }, { status: 500 });
  }
}

// PATCH /api/admin/guides/[id] { is_active?, is_verified?, reason? }
export async function PATCH(request: Request, context: Context) {
  if (!(await checkAdmin())) return forbidden();
  try {
    const { id } = await context.params;
    if (!isUuid(id)) return notFound();

    const body = await request.json().catch(() => ({}));
    const data: { is_active?: boolean; is_verified?: boolean } = {};
    if (typeof body.is_active === 'boolean') data.is_active = body.is_active;
    if (typeof body.is_verified === 'boolean') data.is_verified = body.is_verified;
    if (Object.keys(data).length === 0) return badRequest('Không có thay đổi');

    const existing = await prisma.guide_Profile.findUnique({ where: { id } });
    if (!existing) return notFound('Không tìm thấy hướng dẫn viên');

    const updated = await prisma.guide_Profile.update({ where: { id }, data: { ...data, updated_at: new Date() } });

    const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 500) : '';
    if (data.is_active !== undefined && data.is_active !== existing.is_active) {
      await createNotification({
        userId: existing.user_id,
        title: data.is_active ? 'Hồ sơ hướng dẫn viên đã hiển thị trở lại' : 'Hồ sơ hướng dẫn viên đã bị tạm ẩn',
        content: data.is_active
          ? 'Hồ sơ của bạn đã xuất hiện lại trên danh sách hướng dẫn viên.'
          : `Ban quản trị đã tạm ẩn hồ sơ của bạn khỏi danh sách công khai.${reason ? ` Lý do: ${reason}` : ''}`,
        type: 'system',
        link: '/account/bookings',
      });
    }

    return NextResponse.json({ success: true, message: 'Đã cập nhật hồ sơ HDV', data: updated });
  } catch (error) {
    console.error('[Admin guides] PATCH lỗi:', error);
    return NextResponse.json({ success: false, message: 'Lỗi hệ thống' }, { status: 500 });
  }
}
