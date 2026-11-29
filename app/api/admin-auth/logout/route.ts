import { NextResponse } from "next/server";
import { handleOptions, withCors } from "@/lib/cors";

export async function OPTIONS(request: Request) {
  return handleOptions(request);
}

export async function POST(request: Request) {
  return withCors(NextResponse.json({
    success: true,
    message: "Đăng xuất thành công",
  }), request);
}
