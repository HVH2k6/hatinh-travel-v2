import { NextResponse } from 'next/server';
import { checkAdmin } from '@/lib/auth';
import { isUuid } from '@/lib/favorites';
import { badRequest, forbidden, notFound } from '@/lib/admin/phase7';
import { attractionForCheckin, makeCheckinToken } from '@/lib/community/checkin';

/**
 * GET /api/admin/community/check-in-qr?attraction_id=
 * Mã QR check-in để in đặt tại điểm. Nội dung QR là URL `<site>/check-in?t=<token>`;
 * trang check-in gửi token tới POST /api/community/check-ins { method: 'qr', qr_token }.
 * Mã cố định cho mỗi địa điểm (đổi CHECKIN_QR_SECRET sẽ vô hiệu hoá toàn bộ mã đã in).
 */
export async function GET(request: Request) {
  if (!(await checkAdmin())) return forbidden();
  const attractionId = new URL(request.url).searchParams.get('attraction_id');
  if (!isUuid(attractionId)) return badRequest('Thiếu attraction_id');

  const attraction = await attractionForCheckin(attractionId);
  if (!attraction) return notFound('Không tìm thấy địa điểm');

  const site = (process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_URL || '').replace(/\/$/, '');
  const token = makeCheckinToken(attraction.id);
  const tr = attraction.translations.find((t) => t.language_code === 'vi') || attraction.translations[0];

  return NextResponse.json({
    success: true,
    data: {
      attraction: { id: attraction.id, name: tr?.name || '', has_coordinates: attraction.lat != null && attraction.lng != null },
      token,
      url: `${site}/check-in?t=${encodeURIComponent(token)}`,
    },
  });
}
