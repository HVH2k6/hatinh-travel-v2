import prisma from '@/lib/prisma';
import { isResponse, json, pickLocalized, requireMember, toLocale } from '@/lib/community/core';

/**
 * GET /api/community/rewards?locale=
 * Điểm hiện có, 30 giao dịch điểm gần nhất và các voucher đã đổi của tôi.
 */
export async function GET(request: Request) {
  const auth = await requireMember();
  if (isResponse(auth)) return auth;
  const { userId } = auth;
  const locale = toLocale(new URL(request.url).searchParams.get('locale'));

  // Voucher đã quá hạn nhưng chưa dùng → đánh dấu hết hạn
  await prisma.voucher_Redemption.updateMany({
    where: { user_id: userId, status: 'active', voucher: { valid_until: { lt: new Date() } } },
    data: { status: 'expired' },
  });

  const [user, transactions, redemptions] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { points: true } }),
    prisma.point_Transaction.findMany({ where: { user_id: userId }, orderBy: { created_at: 'desc' }, take: 30 }),
    prisma.voucher_Redemption.findMany({
      where: { user_id: userId },
      orderBy: { created_at: 'desc' },
      take: 50,
      include: {
        voucher: {
          select: {
            id: true,
            title: true,
            discount_text: true,
            image: true,
            valid_until: true,
            shop: { select: { id: true, phone_number: true, translations: { where: { language_code: { in: [locale, 'vi'] } }, select: { language_code: true, name: true, slug: true } } } },
          },
        },
      },
    }),
  ]);

  return json({
    success: true,
    data: {
      points: user?.points ?? 0,
      transactions: transactions.map((t) => ({ id: t.id, amount: t.amount, reason: t.reason, note: t.note, created_at: t.created_at })),
      redemptions: redemptions.map((r) => {
        const shopTr = r.voucher.shop?.translations.find((t) => t.language_code === locale) || r.voucher.shop?.translations[0];
        return {
          id: r.id,
          code: r.code,
          points: r.points,
          status: r.status,
          used_at: r.used_at,
          created_at: r.created_at,
          voucher: {
            id: r.voucher.id,
            title: pickLocalized(r.voucher.title, locale),
            discount_text: r.voucher.discount_text,
            image: r.voucher.image,
            valid_until: r.voucher.valid_until,
            shop: r.voucher.shop ? { id: r.voucher.shop.id, name: shopTr?.name || '', slug: shopTr?.slug || null, phone: r.voucher.shop.phone_number } : null,
          },
        };
      }),
    },
  });
}
