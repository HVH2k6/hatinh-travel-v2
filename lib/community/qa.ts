import prisma from '@/lib/prisma';
import { Prisma } from '@prisma/client';
import { favoriteTargetExists } from '@/lib/favorites';
import { authorSelect } from '@/lib/community/core';

export const QUESTION_TARGETS = ['attraction', 'service'] as const;
export type QuestionTarget = (typeof QUESTION_TARGETS)[number];

export const QUESTION_MAX_LENGTH = 500;
export const ANSWER_MAX_LENGTH = 2000;

export async function questionTargetExists(type: QuestionTarget, id: string) {
  if (type === 'attraction') return favoriteTargetExists('attraction', id);
  return !!(await prisma.service_Provider.findFirst({ where: { id, is_active: true }, select: { id: true } }));
}

export const answerSelect = {
  id: true,
  question_id: true,
  content: true,
  status: true,
  helpful_count: true,
  created_at: true,
  updated_at: true,
  user_id: true,
  user: { select: { ...authorSelect, guide_profile: { select: { slug: true, is_active: true } } } },
} satisfies Prisma.AnswerSelect;

export type AnswerRow = Prisma.AnswerGetPayload<{ select: typeof answerSelect }>;

/** Câu trả lời → dữ liệu client. HDV đang hoạt động được gắn nhãn để du khách tin tưởng hơn. */
export function answerDTO(a: AnswerRow, viewerId: string | null, helpfulByViewer: Set<string>, acceptedId: string | null) {
  return {
    id: a.id,
    question_id: a.question_id,
    content: a.content,
    helpful_count: a.helpful_count,
    created_at: a.created_at,
    updated_at: a.updated_at,
    is_accepted: a.id === acceptedId,
    author: {
      id: a.user.id,
      username: a.user.username,
      avatar: a.user.avatar,
      is_guide: !!a.user.guide_profile?.is_active,
      guide_slug: a.user.guide_profile?.is_active ? a.user.guide_profile.slug : null,
    },
    viewer: { is_author: a.user_id === viewerId, marked_helpful: helpfulByViewer.has(a.id) },
  };
}

export async function helpfulSet(viewerId: string | null, answerIds: string[]) {
  if (!viewerId || answerIds.length === 0) return new Set<string>();
  const rows = await prisma.answer_Helpful.findMany({ where: { user_id: viewerId, answer_id: { in: answerIds } }, select: { answer_id: true } });
  return new Set(rows.map((r) => r.answer_id));
}

/** Sắp xếp câu trả lời: được chọn → hữu ích nhiều → cũ trước. */
export const answerOrder: Prisma.AnswerOrderByWithRelationInput[] = [{ helpful_count: 'desc' }, { created_at: 'asc' }];

export function sortAccepted<T extends { id: string }>(rows: T[], acceptedId: string | null) {
  if (!acceptedId) return rows;
  return [...rows.filter((r) => r.id === acceptedId), ...rows.filter((r) => r.id !== acceptedId)];
}
