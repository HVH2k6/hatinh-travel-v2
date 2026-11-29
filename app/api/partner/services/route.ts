import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { checkUser } from '@/lib/auth';
import { rateLimit } from '@/lib/rate-limit';
import { MAX_SERVICES_PER_OWNER } from '@/lib/service-constants';
import {
  canCreateService,
  fieldErrors,
  notifyAdmins,
  providerColumns,
  serviceInputSchema,
  uniqueSlug,
  validateRelations,
} from '@/lib/partner/services';

/**
 * GET /api/partner/services — các cơ sở dịch vụ của tôi (mọi trạng thái) kèm số liệu nhanh.
 * `can_create` cho biết tài khoản có được thêm cơ sở mới không.
 */
export async function GET() {
  const userId = await checkUser();
  if (!userId) return NextResponse.json({ success: false, message: 'Vui lòng đăng nhập' }, { status: 401 });

  const [rows, permission] = await Promise.all([
    prisma.service_Provider.findMany({
      where: { owner_id: userId },
      orderBy: { created_at: 'desc' },
      include: {
        translations: { select: { language_code: true, name: true, slug: true } },
        _count: { select: { booking_requests: { where: { status: 'pending' } }, reviews: true } },
      },
    }),
    canCreateService(userId),
  ]);

  return NextResponse.json({
    success: true,
    can_create: permission.allowed && permission.owned < MAX_SERVICES_PER_OWNER,
    data: rows.map((p) => {
      const vi = p.translations.find((t) => t.language_code === 'vi') || p.translations[0];
      return {
        id: p.id,
        kind: p.kind,
        name: vi?.name || '',
        slug: vi?.slug || p.id,
        languages: p.translations.map((t) => t.language_code),
        district: p.district,
        address: p.address,
        cover_image: p.cover_image,
        price_min: Number(p.price_min || 0),
        price_max: Number(p.price_max || 0),
        rating_avg: Number(p.rating_avg || 0),
        reviews_count: p.reviews_count,
        is_active: p.is_active,
        is_verified: p.is_verified,
        pending_bookings: p._count.booking_requests,
        updated_at: p.updated_at,
      };
    }),
  });
}

/**
 * POST /api/partner/services — thêm cơ sở mới.
 * Cơ sở mới ở trạng thái ẩn + chưa xác thực, chờ ban quản trị bật hiển thị.
 */
export async function POST(request: Request) {
  const userId = await checkUser();
  if (!userId) return NextResponse.json({ success: false, message: 'Vui lòng đăng nhập' }, { status: 401 });

  const limit = rateLimit(`partner-service-create:${userId}`, 5, 60 * 60 * 1000);
  if (!limit.ok) return NextResponse.json({ success: false, message: 'Bạn tạo quá nhiều cơ sở, vui lòng thử lại sau' }, { status: 429 });

  const permission = await canCreateService(userId);
  if (!permission.allowed) {
    return NextResponse.json(
      { success: false, code: 'not_partner', message: 'Bạn cần được duyệt hồ sơ đối tác dịch vụ trước khi thêm cơ sở' },
      { status: 403 },
    );
  }
  if (permission.owned >= MAX_SERVICES_PER_OWNER) {
    return NextResponse.json({ success: false, code: 'limit', message: `Mỗi tài khoản quản lý tối đa ${MAX_SERVICES_PER_OWNER} cơ sở` }, { status: 400 });
  }

  const parsed = serviceInputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ success: false, code: 'invalid', message: 'Thông tin chưa hợp lệ', errors: fieldErrors(parsed.error) }, { status: 400 });
  }
  const input = parsed.data;
  const relationError = await validateRelations(input);
  if (relationError) return NextResponse.json({ success: false, code: 'invalid', message: 'Thông tin chưa hợp lệ', errors: relationError }, { status: 400 });

  const translations = await Promise.all(
    Object.entries(input.translations).map(async ([lang, t]) => ({
      language_code: lang,
      name: t!.name,
      slug: await uniqueSlug(t!.name, lang),
      description: t!.description,
      address: t!.address ?? (lang === 'vi' ? input.address : null),
      policies: t!.policies,
    })),
  );

  const provider = await prisma.service_Provider.create({
    data: {
      ...providerColumns(input),
      owner_id: userId,
      is_active: false,
      is_verified: false,
      translations: { create: translations },
    },
    select: { id: true },
  });

  await notifyAdmins('Cơ sở dịch vụ mới chờ duyệt', `"${input.translations.vi!.name}" vừa được chủ cơ sở thêm, cần bật hiển thị.`);
  return NextResponse.json(
    { success: true, data: { id: provider.id }, message: 'Đã thêm cơ sở. Cơ sở sẽ hiển thị sau khi ban quản trị duyệt.' },
    { status: 201 },
  );
}
