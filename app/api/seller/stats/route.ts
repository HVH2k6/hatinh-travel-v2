import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { checkUser } from '@/lib/auth';

/**
 * GET /api/seller/stats
 * Thống kê cho seller: views, reviews, sản phẩm nổi bật, doanh số (nếu có)
 * Yêu cầu: user đã đăng nhập và có shop
 */
export async function GET() {
  try {
    const userId = await checkUser();
    if (!userId) {
      return NextResponse.json({ success: false, message: 'Vui lòng đăng nhập' }, { status: 401 });
    }

    // Kiểm tra user có shop không
    const shop = await prisma.shop.findUnique({
      where: { user_id: userId },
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
      return NextResponse.json({ success: false, message: 'Bạn chưa có cửa hàng' }, { status: 404 });
    }

    // Thống kê sản phẩm
    const [totalProducts, activeProducts, featuredProducts, totalProductViews] = await Promise.all([
      prisma.product.count({ where: { shop_id: shop.id } }),
      prisma.product.count({ where: { shop_id: shop.id, status: 'active' } }),
      prisma.product.count({ where: { shop_id: shop.id, status: 'active', is_featured: true } }),
      prisma.product.aggregate({ where: { shop_id: shop.id }, _sum: { views: true } }),
    ]);

    // Top 5 sản phẩm có lượt xem nhiều nhất
    const topViewedProducts = await prisma.product.findMany({
      where: { shop_id: shop.id, status: 'active' },
      orderBy: { views: 'desc' },
      take: 5,
      include: { translations: { where: { language_code: 'vi' } } },
    });

    // Đánh giá gần nhất
    const recentReviews = await prisma.review.findMany({
      where: {
        reviewable_type: { in: ['Shop', 'App\\Models\\Shop'] },
        reviewable_id: shop.id,
        is_approved: true,
      },
      orderBy: { created_at: 'desc' },
      take: 5,
      include: {
        user: { select: { username: true, avatar: true } },
      },
    });

    return NextResponse.json({
      success: true,
      data: {
        shop: {
          id: shop.id,
          views: shop.views || 0,
          rating: Number(shop.rating || 0),
          total_reviews: shop.total_reviews || 0,
          created_at: shop.created_at,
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
          created_at: r.created_at,
          user: {
            username: r.user?.username || 'Ẩn danh',
            avatar: r.user?.avatar,
          },
        })),
      },
    });
  } catch (error) {
    console.error('Error fetching seller stats:', error);
    return NextResponse.json({ success: false, message: 'Internal Server Error' }, { status: 500 });
  }
}
