import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { checkAdmin } from '@/lib/auth';
import { forbidden, pickTranslation, readPaging } from '@/lib/admin/phase7';

// GET /api/admin/partner-reviews?type=guide|service&max_rating=&page=&limit=
// Đánh giá HDV / cơ sở dịch vụ để admin kiểm duyệt (lọc max_rating=2 để xem đánh giá thấp).
export async function GET(request: Request) {
  if (!(await checkAdmin())) return forbidden();
  try {
    const { searchParams } = new URL(request.url);
    const { page, limit, skip } = readPaging(searchParams);
    const type = searchParams.get('type') === 'service' ? 'service' : 'guide';
    const maxRating = Number(searchParams.get('max_rating'));
    const ratingFilter = maxRating >= 1 && maxRating <= 5 ? { rating: { lte: maxRating } } : {};
    const user = { select: { id: true, username: true, email: true, avatar: true } };

    if (type === 'guide') {
      const [rows, total] = await Promise.all([
        prisma.guide_Review.findMany({
          where: ratingFilter,
          orderBy: { created_at: 'desc' },
          skip,
          take: limit,
          include: {
            user,
            guide: { select: { id: true, full_name: true, slug: true } },
            booking: { select: { booking_code: true } },
          },
        }),
        prisma.guide_Review.count({ where: ratingFilter }),
      ]);
      return NextResponse.json({
        success: true,
        data: rows.map((r) => ({
          id: r.id,
          rating: r.rating,
          comment: r.comment,
          created_at: r.created_at,
          user: r.user,
          target: { id: r.guide.id, name: r.guide.full_name, slug: r.guide.slug },
          booking_code: r.booking?.booking_code || null,
        })),
        total,
        page,
        last_page: Math.ceil(total / limit) || 1,
      });
    }

    const [rows, total] = await Promise.all([
      prisma.service_Review.findMany({
        where: ratingFilter,
        orderBy: { created_at: 'desc' },
        skip,
        take: limit,
        include: {
          user,
          provider: { select: { id: true, translations: { select: { language_code: true, name: true, slug: true } } } },
          booking: { select: { booking_code: true } },
        },
      }),
      prisma.service_Review.count({ where: ratingFilter }),
    ]);
    return NextResponse.json({
      success: true,
      data: rows.map((r) => {
        const tr = pickTranslation(r.provider.translations);
        return {
          id: r.id,
          rating: r.rating,
          comment: r.comment,
          created_at: r.created_at,
          user: r.user,
          target: { id: r.provider.id, name: tr?.name || 'Cơ sở dịch vụ', slug: tr?.slug || r.provider.id },
          booking_code: r.booking?.booking_code || null,
        };
      }),
      total,
      page,
      last_page: Math.ceil(total / limit) || 1,
    });
  } catch (error) {
    console.error('[Admin partner reviews] GET lỗi:', error);
    return NextResponse.json({ success: false, message: 'Lỗi hệ thống' }, { status: 500 });
  }
}
