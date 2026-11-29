import { headers } from 'next/headers';
import { createClient } from '@supabase/supabase-js';

type CookieWriter = {
  set: (name: string, value: string, options: Record<string, unknown>) => unknown;
};

// Ghi cookie phiên đăng nhập (dùng chung cho đăng nhập mật khẩu và Google).
// remember = false → refresh_token là cookie phiên, tắt trình duyệt là phải đăng nhập lại.
export function setAuthCookies(
  store: CookieWriter,
  session: { access_token: string; refresh_token: string; expires_in?: number },
  remember = true
) {
  const secure = process.env.NODE_ENV === 'production';
  store.set('access_token', session.access_token, {
    path: '/',
    httpOnly: true,
    secure,
    sameSite: 'lax',
    maxAge: session.expires_in ?? 60 * 60,
  });
  store.set('refresh_token', session.refresh_token, {
    path: '/',
    httpOnly: true,
    secure,
    sameSite: 'lax',
    ...(remember ? { maxAge: 60 * 60 * 24 * 30 } : {}),
  });
}

// Client Supabase không lưu phiên (chạy trên server, mỗi request một client)
export function createStatelessSupabase() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, flowType: 'implicit' },
  });
}

// Địa chỉ gốc của site cho đường dẫn trong email (ưu tiên NEXT_PUBLIC_SITE_URL)
export async function getSiteOrigin(): Promise<string> {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (configured) return configured.replace(/\/$/, '');
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000';
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https');
  return `${proto}://${host}`;
}

// Chỉ cho phép chuyển hướng nội bộ (chống open redirect qua ?next=)
export function safeNextPath(next: unknown): string {
  return typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') ? next : '/';
}
