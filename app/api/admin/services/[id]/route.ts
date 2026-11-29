import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { checkAdmin } from '@/lib/auth';
import { isUuid } from '@/lib/favorites';
import { createNotification } from '@/lib/notifications';
import { badRequest, forbidden, notFound, pickTranslation } from '@/lib/admin/phase7';

interface Context {
  params: Promise<{ id: string }>;
}

// PATCH /api/admin/services/[id] { is_active?, is_verified?, reason? }
// Ẩn / hiện, xác thực / bỏ xác thực cơ sở. Khi ẩn cơ sở, chủ cơ sở nhận thông báo kèm lý do (nếu có).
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

    const existing = await prisma.service_Provider.findUnique({
      where: { id },
      include: { translations: { select: { language_code: true, name: true } } },
    });
    if (!existing) return notFound('Không tìm thấy cơ sở dịch vụ');

    const updated = await prisma.service_Provider.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });

    const name = pickTranslation(existing.translations)?.name || 'Cơ sở dịch vụ';
    const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 500) : '';
    if (existing.owner_id && data.is_active !== undefined && data.is_active !== existing.is_active) {
      await createNotification({
        userId: existing.owner_id,
        title: data.is_active ? `${name} đã được hiển thị trở lại` : `${name} đã bị tạm ẩn`,
        content: data.is_active
          ? 'Cơ sở của bạn đã xuất hiện lại trên danh sách dịch vụ công khai.'
          : `Ban quản trị đã tạm ẩn cơ sở của bạn khỏi danh sách công khai.${reason ? ` Lý do: ${reason}` : ''}`,
        type: 'system',
        link: '/account/bookings',
      });
    }

    return NextResponse.json({ success: true, message: 'Đã cập nhật cơ sở dịch vụ', data: updated });
  } catch (error) {
    console.error('[Admin services] PATCH lỗi:', error);
    return NextResponse.json({ success: false, message: 'Lỗi hệ thống' }, { status: 500 });
  }
}
