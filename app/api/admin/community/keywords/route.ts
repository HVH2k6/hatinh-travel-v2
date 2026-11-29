import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { checkAdmin } from '@/lib/auth';
import { badRequest, forbidden } from '@/lib/admin/phase7';
import { clearKeywordCache } from '@/lib/community/moderation';

/** GET /api/admin/community/keywords — danh sách từ khoá cấm. */
export async function GET() {
  if (!(await checkAdmin())) return forbidden();
  const data = await prisma.moderation_Keyword.findMany({ orderBy: { keyword: 'asc' } });
  return NextResponse.json({ success: true, data });
}

/**
 * POST /api/admin/community/keywords { keyword } hoặc { keywords: string[] } (thêm nhiều, bỏ qua trùng)
 * Nội dung mới chứa từ khoá → chuyển "chờ duyệt". So khớp theo từ, không phân biệt hoa thường / dấu.
 */
export async function POST(request: Request) {
  if (!(await checkAdmin())) return forbidden();
  const body = await request.json().catch(() => ({}));
  const list: unknown[] = Array.isArray(body.keywords) ? body.keywords : [body.keyword];
  const keywords = [...new Set(list.filter((k): k is string => typeof k === 'string').map((k) => k.trim().toLowerCase()).filter((k) => k.length >= 2 && k.length <= 60))];
  if (keywords.length === 0) return badRequest('Từ khoá phải có 2–60 ký tự');

  const result = await prisma.moderation_Keyword.createMany({ data: keywords.slice(0, 500).map((keyword) => ({ keyword })), skipDuplicates: true });
  clearKeywordCache();
  return NextResponse.json({ success: true, created: result.count }, { status: 201 });
}
