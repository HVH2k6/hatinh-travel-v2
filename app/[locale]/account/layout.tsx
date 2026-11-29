import { getTranslations } from 'next-intl/server';
import { redirect } from '@/i18n/navigation';
import { checkUser } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { PageHeader } from '@/components/layout/page-header';
import { AccountNav } from '@/components/account/account-nav';
import { canCreateService } from '@/lib/partner/services';

export default async function AccountLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const userId = await checkUser();

  // Chưa đăng nhập (hoặc phiên hết hạn) → sang trang đăng nhập, đăng nhập xong quay lại /account
  if (!userId) {
    redirect({ href: '/auth/login?next=/account', locale });
  }

  const [t, servicePartner, shop] = await Promise.all([
    getTranslations('account'),
    canCreateService(userId!),
    prisma.shop.findUnique({ where: { user_id: userId! }, select: { id: true, status: true } }),
  ]);

  const hasSeller = !!shop && shop.status === 'active';

  return (
    <>
      <PageHeader title={t('title')} crumbs={[{ label: t('title') }]} />
      <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-4 py-8 pb-20 sm:px-6 lg:flex-row lg:items-start">
        <div className="lg:sticky lg:top-24 lg:w-60 lg:shrink-0">
          <AccountNav showServices={servicePartner.allowed} showSeller={hasSeller} />
        </div>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </>
  );
}
