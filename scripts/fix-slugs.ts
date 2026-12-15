/**
 * Chuẩn hoá lại slug cũ bị sai do lỗi isNonLatin() trước đây:
 *  - slug tiếng Việt còn dấu (vd: "thuê-xe-máy-hà-tĩnh-hồng-lĩnh-moto")
 *  - slug bản dịch ja/ko/ru... chứa tên tiếng Việt có dấu (vd: "ngã-ba-đồng-lộc")
 *  - slug có chữ hoa / ký tự lạ (vd: "Muc-Mot-Nang-Ky-Anh-(500g)")
 *
 * Mặc định CHỈ IN RA những gì sẽ đổi (dry-run). Thêm --apply để ghi vào DB.
 *   npx tsx scripts/fix-slugs.ts
 *   npx tsx scripts/fix-slugs.ts --apply
 *
 * Lưu ý: đổi slug làm URL cũ của các mục này không còn đúng (trang sẽ báo không tìm thấy).
 */
import prisma from '../lib/prisma';
import { generateSlug } from '../lib/slug';

const APPLY = process.argv.includes('--apply');

type Row = { id: string; slug: string | null; language_code?: string };
type Delegate = {
  findMany(args: unknown): Promise<Row[]>;
  update(args: unknown): Promise<unknown>;
};

// Bảng bản dịch: slug duy nhất theo từng ngôn ngữ. Bảng gốc (Event, Exhibit_Space): slug duy nhất toàn bảng.
const TABLES: { name: string; delegate: Delegate; perLanguage: boolean }[] = [
  { name: 'Tourist_Attraction_Translation', delegate: prisma.tourist_Attraction_Translation as unknown as Delegate, perLanguage: true },
  { name: 'Local_Specialty_Translation', delegate: prisma.local_Specialty_Translation as unknown as Delegate, perLanguage: true },
  { name: 'Cultural_Art_Translation', delegate: prisma.cultural_Art_Translation as unknown as Delegate, perLanguage: true },
  { name: 'Category_Translation', delegate: prisma.category_Translation as unknown as Delegate, perLanguage: true },
  { name: 'Attraction_Type_Translation', delegate: prisma.attraction_Type_Translation as unknown as Delegate, perLanguage: true },
  { name: 'Shop_Translation', delegate: prisma.shop_Translation as unknown as Delegate, perLanguage: true },
  { name: 'Product_Translation', delegate: prisma.product_Translation as unknown as Delegate, perLanguage: true },
  { name: 'Blog_Translation', delegate: prisma.blog_Translation as unknown as Delegate, perLanguage: true },
  { name: 'Event_Translation', delegate: prisma.event_Translation as unknown as Delegate, perLanguage: true },
  { name: 'Exhibit_Space_Translation', delegate: prisma.exhibit_Space_Translation as unknown as Delegate, perLanguage: true },
  { name: 'Exhibit_Item_Translation', delegate: prisma.exhibit_Item_Translation as unknown as Delegate, perLanguage: true },
  { name: 'Service_Provider_Translation', delegate: prisma.service_Provider_Translation as unknown as Delegate, perLanguage: true },
  { name: 'Event', delegate: prisma.event as unknown as Delegate, perLanguage: false },
  { name: 'Exhibit_Space', delegate: prisma.exhibit_Space as unknown as Delegate, perLanguage: false },
];

async function main() {
  let total = 0;
  for (const t of TABLES) {
    const rows = await t.delegate.findMany({
      select: t.perLanguage ? { id: true, slug: true, language_code: true } : { id: true, slug: true },
    });
    const scope = (r: Row) => (t.perLanguage ? r.language_code ?? '' : '');
    const taken = new Set(rows.filter((r) => r.slug).map((r) => `${scope(r)}|${r.slug}`));

    for (const r of rows) {
      if (!r.slug) continue;
      const fixed = generateSlug(r.slug, r.language_code ?? 'vi');
      if (!fixed || fixed === r.slug) continue;

      let candidate = fixed;
      for (let n = 2; taken.has(`${scope(r)}|${candidate}`); n++) candidate = `${fixed}-${n}`;

      total++;
      console.log(`${t.name} [${r.language_code ?? '-'}] ${r.slug}  →  ${candidate}`);
      if (APPLY) {
        await t.delegate.update({ where: { id: r.id }, data: { slug: candidate } });
        taken.delete(`${scope(r)}|${r.slug}`);
        taken.add(`${scope(r)}|${candidate}`);
      } else {
        taken.add(`${scope(r)}|${candidate}`);
      }
    }
  }
  console.log(APPLY ? `\nĐã cập nhật ${total} slug.` : `\n${total} slug sẽ được đổi. Chạy lại với --apply để ghi vào DB.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
