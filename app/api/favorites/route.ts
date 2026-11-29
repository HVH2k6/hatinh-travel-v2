import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { checkUser } from '@/lib/auth';
import { favoriteTargetExists, isFavoriteType, isUuid } from '@/lib/favorites';

const unauthorized = () =>
  NextResponse.json({ success: false, message: 'Vui lòng đăng nhập để lưu mục yêu thích' }, { status: 401 });

// Danh sách khoá các mục đã lưu: [{ type, id }]
export async function GET() {
  const userId = await checkUser();
  if (!userId) return unauthorized();

  const favorites = await prisma.favorite.findMany({
    where: { user_id: userId },
    select: { target_type: true, target_id: true },
  });

  return NextResponse.json({
    success: true,
    data: favorites.map((f) => ({ type: f.target_type, id: f.target_id })),
  });
}

async function readTarget(request: Request) {
  const body = await request.json().catch(() => null);
  const type = body?.type;
  const id = body?.id;
  return isFavoriteType(type) && isUuid(id) ? { type, id } : null;
}

export async function POST(request: Request) {
  const userId = await checkUser();
  if (!userId) return unauthorized();

  const target = await readTarget(request);
  if (!target) {
    return NextResponse.json({ success: false, message: 'Dữ liệu không hợp lệ' }, { status: 400 });
  }
  if (!(await favoriteTargetExists(target.type, target.id))) {
    return NextResponse.json({ success: false, message: 'Không tìm thấy mục cần lưu' }, { status: 404 });
  }

  await prisma.favorite.upsert({
    where: { user_id_target_type_target_id: { user_id: userId, target_type: target.type, target_id: target.id } },
    create: { user_id: userId, target_type: target.type, target_id: target.id },
    update: {},
  });

  return NextResponse.json({ success: true, saved: true });
}

export async function DELETE(request: Request) {
  const userId = await checkUser();
  if (!userId) return unauthorized();

  const target = await readTarget(request);
  if (!target) {
    return NextResponse.json({ success: false, message: 'Dữ liệu không hợp lệ' }, { status: 400 });
  }

  await prisma.favorite.deleteMany({
    where: { user_id: userId, target_type: target.type, target_id: target.id },
  });

  return NextResponse.json({ success: true, saved: false });
}
