import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireSeller } from '@/lib/seller/auth';
import { generateSlug } from '@/lib/slug';
import { setShopAddress } from '@/lib/shop/address';

const isHttpsOrEmpty = (v: unknown) => v === '' || v === null || (typeof v === 'string' && /^https:\/\/\S+$/.test(v));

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

    // Hồ sơ hiển thị: logo, ảnh bìa
    for (const key of ['logo_url', 'cover_image_url'] as const) {
      if (body[key] === undefined) continue;
      if (!isHttpsOrEmpty(body[key])) {
        return NextResponse.json({ success: false, message: 'Link ảnh không hợp lệ' }, { status: 400 });
      }
      updateData[key] = body[key] || null;
    }

    // Tên + giới thiệu (bản tiếng Việt)
    let translation: { name: string; description: string | null } | null = null;
    if (body.name !== undefined) {
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      if (name.length < 2 || name.length > 120) {
        return NextResponse.json({ success: false, message: 'Tên cửa hàng từ 2 đến 120 ký tự' }, { status: 400 });
      }
      translation = { name, description: typeof body.description === 'string' ? body.description.trim().slice(0, 2000) || null : null };
    }

    // Địa chỉ: phường/xã (mã) + chi tiết (số nhà, đường, thôn)
    let address: { ward_code: number; detail: string } | null = null;
    if (body.ward_code !== undefined || body.address_detail !== undefined) {
      const ward_code = Number(body.ward_code);
      const detail = typeof body.address_detail === 'string' ? body.address_detail.trim() : '';
      if (!Number.isInteger(ward_code) || !(await prisma.ward.findUnique({ where: { code: ward_code } }))) {
        return NextResponse.json({ success: false, message: 'Vui lòng chọn phường/xã' }, { status: 400 });
      }
      if (detail.length < 2 || detail.length > 300) {
        return NextResponse.json({ success: false, message: 'Địa chỉ chi tiết từ 2 đến 300 ký tự' }, { status: 400 });
      }
      address = { ward_code, detail };
    }

    if (Object.keys(updateData).length === 0 && !translation && !address) {
      return NextResponse.json({ success: false, message: 'Không có dữ liệu để cập nhật' }, { status: 400 });
    }

    updateData.updated_at = new Date();

    const updated = await prisma.$transaction(async (tx) => {
      if (translation) {
        const current = await tx.shop_Translation.findFirst({ where: { shop_id: shop!.id, language_code: 'vi' } });
        // Đổi slug chỉ khi đổi tên, để link cửa hàng cũ vẫn dùng được
        const slug = current && current.name === translation.name ? current.slug : `${generateSlug(translation.name, 'vi') || 'cua-hang'}-${shop!.id.slice(0, 4)}`;
        if (current) {
          await tx.shop_Translation.update({ where: { id: current.id }, data: { ...translation, slug, updated_at: new Date() } });
        } else {
          await tx.shop_Translation.create({ data: { shop_id: shop!.id, language_code: 'vi', ...translation, slug } });
        }
      }
      if (address) {
        const current = await tx.shop.findUnique({ where: { id: shop!.id }, select: { id: true, address_id: true } });
        await setShopAddress(tx, current!, address);
      }
      return tx.shop.update({ where: { id: shop!.id }, data: updateData });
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
