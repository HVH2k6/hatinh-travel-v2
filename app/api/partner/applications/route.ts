import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { checkUser } from '@/lib/auth';
import { sanitizeDocuments } from '@/lib/partner-documents';
import type { Prisma } from '@prisma/client';

// GET: Lấy lịch sử và trạng thái hồ sơ của người dùng hiện tại (hiển thị trong trang Hồ sơ cá nhân)
export async function GET() {
  try {
    const userId = await checkUser();
    if (!userId) {
      return NextResponse.json({ success: false, message: 'Vui lòng đăng nhập để xem thông tin hồ sơ' }, { status: 401 });
    }

    const applications = await prisma.seller_Application.findMany({
      where: { user_id: userId },
      orderBy: { created_at: 'desc' },
      select: {
        id: true,
        type: true,
        shop_name: true,
        service_kind: true,
        status: true,
        rejection_reason: true,
        documents: true,
        created_at: true,
        updated_at: true,
      },
    });

    return NextResponse.json({
      success: true,
      data: applications,
    });
  } catch (error) {
    console.error('Lỗi khi lấy danh sách hồ sơ đối tác:', error);
    return NextResponse.json({ success: false, message: 'Lỗi server' }, { status: 500 });
  }
}

// POST: Gửi form đăng ký đối tác (Hỗ trợ 4 bước theo thiết kế, type: shop, service, guide)
export async function POST(request: Request) {
  try {
    const userId = await checkUser();
    if (!userId) {
      return NextResponse.json({ success: false, message: 'Vui lòng đăng nhập để thực hiện chức năng này' }, { status: 401 });
    }

    const body = await request.json();
    const {
      type = 'shop', // 'shop' | 'service' | 'guide'
      shop_name,
      phone_number,
      description,
      documents,
      social_media,
      service_kind,
      guide_languages,
      guide_card_number,
      guide_card_type,
      guide_areas,
      guide_specialties,
      experience_years,
      daily_rate,
      half_day_rate,
      bio,
      business_address,
      step = 4,
    } = body;

    if (!['shop', 'service', 'guide'].includes(type)) {
      return NextResponse.json({ success: false, message: 'Loại đối tác không hợp lệ' }, { status: 400 });
    }

    // Chỉ nhận giấy tờ đã tải lên qua /api/partner/documents, nằm trong thư mục của chính user
    const safeDocuments = sanitizeDocuments(documents, userId);

    if (!shop_name || !phone_number || safeDocuments.length === 0) {
      return NextResponse.json(
        { success: false, message: 'Vui lòng điền đầy đủ tên, số điện thoại và tải lên giấy tờ xác minh' },
        { status: 400 }
      );
    }

    if (type === 'guide' && !guide_card_number) {
      return NextResponse.json({ success: false, message: 'Vui lòng nhập số thẻ hướng dẫn viên' }, { status: 400 });
    }

    // Kiểm tra xem đã có đơn đăng ký nào cùng loại đang ở trạng thái pending chưa
    const existingApplication = await prisma.seller_Application.findFirst({
      where: {
        user_id: userId,
        type,
        status: 'pending',
      },
    });

    if (existingApplication) {
      return NextResponse.json(
        { success: false, message: `Bạn đã có một hồ sơ đăng ký ${type === 'guide' ? 'hướng dẫn viên' : type === 'service' ? 'cơ sở dịch vụ' : 'cửa hàng'} đang chờ duyệt` },
        { status: 400 }
      );
    }

    const application = await prisma.seller_Application.create({
      data: {
        user_id: userId,
        type,
        shop_name,
        phone_number,
        description: description || null,
        documents: safeDocuments as unknown as Prisma.InputJsonValue,
        social_media: social_media || null,
        service_kind: service_kind || null,
        guide_languages: guide_languages || [],
        guide_card_number: guide_card_number || null,
        guide_card_type: guide_card_type || null,
        guide_areas: guide_areas || [],
        guide_specialties: guide_specialties || [],
        experience_years: experience_years ? parseInt(experience_years, 10) : 1,
        daily_rate: daily_rate ? parseFloat(daily_rate) : 0,
        half_day_rate: half_day_rate ? parseFloat(half_day_rate) : 0,
        bio: bio || null,
        business_address: business_address || null,
        step: parseInt(step, 10) || 4,
        status: 'pending',
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Gửi hồ sơ đăng ký đối tác thành công! Ban quản trị sẽ xét duyệt trong vòng 24h làm việc.',
      data: application,
    }, { status: 201 });
  } catch (error) {
    console.error('Lỗi khi tạo hồ sơ đăng ký đối tác:', error);
    return NextResponse.json({ success: false, message: 'Lỗi server khi nộp hồ sơ' }, { status: 500 });
  }
}
