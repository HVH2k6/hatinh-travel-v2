import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { checkUser } from '@/lib/auth';
import { isUuid } from '@/lib/favorites';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ idOrToken: string }> }
) {
  try {
    const { idOrToken } = await params;

    const itinerary = await prisma.itinerary.findFirst({
      where: {
        OR: [
          ...(isUuid(idOrToken) ? [{ id: idOrToken }] : []),
          { share_token: idOrToken },
          { slug: idOrToken },
        ],
      },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            avatar: true,
          },
        },
        items: {
          orderBy: [{ day_number: 'asc' }, { order_index: 'asc' }],
          include: {
            attraction: {
              include: {
                translations: true,
                address: true,
              },
            },
          },
        },
      },
    });

    // Lịch trình riêng tư: chỉ chủ sở hữu, hoặc người có link chia sẻ (share_token), mới xem được
    const viaShareToken = itinerary?.share_token === idOrToken;
    if (!itinerary || (!itinerary.is_public && !viaShareToken && itinerary.user_id !== (await checkUser()))) {
      return NextResponse.json({ success: false, message: 'Không tìm thấy lịch trình' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      data: itinerary,
    });
  } catch (error: any) {
    console.error('Get itinerary detail error:', error);
    return NextResponse.json(
      { success: false, message: error?.message || 'Lỗi máy chủ' },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ idOrToken: string }> }
) {
  try {
    const { idOrToken } = await params;
    const body = await request.json();

    const existing = await prisma.itinerary.findFirst({
      where: {
        OR: [...(isUuid(idOrToken) ? [{ id: idOrToken }] : []), { share_token: idOrToken }],
      },
    });

    if (!existing) {
      return NextResponse.json({ success: false, message: 'Không tìm thấy lịch trình' }, { status: 404 });
    }

    const {
      title,
      description,
      start_date,
      end_date,
      total_days,
      adults_count,
      children_count,
      estimated_budget,
      actual_cost,
      is_public,
      items,
    } = body;

    // Cập nhật thông tin chung của Itinerary
    const updated = await prisma.itinerary.update({
      where: { id: existing.id },
      data: {
        title: title !== undefined ? title.trim() : undefined,
        description: description !== undefined ? description?.trim() : undefined,
        start_date: start_date ? new Date(start_date) : undefined,
        end_date: end_date ? new Date(end_date) : undefined,
        total_days: total_days !== undefined ? Number(total_days) : undefined,
        adults_count: adults_count !== undefined ? Number(adults_count) : undefined,
        children_count: children_count !== undefined ? Number(children_count) : undefined,
        estimated_budget: estimated_budget !== undefined ? Number(estimated_budget) : undefined,
        actual_cost: actual_cost !== undefined ? Number(actual_cost) : undefined,
        is_public: is_public !== undefined ? Boolean(is_public) : undefined,
      },
    });

    // Nếu có gửi danh sách items mới, thay thế danh sách items cũ
    if (Array.isArray(items)) {
      await prisma.itinerary_Item.deleteMany({
        where: { itinerary_id: existing.id },
      });

      if (items.length > 0) {
        await prisma.itinerary_Item.createMany({
          data: items.map((item: any, idx: number) => ({
            itinerary_id: existing.id,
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
        });
      }
    }

    const finalData = await prisma.itinerary.findUnique({
      where: { id: existing.id },
      include: {
        items: {
          orderBy: [{ day_number: 'asc' }, { order_index: 'asc' }],
          include: {
            attraction: {
              include: { translations: true },
            },
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Cập nhật lịch trình thành công!',
      data: finalData,
    });
  } catch (error: any) {
    console.error('Update itinerary error:', error);
    return NextResponse.json(
      { success: false, message: error?.message || 'Lỗi khi cập nhật lịch trình' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ idOrToken: string }> }
) {
  try {
    const { idOrToken } = await params;
    const existing = await prisma.itinerary.findFirst({
      where: {
        OR: [...(isUuid(idOrToken) ? [{ id: idOrToken }] : []), { share_token: idOrToken }],
      },
    });

    if (!existing) {
      return NextResponse.json({ success: false, message: 'Không tìm thấy lịch trình' }, { status: 404 });
    }

    await prisma.itinerary.delete({
      where: { id: existing.id },
    });

    return NextResponse.json({
      success: true,
      message: 'Đã xoá lịch trình thành công',
    });
  } catch (error: any) {
    console.error('Delete itinerary error:', error);
    return NextResponse.json(
      { success: false, message: error?.message || 'Lỗi khi xoá lịch trình' },
      { status: 500 }
    );
  }
}
