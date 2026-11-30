import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { checkAdmin } from '@/lib/auth';
import { normalizeSlug } from '@/lib/slug';

const forbidden = () =>
  NextResponse.json({ success: false, message: 'Forbidden: Bạn không có quyền truy cập.' }, { status: 403 });

// GET: Lấy danh sách toàn bộ sự kiện / lễ hội
export async function GET() {
  if (!(await checkAdmin())) return forbidden();
  try {
    const data = await prisma.event.findMany({
      orderBy: { created_at: 'desc' },
      include: {
        translations: true,
        attraction: {
          include: {
            translations: true,
          },
        },
      },
    });
    return NextResponse.json({ success: true, data });
  } catch (error: any) {
    console.error('GET Admin Events Error:', error);
    return NextResponse.json({ success: false, message: error?.message || 'Lỗi server' }, { status: 500 });
  }
}

// POST: Tạo sự kiện / lễ hội mới
export async function POST(request: Request) {
  if (!(await checkAdmin())) return forbidden();
  try {
    const body = await request.json();
    const {
      slug: rootSlug,
      image_url,
      attraction_id,
      solar_date,
      solar_end_date,
      lunar_day,
      lunar_month,
      is_annual = true,
      best_months = [],
      is_active = true,
      translations = [],
    } = body;

    // Tìm slug chính nếu chưa có (ưu tiên tiếng Việt hoặc translation đầu tiên)
    const viTrans = translations.find((t: any) => t.language_code === 'vi') || translations[0];
    const finalRootSlug =
      normalizeSlug(rootSlug, viTrans?.language_code || 'vi') ||
      normalizeSlug(viTrans?.slug, viTrans?.language_code || 'vi', viTrans?.name) ||
      null;

    if (!finalRootSlug) {
      return NextResponse.json({ success: false, message: 'Slug hoặc tên lễ hội không được để trống' }, { status: 400 });
    }

    const event = await prisma.event.create({
      data: {
        slug: finalRootSlug,
        image_url: image_url || null,
        attraction_id: attraction_id || null,
        solar_date: solar_date ? new Date(solar_date) : null,
        solar_end_date: solar_end_date ? new Date(solar_end_date) : null,
        lunar_day: lunar_day ? Number(lunar_day) : null,
        lunar_month: lunar_month ? Number(lunar_month) : null,
        is_annual: Boolean(is_annual),
        best_months: Array.isArray(best_months) ? best_months.map(Number) : [],
        is_active: Boolean(is_active),
        translations: {
          create: translations.map((t: any) => {
            const langCode = t.language_code || 'vi';
            const tSlug = normalizeSlug(t.slug, langCode, t.name) || null;
            return {
              language_code: langCode,
              name: t.name,
              slug: tSlug,
              description: t.description || null,
              content: t.content || null,
              location_name: t.location_name || null,
            };
          }),
        },
      },
      include: {
        translations: true,
      },
    });

    return NextResponse.json({ success: true, message: 'Tạo lễ hội thành công!', data: event }, { status: 201 });
  } catch (error: any) {
    console.error('POST Admin Event Error:', error);
    return NextResponse.json({ success: false, message: error?.message || 'Lỗi server' }, { status: 500 });
  }
}
