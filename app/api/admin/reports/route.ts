import { NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';
import { checkAdmin } from '@/lib/auth';
import { loadTargetCards, isFavoriteType, type TargetRef } from '@/lib/favorites';

const STATUSES = ['pending', 'resolved', 'dismissed'] as const;
const TARGETS = ['attraction', 'specialty', 'culture', 'product', 'shop', 'review', 'post', 'comment', 'question', 'answer'] as const;

/** Xem trước nội dung cộng đồng bị báo cáo (bài viết / bình luận / câu hỏi / câu trả lời). */
async function communityPreviews(rows: { target_type: string; target_id: string }[]) {
  const ids = (t: string) => rows.filter((r) => r.target_type === t).map((r) => r.target_id);
  const pick = { id: true, content: true, status: true, reports_count: true, user: { select: { id: true, username: true } } } as const;
  const [posts, comments, questions, answers] = await Promise.all([
    ids('post').length ? prisma.post.findMany({ where: { id: { in: ids('post') } }, select: pick }) : [],
    ids('comment').length ? prisma.post_Comment.findMany({ where: { id: { in: ids('comment') } }, select: { ...pick, post_id: true } }) : [],
    ids('question').length ? prisma.question.findMany({ where: { id: { in: ids('question') } }, select: pick }) : [],
    ids('answer').length ? prisma.answer.findMany({ where: { id: { in: ids('answer') } }, select: { ...pick, question_id: true } }) : [],
  ]);
  const map = new Map<string, unknown>();
  posts.forEach((p) => map.set(`post:${p.id}`, { ...p, href: `/community/posts/${p.id}` }));
  comments.forEach((c) => map.set(`comment:${c.id}`, { ...c, href: `/community/posts/${c.post_id}` }));
  questions.forEach((q) => map.set(`question:${q.id}`, { ...q, href: `/community/questions/${q.id}` }));
  answers.forEach((a) => map.set(`answer:${a.id}`, { ...a, href: `/community/questions/${a.question_id}` }));
  return map;
}

// Danh sách báo cáo. Lọc: ?status=pending&target_type=attraction&page=1&limit=20
export async function GET(request: Request) {
  if (!(await checkAdmin())) {
    return NextResponse.json({ success: false, message: 'Forbidden: Bạn không có quyền truy cập.' }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const status = searchParams.get('status');
  const targetType = searchParams.get('target_type');
  const page = Math.max(1, Number(searchParams.get('page')) || 1);
  const limit = Math.min(100, Math.max(1, Number(searchParams.get('limit')) || 20));

  const where: Prisma.Content_ReportWhereInput = {
    ...(STATUSES.includes(status as never) ? { status: status as (typeof STATUSES)[number] } : {}),
    ...(TARGETS.includes(targetType as never) ? { target_type: targetType as (typeof TARGETS)[number] } : {}),
  };

  const [rows, total, pendingCount] = await Promise.all([
    prisma.content_Report.findMany({
      where,
      orderBy: { created_at: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: { user: { select: { id: true, username: true, email: true } } },
    }),
    prisma.content_Report.count({ where }),
    prisma.content_Report.count({ where: { status: 'pending' } }),
  ]);

  // Gắn tên + link của đối tượng bị báo cáo để admin dễ xem
  const refs: TargetRef[] = rows
    .filter((r) => isFavoriteType(r.target_type))
    .map((r) => ({ type: r.target_type as TargetRef['type'], id: r.target_id }));
  const cards = await loadTargetCards('vi', refs);
  const reviewIds = rows.filter((r) => r.target_type === 'review').map((r) => r.target_id);
  const reviews = reviewIds.length
    ? await prisma.review.findMany({ where: { id: { in: reviewIds } }, select: { id: true, rating: true, review_content: true, is_approved: true } })
    : [];

  const community = await communityPreviews(rows);

  const data = rows.map((r) => ({
    ...r,
    target:
      r.target_type === 'review'
        ? reviews.find((rv) => rv.id === r.target_id) ?? null
        : community.get(`${r.target_type}:${r.target_id}`) ?? cards.get(`${r.target_type}:${r.target_id}`) ?? null,
  }));

  return NextResponse.json({
    success: true,
    data,
    pending_count: pendingCount,
    pagination: { current_page: page, last_page: Math.ceil(total / limit) || 1, total, per_page: limit },
  });
}
