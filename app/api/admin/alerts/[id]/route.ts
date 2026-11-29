import { NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import prisma from '@/lib/prisma';
import { checkAdmin } from '@/lib/auth';
import { isUuid } from '@/lib/favorites';
import { alertSchema, ALERTS_REVALIDATE } from '@/lib/admin/alerts';

type Ctx = { params: Promise<{ id: string }> };

const forbidden = () => NextResponse.json({ success: false, message: 'Forbidden: Bạn không có quyền truy cập.' }, { status: 403 });
const notFound = () => NextResponse.json({ success: false, message: 'Không tìm thấy dữ liệu.' }, { status: 404 });

// Sửa một phần (vd. chỉ gửi { is_active: false } để tắt)
export async function PUT(request: Request, { params }: Ctx) {
  if (!(await checkAdmin())) return forbidden();
  const { id } = await params;
  if (!isUuid(id)) return notFound();

  const parsed = alertSchema.partial().safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ success: false, message: 'Dữ liệu không hợp lệ.', errors: parsed.error.flatten().fieldErrors }, { status: 400 });
  }
  if (!(await prisma.alert.findUnique({ where: { id }, select: { id: true } }))) return notFound();

  const data = await prisma.alert.update({ where: { id }, data: { ...parsed.data, updated_at: new Date() } });
  revalidateTag('alerts', ALERTS_REVALIDATE);
  return NextResponse.json({ success: true, message: 'Cập nhật thành công', data });
}

export async function DELETE(_request: Request, { params }: Ctx) {
  if (!(await checkAdmin())) return forbidden();
  const { id } = await params;
  if (!isUuid(id)) return notFound();
  const removed = await prisma.alert.deleteMany({ where: { id } });
  if (removed.count === 0) return notFound();
  revalidateTag('alerts', ALERTS_REVALIDATE);
  return NextResponse.json({ success: true, message: 'Xoá thành công' });
}
