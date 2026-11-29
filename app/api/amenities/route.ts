import { NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { checkAdmin } from '@/lib/auth';

// Danh sách tiện ích (công khai — để form admin hiện checkbox)
export async function GET() {
  const data = await prisma.amenity.findMany({ orderBy: [{ position: 'asc' }, { code: 'asc' }] });
  return NextResponse.json({ success: true, data });
}

const schema = z.object({
  code: z.string().trim().regex(/^[a-z0-9_]{2,40}$/, 'code chỉ gồm a-z, 0-9, _'),
  icon: z.string().trim().max(40).nullable().optional(),
  name: z.record(z.string().min(2).max(5), z.string().trim().min(1).max(100)).refine((v) => Object.keys(v).length > 0),
  position: z.number().int().min(0).max(1000).optional(),
});

// Thêm tiện ích mới (admin)
export async function POST(request: Request) {
  if (!(await checkAdmin())) {
    return NextResponse.json({ success: false, message: 'Forbidden: Bạn không có quyền truy cập.' }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ success: false, message: 'Dữ liệu không hợp lệ.', errors: parsed.error.flatten().fieldErrors }, { status: 400 });
  }
  const exists = await prisma.amenity.findUnique({ where: { code: parsed.data.code }, select: { id: true } });
  if (exists) return NextResponse.json({ success: false, message: 'Mã tiện ích đã tồn tại.' }, { status: 409 });

  const data = await prisma.amenity.create({ data: parsed.data });
  return NextResponse.json({ success: true, data }, { status: 201 });
}
