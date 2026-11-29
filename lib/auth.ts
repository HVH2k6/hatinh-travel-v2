import { createClient } from "@/lib/supabase/server";
import prisma from "@/lib/prisma";
import { headers, cookies } from "next/headers";

// Lấy access token từ header Authorization (app admin) hoặc cookie access_token (web)
export async function getAccessToken(): Promise<string> {
  const headersList = await headers();
  const authHeader = headersList.get("authorization");

  if (authHeader && authHeader.startsWith("Bearer ")) {
    return authHeader.substring(7);
  }

  const cookieStore = await cookies();
  return cookieStore.get("access_token")?.value || "";
}

export async function checkAdmin() {
  try {
    const supabase = await createClient();
    const token = await getAccessToken();

    if (!token) {
      return false;
    }

    // Lấy user từ Supabase Auth bằng JWT token một cách thủ công
    const { data: { user }, error } = await supabase.auth.getUser(token);

    if (error || !user) {
      return false;
    }

    // Tìm role trong DB
    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      include: { role: true },
    });

    if (!dbUser || !dbUser.role || dbUser.role.name?.toLowerCase() !== "admin") {
      return false;
    }

    return true;
  } catch (error) {
    console.error("Lỗi khi kiểm tra quyền admin:", error);
    return false;
  }
}

export async function checkUser(): Promise<string | null> {
  try {
    const supabase = await createClient();
    const token = await getAccessToken();

    if (!token) {
      return null;
    }

    const { data: { user }, error } = await supabase.auth.getUser(token);

    if (error || !user) {
      return null;
    }

    return user.id;
  } catch (error) {
    console.error("Lỗi khi xác thực user:", error);
    return null;
  }
}
