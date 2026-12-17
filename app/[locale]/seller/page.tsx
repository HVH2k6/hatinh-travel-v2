import type { Metadata } from 'next';
import prisma from '@/lib/prisma';
import { checkSeller } from '@/lib/seller/auth';
import { SellerDashboard } from '@/components/seller/SellerDashboard';

export const metadata: Metadata = {
  title: 'Dashboard Seller',
  robots: { index: false },
};

export default async function SellerDashboardPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const { shop } = await checkSeller();

  if (!shop) return null;

  // Load dashboard data
  const [
    shopDetail,
    productStats,
    topProducts,
    recentReviews,
    recentOrders, // TODO: nếu có order system
  ] = await Promise.all([
    prisma.shop.findUnique({
      where: { id: shop.id },
      select: {
        id: true,
        views: true,
        rating: true,
        total_reviews: true,
        featured_products_count: true,
        created_at: true,
        translations: { where: { language_code: locale } },
      },
    }),
    prisma.product.aggregate({
      where: { shop_id: shop.id, status: { not: 'deleted' } },
      _count: { id: true },
      _sum: { views: true },
    }).then(async (agg) => {
      const [active, featured, outOfStock] = await Promise.all([
        prisma.product.count({ where: { shop_id: shop.id, status: 'active' } }),
        prisma.product.count({ where: { shop_id: shop.id, status: 'active', is_featured: true } }),
        prisma.product.count({ where: { shop_id: shop.id, status: 'inactive' } }),
      ]);
      return {
        total: agg._count.id,
        active,
        featured,
        outOfStock,
        totalViews: agg._sum.views || 0,
      };
    }),
    prisma.product.findMany({
      where: { shop_id: shop.id, status: 'active' },
      orderBy: { views: 'desc' },
      take: 5,
      include: { translations: { where: { language_code: locale } } },
    }),
    prisma.review.findMany({
      where: {
        reviewable_type: { in: ['Shop', 'App\\Models\\Shop'] },
        reviewable_id: shop.id,
        is_approved: true,
      },
      orderBy: { created_at: 'desc' },
      take: 5,
      include: { user: { select: { username: true, avatar: true } } },
    }),
    Promise.resolve([]), // Placeholder for orders
  ]);

  const dashboardData = {
    shop: {
      id: shopDetail!.id,
      name: shopDetail!.translations[0]?.name || 'Cửa hàng',
      views: shopDetail!.views || 0,
      rating: Number(shopDetail!.rating || 0),
      totalReviews: shopDetail!.total_reviews || 0,
      featuredProductsCount: shopDetail!.featured_products_count || 0,
      joinedDate: shopDetail!.created_at.toISOString(),
    },
    products: productStats,
    topProducts: topProducts.map((p) => ({
      id: p.id,
      name: p.translations[0]?.name || 'N/A',
      image: p.image,
      views: p.views || 0,
      price: Number(p.price),
      isFeatured: p.is_featured ?? false,
    })),
    recentReviews: recentReviews.map((r) => ({
      id: r.id,
      rating: r.rating,
      comment: r.review_content,
      createdAt: r.created_at.toISOString(),
      user: {
        username: r.user?.username || 'Ẩn danh',
        avatar: r.user?.avatar,
      },
    })),
    recentOrders: recentOrders, // Empty for now
  };

  return <SellerDashboard data={dashboardData} />;
}
