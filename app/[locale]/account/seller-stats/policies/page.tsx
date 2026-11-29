import type { Metadata } from 'next';
import { redirect } from '@/i18n/navigation';
import { checkUser } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { SellerPoliciesClient } from '@/components/seller/SellerPoliciesClient';

export const metadata: Metadata = {
  title: 'Chính sách cửa hàng',
  robots: { index: false },
};

export default async function SellerPoliciesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const userId = await checkUser();
  if (!userId) redirect({ href: '/auth/login?next=/account/seller-stats/policies', locale });

  const shop = await prisma.shop.findUnique({
    where: { user_id: userId! },
    select: {
      id: true,
      delivery_policy: true,
      return_policy: true,
      zalo_link: true,
    },
  });

  if (!shop) {
    redirect({ href: '/market/register', locale });
  }

  return (
    <SellerPoliciesClient
      initialData={{
        delivery_policy: shop!.delivery_policy || '',
        return_policy: shop!.return_policy || '',
        zalo_link: shop!.zalo_link || '',
      }}
    />
  );
}
