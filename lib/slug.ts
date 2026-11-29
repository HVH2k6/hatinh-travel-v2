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
  return /[^\u0000-\u024F\u1EA0-\u1EF9\s\d\-_.,!?:;'"()\[\]{}]/u.test(text);
}

/**
 * Tạo slug chuẩn URL dựa trên ngôn ngữ:
 * - Ngôn ngữ Latin (tiếng Việt, tiếng Anh, Pháp...): tạo slug chữ thường chuẩn SEO (vd: le-hoi-den-cho-cui, test-festival).
 * - Ngôn ngữ phi Latin (tiếng Hàn, Nhật, Trung...): mã hoá thành phần phần trăm URL (%EB%A6%AC%EA%B7%B8%20%EC%98%A4%EB%B8%8C...)
 *   chuẩn URL như trên Wikipedia và Namu.wiki.
 */
export function generateSlug(text: string, langCode?: string): string {
  if (!text || !text.trim()) return '';
  const trimmed = text.trim();

  if (isNonLatin(trimmed, langCode)) {
    // Loại bỏ các ký tự đặc biệt nguy hiểm trong URL (/ \ ? # &) và chuẩn hóa khoảng trắng
    const clean = trimmed.replace(/[\/\\?#&]/g, '').replace(/\s+/g, ' ');
    return encodeURIComponent(clean);
  }

  const slugged = slugify(trimmed, { lower: true, strict: true, locale: 'vi' });
  if (slugged) return slugged;

  return encodeURIComponent(trimmed.replace(/[\/\\?#&]/g, ''));
}
