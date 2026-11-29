import crypto from 'crypto';
import prisma from '@/lib/prisma';
import { isUuid } from '@/lib/favorites';
import { generateSlug } from '@/lib/slug';
import { createNotification } from '@/lib/notifications';
import { isResponse, json, notFound, requireMember, throttle } from '@/lib/community/core';

interface Context {
  params: Promise<{ idOrToken: string }>;
}

/**
 * POST /api/itineraries/[idOrToken]/copy — "Sao chép về lịch trình của tôi".
 * Sao chép được lịch trình công khai, hoặc lịch trình riêng tư khi có link chia sẻ (share_token).
 * Bản sao là riêng tư, không mang ngày đi / chi phí thực tế của người khác.
 */
export async function POST(_request: Request, context: Context) {
  const auth = await requireMember();
  if (isResponse(auth)) return auth;
  const { userId } = auth;

  const limited = throttle(userId, 'itinerary-copy', 10, 3_600_000);
  if (limited) return limited;

  const key = decodeURIComponent((await context.params).idOrToken);
  const source = await prisma.itinerary.findFirst({
    where: { OR: [{ share_token: key }, { slug: key }, ...(isUuid(key) ? [{ id: key }] : [])] },
    include: { items: { orderBy: [{ day_number: 'asc' }, { order_index: 'asc' }] } },
  });
  if (!source || (!source.is_public && source.share_token !== key && source.user_id !== userId)) {
    return notFound('Không tìm thấy lịch trình');
  }

  const title = source.user_id === userId ? `${source.title} (bản sao)` : source.title;
  const slug = `${generateSlug(title, 'vi') || 'lich-trinh-ha-tinh'}-${crypto.randomBytes(3).toString('hex')}`;

  const copy = await prisma.$transaction(async (tx) => {
    const created = await tx.itinerary.create({
      data: {
        user_id: userId,
        title,
        slug,
        description: source.description,
        total_days: source.total_days,
        adults_count: source.adults_count,
        children_count: source.children_count,
        estimated_budget: source.estimated_budget,
        is_public: false,
        copied_from_id: source.id,
        share_token: crypto.randomUUID(),
        items: {
          create: source.items.map((i) => ({
            day_number: i.day_number,
            order_index: i.order_index,
            attraction_id: i.attraction_id,
            custom_title: i.custom_title,
            custom_location: i.custom_location,
            notes: i.notes,
            start_time: i.start_time,
            end_time: i.end_time,
            estimated_cost: i.estimated_cost,
            lat: i.lat,
            lng: i.lng,
          })),
        },
      },
      select: { id: true, slug: true, share_token: true, title: true },
    });
    if (source.user_id !== userId) {
      await tx.itinerary.update({ where: { id: source.id }, data: { copies_count: { increment: 1 } } });
    }
    return created;
  });

  if (source.user_id && source.user_id !== userId) {
    await createNotification({
      userId: source.user_id,
      title: 'Lịch trình của bạn vừa được sao chép',
      content: `Một du khách đã sao chép lịch trình "${source.title}" để dùng cho chuyến đi của họ.`,
      type: 'system',
      link: '/itinerary',
    });
  }

  return json({ success: true, data: copy, message: 'Đã sao chép vào lịch trình của bạn' }, 201);
}
