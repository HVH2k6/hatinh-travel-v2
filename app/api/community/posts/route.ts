import prisma from '@/lib/prisma';
import { checkUser } from '@/lib/auth';
import { isUuid } from '@/lib/favorites';
import {
  badRequest,
  cleanText,
  extractHashtags,
  isResponse,
  json,
  requireMember,
  throttle,
  toLocale,
  unauthorized,
} from '@/lib/community/core';
import { FEED_TABS, listFeed, type FeedTab } from '@/lib/community/feed';
import { initialStatus } from '@/lib/community/moderation';
import { evaluateBadges } from '@/lib/community/rewards';
import { postInclude, sanitizeMedia, serializePosts, validateTags } from '@/lib/community/posts';
import { readPostContent } from '@/lib/community/html';

/**
 * GET /api/community/posts
 *   ?tab=latest|trending|following|featured|saved  (mặc định latest)
 *   &user_id=  &tag_type=attraction|specialty|culture|event&tag_id=  &hashtag=  &q=
 *   &locale=vi&limit=20&cursor=
 * Bảng tin cộng đồng: chỉ bài đang hiển thị. "trending" xếp theo tương tác trong 14 ngày gần nhất.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const tabParam = searchParams.get('tab') as FeedTab | null;
  const result = await listFeed({
    tab: tabParam && FEED_TABS.includes(tabParam) ? tabParam : 'latest',
    viewerId: await checkUser(),
    locale: toLocale(searchParams.get('locale')),
    limit: Math.min(50, Math.max(1, Number(searchParams.get('limit')) || 20)),
    cursor: searchParams.get('cursor'),
    userId: searchParams.get('user_id'),
    tagType: searchParams.get('tag_type'),
    tagId: searchParams.get('tag_id'),
    hashtag: searchParams.get('hashtag'),
    q: searchParams.get('q'),
  });
  if ('error' in result) return unauthorized();
  return json({ success: true, ...result });
}

/**
 * POST /api/community/posts
 * { title?, content_html? (TinyMCE) | content? (chữ thuần), media?: [{ url, width?, height? }] (chỉ ảnh),
 *   tags?: [{type, id}], location_name?, itinerary_id? }
 * Nội dung chứa từ khoá cấm → đăng ở trạng thái pending_review (chờ admin duyệt).
 */
export async function POST(request: Request) {
  const auth = await requireMember({ write: true });
  if (isResponse(auth)) return auth;
  const { userId } = auth;

  const limited = throttle(userId, 'post', 3, 60_000) || throttle(userId, 'post-hour', 20, 3_600_000);
  if (limited) return limited;

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return badRequest('Dữ liệu không hợp lệ');

  const { title, html, text: content } = readPostContent(body);
  const media = sanitizeMedia(body.media);
  if (!content && !title && media.length === 0) return badRequest('Bài viết cần có nội dung hoặc ảnh');

  const tags = await validateTags(body.tags);
  const locationName = cleanText(body.location_name, 120) || null;

  // Chỉ gắn được lịch trình của chính mình
  let itineraryId: string | null = null;
  if (isUuid(body.itinerary_id)) {
    const it = await prisma.itinerary.findFirst({ where: { id: body.itinerary_id, user_id: userId }, select: { id: true } });
    if (!it) return badRequest('Lịch trình không tồn tại hoặc không thuộc về bạn');
    itineraryId = it.id;
  }

  const moderation = await initialStatus(title || '', content, locationName || '');
  const post = await prisma.post.create({
    data: {
      user_id: userId,
      title,
      content,
      content_html: html,
      hashtags: extractHashtags(`${title || ''} ${content}`),
      location_name: locationName,
      itinerary_id: itineraryId,
      status: moderation.status,
      moderation_note: moderation.note,
      media: { create: media.map((m, i) => ({ ...m, position: i })) },
      tags: { create: tags },
    },
    include: postInclude,
  });

  const badges = moderation.status === 'published' ? await evaluateBadges(userId, ['post_count']) : [];
  const [data] = await serializePosts([post], userId, toLocale(body.locale ?? null));
  return json(
    {
      success: true,
      data,
      pending_review: moderation.status === 'pending_review',
      message: moderation.status === 'pending_review' ? 'Bài viết đang chờ ban quản trị duyệt' : 'Đã đăng bài viết',
      badges,
    },
    201,
  );
}
