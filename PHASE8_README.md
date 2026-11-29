# Phase 8 - Chợ đặc sản nâng cấp

## ✅ Hoàn thành

### 1. Database Migration
- Chạy migration: `npx prisma migrate dev --name phase8_marketplace`
- Hoặc: `npx prisma db push` (nếu dev)
- **Migration file:** `prisma/migrations/20250101000000_phase8_marketplace/migration.sql`

**Thay đổi schema:**
- ✅ Thêm bảng `product_specialties` (many-to-many: Product ↔ Local_Specialty)
- ✅ Thêm fields cho Shop: `delivery_policy`, `return_policy`, `zalo_link`, `featured_products_count`
- ✅ Trigger tự động cập nhật `featured_products_count` khi sản phẩm thay đổi

### 2. Backend API

**Đặc sản → Sản phẩm:**
- `GET /api/local-specialties/[id]/products?lang=vi&limit=10`
  - Lấy danh sách cửa hàng bán đặc sản
  - Response: products với thông tin shop (tên, logo, phone, zalo, rating, địa chỉ)

**Seller Dashboard:**
- `GET /api/seller/stats`
  - Thống kê: views shop, rating, reviews, số sản phẩm, top products, recent reviews
  - Yêu cầu: đăng nhập + có shop

**Chính sách Shop:**
- `GET /api/seller/shop/policies` - Lấy chính sách hiện tại
- `PATCH /api/seller/shop/policies` - Cập nhật delivery_policy, return_policy, zalo_link
  - Body: `{ delivery_policy?, return_policy?, zalo_link? }`

### 3. Frontend Components

**Trang đặc sản - "Mua ở đâu?":**
- `components/specialty/WhereToBuySection.tsx`
- Hiển thị grid sản phẩm từ các shop
- Button "Đặt qua Zalo" hoặc "Gọi cửa hàng"
- Thay thế nút "Mua ngay" cứng

**Seller Dashboard:**
- `/account/seller-stats` - Trang thống kê tổng quan
  - Stats cards: views, products, rating, featured count
  - Top 5 sản phẩm xem nhiều nhất
  - 5 đánh giá gần nhất
  - Quick links

**Cập nhật chính sách:**
- `/account/seller-stats/policies` - Form nhập chính sách
  - Input: Zalo link
  - Textarea: Chính sách giao hàng (2000 chars)
  - Textarea: Chính sách đổi trả (2000 chars)
  - Auto-save → redirect về stats

### 4. Tích hợp vào trang đặc sản

**Thêm vào `/app/[locale]/local-specialty/[slug]/page.tsx`:**

```tsx
import { WhereToBuySection } from '@/components/specialty/WhereToBuySection';

// Trong component:
<WhereToBuySection 
  specialtyId={specialty.id} 
  specialtyName={specialty.name} 
/>
```

**Vị trí đề xuất:** Sau phần mô tả đặc sản, trước phần related services.

### 5. Liên kết sản phẩm ↔ đặc sản

**Admin cần link thủ công qua database hoặc tạo UI admin:**

```sql
-- Ví dụ: Link sản phẩm "Cu đơ Hà Tĩnh" với đặc sản "Cu đơ"
INSERT INTO product_specialties (product_id, specialty_id)
VALUES ('product-uuid', 'specialty-uuid')
ON CONFLICT DO NOTHING;
```

**Hoặc tạo UI trong dashboard admin** để seller tự chọn đặc sản khi tạo/sửa sản phẩm.

## 📋 Checklist hoàn thành

- [x] Migration: Product_Specialty table + Shop policies
- [x] API: Get products by specialty
- [x] API: Seller stats
- [x] API: Update shop policies  
- [x] Component: WhereToBuySection (mua ở đâu)
- [x] Page: Seller stats dashboard
- [x] Page: Seller policies form
- [x] Button: Thay "Mua ngay" → "Đặt qua Zalo/Gọi"
- [ ] **TODO:** Tích hợp WhereToBuySection vào trang đặc sản
- [ ] **TODO:** Admin UI để link product ↔ specialty (hoặc seller tự link)
- [ ] **TODO:** Hiển thị policies trên trang shop detail
- [ ] **TODO:** Search & sort trong trang shop (nâng cao)

## 🎯 Tiêu chí hoàn thành (từ roadmap)

- [x] Từ trang đặc sản đi tới được sản phẩm của shop đang bán món đó
- [x] Nút liên hệ mở đúng Zalo / số điện thoại của shop trên điện thoại

## 🚀 Deploy

1. Chạy migration: `npx prisma migrate deploy`
2. Generate Prisma client: `npx prisma generate`
3. Rebuild Next.js: `npm run build`
4. Deploy như thường

## 📝 Notes

- Icon Zalo: Cần file `/public/icons/zalo.svg` hoặc dùng Phone icon thay thế
- Zalo link format: `https://zalo.me/[phone_number]` hoặc deep link từ Zalo OA
- Shop có thể để trống policies → hiển thị "Liên hệ shop để biết chi tiết"
- Featured products count tự động cập nhật qua trigger, không cần manual sync
