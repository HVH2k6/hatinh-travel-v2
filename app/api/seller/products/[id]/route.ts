import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireSeller } from '@/lib/seller/auth';

interface Context {
  params: Promise<{ id: string }>;
}

/**
 * PATCH /api/seller/products/[id]
 * Update product (toggle featured, change status, etc.)
 */
export async function PATCH(request: Request, context: Context) {
  try {
    const { shop } = await requireSeller();
    const { id } = await context.params;
    const body = await request.json();

    // Verify product belongs to seller
    const product = await prisma.product.findUnique({
      where: { id },
      select: { shop_id: true },
    });

    if (!product || product.shop_id !== shop!.id) {
      return NextResponse.json({ success: false, message: 'Không tìm thấy sản phẩm' }, { status: 404 });
    }

    // Update product
    const updateData: any = {};
    if (body.is_featured !== undefined) updateData.is_featured = body.is_featured;
    if (body.status !== undefined) updateData.status = body.status;

    const updated = await prisma.product.update({
      where: { id },
      data: { ...updateData, updated_at: new Date() },
    });

    return NextResponse.json({ success: true, data: updated });
  } catch (error: any) {
    if (error.message === 'UNAUTHORIZED') {
      return NextResponse.json({ success: false, message: 'Vui lòng đăng nhập' }, { status: 401 });
    }
    if (error.message === 'NOT_SELLER') {
      return NextResponse.json({ success: false, message: 'Bạn chưa đăng ký bán hàng' }, { status: 403 });
    }
    console.error('Error updating product:', error);
    return NextResponse.json({ success: false, message: 'Internal Server Error' }, { status: 500 });
  }
}

/**
 * DELETE /api/seller/products/[id]
 * Delete product (or set status to 'deleted')
 */
export async function DELETE(request: Request, context: Context) {
  try {
    const { shop } = await requireSeller();
    const { id } = await context.params;

    // Verify product belongs to seller
    const product = await prisma.product.findUnique({
      where: { id },
      select: { shop_id: true },
    });

    if (!product || product.shop_id !== shop!.id) {
      return NextResponse.json({ success: false, message: 'Không tìm thấy sản phẩm' }, { status: 404 });
    }

    // Soft delete: set status to 'deleted' (or hard delete if preferred)
    await prisma.product.update({
      where: { id },
      data: { status: 'deleted', updated_at: new Date() },
    });

    return NextResponse.json({ success: true, message: 'Đã xoá sản phẩm' });
  } catch (error: any) {
    if (error.message === 'UNAUTHORIZED') {
      return NextResponse.json({ success: false, message: 'Vui lòng đăng nhập' }, { status: 401 });
    }
    if (error.message === 'NOT_SELLER') {
      return NextResponse.json({ success: false, message: 'Bạn chưa đăng ký bán hàng' }, { status: 403 });
    }
    console.error('Error deleting product:', error);
    return NextResponse.json({ success: false, message: 'Internal Server Error' }, { status: 500 });
  }
}
