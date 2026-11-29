import prisma from '@/lib/prisma';
import { isUuid } from '@/lib/favorites';
import { authorSelect, json, notFound } from '@/lib/community/core';

interface Context {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/community/attractions/[id]/photos?limit=24&before=<ISO date>
 * "Ảnh từ du khách" trên trang địa điểm: ảnh trong bài viết gắn thẻ địa điểm + ảnh check-in, mới trước.
 */
export async function GET(request: Request, context: Context) {
  const { id } = await context.params;
  if (!isUuid(id)) return notFound('Không tìm thấy địa điểm');

  const { searchParams } = new URL(request.url);
  const limit = Math.min(60, Math.max(1, Number(searchParams.get('limit')) || 24));
  const beforeRaw = searchParams.get('before');
  const before = beforeRaw && !Number.isNaN(Date.parse(beforeRaw)) ? new Date(beforeRaw) : null;
  const dateFilter = before ? { lt: before } : undefined;

  const [media, checkins, total] = await Promise.all([
    prisma.post_Media.findMany({
      where: {
        type: 'image',
        ...(dateFilter ? { created_at: dateFilter } : {}),
        post: { status: 'published', tags: { some: { target_type: 'attraction', target_id: id } } },
      },
      orderBy: { created_at: 'desc' },
      take: limit,
      select: { id: true, url: true, width: true, height: true, created_at: true, post: { select: { id: true, user: { select: authorSelect } } } },
    }),
    prisma.check_In.findMany({
      where: { attraction_id: id, photo_url: { not: null }, ...(dateFilter ? { created_at: dateFilter } : {}), user: { status: { not: false } } },
      orderBy: { created_at: 'desc' },
      take: limit,
      select: { id: true, photo_url: true, created_at: true, user: { select: authorSelect } },
    }),
    Promise.all([
      prisma.post_Media.count({ where: { type: 'image', post: { status: 'published', tags: { some: { target_type: 'attraction', target_id: id } } } } }),
      prisma.check_In.count({ where: { attraction_id: id, photo_url: { not: null } } }),
    ]).then(([a, b]) => a + b),
  ]);

  const merged = [
    ...media.map((m) => ({ id: m.id, source: 'post' as const, url: m.url, width: m.width, height: m.height, created_at: m.created_at, author: m.post.user, post_id: m.post.id })),
    ...checkins.map((c) => ({ id: c.id, source: 'check_in' as const, url: c.photo_url!, width: null, height: null, created_at: c.created_at, author: c.user, post_id: null })),
  ]
    .sort((a, b) => b.created_at.getTime() - a.created_at.getTime())
    .slice(0, limit);

  const hasMore = media.length === limit || checkins.length === limit;
  return json({
    success: true,
    data: merged,
    total,
    next_before: hasMore && merged.length ? merged[merged.length - 1].created_at.toISOString() : null,
  });
}
