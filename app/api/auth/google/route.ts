import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getSiteOrigin, safeNextPath } from '@/lib/auth-session';
import { routing } from '@/i18n/navigation';

// Bắt đầu đăng nhập Google: client @supabase/ssr dùng PKCE, code_verifier được lưu vào cookie
export async function GET(request: Request) {
  const url = new URL(request.url);
  const locale = routing.locales.includes(url.searchParams.get('locale') as never)
    ? url.searchParams.get('locale')!
    : routing.defaultLocale;
  const next = safeNextPath(url.searchParams.get('next'));
  const origin = await getSiteOrigin();

  const supabase = await createClient();
  const callback = new URL('/api/auth/callback', origin);
  callback.searchParams.set('locale', locale);
  callback.searchParams.set('next', next);

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: callback.toString(), skipBrowserRedirect: true },
  });

  if (error || !data.url) {
    return NextResponse.redirect(new URL(`/${locale}/auth/login?error=google`, origin));
  }
  return NextResponse.redirect(data.url);
}
