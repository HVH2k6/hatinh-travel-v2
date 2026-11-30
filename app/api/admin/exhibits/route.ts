import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { checkAdmin } from '@/lib/auth';
import { normalizeSlug } from '@/lib/slug';

const forbidden = () => NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 });

export async function GET() {
  if (!(await checkAdmin())) return forbidden();
  try {
    const spaces = await prisma.exhibit_Space.findMany({
      orderBy: { created_at: 'desc' },
      include: {
        translations: true,
        attraction: {
          include: { translations: true },
        },
        zones: {
          include: { translations: true },
        },
        _count: {
          select: { items: true },
        },
      },
    });
    return NextResponse.json({ success: true, data: spaces });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: error?.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (!(await checkAdmin())) return forbidden();
  try {
    const body = await request.json();
    const {
      attraction_id,
      slug: rootSlug,
      cover_image,
      is_active = true,
      translations = [],
    } = body;

    const viTrans = translations.find((t: any) => t.language_code === 'vi') || translations[0];
    const viName = viTrans?.name || 'Không gian trưng bày';
    const finalSlug =
      normalizeSlug(rootSlug, 'vi') ||
      normalizeSlug(viTrans?.slug, viTrans?.language_code || 'vi', viName);

    if (!attraction_id || !finalSlug) {
      return NextResponse.json({ success: false, message: 'Thiếu attraction_id hoặc slug' }, { status: 400 });
    }

    const space = await prisma.exhibit_Space.create({
      data: {
        attraction_id,
        slug: finalSlug,
        cover_image: cover_image || null,
        is_active: Boolean(is_active),
        translations: {
          create: translations.map((t: any) => {
            const langCode = t.language_code || 'vi';
            const name = t.name || viName;
            const tSlug = normalizeSlug(t.slug, langCode, name) || null;
            return {
              language_code: langCode,
              name,
              slug: tSlug,
              description: t.description || null,
            };
          }),
        },
      },
      include: { translations: true },
    });

    return NextResponse.json({ success: true, message: 'Tạo không gian trưng bày thành công!', data: space }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: error?.message }, { status: 500 });
  }
}
