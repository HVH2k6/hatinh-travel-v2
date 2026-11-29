import { NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';
import { checkAdmin } from '@/lib/auth';
import { isUuid } from '@/lib/favorites';
import { badRequest, forbidden, notFound } from '@/lib/admin/phase7';
import { parseBadge } from '@/lib/community/admin-input';

interface Context {
  params: Promise<{ id: string }>;
}

/** PATCH /api/admin/community/badges/[id] — sửa một phần (các trường như POST). */
export async function PATCH(request: Request, context: Context) {
  if (!(await checkAdmin())) return forbidden();
  const { id } = await context.params;
  if (!isUuid(id)) return notFound();
  const parsed = parseBadge(await request.json().catch(() => ({})), true);
  if (parsed.error) return badRequest(parsed.error);
  try {
    const badge = await prisma.badge.update({ where: { id }, data: parsed.data as Prisma.BadgeUpdateInput });
    return NextResponse.json({ success: true, data: badge });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2025') return notFound();
      if (error.code === 'P2002') return badRequest('Mã huy hiệu đã tồn tại');
    }
    throw error;
  }
}

/**
 * DELETE /api/admin/community/badges/[id]
 * Huy hiệu đã có người nhận thì chỉ tắt (is_active = false) để không mất lịch sử của người dùng.
 */
export async function DELETE(_request: Request, context: Context) {
  if (!(await checkAdmin())) return forbidden();
  const { id } = await context.params;
  if (!isUuid(id)) return notFound();
  const awarded = await prisma.user_Badge.count({ where: { badge_id: id } });
  if (awarded > 0) {
    await prisma.badge.updateMany({ where: { id }, data: { is_active: false } });
    return NextResponse.json({ success: true, deactivated: true, message: 'Huy hiệu đã có người nhận nên chỉ được tắt' });
  }
  await prisma.badge.deleteMany({ where: { id } });
  return NextResponse.json({ success: true, deleted: true });
}
