import { z } from 'zod';

export const alertSchema = z.object({
  level: z.enum(['info', 'warning', 'danger']).default('info'),
  // { "vi": "...", "en": "..." } — bắt buộc có ít nhất 1 ngôn ngữ
  message: z
    .record(z.string().min(2).max(5), z.string().trim().min(1).max(500))
    .refine((v) => Object.keys(v).length > 0, 'Cần ít nhất 1 ngôn ngữ'),
  link: z.string().trim().max(500).regex(/^(https?:\/\/|\/)/, 'Link phải bắt đầu bằng http(s):// hoặc /').nullable().optional(),
  is_active: z.boolean().default(true),
  starts_at: z.coerce.date().nullable().optional(),
  ends_at: z.coerce.date().nullable().optional(),
});

// Admin app gọi từ bên ngoài → hết hạn cache ngay để banner cập nhật ở request kế tiếp
export const ALERTS_REVALIDATE = { expire: 0 } as const;
