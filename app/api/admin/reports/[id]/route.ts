import { NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { checkAdmin } from '@/lib/auth';
import { isUuid } from '@/lib/favorites';

type Ctx = { params: Promise<{ id: string }> };

const schema = z.object({
  status: z.enum(['pending', 'resolved', 'dismissed']).optional(),
  admin_note: z.string().trim().max(1000).nullable().optional(),
  // Báo cáo đánh giá: true = ẩn luôn đánh giá bị báo cáo (is_approved = false)
  hide_review: z.boolean().optional(),
});

// Xử lý báo cáo: đổi trạng thái, ghi chú, tuỳ chọn ẩn đánh giá
export async function PUT(request: Request, { params }: Ctx) {
  if (!(await checkAdmin())) {
    return NextResponse.json({ success: false, message: 'Forbidden: Bạn không có quyền truy cập.' }, { status: 403 });
  }
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ success: false, message: 'Không tìm thấy dữ liệu.' }, { status: 404 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ success: false, message: 'Dữ liệu không hợp lệ.', errors: parsed.error.flatten().fieldErrors }, { status: 400 });
  }

  const report = await prisma.content_Report.findUnique({ where: { id } });
  if (!report) return NextResponse.json({ success: false, message: 'Không tìm thấy dữ liệu.' }, { status: 404 });

  const { hide_review, ...fields } = parsed.data;
  const data = await prisma.$transaction(async (tx) => {
    if (hide_review !== undefined && report.target_type === 'review') {
      await tx.review.updateMany({ where: { id: report.target_id }, data: { is_approved: !hide_review, updated_at: new Date() } });
    }
    return tx.content_Report.update({ where: { id }, data: { ...fields, updated_at: new Date() } });
  });

  return NextResponse.json({ success: true, message: 'Cập nhật thành công', data });
}
