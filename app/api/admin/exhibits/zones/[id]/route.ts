import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { checkAdmin } from '@/lib/auth';

const forbidden = () => NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 });

export async function PUT(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  if (!(await checkAdmin())) return forbidden();
  try {
    const { id } = await props.params;
    const body = await request.json();
    const { position, translations } = body;

    const viTrans = Array.isArray(translations)
      ? translations.find((t: any) => t.language_code === 'vi') || translations[0]
      : null;
    const viName = viTrans?.name || 'Gian trưng bày';

    await prisma.exhibit_Zone.update({
      where: { id },
      data: {
        position: position !== undefined ? Number(position) : undefined,
      },
    });

    if (Array.isArray(translations)) {
      for (const t of translations) {
        await prisma.exhibit_Zone_Translation.upsert({
          where: {
            zone_id_language_code: {
              zone_id: id,
              language_code: t.language_code,
            },
          },
          update: {
            name: t.name || viName,
            description: t.description || null,
          },
          create: {
            zone_id: id,
            language_code: t.language_code,
            name: t.name || viName,
            description: t.description || null,
          },
        });
      }
    }

    const updated = await prisma.exhibit_Zone.findUnique({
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
    await prisma.exhibit_Zone.delete({ where: { id } });
    return NextResponse.json({ success: true, message: 'Đã xóa gian trưng bày' });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: error?.message }, { status: 500 });
  }
}
