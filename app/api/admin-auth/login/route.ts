import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { createClient } from "@supabase/supabase-js";
import { handleOptions, withCors } from "@/lib/cors";

export async function OPTIONS(request: Request) {
  return handleOptions(request);
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { email, password } = body;

    if (!email || !password) {
      return withCors(NextResponse.json(
        { success: false, message: "Thiếu thông tin đăng nhập" },
        { status: 400 }
      ), request);
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { auth: { persistSession: false } }
    );

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data.session) {
      return withCors(NextResponse.json(
        { success: false, message: "Tài khoản hoặc mật khẩu không chính xác" },
        { status: 401 }
      ), request);
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: data.user.id },
      include: { role: true },
    });

    if (!dbUser || !dbUser.role || (dbUser.role.name?.toLowerCase() !== "admin" && dbUser.role.name?.toLowerCase() !== "seller")) {
      return withCors(NextResponse.json(
        { success: false, message: "Bạn không có quyền truy cập trang quản trị" },
        { status: 403 }
      ), request);
    }

    const { password: _, ...userWithoutPassword } = dbUser;

    return withCors(NextResponse.json({
      success: true,
      message: "Đăng nhập thành công",
      user: userWithoutPassword,
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
    }), request);

  } catch (error: any) {
    console.error("Admin Login Error:", error);
    return withCors(NextResponse.json(
      { success: false, message: "Lỗi hệ thống khi đăng nhập" },
      { status: 500 }
    ), request);
  }
}
