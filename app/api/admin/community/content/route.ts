import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { checkAdmin } from '@/lib/auth';
import { forbidden, readPaging } from '@/lib/admin/phase7';

const TYPES = ['post', 'comment', 'question', 'answer'] as const;
const STATUSES = ['published', 'pending_review', 'hidden', 'deleted'] as const;
type ContentType = (typeof TYPES)[number];
type Status = (typeof STATUSES)[number];

const author = { select: { id: true, username: true, email: true, avatar: true, community_banned_until: true } } as const;

/**
 * GET /api/admin/community/content?type=post|comment|question|answer&status=pending_review|published|hidden|deleted|all
 *   &reported=1&q=&page=&limit=
 * Hàng đợi kiểm duyệt: mặc định nội dung đang chờ duyệt (bị báo cáo quá ngưỡng / dính từ khoá), nhiều báo cáo trước.
 */
export async function GET(request: Request) {
  if (!(await checkAdmin())) return forbidden();
  const { searchParams } = new URL(request.url);
  const { page, limit, skip } = readPaging(searchParams);
  const type = (TYPES.includes(searchParams.get('type') as ContentType) ? searchParams.get('type') : 'post') as ContentType;
  const statusParam = searchParams.get('status') || 'pending_review';
  const status = STATUSES.includes(statusParam as Status) ? (statusParam as Status) : null;
  const q = searchParams.get('q')?.trim();

  const where = {
    ...(status ? { status } : {}),
    ...(searchParams.get('reported') === '1' ? { reports_count: { gt: 0 } } : {}),
    ...(q ? { content: { contains: q, mode: 'insensitive' as const } } : {}),
  };
  const orderBy = [{ reports_count: 'desc' as const }, { created_at: 'desc' as const }];

  // Số lượng từng trạng thái để hiện trên tab
  const countBy = async () => {
    const groups =
      type === 'post'
        ? await prisma.post.groupBy({ by: ['status'], _count: true })
        : type === 'comment'
          ? await prisma.post_Comment.groupBy({ by: ['status'], _count: true })
          : type === 'question'
            ? await prisma.question.groupBy({ by: ['status'], _count: true })
            : await prisma.answer.groupBy({ by: ['status'], _count: true });
    return Object.fromEntries(groups.map((g) => [g.status, g._count]));
  };

  let data: unknown[] = [];
  let total = 0;
  if (type === 'post') {
    const [rows, n] = await Promise.all([
      prisma.post.findMany({ where, orderBy, skip, take: limit, include: { user: author, media: { orderBy: { position: 'asc' } } } }),
      prisma.post.count({ where }),
    ]);
    data = rows;
    total = n;
  } else if (type === 'comment') {
    const [rows, n] = await Promise.all([
      prisma.post_Comment.findMany({ where, orderBy, skip, take: limit, include: { user: author, post: { select: { id: true, content: true } } } }),
      prisma.post_Comment.count({ where }),
    ]);
    data = rows;
    total = n;
  } else if (type === 'question') {
    const [rows, n] = await Promise.all([
      prisma.question.findMany({ where, orderBy, skip, take: limit, include: { user: author } }),
      prisma.question.count({ where }),
    ]);
    data = rows;
    total = n;
  } else {
    const [rows, n] = await Promise.all([
      prisma.answer.findMany({ where, orderBy, skip, take: limit, include: { user: author, question: { select: { id: true, content: true } } } }),
      prisma.answer.count({ where }),
    ]);
    data = rows;
    total = n;
  }

  // Lý do báo cáo gần nhất của từng nội dung
  const ids = (data as { id: string }[]).map((d) => d.id);
  const reports = ids.length
    ? await prisma.content_Report.findMany({
        where: { target_type: type, target_id: { in: ids }, status: 'pending' },
        orderBy: { created_at: 'desc' },
        select: { target_id: true, reason: true, message: true, created_at: true, user: { select: { username: true } } },
      })
    : [];
  const byTarget = new Map<string, typeof reports>();
  for (const r of reports) byTarget.set(r.target_id, [...(byTarget.get(r.target_id) || []), r]);

  return NextResponse.json({
    success: true,
    data: (data as { id: string }[]).map((d) => ({ ...d, pending_reports: (byTarget.get(d.id) || []).slice(0, 10) })),
    status_counts: await countBy(),
    total,
    page,
    last_page: Math.ceil(total / limit) || 1,
  });
}
