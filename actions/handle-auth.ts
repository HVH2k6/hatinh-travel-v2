'use server';

import { cookies } from 'next/headers';
import prisma from '@/lib/prisma';
import { createClient } from '@supabase/supabase-js';
import { createStatelessSupabase, getSiteOrigin, setAuthCookies } from '@/lib/auth-session';
import { AccountError, ensureAppUser, isExistingAuthUser, normalizeEmail, rollbackAuthUser } from '@/lib/account';

export async function handleServerLogin(
  data: { email: string; password: string; remember?: boolean },
  currentLang: string
) {
  try {
    const { password, remember = true } = data;
    const email = data.email ? normalizeEmail(data.email) : '';
    if (!email || !password) {
      return { success: false, error: 'Email và mật khẩu là bắt buộc.' };
    }

    const supabase = createStatelessSupabase();
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (authError || !authData.session) {
      // Supabase trả lỗi riêng khi email chưa kích hoạt
      if (authError?.code === 'email_not_confirmed') {
        return { success: false, error: 'Email chưa được kích hoạt. Vui lòng mở đường dẫn trong email đăng ký.' };
      }
      return { success: false, error: 'Tài khoản hoặc mật khẩu không chính xác.' };
    }

    // Auth có mà User chưa có (vd. lần đăng ký trước lỗi giữa chừng) → tạo bù hồ sơ cùng id
    try {
      await ensureAppUser(authData.user);
    } catch (e) {
      if (e instanceof AccountError) return { success: false, error: e.message };
      throw e;
    }
    const user = await prisma.user.findUnique({
      where: { id: authData.user.id },
      include: { role: true },
    });

    if (!user) {
      return { success: false, error: 'User không tồn tại trong hệ thống (chưa đồng bộ).' };
    }

    if (user.status === false) {
      return { success: false, error: 'Tài khoản của bạn đã bị khóa.' };
    }

    const { password: _, ...userWithoutPassword } = user;
    setAuthCookies(await cookies(), authData.session, remember);

    return { success: true, user: userWithoutPassword };
  } catch (error: any) {
    return { success: false, error: 'Lỗi kết nối hệ thống.' };
  }
}

export async function handleServerRegister(
  data: { email: string; password: string; username?: string },
  currentLang: string
) {
  try {
    const { password, username } = data;
    const email = data.email ? normalizeEmail(data.email) : '';
    if (!email || !password || password.length < 6) {
      return { success: false, error: 'Email hoặc mật khẩu không hợp lệ.' };
    }

    // Kiểm tra trùng email trước khi tạo tài khoản Supabase để không để lại tài khoản thừa
    const existingUser = await prisma.user.findFirst({ where: { email: { equals: email, mode: 'insensitive' } } });
    if (existingUser) {
      return { success: false, error: "Email đã được sử dụng trong hệ thống." };
    }

    const origin = await getSiteOrigin();
    const supabase = createStatelessSupabase();
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${origin}/${currentLang}/confirm`,
        data: { username: username || null },
      },
    });

    if (authError || !authData.user) {
      return { success: false, error: authError?.message || "Đăng ký Supabase thất bại." };
    }

    // Email đã có trong Supabase Auth (Supabase trả về user giả, id không thật) → KHÔNG tạo User với id này
    if (isExistingAuthUser(authData.user)) {
      return { success: false, error: 'Email đã được đăng ký. Hãy đăng nhập hoặc dùng "Quên mật khẩu".' };
    }

    // Hồ sơ User dùng CHUNG id với tài khoản Auth; lỗi → xoá tài khoản Auth vừa tạo (nếu có service_role)
    try {
      await ensureAppUser(authData.user, { username });
    } catch (e) {
      await rollbackAuthUser(authData.user.id);
      if (e instanceof AccountError) return { success: false, error: e.message };
      throw e;
    }

    // Có session ngay = project Supabase tắt bước xác nhận email
    return {
      success: true,
      message: 'Đăng ký thành công!',
      requiresVerification: !authData.session,
    };
  } catch (error: any) {
    return { success: false, error: 'Lỗi kết nối đến máy chủ.' };
  }
}
export async function handleServerApplySeller(data: any, currentLang: string) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('access_token')?.value;

    if (!token) {
      return { success: false, error: 'Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại.' };
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } }
    );
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) {
      return { success: false, error: 'Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại.' };
    }
    const userId = user.id;

    const { shop_name, phone_number, description, documents, social_media } = data;

    if (!shop_name || !phone_number || !documents) {
      return { success: false, error: 'Vui lòng điền đầy đủ các thông tin bắt buộc' };
    }

    const existingApplication = await prisma.seller_Application.findFirst({
      where: { user_id: userId, status: 'pending' }
    });

    if (existingApplication) {
      return { success: false, error: 'Bạn đã có một đơn đăng ký đang chờ duyệt' };
    }

    await prisma.seller_Application.create({
      data: {
        user_id: userId,
        shop_name: shop_name,
        phone_number: phone_number,
        description: description || null,
        documents: documents,
        social_media: social_media || null,
        status: 'pending'
      }
    });

    return { success: true, message: 'Gửi đơn đăng ký thành công!' };
  } catch (error: any) {
    return { success: false, error: 'Lỗi kết nối đến máy chủ.' };
  }
}

export async function handleServerGetMyApplications(currentLang: string) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('access_token')?.value;

    if (!token) {
      return { success: false, error: 'Unauthorized' };
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } }
    );
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) {
      return { success: false, error: 'Unauthorized' };
    }
    const userId = user.id;

    const applications = await prisma.seller_Application.findMany({
      where: { user_id: userId },
      orderBy: { created_at: 'desc' }
    });

    return { success: true, data: applications };
  } catch (error: any) {
    return { success: false, error: 'Không thể lấy dữ liệu lịch sử.' };
  }
}
