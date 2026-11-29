import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { isUuid } from '@/lib/favorites';

// Tăng lượt xem cửa hàng (gọi sau 10 giây ở trang chi tiết). Segment tên [slug] cho khớp route anh em, giá trị là id.
export async function POST(_request: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    const { slug: id } = await context.params;
    if (!isUuid(id)) return NextResponse.json({ success: false }, { status: 400 });

    const updated = await prisma.shop.update({
      where: { id },
      data: { views: { increment: 1 } },
      select: { views: true },
    });
    return NextResponse.json({ success: true, current_views: updated.views });
  } catch (error) {
    console.error('Lỗi tăng view shop:', error);
    return NextResponse.json({ success: false }, { status: 500 });
  }
}
