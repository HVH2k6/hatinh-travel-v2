import { NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';
import { checkAdmin } from '@/lib/auth';
import { isUuid } from '@/lib/favorites';
import { badRequest, forbidden, notFound } from '@/lib/admin/phase7';
import { parseVoucher } from '@/lib/community/admin-input';

interface Context {
  params: Promise<{ id: string }>;
}

/** PATCH /api/admin/community/vouchers/[id] — sửa một phần (các trường như POST). */
export async function PATCH(request: Request, context: Context) {
  if (!(await checkAdmin())) return forbidden();
  const { id } = await context.params;
  if (!isUuid(id)) return notFound();
  const parsed = parseVoucher(await request.json().catch(() => ({})), true);
  if (parsed.error) return badRequest(parsed.error);
  const data = parsed.data as Record<string, unknown>;
  if (data.shop_id && !isUuid(data.shop_id)) return badRequest('Không tìm thấy cửa hàng');

  const current = await prisma.voucher.findUnique({ where: { id }, select: { redeemed_count: true } });
  if (!current) return notFound();
  if (typeof data.quantity === 'number' && data.quantity < current.redeemed_count) {
    return badRequest(`Số lượng không được nhỏ hơn số đã đổi (${current.redeemed_count})`);
  }

  try {
    const voucher = await prisma.voucher.update({ where: { id }, data: { ...(data as Prisma.VoucherUncheckedUpdateInput), updated_at: new Date() } });
    return NextResponse.json({ success: true, data: voucher });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') return badRequest('Không tìm thấy cửa hàng');
    throw error;
  }
}

/** DELETE /api/admin/community/vouchers/[id] — voucher đã có người đổi thì chỉ tắt để giữ mã của người dùng. */
export async function DELETE(_request: Request, context: Context) {
  if (!(await checkAdmin())) return forbidden();
  const { id } = await context.params;
  if (!isUuid(id)) return notFound();
  const redeemed = await prisma.voucher_Redemption.count({ where: { voucher_id: id } });
  if (redeemed > 0) {
    await prisma.voucher.updateMany({ where: { id }, data: { is_active: false, updated_at: new Date() } });
    return NextResponse.json({ success: true, deactivated: true, message: 'Voucher đã có người đổi nên chỉ được tắt' });
  }
  await prisma.voucher.deleteMany({ where: { id } });
  return NextResponse.json({ success: true, deleted: true });
}
