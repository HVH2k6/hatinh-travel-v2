import prisma from '@/lib/prisma';
import { isUuid } from '@/lib/favorites';
import { isResponse, json, notFound, requireMember, throttle } from '@/lib/community/core';

interface Context {
  params: Promise<{ id: string }>;
}

/** Thích / bỏ thích bình luận (idempotent); bộ đếm tính lại từ bảng. */
async function setLike(context: Context, on: boolean) {
  const auth = await requireMember({ write: on });
  if (isResponse(auth)) return auth;
  const { userId } = auth;
  const { id } = await context.params;
  if (!isUuid(id)) return notFound('Không tìm thấy bình luận');

  const limited = throttle(userId, 'comment-like', 60, 60_000);
  if (limited) return limited;

  const comment = await prisma.post_Comment.findUnique({ where: { id }, select: { status: true } });
  if (!comment || comment.status !== 'published') return notFound('Không tìm thấy bình luận');

  if (on) {
    await prisma.comment_Like.upsert({
      where: { comment_id_user_id: { comment_id: id, user_id: userId } },
      create: { comment_id: id, user_id: userId },
      update: {},
    });
  } else {
    await prisma.comment_Like.deleteMany({ where: { comment_id: id, user_id: userId } });
  }
  const count = await prisma.comment_Like.count({ where: { comment_id: id } });
  await prisma.post_Comment.update({ where: { id }, data: { likes_count: count } });
  return json({ success: true, liked: on, likes_count: count });
}

// POST: thích bình luận · DELETE: bỏ thích
export async function POST(_request: Request, context: Context) {
  return setLike(context, true);
}

export async function DELETE(_request: Request, context: Context) {
  return setLike(context, false);
}
