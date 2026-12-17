import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { redirect } from '@/i18n/navigation';
import { checkUser } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { SellerStatsClient } from '@/components/seller/SellerStatsClient';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('account');
  return { title: 'Thống kê cửa hàng', robots: { index: false } };
}

export default async function SellerStatsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const userId = await checkUser();
  if (!userId) redirect({ href: '/auth/login?next=/account/seller-stats', locale });

  // Kiểm tra user có shop không
  const shop = await prisma.shop.findUnique({
    where: { user_id: userId! },
    select: {
      id: true,
      views: true,
      rating: true,
      total_reviews: true,
      featured_products_count: true,
      created_at: true,
    },
  });

  if (!shop) {
    redirect({ href: '/market/register', locale });
  }

  const shopId = shop!.id;

  // Load initial stats
  const [totalProducts, activeProducts, featuredProducts, totalProductViews] = await Promise.all([
    prisma.product.count({ where: { shop_id: shopId, status: { not: 'deleted' } } }),
    prisma.product.count({ where: { shop_id: shopId, status: 'active' } }),
    prisma.product.count({ where: { shop_id: shopId, status: 'active', is_featured: true } }),
    prisma.product.aggregate({ where: { shop_id: shopId, status: { not: 'deleted' } }, _sum: { views: true } }),
  ]);

  const topViewedProducts = await prisma.product.findMany({
    where: { shop_id: shopId, status: 'active' },
    orderBy: { views: 'desc' },
    take: 5,
    include: { translations: { where: { language_code: locale } } },
  });

  const recentReviews = await prisma.review.findMany({
    where: {
      reviewable_type: { in: ['Shop', 'App\\Models\\Shop'] },
      reviewable_id: shopId,
      is_approved: true,
    },
    orderBy: { created_at: 'desc' },
    take: 5,
    include: {
      user: { select: { username: true, avatar: true } },
    },
  });

  const initialData = {
    shop: {
      id: shopId,
      views: shop!.views || 0,
      rating: Number(shop!.rating || 0),
      total_reviews: shop!.total_reviews || 0,
      created_at: shop!.created_at.toISOString(),
    },
    products: {
      total: totalProducts,
      active: activeProducts,
      featured: featuredProducts,
      total_views: totalProductViews._sum.views || 0,
    },
    top_viewed_products: topViewedProducts.map((p) => ({
      id: p.id,
      name: p.translations[0]?.name || 'N/A',
      image: p.image,
      views: p.views || 0,
      price: Number(p.price),
    })),
    recent_reviews: recentReviews.map((r) => ({
      id: r.id,
      rating: r.rating,
      comment: r.review_content,
      created_at: r.created_at.toISOString(),
      user: {
        username: r.user?.username || 'Ẩn danh',
        avatar: r.user?.avatar,
      },
    })),
  };

  return <SellerStatsClient initialData={initialData} />;
}
