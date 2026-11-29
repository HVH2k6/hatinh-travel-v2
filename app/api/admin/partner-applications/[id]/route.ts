import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { checkAdmin } from '@/lib/auth';
import { createNotification } from '@/lib/notifications';
import { isUuid } from '@/lib/favorites';

interface Context {
  params: Promise<{ id: string }>;
}

export async function PUT(request: Request, context: Context) {
  try {
    const isAdmin = await checkAdmin();
    if (!isAdmin) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await context.params;
    if (!id || !isUuid(id)) {
      return NextResponse.json({ success: false, message: 'Thiếu ID đơn đăng ký' }, { status: 400 });
    }

    const body = await request.json();
    const { status, rejection_reason } = body;

    if (!['approved', 'rejected'].includes(status)) {
      return NextResponse.json({ success: false, message: 'Trạng thái không hợp lệ' }, { status: 400 });
    }

    if (status === 'rejected' && !rejection_reason) {
      return NextResponse.json({ success: false, message: 'Vui lòng cung cấp lý do từ chối' }, { status: 400 });
    }

    const application = await prisma.seller_Application.findUnique({
      where: { id },
      include: { user: true },
    });

    if (!application) {
      return NextResponse.json({ success: false, message: 'Không tìm thấy hồ sơ đăng ký' }, { status: 404 });
    }

    // Duyệt lại hồ sơ đã duyệt sẽ tạo trùng cơ sở dịch vụ / cửa hàng → chặn
    if (application.status === 'approved') {
      return NextResponse.json({ success: false, message: 'Hồ sơ này đã được duyệt trước đó' }, { status: 409 });
    }

    // Khi duyệt hồ sơ: Cấp quyền và tự động tạo thực thể tương ứng (Shop / Service / Guide)
    if (status === 'approved') {
      // 1. Cập nhật role Seller cho User
      const sellerRole = await prisma.role.findFirst({
        where: { name: 'Seller' },
      });

      if (sellerRole) {
        await prisma.user.update({
          where: { id: application.user_id },
          data: {
            roleId: sellerRole.id,
            status: true,
          },
        });
      }

      const type = application.type || 'shop';

      // 2. Nếu là cửa hàng (Shop)
      if (type === 'shop') {
        const existingShop = await prisma.shop.findUnique({
          where: { user_id: application.user_id },
        });

        if (!existingShop) {
          const baseSlug = application.shop_name
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[đĐ]/g, 'd')
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '');
          const slug = `${baseSlug}-${Date.now().toString().slice(-4)}`;

          await prisma.shop.create({
            data: {
              user_id: application.user_id,
              phone_number: application.phone_number,
              status: 'active',
              translations: {
                create: {
                  language_code: 'vi',
                  name: application.shop_name,
                  slug,
                  description: application.description,
                },
              },
            },
          });
        }
      }

      // 3. Nếu là cơ sở dịch vụ (Service Provider): tạo cơ sở công khai ngay lập tức
      if (type === 'service') {
        const baseSlug = application.shop_name
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[đĐ]/g, 'd')
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '');
        const slug = `${baseSlug}-${Date.now().toString().slice(-4)}`;

        await prisma.service_Provider.create({
          data: {
            owner_id: application.user_id,
            kind: application.service_kind || 'stay',
            phone: application.phone_number,
            address: application.business_address || 'Hà Tĩnh',
            is_verified: true,
            is_active: true,
            translations: {
              create: {
                language_code: 'vi',
                name: application.shop_name,
                slug,
                description: application.description || null,
                address: application.business_address || 'Hà Tĩnh',
              },
            },
          },
        });
      }

      // 4. Nếu là hướng dẫn viên (Tour Guide): tạo Guide_Profile công khai ngay lập tức
      if (type === 'guide') {
        const baseSlug = application.shop_name
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[đĐ]/g, 'd')
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '');
        const slug = `${baseSlug}-${Date.now().toString().slice(-4)}`;

        await prisma.guide_Profile.upsert({
          where: { user_id: application.user_id },
          create: {
            user_id: application.user_id,
            full_name: application.shop_name,
            slug,
            avatar_url: application.user.avatar,
            phone: application.phone_number,
            email: application.user.email,
            card_number: application.guide_card_number || null,
            card_type: application.guide_card_type || 'Nội địa',
            languages: application.guide_languages || ['vi'],
            areas: application.guide_areas || [],
            specialties: application.guide_specialties || [],
            bio: application.bio || application.description || null,
            experience_years: application.experience_years || 1,
            daily_rate: application.daily_rate || 0,
            half_day_rate: application.half_day_rate || 0,
            is_verified: true,
            is_active: true,
          },
          update: {
            full_name: application.shop_name,
            phone: application.phone_number,
            card_number: application.guide_card_number || null,
            card_type: application.guide_card_type || 'Nội địa',
            languages: application.guide_languages || ['vi'],
            areas: application.guide_areas || [],
            specialties: application.guide_specialties || [],
            bio: application.bio || application.description || null,
            experience_years: application.experience_years || 1,
            daily_rate: application.daily_rate || 0,
            half_day_rate: application.half_day_rate || 0,
            is_verified: true,
            is_active: true,
            updated_at: new Date(),
          },
        });
      }

      // 5. Gửi thông báo in-app chúc mừng đối tác
      await createNotification({
        userId: application.user_id,
        title: 'Chúc mừng! Hồ sơ đối tác của bạn đã được duyệt',
        content: `Hồ sơ đăng ký ${type === 'guide' ? 'Hướng dẫn viên du lịch' : type === 'service' ? 'Cơ sở dịch vụ' : 'Cửa hàng đặc sản'} đã được phê duyệt. Thông tin của bạn hiện đã xuất hiện trên danh sách công khai!`,
        type: 'partner_application_approved',
        link: '/account/partner',
      });
    } else {
      // Khi từ chối: gửi thông báo kèm lý do
      await createNotification({
        userId: application.user_id,
        title: 'Hồ sơ đăng ký đối tác chưa được thông qua',
        content: `Rất tiếc, hồ sơ của bạn chưa được duyệt. Lý do: ${rejection_reason}. Bạn có thể cập nhật lại thông tin để gửi lại!`,
        type: 'partner_application_rejected',
        link: '/account/partner',
      });
    }

    // Cập nhật trạng thái đơn đăng ký
    const updatedApplication = await prisma.seller_Application.update({
      where: { id },
      data: {
        status,
        rejection_reason: status === 'rejected' ? rejection_reason : null,
        updated_at: new Date(),
      },
    });

    return NextResponse.json({
      success: true,
      message: status === 'approved' ? 'Đã duyệt hồ sơ và kích hoạt hiển thị công khai!' : 'Đã từ chối hồ sơ đăng ký!',
      data: updatedApplication,
    });
  } catch (error) {
    console.error('Lỗi cập nhật hồ sơ đối tác:', error);
    return NextResponse.json({ success: false, message: 'Lỗi hệ thống' }, { status: 500 });
  }
}
