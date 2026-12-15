import { createClient, type SupabaseClient, type User as AuthUser } from '@supabase/supabase-js';
import prisma from '@/lib/prisma';

/**
 * Tài khoản có 2 nơi lưu:
 *  - Supabase Auth (auth.users): email + MẬT KHẨU (bcrypt) — nơi DUY NHẤT dùng để đăng nhập.
 *  - Bảng public."User": hồ sơ (username, role, avatar...) với `id` TRÙNG id của auth.users.
 * Cột User.password không còn dùng (luôn NULL): lưu thêm một bản băm ở đây sẽ lệch ngay khi người dùng
 * đổi / quên mật khẩu qua Supabase, và không giúp đăng nhập được.
 */

const clean = (v?: string) => v?.trim().replace(/^["']|["']$/g, '') || undefined;

/** Client Supabase quyền service_role (tạo / sửa / xoá tài khoản Auth). Null nếu chưa cấu hình. */
export function supabaseAdmin(): SupabaseClient | null {
  const url = clean(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const key = clean(process.env.SUPABASE_SERVICE_ROLE_KEY);
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export const MISSING_SERVICE_KEY = 'Máy chủ chưa cấu hình SUPABASE_SERVICE_ROLE_KEY nên không thể tạo / sửa tài khoản đăng nhập.';

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

async function defaultRoleId() {
  const role = await prisma.role.findFirst({ where: { name: 'User' } });
  return role?.id ?? null;
}

export class AccountError extends Error {
  constructor(
    public code: 'email_taken' | 'id_conflict' | 'no_service_key' | 'auth_failed',
    message: string,
  ) {
    super(message);
  }
}

/**
 * Đảm bảo tài khoản Auth có bản ghi User tương ứng (cùng id). Dùng khi đăng nhập / callback Google / đăng ký
 * để tự "chữa" trường hợp Auth có mà User chưa có. Không bao giờ tạo User với id khác id Auth.
 */
export async function ensureAppUser(
  authUser: Pick<AuthUser, 'id' | 'email' | 'user_metadata'>,
  extra: { username?: string | null; avatar?: string | null } = {},
) {
  const existing = await prisma.user.findUnique({ where: { id: authUser.id } });
  if (existing) return existing;

  const email = authUser.email ? normalizeEmail(authUser.email) : null;
  if (email) {
    const sameEmail = await prisma.user.findFirst({ where: { email: { equals: email, mode: 'insensitive' } } });
    if (sameEmail) {
      // Email đã gắn với một hồ sơ khác id → không tự gộp (tránh chiếm tài khoản), báo cho admin xử lý
      throw new AccountError('id_conflict', 'Email này đã gắn với một hồ sơ khác trong hệ thống. Vui lòng liên hệ quản trị viên.');
    }
  }

  const meta = (authUser.user_metadata ?? {}) as Record<string, unknown>;
  const metaName = [meta.username, meta.full_name, meta.name].find((v): v is string => typeof v === 'string' && !!v.trim());
  return prisma.user.create({
    data: {
      id: authUser.id,
      email,
      username: extra.username?.trim() || metaName || email?.split('@')[0] || null,
      ...(extra.avatar ? { avatar: extra.avatar } : {}),
      roleId: await defaultRoleId(),
      password: null,
    },
  });
}

/** Supabase trả "user giả" (identities rỗng) khi signUp bằng email đã có trong Auth — không được tạo User từ đó. */
export const isExistingAuthUser = (u: Pick<AuthUser, 'identities'>) => Array.isArray(u.identities) && u.identities.length === 0;

/** Xoá tài khoản Auth vừa tạo khi bước tạo User thất bại (cần service_role). Không ném lỗi. */
export async function rollbackAuthUser(id: string) {
  const admin = supabaseAdmin();
  if (!admin) return false;
  const { error } = await admin.auth.admin.deleteUser(id);
  if (error) console.error('rollbackAuthUser:', id, error.message);
  return !error;
}

/**
 * Admin tạo tài khoản: tạo trong Supabase Auth TRƯỚC (đã xác nhận email) rồi tạo User cùng id.
 * Lỗi ở bước 2 → xoá tài khoản Auth vừa tạo để hai bên không lệch.
 */
export async function createAccountAsAdmin(input: {
  email: string;
  password: string;
  username?: string | null;
  roleId?: string | null;
  status?: boolean;
  phoneNumber?: string | null;
  description?: string | null;
}) {
  const admin = supabaseAdmin();
  if (!admin) throw new AccountError('no_service_key', MISSING_SERVICE_KEY);

  const email = normalizeEmail(input.email);
  if (input.password.length < 6) throw new AccountError('auth_failed', 'Mật khẩu tối thiểu 6 ký tự');
  if (await prisma.user.findFirst({ where: { email: { equals: email, mode: 'insensitive' } } })) {
    throw new AccountError('email_taken', 'Email này đã tồn tại');
  }

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: input.password,
    email_confirm: true,
    user_metadata: { username: input.username || null },
  });
  if (error || !data.user) {
    const taken = error?.code === 'email_exists' || /already/i.test(error?.message ?? '');
    throw new AccountError(taken ? 'email_taken' : 'auth_failed', taken ? 'Email này đã có tài khoản đăng nhập' : error?.message || 'Không tạo được tài khoản đăng nhập');
  }

  try {
    return await prisma.user.create({
      data: {
        id: data.user.id,
        email,
        username: input.username || '',
        password: null,
        roleId: input.roleId || (await defaultRoleId()),
        status: input.status ?? true,
        ...(input.phoneNumber ? { phoneNumber: input.phoneNumber } : {}),
        ...(input.description ? { description: input.description } : {}),
      },
    });
  } catch (e) {
    await rollbackAuthUser(data.user.id);
    throw e;
  }
}

/** Admin đổi email / mật khẩu: cập nhật Supabase Auth trước, User sau. */
export async function updateAuthCredentials(id: string, changes: { email?: string; password?: string }) {
  if (!changes.email && !changes.password) return;
  const admin = supabaseAdmin();
  if (!admin) throw new AccountError('no_service_key', MISSING_SERVICE_KEY);
  const { error } = await admin.auth.admin.updateUserById(id, {
    ...(changes.email ? { email: normalizeEmail(changes.email), email_confirm: true } : {}),
    ...(changes.password ? { password: changes.password } : {}),
  });
  if (error) {
    const missing = error.status === 404 || /not.?found/i.test(error.message);
    throw new AccountError(
      'auth_failed',
      missing ? 'Tài khoản này chưa có trong Supabase Auth (dữ liệu cũ). Chạy scripts/repair-auth-sync.ts để đồng bộ.' : error.message,
    );
  }
}
