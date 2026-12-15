import { unstable_cache } from 'next/cache';
import prisma from '@/lib/prisma';

export const LANGUAGES_TAG = 'languages';
// Admin sửa từ app bên ngoài → hết hạn cache ngay để request kế tiếp đọc lại DB
export const LANGUAGES_REVALIDATE = { expire: 0 } as const;

// Root layout chạy trên MỌI request: cache danh sách ngôn ngữ thay vì query DB mỗi lần
const loadActiveLanguages = unstable_cache(
  async () =>
    prisma.language.findMany({
      where: { is_active: true },
      orderBy: { created_at: 'desc' },
      select: { code: true, name: true, flag_icon: true },
    }),
  ['active-languages'],
  { revalidate: 3600, tags: [LANGUAGES_TAG] },
);

export async function getActiveLanguages() {
  try {
    return await loadActiveLanguages();
  } catch (error) {
    console.error('Lỗi lấy danh sách ngôn ngữ:', error);
    return [];
  }
}
