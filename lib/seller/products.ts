import { z } from 'zod';
import prisma from '@/lib/prisma';
import { generateSlug } from '@/lib/slug';
import { checkUser } from '@/lib/auth';

/**
 * Sản phẩm của người bán — dùng chung cho web (/seller/products) và dashboard (/api/seller/products).
 * Sản phẩm "đã xoá" là status = 'deleted' (xoá mềm), không hiện ở đâu nữa.
 */

export const PRODUCT_STATUSES = ['active', 'inactive'] as const;
export const MAX_PRODUCT_IMAGES = 8;

const httpsUrl = z
  .string()
  .trim()
  .url()
  .refine((v) => v.startsWith('https://'), 'Chỉ nhận link https');

const translationSchema = z.object({
  language_code: z.string().trim().min(2).max(10),
  name: z.string().trim().min(2, 'Tên sản phẩm tối thiểu 2 ký tự').max(200),
  description: z.string().trim().max(5000).optional().nullable(),
});

export const productInputSchema = z
  .object({
    price: z.coerce.number().min(0, 'Giá không hợp lệ').max(1_000_000_000),
    image: httpsUrl.optional().nullable().or(z.literal('').transform(() => null)),
    // Bỏ trống (vd. dashboard chỉ gửi 1 ảnh) → giữ bộ ảnh hiện có khi sửa
    list_image: z.array(httpsUrl).max(MAX_PRODUCT_IMAGES).optional(),
    status: z.enum(PRODUCT_STATUSES).default('active'),
    is_featured: z.boolean().default(false),
    unit_id: z.string().uuid().optional().nullable().or(z.literal('').transform(() => null)),
    translations: z.array(translationSchema).min(1, 'Cần ít nhất tên tiếng Việt'),
  })
  .refine((v) => v.translations.some((t) => t.language_code === 'vi'), {
    message: 'Cần có tên sản phẩm tiếng Việt',
    path: ['translations'],
  })
  .refine((v) => !!(v.image || v.list_image?.length), { message: 'Cần ít nhất 1 ảnh sản phẩm', path: ['image'] });

export type ProductInput = z.infer<typeof productInputSchema>;

export class SellerError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Cửa hàng đang hoạt động của người đang đăng nhập; không có thì ném SellerError 401/403. */
export async function requireSellerShop() {
  const userId = await checkUser();
  if (!userId) throw new SellerError(401, 'Vui lòng đăng nhập');
  const shop = await prisma.shop.findUnique({ where: { user_id: userId }, select: { id: true, status: true } });
  if (!shop || shop.status !== 'active') throw new SellerError(403, 'Bạn chưa có cửa hàng đang hoạt động');
  return shop;
}

/** Slug duy nhất trong cùng ngôn ngữ (thêm -2, -3… nếu trùng) */
async function uniqueSlug(name: string, lang: string, excludeProductId?: string) {
  const base = generateSlug(name, lang) || 'san-pham';
  for (let i = 1; i < 50; i++) {
    const slug = i === 1 ? base : `${base}-${i}`;
    const taken = await prisma.product_Translation.findFirst({
      where: { slug, language_code: lang, ...(excludeProductId ? { product_id: { not: excludeProductId } } : {}) },
      select: { id: true },
    });
    if (!taken) return slug;
  }
  return `${base}-${Date.now().toString(36)}`;
}

function normalize(input: ProductInput, currentGallery: string[] = []) {
  // Ảnh đại diện luôn nằm trong bộ ảnh; nếu chưa chọn thì lấy ảnh đầu tiên
  const list = input.list_image ?? currentGallery;
  const gallery = Array.from(new Set([...(input.image ? [input.image] : []), ...list])).slice(0, MAX_PRODUCT_IMAGES);
  const image = input.image || gallery[0];
  return { ...input, image, list_image: gallery };
}

export async function createProduct(shopId: string, raw: unknown) {
  const input = normalize(productInputSchema.parse(raw));
  const translations = await Promise.all(
    input.translations.map(async (t) => ({
      language_code: t.language_code,
      name: t.name,
      slug: await uniqueSlug(t.name, t.language_code),
      description: t.description || null,
    })),
  );
  return prisma.product.create({
    data: {
      shop_id: shopId,
      price: input.price,
      image: input.image,
      list_image: input.list_image,
      status: input.status,
      is_featured: input.is_featured,
      unit_id: input.unit_id || null,
      translations: { create: translations },
    },
    include: { translations: true },
  });
}

/** Sản phẩm của shop (không tính sản phẩm đã xoá), null nếu không thuộc shop */
export async function findOwnProduct(shopId: string, id: string) {
  if (!z.string().uuid().safeParse(id).success) return null;
  return prisma.product.findFirst({
    where: { id, shop_id: shopId, status: { not: 'deleted' } },
    include: { translations: true },
  });
}

export async function updateProduct(shopId: string, id: string, raw: unknown) {
  const existing = await findOwnProduct(shopId, id);
  if (!existing) throw new SellerError(404, 'Không tìm thấy sản phẩm');
  const currentGallery = Array.isArray(existing.list_image) ? (existing.list_image as unknown[]).filter((u): u is string => typeof u === 'string') : [];
  const input = normalize(productInputSchema.parse(raw), currentGallery);

  return prisma.$transaction(async (tx) => {
    for (const t of input.translations) {
      const current = existing.translations.find((x) => x.language_code === t.language_code);
      // Chỉ đổi slug khi đổi tên (giữ link cũ nếu tên không đổi)
      const slug = current && current.name === t.name ? current.slug : await uniqueSlug(t.name, t.language_code, id);
      if (current) {
        await tx.product_Translation.update({
          where: { id: current.id },
          data: { name: t.name, slug, description: t.description || null, updated_at: new Date() },
        });
      } else {
        await tx.product_Translation.create({
          data: { product_id: id, language_code: t.language_code, name: t.name, slug, description: t.description || null },
        });
      }
    }
    return tx.product.update({
      where: { id },
      data: {
        price: input.price,
        image: input.image,
        list_image: input.list_image,
        status: input.status,
        is_featured: input.is_featured,
        unit_id: input.unit_id || null,
        updated_at: new Date(),
      },
      include: { translations: true },
    });
  });
}

/** Lỗi → { status, message } để trả về API */
export function sellerErrorResponse(e: unknown): { status: number; message: string } {
  if (e instanceof SellerError) return { status: e.status, message: e.message };
  if (e instanceof z.ZodError) return { status: 400, message: e.issues[0]?.message || 'Dữ liệu không hợp lệ' };
  console.error('[seller products]', e);
  return { status: 500, message: 'Lỗi hệ thống, vui lòng thử lại' };
}
