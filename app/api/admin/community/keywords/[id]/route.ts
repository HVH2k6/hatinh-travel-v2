import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { checkAdmin } from '@/lib/auth';
import { isUuid } from '@/lib/favorites';
import { badRequest, forbidden, notFound } from '@/lib/admin/phase7';
import { clearKeywordCache } from '@/lib/community/moderation';

interface Context {
  params: Promise<{ id: string }>;
}

/** PATCH /api/admin/community/keywords/[id] { is_active } — bật / tắt từ khoá. */
export async function PATCH(request: Request, context: Context) {
  if (!(await checkAdmin())) return forbidden();
  const { id } = await context.params;
  if (!isUuid(id)) return notFound();
  const body = await request.json().catch(() => ({}));
  if (typeof body.is_active !== 'boolean') return badRequest('Thiếu is_active');

  const updated = await prisma.moderation_Keyword.updateMany({ where: { id }, data: { is_active: body.is_active } });
  if (updated.count === 0) return notFound();
  clearKeywordCache();
  return NextResponse.json({ success: true });
}

/** DELETE /api/admin/community/keywords/[id] */
export async function DELETE(_request: Request, context: Context) {
  if (!(await checkAdmin())) return forbidden();
  const { id } = await context.params;
  if (!isUuid(id)) return notFound();
  await prisma.moderation_Keyword.deleteMany({ where: { id } });
  clearKeywordCache();
  return NextResponse.json({ success: true });
}
