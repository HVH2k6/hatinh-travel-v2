import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { checkAdmin } from '@/lib/auth';

export async function PUT(request: Request, props: { params: Promise<{ id: string }> }) {
  try {
    if (!(await checkAdmin())) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    const { id } = await props.params;
    const body = await request.json();

    const existing = await prisma.blog_Category.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ success: false, message: 'Không tìm thấy danh mục' }, { status: 404 });

    const validCodes = new Set((await prisma.language.findMany({ select: { code: true } })).map((l) => l.code));
    const names: [string, string][] =
      body.name && typeof body.name === 'object'
        ? Object.entries(body.name as Record<string, unknown>)
            .filter(([code, v]) => validCodes.has(code) && typeof v === 'string' && v.trim())
            .map(([code, v]) => [code, (v as string).trim()])
        : [];

    const updated = await prisma.$transaction(async (tx) => {
      for (const [language_code, name] of names) {
        await tx.blog_Category_Translation.upsert({
          where: { category_id_language_code: { category_id: id, language_code } },
          update: { name },
          create: { category_id: id, language_code, name },
        });
      }
      return tx.blog_Category.update({
        where: { id },
        data: {
          ...(Number.isInteger(body.position) && { position: body.position }),
          ...(typeof body.is_active === 'boolean' && { is_active: body.is_active }),
        },
        include: { translations: true },
      });
    });
    return NextResponse.json({ success: true, data: updated, message: 'Cập nhật danh mục thành công' });
  } catch (error) {
    console.error('Error updating blog category:', error);
    return NextResponse.json({ success: false, message: 'Lỗi server' }, { status: 500 });
  }
}

// Xoá danh mục: các bài viết thuộc danh mục chuyển về "không có danh mục"
export async function DELETE(_request: Request, props: { params: Promise<{ id: string }> }) {
  try {
    if (!(await checkAdmin())) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    const { id } = await props.params;
    const existing = await prisma.blog_Category.findUnique({ where: { id }, select: { id: true } });
    if (!existing) return NextResponse.json({ success: false, message: 'Không tìm thấy danh mục' }, { status: 404 });
    await prisma.blog_Category.delete({ where: { id } });
    return NextResponse.json({ success: true, message: 'Xóa danh mục thành công' });
  } catch (error) {
    console.error('Error deleting blog category:', error);
    return NextResponse.json({ success: false, message: 'Lỗi server' }, { status: 500 });
  }
}
