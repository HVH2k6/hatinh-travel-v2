import prisma from '@/lib/prisma';
import { isUuid } from '@/lib/favorites';
import { badRequest, cleanText, forbidden, isResponse, json, notFound, requireMember, throttle } from '@/lib/community/core';
import { initialStatus } from '@/lib/community/moderation';
import { COMMENT_MAX_LENGTH, commentSelect, descendantIds, refreshCommentCounts, serializeComments } from '@/lib/community/comments';

interface Context {
  params: Promise<{ id: string }>;
}

/** PATCH /api/community/comments/[id] { content } — tác giả sửa bình luận (kiểm tra lại từ khoá cấm). */
export async function PATCH(request: Request, context: Context) {
  const auth = await requireMember({ write: true });
  if (isResponse(auth)) return auth;
  const { id } = await context.params;
  if (!isUuid(id)) return notFound('Không tìm thấy bình luận');

  const limited = throttle(auth.userId, 'comment-edit', 10, 60_000);
  if (limited) return limited;

  const comment = await prisma.post_Comment.findUnique({ where: { id }, select: { user_id: true, status: true, post_id: true, parent_id: true } });
  if (!comment || comment.status === 'deleted') return notFound('Không tìm thấy bình luận');
  if (comment.user_id !== auth.userId) return forbidden();
  if (comment.status === 'hidden') return forbidden('Bình luận đã bị ẩn bởi ban quản trị');

  const body = await request.json().catch(() => null);
  const content = cleanText(body?.content, COMMENT_MAX_LENGTH);
  if (!content) return badRequest('Vui lòng nhập nội dung bình luận');

  const moderation = await initialStatus(content);
  // Đang chờ duyệt vì bị báo cáo thì giữ nguyên
  const status = comment.status === 'pending_review' ? 'pending_review' : moderation.status;
  const updated = await prisma.post_Comment.update({ where: { id }, data: { content, status, updated_at: new Date() }, select: commentSelect });
  if (status !== comment.status) await refreshCommentCounts(comment.post_id, [comment.parent_id]);

  const [data] = await serializeComments([updated], auth.userId);
  return json({ success: true, data, pending_review: status === 'pending_review' });
}

/**
 * DELETE /api/community/comments/[id] — tác giả bình luận hoặc tác giả bài viết xoá.
 * Xoá mềm cả nhánh trả lời bên dưới (giống Facebook).
 */
export async function DELETE(_request: Request, context: Context) {
  const auth = await requireMember();
  if (isResponse(auth)) return auth;
  const { id } = await context.params;
  if (!isUuid(id)) return notFound('Không tìm thấy bình luận');

  const comment = await prisma.post_Comment.findUnique({
    where: { id },
    select: { user_id: true, status: true, post_id: true, parent_id: true, post: { select: { user_id: true } } },
  });
  if (!comment || comment.status === 'deleted') return notFound('Không tìm thấy bình luận');
  if (comment.user_id !== auth.userId && comment.post.user_id !== auth.userId) return forbidden();

  const ids = [id, ...(await descendantIds([id]))];
  await prisma.post_Comment.updateMany({ where: { id: { in: ids } }, data: { status: 'deleted', updated_at: new Date() } });
  await refreshCommentCounts(comment.post_id, [comment.parent_id]);
  return json({ success: true, message: 'Đã xoá bình luận', removed: ids.length });
}
