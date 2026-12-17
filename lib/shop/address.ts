import type { Prisma } from '@prisma/client';

type Tx = Prisma.TransactionClient;

interface AddressLike {
  detail?: string | null;
  map_url?: string | null;
  ward?: { name?: string | null } | null;
  translations?: { language_code: string; detail: string | null }[];
}

/**
 * Địa chỉ hiển thị của cửa hàng: chi tiết theo ngôn ngữ → bản tiếng Việt → Address.detail, kèm tên phường/xã.
 * Phần nào trống thì bỏ (không còn dấu "," lẻ loi).
 */
export function shopLocation(address: AddressLike | null | undefined, locale: string) {
  const tr = address?.translations ?? [];
  const detail = (
    tr.find((t) => t.language_code === locale)?.detail ||
    tr.find((t) => t.language_code === 'vi')?.detail ||
    address?.detail ||
    ''
  ).trim();
  return {
    address_detail: detail,
    ward_name: address?.ward?.name?.trim() || '',
    map_url: address?.map_url || null,
  };
}

/** "Số 1 Trần Phú, Phường Thành Sen" — chỉ ghép phần có giá trị; trống hết thì chuỗi rỗng. */
export function formatShopAddress(location: { address_detail?: string | null; ward_name?: string | null } | null | undefined) {
  const detail = location?.address_detail?.trim() || '';
  const ward = location?.ward_name?.trim() || '';
  // Chi tiết đã có tên phường (người dùng gõ đủ) thì không lặp lại
  if (ward && detail.toLowerCase().includes(ward.toLowerCase())) return detail;
  return [detail, ward].filter(Boolean).join(', ');
}

/**
 * Tìm phường/xã nhắc tới trong địa chỉ dạng chữ (vd. "Số 475 Hà Huy Tập, phường Thành Sen").
 * Chỉ khớp tên đầy đủ có tiền tố ("phường Thành Sen", "xã Cẩm Bình") để tránh nhầm với tên đường
 * trùng tên phường (đường Hà Huy Tập ≠ phường Hà Huy Tập). Không chắc chắn → null.
 */
export function matchWard<W extends { code: number; name: string }>(text: string | null | undefined, wards: W[]): W | null {
  const t = (text || '').normalize('NFC').toLowerCase();
  if (!t) return null;
  const hits = wards.filter((w) => t.includes(w.name.normalize('NFC').toLowerCase()));
  // Nhiều kết quả (vd. "Phường Hà Huy Tập" là chuỗi con của tên khác) → lấy tên dài nhất
  return hits.sort((a, b) => b.name.length - a.name.length)[0] ?? null;
}

/** Bỏ phần "phường/xã ..., tỉnh/TP ..." đã có trong tên phường để lưu phần chi tiết (số nhà, đường, thôn). */
export function stripAdministrative(text: string, wardName: string) {
  const lower = text.toLowerCase();
  const i = lower.indexOf(wardName.toLowerCase());
  const head = (i >= 0 ? text.slice(0, i) : text).replace(/[\s,]+$/, '').trim();
  return head || text.trim();
}

/** Tạo hoặc cập nhật địa chỉ cửa hàng (phường/xã + chi tiết tiếng Việt). */
export async function setShopAddress(tx: Tx, shop: { id: string; address_id: string | null }, input: { ward_code: number; detail: string }) {
  const detail = input.detail.trim();
  if (shop.address_id) {
    await tx.address.update({ where: { id: shop.address_id }, data: { ward_code: input.ward_code, detail, updated_at: new Date() } });
    const vi = await tx.address_Translation.findFirst({ where: { address_id: shop.address_id, language_code: 'vi' } });
    if (vi) await tx.address_Translation.update({ where: { id: vi.id }, data: { detail, updated_at: new Date() } });
    else await tx.address_Translation.create({ data: { address_id: shop.address_id, language_code: 'vi', detail } });
    return shop.address_id;
  }
  const address = await tx.address.create({
    data: { ward_code: input.ward_code, detail, translations: { create: { language_code: 'vi', detail } } },
  });
  await tx.shop.update({ where: { id: shop.id }, data: { address_id: address.id } });
  return address.id;
}
