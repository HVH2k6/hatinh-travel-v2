import { cache } from 'react';
import type { Prisma } from '@prisma/client';
import { marked } from 'marked';
import prisma from '@/lib/prisma';
import { sanitizeRichText } from '@/lib/sanitize';
import { toPlainText } from '@/lib/seo';
import { pickTranslation } from './translation';

const FALLBACK_LOCALE = 'vi';

const blogInclude = {
  translations: true,
  category: { include: { translations: true } },
} satisfies Prisma.BlogInclude;

type BlogRow = Prisma.BlogGetPayload<{ include: typeof blogInclude }>;

export interface BlogListItem {
  id: string;
  slug: string;
  name: string;
  summary: string;
  image: string;
  author: string | null;
  views: number;
  created_at: Date;
  updated_at: Date;
  category: { slug: string; name: string } | null;
  tags: string[];
  /** true = chưa có bản dịch ngôn ngữ đang xem, đang hiện tiếng Việt */
  isFallback: boolean;
}

export interface TocItem {
  id: string;
  text: string;
  level: 2 | 3;
}

export interface BlogDetail extends BlogListItem {
  /** Nội dung đã lọc HTML, đã gắn id cho tiêu đề, chia thành các đoạn; đoạn `place` là thẻ địa điểm nhúng */
  parts: ({ type: 'html'; html: string } | { type: 'place'; slug: string })[];
  toc: TocItem[];
  readingMinutes: number;
  /** slug theo từng ngôn ngữ đã có bản dịch (dùng cho hreflang) */
  slugs: Record<string, string>;
  list_image: string[];
}

// Bản dịch hiệu lực theo locale; blog nào cũng có ít nhất bản gốc tiếng Việt (cột trên bảng Blog)
function resolve(row: BlogRow, locale: string) {
  const exact = row.translations.find((t) => t.language_code === locale);
  const picked = exact ?? pickTranslation(row.translations, FALLBACK_LOCALE);
  const catTrans = pickTranslation(row.category?.translations, locale);

  return {
    exact: !!exact,
    name: picked?.name || row.name,
    slug: picked?.slug || row.slug,
    summary: picked?.summary || '',
    content: picked?.content || row.content,
    tags: picked?.tags ?? [],
    category: row.category ? { slug: row.category.slug, name: catTrans?.name || row.category.slug } : null,
  };
}

// Nội dung do admin gõ trong ô văn bản thường nên thường là Markdown; bài đã là HTML thì giữ nguyên.
const LOOKS_LIKE_HTML = /<(p|h[1-6]|div|ul|ol|li|img|br|table|figure|blockquote)[\s>/]/i;

export function contentToHtml(raw: string): string {
  if (LOOKS_LIKE_HTML.test(raw)) return raw;
  return marked.parse(raw, { gfm: true, breaks: true, async: false }) as string;
}

function toListItem(row: BlogRow, locale: string): BlogListItem {
  const r = resolve(row, locale);
  return {
    id: row.id,
    slug: r.slug,
    name: r.name,
    summary: r.summary || toPlainText(contentToHtml(r.content), 160),
    image: row.image,
    author: row.author,
    views: row.views,
    created_at: row.created_at,
    updated_at: row.updated_at,
    category: r.category,
    tags: r.tags,
    isFallback: !r.exact,
  };
}

export interface BlogListFilters {
  category?: string;
  tag?: string;
  page?: number;
  pageSize?: number;
}

export async function listBlogs(locale: string, filters: BlogListFilters = {}) {
  const pageSize = filters.pageSize ?? 12;
  const where: Prisma.BlogWhereInput = {
    is_active: true,
    ...(filters.category ? { category: { slug: filters.category, is_active: true } } : {}),
    ...(filters.tag ? { translations: { some: { tags: { has: filters.tag } } } } : {}),
  };

  const total = await prisma.blog.count({ where });
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(1, filters.page ?? 1), totalPages);

  const rows = await prisma.blog.findMany({
    where,
    orderBy: { created_at: 'desc' },
    skip: (page - 1) * pageSize,
    take: pageSize,
    include: blogInclude,
  });

  return { items: rows.map((row) => toListItem(row, locale)), total, page, totalPages };
}

export async function getLatestBlogs(locale: string, take = 3) {
  const rows = await prisma.blog.findMany({
    where: { is_active: true },
    orderBy: { created_at: 'desc' },
    take,
    include: blogInclude,
  });
  return rows.map((row) => toListItem(row, locale));
}

export async function getBlogCategories(locale: string) {
  const rows = await prisma.blog_Category.findMany({
    where: { is_active: true, blogs: { some: { is_active: true } } },
    orderBy: { position: 'asc' },
    include: { translations: true },
  });
  return rows.map((c) => ({ slug: c.slug, name: pickTranslation(c.translations, locale)?.name || c.slug }));
}

