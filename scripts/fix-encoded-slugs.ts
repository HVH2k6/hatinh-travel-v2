/**
 * Dọn các slug đã lưu sai dạng percent-encode (%EB%A6%AC... hoặc %25EB...) trong DB,
 * chuyển về slug Unicode thô (vd: 리그-오브-레전드).
 *
 * Chạy thử (không ghi DB):  npx tsx --env-file=.env scripts/fix-encoded-slugs.ts
 * Ghi thật:                 npx tsx --env-file=.env scripts/fix-encoded-slugs.ts --apply
 */
import prisma from '../lib/prisma';
import { normalizeSlug } from '../lib/slug';

const APPLY = process.argv.includes('--apply');

type Delegate = {
  findMany: (args: any) => Promise<any[]>;
  update: (args: any) => Promise<any>;
};

const targets: [string, Delegate][] = [
  ['Category_Translation', prisma.category_Translation as any],
  ['Attraction_Type_Translation', prisma.attraction_Type_Translation as any],
  ['Tourist_Attraction_Translation', prisma.tourist_Attraction_Translation as any],
  ['Shop_Translation', prisma.shop_Translation as any],
  ['Product_Translation', prisma.product_Translation as any],
  ['Local_Specialty_Translation', prisma.local_Specialty_Translation as any],
  ['Cultural_Art_Translation', prisma.cultural_Art_Translation as any],
  ['Event', prisma.event as any],
  ['Event_Translation', prisma.event_Translation as any],
  ['Exhibit_Space', prisma.exhibit_Space as any],
  ['Exhibit_Space_Translation', prisma.exhibit_Space_Translation as any],
  ['Exhibit_Item_Translation', prisma.exhibit_Item_Translation as any],
];

async function main() {
  let total = 0;
  for (const [name, delegate] of targets) {
    const rows = await delegate.findMany({ where: { slug: { contains: '%' } } });
    for (const row of rows) {
      const fixed = normalizeSlug(row.slug, row.language_code);
      if (!fixed || fixed === row.slug) continue;
      total++;
      console.log(`[${name}] ${row.id}: ${row.slug} -> ${fixed}`);
      if (APPLY) {
        try {
          await delegate.update({ where: { id: row.id }, data: { slug: fixed } });
        } catch (e: any) {
          console.error(`  ! Lỗi cập nhật (có thể trùng slug unique): ${e?.message}`);
        }
      }
    }
  }
  console.log(`\n${total} slug cần sửa${APPLY ? ' — đã ghi vào DB.' : ' (chạy lại với --apply để ghi).'}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
