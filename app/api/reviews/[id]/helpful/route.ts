import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { checkUser } from '@/lib/auth';
import { isUuid } from '@/lib/favorites';

type Ctx = { params: Promise<{ id: string }> };

// Bật / tắt "Hữu ích" cho một đánh giá. POST = bấm, DELETE = bỏ.
async function toggle(request: Request, { params }: Ctx, on: boolean) {
  const userId = await checkUser();
  if (!userId) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ success: false }, { status: 400 });

  try {
    const review = await prisma.review.findUnique({ where: { id }, select: { user_id: true, is_approved: true } });
    if (!review || review.is_approved === false) return NextResponse.json({ success: false }, { status: 404 });
    if (review.user_id === userId) {
      return NextResponse.json({ success: false, message: 'Không thể tự bấm hữu ích cho đánh giá của mình' }, { status: 400 });
    }

    const count = await prisma.$transaction(async (tx) => {
      if (on) {
        const created = await tx.review_Helpful.createMany({ data: [{ review_id: id, user_id: userId }], skipDuplicates: true });
        if (created.count > 0) await tx.review.update({ where: { id }, data: { helpful_count: { increment: 1 } } });
      } else {
        const removed = await tx.review_Helpful.deleteMany({ where: { review_id: id, user_id: userId } });
        if (removed.count > 0) await tx.review.update({ where: { id }, data: { helpful_count: { decrement: 1 } } });
      }
      return (await tx.review.findUnique({ where: { id }, select: { helpful_count: true } }))?.helpful_count ?? 0;
    });

    return NextResponse.json({ success: true, helpful_count: Math.max(0, count), is_helpful: on });
  } catch (error) {
    console.error('Review helpful error:', error);
    return NextResponse.json({ success: false }, { status: 500 });
  }
}

export const POST = (request: Request, ctx: Ctx) => toggle(request, ctx, true);
export const DELETE = (request: Request, ctx: Ctx) => toggle(request, ctx, false);
