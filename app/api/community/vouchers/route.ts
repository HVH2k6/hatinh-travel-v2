import prisma from '@/lib/prisma';
import { checkUser } from '@/lib/auth';
import { json, pickLocalized, toLocale } from '@/lib/community/core';

/**
 * GET /api/community/vouchers?locale=
 * Voucher đang mở để đổi điểm (còn hạn, còn số lượng). Đã đăng nhập → kèm số lần tôi đã đổi.
 */
export async function GET(request: Request) {
  const locale = toLocale(new URL(request.url).searchParams.get('locale'));
  const userId = await checkUser();
  const now = new Date();

  const vouchers = await prisma.voucher.findMany({
    where: {
      is_active: true,
      AND: [{ OR: [{ valid_from: null }, { valid_from: { lte: now } }] }, { OR: [{ valid_until: null }, { valid_until: { gt: now } }] }],
    },
    orderBy: [{ points_cost: 'asc' }, { created_at: 'desc' }],
    include: {
      shop: { select: { id: true, logo_url: true, translations: { where: { language_code: { in: [locale, 'vi'] } }, select: { language_code: true, name: true, slug: true } } } },
    },
  });

  const available = vouchers.filter((v) => v.quantity == null || v.redeemed_count < v.quantity);
  const myCounts = userId
    ? await prisma.voucher_Redemption.groupBy({
        by: ['voucher_id'],
        where: { user_id: userId, voucher_id: { in: available.map((v) => v.id) } },
        _count: true,
      })
    : [];
  const mine = new Map(myCounts.map((c) => [c.voucher_id, c._count]));
  const user = userId ? await prisma.user.findUnique({ where: { id: userId }, select: { points: true } }) : null;

  return json({
    success: true,
    points: user?.points ?? null,
    data: available.map((v) => {
      const shopTr = v.shop?.translations.find((t) => t.language_code === locale) || v.shop?.translations[0];
      const redeemed = mine.get(v.id) ?? 0;
      return {
        id: v.id,
        title: pickLocalized(v.title, locale),
        description: pickLocalized(v.description, locale),
        discount_text: v.discount_text,
        image: v.image,
        points_cost: v.points_cost,
        remaining: v.quantity == null ? null : v.quantity - v.redeemed_count,
        valid_until: v.valid_until,
        per_user_limit: v.per_user_limit,
        shop: v.shop ? { id: v.shop.id, name: shopTr?.name || '', slug: shopTr?.slug || null, logo: v.shop.logo_url } : null,
        viewer: userId
          ? { redeemed_count: redeemed, can_redeem: redeemed < v.per_user_limit && (user?.points ?? 0) >= v.points_cost }
          : null,
      };
    }),
  });
}
