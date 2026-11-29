import prisma from '@/lib/prisma';
import { createNotification } from '@/lib/notifications';
import { pickLocalized } from '@/lib/community/core';

/** Điểm thưởng & huy hiệu (Phase 9). */

export const CHECKIN_POINTS = Number(process.env.COMMUNITY_CHECKIN_POINTS) || 10;
/** Check-in kèm ảnh được cộng thêm điểm. */
export const CHECKIN_PHOTO_BONUS = 5;

export const BADGE_RULES = ['checkin_count', 'distinct_attractions', 'post_count', 'answer_count', 'follower_count'] as const;
export type BadgeRule = (typeof BADGE_RULES)[number];

/** Cộng / trừ điểm và ghi sổ. Dùng trong transaction nếu truyền `tx`. */
export async function addPoints(
  userId: string,
  amount: number,
  reason: string,
  refId?: string | null,
  note?: string | null,
  tx: Pick<typeof prisma, 'user' | 'point_Transaction'> = prisma,
) {
  if (!amount) return;
  await tx.point_Transaction.create({ data: { user_id: userId, amount, reason, ref_id: refId ?? null, note: note ?? null } });
  await tx.user.update({ where: { id: userId }, data: { points: { increment: amount } } });
}

/** Giá trị hiện tại của từng loại điều kiện huy hiệu cho một người dùng. */
export async function badgeProgress(userId: string, rules: readonly BadgeRule[] = BADGE_RULES): Promise<Record<BadgeRule, number>> {
  const want = new Set(rules);
  const [checkins, distinct, posts, answers, followers] = await Promise.all([
    want.has('checkin_count') ? prisma.check_In.count({ where: { user_id: userId } }) : 0,
    want.has('distinct_attractions')
      ? prisma.check_In.findMany({ where: { user_id: userId }, distinct: ['attraction_id'], select: { attraction_id: true } }).then((r) => r.length)
      : 0,
    want.has('post_count') ? prisma.post.count({ where: { user_id: userId, status: 'published' } }) : 0,
    want.has('answer_count') ? prisma.answer.count({ where: { user_id: userId, status: 'published' } }) : 0,
    want.has('follower_count') ? prisma.follow.count({ where: { following_id: userId } }) : 0,
  ]);
  return {
    checkin_count: checkins,
    distinct_attractions: distinct,
    post_count: posts,
    answer_count: answers,
    follower_count: followers,
  };
}

/**
 * Trao các huy hiệu mới đạt (chỉ xét những luật liên quan tới hành động vừa làm).
 * Mỗi huy hiệu mới: cộng điểm thưởng + thông báo. Trả về danh sách huy hiệu vừa nhận.
 */
export async function evaluateBadges(userId: string, rules: readonly BadgeRule[], locale = 'vi') {
  const candidates = await prisma.badge.findMany({
    where: { is_active: true, rule_type: { in: [...rules] }, users: { none: { user_id: userId } } },
    orderBy: { threshold: 'asc' },
  });
  if (candidates.length === 0) return [];

  const progress = await badgeProgress(userId, rules);
  const earned = candidates.filter((b) => (progress[b.rule_type as BadgeRule] ?? 0) >= b.threshold);
  const awarded: { code: string; name: string; icon: string | null; points: number }[] = [];

  for (const badge of earned) {
    try {
      await prisma.$transaction(async (tx) => {
        await tx.user_Badge.create({ data: { user_id: userId, badge_id: badge.id } });
        await addPoints(userId, badge.points_reward, 'badge', badge.id, badge.code, tx);
      });
    } catch {
      continue; // đã được trao ở request song song
    }
    const name = pickLocalized(badge.name, locale);
    awarded.push({ code: badge.code, name, icon: badge.icon, points: badge.points_reward });
    await createNotification({
      userId,
      title: `Bạn nhận huy hiệu "${pickLocalized(badge.name, 'vi')}"`,
      content: badge.points_reward > 0 ? `+${badge.points_reward} điểm thưởng. Xem huy hiệu trong hồ sơ của bạn.` : 'Xem huy hiệu trong hồ sơ của bạn.',
      type: 'system',
      link: '/account/rewards',
    });
  }
  return awarded;
}
