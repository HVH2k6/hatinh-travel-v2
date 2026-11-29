import { randomBytes } from 'crypto';
import prisma from '@/lib/prisma';
import { isUuid } from '@/lib/favorites';
import { createNotification } from '@/lib/notifications';
import { fail, isResponse, json, notFound, pickLocalized, requireMember, throttle } from '@/lib/community/core';

interface Context {
  params: Promise<{ id: string }>;
}

class RedeemError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

/** Mã voucher dễ đọc qua điện thoại: HT-XXXX-XXXX (bỏ ký tự dễ nhầm 0/O, 1/I). */
function voucherCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = randomBytes(8);
  const chars = [...bytes].map((b) => alphabet[b % alphabet.length]).join('');
  return `HT-${chars.slice(0, 4)}-${chars.slice(4)}`;
}

/**
 * POST /api/community/vouchers/[id]/redeem — đổi điểm lấy voucher.
 * Trừ điểm, tăng số đã đổi và tạo mã trong một transaction; điều kiện được kiểm tra ngay trong câu UPDATE
 * nên đổi đồng thời không làm âm điểm hay vượt số lượng.
 */
export async function POST(_request: Request, context: Context) {
  const auth = await requireMember({ write: true });
  if (isResponse(auth)) return auth;
  const { userId } = auth;
  const { id } = await context.params;
  if (!isUuid(id)) return notFound('Không tìm thấy voucher');

  const limited = throttle(userId, 'redeem', 5, 60_000);
  if (limited) return limited;

  try {
    const redemption = await prisma.$transaction(async (tx) => {
      const now = new Date();
      const v = await tx.voucher.findUnique({ where: { id } });
      if (!v || !v.is_active || (v.valid_from && v.valid_from > now) || (v.valid_until && v.valid_until <= now)) {
        throw new RedeemError('unavailable', 'Voucher không còn khả dụng');
      }

      const mine = await tx.voucher_Redemption.count({ where: { voucher_id: id, user_id: userId } });
      if (mine >= v.per_user_limit) throw new RedeemError('limit', 'Bạn đã đổi tối đa số lần cho voucher này');

      // Giữ chỗ 1 suất: chỉ tăng khi còn suất
      const reserved = await tx.voucher.updateMany({
        where: { id, ...(v.quantity != null ? { redeemed_count: { lt: v.quantity } } : {}) },
        data: { redeemed_count: { increment: 1 } },
      });
      if (reserved.count === 0) throw new RedeemError('sold_out', 'Voucher đã hết');

      // Trừ điểm: chỉ trừ khi đủ điểm
      const charged = await tx.user.updateMany({
        where: { id: userId, points: { gte: v.points_cost } },
        data: { points: { decrement: v.points_cost } },
      });
      if (charged.count === 0) throw new RedeemError('insufficient_points', 'Bạn chưa đủ điểm để đổi voucher này');

      const created = await tx.voucher_Redemption.create({
        data: { voucher_id: id, user_id: userId, code: voucherCode(), points: v.points_cost },
      });
      await tx.point_Transaction.create({
        data: { user_id: userId, amount: -v.points_cost, reason: 'voucher_redeem', ref_id: created.id, note: v.discount_text },
      });
      return { ...created, title: pickLocalized(v.title, 'vi'), valid_until: v.valid_until };
    });

    await createNotification({
      userId,
      title: `Đổi voucher thành công: ${redemption.title}`,
      content: `Mã của bạn: ${redemption.code}. Đưa mã này cho cửa hàng khi sử dụng.`,
      type: 'system',
      link: '/account/rewards',
    });
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { points: true } });

    return json(
      {
        success: true,
        data: { id: redemption.id, code: redemption.code, points: redemption.points, valid_until: redemption.valid_until },
        total_points: user?.points ?? 0,
      },
      201,
    );
  } catch (error) {
    if (error instanceof RedeemError) return fail(error.code === 'unavailable' ? 404 : 400, error.code, error.message);
    throw error;
  }
}
