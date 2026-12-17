/**
 * Bù địa chỉ cho cửa hàng chưa có địa chỉ, lấy từ địa chỉ ghi trong hồ sơ đăng ký cửa hàng.
 * Chỉ lưu khi nhận ra được phường/xã; còn lại người bán tự nhập ở Cài đặt cửa hàng.
 *   npx tsx --env-file=.env scripts/backfill-shop-address.ts           # xem trước, không ghi
 *   npx tsx --env-file=.env scripts/backfill-shop-address.ts --apply   # ghi vào DB
 */
import prisma from '../lib/prisma';
import { addressFromApplication } from '../lib/seller/ensure-shop';
import { matchWard, stripAdministrative } from '../lib/shop/address';

const apply = process.argv.includes('--apply');

async function main() {
  const shops = await prisma.shop.findMany({
    where: { address_id: null },
    select: { id: true, user_id: true, address_id: true, translations: { where: { language_code: 'vi' }, select: { name: true } } },
  });
  const wards = await prisma.ward.findMany({ select: { code: true, name: true } });
  let done = 0;

  for (const shop of shops) {
    const app = await prisma.seller_Application.findFirst({
      where: { user_id: shop.user_id, OR: [{ type: 'shop' }, { type: null }], business_address: { not: null } },
      orderBy: { updated_at: 'desc' },
      select: { business_address: true },
    });
    const name = shop.translations[0]?.name ?? shop.id;
    const ward = matchWard(app?.business_address, wards);
    if (!ward) {
      console.log(`- ${name}: bỏ qua (hồ sơ: ${app?.business_address ?? 'không có địa chỉ'})`);
      continue;
    }
    console.log(`+ ${name}: ${ward.name} | ${stripAdministrative(app!.business_address!, ward.name)}`);
    if (apply) {
      await prisma.$transaction((tx) => addressFromApplication(tx, shop, app!.business_address));
      done++;
    }
  }
  console.log(apply ? `Đã lưu địa chỉ cho ${done} cửa hàng.` : 'Chế độ xem trước: chưa ghi gì. Chạy lại với --apply để lưu.');
}

main().finally(() => prisma.$disconnect());
