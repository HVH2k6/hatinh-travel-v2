import prisma from '@/lib/prisma';
import { Prisma } from '@prisma/client';
import { favoriteTargetExists, isUuid, loadTargetCards, type TargetRef } from '@/lib/favorites';
import { authorSelect, type Author } from '@/lib/community/core';

export const TAG_TYPES = ['attraction', 'specialty', 'culture', 'event'] as const;
export type TagType = (typeof TAG_TYPES)[number];

export const MAX_MEDIA = 10;
export const MAX_TAGS = 5;
export const POST_MAX_LENGTH = 5000;
export const TITLE_MAX_LENGTH = 150;

/** Cảm xúc kiểu Facebook. Thứ tự = thứ tự hiện trên thanh chọn cảm xúc. */
export const REACTIONS = ['like', 'love', 'haha', 'wow', 'sad', 'angry'] as const;
export type Reaction = (typeof REACTIONS)[number];
export const isReaction = (v: unknown): v is Reaction => typeof v === 'string' && (REACTIONS as readonly string[]).includes(v);

export const postInclude = {
  user: { select: authorSelect },
  media: { orderBy: { position: 'asc' } },
  tags: { select: { target_type: true, target_id: true } },
  itinerary: { select: { id: true, title: true, share_token: true, total_days: true, is_public: true } },
} satisfies Prisma.PostInclude;

export type PostRow = Prisma.PostGetPayload<{ include: typeof postInclude }>;

export interface TagCard {
  type: TagType;
  id: string;
  title: string;
  href: string;
  image: string | null;
}

export interface PostDTO {
  id: string;
  title: string | null;
  content: string;
  /** HTML đã lọc an toàn; null → hiển thị `content` dạng chữ thuần (bài cũ) */
  content_html: string | null;
  hashtags: string[];
  location_name: string | null;
  status: string;
  is_featured: boolean;
  likes_count: number;
  comments_count: number;
  saves_count: number;
  created_at: Date;
  updated_at: Date;
  author: Author;
  media: { id: string; type: string; url: string; thumbnail: string | null; width: number | null; height: number | null; duration: number | null }[];
  tags: TagCard[];
  itinerary: { id: string; title: string; share_token: string; total_days: number } | null;
  /** Tối đa 3 cảm xúc nhiều nhất (hiện cụm biểu tượng cạnh tổng số) */
  top_reactions: Reaction[];
  viewer: { liked: boolean; reaction: Reaction | null; saved: boolean; is_author: boolean };
}

