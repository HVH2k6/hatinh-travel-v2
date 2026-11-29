import { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';
import { isUuid } from '@/lib/favorites';
import { makeCursor, olderThan } from '@/lib/community/core';
import { TAG_TYPES, postInclude, serializePosts, type PostDTO, type TagType } from '@/lib/community/posts';

/** Bảng tin cộng đồng — dùng chung cho API /api/community/posts, /api/community/saved và trang /community. */

export const FEED_TABS = ['latest', 'trending', 'following', 'featured', 'saved'] as const;
export type FeedTab = (typeof FEED_TABS)[number];

const TRENDING_DAYS = 14;

export interface FeedQuery {
  tab: FeedTab;
  viewerId: string | null;
  locale: string;
  limit: number;
  cursor: string | null;
  userId?: string | null;
  tagType?: string | null;
  tagId?: string | null;
  hashtag?: string | null;
  q?: string | null;
}

export type FeedResult = { data: PostDTO[]; next_cursor: string | null } | { error: 'unauthorized' };

function decodeCursor(raw: string | null) {
  if (!raw) return null;
  try {
    const [ts, id] = Buffer.from(raw, 'base64url').toString('utf8').split('|');
    const d = new Date(ts);
    return !Number.isNaN(d.getTime()) && isUuid(id) ? { created_at: d, id } : null;
  } catch {
    return null;
  }
}

export async function listFeed(query: FeedQuery): Promise<FeedResult> {
  const { tab, viewerId, locale, limit } = query;

  if (tab === 'saved') {
    if (!viewerId) return { error: 'unauthorized' };
    const cursor = decodeCursor(query.cursor);
    const saves = await prisma.post_Save.findMany({
      where: { user_id: viewerId, post: { status: 'published' }, ...(cursor ? { created_at: { lt: cursor.created_at } } : {}) },
      orderBy: { created_at: 'desc' },
      take: limit + 1,
      select: { created_at: true, post: { include: postInclude } },
    });
    const items = saves.slice(0, limit);
    const last = items[items.length - 1];
    return {
      data: await serializePosts(items.map((s) => s.post), viewerId, locale),
      next_cursor: saves.length > limit && last ? makeCursor({ created_at: last.created_at, id: last.post.id }) : null,
    };
  }

  const where: Prisma.PostWhereInput = { status: 'published' };
  if (isUuid(query.userId)) where.user_id = query.userId;
  if (query.tagType && TAG_TYPES.includes(query.tagType as TagType) && isUuid(query.tagId)) {
    where.tags = { some: { target_type: query.tagType as TagType, target_id: query.tagId } };
  }
  const hashtag = query.hashtag?.replace(/^#/, '').toLowerCase();
  if (hashtag) where.hashtags = { has: hashtag };
  if (query.q?.trim()) where.content = { contains: query.q.trim().slice(0, 100), mode: 'insensitive' };
  if (tab === 'following') {
    if (!viewerId) return { error: 'unauthorized' };
    where.user = { followers: { some: { follower_id: viewerId } } };
  }
  if (tab === 'featured') where.is_featured = true;

  if (tab === 'trending') {
    // Điểm = thích×2 + bình luận×3 + lưu×2, giảm dần theo tuổi bài. Con trỏ = số trang.
    const page = Math.max(0, Number(query.cursor) || 0);
    const since = new Date(Date.now() - TRENDING_DAYS * 86_400_000);
    const candidates = await prisma.post.findMany({
      where: { ...where, created_at: { gte: since } },
      select: { id: true, likes_count: true, comments_count: true, saves_count: true, created_at: true },
      take: 500,
    });
    const now = Date.now();
    const ranked = candidates
      .map((p) => ({
        id: p.id,
        score: (p.likes_count * 2 + p.comments_count * 3 + p.saves_count * 2 + 1) / Math.pow((now - p.created_at.getTime()) / 3_600_000 + 2, 1.2),
      }))
      .sort((a, b) => b.score - a.score);
    const ids = ranked.slice(page * limit, page * limit + limit).map((r) => r.id);
    const rows = await prisma.post.findMany({ where: { id: { in: ids } }, include: postInclude });
    const ordered = ids.map((id) => rows.find((r) => r.id === id)).filter((r): r is NonNullable<typeof r> => !!r);
    return { data: await serializePosts(ordered, viewerId, locale), next_cursor: ranked.length > (page + 1) * limit ? String(page + 1) : null };
  }

  const cursor = decodeCursor(query.cursor);
  const rows = await prisma.post.findMany({
    where: { AND: [where, olderThan(cursor)] },
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    take: limit + 1,
    include: postInclude,
  });
  const items = rows.slice(0, limit);
  return {
    data: await serializePosts(items, viewerId, locale),
    next_cursor: rows.length > limit ? makeCursor(items[items.length - 1]) : null,
  };
}

/** Hashtag được dùng nhiều nhất trong 14 ngày gần đây (cột bên bảng tin). */
export async function trendingHashtags(limit = 8) {
  const since = new Date(Date.now() - TRENDING_DAYS * 86_400_000);
  const rows = await prisma.post.findMany({
    where: { status: 'published', created_at: { gte: since }, hashtags: { isEmpty: false } },
    select: { hashtags: true },
    take: 1000,
    orderBy: { created_at: 'desc' },
  });
  const counts = new Map<string, number>();
  for (const r of rows) for (const h of r.hashtags) counts.set(h, (counts.get(h) || 0) + 1);
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([tag, count]) => ({ tag, count }));
}
