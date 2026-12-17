import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { GUIDE_USER_AVATAR, guideAvatarUrl } from '@/lib/guides/avatar';
import { checkUser } from '@/lib/auth';

// GET: Danh sách HDV với bộ lọc ngày rảnh, ngôn ngữ, khu vực, chủ đề
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const availableDate = searchParams.get('available_date'); // YYYY-MM-DD
    const language = searchParams.get('language'); // 'vi', 'en', 'zh', ...
    const area = searchParams.get('area'); // 'Can Lộc', 'Nghi Xuân', ...
    const specialty = searchParams.get('specialty'); // 'văn hoá', 'lịch sử', ...
    const sortBy = searchParams.get('sort_by') || 'rating'; // 'rating', 'experience', 'price_asc', 'price_desc'
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get('limit') || '12', 10)));
    const skip = (page - 1) * limit;

    const where: any = {
      is_active: true,
    };

    let guides = await prisma.guide_Profile.findMany({
      where,
      include: {
        ...GUIDE_USER_AVATAR,
        availabilities: availableDate
          ? {
              where: {
                date: new Date(availableDate),
                all_day_busy: true,
              },
            }
          : false,
        bookings: availableDate
          ? {
              where: {
                tour_date: new Date(availableDate),
                status: 'confirmed',
              },
            }
          : false,
      },
      orderBy:
        sortBy === 'experience'
          ? [{ experience_years: 'desc' }]
          : sortBy === 'price_asc'
          ? [{ daily_rate: 'asc' }]
          : sortBy === 'price_desc'
          ? [{ daily_rate: 'desc' }]
          : [{ rating_avg: 'desc' }, { reviews_count: 'desc' }],
    });

    // 1. Lọc theo ngày rảnh (Tiêu chí 3: Ngày HDV đã kín không chọn được)
    if (availableDate) {
      guides = guides.filter((g) => {
        const isBusySet = g.availabilities && g.availabilities.length > 0;
        const hasConfirmedBooking = g.bookings && g.bookings.length > 0;
        return !isBusySet && !hasConfirmedBooking;
      });
    }

    // 2. Lọc theo ngôn ngữ
    if (language) {
      guides = guides.filter((g) => {
        const langs = (g.languages as string[]) || [];
        return langs.map((l) => l.toLowerCase()).includes(language.toLowerCase());
      });
    }

    // 3. Lọc theo khu vực
    if (area) {
      guides = guides.filter((g) => {
        const areas = (g.areas as string[]) || [];
        return areas.some((a) => a.toLowerCase().includes(area.toLowerCase()));
      });
    }

    // 4. Lọc theo chủ đề (specialty)
    if (specialty) {
      guides = guides.filter((g) => {
        const specs = (g.specialties as string[]) || [];
        return specs.some((s) => s.toLowerCase().includes(specialty.toLowerCase()));
      });
    }

    const total = guides.length;
    const paginated = guides.slice(skip, skip + limit);

    const formatted = paginated.map((g) => ({
      id: g.id,
      user_id: g.user_id,
      full_name: g.full_name,
      slug: g.slug,
      avatar_url: guideAvatarUrl(g),
      phone: g.phone,
      email: g.email,
      card_number: g.card_number,
      card_type: g.card_type,
      languages: (g.languages as string[]) || [],
      areas: (g.areas as string[]) || [],
      specialties: (g.specialties as string[]) || [],
      bio: g.bio,
      experience_years: g.experience_years,
      daily_rate: Number(g.daily_rate),
      half_day_rate: Number(g.half_day_rate),
      rating_avg: Number(g.rating_avg),
      reviews_count: g.reviews_count,
      is_verified: g.is_verified,
    }));

    return NextResponse.json({
      success: true,
      data: formatted,
      pagination: {
        page,
        limit,
        total,
        total_pages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (error) {
    console.error('Lỗi lấy danh sách HDV:', error);
    return NextResponse.json({ success: false, message: 'Lỗi server khi lấy danh sách HDV' }, { status: 500 });
  }
}

// POST: Tạo hoặc cập nhật hồ sơ HDV của user đang đăng nhập
export async function POST(request: Request) {
  try {
    const userId = await checkUser();
    if (!userId) {
      return NextResponse.json({ success: false, message: 'Vui lòng đăng nhập' }, { status: 401 });
    }

    const body = await request.json();
    const {
      full_name,
      avatar_url,
      phone,
      email,
      card_number,
      card_type = 'Nội địa',
      languages = ['vi'],
      areas = [],
      specialties = [],
      bio,
      experience_years = 1,
      daily_rate = 0,
      half_day_rate = 0,
    } = body;

    if (!full_name || !phone) {
      return NextResponse.json({ success: false, message: 'Vui lòng nhập họ tên và số điện thoại' }, { status: 400 });
    }

    const baseSlug = full_name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[đĐ]/g, 'd')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    const slug = `${baseSlug}-${userId.slice(-4)}`;

    const guide = await prisma.guide_Profile.upsert({
      where: { user_id: userId },
      create: {
        user_id: userId,
        full_name,
        slug,
        avatar_url: avatar_url || null,
        phone,
        email: email || null,
        card_number: card_number || null,
        card_type,
        languages,
        areas,
        specialties,
        bio: bio || null,
        experience_years: parseInt(experience_years, 10) || 1,
        daily_rate: parseFloat(daily_rate) || 0,
        half_day_rate: parseFloat(half_day_rate) || 0,
        is_verified: false,
        is_active: true,
      },
      update: {
        full_name,
        avatar_url: avatar_url || null,
        phone,
        email: email || null,
        card_number: card_number || null,
        card_type,
        languages,
        areas,
        specialties,
        bio: bio || null,
        experience_years: parseInt(experience_years, 10) || 1,
        daily_rate: parseFloat(daily_rate) || 0,
        half_day_rate: parseFloat(half_day_rate) || 0,
        updated_at: new Date(),
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Lưu hồ sơ hướng dẫn viên thành công!',
      data: guide,
    });
  } catch (error) {
    console.error('Lỗi lưu hồ sơ HDV:', error);
    return NextResponse.json({ success: false, message: 'Lỗi server' }, { status: 500 });
  }
}
