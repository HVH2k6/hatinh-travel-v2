import type { Metadata } from 'next';
import prisma from '@/lib/prisma';
import { checkSeller } from '@/lib/seller/auth';
import { SellerProductsClient } from '@/components/seller/SellerProductsClient';

export const metadata: Metadata = {
  title: 'Quản lý sản phẩm',
  robots: { index: false },
};

export default async function SellerProductsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const { shop } = await checkSeller();

  if (!shop) return null;

  // Load products
  const products = await prisma.product.findMany({
    where: { shop_id: shop.id, status: { not: 'deleted' } },
    orderBy: { created_at: 'desc' },
    take: 200,
    include: {
      translations: { where: { language_code: locale } },
      unit: { include: { translations: { where: { language_code: locale } } } },
    },
  });

  const formattedProducts = products.map((p) => ({
    id: p.id,
    name: p.translations[0]?.name || 'N/A',
    slug: p.translations[0]?.slug || '',
    image: p.image,
    price: Number(p.price),
    unit: p.unit?.translations[0]?.name || '',
    status: p.status || 'active',
    isFeatured: p.is_featured || false,
    views: p.views || 0,
    createdAt: p.created_at.toISOString(),
  }));

  return <SellerProductsClient initialProducts={formattedProducts} />;
}
