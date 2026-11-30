/**
 * Giải mã slug URL an toàn — hỗ trợ cả slug bị double-encode (%25XX → %XX → ký tự)
 * và slug đơn-encode thông thường.
 */
export function decodeSlug(raw: string): string {
  try {
    const once = decodeURIComponent(raw);
    if (once.includes('%')) return decodeURIComponent(once);
    return once;
  } catch {
    try { return decodeURIComponent(raw); } catch { return raw; }
  }
}
