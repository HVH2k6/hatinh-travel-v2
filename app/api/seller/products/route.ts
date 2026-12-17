import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { createProduct, requireSellerShop, sellerErrorResponse } from '@/lib/seller/products';
import { handleOptions, withCors } from '@/lib/cors';

export async function OPTIONS(request: Request) {
  return handleOptions(request);
}

export async function GET(request: Request) {
  try {
    const shop = await requireSellerShop();

    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '10', 10) || 10));
    const skip = (page - 1) * limit;

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where: { shop_id: shop.id, status: { not: 'deleted' } },
        include: {
          translations: true,
          unit: {
            include: { translations: true }
          }
        },
        orderBy: { created_at: 'desc' },
        skip,
        take: limit
      }),
      prisma.product.count({
        where: { shop_id: shop.id, status: { not: 'deleted' } }
      })
    ]);

    return withCors(NextResponse.json({
      success: true,
      data: products,
      total,
      page,
      last_page: Math.ceil(total / limit) || 1
    }), request);

  } catch (error) {
    const { status, message } = sellerErrorResponse(error);
    return withCors(NextResponse.json({ success: false, message }, { status }), request);
  }
}

export async function POST(request: Request) {
  try {
    const shop = await requireSellerShop();
    const product = await createProduct(shop.id, await request.json());
    return withCors(NextResponse.json({ success: true, message: 'Thêm sản phẩm thành công', data: product }), request);
  } catch (error) {
    const { status, message } = sellerErrorResponse(error);
    return withCors(NextResponse.json({ success: false, message }, { status }), request);
  }
}
