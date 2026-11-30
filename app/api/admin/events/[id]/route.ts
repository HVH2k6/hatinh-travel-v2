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
    const event = await prisma.event.findUnique({
      where: { id },
      include: {
        translations: true,
        attraction: true,
      },
    });
    if (!event) return NextResponse.json({ success: false, message: 'Không tìm thấy' }, { status: 404 });
    return NextResponse.json({ success: true, data: event });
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
      slug: rootSlug,
      image_url,
      attraction_id,
      solar_date,
      solar_end_date,
      lunar_day,
      lunar_month,
      is_annual,
      best_months,
      is_active,
      translations,
    } = body;

    // Tìm slug gốc cập nhật nếu có
    let finalRootSlug: string | undefined = normalizeSlug(rootSlug, 'vi') || undefined;
    if (!finalRootSlug && Array.isArray(translations)) {
      const viTrans = translations.find((t: any) => t.language_code === 'vi') || translations[0];
      finalRootSlug = normalizeSlug(viTrans?.slug, viTrans?.language_code || 'vi', viTrans?.name) || undefined;
    }

    // Cập nhật thông tin chính
    await prisma.event.update({
      where: { id },
      data: {
        slug: finalRootSlug || undefined,
        image_url: image_url !== undefined ? image_url : undefined,
        attraction_id: attraction_id !== undefined ? attraction_id : undefined,
        solar_date: solar_date ? new Date(solar_date) : null,
        solar_end_date: solar_end_date ? new Date(solar_end_date) : null,
        lunar_day: lunar_day ? Number(lunar_day) : null,
        lunar_month: lunar_month ? Number(lunar_month) : null,
        is_annual: is_annual !== undefined ? Boolean(is_annual) : undefined,
        best_months: Array.isArray(best_months) ? best_months.map(Number) : undefined,
        is_active: is_active !== undefined ? Boolean(is_active) : undefined,
      },
    });

    // Cập nhật translations nếu có
    if (Array.isArray(translations)) {
      for (const t of translations) {
        const langCode = t.language_code || 'vi';
        const tSlug = normalizeSlug(t.slug, langCode, t.name) || null;

        await prisma.event_Translation.upsert({
          where: {
            event_id_language_code: {
              event_id: id,
              language_code: langCode,
            },
          },
          update: {
            name: t.name,
            slug: tSlug,
            description: t.description || null,
            content: t.content || null,
            location_name: t.location_name || null,
          },
          create: {
            event_id: id,
            language_code: langCode,
            name: t.name,
            slug: tSlug,
            description: t.description || null,
            content: t.content || null,
            location_name: t.location_name || null,
          },
        });
      }
    }

    const updated = await prisma.event.findUnique({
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
    await prisma.event.delete({ where: { id } });
    return NextResponse.json({ success: true, message: 'Đã xóa lễ hội' });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: error?.message }, { status: 500 });
  }
}
