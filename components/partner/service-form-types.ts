/** Kiểu dữ liệu form cơ sở dịch vụ (client). Số được giữ dạng chuỗi để ô nhập trống được. */

export interface ServiceTranslationValues {
  name: string;
  description: string;
  address: string;
  policies: string;
}

export interface RoomTypeValues {
  name: string;
  price: string;
  capacity: string;
  description: string;
}

export interface ServiceFormValues {
  kind: string;
  translations: Record<string, ServiceTranslationValues>;
  phone: string;
  email: string;
  website: string;
  district: string;
  address: string;
  lat: string;
  lng: string;
  price_min: string;
  price_max: string;
  cover_image: string;
  gallery: string[];
  amenities: string[];
  room_types: RoomTypeValues[];
  opening_hours: string;
  related_attraction_id: string;
  related_specialty_ids: string[];
}

export const emptyTranslation = (): ServiceTranslationValues => ({ name: '', description: '', address: '', policies: '' });

export const emptyServiceForm = (kind = 'stay'): ServiceFormValues => ({
  kind,
  translations: { vi: emptyTranslation() },
  phone: '',
  email: '',
  website: '',
  district: '',
  address: '',
  lat: '',
  lng: '',
  price_min: '',
  price_max: '',
  cover_image: '',
  gallery: [],
  amenities: [],
  room_types: [],
  opening_hours: '',
  related_attraction_id: '',
  related_specialty_ids: [],
});

/** Form → dữ liệu gửi API (/api/partner/services). */
export function toPayload(v: ServiceFormValues) {
  const num = (s: string) => (s.trim() === '' ? null : Number(s));
  return {
    kind: v.kind,
    translations: Object.fromEntries(
      Object.entries(v.translations)
        .filter(([, t]) => t.name.trim())
        .map(([lang, t]) => [lang, { name: t.name, description: t.description || null, address: t.address || null, policies: t.policies || null }]),
    ),
    phone: v.phone,
    email: v.email,
    website: v.website,
    district: v.district,
    address: v.address,
    lat: num(v.lat),
    lng: num(v.lng),
    price_min: num(v.price_min) ?? 0,
    price_max: num(v.price_max) ?? 0,
    cover_image: v.cover_image,
    gallery: v.gallery,
    amenities: v.amenities,
    room_types: v.room_types
      .filter((r) => r.name.trim())
      .map((r) => ({ name: r.name, price: num(r.price) ?? 0, capacity: num(r.capacity), description: r.description || null })),
    opening_hours: v.opening_hours,
    related_attraction_id: v.related_attraction_id,
    related_specialty_ids: v.related_specialty_ids,
  };
}
