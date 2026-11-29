import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { checkAdmin } from '@/lib/auth';
import { isUuid } from '@/lib/favorites';
import { forbidden, notFound, recomputeGuideRating, recomputeServiceRating } from '@/lib/admin/phase7';

interface Context {
  params: Promise<{ type: string; id: string }>;
}

// DELETE /api/admin/partner-reviews/guide|service/[id]: xoá đánh giá vi phạm và tính lại điểm trung bình
export async function DELETE(_request: Request, context: Context) {
  if (!(await checkAdmin())) return forbidden();
  try {
    const { type, id } = await context.params;
    if (!isUuid(id)) return notFound();

    if (type === 'guide') {
      const review = await prisma.guide_Review.findUnique({ where: { id }, select: { guide_id: true } });
      if (!review) return notFound('Không tìm thấy đánh giá');
      await prisma.guide_Review.delete({ where: { id } });
      await recomputeGuideRating(review.guide_id);
      return NextResponse.json({ success: true, message: 'Đã xoá đánh giá' });
    }

    if (type === 'service') {
      const review = await prisma.service_Review.findUnique({ where: { id }, select: { provider_id: true } });
      if (!review) return notFound('Không tìm thấy đánh giá');
      await prisma.service_Review.delete({ where: { id } });
      await recomputeServiceRating(review.provider_id);
      return NextResponse.json({ success: true, message: 'Đã xoá đánh giá' });
    }

    return notFound();
  } catch (error) {
    console.error('[Admin partner reviews] DELETE lỗi:', error);
    return NextResponse.json({ success: false, message: 'Lỗi hệ thống' }, { status: 500 });
  }
}
