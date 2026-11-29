import { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';
import { checkUser } from '@/lib/auth';
import { isUuid } from '@/lib/favorites';
import {
  authorSelect,
  badRequest,
  cleanText,
  isResponse,
  json,
  notFound,
  olderThan,
  pageOf,
  readCursor,
  requireMember,
  throttle,
} from '@/lib/community/core';
import { initialStatus } from '@/lib/community/moderation';
import {
  QUESTION_MAX_LENGTH,
  QUESTION_TARGETS,
  answerDTO,
  answerOrder,
  answerSelect,
  helpfulSet,
  questionTargetExists,
  type QuestionTarget,
} from '@/lib/community/qa';

/**
 * GET /api/community/questions?target_type=attraction|service&target_id=&filter=all|unanswered&cursor=&limit=
 * Câu hỏi trên một trang địa điểm / dịch vụ (mới trước), mỗi câu kèm câu trả lời nổi bật nhất.
 * Không truyền target → các câu hỏi mới nhất toàn site (dùng cho trang cộng đồng).
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const viewerId = await checkUser();
  const { limit, cursor } = readCursor(searchParams, 10, 50);

  const where: Prisma.QuestionWhereInput = { status: 'published' };
  const targetType = searchParams.get('target_type') as QuestionTarget | null;
  const targetId = searchParams.get('target_id');
  if (targetType && QUESTION_TARGETS.includes(targetType) && isUuid(targetId)) {
    where.target_type = targetType;
    where.target_id = targetId;
  }
  if (searchParams.get('filter') === 'unanswered') where.answers_count = 0;

  const rows = await prisma.question.findMany({
    where: { AND: [where, olderThan(cursor)] },
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    take: limit + 1,
    include: {
      user: { select: authorSelect },
      answers: { where: { status: 'published' }, orderBy: answerOrder, take: 1, select: answerSelect },
    },
  });
  const { items, next_cursor } = pageOf(rows, limit);

  // Câu trả lời được chọn luôn là câu nổi bật (nếu còn hiển thị)
  const acceptedIds = items.map((q) => q.accepted_answer_id).filter((v): v is string => !!v);
  const accepted = acceptedIds.length
    ? await prisma.answer.findMany({ where: { id: { in: acceptedIds }, status: 'published' }, select: answerSelect })
    : [];
  const top = items.map((q) => accepted.find((a) => a.id === q.accepted_answer_id) ?? q.answers[0] ?? null);
  const helpful = await helpfulSet(viewerId, top.filter((a): a is NonNullable<typeof a> => !!a).map((a) => a.id));

  return json({
    success: true,
    data: items.map((q, i) => ({
      id: q.id,
      target_type: q.target_type,
      target_id: q.target_id,
      content: q.content,
      answers_count: q.answers_count,
      created_at: q.created_at,
      author: q.user,
      top_answer: top[i] ? answerDTO(top[i]!, viewerId, helpful, q.accepted_answer_id) : null,
      viewer: { is_author: q.user_id === viewerId },
    })),
    next_cursor,
  });
}

/** POST /api/community/questions { target_type, target_id, content } */
export async function POST(request: Request) {
  const auth = await requireMember({ write: true });
  if (isResponse(auth)) return auth;
  const { userId } = auth;

  const limited = throttle(userId, 'question', 3, 60_000) || throttle(userId, 'question-hour', 15, 3_600_000);
  if (limited) return limited;

  const body = await request.json().catch(() => null);
  const targetType = body?.target_type as QuestionTarget;
  if (!QUESTION_TARGETS.includes(targetType) || !isUuid(body?.target_id)) return badRequest('Thiếu địa điểm / dịch vụ');
  const content = cleanText(body?.content, QUESTION_MAX_LENGTH);
  if (content.length < 5) return badRequest('Câu hỏi quá ngắn');
  if (!(await questionTargetExists(targetType, body.target_id))) return notFound('Không tìm thấy địa điểm / dịch vụ');

  const moderation = await initialStatus(content);
  const question = await prisma.question.create({
    data: { user_id: userId, target_type: targetType, target_id: body.target_id, content, status: moderation.status },
    include: { user: { select: authorSelect } },
  });

  return json(
    {
      success: true,
      data: {
        id: question.id,
        target_type: question.target_type,
        target_id: question.target_id,
        content: question.content,
        answers_count: 0,
        created_at: question.created_at,
        author: question.user,
        top_answer: null,
        viewer: { is_author: true },
      },
      pending_review: moderation.status === 'pending_review',
      message: moderation.status === 'pending_review' ? 'Câu hỏi đang chờ ban quản trị duyệt' : 'Đã gửi câu hỏi',
    },
    201,
  );
}
