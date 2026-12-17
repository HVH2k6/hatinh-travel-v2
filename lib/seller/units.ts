import prisma from '@/lib/prisma';

/** Đơn vị tính đang dùng, tên theo ngôn ngữ (thiếu bản dịch thì lấy tiếng Việt / mã) */
export async function getUnitOptions(locale: string) {
  const units = await prisma.unit.findMany({
    where: { is_active: true },
    include: { translations: { where: { language_code: { in: [locale, 'vi'] } } } },
    orderBy: { code: 'asc' },
  });
  return units.map((u) => ({
    id: u.id,
    name: u.translations.find((t) => t.language_code === locale)?.name || u.translations.find((t) => t.language_code === 'vi')?.name || u.code,
  }));
}
