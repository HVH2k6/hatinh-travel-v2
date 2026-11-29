// Chọn bản dịch theo locale, thiếu thì lấy tiếng Việt, rồi bản đầu tiên
export function pickTranslation<T extends { language_code: string }>(list: T[] | undefined, locale: string): T | undefined {
  if (!list || list.length === 0) return undefined;
  return list.find((t) => t.language_code === locale) || list.find((t) => t.language_code === 'vi') || list[0];
}

// Cột JSON dạng { "vi": "...", "en": "..." } (bảng mới của Phase 3) → chuỗi theo locale, lùi về vi → en → giá trị đầu tiên
export function pickLocalized(value: unknown, locale: string): string | null {
  if (typeof value === 'string') return value || null;
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const map = value as Record<string, unknown>;
  const candidates = [map[locale], map.vi, map.en, ...Object.values(map)];
  const hit = candidates.find((v) => typeof v === 'string' && v.trim());
  return (hit as string | undefined) ?? null;
}
