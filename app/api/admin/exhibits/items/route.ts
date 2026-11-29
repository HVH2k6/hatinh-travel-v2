import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { checkAdmin } from '@/lib/auth';
import { generateSlug } from '@/lib/slug';
import { persistAudios } from '@/lib/audio-storage';
import { sanitizeAudios, legacyFieldsFromAudios } from '@/lib/exhibit-audio';
import { Prisma } from '@prisma/client';

const forbidden = () => NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 });

export async function GET(request: Request) {
  if (!(await checkAdmin())) return forbidden();
  try {
    const { searchParams } = new URL(request.url);
    const space_id = searchParams.get('space_id');
    const zone_id = searchParams.get('zone_id');

    const items = await prisma.exhibit_Item.findMany({
      where: {
        space_id: space_id || undefined,
        zone_id: zone_id || undefined,
      },
      orderBy: { position: 'asc' },
      include: {
        translations: true,
        space: {
          include: { translations: true },
        },
        zone: {
          include: { translations: true },
        },
      },
    });
    return NextResponse.json({ success: true, data: items });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: error?.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (!(await checkAdmin())) return forbidden();
  try {
    const body = await request.json();
    const {
      space_id,
      zone_id,
      code,
      image_url,
      gallery_urls = [],
      period,
      material,
      audio_url,
      voice_code,
      voice_name,
      audio_duration,
      position = 0,
      is_active = true,
      translations = [],
    } = body;

    if (!space_id || !code || !image_url) {
      return NextResponse.json({ success: false, message: 'Thiếu space_id, mã code hoặc image_url' }, { status: 400 });
    }

    const viTrans = translations.find((t: any) => t.language_code === 'vi') || translations[0];
    const viName = viTrans?.name || code;

    // Nhiều giọng thuyết minh; nếu client cũ chỉ gửi audio_url thì coi là 1 giọng tiếng Việt
    const audioInput =
      body.audios !== undefined
        ? body.audios
        : audio_url
          ? [{ language_code: 'vi', voice_code, voice_name, audio_url, audio_duration }]
          : [];
    const audios = await persistAudios(sanitizeAudios(audioInput), code);
    const legacy = legacyFieldsFromAudios(audios);

    const item = await prisma.exhibit_Item.create({
      data: {
        space_id,
        zone_id: zone_id || null,
        code,
        image_url,
        gallery_urls: Array.isArray(gallery_urls) ? gallery_urls : [],
        period: period || null,
        material: material || null,
        ...legacy,
        audios: audios as unknown as Prisma.InputJsonValue,
        position: Number(position) || 0,
        is_active: Boolean(is_active),
        translations: {
          create: translations.map((t: any) => {
            const langCode = t.language_code || 'vi';
            const name = t.name || viName;
            const tSlug = t.slug || (name ? generateSlug(name, langCode) : null);
            return {
              language_code: langCode,
              name,
              slug: tSlug,
              summary: t.summary || null,
              content_text: t.content_text || '',
            };
          }),
        },
      },
      include: { translations: true },
    });

    return NextResponse.json({ success: true, message: 'Thêm hiện vật thành công!', data: item }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: error?.message }, { status: 500 });
  }
}
