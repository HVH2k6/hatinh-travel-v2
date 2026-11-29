import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { checkAdmin } from '@/lib/auth';
import { isUuid } from '@/lib/favorites';
import { createNotification } from '@/lib/notifications';
import { badRequest, forbidden, notFound } from '@/lib/admin/phase7';
import { addPoints } from '@/lib/community/rewards';

interface Context {
  params: Promise<{ id: string }>;
}

/** GET /api/admin/community/users/[id] — hồ sơ hoạt động cộng đồng của một người dùng. */
export async function GET(_request: Request, context: Context) {
  if (!(await checkAdmin())) return forbidden();
  const { id } = await context.params;
  if (!isUuid(id)) return notFound();

  const user = await prisma.user.findUnique({
    where: { id },
    select: { id: true, username: true, email: true, avatar: true, points: true, community_banned_until: true, community_ban_reason: true, createdAt: true },
  });
  if (!user) return notFound();

  const [posts, comments, questions, answers, hidden, reportsAgainst, checkins, transactions] = await Promise.all([
    prisma.post.count({ where: { user_id: id } }),
    prisma.post_Comment.count({ where: { user_id: id } }),
    prisma.question.count({ where: { user_id: id } }),
    prisma.answer.count({ where: { user_id: id } }),
    Promise.all([
      prisma.post.count({ where: { user_id: id, status: { in: ['hidden', 'pending_review'] } } }),
      prisma.post_Comment.count({ where: { user_id: id, status: { in: ['hidden', 'pending_review'] } } }),
    ]).then(([a, b]) => a + b),
    prisma.post.aggregate({ where: { user_id: id }, _sum: { reports_count: true } }).then((r) => r._sum.reports_count || 0),
    prisma.check_In.count({ where: { user_id: id } }),
    prisma.point_Transaction.findMany({ where: { user_id: id }, orderBy: { created_at: 'desc' }, take: 20 }),
  ]);

  return NextResponse.json({
    success: true,
    data: { ...user, stats: { posts, comments, questions, answers, hidden, reports_against: reportsAgainst, checkins }, transactions },
  });
}

/**
 * PATCH /api/admin/community/users/[id]
 *   { ban_days?: number (0 = gỡ khoá), ban_until?: ISO | null, reason? }  — khoá đăng bài / bình luận
 *   { points_adjust?: number, note? }                                     — cộng / trừ điểm thủ công
 */
export async function PATCH(request: Request, context: Context) {
  if (!(await checkAdmin())) return forbidden();
  const { id } = await context.params;
  if (!isUuid(id)) return notFound();

  const user = await prisma.user.findUnique({ where: { id }, select: { id: true, points: true } });
  if (!user) return notFound();

  const body = await request.json().catch(() => ({}));
  const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 500) : '';
  let changed = false;

  let until: Date | null | undefined;
  if (body.ban_days !== undefined) {
    const days = Number(body.ban_days);
    if (!Number.isFinite(days) || days < 0 || days > 3650) return badRequest('Số ngày khoá không hợp lệ');
    until = days === 0 ? null : new Date(Date.now() + days * 86_400_000);
  } else if (body.ban_until !== undefined) {
    until = body.ban_until === null ? null : new Date(body.ban_until);
    if (until && Number.isNaN(until.getTime())) return badRequest('Thời điểm khoá không hợp lệ');
  }

  if (until !== undefined) {
    await prisma.user.update({ where: { id }, data: { community_banned_until: until, community_ban_reason: until ? reason || null : null } });
    await createNotification({
      userId: id,
      title: until ? 'Tài khoản bị tạm khoá đăng bài' : 'Tài khoản đã được mở khoá đăng bài',
      content: until
        ? `Bạn tạm thời không thể đăng bài, bình luận hay hỏi đáp đến ${until.toLocaleString('vi-VN')}.${reason ? ` Lý do: ${reason}` : ''}`
        : 'Bạn đã có thể đăng bài và bình luận trở lại. Cảm ơn bạn đã tuân thủ quy tắc cộng đồng.',
      type: 'system',
      link: '/community',
    });
    changed = true;
  }

  if (body.points_adjust !== undefined) {
    const amount = Math.trunc(Number(body.points_adjust));
    if (!Number.isFinite(amount) || amount === 0 || Math.abs(amount) > 100_000) return badRequest('Số điểm không hợp lệ');
    if (user.points + amount < 0) return badRequest('Điểm sau khi trừ không được âm');
    await addPoints(id, amount, 'admin_adjust', null, typeof body.note === 'string' ? body.note.slice(0, 200) : null);
    changed = true;
  }

  if (!changed) return badRequest('Không có thay đổi');
  const updated = await prisma.user.findUnique({ where: { id }, select: { points: true, community_banned_until: true, community_ban_reason: true } });
  return NextResponse.json({ success: true, data: updated });
}
