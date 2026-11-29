import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

interface Context {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/local-specialties/[id]/products?lang=vi&limit=10
 * Lấy danh sách sản phẩm đang bán đặc sản này (mục "Mua ở đâu?")
 */
export async function GET(request: Request, context: Context) {
  try {
    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const lang = searchParams.get('lang') || 'vi';
    const limit = Math.min(50, Math.max(1, Number(searchParams.get('limit')) || 10));

    // Kiểm tra đặc sản có tồn tại không
    const specialty = await prisma.local_Specialty.findUnique({
      where: { id, status: 'active' },
      select: { id: true },
    });

    if (!specialty) {
      return NextResponse.json(
        { success: false, message: 'Đặc sản không tồn tại hoặc đã bị ẩn' },
        { status: 404 },
      );
    }

    // Lấy danh sách sản phẩm liên kết với đặc sản này
    const productSpecialties = await prisma.product_Specialty.findMany({
      where: { specialty_id: id },
      take: limit,
      orderBy: { created_at: 'desc' },
      include: {
        product: {
          include: {
            translations: true,
            unit: { include: { translations: true } },
            shop: {
              include: {
                translations: true,
                address: { include: { ward: true } },
              },
            },
          },
        },
      },
    });

    const products = productSpecialties
      .filter((ps) => ps.product.status === 'active' && ps.product.shop.status === 'active')
      .map((ps) => {
        const product = ps.product;
        const productTrans = product.translations.find((t: any) => t.language_code === lang) || product.translations[0];
        const unitTrans = product.unit?.translations.find((t: any) => t.language_code === lang) || product.unit?.translations[0];
        const shopTrans = product.shop.translations.find((t: any) => t.language_code === lang) || product.shop.translations[0];

        return {
          id: product.id,
          name: productTrans?.name || '',
          slug: productTrans?.slug || '',
          description: productTrans?.description || '',
          price: Number(product.price),
          image: product.image,
          unit: unitTrans?.name || '',
          is_featured: product.is_featured,
          shop: {
            id: product.shop.id,
            name: shopTrans?.name || '',
            slug: shopTrans?.slug || '',
            logo_url: product.shop.logo_url,
            phone_number: product.shop.phone_number,
            zalo_link: product.shop.zalo_link,
            rating: Number(product.shop.rating || 0),
            location: {
              ward_name: product.shop.address?.ward?.name || '',
              district: product.shop.address?.ward?.district_name || '',
            },
          },
        };
      });

    return NextResponse.json({
      success: true,
      data: products,
      total: products.length,
    });
  } catch (error) {
    console.error('Error fetching products for specialty:', error);
    return NextResponse.json({ success: false, message: 'Internal Server Error' }, { status: 500 });
  }
}
