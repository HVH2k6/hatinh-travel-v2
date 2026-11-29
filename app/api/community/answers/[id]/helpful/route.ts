import prisma from '@/lib/prisma';
import { isUuid } from '@/lib/favorites';
import { badRequest, isResponse, json, notFound, requireMember, throttle } from '@/lib/community/core';

interface Context {
  params: Promise<{ id: string }>;
}

async function setHelpful(context: Context, on: boolean) {
  const auth = await requireMember({ write: on });
  if (isResponse(auth)) return auth;
  const { userId } = auth;
  const { id } = await context.params;
  if (!isUuid(id)) return notFound('Không tìm thấy câu trả lời');

  const limited = throttle(userId, 'helpful', 60, 60_000);
  if (limited) return limited;

  const answer = await prisma.answer.findUnique({ where: { id }, select: { status: true, user_id: true } });
  if (!answer || answer.status !== 'published') return notFound('Không tìm thấy câu trả lời');
  if (on && answer.user_id === userId) return badRequest('Không thể tự bình chọn câu trả lời của mình');

  const key = { answer_id_user_id: { answer_id: id, user_id: userId } };
  if (on) await prisma.answer_Helpful.upsert({ where: key, create: { answer_id: id, user_id: userId }, update: {} });
  else await prisma.answer_Helpful.deleteMany({ where: { answer_id: id, user_id: userId } });

  const count = await prisma.answer_Helpful.count({ where: { answer_id: id } });
  await prisma.answer.update({ where: { id }, data: { helpful_count: count } });
  return json({ success: true, marked_helpful: on, helpful_count: count });
}

// POST: đánh dấu câu trả lời hữu ích · DELETE: bỏ đánh dấu
export async function POST(_request: Request, context: Context) {
  return setHelpful(context, true);
}

export async function DELETE(_request: Request, context: Context) {
  return setHelpful(context, false);
}
