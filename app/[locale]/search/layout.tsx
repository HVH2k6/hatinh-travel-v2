import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { buildMetadata } from '@/lib/seo';

// Trang kết quả tìm kiếm phụ thuộc truy vấn → không lập chỉ mục (trang là Client Component nên metadata nằm ở layout)
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'nav' });
  return buildMetadata({ locale, paths: '/search', title: t('search'), description: t('search_desc'), noIndex: true });
}

export default function SearchLayout({ children }: { children: React.ReactNode }) {
  return children;
}
