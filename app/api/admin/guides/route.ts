import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { Prisma } from '@prisma/client';
import { checkAdmin } from '@/lib/auth';
import { forbidden, readPaging, userSummarySelect } from '@/lib/admin/phase7';

// GET /api/admin/guides?status=active|hidden|unverified&q=&page=&limit=
// Mọi hồ sơ HDV (kể cả đang ẩn / chưa xác thực thẻ) kèm số lịch hẹn đang chờ.
export async function GET(request: Request) {
  if (!(await checkAdmin())) return forbidden();
  try {
    const { searchParams } = new URL(request.url);
    const { page, limit, skip } = readPaging(searchParams);
    const status = searchParams.get('status');
    const q = searchParams.get('q')?.trim();

    const where: Prisma.Guide_ProfileWhereInput = {};
    if (status === 'active') where.is_active = true;
    if (status === 'hidden') where.is_active = false;
    if (status === 'unverified') where.is_verified = false;
    if (q) {
      where.OR = [
        { full_name: { contains: q, mode: 'insensitive' } },
        { card_number: { contains: q, mode: 'insensitive' } },
        { phone: { contains: q } },
        { email: { contains: q, mode: 'insensitive' } },
      ];
    }

    const [rows, total] = await Promise.all([
      prisma.guide_Profile.findMany({
        where,
        orderBy: [{ is_verified: 'asc' }, { created_at: 'desc' }],
        skip,
        take: limit,
        include: {
          user: { select: userSummarySelect },
          _count: { select: { bookings: { where: { status: 'pending' } } } },
        },
      }),
      prisma.guide_Profile.count({ where }),
    ]);

    const data = rows.map((g) => ({
      id: g.id,
      slug: g.slug,
      full_name: g.full_name,
      avatar_url: g.avatar_url || g.user?.avatar || null,
      // Ảnh riêng của hồ sơ (null = đang dùng ảnh tài khoản), để form sửa biết giá trị thật
      profile_avatar_url: g.avatar_url,
      account_avatar_url: g.user?.avatar || null,
      phone: g.phone,
      email: g.email,
      card_number: g.card_number,
      card_type: g.card_type,
      languages: (g.languages as string[]) || [],
      areas: (g.areas as string[]) || [],
      specialties: (g.specialties as string[]) || [],
      bio: g.bio,
      experience_years: g.experience_years,
      daily_rate: Number(g.daily_rate || 0),
      half_day_rate: Number(g.half_day_rate || 0),
      rating_avg: Number(g.rating_avg || 0),
      reviews_count: g.reviews_count,
      is_verified: g.is_verified,
      is_active: g.is_active,
      user: g.user,
      pending_bookings: g._count.bookings,
      created_at: g.created_at,
    }));

    return NextResponse.json({ success: true, data, total, page, last_page: Math.ceil(total / limit) || 1 });
  } catch (error) {
    console.error('[Admin guides] GET lỗi:', error);
    return NextResponse.json({ success: false, message: 'Lỗi hệ thống' }, { status: 500 });
  }
}
