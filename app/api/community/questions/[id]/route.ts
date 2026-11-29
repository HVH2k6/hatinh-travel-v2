import prisma from '@/lib/prisma';
import { checkUser } from '@/lib/auth';
import { isUuid } from '@/lib/favorites';
import { createNotification } from '@/lib/notifications';
import { badRequest, forbidden, isResponse, json, notFound, requireMember, toLocale } from '@/lib/community/core';
import { getQuestionThread } from '@/lib/community/queries';

interface Context {
  params: Promise<{ id: string }>;
}

/** GET /api/community/questions/[id]?locale= — câu hỏi + toàn bộ câu trả lời (được chọn → hữu ích nhất → cũ trước). */
export async function GET(request: Request, context: Context) {
  const { id } = await context.params;
  const thread = await getQuestionThread(id, await checkUser(), toLocale(new URL(request.url).searchParams.get('locale')));
  if (!thread) return notFound('Không tìm thấy câu hỏi');
  return json({ success: true, data: thread });
}

/** PATCH /api/community/questions/[id] { accepted_answer_id: string | null } — người hỏi chọn câu trả lời hay nhất. */
export async function PATCH(request: Request, context: Context) {
  const auth = await requireMember({ write: true });
  if (isResponse(auth)) return auth;
  const { id } = await context.params;
  if (!isUuid(id)) return notFound('Không tìm thấy câu hỏi');

  const q = await prisma.question.findUnique({ where: { id }, select: { user_id: true, status: true, content: true } });
  if (!q || q.status === 'deleted') return notFound('Không tìm thấy câu hỏi');
  if (q.user_id !== auth.userId) return forbidden('Chỉ người đặt câu hỏi mới chọn được câu trả lời');

  const body = await request.json().catch(() => null);
  const acceptedId = body?.accepted_answer_id ?? null;
  if (acceptedId !== null) {
    if (!isUuid(acceptedId)) return badRequest('Câu trả lời không hợp lệ');
    const answer = await prisma.answer.findFirst({ where: { id: acceptedId, question_id: id, status: 'published' }, select: { user_id: true } });
    if (!answer) return notFound('Không tìm thấy câu trả lời');
    if (answer.user_id !== auth.userId) {
      await createNotification({
        userId: answer.user_id,
        title: 'Câu trả lời của bạn được chọn là hay nhất',
        content: q.content.length > 80 ? `${q.content.slice(0, 80)}…` : q.content,
        type: 'system',
        link: `/community/questions/${id}`,
      });
    }
  }

  await prisma.question.update({ where: { id }, data: { accepted_answer_id: acceptedId, updated_at: new Date() } });
  return json({ success: true, accepted_answer_id: acceptedId });
}

/** DELETE /api/community/questions/[id] — người hỏi xoá câu hỏi (xoá mềm). */
export async function DELETE(_request: Request, context: Context) {
  const auth = await requireMember();
  if (isResponse(auth)) return auth;
  const { id } = await context.params;
  if (!isUuid(id)) return notFound('Không tìm thấy câu hỏi');

  const q = await prisma.question.findUnique({ where: { id }, select: { user_id: true, status: true } });
  if (!q || q.status === 'deleted') return notFound('Không tìm thấy câu hỏi');
  if (q.user_id !== auth.userId) return forbidden();

  await prisma.question.update({ where: { id }, data: { status: 'deleted', updated_at: new Date() } });
  return json({ success: true, message: 'Đã xoá câu hỏi' });
}
