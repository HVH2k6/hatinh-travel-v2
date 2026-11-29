import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export async function GET() {
  try {
    let samples = await prisma.itinerary.findMany({
      where: { is_featured: true, is_public: true },
      include: {
        items: {
          orderBy: [{ day_number: 'asc' }, { order_index: 'asc' }],
          include: {
            attraction: {
              include: { translations: { where: { language_code: 'vi' } } },
            },
          },
        },
      },
      orderBy: { created_at: 'asc' },
    });

    // Nếu chưa có lịch trình mẫu nào trong DB, tự động tạo 2 lịch trình mẫu chuẩn di tích & biển Hà Tĩnh
    if (samples.length === 0) {
      const attractions = await prisma.tourist_Attraction.findMany({
        where: { is_active: true },
        take: 8,
        include: { translations: { where: { language_code: 'vi' } } },
      });

      if (attractions.length >= 3) {
        // Tạo Tour 2N1Đ
        const sample1 = await prisma.itinerary.create({
          data: {
            title: 'Hành trình Di sản & Biển xanh Hà Tĩnh (2 Ngày 1 Đêm)',
            slug: 'tour-di-san-va-bien-xanh-ha-tinh-2n1d',
            description: 'Khám phá khu di tích Đại thi hào Nguyễn Du, viếng Ngã ba Đồng Lộc linh thiêng và tắm biển Thiên Cầm tuyệt đẹp.',
            total_days: 2,
            adults_count: 2,
            children_count: 0,
            estimated_budget: 3500000,
            actual_cost: 3200000,
            is_public: true,
            is_featured: true,
            share_token: 'sample-tour-2n1d-ha-tinh',
            items: {
              create: [
                {
                  day_number: 1,
                  order_index: 0,
                  attraction_id: attractions[0]?.id,
                  custom_title: attractions[0]?.translations[0]?.name || 'Khu lưu niệm Nguyễn Du',
                  start_time: '08:30',
                  end_time: '11:00',
                  estimated_cost: 100000,
                  notes: 'Nghe thuyết minh audio guide tại nhà trưng bày và viếng mộ Cụ Nguyễn Du.',
                },
                {
                  day_number: 1,
                  order_index: 1,
                  attraction_id: attractions[1]?.id,
                  custom_title: attractions[1]?.translations[0]?.name || 'Biển Thiên Cầm',
                  start_time: '14:30',
                  end_time: '18:00',
                  estimated_cost: 800000,
                  notes: 'Tắm biển, ngắm hoàng hôn và thưởng thức hải sản mực nhảy Vũng Áng.',
                },
                {
                  day_number: 2,
                  order_index: 0,
                  attraction_id: attractions[2]?.id,
                  custom_title: attractions[2]?.translations[0]?.name || 'Khu di tích Ngã ba Đồng Lộc',
                  start_time: '08:00',
                  end_time: '11:30',
                  estimated_cost: 200000,
                  notes: 'Dâng hương tưởng niệm 10 nữ liệt sĩ thanh niên xung phong và xem phim tư liệu.',
                },
              ],
            },
          },
          include: {
            items: {
              include: {
                attraction: {
                  include: { translations: { where: { language_code: 'vi' } } },
                },
              },
            },
          },
        });

        samples = [sample1];
      }
    }

    return NextResponse.json({
      success: true,
      data: samples,
    });
  } catch (error: any) {
    console.error('Get sample itineraries error:', error);
    return NextResponse.json(
      { success: false, message: error?.message || 'Lỗi tải lịch trình mẫu' },
      { status: 500 }
    );
  }
}
