'use server';

import { z } from 'zod';
import type { EmailOtpType } from '@supabase/supabase-js';
import prisma from '@/lib/prisma';
import { checkUser } from '@/lib/auth';
import { createStatelessSupabase, getSiteOrigin } from '@/lib/auth-session';

type Result<T = undefined> = { success: true; data?: T } | { success: false; error: string };

// ---------- Xác nhận email & quên mật khẩu ----------

export async function confirmEmailToken(tokenHash: string, type: string): Promise<Result> {
  const allowed: EmailOtpType[] = ['signup', 'email', 'invite', 'magiclink', 'email_change'];
  if (!tokenHash || !allowed.includes(type as EmailOtpType)) {
    return { success: false, error: 'invalid' };
  }
  const { error } = await createStatelessSupabase().auth.verifyOtp({ token_hash: tokenHash, type: type as EmailOtpType });
  return error ? { success: false, error: 'invalid' } : { success: true };
}

export async function requestPasswordReset(email: string, locale: string): Promise<Result> {
  if (!z.string().email().safeParse(email).success) {
    return { success: false, error: 'email_invalid' };
  }
  const origin = await getSiteOrigin();
  // Không báo email có tồn tại hay không để tránh dò tài khoản
  await createStatelessSupabase().auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/${locale}/auth/reset-password`,
  });
  return { success: true };
}

// Đường dẫn trong email trả về theo 1 trong 2 dạng: ?token_hash=… (template tuỳ chỉnh) hoặc #access_token=… (mặc định)
export async function resetPassword(input: {
  password: string;
  tokenHash?: string;
  accessToken?: string;
  refreshToken?: string;
}): Promise<Result> {
  if (!input.password || input.password.length < 6) return { success: false, error: 'password_min' };

  const supabase = createStatelessSupabase();
  if (input.tokenHash) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: input.tokenHash, type: 'recovery' });
    if (error) return { success: false, error: 'invalid' };
  } else if (input.accessToken && input.refreshToken) {
    const { error } = await supabase.auth.setSession({ access_token: input.accessToken, refresh_token: input.refreshToken });
    if (error) return { success: false, error: 'invalid' };
  } else {
    return { success: false, error: 'invalid' };
  }

  const { error } = await supabase.auth.updateUser({ password: input.password });
  return error ? { success: false, error: 'invalid' } : { success: true };
}

// ---------- Hồ sơ ----------

const profileSchema = z.object({
  username: z.string().trim().min(2).max(60),
  phoneNumber: z
    .string()
    .trim()
    .max(20)
    .regex(/^[0-9+\s.-]*$/)
    .optional()
    .or(z.literal('')),
  description: z.string().trim().max(500).optional().or(z.literal('')),
  avatar: z.string().trim().url().max(1000).optional().or(z.literal('')),
});

export async function updateProfile(input: z.infer<typeof profileSchema>) {
  const userId = await checkUser();
  if (!userId) return { success: false as const, error: 'unauthorized' };

  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return { success: false as const, error: 'invalid' };
  const { username, phoneNumber, description, avatar } = parsed.data;

  const user = await prisma.user.update({
    where: { id: userId },
    data: {
      username,
      phoneNumber: phoneNumber || null,
      description: description || null,
      ...(avatar ? { avatar } : {}),
      updatedAt: new Date(),
    },
    include: { role: true },
  });

  const { password: _, ...safeUser } = user;
  return { success: true as const, user: safeUser };
}

// ---------- Đổi mật khẩu ----------

export async function changePassword(input: { currentPassword: string; newPassword: string }): Promise<Result> {
  const userId = await checkUser();
  if (!userId) return { success: false, error: 'unauthorized' };
  if (!input.newPassword || input.newPassword.length < 6) return { success: false, error: 'password_min' };

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
  if (!user?.email) return { success: false, error: 'unauthorized' };

  // Xác minh mật khẩu hiện tại bằng cách đăng nhập lại trên một client riêng, rồi đổi mật khẩu trên phiên đó
  const supabase = createStatelessSupabase();
  const { data, error } = await supabase.auth.signInWithPassword({ email: user.email, password: input.currentPassword });
  if (error || !data.session || data.user.id !== userId) return { success: false, error: 'wrong_password' };

  const { error: updateError } = await supabase.auth.updateUser({ password: input.newPassword });
  return updateError ? { success: false, error: 'generic' } : { success: true };
}
