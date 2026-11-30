import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { checkAdmin } from '@/lib/auth';
import { normalizeSlug } from '@/lib/slug';

const forbidden = () => NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 });

export async function GET(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  if (!(await checkAdmin())) return forbidden();
  try {
    const { id } = await props.params;
    const space = await prisma.exhibit_Space.findUnique({
      where: { id },
      include: {
        translations: true,
        zones: {
          include: { translations: true },
        },
        items: {
          include: { translations: true },
        },
      },
    });
    if (!space) return NextResponse.json({ success: false, message: 'Không tìm thấy' }, { status: 404 });
    return NextResponse.json({ success: true, data: space });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: error?.message }, { status: 500 });
  }
}

export async function PUT(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  if (!(await checkAdmin())) return forbidden();
  try {
    const { id } = await props.params;
    const body = await request.json();
    const {
      attraction_id,
      slug: rootSlug,
      cover_image,
      is_active,
      translations,
    } = body;

    const viTrans = Array.isArray(translations)
      ? translations.find((t: any) => t.language_code === 'vi') || translations[0]
      : null;
    const viName = viTrans?.name || 'Không gian trưng bày';

    await prisma.exhibit_Space.update({
      where: { id },
      data: {
        attraction_id: attraction_id || undefined,
        slug: normalizeSlug(rootSlug, 'vi') || normalizeSlug(viTrans?.slug, viTrans?.language_code || 'vi') || undefined,
        cover_image: cover_image !== undefined ? cover_image : undefined,
        is_active: is_active !== undefined ? Boolean(is_active) : undefined,
      },
    });

    if (Array.isArray(translations)) {
      for (const t of translations) {
        const langCode = t.language_code || 'vi';
        const name = t.name || viName;
        const tSlug = normalizeSlug(t.slug, langCode, name) || null;

        await prisma.exhibit_Space_Translation.upsert({
          where: {
            space_id_language_code: {
              space_id: id,
              language_code: langCode,
            },
          },
          update: {
            name,
            slug: tSlug,
            description: t.description || null,
          },
          create: {
            space_id: id,
            language_code: langCode,
            name,
            slug: tSlug,
            description: t.description || null,
          },
        });
      }
    }

    const updated = await prisma.exhibit_Space.findUnique({
      where: { id },
      include: { translations: true },
    });

    return NextResponse.json({ success: true, message: 'Cập nhật thành công', data: updated });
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
    await prisma.exhibit_Space.delete({ where: { id } });
    return NextResponse.json({ success: true, message: 'Đã xóa không gian trưng bày' });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: error?.message }, { status: 500 });
  }
}
