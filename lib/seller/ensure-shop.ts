import type { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';
import { generateSlug } from '@/lib/slug';
import { matchWard, setShopAddress, stripAdministrative } from '@/lib/shop/address';

type Tx = Prisma.TransactionClient;

interface ShopApplication {
  user_id: string;
  shop_name: string;
  phone_number: string;
  description: string | null;
  business_address?: string | null;
}

/**
 * Tạo cửa hàng (status active) cho hồ sơ "Cửa hàng đặc sản" đã duyệt. Mỗi user một cửa hàng:
 * đã có thì giữ nguyên. Dùng khi admin duyệt hồ sơ và để bù cho hồ sơ đã duyệt mà chưa có cửa hàng.
 */
export async function createShopForApplication(tx: Tx, app: ShopApplication) {
  const existing = await tx.shop.findUnique({ where: { user_id: app.user_id }, select: { id: true, status: true } });
  if (existing) return existing;

  const slug = `${generateSlug(app.shop_name, 'vi') || 'cua-hang'}-${Date.now().toString().slice(-4)}`;
  const shop = await tx.shop.create({
    data: {
      user_id: app.user_id,
      phone_number: app.phone_number,
      status: 'active',
      translations: { create: { language_code: 'vi', name: app.shop_name, slug, description: app.description } },
    },
    select: { id: true, status: true },
  });
  await addressFromApplication(tx, { id: shop.id, address_id: null }, app.business_address);
  return shop;
}

/**
 * Lưu địa chỉ ghi trong hồ sơ vào cửa hàng khi nhận ra được phường/xã. Không nhận ra → bỏ qua,
 * người bán tự chọn ở Cài đặt cửa hàng. Trả về true nếu đã lưu.
 */
export async function addressFromApplication(tx: Tx, shop: { id: string; address_id: string | null }, text: string | null | undefined) {
  if (!text?.trim()) return false;
  const ward = matchWard(text, await tx.ward.findMany({ select: { code: true, name: true } }));
  if (!ward) return false;
  await setShopAddress(tx, shop, { ward_code: ward.code, detail: stripAdministrative(text, ward.name) });
  return true;
}

/**
 * Cửa hàng của user; nếu user có hồ sơ cửa hàng đã duyệt mà chưa có cửa hàng (duyệt bằng luồng cũ
 * chỉ cấp quyền Seller) thì tạo bù. Trả về null khi user không có cửa hàng và không có hồ sơ đã duyệt.
 */
export async function getOrRepairShop(userId: string) {
  const shop = await prisma.shop.findUnique({ where: { user_id: userId }, select: { id: true, status: true } });
  if (shop) return shop;

  const app = await prisma.seller_Application.findFirst({
    where: { user_id: userId, status: 'approved', OR: [{ type: 'shop' }, { type: null }] },
    orderBy: { updated_at: 'desc' },
    select: { user_id: true, shop_name: true, phone_number: true, description: true, business_address: true },
  });
  if (!app) return null;

  try {
    return await prisma.$transaction((tx) => createShopForApplication(tx, app));
  } catch (e) {
    // Hai request cùng lúc: request kia đã tạo xong (trùng user_id) → đọc lại
    console.error('[Shop] Tạo bù cửa hàng lỗi:', e);
    return prisma.shop.findUnique({ where: { user_id: userId }, select: { id: true, status: true } });
  }
}
