import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { checkUser } from '@/lib/auth';

interface Context {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: Context) {
  try {
    const { id } = await context.params;
    const userId = await checkUser();
    if (!userId) {
      return NextResponse.json({ success: false, message: 'Vui lòng đăng nhập' }, { status: 401 });
    }

    const notif = await prisma.notification.findUnique({
      where: { id },
    });

    if (!notif || notif.user_id !== userId) {
      return NextResponse.json({ success: false, message: 'Không tìm thấy thông báo' }, { status: 404 });
    }

    const updated = await prisma.notification.update({
      where: { id },
      data: { is_read: true },
    });

    return NextResponse.json({
      success: true,
      data: updated,
    });
  } catch (error) {
    console.error('Lỗi khi cập nhật thông báo:', error);
    return NextResponse.json({ success: false, message: 'Lỗi server' }, { status: 500 });
  }
}
