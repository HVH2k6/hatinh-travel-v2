import { NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import prisma from '@/lib/prisma';
import { checkAdmin } from '@/lib/auth';
import { alertSchema, ALERTS_REVALIDATE } from '@/lib/admin/alerts';

const forbidden = () => NextResponse.json({ success: false, message: 'Forbidden: Bạn không có quyền truy cập.' }, { status: 403 });

// Danh sách cảnh báo (mới nhất trước)
export async function GET() {
  if (!(await checkAdmin())) return forbidden();
  const data = await prisma.alert.findMany({ orderBy: { created_at: 'desc' } });
  return NextResponse.json({ success: true, data });
}

// Tạo cảnh báo mới
export async function POST(request: Request) {
  if (!(await checkAdmin())) return forbidden();
  const parsed = alertSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ success: false, message: 'Dữ liệu không hợp lệ.', errors: parsed.error.flatten().fieldErrors }, { status: 400 });
  }
  const data = await prisma.alert.create({ data: parsed.data });
  revalidateTag('alerts', ALERTS_REVALIDATE);
  return NextResponse.json({ success: true, message: 'Tạo cảnh báo thành công', data }, { status: 201 });
}
