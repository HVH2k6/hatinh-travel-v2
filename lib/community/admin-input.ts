import { BADGE_RULES } from '@/lib/community/rewards';

/** Đọc & kiểm tra dữ liệu admin gửi lên cho huy hiệu / voucher. Trả về { data } hoặc { error }. */

type Result<T> = { data: T; error?: undefined } | { data?: undefined; error: string };

/** JSON đa ngôn ngữ { vi, en, ... } — bắt buộc có "vi". Chuỗi đơn được coi là tiếng Việt. */
export function localizedJson(value: unknown, field: string, required: boolean): Result<Record<string, string> | null> {
  if (value == null || value === '') return required ? { error: `${field} là bắt buộc` } : { data: null };
  const map = typeof value === 'string' ? { vi: value } : value;
  if (typeof map !== 'object' || Array.isArray(map)) return { error: `${field} không hợp lệ` };
  const clean: Record<string, string> = {};
  for (const [k, v] of Object.entries(map as Record<string, unknown>)) {
    if (/^[a-z]{2}$/.test(k) && typeof v === 'string' && v.trim()) clean[k] = v.trim().slice(0, 500);
  }
  if (required && !clean.vi) return { error: `${field} cần có tiếng Việt (vi)` };
  return { data: Object.keys(clean).length ? clean : null };
}

const int = (v: unknown, min: number, max: number) => {
  const n = Math.trunc(Number(v));
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
};

const dateOrNull = (v: unknown): Date | null | 'invalid' => {
  if (v == null || v === '') return null;
  const d = new Date(String(v));
  return Number.isNaN(d.getTime()) ? 'invalid' : d;
};

export function parseBadge(body: Record<string, unknown>, partial: boolean) {
  const out: Record<string, unknown> = {};
  if (!partial || body.code !== undefined) {
    const code = typeof body.code === 'string' ? body.code.trim().toLowerCase() : '';
    if (!/^[a-z0-9_]{2,40}$/.test(code)) return { error: 'Mã huy hiệu chỉ gồm a-z, 0-9, _ (2–40 ký tự)' };
    out.code = code;
  }
  if (!partial || body.name !== undefined) {
    const r = localizedJson(body.name, 'Tên huy hiệu', true);
    if (r.error) return { error: r.error };
    out.name = r.data;
  }
  if (body.description !== undefined) {
    const r = localizedJson(body.description, 'Mô tả', false);
    if (r.error) return { error: r.error };
    out.description = r.data ?? undefined;
  }
  if (!partial || body.rule_type !== undefined) {
    if (!BADGE_RULES.includes(body.rule_type as (typeof BADGE_RULES)[number])) return { error: `Điều kiện phải là: ${BADGE_RULES.join(', ')}` };
    out.rule_type = body.rule_type;
  }
  if (!partial || body.threshold !== undefined) {
    const n = int(body.threshold, 1, 100_000);
    if (n == null) return { error: 'Ngưỡng phải từ 1' };
    out.threshold = n;
  }
  if (body.points_reward !== undefined) {
    const n = int(body.points_reward, 0, 100_000);
    if (n == null) return { error: 'Điểm thưởng không hợp lệ' };
    out.points_reward = n;
  }
  if (body.icon !== undefined) out.icon = typeof body.icon === 'string' ? body.icon.slice(0, 500) || null : null;
  if (body.position !== undefined) out.position = int(body.position, 0, 10_000) ?? 0;
  if (body.is_active !== undefined) out.is_active = !!body.is_active;
  return { data: out };
}

export function parseVoucher(body: Record<string, unknown>, partial: boolean) {
  const out: Record<string, unknown> = {};
  if (!partial || body.title !== undefined) {
    const r = localizedJson(body.title, 'Tên voucher', true);
    if (r.error) return { error: r.error };
    out.title = r.data;
  }
  if (body.description !== undefined) {
    const r = localizedJson(body.description, 'Mô tả', false);
    if (r.error) return { error: r.error };
    out.description = r.data ?? undefined;
  }
  if (!partial || body.points_cost !== undefined) {
    const n = int(body.points_cost, 1, 1_000_000);
    if (n == null) return { error: 'Số điểm đổi phải từ 1' };
    out.points_cost = n;
  }
  if (body.quantity !== undefined) {
    if (body.quantity === null || body.quantity === '') out.quantity = null;
    else {
      const n = int(body.quantity, 0, 1_000_000);
      if (n == null) return { error: 'Số lượng không hợp lệ' };
      out.quantity = n;
    }
  }
  if (body.per_user_limit !== undefined) {
    const n = int(body.per_user_limit, 1, 100);
    if (n == null) return { error: 'Giới hạn mỗi người phải từ 1' };
    out.per_user_limit = n;
  }
  for (const key of ['valid_from', 'valid_until'] as const) {
    if (body[key] !== undefined) {
      const d = dateOrNull(body[key]);
      if (d === 'invalid') return { error: `${key} không hợp lệ` };
      out[key] = d;
    }
  }
  if (out.valid_from && out.valid_until && (out.valid_until as Date) <= (out.valid_from as Date)) return { error: 'Ngày hết hạn phải sau ngày bắt đầu' };
  if (body.shop_id !== undefined) out.shop_id = typeof body.shop_id === 'string' && body.shop_id ? body.shop_id : null;
  if (body.discount_text !== undefined) out.discount_text = typeof body.discount_text === 'string' ? body.discount_text.trim().slice(0, 120) || null : null;
  if (body.image !== undefined) out.image = typeof body.image === 'string' ? body.image.slice(0, 2000) || null : null;
  if (body.is_active !== undefined) out.is_active = !!body.is_active;
  return { data: out };
}
