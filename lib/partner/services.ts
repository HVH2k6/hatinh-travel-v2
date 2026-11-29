import { z } from 'zod';
import prisma from '@/lib/prisma';
import { generateSlug } from '@/lib/slug';
import { createNotification } from '@/lib/notifications';
import {
  AMENITIES,
  CONTENT_LOCALES,
  DISTRICTS,
  MAX_CUSTOM_AMENITIES,
  MAX_GALLERY,
  MAX_ROOM_TYPES,
  SERVICE_KINDS,
  type ContentLocale,
} from '@/lib/service-constants';

/** Quản lý cơ sở dịch vụ của chủ cơ sở (đối tác đã được duyệt). */

const httpsUrl = z
  .string()
  .trim()
  .max(2000)
  .url()
  .refine((v) => v.startsWith('https://'), 'Chỉ nhận link https');

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null));

const translationSchema = z.object({
  name: z.string().trim().max(150).optional().default(''),
  description: optionalText(5000),
  address: optionalText(300),
  policies: optionalText(3000),
});

const roomTypeSchema = z.object({
  name: z.string().trim().min(1, 'Tên loại phòng / gói không được trống').max(120),
  price: z.coerce.number().min(0).max(1_000_000_000).default(0),
  capacity: z.coerce.number().int().min(0).max(1000).optional().nullable(),
  description: optionalText(500),
});

const numberOrNull = (min: number, max: number) =>
  z
    .union([z.number(), z.string()])
    .optional()
    .nullable()
    .transform((v, ctx) => {
      if (v === null || v === undefined || v === '') return null;
      const n = Number(v);
      if (!Number.isFinite(n) || n < min || n > max) {
        ctx.addIssue({ code: 'custom', message: `Giá trị phải từ ${min} đến ${max}` });
        return z.NEVER;
      }
      return n;
    });

export const serviceInputSchema = z
  .object({
    kind: z.enum(SERVICE_KINDS),
    translations: z
      .record(z.string(), translationSchema)
      .transform((map) =>
        Object.fromEntries(
          Object.entries(map).filter(([lang, t]) => (CONTENT_LOCALES as readonly string[]).includes(lang) && t.name),
        ) as Partial<Record<ContentLocale, z.infer<typeof translationSchema>>>,
      )
      .refine((map) => !!map.vi?.name, { message: 'Cần có tên cơ sở bằng tiếng Việt' }),
    phone: z
      .string()
      .trim()
      .regex(/^[0-9+().\s-]{8,20}$/, 'Số điện thoại không hợp lệ'),
    email: z
      .string()
      .trim()
      .max(200)
      .email('Email không hợp lệ')
      .optional()
      .nullable()
      .or(z.literal('').transform(() => null)),
    website: httpsUrl.optional().nullable().or(z.literal('').transform(() => null)),
    district: z.enum(DISTRICTS).optional().nullable().or(z.literal('').transform(() => null)),
    address: z.string().trim().min(5, 'Địa chỉ quá ngắn').max(300),
    lat: numberOrNull(-90, 90),
    lng: numberOrNull(-180, 180),
    price_min: z.coerce.number().min(0).max(1_000_000_000).default(0),
    price_max: z.coerce.number().min(0).max(1_000_000_000).default(0),
    cover_image: httpsUrl.optional().nullable().or(z.literal('').transform(() => null)),
    gallery: z.array(httpsUrl).max(MAX_GALLERY).default([]),
    amenities: z
      .array(z.string().trim().min(1).max(40))
      .max(AMENITIES.length + MAX_CUSTOM_AMENITIES)
      .default([])
      .transform((list) => [...new Set(list)]),
    room_types: z.array(roomTypeSchema).max(MAX_ROOM_TYPES).default([]),
    opening_hours: optionalText(200),
    related_attraction_id: z.string().uuid().optional().nullable().or(z.literal('').transform(() => null)),
    related_specialty_ids: z.array(z.string().uuid()).max(10).default([]),
  })
  .refine((v) => (v.lat == null) === (v.lng == null), { message: 'Cần nhập đủ cả vĩ độ và kinh độ', path: ['lat'] })
  .refine((v) => !v.price_max || v.price_max >= v.price_min, { message: 'Giá cao nhất phải ≥ giá thấp nhất', path: ['price_max'] });

