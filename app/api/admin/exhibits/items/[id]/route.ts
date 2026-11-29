import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { checkAdmin } from '@/lib/auth';
import { generateSlug } from '@/lib/slug';
import { persistAudios } from '@/lib/audio-storage';
import { sanitizeAudios, legacyFieldsFromAudios } from '@/lib/exhibit-audio';
import { Prisma } from '@prisma/client';

const forbidden = () => NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 });

export async function PUT(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  if (!(await checkAdmin())) return forbidden();
  try {
    const { id } = await props.params;
    const body = await request.json();
    const {
      space_id,
      zone_id,
      code,
      image_url,
      gallery_urls,
      period,
      material,
      audio_url,
      voice_code,
      voice_name,
      audio_duration,
      position,
      is_active,
      translations,
    } = body;

    const viTrans = Array.isArray(translations)
      ? translations.find((t: any) => t.language_code === 'vi') || translations[0]
      : null;
    const viName = viTrans?.name || code || 'Hiện vật';

    // Nhiều giọng thuyết minh. Client cũ chỉ gửi audio_url → coi là 1 giọng tiếng Việt.
    // Không gửi cả hai thì giữ nguyên.
    let audioData: Record<string, unknown> = {};
    if (body.audios !== undefined || audio_url !== undefined) {
      const audioInput =
        body.audios !== undefined
          ? body.audios
          : audio_url
            ? [{ language_code: 'vi', voice_code, voice_name, audio_url, audio_duration }]
            : [];
      const audios = await persistAudios(sanitizeAudios(audioInput), code || id);
      audioData = {
        ...legacyFieldsFromAudios(audios),
        audios: audios as unknown as Prisma.InputJsonValue,
      };
    }

    await prisma.exhibit_Item.update({
      where: { id },
      data: {
        space_id: space_id || undefined,
        zone_id: zone_id !== undefined ? zone_id : undefined,
        code: code || undefined,
        image_url: image_url || undefined,
        gallery_urls: Array.isArray(gallery_urls) ? gallery_urls : undefined,
        period: period !== undefined ? period : undefined,
        material: material !== undefined ? material : undefined,
        ...audioData,
        position: position !== undefined ? Number(position) : undefined,
        is_active: is_active !== undefined ? Boolean(is_active) : undefined,
      },
    });

    if (Array.isArray(translations)) {
      for (const t of translations) {
        const langCode = t.language_code || 'vi';
        const name = t.name || viName;
        const tSlug = t.slug || (name ? generateSlug(name, langCode) : null);

        await prisma.exhibit_Item_Translation.upsert({
          where: {
            item_id_language_code: {
              item_id: id,
              language_code: langCode,
            },
          },
          update: {
            name,
            slug: tSlug,
            summary: t.summary || null,
            content_text: t.content_text || '',
          },
          create: {
            item_id: id,
            language_code: langCode,
            name,
            slug: tSlug,
            summary: t.summary || null,
            content_text: t.content_text || '',
          },
        });
      }
    }

    const updated = await prisma.exhibit_Item.findUnique({
      where: { id },
      include: { translations: true },
    });

    return NextResponse.json({ success: true, message: 'Cập nhật hiện vật thành công', data: updated });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: error?.message }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  if (!(await checkAdmin())) return forbidden();
  try {
    const { id } = await props.params;
    await prisma.exhibit_Item.delete({ where: { id } });
    return NextResponse.json({ success: true, message: 'Đã xóa hiện vật' });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: error?.message }, { status: 500 });
  }
}
