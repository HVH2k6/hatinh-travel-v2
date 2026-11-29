import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { checkUser } from '@/lib/auth';
import { rateLimit } from '@/lib/rate-limit';

/** Tiện ích dùng chung cho các API cộng đồng (Phase 9). */

export const json = (body: Record<string, unknown>, status = 200, headers?: HeadersInit) =>
  NextResponse.json(body, { status, headers });

export const fail = (status: number, code: string, message: string, extra?: Record<string, unknown>) =>
  NextResponse.json({ success: false, code, message, ...extra }, { status });

export const unauthorized = () => fail(401, 'unauthorized', 'Vui lòng đăng nhập');
export const notFound = (message = 'Không tìm thấy') => fail(404, 'not_found', message);
export const forbidden = (message = 'Bạn không có quyền thực hiện thao tác này') => fail(403, 'forbidden', message);
export const badRequest = (message: string, extra?: Record<string, unknown>) => fail(400, 'invalid', message, extra);

/** Thông tin tác giả gắn kèm bài viết / bình luận / câu hỏi (không lộ email, SĐT). */
export const authorSelect = { id: true, username: true, avatar: true } as const;

export type Author = { id: string; username: string | null; avatar: string | null };

/**
 * Bắt buộc đăng nhập và (khi `write`) chưa bị admin chặn hoạt động cộng đồng.
 * Trả về `{ userId }` hoặc một NextResponse lỗi để route trả thẳng.
 */
export async function requireMember(options: { write?: boolean } = {}): Promise<{ userId: string } | NextResponse> {
  const userId = await checkUser();
  if (!userId) return unauthorized();
  if (!options.write) return { userId };

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { status: true, community_banned_until: true, community_ban_reason: true },
  });
  if (!user || user.status === false) return forbidden('Tài khoản đã bị khoá');
  if (user.community_banned_until && user.community_banned_until > new Date()) {
    return fail(403, 'banned', 'Bạn đang bị tạm khoá đăng bài và bình luận', {
      banned_until: user.community_banned_until,
      reason: user.community_ban_reason,
    });
  }
  return { userId };
}

/** Giới hạn tần suất ghi (bài viết, bình luận...) theo user. Trả về NextResponse 429 nếu vượt. */
export function throttle(userId: string, action: string, limit: number, windowMs: number): NextResponse | null {
  const r = rateLimit(`community:${action}:${userId}`, limit, windowMs);
  if (r.ok) return null;
  return NextResponse.json(
    { success: false, code: 'rate_limited', message: 'Bạn thao tác quá nhanh, vui lòng thử lại sau', retry_after: r.retryAfter },
    { status: 429, headers: { 'Retry-After': String(r.retryAfter) } },
  );
}

export const isResponse = (v: unknown): v is NextResponse => v instanceof NextResponse;

/** Chuẩn hoá văn bản người dùng nhập: bỏ ký tự điều khiển, gộp dòng trống, cắt độ dài. */
export function cleanText(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\r\n?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, max);
}

/** Lấy hashtag (#bien_thien_cam, #CuĐơ) từ nội dung, tối đa 10, chữ thường. */
export function extractHashtags(content: string): string[] {
  const found = content.match(/#[\p{L}\p{N}_]{2,40}/gu) || [];
  return [...new Set(found.map((h) => h.slice(1).toLowerCase()))].slice(0, 10);
}

/** Phân trang theo con trỏ (created_at + id) — ổn định khi có bài mới chen vào đầu bảng tin. */
export function readCursor(searchParams: URLSearchParams, defaultLimit = 20, maxLimit = 50) {
  const limit = Math.min(maxLimit, Math.max(1, Number(searchParams.get('limit')) || defaultLimit));
  const raw = searchParams.get('cursor');
  let cursor: { created_at: Date; id: string } | null = null;
  if (raw) {
    try {
      const [ts, id] = Buffer.from(raw, 'base64url').toString('utf8').split('|');
      const d = new Date(ts);
      if (!Number.isNaN(d.getTime()) && /^[0-9a-f-]{36}$/i.test(id)) cursor = { created_at: d, id };
    } catch {
      cursor = null;
    }
  }
  return { limit, cursor };
}

export const makeCursor = (row: { created_at: Date; id: string }) =>
  Buffer.from(`${row.created_at.toISOString()}|${row.id}`, 'utf8').toString('base64url');

/** Điều kiện Prisma "cũ hơn con trỏ" cho sắp xếp created_at desc, id desc. */
export const olderThan = (cursor: { created_at: Date; id: string } | null) =>
  cursor
    ? { OR: [{ created_at: { lt: cursor.created_at } }, { created_at: cursor.created_at, id: { lt: cursor.id } }] }
    : {};

/** Cắt mảng lấy thêm 1 phần tử để biết còn trang sau không. */
export function pageOf<T extends { created_at: Date; id: string }>(rows: T[], limit: number) {
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  return { items, next_cursor: hasMore ? makeCursor(items[items.length - 1]) : null };
}

export const toLocale = (value: string | null) => {
  const v = (value || 'vi').toLowerCase();
  return /^[a-z]{2}$/.test(v) ? v : 'vi';
};

/** Chọn chuỗi theo ngôn ngữ từ JSON { vi, en, ... }. */
export function pickLocalized(value: unknown, locale: string): string {
  if (!value || typeof value !== 'object') return typeof value === 'string' ? value : '';
  const map = value as Record<string, string>;
  return map[locale] || map.en || map.vi || Object.values(map)[0] || '';
}
