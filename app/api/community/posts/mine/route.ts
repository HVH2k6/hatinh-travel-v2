import prisma from '@/lib/prisma';
import { isResponse, json, makeCursor, olderThan, requireMember, toLocale } from '@/lib/community/core';
import { postInclude, serializePosts } from '@/lib/community/posts';

const VALID_STATUSES = ['published', 'pending_review', 'hidden'] as const;
type PostStatus = (typeof VALID_STATUSES)[number];

function decodeCursor(raw: string | null) {
  if (!raw) return null;
  try {
    const [ts, id] = Buffer.from(raw, 'base64url').toString('utf8').split('|');
    const d = new Date(ts);
    return !Number.isNaN(d.getTime()) && /^[0-9a-f-]{36}$/i.test(id) ? { created_at: d, id } : null;
  } catch {
    return null;
  }
}

/**
 * GET /api/community/posts/mine?status=published|pending_review|hidden&locale=vi&limit=12&cursor=
 * Danh sách bài viết của user hiện tại (tất cả trạng thái trừ deleted).
 * Trả về thêm counts (số lượng bài theo trạng thái) ở lần gọi đầu tiên.
 */
export async function GET(request: Request) {
  const auth = await requireMember();
  if (isResponse(auth)) return auth;
  const { userId } = auth;

  const { searchParams } = new URL(request.url);
  const statusParam = searchParams.get('status');
  const statusFilter = statusParam && (VALID_STATUSES as readonly string[]).includes(statusParam)
    ? (statusParam as PostStatus)
    : null;
  const limit = Math.min(20, Math.max(1, Number(searchParams.get('limit')) || 12));
  const cursor = decodeCursor(searchParams.get('cursor'));
  const locale = toLocale(searchParams.get('locale'));

  const statusWhere = statusFilter
    ? { status: statusFilter }
    : { status: { not: 'deleted' as const } };

  const [rows, publishedCount, pendingCount, hiddenCount] = await Promise.all([
    prisma.post.findMany({
      where: { AND: [{ user_id: userId, ...statusWhere }, olderThan(cursor)] },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      include: postInclude,
    }),
    !cursor ? prisma.post.count({ where: { user_id: userId, status: 'published' } }) : Promise.resolve(-1),
    !cursor ? prisma.post.count({ where: { user_id: userId, status: 'pending_review' } }) : Promise.resolve(-1),
    !cursor ? prisma.post.count({ where: { user_id: userId, status: 'hidden' } }) : Promise.resolve(-1),
  ]);

  const items = rows.slice(0, limit);
  const next_cursor = rows.length > limit ? makeCursor(items[items.length - 1]) : null;
  const data = await serializePosts(items, userId, locale);

  return json({
    success: true,
    data,
    next_cursor,
    ...(cursor === null ? { counts: { published: publishedCount, pending_review: pendingCount, hidden: hiddenCount } } : {}),
  });
}
