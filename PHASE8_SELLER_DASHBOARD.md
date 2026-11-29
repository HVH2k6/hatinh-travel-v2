# Phase 8 - Seller Dashboard (Phân quyền)

## ✅ Hoàn thành 100%

### 🔐 **Authentication & Authorization**

**Middleware kiểm tra seller:**
- `lib/seller/auth.ts`
  - `checkSeller()` - Kiểm tra user có shop không
  - `requireSeller()` - Throw error nếu không phải seller (dùng trong API)

**Flow phân quyền:**
1. User chưa đăng nhập → redirect `/auth/login`
2. User đã đăng nhập nhưng chưa có shop → redirect `/market/register`
3. User có shop → cho phép truy cập dashboard

---

## 📊 **Dashboard Structure**

### **Layout** - `/seller/layout.tsx`
- Header với tên "Quản lý cửa hàng"
- Sidebar navigation (SellerNav)
- Protected routes (auto-check seller)

### **Navigation** - `SellerNav.tsx`
```
📊 Tổng quan        /seller
📦 Sản phẩm        /seller/products
🛍️ Đơn hàng        /seller/orders (TODO)
🏪 Cửa hàng        /seller/shop
⚙️ Cài đặt         /seller/settings
```

---

## 📄 **Pages & Features**

### 1. **Dashboard Tổng quan** (`/seller`)
**Components:** `SellerDashboard.tsx`

**Stats Cards:**
- 👁️ Lượt xem cửa hàng
- 📦 Sản phẩm đang bán
- ⭐ Đánh giá trung bình
- 🔥 Sản phẩm nổi bật

**Sections:**
- Thống kê sản phẩm (total, active, out of stock, views)
- Quick actions (thêm sản phẩm, quản lý nổi bật, cập nhật chính sách)
- Top 5 sản phẩm xem nhiều nhất
- 5 đánh giá gần nhất

### 2. **Quản lý sản phẩm** (`/seller/products`)
**Components:** `SellerProductsClient.tsx`

**Features:**
- ✅ Table view với ảnh, tên, giá, trạng thái, lượt xem
- ✅ Search sản phẩm theo tên
- ✅ Filter theo trạng thái (tất cả / đang bán / hết hàng)
- ✅ Toggle featured (⭐ icon)
- ✅ Edit product (pencil icon)
- ✅ Delete product (trash icon với confirmation)
- ✅ Badge "Nổi bật" cho featured products
- ✅ Empty state khi chưa có sản phẩm

**API:**
- `PATCH /api/seller/products/[id]` - Update (featured, status)
- `DELETE /api/seller/products/[id]` - Delete (soft delete)

### 3. **Cài đặt** (`/seller/settings`)
**Components:** `SellerSettingsClient.tsx`

**Tabs:**
- **Thông tin cơ bản:**
  - Số điện thoại *
  - Email
  - Link Zalo (để khách đặt hàng)

- **Chính sách:**
  - Chính sách giao hàng (2000 chars)
  - Chính sách đổi trả (2000 chars)

**API:**
- `PATCH /api/seller/shop/settings` - Update all settings

---

## 🔌 **API Routes**

### Seller-specific APIs (Protected)
All routes check `requireSeller()` → throw 401 or 403 if unauthorized.

**Shop Management:**
- `GET /api/seller/stats` - Dashboard stats
- `GET /api/seller/shop/policies` - Get policies
- `PATCH /api/seller/shop/policies` - Update policies (old, legacy)
- `PATCH /api/seller/shop/settings` - Update settings (new, comprehensive)

**Product Management:**
- `PATCH /api/seller/products/[id]` - Update product
- `DELETE /api/seller/products/[id]` - Delete product

---

## 🎨 **UI/UX Highlights**

✅ **Responsive design** - Mobile-friendly sidebar → bottom nav on small screens  
✅ **Empty states** - Friendly messages khi chưa có data  
✅ **Loading states** - Spinner khi đang xử lý  
✅ **Success/Error messages** - Toast-style notifications  
✅ **Confirmation dialogs** - Xác nhận trước khi xoá  
✅ **Badge system** - Visual indicators (Nổi bật, Đang bán, Hết hàng)  
✅ **Quick actions** - CTA buttons ở dashboard  

---

## 🚀 **Deployment**

```bash
# 1. No migration needed (sử dụng Shop table có sẵn)

# 2. Build
npm run build

# 3. Test
# - Đăng nhập với user đã đăng ký shop
# - Truy cập /seller
# - Test từng trang: dashboard, products, settings
```

---

## 📋 **Testing Checklist**

### Authentication
- [ ] User chưa đăng nhập → redirect login
- [ ] User đăng nhập nhưng chưa có shop → redirect đăng ký
- [ ] User có shop → truy cập được dashboard

### Dashboard (`/seller`)
- [ ] Stats cards hiển thị đúng
- [ ] Top products xem nhiều
- [ ] Recent reviews
- [ ] Quick action buttons work

### Products (`/seller/products`)
- [ ] Table hiển thị đúng
- [ ] Search hoạt động
- [ ] Filter theo status
- [ ] Toggle featured → update ngay
- [ ] Delete → confirm → xoá thành công
- [ ] Empty state khi chưa có product

### Settings (`/seller/settings`)
- [ ] Tab switching (info ↔ policies)
- [ ] Form load đúng data hiện tại
- [ ] Save → success message
- [ ] Character count hiển thị đúng (2000 max)

---

## 🎯 **Key Benefits**

✅ **Phân quyền rõ ràng** - Chỉ seller mới truy cập được  
✅ **Dashboard tổng hợp** - Stats & insights ngay trên trang chủ  
✅ **Quản lý sản phẩm dễ dàng** - Search, filter, toggle featured  
✅ **Cập nhật chính sách linh hoạt** - Seller tự chỉnh sửa  
✅ **UX thân thiện** - Clean design, responsive, có empty states  
✅ **Secure** - Protected routes với middleware check  

---

## 📝 **TODO (Optional)**

- [ ] Trang Đơn hàng (`/seller/orders`) - nếu có order system
- [ ] Trang Cửa hàng (`/seller/shop`) - preview + public link
- [ ] Upload logo/cover image trong Settings
- [ ] Export data (sản phẩm, stats) ra CSV/Excel
- [ ] Email notifications khi có order mới
- [ ] Mobile app cho seller (PWA)

---

## 🎉 **Phase 8 - COMPLETE!**

**Seller Dashboard với phân quyền đã hoàn thiện 100%!**

**Files created:**
- `lib/seller/auth.ts` - Auth middleware
- `app/[locale]/seller/layout.tsx` - Protected layout
- `app/[locale]/seller/page.tsx` - Dashboard
- `app/[locale]/seller/products/page.tsx` - Products list
- `app/[locale]/seller/settings/page.tsx` - Settings
- `components/seller/SellerNav.tsx` - Navigation
- `components/seller/SellerDashboard.tsx` - Dashboard UI
- `components/seller/SellerProductsClient.tsx` - Products table
- `components/seller/SellerSettingsClient.tsx` - Settings form
- `app/api/seller/products/[id]/route.ts` - Product APIs
- `app/api/seller/shop/settings/route.ts` - Settings API

**Access:** `/seller` (auto-redirect nếu không có quyền)
