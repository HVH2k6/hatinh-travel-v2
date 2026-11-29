import createMiddleware from 'next-intl/middleware';
import { NextResponse, type NextRequest } from 'next/server';
import { routing } from './i18n/navigation';

const intlProxy = createMiddleware(routing);

// Đổi refresh_token lấy phiên mới qua API token của Supabase Auth
async function refreshSession(refreshToken: string) {
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY! },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data?.access_token && data?.refresh_token
      ? { access_token: data.access_token as string, refresh_token: data.refresh_token as string, expires_in: Number(data.expires_in) || 3600 }
      : null;
  } catch {
    return null;
  }
}

export default async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const accessToken = request.cookies.get('access_token')?.value;
  const refreshToken = request.cookies.get('refresh_token')?.value;

  // 1) Access token đã hết hạn (cookie tự mất) nhưng còn refresh token → làm mới rồi tải lại đúng trang,
  //    để Server Component đọc được phiên mới thay vì coi như chưa đăng nhập
  if (!accessToken && refreshToken && request.method === 'GET') {
    const session = await refreshSession(refreshToken);
    const response = NextResponse.redirect(new URL(`${pathname}${search}`, request.url));
    const secure = process.env.NODE_ENV === 'production';
    if (session) {
      response.cookies.set('access_token', session.access_token, { path: '/', httpOnly: true, secure, sameSite: 'lax', maxAge: session.expires_in });
      response.cookies.set('refresh_token', session.refresh_token, { path: '/', httpOnly: true, secure, sameSite: 'lax', maxAge: 60 * 60 * 24 * 30 });
    } else {
      // Refresh token không còn dùng được → xoá để không lặp lại
      response.cookies.delete('refresh_token');
    }
    return response;
  }

  // 2) Trang tài khoản khi chưa đăng nhập → chuyển ngay sang trang đăng nhập (trả 307 thật, không đợi render)
  const accountMatch = pathname.match(/^\/([a-z]{2})(\/account(?:\/.*)?)$/);
  if (accountMatch && !accessToken && !refreshToken) {
    const url = new URL(`/${accountMatch[1]}/auth/login`, request.url);
    url.searchParams.set('next', accountMatch[2]);
    return NextResponse.redirect(url);
  }

  return intlProxy(request);
}

export const config = {
  // Matcher chuẩn của next-intl để bỏ qua các file tĩnh
  matcher: [
    '/',
    '/(en|ja|ko|ru|vi|zh|th|fr|de)/:path*',

    '/((?!api|_next|_vercel|.*\\..*).*)'
  ],
};
