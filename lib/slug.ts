import slugify from 'slugify';

/**
 * Kiểm tra xem chuỗi hoặc mã ngôn ngữ có phải là phi Latin (Hàn, Nhật, Trung, Nga, Thái, Ả Rập...) hay không.
 */
export function isNonLatin(text: string, langCode?: string): boolean {
  if (langCode) {
    const nonLatinLangs = ['ko', 'ja', 'zh', 'ru', 'th', 'ar', 'hi', 'km', 'my', 'lo'];
    if (nonLatinLangs.includes(langCode.toLowerCase())) return true;
  }
  // Kiểm tra nếu có ký tự nằm ngoài bảng ký tự Latin (kể cả tiếng Việt có dấu)
  return /[^\u0000-ɏẠ-ỹ\s\d\-_.,!?:;'"()\[\]{}]/u.test(text);
}

/**
 * Giải mã chuỗi đã bị percent-encode (kể cả encode nhiều lần: %25EB → %EB → 리).
 */
function safeDecode(text: string): string {
  let current = text;
  for (let i = 0; i < 3 && /%[0-9a-f]{2}/i.test(current); i++) {
    try {
      current = decodeURIComponent(current);
    } catch {
      break;
    }
  }
  return current;
}

/**
 * Slug Unicode: giữ nguyên chữ/số của mọi hệ chữ viết (kể cả dấu kết hợp của tiếng Thái, Hindi...),
 * thay mọi ký tự khác bằng dấu gạch ngang.
 */
function unicodeSlug(text: string): string {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Tạo slug dựa trên ngôn ngữ. Slug lưu vào DB luôn ở dạng THÔ (chưa encode):
 * - Ngôn ngữ Latin (tiếng Việt, Anh, Pháp...): slug ASCII chữ thường (vd: le-hoi-den-cho-cui).
 * - Ngôn ngữ phi Latin (Hàn, Nhật, Trung...): giữ ký tự gốc (vd: 리그-오브-레전드).
 * Việc percent-encode chỉ do trình duyệt / khi dựng URL đảm nhận, KHÔNG lưu dạng %XX vào DB.
 */
export function generateSlug(text: string, langCode?: string): string {
  if (!text || !text.trim()) return '';
  const trimmed = safeDecode(text.trim());

  if (isNonLatin(trimmed, langCode)) {
    return unicodeSlug(trimmed);
  }

  const slugged = slugify(trimmed, { lower: true, strict: true, locale: 'vi' });
  if (slugged) return slugged;

  return unicodeSlug(trimmed);
}

/**
 * Chuẩn hoá slug do client gửi lên (có thể đã bị encode %XX hoặc chứa ký tự không hợp lệ).
 * Nếu slug rỗng thì sinh từ `fallbackName`.
 */
export function normalizeSlug(slug: string | null | undefined, langCode?: string, fallbackName?: string | null): string {
  const fromSlug = slug ? generateSlug(slug, langCode) : '';
  if (fromSlug) return fromSlug;
  return fallbackName ? generateSlug(fallbackName, langCode) : '';
}
