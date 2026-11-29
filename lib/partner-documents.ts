import { createClient } from '@supabase/supabase-js';
import { isTiktokCdnUrl } from '@/lib/tiktok-upload';

/**
 * Giấy tờ đối tác (CCCD, thẻ HDV, đăng ký kinh doanh) là dữ liệu nhạy cảm:
 * lưu ở bucket Supabase RIÊNG TƯ, đường dẫn `<userId>/<uuid>.<ext>`, chỉ xem qua signed URL ngắn hạn.
 * (Đường dẫn `<userId>/tt/...` là ảnh của hồ sơ cũ từng tải lên TikTok, chỉ còn được đọc lại.)
 * Client chạy bằng access token của chính người dùng để chính sách RLS của Storage được áp dụng
 * (xem `supabase/storage-partner-documents.sql`).
 */
export const PARTNER_DOCS_BUCKET = process.env.SUPABASE_PARTNER_DOCS_BUCKET || 'docs';
export const PARTNER_DOC_MAX_BYTES = 10 * 1024 * 1024;
export const PARTNER_DOC_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
};

export interface PartnerDocument {
  path: string;
  name: string;
  type: string;
  size: number;
}

const clean = (v: string | undefined) => (v || '').trim().replace(/^["']|["']$/g, '');

export function storageClientForUser(accessToken: string) {
  const url = clean(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const key = clean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  if (!url || !key) return null;
  return createClient(url, key, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

// Admin xem giấy tờ của người khác cần service role (chỉ dùng phía server, sau khi đã checkAdmin)
export function serviceStorageClient() {
  const url = clean(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const key = clean(process.env.SUPABASE_SERVICE_ROLE_KEY);
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

/**
 * Tương thích ngược: ảnh từng tải lên CDN TikTok có đường dẫn `<userId>/tt/<base64url(URL)>`.
 * Upload mới không còn tạo dạng này. Trả về URL TikTok nếu path là ảnh lưu trên TikTok và URL thuộc CDN TikTok, ngược lại null. */
export function tiktokUrlFromPath(path: string): string | null {
  const m = /^[0-9a-f-]{36}\/tt\/([A-Za-z0-9_-]{8,2000})$/.exec(path);
  if (!m) return null;
  const url = Buffer.from(m[1], 'base64url').toString('utf8');
  return isTiktokCdnUrl(url) ? url : null;
}

// Chỉ chấp nhận đường dẫn nằm trong thư mục của chính user (chặn ../ và thư mục người khác)
export function isOwnDocumentPath(path: unknown, userId: string): path is string {
  if (typeof path !== 'string' || !path.startsWith(`${userId}/`)) return false;
  return /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp|pdf)$/.test(path) || tiktokUrlFromPath(path) !== null;
}

/**
 * Link cố định (không hết hạn) tới tệp trong bucket giấy tờ.
 * Bucket "docs" đang để public nên link public của Supabase xem được trực tiếp, không cần service role key.
 */
export function documentPublicUrl(path: string): string | null {
  const url = clean(process.env.NEXT_PUBLIC_SUPABASE_URL).replace(/\/$/, '');
  if (!url) return null;
  const encoded = path.split('/').map(encodeURIComponent).join('/');
  return `${url}/storage/v1/object/public/${encodeURIComponent(PARTNER_DOCS_BUCKET)}/${encoded}`;
}

/** URL xem một giấy tờ: ảnh TikTok cũ → URL CDN; tệp Supabase → link public cố định. */
export function documentViewUrl(path: string): string | null {
  return tiktokUrlFromPath(path) ?? documentPublicUrl(path);
}

/**
 * Link xem giấy tờ cho admin (dashboard chạy khác domain nên không dùng được /api/partner/documents).
 * Link cố định, không hết hạn. Chỉ gọi sau khi đã checkAdmin.
 */
export function adminDocumentLinks(documents: unknown) {
  const list = Array.isArray(documents) ? (documents as Partial<PartnerDocument>[]) : [];
  return list
    .filter((d) => d && typeof d.path === 'string')
    .map((d) => {
      const path = d.path as string;
      return {
        name: String(d.name || path.split('/').pop()),
        type: String(d.type || ''),
        size: Number(d.size) || 0,
        url: documentViewUrl(path),
      };
    });
}

export function sanitizeDocuments(input: unknown, userId: string): PartnerDocument[] {
  if (!Array.isArray(input)) return [];
  return input
    .filter((d): d is PartnerDocument => !!d && typeof d === 'object' && isOwnDocumentPath((d as PartnerDocument).path, userId))
    .slice(0, 6)
    .map((d) => ({
      path: d.path,
      name: String(d.name || '').slice(0, 120),
      type: String(d.type || ''),
      size: Number(d.size) || 0,
    }));
}
