import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { checkUser } from '@/lib/auth';
import { isUuid } from '@/lib/favorites';
import { fieldErrors, notifyAdmins, providerColumns, serviceInputSchema, uniqueSlug, validateRelations } from '@/lib/partner/services';

interface Context {
  params: Promise<{ id: string }>;
}

const notFound = () => NextResponse.json({ success: false, message: 'Không tìm thấy cơ sở dịch vụ' }, { status: 404 });

/** Cơ sở thuộc về người đang đăng nhập (không phải chủ → 404, không lộ sự tồn tại). */
async function ownedProvider(id: string) {
  const userId = await checkUser();
  if (!userId) return { error: NextResponse.json({ success: false, message: 'Vui lòng đăng nhập' }, { status: 401 }) };
  if (!isUuid(id)) return { error: notFound() };
  const provider = await prisma.service_Provider.findFirst({
    where: { id, owner_id: userId },
    include: { translations: true },
  });
  if (!provider) return { error: notFound() };
  return { provider, userId };
}

/** GET /api/partner/services/[id] — dữ liệu đầy đủ để điền form sửa (mọi bản dịch). */
export async function GET(_request: Request, context: Context) {
  const { provider, error } = await ownedProvider((await context.params).id);
  if (error) return error;

  return NextResponse.json({
    success: true,
    data: {
      id: provider.id,
      kind: provider.kind,
      phone: provider.phone,
      email: provider.email,
      website: provider.website,
      district: provider.district,
      address: provider.address,
      lat: provider.lat,
      lng: provider.lng,
      price_min: Number(provider.price_min || 0),
      price_max: Number(provider.price_max || 0),
      cover_image: provider.cover_image,
      gallery: (provider.gallery as string[]) || [],
      amenities: (provider.amenities as string[]) || [],
      room_types: (provider.room_types as unknown[]) || [],
      opening_hours: provider.opening_hours,
      related_attraction_id: provider.related_attraction_id,
      related_specialty_ids: (provider.related_specialty_ids as string[]) || [],
      is_active: provider.is_active,
      is_verified: provider.is_verified,
      translations: Object.fromEntries(
        provider.translations.map((t) => [
          t.language_code,
          { name: t.name, slug: t.slug, description: t.description, address: t.address, policies: t.policies },
        ]),
      ),
    },
  });
}

/**
 * PUT /api/partner/services/[id] — cập nhật toàn bộ thông tin (cùng định dạng với POST).
 * Đổi loại hình / tên tiếng Việt / địa chỉ / SĐT của cơ sở đã xác thực → bỏ xác thực, chờ admin kiểm tra lại.
 * Bản dịch không còn trong dữ liệu gửi lên sẽ bị xoá (trừ tiếng Việt, bắt buộc).
 */
export async function PUT(request: Request, context: Context) {
  const { provider, error } = await ownedProvider((await context.params).id);
  if (error) return error;

  const parsed = serviceInputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ success: false, code: 'invalid', message: 'Thông tin chưa hợp lệ', errors: fieldErrors(parsed.error) }, { status: 400 });
  }
  const input = parsed.data;
  const relationError = await validateRelations(input);
  if (relationError) return NextResponse.json({ success: false, code: 'invalid', message: 'Thông tin chưa hợp lệ', errors: relationError }, { status: 400 });

  const oldVi = provider.translations.find((t) => t.language_code === 'vi');
  const identityChanged =
    provider.kind !== input.kind ||
    provider.address !== input.address ||
    provider.phone !== input.phone ||
    (oldVi?.name ?? '') !== input.translations.vi!.name;
  const resetVerification = provider.is_verified && identityChanged;

  // Giữ slug cũ nếu tên không đổi (link đã chia sẻ không bị hỏng)
  const translations = await Promise.all(
    Object.entries(input.translations).map(async ([lang, t]) => {
      const old = provider.translations.find((x) => x.language_code === lang);
      const slug = old && old.name === t!.name ? old.slug : await uniqueSlug(t!.name, lang, provider.id);
      return {
        language_code: lang,
        name: t!.name,
        slug,
        description: t!.description,
        address: t!.address ?? (lang === 'vi' ? input.address : null),
        policies: t!.policies,
      };
    }),
  );
  const keepLangs = translations.map((t) => t.language_code);

  await prisma.$transaction([
    prisma.service_Provider.update({
      where: { id: provider.id },
      data: { ...providerColumns(input), ...(resetVerification ? { is_verified: false } : {}), updated_at: new Date() },
    }),
    prisma.service_Provider_Translation.deleteMany({ where: { provider_id: provider.id, language_code: { notIn: keepLangs } } }),
    ...translations.map((t) =>
      prisma.service_Provider_Translation.upsert({
        where: { provider_id_language_code: { provider_id: provider.id, language_code: t.language_code } },
        create: { ...t, provider_id: provider.id },
        update: { ...t, updated_at: new Date() },
      }),
    ),
  ]);

  if (resetVerification) {
    await notifyAdmins('Cơ sở dịch vụ cần xác thực lại', `"${input.translations.vi!.name}" vừa đổi tên / loại hình / địa chỉ / số điện thoại.`);
  }

  return NextResponse.json({
    success: true,
    verification_reset: resetVerification,
    message: resetVerification ? 'Đã lưu. Cơ sở cần được ban quản trị xác thực lại do thay đổi thông tin chính.' : 'Đã lưu thay đổi',
  });
}

/**
 * DELETE /api/partner/services/[id] — ngừng hiển thị cơ sở (xoá mềm, giữ lịch sử đặt chỗ & đánh giá).
 * Còn yêu cầu đặt đang chờ / đã xác nhận → từ chối, trừ khi gửi ?force=1.
 */
export async function DELETE(request: Request, context: Context) {
  const { provider, error } = await ownedProvider((await context.params).id);
  if (error) return error;

  const open = await prisma.booking_Request.count({ where: { provider_id: provider.id, status: { in: ['pending', 'confirmed'] } } });
  if (open > 0 && new URL(request.url).searchParams.get('force') !== '1') {
    return NextResponse.json(
      { success: false, code: 'open_bookings', open_bookings: open, message: `Cơ sở còn ${open} yêu cầu đặt chưa xử lý xong` },
      { status: 409 },
    );
  }

  await prisma.service_Provider.update({ where: { id: provider.id }, data: { is_active: false, updated_at: new Date() } });
  return NextResponse.json({ success: true, message: 'Đã ngừng hiển thị cơ sở' });
}
