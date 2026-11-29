import { redirect } from '@/i18n/navigation';

interface PageProps {
  params: Promise<{ locale: string }>;
}

// Trạng thái hồ sơ (cửa hàng / dịch vụ / HDV) đã chuyển vào trang Hồ sơ: /account/partner
export default async function HistoryRegisterPage({ params }: PageProps) {
  const { locale } = await params;
  redirect({ href: '/account/partner', locale });
}
