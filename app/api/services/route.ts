import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { checkUser, checkAdmin } from '@/lib/auth';

// Tính khoảng cách giữa 2 toạ độ theo công thức Haversine (km)
function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Bán kính trái đất (km)
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10; // làm tròn 1 chữ số thập phân
}

// GET: Danh sách cơ sở dịch vụ với bộ lọc đa dạng
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const kind = searchParams.get('kind'); // 'stay', 'food', 'transport', 'tour', 'essential'
    const district = searchParams.get('district');
    const priceMin = searchParams.get('price_min') ? parseFloat(searchParams.get('price_min')!) : undefined;
    const priceMax = searchParams.get('price_max') ? parseFloat(searchParams.get('price_max')!) : undefined;
    const amenitiesParam = searchParams.get('amenities'); // e.g. "wifi,pool,parking"
    const nearLat = searchParams.get('near_lat') ? parseFloat(searchParams.get('near_lat')!) : null;
    const nearLng = searchParams.get('near_lng') ? parseFloat(searchParams.get('near_lng')!) : null;
    const radiusKm = searchParams.get('radius_km') ? parseFloat(searchParams.get('radius_km')!) : 30;
    const attractionId = searchParams.get('attraction_id'); // "Dịch vụ gần đây" trên trang địa điểm
    const specialtyId = searchParams.get('specialty_id'); // "Ăn ở đâu" trên trang đặc sản
    const locale = searchParams.get('locale') || 'vi';
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get('limit') || '12', 10)));
    const skip = (page - 1) * limit;

    const where: any = {
      is_active: true,
    };

    if (kind && kind !== 'all') {
      where.kind = kind;
    }

    if (district && district !== 'all') {
      where.district = { contains: district, mode: 'insensitive' };
    }

    if (priceMin !== undefined) {
      where.price_max = { gte: priceMin };
    }

    if (priceMax !== undefined) {
      where.price_min = { lte: priceMax };
    }

    if (attractionId) {
      where.related_attraction_id = attractionId;
    }

    const providers = await prisma.service_Provider.findMany({
      where,
      include: {
        translations: {
          where: { language_code: { in: [locale, 'vi'] } },
        },
        attraction: {
          include: {
            translations: {
              where: { language_code: { in: [locale, 'vi'] } },
            },
          },
        },
      },
      orderBy: [{ rating_avg: 'desc' }, { created_at: 'desc' }],
    });

    // Xử lý filter JSON và khoảng cách
    let formatted = providers.map((p) => {
      const trans = p.translations.find((t) => t.language_code === locale) || p.translations[0] || {};
      const attractionTrans =
        p.attraction?.translations?.find((t) => t.language_code === locale) || p.attraction?.translations?.[0];

      let distanceKm: number | null = null;
      if (nearLat !== null && nearLng !== null && p.lat !== null && p.lng !== null) {
        distanceKm = calculateDistance(nearLat, nearLng, p.lat, p.lng);
      }

      return {
        id: p.id,
        kind: p.kind,
        name: trans.name || 'Cơ sở dịch vụ',
        slug: trans.slug || p.id,
        description: trans.description || '',
        address: trans.address || p.address,
        district: p.district,
        phone: p.phone,
        email: p.email,
        website: p.website,
        lat: p.lat,
        lng: p.lng,
        distance_km: distanceKm,
        price_min: Number(p.price_min || 0),
        price_max: Number(p.price_max || 0),
        rating_avg: Number(p.rating_avg || 0),
        reviews_count: p.reviews_count,
        cover_image: p.cover_image,
        gallery: (p.gallery as string[]) || [],
        amenities: (p.amenities as string[]) || [],
        room_types: (p.room_types as any[]) || [],
        opening_hours: p.opening_hours,
        policies: trans.policies || p.policies,
        is_verified: p.is_verified,
        related_attraction: p.attraction
          ? {
              id: p.attraction.id,
              name: attractionTrans?.name || 'Điểm du lịch',
            }
          : null,
        related_specialty_ids: (p.related_specialty_ids as string[]) || [],
      };
    });

    // Lọc theo tiện ích (amenities) nếu có
    if (amenitiesParam) {
      const requiredAmenities = amenitiesParam.split(',').map((a) => a.trim().toLowerCase());
      formatted = formatted.filter((item) =>
        requiredAmenities.every((req) => item.amenities.map((a) => a.toLowerCase()).includes(req))
      );
    }

    // Lọc "Ăn ở đâu" theo specialty_id nếu có
    if (specialtyId) {
      formatted = formatted.filter((item) => item.related_specialty_ids.includes(specialtyId));
    }

    // Lọc và sắp xếp theo khoảng cách "gần tôi" nếu có toạ độ
    if (nearLat !== null && nearLng !== null) {
      formatted = formatted
        .filter((item) => item.distance_km === null || item.distance_km <= radiusKm)
        .sort((a, b) => (a.distance_km ?? 9999) - (b.distance_km ?? 9999));
    }

    const total = formatted.length;
    const paginated = formatted.slice(skip, skip + limit);

    return NextResponse.json({
      success: true,
      data: paginated,
      pagination: {
        page,
        limit,
        total,
        total_pages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (error) {
    console.error('Lỗi lấy danh sách dịch vụ:', error);
    return NextResponse.json({ success: false, message: 'Lỗi server khi lấy danh sách dịch vụ' }, { status: 500 });
  }
}

// POST: Admin tạo cơ sở dịch vụ trực tiếp.
// Chủ cơ sở dùng POST /api/partner/services (cơ sở mới ở trạng thái ẩn, chờ admin duyệt).
export async function POST(request: Request) {
  try {
    const userId = await checkUser();
    if (!userId) {
      return NextResponse.json({ success: false, message: 'Vui lòng đăng nhập' }, { status: 401 });
    }
    if (!(await checkAdmin())) {
      return NextResponse.json({ success: false, message: 'Chủ cơ sở vui lòng dùng trang Quản lý cơ sở' }, { status: 403 });
    }

    const body = await request.json();
    const {
      kind,
      phone,
      email,
      website,
      district,
      address,
      lat,
      lng,
      price_min,
      price_max,
      cover_image,
      gallery,
      amenities,
      room_types,
      opening_hours,
      policies,
      related_attraction_id,
      related_specialty_ids,
      name,
      description,
      language_code = 'vi',
    } = body;

    if (!kind || !phone || !address || !name) {
      return NextResponse.json(
        { success: false, message: 'Vui lòng điền đầy đủ loại dịch vụ, tên cơ sở, số điện thoại và địa chỉ' },
        { status: 400 }
      );
    }

    const baseSlug = name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[đĐ]/g, 'd')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    const slug = `${baseSlug}-${Date.now().toString().slice(-4)}`;

    const provider = await prisma.service_Provider.create({
      data: {
        owner_id: userId,
        kind,
        phone,
        email: email || null,
        website: website || null,
        district: district || null,
        address,
        lat: lat ? parseFloat(lat) : null,
        lng: lng ? parseFloat(lng) : null,
        price_min: price_min ? parseFloat(price_min) : 0,
        price_max: price_max ? parseFloat(price_max) : 0,
        cover_image: cover_image || null,
        gallery: gallery || [],
        amenities: amenities || [],
        room_types: room_types || [],
        opening_hours: opening_hours || null,
        policies: policies || null,
        related_attraction_id: related_attraction_id || null,
        related_specialty_ids: related_specialty_ids || [],
        is_verified: false,
        is_active: true,
        translations: {
          create: {
            language_code,
            name,
            slug,
            description: description || null,
            address,
            policies: policies || null,
          },
        },
      },
      include: {
        translations: true,
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Tạo cơ sở dịch vụ thành công!',
      data: provider,
    }, { status: 201 });
  } catch (error) {
    console.error('Lỗi khi tạo cơ sở dịch vụ:', error);
    return NextResponse.json({ success: false, message: 'Lỗi server khi tạo cơ sở dịch vụ' }, { status: 500 });
  }
}
