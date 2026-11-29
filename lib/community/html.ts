import sanitizeHtml from 'sanitize-html';

/**
 * Lọc nội dung định dạng (TinyMCE) của bài viết cộng đồng.
 * Chỉ giữ thẻ định dạng văn bản; không có ảnh / video / iframe / style / script trong thân bài
 * (ảnh đi kèm bài nằm ở lưới ảnh riêng, giống Facebook).
 */

export const POST_HTML_MAX = 20_000;
export const POST_TEXT_MAX = 5_000;

const OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: ['p', 'br', 'h2', 'h3', 'strong', 'b', 'em', 'i', 'u', 's', 'blockquote', 'ul', 'ol', 'li', 'a', 'hr', 'code', 'pre', 'span'],
  allowedAttributes: { a: ['href', 'target', 'rel'] },
  allowedSchemes: ['http', 'https', 'mailto'],
  allowProtocolRelative: false,
  // Link do người dùng nhập: luôn mở tab mới, không truyền điểm SEO
  transformTags: {
    a: (tagName, attribs) => ({
      tagName,
      attribs: { href: attribs.href || '#', target: '_blank', rel: 'nofollow ugc noopener noreferrer' },
    }),
    b: 'strong',
    i: 'em',
    h1: 'h2',
    h4: 'h3',
    h5: 'h3',
    h6: 'h3',
    div: 'p',
  },
  // Thẻ không được phép: giữ chữ bên trong, bỏ thẻ
  disallowedTagsMode: 'discard',
  exclusiveFilter: (frame) => frame.tag === 'a' && !frame.text.trim(),
};

/** HTML → chữ thuần (giữ xuống dòng giữa các khối) để tìm kiếm, lọc từ khoá, trích hashtag, mô tả SEO. */
export function htmlToText(html: string): string {
  const withBreaks = html
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\/(p|h2|h3|li|blockquote|pre)>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ');
  const text = sanitizeHtml(withBreaks, { allowedTags: [], allowedAttributes: {} });
  return text
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const TITLE_MAX = 150;

/**
 * Đọc tiêu đề + nội dung bài viết từ body request.
 * Ưu tiên `content_html` (TinyMCE); không có thì dùng `content` chữ thuần (client cũ / API).
 */
export function readPostContent(body: Record<string, unknown>) {
  const title =
    typeof body.title === 'string'
      ? body.title.replace(/\s+/g, ' ').trim().slice(0, TITLE_MAX) || null
      : null;
  if (body.content_html !== undefined) {
    const { html, text } = sanitizePostHtml(body.content_html);
    return { title, html, text };
  }
  const text =
    typeof body.content === 'string'
      ? body.content
          .replace(/\r\n?/g, '\n')
          .replace(/\n{3,}/g, '\n\n')
          .trim()
          .slice(0, POST_TEXT_MAX)
      : '';
  return { title, html: null, text };
}

/** Lọc HTML người dùng gửi lên. Trả về HTML an toàn + bản chữ thuần; HTML rỗng (chỉ có thẻ trống) → null. */
export function sanitizePostHtml(input: unknown): { html: string | null; text: string } {
  if (typeof input !== 'string' || !input.trim()) return { html: null, text: '' };
  const html = sanitizeHtml(input.slice(0, POST_HTML_MAX * 2), OPTIONS)
    .replace(/<p>(\s|&nbsp;|<br\s*\/?>)*<\/p>/gi, '') // đoạn trống
    .trim()
    .slice(0, POST_HTML_MAX);
  const text = htmlToText(html).slice(0, POST_TEXT_MAX);
  return text ? { html, text } : { html: null, text: '' };
}