export type ServiceInput = z.infer<typeof serviceInputSchema>;

/** Lỗi zod → { field: message } để form hiện ngay dưới ô nhập. */
export function fieldErrors(error: z.ZodError) {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.') || 'form';
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

/** Kiểm tra địa điểm / đặc sản liên kết có thật. Trả về thông báo lỗi hoặc null. */
export async function validateRelations(input: ServiceInput) {
  if (input.related_attraction_id) {
    const ok = await prisma.tourist_Attraction.findFirst({ where: { id: input.related_attraction_id, is_active: true }, select: { id: true } });
    if (!ok) return { related_attraction_id: 'Không tìm thấy địa điểm' };
  }
  if (input.related_specialty_ids.length) {
    const n = await prisma.local_Specialty.count({ where: { id: { in: input.related_specialty_ids } } });
    if (n !== new Set(input.related_specialty_ids).size) return { related_specialty_ids: 'Có đặc sản không tồn tại' };
  }
  return null;
}

/** Slug duy nhất theo (slug, ngôn ngữ); trùng thì thêm hậu tố ngắn. */
export async function uniqueSlug(name: string, lang: string, excludeProviderId?: string) {
  const base = generateSlug(name, lang) || 'co-so-dich-vu';
  for (let i = 0; i < 5; i++) {
    const slug = i === 0 ? base : `${base}-${Math.random().toString(36).slice(2, 6)}`;
    const clash = await prisma.service_Provider_Translation.findFirst({
      where: { slug, language_code: lang, ...(excludeProviderId ? { provider_id: { not: excludeProviderId } } : {}) },
      select: { id: true },
    });
    if (!clash) return slug;
  }
  return `${base}-${Date.now().toString(36)}`;
}

/** Dữ liệu cột (không gồm bản dịch) từ input đã kiểm tra. */
export function providerColumns(input: ServiceInput) {
  return {
    kind: input.kind,
    phone: input.phone,
    email: input.email ?? null,
    website: input.website ?? null,
    district: input.district ?? null,
    address: input.address,
    lat: input.lat,
    lng: input.lng,
    price_min: input.price_min,
    price_max: input.price_max || input.price_min,
    cover_image: input.cover_image ?? input.gallery[0] ?? null,
    gallery: input.gallery,
    amenities: input.amenities,
    room_types: input.room_types,
    opening_hours: input.opening_hours,
    policies: input.translations.vi?.policies ?? null,
    related_attraction_id: input.related_attraction_id ?? null,
    related_specialty_ids: input.related_specialty_ids,
  };
}

/**
 * Được tạo cơ sở mới khi: đã có hồ sơ đối tác "dịch vụ" được duyệt, hoặc đang sở hữu ít nhất một cơ sở.
 * (Ngăn tài khoản thường tự đăng cơ sở mà không qua xét duyệt.)
 */
export async function canCreateService(userId: string) {
  const [approved, owned] = await Promise.all([
    prisma.seller_Application.count({ where: { user_id: userId, type: 'service', status: 'approved' } }),
    prisma.service_Provider.count({ where: { owner_id: userId } }),
  ]);
  return { allowed: approved > 0 || owned > 0, owned };
}

/** Gửi thông báo cho mọi admin (cơ sở mới chờ duyệt, cơ sở đổi thông tin cần xác thực lại). */
export async function notifyAdmins(title: string, content: string) {
  const admins = await prisma.user.findMany({
    where: { role: { name: { equals: 'Admin', mode: 'insensitive' } } },
    select: { id: true },
  });
  await Promise.all(admins.map((a) => createNotification({ userId: a.id, title, content, type: 'system', link: '/services' })));
}
