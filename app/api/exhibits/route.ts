import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const lang = searchParams.get('lang') || 'vi';
    const attractionId = searchParams.get('attractionId');

    const spaces = await prisma.exhibit_Space.findMany({
      where: {
        is_active: true,
        ...(attractionId ? { attraction_id: attractionId } : {}),
      },
      include: {
        translations: {
          where: { language_code: { in: [lang, 'vi'] } },
        },
        attraction: {
          include: {
            translations: {
              where: { language_code: { in: [lang, 'vi'] } },
            },
          },
        },
        zones: {
          orderBy: { position: 'asc' },
          include: {
            translations: {
              where: { language_code: { in: [lang, 'vi'] } },
            },
          },
        },
        items: {
          where: { is_active: true },
          select: {
            id: true,
            audio_url: true,
          },
        },
      },
      orderBy: { created_at: 'desc' },
    });

    const data = spaces.map((space) => {
      const spaceTrans = space.translations.find((t) => t.language_code === lang) || space.translations[0] || {};
      const attractionTrans = space.attraction?.translations?.find((t) => t.language_code === lang) || space.attraction?.translations?.[0] || {};
      const hasAudio = space.items.some((i) => !!i.audio_url);

      return {
        id: space.id,
        slug: spaceTrans.slug || space.slug,
        cover_image: space.cover_image,
        name: spaceTrans.name || 'Không gian trưng bày',
        description: spaceTrans.description || '',
        attraction: space.attraction
          ? {
              id: space.attraction.id,
              name: attractionTrans.name || 'Điểm du lịch Hà Tĩnh',
            }
          : null,
        zones_count: space.zones.length,
        items_count: space.items.length,
        has_audio: hasAudio,
      };
    });

    return NextResponse.json({
      success: true,
      data,
    });
  } catch (error) {
    console.error('Error fetching exhibit spaces:', error);
    return NextResponse.json(
      { success: false, message: 'Lỗi máy chủ khi lấy danh sách không gian trưng bày' },
      { status: 500 }
    );
  }
}
