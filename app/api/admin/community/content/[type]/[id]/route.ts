import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { checkAdmin } from '@/lib/auth';
import { isUuid } from '@/lib/favorites';
import { createNotification } from '@/lib/notifications';
import { badRequest, forbidden, notFound } from '@/lib/admin/phase7';
import { refreshAnswerCount, refreshCommentCount } from '@/lib/community/moderation';
import { descendantIds } from '@/lib/community/comments';
import { evaluateBadges } from '@/lib/community/rewards';

interface Context {
  params: Promise<{ type: string; id: string }>;
}

const ACTIONS = ['approve', 'hide', 'delete', 'feature', 'unfeature'] as const;
type Action = (typeof ACTIONS)[number];

const LABEL: Record<string, string> = { post: 'Bài viết', comment: 'Bình luận', question: 'Câu hỏi', answer: 'Câu trả lời' };

/**
 * PATCH /api/admin/community/content/post|comment|question|answer/[id]
 *   { action: 'approve' | 'hide' | 'delete' | 'feature' | 'unfeature', note? }
 * - approve: hiển thị lại (bỏ qua các báo cáo đang chờ → dismissed)
 * - hide / delete: ẩn / xoá, báo cáo đang chờ → resolved, báo cho tác giả kèm lý do
 * - feature / unfeature: ghim bài viết lên tab "Nổi bật" (chỉ bài viết)
 */
export async function PATCH(request: Request, context: Context) {
  if (!(await checkAdmin())) return forbidden();
  const { type, id } = await context.params;
  if (!isUuid(id) || !LABEL[type]) return notFound();

  const body = await request.json().catch(() => ({}));
  const action = body.action as Action;
  if (!ACTIONS.includes(action)) return badRequest('Hành động không hợp lệ');
  if ((action === 'feature' || action === 'unfeature') && type !== 'post') return badRequest('Chỉ ghim được bài viết');
  const note = typeof body.note === 'string' ? body.note.trim().slice(0, 500) : '';

  const status = action === 'approve' ? 'published' : action === 'hide' ? 'hidden' : action === 'delete' ? 'deleted' : null;
  const now = new Date();

  let authorId: string;
  let link = '/community';
  if (type === 'post') {
    const row = await prisma.post.findUnique({ where: { id }, select: { user_id: true } });
    if (!row) return notFound();
    authorId = row.user_id;
    link = `/community/posts/${id}`;
    await prisma.post.update({
      where: { id },
      data: {
        ...(status ? { status, moderation_note: note || null } : {}),
        ...(action === 'feature' ? { is_featured: true } : action === 'unfeature' ? { is_featured: false } : {}),
        ...(action === 'approve' ? { reports_count: 0 } : {}),
        updated_at: now,
      },
    });
  } else if (type === 'comment') {
    const row = await prisma.post_Comment.findUnique({ where: { id }, select: { user_id: true, post_id: true, parent_id: true } });
    if (!row) return notFound();
    authorId = row.user_id;
    link = `/community/posts/${row.post_id}?comment=${id}`;
    await prisma.post_Comment.update({ where: { id }, data: { status: status!, ...(action === 'approve' ? { reports_count: 0 } : {}), updated_at: now } });
    // Ẩn / xoá bình luận thì ẩn / xoá luôn cả nhánh trả lời bên dưới (giống Facebook)
    if (status === 'hidden' || status === 'deleted') {
      const children = await descendantIds([id]);
      if (children.length) {
        await prisma.post_Comment.updateMany({ where: { id: { in: children }, status: { not: 'deleted' } }, data: { status, updated_at: now } });
      }
    }
    await refreshCommentCount(row.post_id, row.parent_id);
  } else if (type === 'question') {
    const row = await prisma.question.findUnique({ where: { id }, select: { user_id: true } });
    if (!row) return notFound();
    authorId = row.user_id;
    link = `/community/questions/${id}`;
    await prisma.question.update({ where: { id }, data: { status: status!, ...(action === 'approve' ? { reports_count: 0 } : {}), updated_at: now } });
  } else {
    const row = await prisma.answer.findUnique({ where: { id }, select: { user_id: true, question_id: true } });
    if (!row) return notFound();
    authorId = row.user_id;
    link = `/community/questions/${row.question_id}`;
    await prisma.answer.update({ where: { id }, data: { status: status!, ...(action === 'approve' ? { reports_count: 0 } : {}), updated_at: now } });
    if (status !== 'published') await prisma.question.updateMany({ where: { id: row.question_id, accepted_answer_id: id }, data: { accepted_answer_id: null } });
    await refreshAnswerCount(row.question_id);
  }

  // Đóng các báo cáo đang chờ của nội dung này
  if (status) {
    await prisma.content_Report.updateMany({
      where: { target_type: type as 'post' | 'comment' | 'question' | 'answer', target_id: id, status: 'pending' },
      data: { status: action === 'approve' ? 'dismissed' : 'resolved', admin_note: note || null, updated_at: now },
    });
  }

  if (action === 'hide' || action === 'delete') {
    await createNotification({
      userId: authorId,
      title: `${LABEL[type]} của bạn đã bị ${action === 'hide' ? 'ẩn' : 'gỡ'}`,
      content: `Nội dung vi phạm quy tắc cộng đồng.${note ? ` Lý do: ${note}` : ''}`,
      type: 'system',
      link,
    });
  } else if (action === 'approve') {
    // Nội dung chờ duyệt (vd. dính từ khoá) giờ được hiển thị → xét huy hiệu như lúc đăng bình thường
    if (type === 'post') await evaluateBadges(authorId, ['post_count']);
    if (type === 'answer') await evaluateBadges(authorId, ['answer_count']);
  }

  return NextResponse.json({ success: true, message: 'Đã cập nhật nội dung' });
}
