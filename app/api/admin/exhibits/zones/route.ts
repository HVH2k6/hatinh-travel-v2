import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { checkAdmin } from '@/lib/auth';

const forbidden = () => NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 });

export async function GET(request: Request) {
  if (!(await checkAdmin())) return forbidden();
  try {
    const { searchParams } = new URL(request.url);
    const space_id = searchParams.get('space_id');
    const zones = await prisma.exhibit_Zone.findMany({
      where: { space_id: space_id || undefined },
      orderBy: { position: 'asc' },
      include: {
        translations: true,
        _count: { select: { items: true } },
      },
    });
    return NextResponse.json({ success: true, data: zones });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: error?.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (!(await checkAdmin())) return forbidden();
  try {
    const body = await request.json();
    const { space_id, position = 0, translations = [] } = body;
    if (!space_id) {
      return NextResponse.json({ success: false, message: 'Thiếu space_id' }, { status: 400 });
    }

    const viTrans = translations.find((t: any) => t.language_code === 'vi') || translations[0];
    const viName = viTrans?.name || 'Gian trưng bày';

    const zone = await prisma.exhibit_Zone.create({
      data: {
        space_id,
        position: Number(position) || 0,
        translations: {
          create: translations.map((t: any) => ({
            language_code: t.language_code || 'vi',
            name: t.name || viName,
            description: t.description || null,
          })),
        },
      },
      include: { translations: true },
    });
    return NextResponse.json({ success: true, message: 'Tạo gian trưng bày thành công', data: zone }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: error?.message }, { status: 500 });
  }
}
