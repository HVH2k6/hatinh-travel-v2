import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { checkUser } from '@/lib/auth';

/**
 * GET /api/seller/shop/policies
 * Lấy chính sách giao hàng & đổi trả của shop
 */
export async function GET() {
  try {
    const userId = await checkUser();
    if (!userId) {
      return NextResponse.json({ success: false, message: 'Vui lòng đăng nhập' }, { status: 401 });
    }

    const shop = await prisma.shop.findUnique({
      where: { user_id: userId },
      select: {
        id: true,
        delivery_policy: true,
        return_policy: true,
        zalo_link: true,
      },
    });

    if (!shop) {
      return NextResponse.json({ success: false, message: 'Bạn chưa có cửa hàng' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      data: {
        delivery_policy: shop.delivery_policy || '',
        return_policy: shop.return_policy || '',
        zalo_link: shop.zalo_link || '',
      },
    });
  } catch (error) {
    console.error('Error fetching shop policies:', error);
    return NextResponse.json({ success: false, message: 'Internal Server Error' }, { status: 500 });
  }
}

/**
 * PATCH /api/seller/shop/policies
 * Cập nhật chính sách giao hàng & đổi trả
 * Body: { delivery_policy?, return_policy?, zalo_link? }
 */
export async function PATCH(request: Request) {
  try {
    const userId = await checkUser();
    if (!userId) {
      return NextResponse.json({ success: false, message: 'Vui lòng đăng nhập' }, { status: 401 });
    }

    const shop = await prisma.shop.findUnique({
      where: { user_id: userId },
      select: { id: true },
    });

    if (!shop) {
      return NextResponse.json({ success: false, message: 'Bạn chưa có cửa hàng' }, { status: 404 });
    }

    const body = await request.json();
    const updateData: any = {};

    // Chỉ cập nhật các field được gửi lên
    if (body.delivery_policy !== undefined) {
      updateData.delivery_policy = typeof body.delivery_policy === 'string' ? body.delivery_policy.slice(0, 2000) : null;
    }
    if (body.return_policy !== undefined) {
      updateData.return_policy = typeof body.return_policy === 'string' ? body.return_policy.slice(0, 2000) : null;
    }
    if (body.zalo_link !== undefined) {
      // Validate Zalo link (optional)
      const zaloLink = typeof body.zalo_link === 'string' ? body.zalo_link.trim() : '';
      updateData.zalo_link = zaloLink.length > 0 && zaloLink.length <= 500 ? zaloLink : null;
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json({ success: false, message: 'Không có dữ liệu để cập nhật' }, { status: 400 });
    }

    updateData.updated_at = new Date();

    const updatedShop = await prisma.shop.update({
      where: { id: shop.id },
      data: updateData,
      select: {
        delivery_policy: true,
        return_policy: true,
        zalo_link: true,
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Đã cập nhật chính sách',
      data: updatedShop,
    });
  } catch (error) {
    console.error('Error updating shop policies:', error);
    return NextResponse.json({ success: false, message: 'Internal Server Error' }, { status: 500 });
  }
}
