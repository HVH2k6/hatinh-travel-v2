import prisma from '@/lib/prisma';
import { checkUser } from '@/lib/auth';
import { isUuid } from '@/lib/favorites';
import { authorSelect, json, makeCursor, notFound, readCursor } from '@/lib/community/core';

interface Context {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/community/users/[id]/connections?type=followers|following&cursor=&limit=
 * Danh sách người theo dõi / đang theo dõi, kèm cờ người xem có đang theo dõi từng người không.
 */
export async function GET(request: Request, context: Context) {
  const { id } = await context.params;
  if (!isUuid(id)) return notFound('Không tìm thấy người dùng');
  const viewerId = await checkUser();

  const { searchParams } = new URL(request.url);
  const type = searchParams.get('type') === 'following' ? 'following' : 'followers';
  const { limit, cursor } = readCursor(searchParams, 30, 100);

  const where =
    type === 'followers'
      ? { following_id: id, ...(cursor ? { created_at: { lt: cursor.created_at } } : {}) }
      : { follower_id: id, ...(cursor ? { created_at: { lt: cursor.created_at } } : {}) };

  const rows = await prisma.follow.findMany({
    where,
    orderBy: { created_at: 'desc' },
    take: limit + 1,
    select: {
      created_at: true,
      follower: { select: authorSelect },
      following: { select: authorSelect },
    },
  });
  const hasMore = rows.length > limit;
  const items = (hasMore ? rows.slice(0, limit) : rows).map((r) => ({
    user: type === 'followers' ? r.follower : r.following,
    since: r.created_at,
  }));

  const ids = items.map((i) => i.user.id);
  const viewerFollows = viewerId
    ? new Set(
        (await prisma.follow.findMany({ where: { follower_id: viewerId, following_id: { in: ids } }, select: { following_id: true } })).map(
          (f) => f.following_id,
        ),
      )
    : new Set<string>();

  const last = items[items.length - 1];
  return json({
    success: true,
    data: items.map((i) => ({ ...i.user, since: i.since, viewer_follows: viewerFollows.has(i.user.id), is_self: i.user.id === viewerId })),
    next_cursor: hasMore && last ? makeCursor({ created_at: last.since, id: last.user.id }) : null,
  });
}
