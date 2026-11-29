/** Hằng số dịch vụ dùng chung cho trang công khai, form chủ cơ sở và API (an toàn khi import ở client). */

export const SERVICE_KINDS = ['stay', 'food', 'transport', 'tour', 'essential'] as const;
export type ServiceKind = (typeof SERVICE_KINDS)[number];

// Tên huyện/thị là tên riêng, khớp với dữ liệu `district` nên giữ nguyên
export const DISTRICTS = [
  'TP Hà Tĩnh',
  'Thị xã Hồng Lĩnh',
  'Thị xã Kỳ Anh',
  'Nghi Xuân',
  'Can Lộc',
  'Cẩm Xuyên',
  'Thạch Hà',
  'Hương Sơn',
  'Hương Khê',
  'Đức Thọ',
  'Vũ Quang',
  'Lộc Hà',
  'Kỳ Anh',
] as const;

/** Tiện ích có sẵn bản dịch (services.amenity_<id>); chủ cơ sở có thể thêm tiện ích tự do. */
export const AMENITIES = ['wifi', 'pool', 'parking', 'breakfast', 'ac'] as const;

/** Ngôn ngữ chủ cơ sở có thể nhập nội dung (trùng các ngôn ngữ website đang phục vụ). */
export const CONTENT_LOCALES = ['vi', 'en', 'zh', 'ja', 'ko', 'ru'] as const;
export type ContentLocale = (typeof CONTENT_LOCALES)[number];

export const MAX_GALLERY = 12;
export const MAX_ROOM_TYPES = 30;
export const MAX_CUSTOM_AMENITIES = 15;
export const MAX_SERVICES_PER_OWNER = 10;
