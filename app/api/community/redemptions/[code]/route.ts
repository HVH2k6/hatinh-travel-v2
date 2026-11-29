import prisma from '@/lib/prisma';
import { checkAdmin, checkUser } from '@/lib/auth';
import { fail, forbidden, json, notFound, pickLocalized, unauthorized } from '@/lib/community/core';

interface Context {
  params: Promise<{ code: string }>;
}

/** Chủ cửa hàng phát hành voucher hoặc admin mới tra cứu / xác nhận được mã. */
async function load(code: string) {
  const userId = await checkUser();
  if (!userId) return { error: unauthorized() };
  const redemption = await prisma.voucher_Redemption.findUnique({
    where: { code: code.trim().toUpperCase() },
    include: {
      user: { select: { username: true } },
      voucher: { select: { title: true, discount_text: true, valid_until: true, shop: { select: { user_id: true } } } },
    },
  });
  if (!redemption) return { error: notFound('Không tìm thấy mã voucher') };
  const isShopOwner = !!redemption.voucher.shop && redemption.voucher.shop.user_id === userId;
  if (!isShopOwner && !(await checkAdmin())) return { error: forbidden('Mã này không thuộc cửa hàng của bạn') };
  return { redemption };
}

/** GET /api/community/redemptions/[code] — cửa hàng kiểm tra mã khách đưa (còn hiệu lực chưa). */
export async function GET(_request: Request, context: Context) {
  const { redemption, error } = await load((await context.params).code);
  if (error) return error;
  const expired = !!redemption.voucher.valid_until && redemption.voucher.valid_until < new Date();
  return json({
    success: true,
    data: {
      code: redemption.code,
      status: redemption.status === 'active' && expired ? 'expired' : redemption.status,
      used_at: redemption.used_at,
      created_at: redemption.created_at,
      customer: redemption.user.username,
      voucher: { title: pickLocalized(redemption.voucher.title, 'vi'), discount_text: redemption.voucher.discount_text, valid_until: redemption.voucher.valid_until },
    },
  });
}

/** POST /api/community/redemptions/[code] — cửa hàng xác nhận khách đã dùng voucher (mỗi mã dùng 1 lần). */
export async function POST(_request: Request, context: Context) {
  const { redemption, error } = await load((await context.params).code);
  if (error) return error;
  if (redemption.voucher.valid_until && redemption.voucher.valid_until < new Date()) return fail(400, 'expired', 'Voucher đã hết hạn');

  const updated = await prisma.voucher_Redemption.updateMany({
    where: { id: redemption.id, status: 'active' },
    data: { status: 'used', used_at: new Date() },
  });
  if (updated.count === 0) return fail(409, 'already_used', 'Mã này đã được sử dụng');
  return json({ success: true, message: 'Đã xác nhận sử dụng voucher' });
}
