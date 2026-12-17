import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { handleOptions, withCors } from '@/lib/cors';
import { findOwnProduct, PRODUCT_STATUSES, requireSellerShop, SellerError, sellerErrorResponse, updateProduct } from '@/lib/seller/products';

interface Context {
  params: Promise<{ id: string }>;
}

const fail = (request: Request, error: unknown) => {
  const { status, message } = sellerErrorResponse(error);
  return withCors(NextResponse.json({ success: false, message }, { status }), request);
};

export async function OPTIONS(request: Request) {
  return handleOptions(request);
}

/** GET /api/seller/products/[id] — chi tiết sản phẩm của chính shop */
export async function GET(request: Request, context: Context) {
  try {
    const shop = await requireSellerShop();
    const product = await findOwnProduct(shop.id, (await context.params).id);
    if (!product) throw new SellerError(404, 'Không tìm thấy sản phẩm');
    return withCors(NextResponse.json({ success: true, data: product }), request);
  } catch (error) {
    return fail(request, error);
  }
}

/** PUT /api/seller/products/[id] — sửa toàn bộ sản phẩm (web + dashboard) */
export async function PUT(request: Request, context: Context) {
  try {
    const shop = await requireSellerShop();
    const product = await updateProduct(shop.id, (await context.params).id, await request.json());
    return withCors(NextResponse.json({ success: true, message: 'Cập nhật sản phẩm thành công', data: product }), request);
  } catch (error) {
    return fail(request, error);
  }
}

/** PATCH /api/seller/products/[id] — đổi nhanh nổi bật / trạng thái */
export async function PATCH(request: Request, context: Context) {
  try {
    const shop = await requireSellerShop();
    const { id } = await context.params;
    if (!(await findOwnProduct(shop.id, id))) throw new SellerError(404, 'Không tìm thấy sản phẩm');

    const body = await request.json().catch(() => ({}));
    const data: { is_featured?: boolean; status?: string } = {};
    if (typeof body.is_featured === 'boolean') data.is_featured = body.is_featured;
    if (body.status !== undefined) {
      if (!PRODUCT_STATUSES.includes(body.status)) throw new SellerError(400, 'Trạng thái không hợp lệ');
      data.status = body.status;
    }

    const updated = await prisma.product.update({ where: { id }, data: { ...data, updated_at: new Date() } });
    return withCors(NextResponse.json({ success: true, data: updated }), request);
  } catch (error) {
    return fail(request, error);
  }
}

/** DELETE /api/seller/products/[id] — xoá mềm (status = 'deleted') */
export async function DELETE(request: Request, context: Context) {
  try {
    const shop = await requireSellerShop();
    const { id } = await context.params;
    if (!(await findOwnProduct(shop.id, id))) throw new SellerError(404, 'Không tìm thấy sản phẩm');
    await prisma.product.update({ where: { id }, data: { status: 'deleted', is_featured: false, updated_at: new Date() } });
    return withCors(NextResponse.json({ success: true, message: 'Đã xoá sản phẩm' }), request);
  } catch (error) {
    return fail(request, error);
  }
}
