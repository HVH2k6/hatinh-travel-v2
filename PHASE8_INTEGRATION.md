# Phase 8 - Tích hợp vào UI

## 🔧 Cần làm để hoàn thiện Phase 8

### 1. Tích hợp ShopProducts vào trang shop detail

**File:** `models/market/shop-detail.tsx`

**Thay thế phần ProductList cũ:**

```tsx
// TRƯỚC (xoá hoặc comment):
<ProductList products={productsResponse.data?.data || []} />

// SAU (thay bằng):
import { ShopProducts } from '@/components/shop/ShopProducts';

// Trong JSX:
<ShopProducts 
  shopSlug={shop.slug} 
  initialProducts={productsResponse} 
/>
```

### 2. Thêm ShopPolicies vào trang shop detail

**File:** `models/market/shop-detail.tsx`

**Thêm import:**
```tsx
import { ShopPolicies } from '@/components/shop/ShopPolicies';
```

**Thêm vào JSX (sau phần Products, trước ReviewSection):**
```tsx
{/* Chính sách cửa hàng */}
<ShopPolicies 
  deliveryPolicy={shop.delivery_policy} 
  returnPolicy={shop.return_policy} 
/>

{/* Review Section */}
<ReviewSection ... />
```

### 3. Thêm WhereToBuySection vào trang đặc sản

**File:** `app/[locale]/local-specialty/[slug]/page.tsx`

**Thêm import:**
```tsx
import { WhereToBuySection } from '@/components/specialty/WhereToBuySection';
```

**Thêm vào JSX trong component (sau phần description, trước related services):**
```tsx
{/* Mua ở đâu? */}
<div className="mt-12">
  <WhereToBuySection 
    specialtyId={specialty.id} 
    specialtyName={specialty.name} 
  />
</div>
```

### 4. Thêm link "Thống kê" vào seller menu

**File:** `components/account/account-nav.tsx` (nếu có seller menu riêng)

Hoặc thêm link trong dashboard seller hiện có để redirect tới `/account/seller-stats`.

### 5. Thêm icon Zalo

**File:** `public/icons/zalo.svg`

Download icon Zalo hoặc tạo placeholder:
```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
  <path d="M12 2C6.477 2 2 6.145 2 11.246c0 2.835 1.374 5.361 3.517 7.028l-.59 2.902c-.051.253.19.465.428.377l3.635-1.344A10.724 10.724 0 0012 20.492c5.523 0 10-4.145 10-9.246S17.523 2 12 2z"/>
</svg>
```

Hoặc dùng icon Phone thay thế trong `WhereToBuySection.tsx`.

### 6. Update Shop detail page để pass đúng slug

**File:** `app/[locale]/market/[slug]/page.tsx`

Đảm bảo component ShopDetailClient nhận đúng `shop.slug` (đã có rồi).

### 7. Admin UI: Link Product ↔ Specialty

**Cần tạo UI admin** để seller hoặc admin có thể link sản phẩm với đặc sản.

**Option 1:** Thêm vào form tạo/sửa sản phẩm trong dashboard admin
- Multi-select dropdown chọn đặc sản liên quan
- Lưu vào bảng `product_specialties`

**Option 2:** SQL thủ công (tạm thời):
```sql
-- Link product với specialty
INSERT INTO product_specialties (product_id, specialty_id)
VALUES 
  ('product-uuid-1', 'specialty-uuid-1'),
  ('product-uuid-2', 'specialty-uuid-1')
ON CONFLICT DO NOTHING;
```

### 8. Translation keys (optional)

**File:** `messages/vi.json` & `messages/en.json`

Thêm vào section `shop_detail`:
```json
{
  "shop_detail": {
    "search_products": "Tìm kiếm sản phẩm...",
    "sort_by": "Sắp xếp",
    "sort_newest": "Mới nhất",
    "sort_oldest": "Cũ nhất", 
    "sort_price_asc": "Giá thấp → cao",
    "sort_price_desc": "Giá cao → thấp",
    "sort_popular": "Phổ biến nhất",
    "sort_featured": "Nổi bật",
    "delivery_policy": "Chính sách giao hàng",
    "return_policy": "Chính sách đổi trả"
  }
}
```

## ✅ Checklist tích hợp

- [ ] Tích hợp ShopProducts với search & sort vào `/market/[slug]`
- [ ] Hiển thị ShopPolicies trên trang shop
- [ ] Thêm WhereToBuySection vào trang đặc sản
- [ ] Thêm icon Zalo hoặc dùng Phone icon
- [ ] Link seller stats vào menu account
- [ ] Tạo admin UI để link product ↔ specialty (hoặc SQL thủ công)
- [ ] Test search & sort trên trang shop
- [ ] Test button "Đặt qua Zalo" / "Gọi cửa hàng"
- [ ] Test hiển thị policies
- [ ] Test "Mua ở đâu?" trên trang đặc sản

## 🚀 Test checklist

### Trang shop (`/market/[slug]`)
- [ ] Search sản phẩm theo tên
- [ ] Sort: mới nhất, cũ nhất, giá, popular, featured
- [ ] Pagination hoạt động
- [ ] Hiển thị chính sách giao hàng/đổi trả (nếu có)
- [ ] Empty state khi search không có kết quả

### Trang đặc sản (`/local-specialty/[slug]`)
- [ ] Section "Mua ở đâu?" hiển thị
- [ ] Grid sản phẩm từ các shop
- [ ] Button "Đặt qua Zalo" mở Zalo link
- [ ] Button "Gọi cửa hàng" mở phone dialer
- [ ] Empty state khi chưa có shop bán

### Seller dashboard (`/account/seller-stats`)
- [ ] Stats cards hiển thị đúng
- [ ] Top products xem nhiều nhất
- [ ] Recent reviews
- [ ] Link "Cập nhật chính sách" hoạt động

### Seller policies (`/account/seller-stats/policies`)
- [ ] Form nhập Zalo link, delivery, return policy
- [ ] Save thành công → redirect về stats
- [ ] Validation: max length 2000 chars

## 🎯 Kết quả mong đợi

✅ Từ trang đặc sản → thấy được cửa hàng bán → liên hệ Zalo/điện thoại  
✅ Trang shop có search & sort sản phẩm  
✅ Shop hiển thị chính sách rõ ràng → tăng trust  
✅ Seller xem được thống kê → biết sản phẩm nào hot  
✅ Nút "Mua ngay" đã thay bằng "Đặt qua Zalo/Gọi" phù hợp thực tế VN  

**Phase 8 DONE!** 🎉
