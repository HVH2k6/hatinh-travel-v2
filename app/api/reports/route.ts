import { NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { checkUser } from '@/lib/auth';
import { favoriteTargetExists } from '@/lib/favorites';
import { getClientIp, rateLimit } from '@/lib/rate-limit';
import { COMMUNITY_REPORT_TARGETS, REPORT_REASONS, type CommunityReportTarget } from '@/lib/reports';
import { onCommunityReport } from '@/lib/community/moderation';

const isCommunityTarget = (t: string): t is CommunityReportTarget => (COMMUNITY_REPORT_TARGETS as readonly string[]).includes(t);

/** Nội dung cộng đồng còn hiển thị (đã xoá / bị ẩn thì không cần báo cáo nữa). */
async function communityTargetExists(type: CommunityReportTarget, id: string) {
  const where = { id, status: { in: ['published', 'pending_review'] as ('published' | 'pending_review')[] } };
  const select = { id: true } as const;
  if (type === 'post') return !!(await prisma.post.findFirst({ where, select }));
  if (type === 'comment') return !!(await prisma.post_Comment.findFirst({ where, select }));
  if (type === 'question') return !!(await prisma.question.findFirst({ where, select }));
  return !!(await prisma.answer.findFirst({ where, select }));
}

const schema = z.object({
  target_type: z.enum(['attraction', 'specialty', 'culture', 'product', 'shop', 'review', ...COMMUNITY_REPORT_TARGETS]),
  target_id: z.string().uuid(),
  reason: z.enum(REPORT_REASONS),
  message: z.string().trim().max(1000).optional().or(z.literal('')),
  contact_email: z.string().trim().email().max(200).optional().or(z.literal('')),
  // Bẫy bot: ô ẩn phải để trống
  website: z.string().max(0).optional().or(z.literal('')),
});

// Báo thông tin sai (địa điểm, đặc sản…) hoặc báo cáo đánh giá. Không bắt buộc đăng nhập.
export async function POST(request: Request) {
  const userId = await checkUser();
  const limit = rateLimit(`report:${userId ?? getClientIp(request)}`, 5, 60 * 60 * 1000);
  if (!limit.ok) {
    return NextResponse.json({ success: false, message: 'Too many reports' }, { status: 429, headers: { 'Retry-After': String(limit.retryAfter) } });
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ success: false, message: 'Invalid data' }, { status: 400 });
  const { target_type, target_id, reason, message, contact_email } = parsed.data;

  const community = isCommunityTarget(target_type);
  // Báo cáo nội dung cộng đồng phải đăng nhập: ngưỡng tự ẩn đếm theo số người báo cáo khác nhau
  if (community && !userId) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

  const exists = community
    ? await communityTargetExists(target_type, target_id)
    : target_type === 'review'
      ? !!(await prisma.review.findUnique({ where: { id: target_id }, select: { id: true } }))
      : await favoriteTargetExists(target_type, target_id);
  if (!exists) return NextResponse.json({ success: false, message: 'Not found' }, { status: 404 });

  // Cùng người báo cùng mục đang chờ xử lý → không tạo trùng
  if (userId) {
    const dup = await prisma.content_Report.findFirst({
      where: { user_id: userId, target_type, target_id, status: 'pending' },
      select: { id: true },
    });
    if (dup) return NextResponse.json({ success: true, duplicate: true });
  }

  await prisma.content_Report.create({
    data: {
      user_id: userId ?? null,
      target_type,
      target_id,
      reason,
      message: message || null,
      contact_email: contact_email || null,
    },
  });
  if (community) await onCommunityReport(target_type, target_id);
  return NextResponse.json({ success: true }, { status: 201 });
}
