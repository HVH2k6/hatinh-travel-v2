import { checkUser } from '@/lib/auth';
import { json, notFound, toLocale } from '@/lib/community/core';
import { getPublicProfile } from '@/lib/community/queries';

interface Context {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/community/users/[id]?locale=
 * Trang cá nhân công khai: thông tin cơ bản (không lộ email / SĐT), số liệu, huy hiệu,
 * và trạng thái "đang theo dõi" của người xem. Bài viết lấy qua /api/community/posts?user_id=.
 */
export async function GET(request: Request, context: Context) {
  const { id } = await context.params;
  const profile = await getPublicProfile(id, await checkUser(), toLocale(new URL(request.url).searchParams.get('locale')));
  if (!profile) return notFound('Không tìm thấy người dùng');
  return json({ success: true, data: profile });
}
