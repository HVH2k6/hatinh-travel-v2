import type { Prisma } from '@prisma/client';
import { generateSlug } from '@/lib/slug';

export interface BlogTranslationInput {
  language_code: string;
  name?: string;
  content?: string;
  summary?: string | null;
  tags?: string[];
  slug?: string;
}

export function parseTranslations(value: unknown): BlogTranslationInput[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((v): v is Record<string, unknown> => !!v && typeof v === 'object' && typeof (v as Record<string, unknown>).language_code === 'string')
    .map((v) => ({
      language_code: String(v.language_code),
      name: typeof v.name === 'string' ? v.name.trim() : undefined,
      content: typeof v.content === 'string' ? v.content : undefined,
      summary: typeof v.summary === 'string' ? v.summary.trim() || null : v.summary === null ? null : undefined,
      tags: Array.isArray(v.tags) ? normalizeTags(v.tags) : undefined,
      slug: typeof v.slug === 'string' ? v.slug : undefined,
    }));
}

export function normalizeTags(tags: unknown[]): string[] {
  const seen = new Set<string>();
  for (const raw of tags) {
    if (typeof raw !== 'string') continue;
    const tag = raw.trim().replace(/^#/, '').toLowerCase();
    if (tag && tag.length <= 40) seen.add(tag);
  }
  return [...seen].slice(0, 15);
}

async function uniqueSlug(tx: Prisma.TransactionClient, language: string, wanted: string, excludeBlogId: string) {
  const base = generateSlug(wanted, language) || 'bai-viet';
  let candidate = base;
  let n = 1;
  while (await tx.blog_Translation.findFirst({ where: { language_code: language, slug: candidate, NOT: { blog_id: excludeBlogId } }, select: { id: true } })) {
    candidate = `${base}-${n++}`;
  }
  return candidate;
}

/**
 * Ghi bản dịch của một bài viết.
 * - Tiếng Việt: lấy name/slug/content từ bảng Blog (bản gốc), chỉ summary/tags lấy từ đầu vào.
 * - Ngôn ngữ khác: tạo hoặc cập nhật; thiếu name hoặc content thì bỏ qua (chưa đủ để hiển thị).
 */
export async function saveBlogTranslations(
  tx: Prisma.TransactionClient,
  blog: { id: string; name: string; slug: string; content: string },
  inputs: BlogTranslationInput[],
) {
  const validCodes = new Set((await tx.language.findMany({ select: { code: true } })).map((l) => l.code));
  const byCode = new Map(inputs.map((i) => [i.language_code, i]));

  // Bản tiếng Việt luôn đồng bộ với bản gốc
  const vi = byCode.get('vi');
  if (validCodes.has('vi')) {
    const existing = await tx.blog_Translation.findUnique({ where: { blog_id_language_code: { blog_id: blog.id, language_code: 'vi' } } });
    const data = {
      name: blog.name,
      slug: blog.slug,
      content: blog.content,
      ...(vi?.summary !== undefined ? { summary: vi.summary } : {}),
      ...(vi?.tags !== undefined ? { tags: vi.tags } : {}),
    };
    if (existing) await tx.blog_Translation.update({ where: { id: existing.id }, data });
    else await tx.blog_Translation.create({ data: { blog_id: blog.id, language_code: 'vi', ...data } });
  }

  for (const input of inputs) {
    if (input.language_code === 'vi' || !validCodes.has(input.language_code)) continue;
    const existing = await tx.blog_Translation.findUnique({
      where: { blog_id_language_code: { blog_id: blog.id, language_code: input.language_code } },
    });
    const name = input.name || existing?.name;
    const content = input.content || existing?.content;
    if (!name || !content) continue;

    // Giữ slug cũ nếu có (không đổi URL đã lập chỉ mục), chỉ tạo mới khi chưa có hoặc admin chủ động gửi slug
    const slug = existing && !input.slug ? existing.slug : await uniqueSlug(tx, input.language_code, input.slug || name, blog.id);
    const data = {
      name,
      slug,
      content,
      ...(input.summary !== undefined ? { summary: input.summary } : {}),
      ...(input.tags !== undefined ? { tags: input.tags } : {}),
    };
    if (existing) await tx.blog_Translation.update({ where: { id: existing.id }, data });
    else await tx.blog_Translation.create({ data: { blog_id: blog.id, language_code: input.language_code, ...data } });
  }
}
