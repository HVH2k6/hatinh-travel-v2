/**
 * Tải ảnh lên từ trình duyệt (dùng ở client).
 * 1. Gọi thẳng dịch vụ ảnh TikTok (NEXT_PUBLIC_TIKTOK_UPLOAD_URL) — nhanh, không đi qua server của mình.
 *    Dịch vụ trả { success, image_url, response.data.width/height }, ảnh nằm trên CDN *.ibyteimg.com.
 * 2. Lỗi → dự phòng qua /api/community/media (server tải lên TikTok, lỗi nữa thì Supabase).
 */

export const TIKTOK_UPLOAD_URL = process.env.NEXT_PUBLIC_TIKTOK_UPLOAD_URL || 'https://anhviafb.com/api/v1/image-upload';

export const IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp,image/gif';
export const IMAGE_MAX_BYTES = 10 * 1024 * 1024;

export interface UploadedImage {
  url: string;
  width: number | null;
  height: number | null;
}

export class UploadError extends Error {
  constructor(public code: 'bad_type' | 'too_large' | 'failed') {
    super(code);
  }
}

async function viaTiktokService(file: File): Promise<UploadedImage | null> {
  try {
    const body = new FormData();
    body.append('file', file);
    body.append('name', file.name);
    const res = await fetch(TIKTOK_UPLOAD_URL, { method: 'POST', body });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success || typeof json.image_url !== 'string' || !json.image_url.startsWith('https://')) return null;
    const meta = json.response?.data;
    return { url: json.image_url, width: Number(meta?.width) || null, height: Number(meta?.height) || null };
  } catch {
    return null;
  }
}

async function viaServer(file: File): Promise<UploadedImage | null> {
  try {
    const body = new FormData();
    body.append('file', file);
    const res = await fetch('/api/community/media', { method: 'POST', body });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) return null;
    return { url: json.data.url, width: null, height: null };
  } catch {
    return null;
  }
}

export async function uploadImage(file: File): Promise<UploadedImage> {
  if (!IMAGE_ACCEPT.split(',').includes(file.type)) throw new UploadError('bad_type');
  if (file.size > IMAGE_MAX_BYTES) throw new UploadError('too_large');
  const result = (await viaTiktokService(file)) ?? (await viaServer(file));
  if (!result) throw new UploadError('failed');
  return result;
}
