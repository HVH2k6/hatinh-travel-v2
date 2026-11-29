import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireSeller } from '@/lib/seller/auth';

/**
 * PATCH /api/seller/shop/settings
 * Update shop settings (contact info, policies)
 */
export async function PATCH(request: Request) {
  try {
    const { shop } = await requireSeller();
    const body = await request.json();

    const updateData: any = {};

    // Contact info
    if (body.phone_number !== undefined) updateData.phone_number = body.phone_number;
    if (body.contact_email !== undefined) updateData.contact_email = body.contact_email;
    if (body.zalo_link !== undefined) updateData.zalo_link = body.zalo_link || null;

    // Policies
    if (body.delivery_policy !== undefined) {
      updateData.delivery_policy = typeof body.delivery_policy === 'string' ? body.delivery_policy.slice(0, 2000) : null;
    }
    if (body.return_policy !== undefined) {
      updateData.return_policy = typeof body.return_policy === 'string' ? body.return_policy.slice(0, 2000) : null;
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json({ success: false, message: 'Không có dữ liệu để cập nhật' }, { status: 400 });
    }

    updateData.updated_at = new Date();

    const updated = await prisma.shop.update({
      where: { id: shop!.id },
      data: updateData,
    });

    return NextResponse.json({
      success: true,
      message: 'Đã cập nhật thông tin cửa hàng',
      data: updated,
    });
  } catch (error: any) {
    if (error.message === 'UNAUTHORIZED') {
      return NextResponse.json({ success: false, message: 'Vui lòng đăng nhập' }, { status: 401 });
    }
    if (error.message === 'NOT_SELLER') {
      return NextResponse.json({ success: false, message: 'Bạn chưa đăng ký bán hàng' }, { status: 403 });
    }
    console.error('Error updating shop settings:', error);
    return NextResponse.json({ success: false, message: 'Internal Server Error' }, { status: 500 });
  }
}
