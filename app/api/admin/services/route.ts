import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { Prisma } from '@prisma/client';
import { checkAdmin } from '@/lib/auth';
import { forbidden, pickTranslation, readPaging, userSummarySelect } from '@/lib/admin/phase7';

// GET /api/admin/services?kind=&status=active|hidden|unverified&q=&page=&limit=
// Admin xem mọi cơ sở (kể cả đang ẩn / chưa xác thực), kèm chủ cơ sở và số yêu cầu đặt đang chờ.
export async function GET(request: Request) {
  if (!(await checkAdmin())) return forbidden();
  try {
    const { searchParams } = new URL(request.url);
    const { page, limit, skip } = readPaging(searchParams);
    const kind = searchParams.get('kind');
    const status = searchParams.get('status');
    const q = searchParams.get('q')?.trim();

    const where: Prisma.Service_ProviderWhereInput = {};
    if (kind && kind !== 'all') where.kind = kind;
    if (status === 'active') where.is_active = true;
    if (status === 'hidden') where.is_active = false;
    if (status === 'unverified') where.is_verified = false;
    if (q) {
      where.OR = [
        { translations: { some: { name: { contains: q, mode: 'insensitive' } } } },
        { district: { contains: q, mode: 'insensitive' } },
        { phone: { contains: q } },
        { address: { contains: q, mode: 'insensitive' } },
      ];
    }

    const [rows, total, counts] = await Promise.all([
      prisma.service_Provider.findMany({
        where,
        orderBy: [{ is_verified: 'asc' }, { created_at: 'desc' }],
        skip,
        take: limit,
        include: {
          translations: { select: { language_code: true, name: true, slug: true, description: true, policies: true } },
          owner: { select: userSummarySelect },
          _count: { select: { booking_requests: { where: { status: 'pending' } }, reviews: true } },
        },
      }),
      prisma.service_Provider.count({ where }),
      prisma.service_Provider.groupBy({ by: ['kind'], _count: true }),
    ]);

    const data = rows.map((p) => {
      const tr = pickTranslation(p.translations);
      return {
        id: p.id,
        kind: p.kind,
        name: tr?.name || 'Cơ sở dịch vụ',
        slug: tr?.slug || p.id,
        description: tr?.description || '',
        policies: tr?.policies || p.policies,
        languages: p.translations.map((t) => t.language_code),
        phone: p.phone,
        email: p.email,
        website: p.website,
        district: p.district,
        address: p.address,
        lat: p.lat,
        lng: p.lng,
        price_min: Number(p.price_min || 0),
        price_max: Number(p.price_max || 0),
        rating_avg: Number(p.rating_avg || 0),
        reviews_count: p.reviews_count,
        cover_image: p.cover_image,
        gallery: (p.gallery as string[]) || [],
        amenities: (p.amenities as string[]) || [],
        room_types: (p.room_types as unknown[]) || [],
        opening_hours: p.opening_hours,
        is_verified: p.is_verified,
        is_active: p.is_active,
        owner: p.owner,
        pending_bookings: p._count.booking_requests,
        created_at: p.created_at,
      };
    });

    return NextResponse.json({
      success: true,
      data,
      total,
      page,
      last_page: Math.ceil(total / limit) || 1,
      kind_counts: Object.fromEntries(counts.map((c) => [c.kind, c._count])),
    });
  } catch (error) {
    console.error('[Admin services] GET lỗi:', error);
    return NextResponse.json({ success: false, message: 'Lỗi hệ thống' }, { status: 500 });
  }
}
