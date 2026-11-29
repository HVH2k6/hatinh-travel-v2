import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import type { User as AuthUser } from '@supabase/supabase-js';
import prisma from '@/lib/prisma';
import { createClient } from '@/lib/supabase/server';
import { getSiteOrigin, safeNextPath, setAuthCookies } from '@/lib/auth-session';
import { routing } from '@/i18n/navigation';

// Ảnh mặc định của cột User.avatar trong schema.prisma
const DEFAULT_AVATAR = 'https://images.unsplash.com/photo-1472491235688-bdc81a63246e?q=80&w=1170&auto=format&fit=crop';

// Lấy ảnh + tên từ danh tính Google (ưu tiên identity_data của Google, rồi user_metadata)
function googleProfile(authUser: AuthUser) {
  const identity = authUser.identities?.find((i) => i.provider === 'google')?.identity_data ?? {};
  const meta = authUser.user_metadata ?? {};
  const rawAvatar: string | undefined = identity.avatar_url || identity.picture || meta.avatar_url || meta.picture;
  // Ảnh Google mặc định rất nhỏ (s96) → xin bản 256px cho rõ nét
  const avatar = rawAvatar?.replace(/=s\d+(-c)?$/, '=s256-c');
  const name: string | undefined = identity.full_name || identity.name || meta.full_name || meta.name;
  return { avatar, name };
}

// Chỉ thay ảnh khi người dùng chưa tự đặt ảnh (trống, ảnh mặc định, hoặc ảnh Google cũ)
function shouldUseGoogleAvatar(current: string | null) {
  return !current || current === DEFAULT_AVATAR || current.includes('googleusercontent.com');
}

// Google chuyển về đây kèm ?code=… → đổi lấy phiên, tạo / cập nhật bản ghi User
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const locale = routing.locales.includes(url.searchParams.get('locale') as never)
    ? url.searchParams.get('locale')!
    : routing.defaultLocale;
  const next = safeNextPath(url.searchParams.get('next'));
  const origin = await getSiteOrigin();
  const loginError = (reason: string) => NextResponse.redirect(new URL(`/${locale}/auth/login?error=${reason}`, origin));

  if (!code) return loginError('google');

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.session || !data.user) return loginError('google');

  const authUser = data.user;
  const profile = googleProfile(authUser);
  let user = await prisma.user.findUnique({ where: { id: authUser.id } });

  if (!user) {
    const role = await prisma.role.findFirst({ where: { name: 'User' } });
    try {
      user = await prisma.user.create({
        data: {
          id: authUser.id,
          email: authUser.email ?? null,
          username: profile.name || authUser.email?.split('@')[0] || null,
          ...(profile.avatar ? { avatar: profile.avatar } : {}),
          roleId: role?.id ?? null,
          password: null,
        },
      });
    } catch (createError) {
      // Thường do email đã thuộc một tài khoản mật khẩu khác chưa được Supabase gộp
      console.error('Google callback – không tạo được User:', createError);
      return loginError('google');
    }
  } else {
    // Tài khoản đã có (vd. đăng ký bằng email trước): bổ sung ảnh / tên từ Google nếu còn để mặc định
    const updates: { avatar?: string; username?: string; updatedAt?: Date } = {};
    if (profile.avatar && shouldUseGoogleAvatar(user.avatar) && user.avatar !== profile.avatar) updates.avatar = profile.avatar;
    if (profile.name && !user.username) updates.username = profile.name;
    if (Object.keys(updates).length > 0) {
      user = await prisma.user.update({ where: { id: user.id }, data: { ...updates, updatedAt: new Date() } });
    }
  }

  if (user.status === false) return loginError('locked');

  setAuthCookies(await cookies(), data.session, true);
  return NextResponse.redirect(new URL(`/${locale}${next === '/' ? '' : next}`, origin));
}
