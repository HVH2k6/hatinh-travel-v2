import prisma from '@/lib/prisma';
import { isUuid } from '@/lib/favorites';
import { badRequest, isResponse, json, notFound, requireMember, throttle } from '@/lib/community/core';
import { isReaction, topReactions, type Reaction } from '@/lib/community/posts';

/**
 * Cảm xúc (kiểu Facebook) và lưu bài viết — idempotent.
 * - Cảm xúc: POST { reaction } thả / đổi cảm xúc, DELETE gỡ.
 * - Lưu: POST lưu, DELETE bỏ lưu.
 * Bộ đếm tính lại từ bảng để không lệch khi bấm nhanh hoặc gọi song song.
 */
export async function setReaction(postId: string, reaction: Reaction | null) {
  const auth = await requireMember({ write: reaction !== null });
  if (isResponse(auth)) return auth;
  const { userId } = auth;
  if (!isUuid(postId)) return notFound('Không tìm thấy bài viết');

  const limited = throttle(userId, 'react:like', 60, 60_000);
  if (limited) return limited;

  const post = await prisma.post.findUnique({ where: { id: postId }, select: { status: true } });
  if (!post || post.status !== 'published') return notFound('Không tìm thấy bài viết');

  if (reaction) {
    await prisma.post_Like.upsert({
      where: { post_id_user_id: { post_id: postId, user_id: userId } },
      create: { post_id: postId, user_id: userId, reaction },
      update: { reaction },
    });
  } else {
    await prisma.post_Like.deleteMany({ where: { post_id: postId, user_id: userId } });
  }

  const count = await prisma.post_Like.count({ where: { post_id: postId } });
  await prisma.post.update({ where: { id: postId }, data: { likes_count: count } });
  const top = (await topReactions([postId])).get(postId) ?? [];
  return json({ success: true, liked: !!reaction, reaction, likes_count: count, top_reactions: top });
}

export async function readReaction(request: Request): Promise<Reaction | 'invalid'> {
  const body = await request.json().catch(() => ({}));
  if (body?.reaction === undefined) return 'like';
  return isReaction(body.reaction) ? body.reaction : 'invalid';
}

export async function toggleSave(postId: string, on: boolean) {
  const auth = await requireMember({ write: on });
  if (isResponse(auth)) return auth;
  const { userId } = auth;
  if (!isUuid(postId)) return notFound('Không tìm thấy bài viết');

  const limited = throttle(userId, 'react:save', 60, 60_000);
  if (limited) return limited;

  const post = await prisma.post.findUnique({ where: { id: postId }, select: { status: true } });
  if (!post || post.status !== 'published') return notFound('Không tìm thấy bài viết');

  if (on) {
    await prisma.post_Save.upsert({
      where: { post_id_user_id: { post_id: postId, user_id: userId } },
      create: { post_id: postId, user_id: userId },
      update: {},
    });
  } else {
    await prisma.post_Save.deleteMany({ where: { post_id: postId, user_id: userId } });
  }
  const count = await prisma.post_Save.count({ where: { post_id: postId } });
  await prisma.post.update({ where: { id: postId }, data: { saves_count: count } });
  return json({ success: true, saved: on, saves_count: count });
}

export const invalidReaction = () => badRequest('Cảm xúc không hợp lệ');
