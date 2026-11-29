import { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';
import { checkUser } from '@/lib/auth';
import { isUuid } from '@/lib/favorites';
import { createNotification } from '@/lib/notifications';
import { badRequest, cleanText, isResponse, json, notFound, requireMember, throttle } from '@/lib/community/core';
import { initialStatus } from '@/lib/community/moderation';
import {
  COMMENT_MAX_LENGTH,
  MAX_COMMENT_DEPTH,
  commentSelect,
  refreshCommentCounts,
  serializeComments,
} from '@/lib/community/comments';

interface Context {
  params: Promise<{ id: string }>;
}

const SORTS = ['top', 'newest', 'oldest'] as const;
type Sort = (typeof SORTS)[number];

/**
 * GET /api/community/posts/[id]/comments
 *   ?sort=top|newest|oldest  (bình luận gốc; mặc định "top" = phù hợp nhất)
 *   ?parent_id=<id>          (trả lời trực tiếp của một bình luận, cũ trước)
 *   &limit=&cursor=<offset>
 * Mỗi bình luận kèm số trả lời trực tiếp; client tải tiếp từng nhánh khi bấm "Xem n phản hồi".
 */
export async function GET(request: Request, context: Context) {
  const { id } = await context.params;
  if (!isUuid(id)) return notFound('Không tìm thấy bài viết');
  const viewerId = await checkUser();

  const post = await prisma.post.findUnique({ where: { id }, select: { status: true, user_id: true } });
  if (!post || post.status === 'deleted' || (post.status !== 'published' && post.user_id !== viewerId)) {
    return notFound('Không tìm thấy bài viết');
  }

  const { searchParams } = new URL(request.url);
  const parentId = searchParams.get('parent_id');
  const limit = Math.min(50, Math.max(1, Number(searchParams.get('limit')) || (parentId ? 10 : 15)));
  const offset = Math.max(0, Number(searchParams.get('cursor')) || 0);
  const sortParam = searchParams.get('sort') as Sort | null;
  const sort: Sort = parentId ? 'oldest' : sortParam && SORTS.includes(sortParam) ? sortParam : 'top';

  // Bình luận của chính người xem đang chờ duyệt vẫn hiện cho họ
  const visible: Prisma.Post_CommentWhereInput = viewerId
    ? { OR: [{ status: 'published' }, { status: 'pending_review', user_id: viewerId }] }
    : { status: 'published' };

  const where: Prisma.Post_CommentWhereInput = {
    post_id: id,
    parent_id: isUuid(parentId) ? parentId : null,
    ...visible,
  };
  const orderBy: Prisma.Post_CommentOrderByWithRelationInput[] =
    sort === 'top'
      ? [{ likes_count: 'desc' }, { replies_count: 'desc' }, { created_at: 'asc' }]
      : sort === 'newest'
        ? [{ created_at: 'desc' }, { id: 'desc' }]
        : [{ created_at: 'asc' }, { id: 'asc' }];

  const [rows, total] = await Promise.all([
    prisma.post_Comment.findMany({ where, orderBy, skip: offset, take: limit + 1, select: commentSelect }),
    prisma.post_Comment.count({ where }),
  ]);
  const items = rows.slice(0, limit);

  return json({
    success: true,
    data: await serializeComments(items, viewerId),
    total,
    next_cursor: rows.length > limit ? String(offset + limit) : null,
  });
}

/** POST /api/community/posts/[id]/comments { content, parent_id? } — bình luận hoặc trả lời ở bất kỳ cấp nào. */
export async function POST(request: Request, context: Context) {
  const auth = await requireMember({ write: true });
  if (isResponse(auth)) return auth;
  const { userId } = auth;
  const { id } = await context.params;
  if (!isUuid(id)) return notFound('Không tìm thấy bài viết');

  const limited = throttle(userId, 'comment', 8, 60_000) || throttle(userId, 'comment-hour', 80, 3_600_000);
  if (limited) return limited;

  const body = await request.json().catch(() => null);
  const content = cleanText(body?.content, COMMENT_MAX_LENGTH);
  if (!content) return badRequest('Vui lòng nhập nội dung bình luận');

  const post = await prisma.post.findUnique({ where: { id }, select: { status: true, user_id: true } });
  if (!post || post.status !== 'published') return notFound('Không tìm thấy bài viết');

  let parentId: string | null = null;
  let depth = 0;
  let replyTarget: { user_id: string } | null = null;
  if (isUuid(body?.parent_id)) {
    const parent = await prisma.post_Comment.findFirst({
      where: { id: body.parent_id, post_id: id, status: 'published' },
      select: { id: true, parent_id: true, depth: true, user_id: true },
    });
    if (!parent) return badRequest('Bình luận được trả lời không còn tồn tại');
    replyTarget = parent;
    // Quá sâu → gắn làm anh em của bình luận cha (vẫn ghi "trả lời ai" qua reply_to của cha)
    if (parent.depth >= MAX_COMMENT_DEPTH && parent.parent_id) {
      parentId = parent.parent_id;
      depth = parent.depth;
    } else {
      parentId = parent.id;
      depth = parent.depth + 1;
    }
  }

  const moderation = await initialStatus(content);
  const created = await prisma.post_Comment.create({
    data: { post_id: id, user_id: userId, parent_id: parentId, depth, content, status: moderation.status },
    select: commentSelect,
  });

  if (moderation.status === 'published') {
    await refreshCommentCounts(id, [parentId]);
    const preview = content.length > 80 ? `${content.slice(0, 80)}…` : content;
    const name = created.user.username || 'Một người dùng';
    const notify = new Map<string, string>();
    if (replyTarget && replyTarget.user_id !== userId) notify.set(replyTarget.user_id, `${name} đã trả lời bình luận của bạn`);
    if (post.user_id !== userId && !notify.has(post.user_id)) notify.set(post.user_id, `${name} đã bình luận bài viết của bạn`);
    await Promise.all(
      [...notify].map(([target, title]) =>
        createNotification({ userId: target, title, content: preview, type: 'system', link: `/community/posts/${id}?comment=${created.id}` }),
      ),
    );
  }

  const [data] = await serializeComments([created], userId);
  return json(
    {
      success: true,
      data,
      pending_review: moderation.status === 'pending_review',
      message: moderation.status === 'pending_review' ? 'Bình luận đang chờ ban quản trị duyệt' : 'Đã gửi bình luận',
    },
    201,
  );
}
