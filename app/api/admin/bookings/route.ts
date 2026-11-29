import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { Prisma } from '@prisma/client';
import { checkAdmin } from '@/lib/auth';
import { BOOKING_STATUSES, forbidden, pickTranslation, readPaging } from '@/lib/admin/phase7';

// GET /api/admin/bookings?type=guide|service&status=&q=&page=&limit=
// Mọi lịch hẹn HDV / yêu cầu đặt dịch vụ trên hệ thống, kèm số lượng theo trạng thái.
export async function GET(request: Request) {
  if (!(await checkAdmin())) return forbidden();
  try {
    const { searchParams } = new URL(request.url);
    const { page, limit, skip } = readPaging(searchParams);
    const type = searchParams.get('type') === 'service' ? 'service' : 'guide';
    const statusParam = searchParams.get('status');
    const status = BOOKING_STATUSES.includes(statusParam as (typeof BOOKING_STATUSES)[number]) ? statusParam! : null;
    const q = searchParams.get('q')?.trim();

    if (type === 'guide') {
      const where: Prisma.Guide_BookingWhereInput = {};
      if (status) where.status = status;
      if (q) {
        where.OR = [
          { booking_code: { contains: q, mode: 'insensitive' } },
          { customer_name: { contains: q, mode: 'insensitive' } },
          { customer_phone: { contains: q } },
          { guide: { full_name: { contains: q, mode: 'insensitive' } } },
        ];
      }
      const baseWhere: Prisma.Guide_BookingWhereInput = q ? { OR: where.OR } : {};

      const [rows, total, counts] = await Promise.all([
        prisma.guide_Booking.findMany({
          where,
          orderBy: { created_at: 'desc' },
          skip,
          take: limit,
          include: {
            guide: { select: { id: true, full_name: true, slug: true, phone: true, avatar_url: true } },
            review: { select: { rating: true, comment: true } },
          },
        }),
        prisma.guide_Booking.count({ where }),
        prisma.guide_Booking.groupBy({ by: ['status'], where: baseWhere, _count: true }),
      ]);

      return NextResponse.json({
        success: true,
        data: rows.map((b) => ({ ...b, total_price: Number(b.total_price || 0) })),
        total,
        page,
        last_page: Math.ceil(total / limit) || 1,
        status_counts: Object.fromEntries(counts.map((c) => [c.status, c._count])),
      });
    }

    const where: Prisma.Booking_RequestWhereInput = {};
    if (status) where.status = status;
    if (q) {
      where.OR = [
        { booking_code: { contains: q, mode: 'insensitive' } },
        { customer_name: { contains: q, mode: 'insensitive' } },
        { customer_phone: { contains: q } },
        { provider: { translations: { some: { name: { contains: q, mode: 'insensitive' } } } } },
      ];
    }
    const baseWhere: Prisma.Booking_RequestWhereInput = q ? { OR: where.OR } : {};

    const [rows, total, counts] = await Promise.all([
      prisma.booking_Request.findMany({
        where,
        orderBy: { created_at: 'desc' },
        skip,
        take: limit,
        include: {
          provider: {
            select: {
              id: true,
              kind: true,
              phone: true,
              translations: { select: { language_code: true, name: true, slug: true } },
            },
          },
          review: { select: { rating: true, comment: true } },
        },
      }),
      prisma.booking_Request.count({ where }),
      prisma.booking_Request.groupBy({ by: ['status'], where: baseWhere, _count: true }),
    ]);

    return NextResponse.json({
      success: true,
      data: rows.map(({ provider, ...b }) => {
        const tr = pickTranslation(provider.translations);
        return {
          ...b,
          estimated_total: Number(b.estimated_total || 0),
          provider: { id: provider.id, kind: provider.kind, phone: provider.phone, name: tr?.name || 'Cơ sở dịch vụ', slug: tr?.slug },
        };
      }),
      total,
      page,
      last_page: Math.ceil(total / limit) || 1,
      status_counts: Object.fromEntries(counts.map((c) => [c.status, c._count])),
    });
  } catch (error) {
    console.error('[Admin bookings] GET lỗi:', error);
    return NextResponse.json({ success: false, message: 'Lỗi hệ thống' }, { status: 500 });
  }
}
