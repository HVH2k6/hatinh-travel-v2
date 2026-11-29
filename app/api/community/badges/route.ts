import prisma from '@/lib/prisma';
import { checkUser } from '@/lib/auth';
import { json, pickLocalized, toLocale } from '@/lib/community/core';
import { badgeProgress, type BadgeRule } from '@/lib/community/rewards';

/**
 * GET /api/community/badges?locale=
 * Tất cả huy hiệu đang bật. Đã đăng nhập → kèm tiến độ (progress / threshold) và thời điểm đạt.
 */
export async function GET(request: Request) {
  const locale = toLocale(new URL(request.url).searchParams.get('locale'));
  const userId = await checkUser();

  const [badges, mine, progress] = await Promise.all([
    prisma.badge.findMany({ where: { is_active: true }, orderBy: [{ position: 'asc' }, { threshold: 'asc' }] }),
    userId ? prisma.user_Badge.findMany({ where: { user_id: userId }, select: { badge_id: true, awarded_at: true } }) : [],
    userId ? badgeProgress(userId) : null,
  ]);
  const awarded = new Map(mine.map((m) => [m.badge_id, m.awarded_at]));

  return json({
    success: true,
    data: badges.map((b) => ({
      code: b.code,
      name: pickLocalized(b.name, locale),
      description: pickLocalized(b.description, locale),
      icon: b.icon,
      rule_type: b.rule_type,
      threshold: b.threshold,
      points_reward: b.points_reward,
      awarded_at: awarded.get(b.id) ?? null,
      progress: progress ? Math.min(b.threshold, progress[b.rule_type as BadgeRule] ?? 0) : null,
    })),
  });
}
