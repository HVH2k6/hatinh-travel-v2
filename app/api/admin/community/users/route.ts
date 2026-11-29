import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { checkAdmin } from '@/lib/auth';
import { forbidden, readPaging } from '@/lib/admin/phase7';

/**
 * GET /api/admin/community/users?filter=banned|top_points|reported&q=&page=&limit=
 * - banned: đang bị khoá đăng bài
 * - top_points: nhiều điểm nhất
 * - reported: có nội dung bị báo cáo nhiều nhất
 */
export async function GET(request: Request) {
  if (!(await checkAdmin())) return forbidden();
  const { searchParams } = new URL(request.url);
  const { page, limit, skip } = readPaging(searchParams);
  const filter = searchParams.get('filter') || 'banned';
  const q = searchParams.get('q')?.trim();

  const search = q
    ? { OR: [{ username: { contains: q, mode: 'insensitive' as const } }, { email: { contains: q, mode: 'insensitive' as const } }] }
    : {};
  const select = { id: true, username: true, email: true, avatar: true, points: true, community_banned_until: true, community_ban_reason: true } as const;

  if (filter === 'reported') {
    const groups = await prisma.post.groupBy({
      by: ['user_id'],
      where: { reports_count: { gt: 0 } },
      _sum: { reports_count: true },
      orderBy: { _sum: { reports_count: 'desc' } },
      skip,
      take: limit,
    });
    const users = await prisma.user.findMany({ where: { id: { in: groups.map((g) => g.user_id) }, ...search }, select });
    return NextResponse.json({
      success: true,
      data: groups
        .map((g) => ({ ...users.find((u) => u.id === g.user_id), reports_against: g._sum.reports_count || 0 }))
        .filter((u) => u.id),
      page,
    });
  }

  const where = filter === 'top_points' ? { points: { gt: 0 }, ...search } : { community_banned_until: { gt: new Date() }, ...search };
  const [data, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select,
      orderBy: filter === 'top_points' ? { points: 'desc' } : { community_banned_until: 'desc' },
      skip,
      take: limit,
    }),
    prisma.user.count({ where }),
  ]);
  return NextResponse.json({ success: true, data, total, page, last_page: Math.ceil(total / limit) || 1 });
}
