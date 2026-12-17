import type { Metadata } from 'next';
import { redirect } from '@/i18n/navigation';
import { checkSeller } from '@/lib/seller/auth';
import prisma from '@/lib/prisma';
import { SellerSettingsClient } from '@/components/seller/SellerSettingsClient';

export const metadata: Metadata = {
  title: 'Cài đặt cửa hàng',
  robots: { index: false },
};

export default async function SellerSettingsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const { shop, userId } = await checkSeller();

  if (!shop || !userId) {
    redirect({ href: '/auth/login', locale });
  }

  const wards = await prisma.ward.findMany({ select: { code: true, name: true, district_name: true }, orderBy: [{ district_name: 'asc' }, { name: 'asc' }] });

  const shopDetail = await prisma.shop.findUnique({
    where: { id: shop!.id },
    include: {
      translations: { where: { language_code: 'vi' } },
      address: { include: { translations: { where: { language_code: 'vi' } } } },
    },
  });

  if (!shopDetail) {
    redirect({ href: '/seller', locale });
  }

  const initialData = {
    id: shopDetail!.id,
    name: shopDetail!.translations[0]?.name || '',
    description: shopDetail!.translations[0]?.description || '',
    phone_number: shopDetail!.phone_number || '',
    contact_email: shopDetail!.contact_email || '',
    zalo_link: shopDetail!.zalo_link || '',
    delivery_policy: shopDetail!.delivery_policy || '',
    return_policy: shopDetail!.return_policy || '',
    logo_url: shopDetail!.logo_url || '',
    cover_image_url: shopDetail!.cover_image_url || '',
    ward_code: shopDetail!.address?.ward_code ?? null,
    address_detail: shopDetail!.address?.translations[0]?.detail || shopDetail!.address?.detail || '',
  };

  return <SellerSettingsClient initialData={initialData} wards={wards} />;
}
