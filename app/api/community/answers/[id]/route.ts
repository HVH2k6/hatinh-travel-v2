import prisma from '@/lib/prisma';
import { isUuid } from '@/lib/favorites';
import { forbidden, isResponse, json, notFound, requireMember } from '@/lib/community/core';
import { refreshAnswerCount } from '@/lib/community/moderation';

interface Context {
  params: Promise<{ id: string }>;
}

/** DELETE /api/community/answers/[id] — người trả lời xoá câu trả lời (xoá mềm). */
export async function DELETE(_request: Request, context: Context) {
  const auth = await requireMember();
  if (isResponse(auth)) return auth;
  const { id } = await context.params;
  if (!isUuid(id)) return notFound('Không tìm thấy câu trả lời');

  const answer = await prisma.answer.findUnique({ where: { id }, select: { user_id: true, status: true, question_id: true } });
  if (!answer || answer.status === 'deleted') return notFound('Không tìm thấy câu trả lời');
  if (answer.user_id !== auth.userId) return forbidden();

  await prisma.answer.update({ where: { id }, data: { status: 'deleted', updated_at: new Date() } });
  // Bỏ chọn nếu đây là câu trả lời được chọn
  await prisma.question.updateMany({ where: { id: answer.question_id, accepted_answer_id: id }, data: { accepted_answer_id: null } });
  await refreshAnswerCount(answer.question_id);
  return json({ success: true, message: 'Đã xoá câu trả lời' });
}
