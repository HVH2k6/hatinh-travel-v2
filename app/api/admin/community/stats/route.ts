import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { checkAdmin } from '@/lib/auth';
import { forbidden } from '@/lib/admin/phase7';

/** GET /api/admin/community/stats — số liệu tổng quan cho trang kiểm duyệt cộng đồng. */
export async function GET() {
  if (!(await checkAdmin())) return forbidden();
  const since = new Date(Date.now() - 7 * 86_400_000);

  const [
    pendingPosts,
    pendingComments,
    pendingQuestions,
    pendingAnswers,
    pendingReports,
    postsWeek,
    commentsWeek,
    checkinsWeek,
    redemptionsWeek,
    bannedUsers,
  ] = await Promise.all([
    prisma.post.count({ where: { status: 'pending_review' } }),
    prisma.post_Comment.count({ where: { status: 'pending_review' } }),
    prisma.question.count({ where: { status: 'pending_review' } }),
    prisma.answer.count({ where: { status: 'pending_review' } }),
    prisma.content_Report.count({ where: { status: 'pending', target_type: { in: ['post', 'comment', 'question', 'answer'] } } }),
    prisma.post.count({ where: { created_at: { gte: since } } }),
    prisma.post_Comment.count({ where: { created_at: { gte: since } } }),
    prisma.check_In.count({ where: { created_at: { gte: since } } }),
    prisma.voucher_Redemption.count({ where: { created_at: { gte: since } } }),
    prisma.user.count({ where: { community_banned_until: { gt: new Date() } } }),
  ]);

  return NextResponse.json({
    success: true,
    data: {
      pending: { posts: pendingPosts, comments: pendingComments, questions: pendingQuestions, answers: pendingAnswers, reports: pendingReports },
      last_7_days: { posts: postsWeek, comments: commentsWeek, check_ins: checkinsWeek, voucher_redemptions: redemptionsWeek },
      banned_users: bannedUsers,
    },
  });
}
