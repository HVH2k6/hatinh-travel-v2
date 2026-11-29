import type { MetadataRoute } from 'next';
import { LOCALES, SITE_URL } from '@/lib/seo';

export default function robots(): MetadataRoute.Robots {
  // Trang cá nhân / đăng nhập / API không cần lập chỉ mục (mỗi ngôn ngữ có tiền tố riêng)
  const privatePaths = LOCALES.flatMap((l) => [`/${l}/account`, `/${l}/auth`, `/${l}/confirm`]);

  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/api/', ...privatePaths] },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
