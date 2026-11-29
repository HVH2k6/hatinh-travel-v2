import { checkUser } from '@/lib/auth';
import { json, toLocale, unauthorized } from '@/lib/community/core';
import { listFeed } from '@/lib/community/feed';

/** GET /api/community/saved?cursor=&limit=&locale= — bài viết đã lưu của tôi (mới lưu trước). */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const result = await listFeed({
    tab: 'saved',
    viewerId: await checkUser(),
    locale: toLocale(searchParams.get('locale')),
    limit: Math.min(50, Math.max(1, Number(searchParams.get('limit')) || 20)),
    cursor: searchParams.get('cursor'),
  });
  if ('error' in result) return unauthorized();
  return json({ success: true, ...result });
}
