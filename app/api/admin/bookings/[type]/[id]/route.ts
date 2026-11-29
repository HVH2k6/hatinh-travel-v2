import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { checkAdmin } from '@/lib/auth';
import { isUuid } from '@/lib/favorites';
import { createNotification } from '@/lib/notifications';
import { badRequest, forbidden, notFound, pickTranslation } from '@/lib/admin/phase7';

interface Context {
  params: Promise<{ type: string; id: string }>;
}

const OPEN = ['pending', 'confirmed'];

// PATCH /api/admin/bookings/guide|service/[id] { action: 'cancel', reason }
// Admin huỷ lịch hẹn đang chờ / đã xác nhận (xử lý khiếu nại, gian lận...).
// Cả du khách lẫn HDV / chủ cơ sở đều nhận thông báo kèm lý do.
export async function PATCH(request: Request, context: Context) {
  if (!(await checkAdmin())) return forbidden();
  try {
    const { type, id } = await context.params;
    if (!isUuid(id) || (type !== 'guide' && type !== 'service')) return notFound();

    const body = await request.json().catch(() => ({}));
    const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 500) : '';
    if (body.action !== 'cancel') return badRequest('Hành động không hợp lệ');
    if (!reason) return badRequest('Vui lòng nhập lý do huỷ');

    if (type === 'guide') {
      const booking = await prisma.guide_Booking.findUnique({ where: { id }, include: { guide: true } });
      if (!booking) return notFound('Không tìm thấy lịch hẹn');
      if (!OPEN.includes(booking.status)) return badRequest('Chỉ huỷ được lịch hẹn đang chờ hoặc đã xác nhận');

      const updated = await prisma.guide_Booking.update({
        where: { id },
        data: { status: 'cancelled', cancellation_reason: reason, cancelled_by: 'admin', updated_at: new Date() },
      });
      // Gỡ lịch bận tự tạo khi HDV xác nhận
      await prisma.guide_Availability.deleteMany({
        where: { guide_id: booking.guide_id, date: booking.tour_date, notes: `Lịch tour ${booking.booking_code}` },
      });

      const content = `Ban quản trị đã huỷ lịch hẹn ${booking.booking_code} (ngày ${booking.tour_date.toLocaleDateString('vi-VN')}). Lý do: ${reason}`;
      await Promise.all(
        [booking.user_id, booking.guide.user_id].map((userId) =>
          createNotification({ userId, title: `Lịch hẹn ${booking.booking_code} đã bị huỷ`, content, type: 'booking_cancelled', link: '/account/bookings' }),
        ),
      );
      return NextResponse.json({ success: true, message: 'Đã huỷ lịch hẹn', data: updated });
    }

    const booking = await prisma.booking_Request.findUnique({
      where: { id },
      include: { provider: { select: { owner_id: true, translations: { select: { language_code: true, name: true } } } } },
    });
    if (!booking) return notFound('Không tìm thấy yêu cầu đặt');
    if (!OPEN.includes(booking.status)) return badRequest('Chỉ huỷ được yêu cầu đang chờ hoặc đã xác nhận');

    const updated = await prisma.booking_Request.update({
      where: { id },
      data: { status: 'cancelled', rejection_reason: reason, updated_at: new Date() },
    });

    const name = pickTranslation(booking.provider.translations)?.name || 'cơ sở dịch vụ';
    const content = `Ban quản trị đã huỷ yêu cầu đặt ${booking.booking_code} tại ${name}. Lý do: ${reason}`;
    const targets = [booking.user_id, booking.provider.owner_id].filter((v): v is string => !!v);
    await Promise.all(
      targets.map((userId) =>
        createNotification({ userId, title: `Yêu cầu đặt ${booking.booking_code} đã bị huỷ`, content, type: 'booking_cancelled', link: '/account/bookings' }),
      ),
    );
    return NextResponse.json({ success: true, message: 'Đã huỷ yêu cầu đặt', data: updated });
  } catch (error) {
    console.error('[Admin bookings] PATCH lỗi:', error);
    return NextResponse.json({ success: false, message: 'Lỗi hệ thống' }, { status: 500 });
  }
}
