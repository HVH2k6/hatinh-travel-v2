import { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';
import { isUuid } from '@/lib/favorites';
import { badRequest, cleanText, fail, isResponse, json, notFound, readCursor, makeCursor, requireMember, throttle, toLocale } from '@/lib/community/core';
import {
  CHECKIN_RADIUS_M,
  MAX_GPS_ACCURACY_M,
  attractionForCheckin,
  distanceMeters,
  todayInVietnam,
  verifyCheckinToken,
} from '@/lib/community/checkin';
import { isAllowedMediaUrl } from '@/lib/community/posts';
import { CHECKIN_PHOTO_BONUS, CHECKIN_POINTS, addPoints, evaluateBadges } from '@/lib/community/rewards';

/**
 * POST /api/community/check-ins
 *   QR : { method: 'qr', qr_token, photo_url?, note? }
 *   GPS: { method: 'gps', attraction_id, lat, lng, accuracy?, photo_url?, note? }
 * Mỗi địa điểm 1 lần / ngày (giờ VN). Cộng điểm (+ thưởng nếu kèm ảnh) và xét huy hiệu.
 */
export async function POST(request: Request) {
  const auth = await requireMember({ write: true });
  if (isResponse(auth)) return auth;
  const { userId } = auth;

  const limited = throttle(userId, 'checkin', 10, 60_000);
  if (limited) return limited;

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return badRequest('Dữ liệu không hợp lệ');
  const locale = toLocale(body.locale ?? null);

  let attractionId: string | null = null;
  let lat: number | null = null;
  let lng: number | null = null;
  let distance: number | null = null;

  if (body.method === 'qr') {
    attractionId = verifyCheckinToken(body.qr_token);
    if (!attractionId) return fail(400, 'invalid_qr', 'Mã QR không hợp lệ');
  } else if (body.method === 'gps') {
    if (!isUuid(body.attraction_id)) return badRequest('Thiếu địa điểm');
    lat = Number(body.lat);
    lng = Number(body.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return badRequest('Toạ độ không hợp lệ');
    const accuracy = Number(body.accuracy);
    if (Number.isFinite(accuracy) && accuracy > MAX_GPS_ACCURACY_M) {
      return fail(400, 'low_accuracy', 'Vị trí chưa đủ chính xác, hãy thử lại ở nơi thoáng hoặc quét mã QR tại điểm');
    }
    attractionId = body.attraction_id;
  } else {
    return badRequest('Phương thức check-in không hợp lệ');
  }

  const attraction = await attractionForCheckin(attractionId!);
  if (!attraction) return notFound('Không tìm thấy địa điểm');

  if (body.method === 'gps') {
    if (attraction.lat == null || attraction.lng == null) {
      return fail(400, 'no_coordinates', 'Địa điểm chưa có toạ độ, vui lòng quét mã QR tại điểm');
    }
    distance = distanceMeters(lat!, lng!, attraction.lat, attraction.lng);
    if (distance > CHECKIN_RADIUS_M) {
      return fail(400, 'too_far', `Bạn đang cách địa điểm khoảng ${distance >= 1000 ? `${(distance / 1000).toFixed(1)} km` : `${distance} m`}`, {
        distance_m: distance,
        radius_m: CHECKIN_RADIUS_M,
      });
    }
  }

  const photoUrl = isAllowedMediaUrl(body.photo_url) ? body.photo_url : null;
  const points = CHECKIN_POINTS + (photoUrl ? CHECKIN_PHOTO_BONUS : 0);
  const checkinDate = todayInVietnam();

  let checkIn;
  try {
    checkIn = await prisma.$transaction(async (tx) => {
      const created = await tx.check_In.create({
        data: {
          user_id: userId,
          attraction_id: attraction.id,
          method: body.method,
          lat,
          lng,
          distance_m: distance,
          photo_url: photoUrl,
          note: cleanText(body.note, 300) || null,
          points,
          checkin_date: checkinDate,
        },
      });
      await addPoints(userId, points, 'check_in', created.id, null, tx);
      return created;
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return fail(409, 'already_checked_in', 'Hôm nay bạn đã check-in tại địa điểm này rồi');
    }
    throw error;
  }

  const badges = await evaluateBadges(userId, ['checkin_count', 'distinct_attractions'], locale);
  const tr = attraction.translations.find((t) => t.language_code === locale) || attraction.translations.find((t) => t.language_code === 'vi') || attraction.translations[0];
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { points: true } });

  return json(
    {
      success: true,
      data: {
        id: checkIn.id,
        method: checkIn.method,
        points,
        distance_m: distance,
        created_at: checkIn.created_at,
        attraction: { id: attraction.id, name: tr?.name || '', slug: tr?.slug || attraction.id, image: attraction.image },
      },
      total_points: user?.points ?? 0,
      badges,
    },
    201,
  );
}

/** GET /api/community/check-ins?cursor=&limit=&locale= — lịch sử check-in của tôi. */
export async function GET(request: Request) {
  const auth = await requireMember();
  if (isResponse(auth)) return auth;
  const { searchParams } = new URL(request.url);
  const { limit, cursor } = readCursor(searchParams, 20, 50);
  const locale = toLocale(searchParams.get('locale'));

  const rows = await prisma.check_In.findMany({
    where: {
      user_id: auth.userId,
      ...(cursor ? { OR: [{ created_at: { lt: cursor.created_at } }, { created_at: cursor.created_at, id: { lt: cursor.id } }] } : {}),
    },
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    take: limit + 1,
    include: {
      attraction: {
        select: { id: true, image: true, translations: { where: { language_code: { in: [locale, 'vi'] } }, select: { language_code: true, name: true, slug: true } } },
      },
    },
  });
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;

  return json({
    success: true,
    data: items.map((c) => {
      const tr = c.attraction.translations.find((t) => t.language_code === locale) || c.attraction.translations[0];
      return {
        id: c.id,
        method: c.method,
        points: c.points,
        photo_url: c.photo_url,
        note: c.note,
        created_at: c.created_at,
        attraction: { id: c.attraction.id, name: tr?.name || '', slug: tr?.slug || c.attraction.id, image: c.attraction.image },
      };
    }),
    next_cursor: hasMore ? makeCursor(items[items.length - 1]) : null,
  });
}
