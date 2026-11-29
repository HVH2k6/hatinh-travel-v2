import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import slugify from 'slugify';
import { checkAdmin } from '@/lib/auth';

// name: { "vi": "Kinh nghiệm", "en": "Tips" } — tiếng Việt bắt buộc
function parseNames(value: unknown): Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => typeof v === 'string' && v.trim())
      .map(([k, v]) => [k, (v as string).trim()]),
  );
}

export async function GET() {
  if (!(await checkAdmin())) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  const data = await prisma.blog_Category.findMany({
    orderBy: { position: 'asc' },
    include: { translations: true, _count: { select: { blogs: true } } },
  });
  return NextResponse.json({ success: true, data });
}

export async function POST(request: Request) {
  try {
    if (!(await checkAdmin())) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const body = await request.json();
    const names = parseNames(body.name);
    if (!names.vi) return NextResponse.json({ success: false, message: 'Vui lòng nhập tên tiếng Việt' }, { status: 400 });

    const base = slugify(String(body.slug || names.vi), { lower: true, locale: 'vi', strict: true }) || 'chu-de';
    let slug = base;
    for (let n = 2; await prisma.blog_Category.findUnique({ where: { slug } }); n++) slug = `${base}-${n}`;

    const validCodes = new Set((await prisma.language.findMany({ select: { code: true } })).map((l) => l.code));
    const created = await prisma.blog_Category.create({
      data: {
        slug,
        position: Number.isInteger(body.position) ? body.position : 0,
        is_active: body.is_active ?? true,
        translations: {
          create: Object.entries(names)
            .filter(([code]) => validCodes.has(code))
            .map(([language_code, name]) => ({ language_code, name })),
        },
      },
      include: { translations: true },
    });
    return NextResponse.json({ success: true, data: created, message: 'Tạo danh mục thành công' });
  } catch (error) {
    console.error('Error creating blog category:', error);
    return NextResponse.json({ success: false, message: 'Lỗi server' }, { status: 500 });
  }
}
