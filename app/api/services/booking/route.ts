import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { checkUser } from '@/lib/auth';
import { createNotification } from '@/lib/notifications';

// GET: Lấy danh sách yêu cầu đặt của du khách hoặc chủ cơ sở
export async function GET(request: Request) {
  try {
    const userId = await checkUser();
    if (!userId) {
      return NextResponse.json({ success: false, message: 'Vui lòng đăng nhập để xem lịch hẹn' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const role = searchParams.get('role'); // 'customer' | 'owner' | null (mặc định lấy cả hai)
    const status = searchParams.get('status');

    // Tìm các cơ sở do user làm chủ
    const ownedProviders = await prisma.service_Provider.findMany({
      where: { owner_id: userId },
      select: { id: true },
    });
    const ownedProviderIds = ownedProviders.map((p) => p.id);

    const where: any = {};

    if (role === 'owner') {
      where.provider_id = { in: ownedProviderIds };
    } else if (role === 'customer') {
      where.user_id = userId;
    } else {
      where.OR = [
        { user_id: userId },
        ...(ownedProviderIds.length > 0 ? [{ provider_id: { in: ownedProviderIds } }] : []),
      ];
    }

    if (status && status !== 'all') {
      where.status = status;
    }

    const locale = searchParams.get('locale') || 'vi';

    const bookings = await prisma.booking_Request.findMany({
      where,
      include: {
        provider: {
          include: {
            translations: {
              where: { language_code: { in: [locale, 'vi'] } },
            },
          },
        },
        review: { select: { id: true } },
      },
      orderBy: { created_at: 'desc' },
    });

    const formatted = bookings.map((b) => {
      const trans = b.provider.translations.find((t) => t.language_code === locale) || b.provider.translations[0] || {};
      return {
        id: b.id,
        booking_code: b.booking_code,
        customer_name: b.customer_name,
        customer_phone: b.customer_phone,
        customer_email: b.customer_email,
        checkin_date: b.checkin_date,
        checkout_date: b.checkout_date,
        adults_count: b.adults_count,
        children_count: b.children_count,
        item_details: b.item_details,
        special_requests: b.special_requests,
        estimated_total: Number(b.estimated_total || 0),
        status: b.status,
        rejection_reason: b.rejection_reason,
        created_at: b.created_at,
        // Người xem là chủ cơ sở → hiện nút xác nhận / từ chối / hoàn thành
        is_owner: ownedProviderIds.includes(b.provider_id),
        is_customer: b.user_id === userId,
        has_reviewed: !!b.review,
        provider: {
          id: b.provider.id,
          name: trans.name || 'Cơ sở dịch vụ',
          kind: b.provider.kind,
          phone: b.provider.phone,
          address: b.provider.address,
          cover_image: b.provider.cover_image,
        },
      };
    });

    return NextResponse.json({ success: true, data: formatted });
  } catch (error) {
    console.error('Lỗi lấy danh sách booking dịch vụ:', error);
    return NextResponse.json({ success: false, message: 'Lỗi server' }, { status: 500 });
  }
}

// POST: Du khách gửi form "Yêu cầu đặt" dịch vụ
export async function POST(request: Request) {
  try {
    const userId = await checkUser(); // Có thể là khách vãng lai hoặc đã đăng nhập

    const body = await request.json();
    const {
      provider_id,
      customer_name,
      customer_phone,
      customer_email,
      checkin_date,
      checkout_date,
      adults_count = 1,
      children_count = 0,
      item_details,
      special_requests,
      estimated_total = 0,
    } = body;

    if (!provider_id || !customer_name || !customer_phone || !checkin_date) {
      return NextResponse.json(
        { success: false, message: 'Vui lòng điền đầy đủ tên, số điện thoại và ngày đến' },
        { status: 400 }
      );
    }

    const provider = await prisma.service_Provider.findUnique({
      where: { id: provider_id },
      include: {
        translations: { where: { language_code: 'vi' } },
      },
    });

    if (!provider || !provider.is_active) {
      return NextResponse.json({ success: false, message: 'Cơ sở dịch vụ không tồn tại hoặc đã ngừng hoạt động' }, { status: 404 });
    }

    // Sinh mã booking ngẫu nhiên duy nhất
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const randStr = Math.random().toString(36).substring(2, 6).toUpperCase();
    const bookingCode = `SRV-${dateStr}-${randStr}`;

    const booking = await prisma.booking_Request.create({
      data: {
        booking_code: bookingCode,
        provider_id,
        user_id: userId || null,
        customer_name,
        customer_phone,
        customer_email: customer_email || null,
        checkin_date: new Date(checkin_date),
        checkout_date: checkout_date ? new Date(checkout_date) : null,
        adults_count: parseInt(adults_count, 10) || 1,
        children_count: parseInt(children_count, 10) || 0,
        item_details: item_details || {},
        special_requests: special_requests || null,
        estimated_total: parseFloat(estimated_total) || 0,
        status: 'pending',
      },
    });

    // Thông báo cho chủ cơ sở dịch vụ nếu cơ sở có chủ sở hữu
    if (provider.owner_id) {
      const providerName = provider.translations[0]?.name || 'cơ sở của bạn';
      await createNotification({
        userId: provider.owner_id,
        title: `Yêu cầu đặt mới tại ${providerName}`,
        content: `Khách hàng ${customer_name} vừa gửi yêu cầu đặt dịch vụ (Mã: ${bookingCode}). Vui lòng kiểm tra và phản hồi!`,
        type: 'booking_request',
        link: '/account/bookings',
      });
    }

    return NextResponse.json({
      success: true,
      message: 'Gửi yêu cầu đặt dịch vụ thành công!',
      data: booking,
    }, { status: 201 });
  } catch (error) {
    console.error('Lỗi khi tạo booking request:', error);
    return NextResponse.json({ success: false, message: 'Lỗi server khi gửi yêu cầu đặt' }, { status: 500 });
  }
}
