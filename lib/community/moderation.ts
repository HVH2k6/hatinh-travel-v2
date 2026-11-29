import prisma from '@/lib/prisma';
import { createNotification } from '@/lib/notifications';
import { refreshCommentCounts } from '@/lib/community/comments';

/**
 * Kiểm duyệt nội dung cộng đồng:
 * - Từ khoá cấm (bảng moderation_keywords, admin quản lý) → nội dung chuyển `pending_review`.
 * - Bị nhiều người báo cáo (≥ REPORT_HIDE_THRESHOLD người khác nhau) → tự ẩn chờ admin duyệt.
 */

export const REPORT_HIDE_THRESHOLD = Number(process.env.COMMUNITY_REPORT_THRESHOLD) || 3;

export type ModeratedTarget = 'post' | 'comment' | 'question' | 'answer';

let keywordCache: { at: number; words: string[] } | null = null;
const KEYWORD_TTL = 60_000;

/** Bỏ dấu tiếng Việt để "c.h.ử.i" / "chui" đều so khớp được với từ khoá không dấu. */
const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd');

async function activeKeywords(): Promise<string[]> {
  if (keywordCache && Date.now() - keywordCache.at < KEYWORD_TTL) return keywordCache.words;
  const rows = await prisma.moderation_Keyword.findMany({ where: { is_active: true }, select: { keyword: true } });
  keywordCache = { at: Date.now(), words: rows.map((r) => fold(r.keyword)).filter(Boolean) };
  return keywordCache.words;
}

export function clearKeywordCache() {
  keywordCache = null;
}

/** Trả về các từ khoá cấm xuất hiện trong văn bản (so khớp theo từ, không phân biệt dấu). */
export async function findBannedKeywords(...texts: string[]): Promise<string[]> {
  const words = await activeKeywords();
  if (words.length === 0) return [];
  const haystack = ` ${fold(texts.join(' ')).replace(/[^\p{L}\p{N}]+/gu, ' ')} `;
  return words.filter((w) => haystack.includes(` ${w.replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `));
}

/** Trạng thái ban đầu cho nội dung mới: dính từ khoá → chờ duyệt. */
export async function initialStatus(...texts: string[]) {
  const hits = await findBannedKeywords(...texts);
  return hits.length > 0
    ? ({ status: 'pending_review', note: `Từ khoá: ${hits.join(', ')}` } as const)
    : ({ status: 'published', note: null } as const);
}

/**
 * Gọi sau khi tạo một báo cáo mới cho nội dung cộng đồng.
 * Đếm số người báo cáo khác nhau đang chờ xử lý; đạt ngưỡng → chuyển pending_review và báo cho tác giả.
 */
export async function onCommunityReport(target: ModeratedTarget, id: string) {
  const reporters = await prisma.content_Report.findMany({
    where: { target_type: target, target_id: id, status: 'pending' },
    distinct: ['user_id'],
    select: { user_id: true },
  });
  const count = reporters.length;
  const shouldHide = count >= REPORT_HIDE_THRESHOLD;
  const data = { reports_count: count, ...(shouldHide ? { status: 'pending_review' as const } : {}) };

  let authorId: string | null = null;
  let wasPublished = false;
  if (target === 'post') {
    const row = await prisma.post.findUnique({ where: { id }, select: { user_id: true, status: true } });
    if (!row) return;
    authorId = row.user_id;
    wasPublished = row.status === 'published';
    await prisma.post.update({ where: { id }, data: shouldHide && wasPublished ? data : { reports_count: count } });
  } else if (target === 'comment') {
    const row = await prisma.post_Comment.findUnique({ where: { id }, select: { user_id: true, status: true, post_id: true, parent_id: true } });
    if (!row) return;
    authorId = row.user_id;
    wasPublished = row.status === 'published';
    await prisma.post_Comment.update({ where: { id }, data: shouldHide && wasPublished ? data : { reports_count: count } });
    if (shouldHide && wasPublished) await refreshCommentCount(row.post_id, row.parent_id);
  } else if (target === 'question') {
    const row = await prisma.question.findUnique({ where: { id }, select: { user_id: true, status: true } });
    if (!row) return;
    authorId = row.user_id;
    wasPublished = row.status === 'published';
    await prisma.question.update({ where: { id }, data: shouldHide && wasPublished ? data : { reports_count: count } });
  } else {
    const row = await prisma.answer.findUnique({ where: { id }, select: { user_id: true, status: true, question_id: true } });
    if (!row) return;
    authorId = row.user_id;
    wasPublished = row.status === 'published';
    await prisma.answer.update({ where: { id }, data: shouldHide && wasPublished ? data : { reports_count: count } });
    if (shouldHide && wasPublished) await refreshAnswerCount(row.question_id);
  }

  if (shouldHide && wasPublished && authorId) {
    await createNotification({
      userId: authorId,
      title: 'Nội dung của bạn đang được xem xét',
      content: 'Nội dung của bạn bị nhiều người báo cáo nên tạm ẩn trong lúc ban quản trị xem xét.',
      type: 'system',
      link: '/community',
    });
  }
}

/** Đồng bộ bộ đếm bình luận của bài + số trả lời của bình luận cha (chỉ đếm bình luận đang hiển thị). */
export async function refreshCommentCount(postId: string, parentId?: string | null) {
  await refreshCommentCounts(postId, [parentId]);
}

export async function refreshAnswerCount(questionId: string) {
  const n = await prisma.answer.count({ where: { question_id: questionId, status: 'published' } });
  await prisma.question.update({ where: { id: questionId }, data: { answers_count: n } });
}
