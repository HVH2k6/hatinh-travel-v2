import prisma from '@/lib/prisma';
import { isUuid } from '@/lib/favorites';
import { createNotification } from '@/lib/notifications';
import { badRequest, isResponse, json, notFound, requireMember, throttle } from '@/lib/community/core';
import { evaluateBadges } from '@/lib/community/rewards';

interface Context {
  params: Promise<{ id: string }>;
}

async function counts(id: string) {
  return prisma.follow.count({ where: { following_id: id } });
}

// POST /api/community/users/[id]/follow — theo dõi (idempotent)
export async function POST(_request: Request, context: Context) {
  const auth = await requireMember({ write: true });
  if (isResponse(auth)) return auth;
  const { userId } = auth;
  const { id } = await context.params;
  if (!isUuid(id)) return notFound('Không tìm thấy người dùng');
  if (id === userId) return badRequest('Không thể tự theo dõi chính mình');

  const limited = throttle(userId, 'follow', 30, 60_000);
  if (limited) return limited;

  const target = await prisma.user.findUnique({ where: { id }, select: { status: true } });
  if (!target || target.status === false) return notFound('Không tìm thấy người dùng');

  const existed = await prisma.follow.findUnique({ where: { follower_id_following_id: { follower_id: userId, following_id: id } } });
  if (!existed) {
    await prisma.follow.create({ data: { follower_id: userId, following_id: id } });
    const me = await prisma.user.findUnique({ where: { id: userId }, select: { username: true } });
    await createNotification({
      userId: id,
      title: `${me?.username || 'Một người dùng'} đã theo dõi bạn`,
      content: 'Xem trang cá nhân của họ trong mục Cộng đồng.',
      type: 'system',
      link: `/community/users/${userId}`,
    });
    await evaluateBadges(id, ['follower_count']);
  }
  return json({ success: true, following: true, followers_count: await counts(id) });
}

// DELETE /api/community/users/[id]/follow — bỏ theo dõi
export async function DELETE(_request: Request, context: Context) {
  const auth = await requireMember();
  if (isResponse(auth)) return auth;
  const { id } = await context.params;
  if (!isUuid(id)) return notFound('Không tìm thấy người dùng');

  await prisma.follow.deleteMany({ where: { follower_id: auth.userId, following_id: id } });
  return json({ success: true, following: false, followers_count: await counts(id) });
}
