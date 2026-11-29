/**
 * Chuyển đổi chuỗi tiếng Việt có dấu thành không dấu
 * Hỗ trợ tìm kiếm mờ (fuzzy / accent-insensitive search)
 */
export function removeAccents(str: string): string {
  if (!str) return '';
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

/**
 * Kiểm tra xem text có chứa query hay không (không phân biệt dấu và hoa thường)
 */
export function matchesUnaccent(text: string, query: string): boolean {
  if (!text || !query) return false;
  const cleanText = removeAccents(text);
  const cleanQuery = removeAccents(query);

  if (cleanText.includes(cleanQuery)) return true;

  // Hỗ trợ tìm kiếm theo từng từ đơn lẻ (AND match)
  const words = cleanQuery.split(/\s+/).filter(Boolean);
  if (words.length > 1) {
    return words.every((w) => cleanText.includes(w));
  }

  return false;
}
