import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { isUuid } from '@/lib/favorites';
import { checkUser, checkAdmin } from '@/lib/auth';

interface Context {
  params: Promise<{ id: string }>;
}

export async function GET(request: Request, context: Context) {
  try {
    const { id: idOrSlug } = await context.params;
    const { searchParams } = new URL(request.url);
    const locale = searchParams.get('locale') || 'vi';

    const provider = await prisma.service_Provider.findFirst({
      where: {
        OR: [
          ...(isUuid(idOrSlug) ? [{ id: idOrSlug }] : []),
          { translations: { some: { slug: idOrSlug } } },
        ],
        is_active: true,
      },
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
          take: 10,
        },
      },
    });

    if (!provider) {
      return NextResponse.json({ success: false, message: 'Không tìm thấy cơ sở dịch vụ' }, { status: 404 });
    }

    const trans = provider.translations.find((t) => t.language_code === locale) || provider.translations[0] || {};
    const attractionTrans =
      provider.attraction?.translations?.find((t) => t.language_code === locale) ||
      provider.attraction?.translations?.[0];

    const result = {
      id: provider.id,
      kind: provider.kind,
      name: trans.name || 'Cơ sở dịch vụ',
      slug: trans.slug || provider.id,
      description: trans.description || '',
      address: trans.address || provider.address,
      district: provider.district,
      phone: provider.phone,
      email: provider.email,
      website: provider.website,
      lat: provider.lat,
      lng: provider.lng,
      price_min: Number(provider.price_min || 0),
      price_max: Number(provider.price_max || 0),
      rating_avg: Number(provider.rating_avg || 0),
      reviews_count: provider.reviews_count,
      cover_image: provider.cover_image,
      gallery: (provider.gallery as string[]) || [],
      amenities: (provider.amenities as string[]) || [],
      room_types: (provider.room_types as any[]) || [],
      opening_hours: provider.opening_hours,
      policies: trans.policies || provider.policies,
      is_verified: provider.is_verified,
      related_attraction: provider.attraction
        ? {
            id: provider.attraction.id,
            name: attractionTrans?.name || 'Điểm du lịch',
          }
        : null,
      related_specialty_ids: (provider.related_specialty_ids as string[]) || [],
      reviews: provider.reviews.map((r) => ({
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

    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    console.error('Lỗi lấy chi tiết cơ sở dịch vụ:', error);
    return NextResponse.json({ success: false, message: 'Lỗi server' }, { status: 500 });
  }
}

export async function PUT(request: Request, context: Context) {
  try {
    const { id } = await context.params;
    const userId = await checkUser();
    const isAdmin = await checkAdmin();

    if (!userId) {
      return NextResponse.json({ success: false, message: 'Vui lòng đăng nhập' }, { status: 401 });
    }

    const existing = await prisma.service_Provider.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json({ success: false, message: 'Không tìm thấy cơ sở dịch vụ' }, { status: 404 });
    }

    if (!isAdmin && existing.owner_id !== userId) {
      return NextResponse.json({ success: false, message: 'Bạn không có quyền chỉnh sửa cơ sở này' }, { status: 403 });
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

    const updated = await prisma.service_Provider.update({
      where: { id },
      data: {
        ...(kind && { kind }),
        ...(phone && { phone }),
        ...(email !== undefined && { email }),
        ...(website !== undefined && { website }),
        ...(district !== undefined && { district }),
        ...(address && { address }),
        ...(lat !== undefined && { lat: lat ? parseFloat(lat) : null }),
        ...(lng !== undefined && { lng: lng ? parseFloat(lng) : null }),
        ...(price_min !== undefined && { price_min: parseFloat(price_min) }),
        ...(price_max !== undefined && { price_max: parseFloat(price_max) }),
        ...(cover_image !== undefined && { cover_image }),
        ...(gallery && { gallery }),
        ...(amenities && { amenities }),
        ...(room_types && { room_types }),
        ...(opening_hours !== undefined && { opening_hours }),
        ...(policies !== undefined && { policies }),
        ...(related_attraction_id !== undefined && { related_attraction_id }),
        ...(related_specialty_ids && { related_specialty_ids }),
        updated_at: new Date(),
      },
    });

    if (name) {
      await prisma.service_Provider_Translation.upsert({
        where: {
          provider_id_language_code: {
            provider_id: id,
            language_code,
          },
        },
        create: {
          provider_id: id,
          language_code,
          name,
          slug: `${id}-${language_code}`,
          description: description || null,
          address: address || existing.address,
          policies: policies || existing.policies,
        },
        update: {
          name,
          ...(description !== undefined && { description }),
          ...(address && { address }),
          ...(policies !== undefined && { policies }),
          updated_at: new Date(),
        },
      });
    }

    return NextResponse.json({
      success: true,
      message: 'Cập nhật cơ sở dịch vụ thành công!',
      data: updated,
    });
  } catch (error) {
    console.error('Lỗi khi cập nhật cơ sở dịch vụ:', error);
    return NextResponse.json({ success: false, message: 'Lỗi server' }, { status: 500 });
  }
}

export async function DELETE(request: Request, context: Context) {
  try {
    const { id } = await context.params;
    const userId = await checkUser();
    const isAdmin = await checkAdmin();

    if (!userId) {
      return NextResponse.json({ success: false, message: 'Vui lòng đăng nhập' }, { status: 401 });
    }

    const existing = await prisma.service_Provider.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json({ success: false, message: 'Không tìm thấy cơ sở dịch vụ' }, { status: 404 });
    }

    if (!isAdmin && existing.owner_id !== userId) {
      return NextResponse.json({ success: false, message: 'Bạn không có quyền xoá cơ sở này' }, { status: 403 });
    }

    // Ẩn mềm cơ sở
    await prisma.service_Provider.update({
      where: { id },
      data: { is_active: false, updated_at: new Date() },
    });

    return NextResponse.json({ success: true, message: 'Đã ẩn cơ sở dịch vụ thành công' });
  } catch (error) {
    console.error('Lỗi khi xoá cơ sở dịch vụ:', error);
    return NextResponse.json({ success: false, message: 'Lỗi server' }, { status: 500 });
  }
}
