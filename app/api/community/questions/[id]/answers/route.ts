import prisma from '@/lib/prisma';
import { isUuid } from '@/lib/favorites';
import { createNotification } from '@/lib/notifications';
import { badRequest, cleanText, isResponse, json, notFound, requireMember, throttle } from '@/lib/community/core';
import { initialStatus, refreshAnswerCount } from '@/lib/community/moderation';
import { evaluateBadges } from '@/lib/community/rewards';
import { ANSWER_MAX_LENGTH, answerDTO, answerSelect } from '@/lib/community/qa';

interface Context {
  params: Promise<{ id: string }>;
}

/** POST /api/community/questions/[id]/answers { content } — trả lời câu hỏi, báo cho người hỏi. */
export async function POST(request: Request, context: Context) {
  const auth = await requireMember({ write: true });
  if (isResponse(auth)) return auth;
  const { userId } = auth;
  const { id } = await context.params;
  if (!isUuid(id)) return notFound('Không tìm thấy câu hỏi');

  const limited = throttle(userId, 'answer', 5, 60_000) || throttle(userId, 'answer-hour', 40, 3_600_000);
  if (limited) return limited;

  const body = await request.json().catch(() => null);
  const content = cleanText(body?.content, ANSWER_MAX_LENGTH);
  if (content.length < 2) return badRequest('Vui lòng nhập câu trả lời');

  const question = await prisma.question.findUnique({ where: { id }, select: { status: true, user_id: true, content: true } });
  if (!question || question.status !== 'published') return notFound('Không tìm thấy câu hỏi');

  const moderation = await initialStatus(content);
  const answer = await prisma.answer.create({
    data: { question_id: id, user_id: userId, content, status: moderation.status },
    select: answerSelect,
  });

  let badges: Awaited<ReturnType<typeof evaluateBadges>> = [];
  if (moderation.status === 'published') {
    await refreshAnswerCount(id);
    badges = await evaluateBadges(userId, ['answer_count']);
    if (question.user_id !== userId) {
      await createNotification({
        userId: question.user_id,
        title: `${answer.user.username || 'Một người dùng'} đã trả lời câu hỏi của bạn`,
        content: content.length > 80 ? `${content.slice(0, 80)}…` : content,
        type: 'system',
        link: `/community/questions/${id}`,
      });
    }
  }

  return json(
    {
      success: true,
      data: answerDTO(answer, userId, new Set(), null),
      pending_review: moderation.status === 'pending_review',
      message: moderation.status === 'pending_review' ? 'Câu trả lời đang chờ ban quản trị duyệt' : 'Đã gửi câu trả lời',
      badges,
    },
    201,
  );
}
