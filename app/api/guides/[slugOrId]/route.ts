import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { GUIDE_USER_AVATAR, guideAvatarUrl } from '@/lib/guides/avatar';
import { isUuid } from '@/lib/favorites';

interface Context {
  params: Promise<{ slugOrId: string }>;
}

export async function GET(request: Request, context: Context) {
  try {
    const { slugOrId } = await context.params;

    const guide = await prisma.guide_Profile.findFirst({
      where: {
        // Cột id là UUID: chỉ so khớp id khi tham số đúng định dạng UUID, tránh lỗi P2007
        OR: isUuid(slugOrId) ? [{ id: slugOrId }, { slug: slugOrId }] : [{ slug: slugOrId }],
        is_active: true,
      },
      include: {
        ...GUIDE_USER_AVATAR,
        reviews: {
          include: {
            user: {
              select: {
                id: true,
                username: true,
                avatar: true,
              },
            },
          },
          orderBy: { created_at: 'desc' },
          take: 20,
        },
      },
    });

    if (!guide) {
      return NextResponse.json({ success: false, message: 'Không tìm thấy hướng dẫn viên' }, { status: 404 });
    }

    const formatted = {
      id: guide.id,
      user_id: guide.user_id,
      full_name: guide.full_name,
      slug: guide.slug,
      avatar_url: guideAvatarUrl(guide),
      phone: guide.phone,
      email: guide.email,
      card_number: guide.card_number,
      card_type: guide.card_type,
      languages: (guide.languages as string[]) || [],
      areas: (guide.areas as string[]) || [],
      specialties: (guide.specialties as string[]) || [],
      bio: guide.bio,
      experience_years: guide.experience_years,
      daily_rate: Number(guide.daily_rate),
      half_day_rate: Number(guide.half_day_rate),
      rating_avg: Number(guide.rating_avg),
      reviews_count: guide.reviews_count,
      is_verified: guide.is_verified,
      reviews: guide.reviews.map((r) => ({
        id: r.id,
        rating: r.rating,
        comment: r.comment,
        created_at: r.created_at,
        user: {
          id: r.user.id,
          username: r.user.username || 'Du khách',
          avatar: r.user.avatar,
        },
      })),
    };

    return NextResponse.json({ success: true, data: formatted });
  } catch (error) {
    console.error('Lỗi khi lấy chi tiết HDV:', error);
    return NextResponse.json({ success: false, message: 'Lỗi server' }, { status: 500 });
  }
}
