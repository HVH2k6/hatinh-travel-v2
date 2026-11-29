import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { headers } from "next/headers";
import { createClient } from "@supabase/supabase-js";
import { handleOptions, withCors } from "@/lib/cors";

export async function OPTIONS(request: Request) {
  return handleOptions(request);
}

export async function GET(request: Request) {
  try {
    const reqHeaders = await headers();
    const authHeader = reqHeaders.get("authorization");

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return withCors(NextResponse.json(
        { success: false, message: "Unauthorized: Missing Token" },
        { status: 401 }
      ), request);
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        global: { headers: { Authorization: authHeader } },
        auth: { persistSession: false },
      }
    );

    const { data: { user }, error: userError } = await supabase.auth.getUser();

    if (userError || !user) {
      return withCors(NextResponse.json(
        { success: false, message: "Unauthorized: Invalid Token" },
        { status: 401 }
      ), request);
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      include: { role: true },
    });

    if (!dbUser || !dbUser.role || (dbUser.role.name?.toLowerCase() !== "admin" && dbUser.role.name?.toLowerCase() !== "seller")) {
      return withCors(NextResponse.json(
        { success: false, message: "Forbidden: Not an Admin or Seller" },
        { status: 403 }
      ), request);
    }

    const { password: _, ...userWithoutPassword } = dbUser;

    return withCors(NextResponse.json({
      success: true,
      user: userWithoutPassword,
    }), request);
  } catch (error: any) {
    console.error("Admin Get Me Error:", error);
    return withCors(NextResponse.json(
      { success: false, message: "Internal server error" },
      { status: 500 }
    ), request);
  }
}
