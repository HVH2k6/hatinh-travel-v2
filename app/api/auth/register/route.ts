import { NextResponse } from "next/server";
import { handleServerRegister } from "@/actions/handle-auth";

// Dùng chung logic với form đăng ký (server action) để hai đường đăng ký không lệch nhau
export async function POST(request: Request) {
  try {
    const { email, password, username, locale } = await request.json();
    const result = await handleServerRegister({ email, password, username }, typeof locale === "string" ? locale : "vi");
    if (!result.success) {
      return NextResponse.json({ success: false, message: result.error }, { status: 400 });
    }
    return NextResponse.json(
      { success: true, message: result.message, requiresVerification: result.requiresVerification },
      { status: 201 }
    );
  } catch (error) {
    console.error("Register Error:", error);
    return NextResponse.json({ success: false, message: "Có lỗi xảy ra khi đăng ký." }, { status: 500 });
  }
}
