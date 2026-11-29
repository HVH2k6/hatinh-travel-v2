import { cache } from 'react';
import prisma from '@/lib/prisma';
import { isUuid } from '@/lib/favorites';
import { authorSelect, pickLocalized } from '@/lib/community/core';
import { postInclude, serializePosts, type PostDTO } from '@/lib/community/posts';
import { answerDTO, answerOrder, answerSelect, helpfulSet, sortAccepted } from '@/lib/community/qa';

/** Truy vấn dùng chung cho API và trang (server component) của cộng đồng. */

/** Một bài viết: đang hiển thị, hoặc của chính người xem (kể cả chờ duyệt / bị ẩn). */
export const getPostForViewer = cache(async (id: string, viewerId: string | null, locale: string): Promise<PostDTO | null> => {
  if (!isUuid(id)) return null;
  const post = await prisma.post.findUnique({ where: { id }, include: postInclude });
  if (!post || post.status === 'deleted' || (post.status !== 'published' && post.user_id !== viewerId)) return null;
  const [data] = await serializePosts([post], viewerId, locale);
  return data;
});

export type PublicProfile = NonNullable<Awaited<ReturnType<typeof getPublicProfile>>>;

/** Trang cá nhân công khai: không lộ email / SĐT. */
export const getPublicProfile = cache(async (id: string, viewerId: string | null, locale: string) => {
  if (!isUuid(id)) return null;
  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      username: true,
      avatar: true,
      description: true,
      status: true,
      createdAt: true,
      guide_profile: { select: { slug: true, is_active: true } },
      user_badges: {
        orderBy: { awarded_at: 'desc' },
        select: { awarded_at: true, badge: { select: { code: true, name: true, description: true, icon: true } } },
      },
    },
  });
  if (!user || user.status === false) return null;

  const [posts, followers, following, checkins, places, isFollowing, followsViewer] = await Promise.all([
    prisma.post.count({ where: { user_id: id, status: 'published' } }),
    prisma.follow.count({ where: { following_id: id } }),
    prisma.follow.count({ where: { follower_id: id } }),
    prisma.check_In.count({ where: { user_id: id } }),
    prisma.check_In.findMany({ where: { user_id: id }, distinct: ['attraction_id'], select: { attraction_id: true } }).then((r) => r.length),
    viewerId && viewerId !== id
      ? prisma.follow.findUnique({ where: { follower_id_following_id: { follower_id: viewerId, following_id: id } } }).then(Boolean)
      : false,
    viewerId && viewerId !== id
      ? prisma.follow.findUnique({ where: { follower_id_following_id: { follower_id: id, following_id: viewerId } } }).then(Boolean)
      : false,
  ]);

  return {
    id: user.id,
    username: user.username,
    avatar: user.avatar,
    bio: user.description,
    joined_at: user.createdAt,
    guide_slug: user.guide_profile?.is_active ? user.guide_profile.slug : null,
    stats: { posts, followers, following, checkins, places },
    badges: user.user_badges.map((ub) => ({
      code: ub.badge.code,
      name: pickLocalized(ub.badge.name, locale),
      description: pickLocalized(ub.badge.description, locale),
      icon: ub.badge.icon,
      awarded_at: ub.awarded_at,
    })),
    viewer: { is_self: viewerId === id, is_following: isFollowing, follows_you: followsViewer },
  };
});

export type QuestionThread = NonNullable<Awaited<ReturnType<typeof getQuestionThread>>>;

/** Câu hỏi + toàn bộ câu trả lời + tên / link của địa điểm / dịch vụ được hỏi. */
export const getQuestionThread = cache(async (id: string, viewerId: string | null, locale: string) => {
  if (!isUuid(id)) return null;
  const q = await prisma.question.findUnique({
    where: { id },
    include: {
      user: { select: authorSelect },
      answers: { where: { status: 'published' }, orderBy: answerOrder, take: 200, select: answerSelect },
    },
  });
  if (!q || q.status === 'deleted' || (q.status !== 'published' && q.user_id !== viewerId)) return null;

  let target: { name: string; href: string } | null = null;
  if (q.target_type === 'attraction') {
    const a = await prisma.tourist_Attraction.findUnique({
      where: { id: q.target_id },
      select: { translations: { where: { language_code: { in: [locale, 'vi'] } }, select: { language_code: true, name: true, slug: true } } },
    });
    const tr = a?.translations.find((t) => t.language_code === locale) || a?.translations[0];
    if (tr) target = { name: tr.name, href: `/tourist-attractions/${tr.slug}` };
  } else {
    const s = await prisma.service_Provider.findUnique({
      where: { id: q.target_id },
      select: { id: true, translations: { where: { language_code: { in: [locale, 'vi'] } }, select: { language_code: true, name: true, slug: true } } },
    });
    const tr = s?.translations.find((t) => t.language_code === locale) || s?.translations[0];
    if (s && tr) target = { name: tr.name, href: `/services/${tr.slug || s.id}` };
  }

  const helpful = await helpfulSet(viewerId, q.answers.map((a) => a.id));
  return {
    id: q.id,
    target_type: q.target_type,
    target_id: q.target_id,
    target,
    content: q.content,
    status: q.status,
    answers_count: q.answers_count,
    accepted_answer_id: q.accepted_answer_id,
    created_at: q.created_at,
    author: q.user,
    answers: sortAccepted(q.answers, q.accepted_answer_id).map((a) => answerDTO(a, viewerId, helpful, q.accepted_answer_id)),
    viewer: { is_author: q.user_id === viewerId },
  };
});

/** Lịch trình của tôi (để gắn vào bài viết). */
export async function getMyItineraryOptions(userId: string) {
  return prisma.itinerary.findMany({
    where: { user_id: userId },
    orderBy: { updated_at: 'desc' },
    take: 50,
    select: { id: true, title: true, total_days: true },
  });
}
