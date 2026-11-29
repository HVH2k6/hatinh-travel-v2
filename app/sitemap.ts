import type { MetadataRoute } from 'next';
import prisma from '@/lib/prisma';
import { LOCALES, localizedUrl, absoluteImage } from '@/lib/seo';

// Sitemap dựng từ DB, làm mới mỗi giờ
export const revalidate = 3600;

type Entry = MetadataRoute.Sitemap[number];

const STATIC_PAGES: { path: string; changeFrequency: Entry['changeFrequency']; priority: number }[] = [
  { path: '', changeFrequency: 'daily', priority: 1 },
  { path: '/tourist-attractions', changeFrequency: 'daily', priority: 0.9 },
  { path: '/local-specialty', changeFrequency: 'weekly', priority: 0.8 },
  { path: '/cultural-arts', changeFrequency: 'weekly', priority: 0.8 },
  { path: '/market', changeFrequency: 'daily', priority: 0.7 },
  { path: '/blog', changeFrequency: 'daily', priority: 0.8 },
  { path: '/ban-do', changeFrequency: 'weekly', priority: 0.6 },
  { path: '/thong-tin-thuc-te', changeFrequency: 'monthly', priority: 0.6 },
  { path: '/about', changeFrequency: 'yearly', priority: 0.4 },
  { path: '/contact', changeFrequency: 'yearly', priority: 0.4 },
  { path: '/terms', changeFrequency: 'yearly', priority: 0.2 },
  { path: '/privacy', changeFrequency: 'yearly', priority: 0.2 },
];

interface Item {
  base: string;
  updatedAt?: Date | null;
  image?: string | null;
  // locale → slug (chỉ ngôn ngữ có bản dịch thật)
  slugs: Record<string, string>;
  changeFrequency: Entry['changeFrequency'];
  priority: number;
}

// Mỗi bản dịch một URL, kèm hreflang tới các bản dịch còn lại của cùng nội dung
function expand(items: Item[]): Entry[] {
  return items.flatMap((item) => {
    const languages = Object.fromEntries(
      Object.entries(item.slugs)
        .filter(([locale]) => LOCALES.includes(locale))
        .map(([locale, slug]) => [locale, localizedUrl(locale, `${item.base}/${slug}`)]),
    );
    return Object.entries(languages).map(([locale]) => ({
      url: languages[locale],
      lastModified: item.updatedAt ?? undefined,
      changeFrequency: item.changeFrequency,
      priority: item.priority,
      images: item.image ? [absoluteImage(item.image)!] : undefined,
      alternates: { languages },
    }));
  });
}

const toSlugMap = (translations: { language_code: string; slug: string }[]) =>
  Object.fromEntries(translations.map((t) => [t.language_code, t.slug]));

// Một nguồn dữ liệu lỗi (vd. DB tạm thời không kết nối) không được làm hỏng cả sitemap
async function safe<T>(label: string, run: () => Promise<T[]>): Promise<T[]> {
  try {
    return await run();
  } catch (error) {
    console.error(`sitemap: lỗi lấy ${label}`, error);
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const slugSelect = { select: { language_code: true, slug: true } } as const;

  const [attractions, specialties, arts, blogs, shops, products] = await Promise.all([
    safe('địa điểm', async () => {
      const rows = await prisma.tourist_Attraction.findMany({
        where: { is_active: true },
        select: { image: true, updated_at: true, translations: slugSelect },
      });
      return rows.map<Item>((r) => ({ base: '/tourist-attractions', updatedAt: r.updated_at, image: r.image, slugs: toSlugMap(r.translations), changeFrequency: 'weekly', priority: 0.8 }));
    }),
    safe('đặc sản', async () => {
      const rows = await prisma.local_Specialty.findMany({
        where: { status: 'active' },
        select: { image: true, updated_at: true, translations: slugSelect },
      });
      return rows.map<Item>((r) => ({ base: '/local-specialty', updatedAt: r.updated_at, image: r.image, slugs: toSlugMap(r.translations), changeFrequency: 'weekly', priority: 0.7 }));
    }),
    safe('văn hoá', async () => {
      const rows = await prisma.cultural_Art.findMany({
        where: { is_active: true },
        select: { image: true, updated_at: true, translations: slugSelect },
      });
      return rows.map<Item>((r) => ({ base: '/cultural-arts', updatedAt: r.updated_at, image: r.image, slugs: toSlugMap(r.translations), changeFrequency: 'monthly', priority: 0.7 }));
    }),
    safe('bài viết', async () => {
      const rows = await prisma.blog.findMany({
        where: { is_active: true },
        select: { slug: true, image: true, updated_at: true, translations: slugSelect },
      });
      return rows.map<Item>((r) => ({
        base: '/blog',
        updatedAt: r.updated_at,
        image: r.image,
        // Bài chưa có bản dịch nào vẫn có URL tiếng Việt từ slug gốc
        slugs: { vi: r.slug, ...toSlugMap(r.translations) },
        changeFrequency: 'monthly',
        priority: 0.7,
      }));
    }),
    safe('cửa hàng', async () => {
      const rows = await prisma.shop.findMany({
        where: { status: 'active' },
        select: { logo_url: true, updated_at: true, translations: slugSelect },
      });
      return rows.map<Item>((r) => ({ base: '/market', updatedAt: r.updated_at, image: r.logo_url, slugs: toSlugMap(r.translations), changeFrequency: 'weekly', priority: 0.5 }));
    }),
    safe('sản phẩm', async () => {
      const rows = await prisma.product.findMany({
        where: { status: 'active' },
        select: { updated_at: true, translations: slugSelect },
      });
      return rows.map<Item>((r) => ({ base: '/products', updatedAt: r.updated_at, slugs: toSlugMap(r.translations), changeFrequency: 'weekly', priority: 0.5 }));
    }),
  ]);

  const staticEntries: Entry[] = STATIC_PAGES.flatMap(({ path, changeFrequency, priority }) => {
    const languages = Object.fromEntries(LOCALES.map((locale) => [locale, localizedUrl(locale, path)]));
    return LOCALES.map((locale) => ({ url: languages[locale], changeFrequency, priority, alternates: { languages } }));
  });

  return [...staticEntries, ...expand([...attractions, ...specialties, ...arts, ...blogs, ...shops, ...products])];
}
