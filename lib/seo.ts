import type { Metadata } from 'next';
import { routing } from '@/i18n/navigation';

// Địa chỉ gốc của website (không có dấu / cuối). Production phải đặt NEXT_PUBLIC_SITE_URL.
function resolveSiteUrl(): string {
  const raw = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').trim().replace(/\/+$/, '');
  return /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
}

export const SITE_URL = resolveSiteUrl();
export const SITE_NAME = 'Hà Tĩnh Travel';
export const LOCALES: readonly string[] = routing.locales;
export const DEFAULT_LOCALE = routing.defaultLocale;

// Mã ngôn ngữ dùng cho og:locale
const OG_LOCALES: Record<string, string> = {
  vi: 'vi_VN',
  en: 'en_US',
  ja: 'ja_JP',
  ko: 'ko_KR',
  ru: 'ru_RU',
  zh: 'zh_CN',
};

/** URL tuyệt đối của một đường dẫn trong ngôn ngữ `locale`. `path` bắt đầu bằng "/" hoặc rỗng (trang chủ). */
export function localizedUrl(locale: string, path = ''): string {
  const clean = path === '/' ? '' : path;
  return `${SITE_URL}/${locale}${clean}`;
}

/** Bản dịch của cùng một trang: `path` dùng chung cho mọi ngôn ngữ, hoặc map { locale: path } khi slug khác nhau. */
export type LocalizedPaths = string | Record<string, string>;

function pathFor(paths: LocalizedPaths, locale: string): string | undefined {
  return typeof paths === 'string' ? paths : paths[locale];
}

/** `alternates` (canonical + hreflang) cho một trang. Chỉ liệt kê ngôn ngữ thực sự có đường dẫn. */
export function buildAlternates(locale: string, paths: LocalizedPaths, canonicalPath?: string): NonNullable<Metadata['alternates']> {
  const languages: Record<string, string> = {};
  for (const code of LOCALES) {
    const p = pathFor(paths, code);
    if (p !== undefined) languages[code] = localizedUrl(code, p);
  }
  const defaultPath = pathFor(paths, DEFAULT_LOCALE) ?? pathFor(paths, locale);
  if (defaultPath !== undefined) languages['x-default'] = localizedUrl(DEFAULT_LOCALE, defaultPath);

  const own = canonicalPath ?? pathFor(paths, locale) ?? defaultPath ?? '';
  return { canonical: localizedUrl(locale, own), languages };
}

export interface PageSeoInput {
  locale: string;
  paths: LocalizedPaths;
  /** Đường dẫn canonical của trang đang xem, khi khác với bản dịch cùng ngôn ngữ (vd. đang hiện bản dự phòng) */
  canonicalPath?: string;
  title: string;
  description?: string;
  image?: string | null;
  type?: 'website' | 'article';
  publishedTime?: string;
  modifiedTime?: string;
  noIndex?: boolean;
}

/** Metadata đầy đủ: title, description, canonical, hreflang, Open Graph, Twitter. */
export function buildMetadata(input: PageSeoInput): Metadata {
  const { locale, paths, canonicalPath, title, description, image, type = 'website', publishedTime, modifiedTime, noIndex } = input;
  const alternates = buildAlternates(locale, paths, canonicalPath);
  const images = image ? [{ url: image, alt: title }] : undefined;

  return {
    title,
    description,
    alternates,
    ...(noIndex ? { robots: { index: false, follow: false } } : {}),
    openGraph: {
      title,
      description,
      url: alternates.canonical as string,
      siteName: SITE_NAME,
      locale: OG_LOCALES[locale] ?? locale,
      alternateLocale: LOCALES.filter((l) => l !== locale).map((l) => OG_LOCALES[l] ?? l),
      type,
      images,
      ...(type === 'article' ? { publishedTime, modifiedTime } : {}),
    },
    twitter: { card: image ? 'summary_large_image' : 'summary', title, description, images: image ? [image] : undefined },
  };
}

/** Bỏ thẻ HTML, gọn khoảng trắng, cắt về `max` ký tự (cắt ở ranh giới từ) — dùng cho meta description. */
export function toPlainText(html: string | null | undefined, max = 160): string {
  const text = (html ?? '')
    .replace(/\[\[place:[^\]]*\]\]/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

/** Ảnh tuyệt đối cho og:image / JSON-LD (ảnh lưu đường dẫn tương đối thì ghép với SITE_URL). */
export function absoluteImage(src: string | null | undefined): string | undefined {
  if (!src) return undefined;
  if (/^https?:\/\//i.test(src)) return src;
  return `${SITE_URL}${src.startsWith('/') ? '' : '/'}${src}`;
}

// ---------- JSON-LD ----------

export interface Crumb {
  name: string;
  /** Đường dẫn không gồm locale; bỏ trống ở mục cuối (trang hiện tại) thì dùng `currentPath`. */
  path: string;
}

export function breadcrumbLd(locale: string, crumbs: Crumb[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.name,
      item: localizedUrl(locale, crumb.path),
    })),
  };
}

export function aggregateRatingLd(rating?: { avg: number; count: number } | null) {
  if (!rating || rating.count <= 0) return undefined;
  return {
    '@type': 'AggregateRating',
    ratingValue: rating.avg,
    reviewCount: rating.count,
    bestRating: 5,
    worstRating: 1,
  };
}

export function websiteLd(locale: string, searchPath = '/search') {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE_NAME,
    url: localizedUrl(locale),
    inLanguage: locale,
    potentialAction: {
      '@type': 'SearchAction',
      target: `${localizedUrl(locale, searchPath)}?q={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  };
}

/** Xoá khoá undefined/null/rỗng để JSON-LD gọn và hợp lệ. */
export function compactLd<T>(value: T): T {
  if (Array.isArray(value)) return value.map(compactLd).filter((v) => v !== undefined) as T;
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .map(([k, v]) => [k, compactLd(v)] as const)
      .filter(([, v]) => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && v.length === 0));
    return Object.fromEntries(entries) as T;
  }
  return value;
}
