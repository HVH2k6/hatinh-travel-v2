import { NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';
import { checkAdmin } from '@/lib/auth';
import { badRequest, forbidden } from '@/lib/admin/phase7';
import { parseBadge } from '@/lib/community/admin-input';

/** GET /api/admin/community/badges — tất cả huy hiệu kèm số người đã nhận. */
export async function GET() {
  if (!(await checkAdmin())) return forbidden();
  const rows = await prisma.badge.findMany({ orderBy: [{ position: 'asc' }, { threshold: 'asc' }], include: { _count: { select: { users: true } } } });
  return NextResponse.json({ success: true, data: rows.map(({ _count, ...b }) => ({ ...b, awarded_count: _count.users })) });
}

/**
 * POST /api/admin/community/badges
 * { code, name: {vi, en?}, description?, icon?, rule_type, threshold, points_reward?, position?, is_active? }
 * rule_type: checkin_count | distinct_attractions | post_count | answer_count | follower_count
 * Người dùng đã đạt ngưỡng nhận huy hiệu ở lần hoạt động tiếp theo cùng loại.
 */
export async function POST(request: Request) {
  if (!(await checkAdmin())) return forbidden();
  const parsed = parseBadge(await request.json().catch(() => ({})), false);
  if (parsed.error) return badRequest(parsed.error);
  try {
    const badge = await prisma.badge.create({ data: parsed.data as Prisma.BadgeCreateInput });
    return NextResponse.json({ success: true, data: badge }, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return badRequest('Mã huy hiệu đã tồn tại');
    throw error;
  }
}