// ---------- Nội dung bài viết ----------

const PLACE_MARKER = /<p>\s*\[\[place:([a-z0-9][a-z0-9-]*)\]\]\s*<\/p>/gi;

// Trang đã có <h1> là tiêu đề bài: bỏ <h1> đầu bài nếu trùng tiêu đề, các <h1> còn lại hạ thành <h2>
function normalizeH1(html: string, title: string): string {
  const plain = (v: string) => v.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
  const withoutLead = html.replace(/^\s*<h1[^>]*>([\s\S]*?)<\/h1>/i, (m, inner: string) => (plain(inner) === title.trim().toLowerCase() ? '' : m));
  return withoutLead.replace(/<h1(\s|>)/gi, '<h2$1').replace(/<\/h1>/gi, '</h2>');
}

function slugifyHeading(text: string, used: Set<string>): string {
  const base =
    text
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/đ/gi, 'd')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'muc';
  let id = base;
  let n = 2;
  while (used.has(id)) id = `${base}-${n++}`;
  used.add(id);
  return id;
}

/** Gắn id cho h2/h3 và trả về mục lục. HTML đầu vào đã qua sanitizeRichText. */
export function addHeadingIds(html: string): { html: string; toc: TocItem[] } {
  const used = new Set<string>();
  const toc: TocItem[] = [];
  const out = html.replace(/<h([23])([^>]*)>([\s\S]*?)<\/h\1>/gi, (_m, level: string, attrs: string, inner: string) => {
    const text = inner.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    if (!text) return _m;
    const id = slugifyHeading(text, used);
    toc.push({ id, text, level: Number(level) as 2 | 3 });
    return `<h${level}${attrs.replace(/\sid="[^"]*"/i, '')} id="${id}">${inner}</h${level}>`;
  });
  return { html: out, toc };
}

function splitParts(html: string): BlogDetail['parts'] {
  const parts: BlogDetail['parts'] = [];
  let last = 0;
  for (const match of html.matchAll(PLACE_MARKER)) {
    const index = match.index ?? 0;
    if (index > last) parts.push({ type: 'html', html: html.slice(last, index) });
    parts.push({ type: 'place', slug: match[1] });
    last = index + match[0].length;
  }
  if (last < html.length) parts.push({ type: 'html', html: html.slice(last) });
  return parts;
}

// Tìm theo slug ở bất kỳ ngôn ngữ nào (bản dịch trước, rồi slug gốc của bảng Blog).
// cache() để generateMetadata và page dùng chung một lần truy vấn.
export const getBlogBySlug = cache(async (slug: string, locale: string): Promise<BlogDetail | null> => {
  const hit = await prisma.blog_Translation.findFirst({ where: { slug }, select: { blog_id: true } });
  const row = await prisma.blog.findFirst({
    where: hit ? { id: hit.blog_id, is_active: true } : { slug, is_active: true },
    include: blogInclude,
  });
  if (!row) return null;

  const r = resolve(row, locale);
  const safe = normalizeH1(sanitizeRichText(contentToHtml(r.content)), r.name);
  const { html, toc } = addHeadingIds(safe);
  const words = toPlainText(safe, Number.MAX_SAFE_INTEGER).split(/\s+/).filter(Boolean).length;

  return {
    ...toListItem(row, locale),
    parts: splitParts(html),
    toc,
    readingMinutes: Math.max(1, Math.round(words / 200)),
    slugs: Object.fromEntries([
      [FALLBACK_LOCALE, row.slug],
      ...row.translations.map((t) => [t.language_code, t.slug] as const),
    ]),
    list_image: Array.isArray(row.list_image) ? (row.list_image as string[]) : [],
  };
});

export async function getRelatedBlogs(blog: BlogDetail, locale: string, take = 3) {
  const rows = await prisma.blog.findMany({
    where: {
      is_active: true,
      id: { not: blog.id },
      OR: [
        ...(blog.category ? [{ category: { slug: blog.category.slug } }] : []),
        ...(blog.tags.length ? [{ translations: { some: { tags: { hasSome: blog.tags } } } }] : []),
      ],
    },
    orderBy: { created_at: 'desc' },
    take,
    include: blogInclude,
  });

  // Chưa đủ bài cùng chủ đề thì bù bằng bài mới nhất
  if (rows.length < take) {
    const more = await prisma.blog.findMany({
      where: { is_active: true, id: { notIn: [blog.id, ...rows.map((r) => r.id)] } },
      orderBy: { created_at: 'desc' },
      take: take - rows.length,
      include: blogInclude,
    });
    rows.push(...more);
  }
  return rows.map((row) => toListItem(row, locale));
}