/** Kiểm tra danh sách thẻ người dùng gửi lên, chỉ giữ những đối tượng có thật & đang hiển thị. */
export async function validateTags(input: unknown): Promise<{ target_type: TagType; target_id: string }[]> {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const wanted = input
    .filter((t): t is { type: string; id: string } => !!t && typeof t === 'object' && TAG_TYPES.includes((t as { type: TagType }).type) && isUuid((t as { id: string }).id))
    .filter((t) => {
      const k = `${t.type}:${t.id}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, MAX_TAGS);

  const checks = await Promise.all(
    wanted.map(async (t) => {
      if (t.type === 'event') {
        return !!(await prisma.event.findFirst({ where: { id: t.id, is_active: true }, select: { id: true } }));
      }
      return favoriteTargetExists(t.type as TargetRef['type'], t.id);
    }),
  );
  return wanted.filter((_, i) => checks[i]).map((t) => ({ target_type: t.type as TagType, target_id: t.id }));
}

/** Tên + link + ảnh của các đối tượng được gắn thẻ, theo ngôn ngữ. */
export async function loadTagCards(locale: string, tags: { target_type: string; target_id: string }[]): Promise<Map<string, TagCard>> {
  const out = new Map<string, TagCard>();
  const favRefs = tags.filter((t) => t.target_type !== 'event').map((t) => ({ type: t.target_type as TargetRef['type'], id: t.target_id }));
  const eventIds = [...new Set(tags.filter((t) => t.target_type === 'event').map((t) => t.target_id))];

  const [cards, events] = await Promise.all([
    favRefs.length ? loadTargetCards(locale, favRefs) : Promise.resolve(new Map()),
    eventIds.length
      ? prisma.event.findMany({
          where: { id: { in: eventIds } },
          select: { id: true, slug: true, image_url: true, translations: { where: { language_code: { in: [locale, 'vi'] } }, select: { language_code: true, name: true } } },
        })
      : Promise.resolve([]),
  ]);

  for (const [key, c] of cards) out.set(key, { type: c.type as TagType, id: c.id, title: c.title, href: c.href, image: c.image });
  for (const e of events) {
    const tr = e.translations.find((t) => t.language_code === locale) || e.translations[0];
    out.set(`event:${e.id}`, { type: 'event', id: e.id, title: tr?.name || e.slug, href: `/events/${e.slug}`, image: e.image_url });
  }
  return out;
}

/** Cảm xúc người xem đã thả + bài đã lưu trong danh sách. */
async function viewerFlags(viewerId: string | null, postIds: string[]) {
  if (!viewerId || postIds.length === 0) return { reactions: new Map<string, Reaction>(), saved: new Set<string>() };
  const [likes, saves] = await Promise.all([
    prisma.post_Like.findMany({ where: { user_id: viewerId, post_id: { in: postIds } }, select: { post_id: true, reaction: true } }),
    prisma.post_Save.findMany({ where: { user_id: viewerId, post_id: { in: postIds } }, select: { post_id: true } }),
  ]);
  return {
    reactions: new Map(likes.map((l) => [l.post_id, isReaction(l.reaction) ? l.reaction : 'like'])),
    saved: new Set(saves.map((s) => s.post_id)),
  };
}

/** 3 cảm xúc nhiều nhất của từng bài (cụm biểu tượng cạnh tổng số, giống Facebook). */
export async function topReactions(postIds: string[]) {
  const out = new Map<string, Reaction[]>();
  if (postIds.length === 0) return out;
  const groups = await prisma.post_Like.groupBy({ by: ['post_id', 'reaction'], where: { post_id: { in: postIds } }, _count: true });
  const byPost = new Map<string, { reaction: Reaction; n: number }[]>();
  for (const g of groups) {
    if (!isReaction(g.reaction)) continue;
    byPost.set(g.post_id, [...(byPost.get(g.post_id) || []), { reaction: g.reaction, n: g._count }]);
  }
  for (const [id, list] of byPost) out.set(id, list.sort((a, b) => b.n - a.n).slice(0, 3).map((x) => x.reaction));
  return out;
}

/** Chuyển dữ liệu Prisma → dữ liệu trả cho client (kèm thẻ đã dịch, cảm xúc, cờ của người xem). */
export async function serializePosts(rows: PostRow[], viewerId: string | null, locale: string): Promise<PostDTO[]> {
  const ids = rows.map((r) => r.id);
  const [cards, flags, tops] = await Promise.all([loadTagCards(locale, rows.flatMap((r) => r.tags)), viewerFlags(viewerId, ids), topReactions(ids)]);

  return rows.map((r) => {
    const reaction = flags.reactions.get(r.id) ?? null;
    return {
      id: r.id,
      title: r.title,
      content: r.content,
      content_html: r.content_html,
      hashtags: r.hashtags,
      location_name: r.location_name,
      status: r.status,
      is_featured: r.is_featured,
      likes_count: r.likes_count,
      comments_count: r.comments_count,
      saves_count: r.saves_count,
      created_at: r.created_at,
      updated_at: r.updated_at,
      author: r.user,
      media: r.media
        .filter((m) => m.type === 'image')
        .map((m) => ({ id: m.id, type: m.type, url: m.url, thumbnail: m.thumbnail, width: m.width, height: m.height, duration: m.duration })),
      tags: r.tags.map((t) => cards.get(`${t.target_type}:${t.target_id}`)).filter((c): c is TagCard => !!c),
      // Lịch trình riêng tư của người khác không lộ ra qua bài viết
      itinerary:
        r.itinerary && (r.itinerary.is_public || r.user_id === viewerId)
          ? { id: r.itinerary.id, title: r.itinerary.title, share_token: r.itinerary.share_token, total_days: r.itinerary.total_days }
          : null,
      top_reactions: tops.get(r.id) ?? [],
      viewer: { liked: !!reaction, reaction, saved: flags.saved.has(r.id), is_author: r.user_id === viewerId },
    };
  });
}

export interface MediaInput {
  type: 'image';
  url: string;
  width?: number | null;
  height?: number | null;
}

/** Host của Supabase Storage dự án (ảnh dự phòng khi tải lên TikTok lỗi). */
const supabaseHost = (() => {
  try {
    return new URL((process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim().replace(/^["']|["']$/g, '')).hostname;
  } catch {
    return '';
  }
})();

/**
 * Host ảnh được chấp nhận: CDN TikTok (tải lên qua dịch vụ ảnh TikTok), Supabase của dự án,
 * và các host thêm trong COMMUNITY_MEDIA_HOSTS (phân tách bằng dấu phẩy).
 */
const MEDIA_HOST_SUFFIXES = [
  'tiktokcdn.com',
  'tiktokcdn-us.com',
  'tiktokcdn-eu.com',
  'ibyteimg.com',
  'byteimg.com',
  ...(process.env.COMMUNITY_MEDIA_HOSTS || process.env.NEXT_PUBLIC_COMMUNITY_MEDIA_HOSTS || '')
    .split(',')
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean),
];

export function isAllowedMediaUrl(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 2000) return false;
  try {
    const u = new URL(value);
    if (u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    if (supabaseHost && host === supabaseHost) return true;
    return MEDIA_HOST_SUFFIXES.some((s) => host === s || host.endsWith(`.${s}`));
  } catch {
    return false;
  }
}

/** Chỉ nhận ảnh (không nhận video) từ các host được phép, tối đa MAX_MEDIA. */
export function sanitizeMedia(input: unknown): MediaInput[] {
  if (!Array.isArray(input)) return [];
  const num = (v: unknown) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Math.round(Number(v)) : null);
  return input
    .map((m): MediaInput | null => {
      if (!m || typeof m !== 'object') return null;
      const r = m as Record<string, unknown>;
      if (r.type && r.type !== 'image') return null;
      if (!isAllowedMediaUrl(r.url)) return null;
      return { type: 'image', url: r.url, width: num(r.width), height: num(r.height) };
    })
    .filter((m): m is MediaInput => !!m)
    .slice(0, MAX_MEDIA);
}
