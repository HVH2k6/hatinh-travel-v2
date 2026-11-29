import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { checkUser } from '@/lib/auth';
import { generateSlug } from '@/lib/slug';
import crypto from 'crypto';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = await checkUser();
    const isFeaturedOnly = searchParams.get('featured') === 'true';

    const whereCondition: any = {};

    if (isFeaturedOnly) {
      whereCondition.is_featured = true;
      whereCondition.is_public = true;
    } else if (userId) {
      whereCondition.OR = [{ user_id: userId }, { is_featured: true, is_public: true }];
    } else {
      whereCondition.is_public = true;
    }

    const itineraries = await prisma.itinerary.findMany({
      where: whereCondition,
      orderBy: [{ is_featured: 'desc' }, { created_at: 'desc' }],
      include: {
        items: {
          orderBy: [{ day_number: 'asc' }, { order_index: 'asc' }],
          include: {
            attraction: {
              include: {
                translations: {
                  where: { language_code: 'vi' },
                },
              },
            },
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      data: itineraries,
    });
  } catch (error: any) {
    console.error('Get itineraries error:', error);
    return NextResponse.json(
      { success: false, message: error?.message || 'Lỗi khi tải danh sách lịch trình' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const userId = await checkUser();
    const body = await request.json();

    const {
      title,
      description,
      start_date,
      end_date,
      total_days = 1,
      adults_count = 1,
      children_count = 0,
      estimated_budget = 0,
      actual_cost = 0,
      is_public = true,
      items = [],
    } = body;

    if (!title || typeof title !== 'string' || title.trim().length === 0) {
      return NextResponse.json({ success: false, message: 'Tiêu đề lịch trình là bắt buộc' }, { status: 400 });
    }

    const baseSlug = generateSlug(title.trim(), 'vi') || 'lich-trinh-ha-tinh';
    const uniqueSuffix = crypto.randomBytes(3).toString('hex');
    const slug = `${baseSlug}-${uniqueSuffix}`;
    const shareToken = crypto.randomUUID();

    const newItinerary = await prisma.itinerary.create({
      data: {
        user_id: userId || null,
        title: title.trim(),
        slug,
        description: description?.trim() || null,
        start_date: start_date ? new Date(start_date) : null,
        end_date: end_date ? new Date(end_date) : null,
        total_days: Number(total_days) || 1,
        adults_count: Number(adults_count) || 1,
        children_count: Number(children_count) || 0,
        estimated_budget: Number(estimated_budget) || 0,
        actual_cost: Number(actual_cost) || 0,
        is_public: is_public !== undefined ? Boolean(is_public) : true,
        share_token: shareToken,
        items: {
          create: items.map((item: any, idx: number) => ({
            day_number: Number(item.day_number) || 1,
            order_index: item.order_index !== undefined ? Number(item.order_index) : idx,
            attraction_id: item.attraction_id || null,
            custom_title: item.custom_title || null,
            custom_location: item.custom_location || null,
            notes: item.notes || null,
            start_time: item.start_time || null,
            end_time: item.end_time || null,
            estimated_cost: Number(item.estimated_cost) || 0,
            lat: item.lat ? Number(item.lat) : null,
            lng: item.lng ? Number(item.lng) : null,
          })),
        },
      },
      include: {
        items: true,
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Tạo lịch trình thành công!',
      data: newItinerary,
    });
  } catch (error: any) {
    console.error('Create itinerary error:', error);
    return NextResponse.json(
      { success: false, message: error?.message || 'Lỗi khi tạo lịch trình' },
      { status: 500 }
    );
  }
}
