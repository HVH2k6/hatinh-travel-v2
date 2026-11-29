import { z } from 'zod';
import { Prisma } from '@prisma/client';

// Các trường Phase 3 mà API admin địa điểm nhận thêm. Tất cả đều không bắt buộc:
// field vắng mặt = giữ nguyên; null = xoá giá trị (với các field cho phép null).
const localized = z.record(z.string().min(2).max(5), z.string().max(500));
const coord = (min: number, max: number) => z.union([z.number(), z.string().trim().regex(/^-?\d+(\.\d+)?$/).transform(Number)]).pipe(z.number().min(min).max(max));

export const attractionExtrasSchema = z.object({
  latitude: coord(-90, 90).nullable().optional(),
  longitude: coord(-180, 180).nullable().optional(),
  status: z.enum(['open', 'temporarily_closed', 'seasonal']).optional(),
  status_note: localized.nullable().optional(),
  best_months: z.array(z.number().int().min(1).max(12)).max(12).optional(),
  // Danh sách id tiện ích → thay toàn bộ
  amenity_ids: z.array(z.string().uuid()).max(50).optional(),
  // Bảng giá vé → thay toàn bộ theo thứ tự gửi lên
  tickets: z
    .array(
      z.object({
        label: localized.refine((v) => Object.keys(v).length > 0, 'label cần ít nhất 1 ngôn ngữ'),
        note: localized.nullable().optional(),
        price: z.union([z.number(), z.string().regex(/^\d+(\.\d+)?$/).transform(Number)]).pipe(z.number().min(0)),
      }),
    )
    .max(30)
    .optional(),
});

export type AttractionExtras = z.infer<typeof attractionExtrasSchema>;

export function parseAttractionExtras(body: unknown) {
  return attractionExtrasSchema.safeParse(body ?? {});
}

// Ghi các trường mới trong cùng transaction với phần cập nhật cũ
export async function applyAttractionExtras(
  tx: Prisma.TransactionClient,
  attractionId: string,
  addressId: string | null,
  extras: AttractionExtras,
) {
  if (addressId && (extras.latitude !== undefined || extras.longitude !== undefined)) {
    await tx.address.update({
      where: { id: addressId },
      data: {
        ...(extras.latitude !== undefined ? { latitude: extras.latitude } : {}),
        ...(extras.longitude !== undefined ? { longitude: extras.longitude } : {}),
        updated_at: new Date(),
      },
    });
  }

  const attractionData: Prisma.Tourist_AttractionUpdateInput = {};
  if (extras.status !== undefined) attractionData.status = extras.status;
  if (extras.status_note !== undefined) attractionData.status_note = extras.status_note === null ? Prisma.DbNull : extras.status_note;
  if (extras.best_months !== undefined) attractionData.best_months = [...new Set(extras.best_months)].sort((a, b) => a - b);
  if (Object.keys(attractionData).length > 0) {
    await tx.tourist_Attraction.update({ where: { id: attractionId }, data: attractionData });
  }

  if (extras.amenity_ids !== undefined) {
    await tx.attraction_Amenity.deleteMany({ where: { attraction_id: attractionId } });
    const ids = [...new Set(extras.amenity_ids)];
    if (ids.length > 0) {
      const existing = await tx.amenity.findMany({ where: { id: { in: ids } }, select: { id: true } });
      await tx.attraction_Amenity.createMany({
        data: existing.map((a) => ({ attraction_id: attractionId, amenity_id: a.id })),
      });
    }
  }

  if (extras.tickets !== undefined) {
    await tx.attraction_Ticket.deleteMany({ where: { attraction_id: attractionId } });
    if (extras.tickets.length > 0) {
      await tx.attraction_Ticket.createMany({
        data: extras.tickets.map((ticket, position) => ({
          attraction_id: attractionId,
          label: ticket.label,
          note: ticket.note ?? undefined,
          price: ticket.price,
          position,
        })),
      });
    }
  }
}

// Include dùng cho phản hồi admin để thấy luôn dữ liệu mới
export const adminAttractionInclude = {
  translations: true,
  address: { include: { translations: true } },
  amenities: { include: { amenity: true } },
  tickets: { orderBy: { position: 'asc' } },
} satisfies Prisma.Tourist_AttractionInclude;
