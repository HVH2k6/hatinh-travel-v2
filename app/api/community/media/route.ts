import { randomUUID } from 'crypto';
import { getAccessToken } from '@/lib/auth';
import { badRequest, fail, isResponse, json, requireMember, throttle } from '@/lib/community/core';
import { serviceStorageClient, storageClientForUser } from '@/lib/partner-documents';
import { uploadImageToTiktok } from '@/lib/tiktok-upload';

/**
 * POST /api/community/media (multipart, field "file") → { type: 'image', url, size, storage }
 * Chỉ nhận ảnh (jpg/png/webp/gif ≤ 10MB) — không nhận video.
 * Tải lên CDN TikTok để giảm chi phí lưu trữ; TikTok lỗi → Supabase bucket COMMUNITY_MEDIA_BUCKET.
 * (Giao diện tải ảnh trực tiếp qua dịch vụ ảnh TikTok phía trình duyệt; route này là đường dự phòng.)
 */

const IMAGE_TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };
const IMAGE_MAX = 10 * 1024 * 1024;
const BUCKET = process.env.COMMUNITY_MEDIA_BUCKET || 'images';

export async function POST(request: Request) {
  const auth = await requireMember({ write: true });
  if (isResponse(auth)) return auth;
  const { userId } = auth;

  const limited = throttle(userId, 'media', 30, 60_000) || throttle(userId, 'media-hour', 200, 3_600_000);
  if (limited) return limited;

  const form = await request.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof File)) return badRequest('Không nhận được tập tin');

  const ext = IMAGE_TYPES[file.type];
  if (!ext) return fail(415, 'bad_type', 'Chỉ hỗ trợ ảnh JPG, PNG, WEBP hoặc GIF');
  if (file.size > IMAGE_MAX) return fail(413, 'too_large', 'Ảnh vượt quá 10MB');

  const tiktok = await uploadImageToTiktok(file, `${randomUUID()}.${ext}`);
  if (tiktok.success) return json({ success: true, data: { type: 'image', url: tiktok.url, size: file.size, storage: 'tiktok' } });
  console.warn('[Community media] TikTok lỗi, chuyển sang Supabase:', tiktok.message);

  const supabase = serviceStorageClient() ?? storageClientForUser(await getAccessToken());
  if (!supabase) return fail(500, 'storage', 'Không thể lưu ảnh, vui lòng thử lại');
  const path = `community/${userId}/${randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type, upsert: false });
  if (error) {
    const hint = /row-level security/i.test(error.message) ? ` — bucket "${BUCKET}" chưa có policy, chạy supabase/storage-community-media.sql` : '';
    console.error(`[Community media] Upload lỗi: ${error.message}${hint}`);
    return fail(500, 'storage', 'Không thể lưu ảnh, vui lòng thử lại');
  }
  return json({ success: true, data: { type: 'image', url: supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl, size: file.size, storage: 'supabase' } });
}
