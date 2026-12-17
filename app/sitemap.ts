import type { MetadataRoute } from 'next';
import { unstable_cache } from 'next/cache';
import prisma from '@/lib/prisma';
import { GUIDE_USER_AVATAR, guideAvatarUrl } from '@/lib/guides/avatar';
import { LOCALES, localizedUrl, absoluteImage } from '@/lib/seo';

// Không dựng sẵn lúc build: máy build (vd. Vercel Preview) có thể không kết nối được DB, và sitemap
// ném lỗi khi DB lỗi nên sẽ làm hỏng cả build. Dựng khi có request, dữ liệu cache 1 giờ bằng unstable_cache
// (unstable_cache không lưu kết quả khi hàm ném lỗi → không bao giờ cache bản thiếu URL).
export const dynamic = 'force-dynamic';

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
        .map(([locale, slug]) => [locale, localizedUrl(locale, `${item.base}/${encodeURIComponent(slug)}`)]),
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

// Lấy dữ liệu có thử lại. Nếu vẫn lỗi thì NÉM LỖI chứ không trả mảng rỗng:
// trả [] sẽ khiến Next cache một sitemap thiếu URL suốt `revalidate` (đã xảy ra trên production: 79/175 URL).
// Khi lỗi, request đó trả 500 (bot sẽ thử lại sau) và không có gì bị cache.
async function load<T>(label: string, run: () => Promise<T[]>, attempts = 3): Promise<T[]> {
  for (let i = 1; ; i++) {
    try {
      return await run();
    } catch (error) {
      console.error(`sitemap: lỗi lấy ${label} (lần ${i}/${attempts})`, error);
      if (i >= attempts) throw error;
      await new Promise((r) => setTimeout(r, 500 * i));
    }
  }
}

// Bản dịch có slug riêng thì dùng, không thì dùng slug gốc (Event / Exhibit_Space)
const withRootSlug = (root: string, translations: { language_code: string; slug: string | null }[]) => {
  const map: Record<string, string> = {};
  for (const t of translations) map[t.language_code] = t.slug || root;
  if (!map.vi) map.vi = root;
  return map;
};

async function buildSitemap(): Promise<MetadataRoute.Sitemap> {
  const slugSelect = { select: { language_code: true, slug: true } } as const;

  const [attractions, specialties, arts, blogs, shops, products, events, exhibits, services, guides] = await Promise.all([
    load('địa điểm', async () => {
      const rows = await prisma.tourist_Attraction.findMany({
        where: { is_active: true },
        select: { image: true, updated_at: true, translations: slugSelect },
      });
      return rows.map<Item>((r) => ({ base: '/tourist-attractions', updatedAt: r.updated_at, image: r.image, slugs: toSlugMap(r.translations), changeFrequency: 'weekly', priority: 0.8 }));
    }),
    load('đặc sản', async () => {
      const rows = await prisma.local_Specialty.findMany({
        where: { status: 'active' },
        select: { image: true, updated_at: true, translations: slugSelect },
      });
      return rows.map<Item>((r) => ({ base: '/local-specialty', updatedAt: r.updated_at, image: r.image, slugs: toSlugMap(r.translations), changeFrequency: 'weekly', priority: 0.7 }));
    }),
    load('văn hoá', async () => {
      const rows = await prisma.cultural_Art.findMany({
        where: { is_active: true },
        select: { image: true, updated_at: true, translations: slugSelect },
      });
      return rows.map<Item>((r) => ({ base: '/cultural-arts', updatedAt: r.updated_at, image: r.image, slugs: toSlugMap(r.translations), changeFrequency: 'monthly', priority: 0.7 }));
    }),
    load('bài viết', async () => {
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
    load('cửa hàng', async () => {
      const rows = await prisma.shop.findMany({
        where: { status: 'active' },
        select: { logo_url: true, updated_at: true, translations: slugSelect },
      });
      return rows.map<Item>((r) => ({ base: '/market', updatedAt: r.updated_at, image: r.logo_url, slugs: toSlugMap(r.translations), changeFrequency: 'weekly', priority: 0.5 }));
    }),
    load('sản phẩm', async () => {
      const rows = await prisma.product.findMany({
        where: { status: 'active' },
        select: { updated_at: true, translations: slugSelect },
      });
      return rows.map<Item>((r) => ({ base: '/products', updatedAt: r.updated_at, slugs: toSlugMap(r.translations), changeFrequency: 'weekly', priority: 0.5 }));
    }),
    load('lễ hội', async () => {
      const rows = await prisma.event.findMany({
        where: { is_active: true },
        select: { slug: true, image_url: true, updated_at: true, translations: slugSelect },
      });
      return rows.map<Item>((r) => ({ base: '/events', updatedAt: r.updated_at, image: r.image_url, slugs: withRootSlug(r.slug, r.translations), changeFrequency: 'monthly', priority: 0.7 }));
    }),
    load('không gian trưng bày', async () => {
      const rows = await prisma.exhibit_Space.findMany({
        where: { is_active: true },
        select: { slug: true, cover_image: true, updated_at: true, translations: slugSelect },
      });
      return rows.map<Item>((r) => ({ base: '/exhibits', updatedAt: r.updated_at, image: r.cover_image, slugs: withRootSlug(r.slug, r.translations), changeFrequency: 'monthly', priority: 0.6 }));
    }),
    load('cơ sở dịch vụ', async () => {
      const rows = await prisma.service_Provider.findMany({
        where: { is_active: true },
        select: { cover_image: true, updated_at: true, translations: slugSelect },
      });
      return rows.map<Item>((r) => ({ base: '/services', updatedAt: r.updated_at, image: r.cover_image, slugs: toSlugMap(r.translations), changeFrequency: 'weekly', priority: 0.6 }));
    }),
    load('hướng dẫn viên', async () => {
      const rows = await prisma.guide_Profile.findMany({
        where: { is_active: true },
        select: { slug: true, avatar_url: true, updated_at: true, ...GUIDE_USER_AVATAR },
      });
      // Hồ sơ HDV dùng một slug cho mọi ngôn ngữ
      return rows.map<Item>((r) => ({
        base: '/guides',
        updatedAt: r.updated_at,
        image: guideAvatarUrl(r),
        slugs: Object.fromEntries(LOCALES.map((l) => [l, r.slug])),
        changeFrequency: 'weekly',
        priority: 0.6,
      }));
    }),
  ]);

  const staticEntries: Entry[] = STATIC_PAGES.flatMap(({ path, changeFrequency, priority }) => {
    const languages = Object.fromEntries(LOCALES.map((locale) => [locale, localizedUrl(locale, path)]));
    return LOCALES.map((locale) => ({ url: languages[locale], changeFrequency, priority, alternates: { languages } }));
  });

  return [...staticEntries, ...expand([...attractions, ...specialties, ...arts, ...blogs, ...shops, ...products, ...events, ...exhibits, ...services, ...guides])];
}

const cachedSitemap = unstable_cache(buildSitemap, ['sitemap'], { revalidate: 3600, tags: ['sitemap'] });

export default function sitemap(): Promise<MetadataRoute.Sitemap> {
  return cachedSitemap();
}
