import { NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';
import { checkAdmin } from '@/lib/auth';
import { isUuid } from '@/lib/favorites';
import { badRequest, forbidden, readPaging } from '@/lib/admin/phase7';
import { parseVoucher } from '@/lib/community/admin-input';

/** GET /api/admin/community/vouchers?page=&limit= — voucher kèm cửa hàng và số lượt đã dùng. */
export async function GET(request: Request) {
  if (!(await checkAdmin())) return forbidden();
  const { page, limit, skip } = readPaging(new URL(request.url).searchParams);
  const [rows, total] = await Promise.all([
    prisma.voucher.findMany({
      orderBy: { created_at: 'desc' },
      skip,
      take: limit,
      include: {
        shop: { select: { id: true, translations: { where: { language_code: 'vi' }, select: { name: true } } } },
        _count: { select: { redemptions: { where: { status: 'used' } } } },
      },
    }),
    prisma.voucher.count(),
  ]);
  return NextResponse.json({
    success: true,
    data: rows.map(({ _count, shop, ...v }) => ({
      ...v,
      shop: shop ? { id: shop.id, name: shop.translations[0]?.name || '' } : null,
      used_count: _count.redemptions,
    })),
    total,
    page,
    last_page: Math.ceil(total / limit) || 1,
  });
}

/**
 * POST /api/admin/community/vouchers
 * { title: {vi, en?}, description?, discount_text?, image?, points_cost, quantity? (null = không giới hạn),
 *   per_user_limit?, valid_from?, valid_until?, shop_id?, is_active? }
 */
export async function POST(request: Request) {
  if (!(await checkAdmin())) return forbidden();
  const parsed = parseVoucher(await request.json().catch(() => ({})), false);
  if (parsed.error) return badRequest(parsed.error);
  const data = parsed.data as Record<string, unknown>;
  if (data.shop_id && (!isUuid(data.shop_id) || !(await prisma.shop.findUnique({ where: { id: data.shop_id as string }, select: { id: true } })))) {
    return badRequest('Không tìm thấy cửa hàng');
  }
  const voucher = await prisma.voucher.create({ data: data as Prisma.VoucherUncheckedCreateInput });
  return NextResponse.json({ success: true, data: voucher }, { status: 201 });
}
