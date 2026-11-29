import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { readItemAudios } from '@/lib/exhibit-audio';

export async function GET(
  request: Request,
  props: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await props.params;
    const { searchParams } = new URL(request.url);
    const lang = searchParams.get('lang') || 'vi';

    const space = await prisma.exhibit_Space.findFirst({
      where: {
        OR: [
          { slug },
          { translations: { some: { slug } } },
        ],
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
          orderBy: { position: 'asc' },
          include: {
            translations: {
              where: { language_code: { in: [lang, 'vi'] } },
            },
          },
        },
      },
    });

    if (!space || !space.is_active) {
      return NextResponse.json(
        { success: false, message: 'Không tìm thấy không gian trưng bày.' },
        { status: 404 }
      );
    }

    const spaceTrans = space.translations.find((t) => t.language_code === lang) || space.translations[0] || {};
    const attractionTrans = space.attraction.translations.find((t) => t.language_code === lang) || space.attraction.translations[0] || {};

    const formattedZones = space.zones.map((z) => {
      const zTrans = z.translations.find((t) => t.language_code === lang) || z.translations[0] || {};
      return {
        id: z.id,
        position: z.position,
        name: zTrans.name || 'Gian trưng bày',
        description: zTrans.description || '',
      };
    });

    const formattedItems = space.items.map((item) => {
      const itemTrans = item.translations.find((t) => t.language_code === lang) || item.translations[0] || {};
      return {
        id: item.id,
        code: item.code,
        zone_id: item.zone_id,
        name: itemTrans.name || 'Hiện vật chưa đặt tên',
        summary: itemTrans.summary || '',
        content_text: itemTrans.content_text || '',
        image_url: item.image_url,
        gallery_urls: item.gallery_urls,
        period: item.period,
        material: item.material,
        audio_url: item.audio_url,
        voice_code: item.voice_code,
        voice_name: item.voice_name,
        audio_duration: item.audio_duration,
        audios: readItemAudios(item),
        position: item.position,
      };
    });

    return NextResponse.json({
      success: true,
      data: {
        id: space.id,
        slug: space.slug,
        cover_image: space.cover_image,
        name: spaceTrans.name || 'Không gian trưng bày',
        description: spaceTrans.description || '',
        attraction: {
          id: space.attraction.id,
          name: attractionTrans.name || '',
        },
        zones: formattedZones,
        items: formattedItems,
      },
    });
  } catch (error: any) {
    console.error('GET Exhibit Space Error:', error);
    return NextResponse.json(
      { success: false, message: 'Lỗi khi tải không gian trưng bày.' },
      { status: 500 }
    );
  }
}
