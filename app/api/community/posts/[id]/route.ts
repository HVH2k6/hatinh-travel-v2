import prisma from '@/lib/prisma';
import { checkUser } from '@/lib/auth';
import { isUuid } from '@/lib/favorites';
import {
  badRequest,
  cleanText,
  extractHashtags,
  forbidden,
  isResponse,
  json,
  notFound,
  requireMember,
  toLocale,
} from '@/lib/community/core';
import { initialStatus } from '@/lib/community/moderation';
import { postInclude, sanitizeMedia, serializePosts, validateTags } from '@/lib/community/posts';
import { readPostContent } from '@/lib/community/html';

interface Context {
  params: Promise<{ id: string }>;
}

// GET /api/community/posts/[id]?locale= — bài đang hiển thị; tác giả xem được cả bài đang chờ duyệt / bị ẩn
export async function GET(request: Request, context: Context) {
  const { id } = await context.params;
  if (!isUuid(id)) return notFound('Không tìm thấy bài viết');
  const viewerId = await checkUser();

  const post = await prisma.post.findUnique({ where: { id }, include: postInclude });
  if (!post || post.status === 'deleted' || (post.status !== 'published' && post.user_id !== viewerId)) {
    return notFound('Không tìm thấy bài viết');
  }
  const locale = toLocale(new URL(request.url).searchParams.get('locale'));
  const [data] = await serializePosts([post], viewerId, locale);
  return json({ success: true, data });
}

// PATCH /api/community/posts/[id] — tác giả sửa nội dung / ảnh / thẻ (kiểm tra lại từ khoá cấm)
export async function PATCH(request: Request, context: Context) {
  const auth = await requireMember({ write: true });
  if (isResponse(auth)) return auth;
  const { id } = await context.params;
  if (!isUuid(id)) return notFound('Không tìm thấy bài viết');

  const post = await prisma.post.findUnique({
    where: { id },
    select: { user_id: true, status: true, title: true, content: true, content_html: true, location_name: true, itinerary_id: true },
  });
  if (!post || post.status === 'deleted') return notFound('Không tìm thấy bài viết');
  if (post.user_id !== auth.userId) return forbidden();
  // Bài admin đã ẩn không cho tác giả tự sửa để "lách" kiểm duyệt
  if (post.status === 'hidden') return forbidden('Bài viết đã bị ẩn bởi ban quản trị');

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return badRequest('Dữ liệu không hợp lệ');

  // Chỉ thay phần được gửi lên; tiêu đề / nội dung đọc cùng lúc (TinyMCE gửi cả hai)
  const changedContent = body.content_html !== undefined || body.content !== undefined || body.title !== undefined;
  const parsed = changedContent ? readPostContent(body) : null;
  const title = parsed ? parsed.title : post.title;
  const content = parsed ? parsed.text : post.content;
  const contentHtml = parsed ? parsed.html : post.content_html;
  const locationName = body.location_name !== undefined ? cleanText(body.location_name, 120) || null : post.location_name;
  const media = body.media !== undefined ? sanitizeMedia(body.media) : null;
  const tags = body.tags !== undefined ? await validateTags(body.tags) : null;
  if (!content && !title && media && media.length === 0) return badRequest('Bài viết cần có nội dung hoặc ảnh');

  let itineraryId = post.itinerary_id;
  if (body.itinerary_id !== undefined) {
    itineraryId = null;
    if (isUuid(body.itinerary_id)) {
      const it = await prisma.itinerary.findFirst({ where: { id: body.itinerary_id, user_id: auth.userId }, select: { id: true } });
      if (!it) return badRequest('Lịch trình không tồn tại hoặc không thuộc về bạn');
      itineraryId = it.id;
    }
  }

  const moderation = await initialStatus(title || '', content, locationName || '');
  // Đang chờ duyệt vì bị báo cáo thì giữ nguyên chờ duyệt dù nội dung mới sạch
  const status = post.status === 'pending_review' ? 'pending_review' : moderation.status;

  const updated = await prisma.$transaction(async (tx) => {
    if (media) {
      await tx.post_Media.deleteMany({ where: { post_id: id } });
      if (media.length) await tx.post_Media.createMany({ data: media.map((m, i) => ({ ...m, post_id: id, position: i })) });
    }
    if (tags) {
      await tx.post_Tag.deleteMany({ where: { post_id: id } });
      if (tags.length) await tx.post_Tag.createMany({ data: tags.map((t) => ({ ...t, post_id: id })) });
    }
    return tx.post.update({
      where: { id },
      data: {
        title,
        content,
        content_html: contentHtml,
        hashtags: extractHashtags(`${title || ''} ${content}`),
        location_name: locationName,
        itinerary_id: itineraryId,
        status,
        moderation_note: moderation.note ?? undefined,
        updated_at: new Date(),
      },
      include: postInclude,
    });
  });

  const [data] = await serializePosts([updated], auth.userId, toLocale(body.locale ?? null));
  return json({ success: true, data, pending_review: status === 'pending_review' });
}

// DELETE /api/community/posts/[id] — tác giả xoá (xoá mềm)
export async function DELETE(_request: Request, context: Context) {
  const auth = await requireMember();
  if (isResponse(auth)) return auth;
  const { id } = await context.params;
  if (!isUuid(id)) return notFound('Không tìm thấy bài viết');

  const post = await prisma.post.findUnique({ where: { id }, select: { user_id: true, status: true } });
  if (!post || post.status === 'deleted') return notFound('Không tìm thấy bài viết');
  if (post.user_id !== auth.userId) return forbidden();

  await prisma.post.update({ where: { id }, data: { status: 'deleted', updated_at: new Date() } });
  return json({ success: true, message: 'Đã xoá bài viết' });
}
