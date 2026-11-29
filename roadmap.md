# Hà Tĩnh Travel — Roadmap

> Kế hoạch code theo phase. Mỗi phase có người phụ trách, checklist để tick, tiêu chí hoàn thành.
> Chi tiết từng chức năng: [`outline.md`](outline.md) (mã mục **Bx**) · Thiết kế: [canvas Claude Design](https://claude.ai/artifact/VWuP3tphtsAzjXkbULRsF5) · Rà soát kỹ thuật: [`note.md`](note.md).
>
> Cách dùng: ghi tên vào ô **Phụ trách**, đổi **Trạng thái**, tick `- [x]` khi xong từng việc. Phase chỉ được đánh dấu xong khi đạt toàn bộ **Tiêu chí hoàn thành**.

## Tổng quan

| Phase | Nội dung | Mục outline | Ước tính* | Phụ thuộc | Phụ trách | Trạng thái |
|---|---|---|---|---|---|---|
| 0 | Sửa lỗi, bảo mật, đồng bộ database | B0 | 1 tuần | — | [ ] | 🟡 Gần xong (còn: Turnstile, upload giữ nguyên theo quyết định) |
| 1 | Khung giao diện mới | B1 | 2 tuần | P0 | [ ] | 🔍 Code xong, chờ xem lại trên trình duyệt + Lighthouse |
| 2 | Tài khoản & yêu thích | B2 | 1 tuần | P1 | [ ] | 🔍 Code xong, chờ thử với tài khoản / email thật + cấu hình Supabase |
| 3 | Bản đồ, thông tin thực tế, đánh giá | B8, B12 | 2 tuần | P1 | [ ] | 🔍 Code xong, chờ nhập toạ độ / dữ liệu mới + xem trên trình duyệt |
| 4 | SEO & nội dung (blog) | B13 | 1 tuần | P1 | [ ] | 🔍 Code xong, chờ đặt `NEXT_PUBLIC_SITE_URL` + kiểm tra Rich Results / nhập bản dịch blog |
| 5 | Lễ hội, thuyết minh, không gian trưng bày | B3, B6, B15 | 3 tuần | P2, P3 | [ ] | ⬜ |
| 6 | Tìm kiếm, trợ lý AI, lịch trình | B10, B9 | 2–3 tuần | P2, P3 | [ ] | ⬜ |
| 7 | Dịch vụ & booking hướng dẫn viên | B4, B5 | 3 tuần | P2, P3 | [ ] | ⬜ |
| 8 | Chợ đặc sản nâng cấp | B11 | 2 tuần | P2 | [ ] | ⬜ |
| 9 | Cộng đồng du lịch (social) | B7 | 3 tuần | P2, P5 | [ ] | ⬜ |
| 10 | Tiện ích & vận hành | B14 | liên tục | P1 | [ ] | ⬜ |

\* Ước tính cho 1 người làm toàn thời gian. Ký hiệu trạng thái: ⬜ chưa bắt đầu · 🟡 đang làm · 🔍 đang review · ✅ xong.

**Làm song song:** sau Phase 1, các phase **2 · 3 · 4** chạy song song được. Sau Phase 3, các phase **5 · 6 · 7 · 8** chạy song song được (mỗi người một phase).

```
P0 → P1 ─┬─ P2 ─┬─ P5 ── P9
         ├─ P3 ─┼─ P6
         ├─ P4  ├─ P7
         └─ P10 └─ P8
```

---

## Quy ước chung (đọc trước khi code)

- [ ] Đọc `AGENTS.md`: dự án dùng **Next.js 16.2** – API khác bản cũ, đọc tài liệu trong `node_modules/next/dist/docs/` trước khi viết route / layout / proxy mới.
- **Database:** **không dùng `prisma db push`** (sẽ làm mất dữ liệu cột `status`, xem B0). Sau Phase 0, mọi thay đổi schema đi qua `npx prisma migrate dev --name <ten>`, commit cả thư mục `prisma/migrations/`.
- **Giao diện:** theo artboard **"Hệ thiết kế"** trên canvas – shadcn/ui có sẵn trong `components/ui/`, màu nhấn `--primary` = `#C2410C`, nút `rounded-md`, thẻ `rounded-xl`, tiêu đề `font-semibold`. Không tự chế component đã có trong shadcn.
- **Đa ngôn ngữ:** mọi chữ hiển thị đưa vào `messages/*.json` (tối thiểu `vi` + `en`, các ngôn ngữ khác fallback). Link nội bộ dùng `Link` từ `@/i18n/navigation`.
- **Git:** mỗi phase một nhánh `phase-<số>-<ten-ngan>`, mỗi việc lớn một PR. PR ghi rõ mục outline (vd. `B3`) và ảnh chụp màn hình.
- **Hoàn thành một việc** = chạy được trên `npm run dev`, `npm run build` không lỗi, `npm run lint` sạch, hiển thị đúng trên điện thoại (390px) và máy tính.

---

## Phase 0 — Sửa lỗi, bảo mật, đồng bộ database

**Phụ trách:** [ ] · **Bắt đầu:** [ ] · **Xong:** [ ] · **Outline:** B0

**Mục tiêu:** hết lỗ hổng bảo mật, hết link hỏng, database và schema khớp nhau để các phase sau làm migration an toàn.

### Bảo mật
- [ ] ~~Gỡ cookie / session TikTok khỏi `app/api/upload-image-single/route.ts`~~ — **giữ nguyên upload TikTok theo quyết định của chủ dự án (05/11/2026)**.
- [ ] ~~Viết lại API upload dùng Supabase Storage~~ — tạm hoãn cùng mục trên (bucket `uploads` đã tạo sẵn trên Supabase, chưa dùng).
- [ ] ~~Cập nhật mọi chỗ gọi upload sang API mới~~ — tạm hoãn; `components/input/input-image-upload.tsx` vẫn gửi ảnh (kể cả CCCD) tới `anhviafb.com`.
- [x] Rate-limit `/api/ai-consult`: khách 10 câu / 10 phút theo IP, đã đăng nhập 30 câu / 10 phút, câu hỏi tối đa 1000 ký tự (`lib/rate-limit.ts`, lưu trong bộ nhớ – cần Redis khi chạy nhiều instance).
- [ ] Thêm Turnstile cho `/api/ai-consult` — cần `TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` (chưa có trong `.env`).
- [x] Sanitize HTML mô tả ở trang chi tiết địa điểm, đặc sản, văn hoá (cả `link_video`), blog (`lib/sanitize.ts`, lọc phía server).
- [x] Rà quyền mọi route `app/api/admin/*` và `app/api/seller/*`: tất cả đã chặn bằng `checkAdmin` / `checkUser` + kiểm tra chủ sở hữu, không phát hiện lỗ hổng.

### Sửa lỗi
- [x] Trang tìm kiếm: link kết quả `/attractions/...` → `/tourist-attractions/...`; mặc định tìm cả 3 loại.
- [x] Header mobile: nút đăng nhập → `/auth/login`; ẩn khi đã đăng nhập, hiện nút đăng xuất.
- [x] Trang chủ: "Xem thêm" địa điểm → `/tourist-attractions` (làm cùng Phase 1).
- [x] `models/product/product-detail.tsx`: đổi `next/link` sang `Link` của i18n.
- [x] Đưa text hard-code của trang tìm kiếm + header mobile vào `messages/*.json` (đủ 9 ngôn ngữ).
- [x] Xoá file test còn sót (`test.txt`, `app/[locale]/test/page.tsx`).

### Database
> 05/11/2026: dự án đã chuyển sang **project Supabase mới** (`fpfscnxiqbhkcmywgwkm`, region ap-southeast-2). Database mới **khớp hoàn toàn** `schema.prisma` (có bảng `Blog`, cột `Ward.district_name`, đủ khoá ngoại) nên không cần `db pull` / migration sửa lệch như project cũ.
>
> Lưu ý `.env`: mật khẩu database có ký tự đặc biệt phải mã hoá URL (`#` → `%23`, `@` → `%40`…), nếu không Prisma báo `Invalid URL`.
>
> Từ nay thay đổi schema: sửa `schema.prisma` → `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script --output prisma/migrations/<timestamp>_<ten>/migration.sql` → xem lại SQL → `npx prisma migrate deploy`. Không dùng `db push` / `migrate dev` trên database thật.

- [x] ~~`npx prisma db pull`~~ — không cần: database mới đã khớp schema.
- [x] ~~Bổ sung lại quan hệ thiếu~~ — không cần: database mới đã có đủ khoá ngoại.
- [x] Tạo migration nền `prisma/migrations/0_init` và đánh dấu đã áp dụng (`migrate resolve --applied 0_init`).
- [x] Bảng `Blog` đã có trong database mới.
- [x] `prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma` → migration rỗng; `migrate status` → *Database schema is up to date*.

**Tiêu chí hoàn thành**
- [ ] Không còn secret nào trong code (`git grep` cookie, token, key).
- [ ] Upload ảnh hoạt động qua Supabase Storage, người chưa đăng nhập bị từ chối.
- [ ] Tất cả trang hiện có mở được, không lỗi Prisma trong log.
- [x] `migrate diff` không còn khác biệt (05/11/2026).

---

## Phase 1 — Khung giao diện mới

**Phụ trách:** [ ] · **Bắt đầu:** [ ] · **Xong:** [ ] · **Outline:** B1 · **Thiết kế:** Hệ thiết kế, Trang chủ, Trang chủ – điện thoại, Danh sách địa điểm

**Mục tiêu:** toàn site dùng chung một bộ giao diện mới; các phase sau chỉ việc ghép trang.

### Nền tảng
- [x] Token trong `app/globals.css`: `--primary` = orange-700 (#C2410C), nền / viền / chữ theo slate.
- [x] Font **Be Vietnam Pro** qua `next/font/google` (subset `vietnamese`, biến `--font-be-vietnam`).
- [x] `lang` đặt trên thẻ `<html>` theo locale (`getLocale()` trong `app/layout.tsx`), bỏ `<div lang>`.
- [x] Logo "Hà Tĩnh Travel" (`components/brand/logo.tsx`).
- [x] Dự phòng bản dịch trong `i18n/request.ts`: thiếu khoá → tiếng Anh → tiếng Việt (không còn hiện tên khoá).

### Component dùng chung
- [x] `SiteHeader` mới: Khám phá ▾ (Địa điểm, Đặc sản, Văn hoá, Tìm kiếm) · Chợ đặc sản · Cẩm nang; mobile dùng `Sheet`. *Lễ hội / Dịch vụ / Cộng đồng thêm vào menu khi có trang (P5, P7, P9).* Dùng `DropdownMenu` có sẵn thay `NavigationMenu`.
- [x] `SiteFooter`: giới thiệu, liên kết, liên hệ (đọc từ `lib/site.ts`), điều khoản / quyền riêng tư. *Ô đăng ký bản tin để Phase 10 (cần dịch vụ gửi mail).*
- [x] `MobileTabBar`: Trang chủ · Khám phá · Tìm kiếm · Chợ · Tài khoản (ẩn từ `lg`); nút trợ lý AI dời lên trên thanh tab.
- [x] `Breadcrumb` (`components/ui/breadcrumb.tsx`) + `PageHeader` tự thêm "Trang chủ".
- [x] `PlaceCard` (`components/cards/place-card.tsx`) dùng cho địa điểm / đặc sản / văn hoá / blog: ảnh, badge, địa danh, trạng thái mở cửa (giờ Việt Nam), lượt xem, giá. *Điểm sao → Phase 3, nút lưu → Phase 2 (không đặt nút chưa chạy được).*
- [x] `SectionHeader`, `EmptyState`, `Skeleton`, `Pagination`.
- [x] `not-found.tsx`, `error.tsx` (dùng `unstable_retry` của Next 16), `loading.tsx`, và `[...rest]` để URL sai cũng ra trang 404 có header / footer.

### Trang
- [x] Trang chủ mới: hero + ô tìm kiếm (gửi `?q=` sang trang tìm kiếm), thời tiết thật, 4 ô danh mục có số đếm từ DB, gợi ý từ địa điểm nổi bật, khu nổi bật / đặc sản / văn hoá, khối trợ lý AI (mở hộp chat kèm câu hỏi gợi ý), cẩm nang mới nhất. Đã bỏ số liệu hard-code và dòng thời gian (chuyển sang trang Giới thiệu).
- [x] Trang **danh sách địa điểm** `/tourist-attractions`: tìm theo tên, lọc loại hình / danh mục / khu vực / giá, sắp xếp 4 kiểu, phân trang 12 mục; mọi bộ lọc nằm trên URL.
- [x] Áp header / footer / card mới cho trang đặc sản, văn hoá, chợ, blog (có `PageHeader` + breadcrumb, chữ lấy từ file dịch). *Trang chi tiết shop / sản phẩm / địa điểm làm lại ở P3 và P8.*
- [x] Trang tĩnh: `/about`, `/contact`, `/terms`, `/privacy` (nội dung điều khoản / quyền riêng tư ở `content/legal.ts`, mô tả đúng cách hệ thống xử lý dữ liệu – **cần chủ dự án rà soát**).
- [ ] Điền thông tin liên hệ thật vào `lib/site.ts` (đang để trống → trang Liên hệ báo "đang cập nhật").

**Tiêu chí hoàn thành**
- [x] Mọi trang dùng chung header / footer mới, không còn logo "TravelTour".
- [ ] So với canvas: màu, cỡ chữ, bo góc, khoảng cách khớp artboard "Hệ thiết kế" — cần người xem lại trên trình duyệt.
- [ ] Lighthouse mobile trang chủ: Performance ≥ 80, Accessibility ≥ 90 — chưa đo.
- [ ] Không có màn hình nào cuộn ngang ở độ rộng 390px — chưa kiểm tra trên trình duyệt.
- [x] `npm run build` thành công; chạy thử bản production: 16 trang chính trả 200, không lỗi trong log (05/11/2026).

---

## Phase 2 — Tài khoản & yêu thích

**Phụ trách:** [ ] · **Bắt đầu:** [ ] · **Xong:** [ ] · **Outline:** B2 · **Thiết kế:** Đăng nhập, Hồ sơ – đã lưu & huy hiệu

- [x] Trang đăng nhập / đăng ký theo thiết kế (`AuthShell`), chữ lấy từ file dịch, `?next=` để quay lại trang cũ. *Turnstile: dự án chưa từng bật (thiếu key), để chung với mục Turnstile của Phase 0.*
- [x] Sửa lỗi cũ: form đăng ký giờ hiện màn hình "Kiểm tra hộp thư"; kiểm tra trùng email **trước** khi tạo tài khoản Supabase.
- [x] Sửa lỗi cũ: trang `/confirm` gọi sai địa chỉ (`localhost:3000/auth/confirm-email`) → nay xác thực bằng `verifyOtp` (link `?token_hash=`) hoặc đọc kết quả `#access_token` của mẫu email mặc định.
- [x] Quên mật khẩu (`/auth/forgot-password`) + đặt lại mật khẩu (`/auth/reset-password`), hỗ trợ cả 2 dạng link của Supabase.
- [x] Đăng nhập Google (`/api/auth/google` → `/api/auth/callback`, PKCE, tự tạo bản ghi `User` lần đầu). **Nút chỉ hiện khi `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true`** – cần bật provider Google trong Supabase trước.
- [x] "Ghi nhớ đăng nhập": bỏ chọn → refresh token là cookie phiên.
- [x] Trang **Hồ sơ** `/account`: tên, avatar (dùng component upload hiện có), số điện thoại, giới thiệu; **Mật khẩu** `/account/security`: đổi mật khẩu (xác minh mật khẩu cũ).
- [x] "Đánh giá của tôi" `/account/reviews` (gộp các kiểu `reviewable_type` cũ / mới).
- [x] Migration `20261106000000_add_favorites`: bảng `favorites` + enum `favorite_target` (attraction / specialty / culture / product / shop), unique theo người dùng + đối tượng.
- [x] API `/api/favorites` (GET / POST / DELETE, kiểm tra đăng nhập + đối tượng tồn tại) + `FavoritesProvider` + nút ♥ trên `PlaceCard` và 5 trang chi tiết (địa điểm, đặc sản, văn hoá, sản phẩm, cửa hàng).
- [x] "Đã lưu" `/account/saved`, lọc theo loại.
- [x] Menu tài khoản trên header (Hồ sơ, Đã lưu, Hồ sơ bán hàng, Đăng xuất); tab "Tài khoản" trên mobile → `/account`. *Mục "Lịch trình" thêm ở Phase 6.*
- [x] `proxy.ts`: vào `/account` khi chưa đăng nhập → 307 sang đăng nhập; access token hết hạn mà còn refresh token → tự làm mới phiên rồi tải lại trang.
- [x] Sửa trang tìm kiếm gọi sai địa chỉ (`NEXT_PUBLIC_URL`) → `/api/search`; sắp xếp "nhiều lượt xem" giờ có tác dụng.

**Cấu hình cần làm trên Supabase (chủ dự án)**
- [ ] *Authentication → URL Configuration*: đặt **Site URL** = địa chỉ thật của web; thêm vào **Redirect URLs**: `<site>/*/confirm`, `<site>/*/auth/reset-password`, `<site>/api/auth/callback`.
- [ ] Production: thêm biến `NEXT_PUBLIC_SITE_URL=<site>` để link trong email không phụ thuộc header của request.
- [x] Bật Google: provider Google đã bật trong Supabase, `.env` có `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true` (06/11/2026). Đã kiểm tra chuỗi chuyển hướng: web → Supabase → accounts.google.com.
- [ ] Thêm `http://localhost:3000/api/auth/callback` (và `<site>/api/auth/callback` khi chạy thật) vào **Redirect URLs** – thiếu thì Supabase trả về Site URL và đăng nhập Google không hoàn tất.

**Tiêu chí hoàn thành**
- [ ] Đăng ký → xác nhận email → đăng nhập → quên mật khẩu chạy trọn vẹn — **cần thử với email thật** (gửi email thật nên chưa chạy tự động).
- [ ] Lưu một địa điểm ở trang chi tiết → thấy ngay trong "Đã lưu" — cần thử khi đã đăng nhập.
- [x] Người chưa đăng nhập: bấm ♥ → sang trang đăng nhập; API `/api/favorites` trả 401; `/account` trả 307 (đã kiểm tra 06/11/2026).

---

## Phase 3 — Bản đồ, thông tin thực tế, đánh giá

**Phụ trách:** [ ] · **Bắt đầu:** 06/11/2026 · **Xong:** [ ] · **Outline:** B8, B12 · **Thiết kế:** Chi tiết địa điểm, Bản đồ khám phá

### Sửa lỗi tồn đọng (phát hiện ở Phase 2)
- [x] Bộ đếm lượt xem gọi sai `${NEXT_PUBLIC_URL}/…` → đổi sang `/api/cultural-arts/[id]/view`, `/api/local-specialties/[id]/view`, `/api/shops/[slug]/view` (route mới). Bỏ lần gọi "đồng bộ lượt xem" thừa ở trang đặc sản.

### Dữ liệu
- [x] Migration `20261106100000_phase3_map_info_reviews` (đã `migrate deploy`): `Address.latitude/longitude`.
- [x] `amenities` (+ 10 tiện ích mặc định) + `attraction_amenities`; `Tourist_Attraction.status` (`open` / `temporarily_closed` / `seasonal`) + `status_note` + `best_months`; `attraction_tickets` (giá vé chi tiết).
- [x] `alerts`, `content_reports`, `review_helpful` + `reviews.helpful_count`. Bảng mới bật RLS (chặn truy cập trực tiếp qua Supabase REST).
- [x] API admin nhận các trường mới — xem mục **API cho người làm admin** bên dưới.
- [ ] **Nhập toạ độ thật** cho địa điểm (hiện bản đồ tự đọc toạ độ từ link Google Maps cũ nếu có `@lat,lng` / `?q=lat,lng` — mới được 6 điểm).

### Trang chi tiết địa điểm
- [x] Làm lại: breadcrumb, album ảnh (1 lớn + 4 nhỏ, xem toàn màn hình), tiện ích, bảng giá vé, tháng đẹp, trạng thái mở cửa theo giờ Việt Nam + trạng thái tạm đóng / theo mùa, thời tiết khu vực. Phần lớn render trên server.
- [x] Bản đồ nhúng Leaflet + OSM (`components/map/map-view.tsx`, `next/dynamic` `ssr: false`) + nút "Chỉ đường" (mở Google Maps).
- [x] Mục "Gần đây" (khoảng cách chim bay, trong 60 km).
- [x] Nút "Báo thông tin sai" → hộp thoại → `POST /api/reports` → `content_reports` (có rate limit + bẫy bot).

### Bản đồ khám phá
- [x] Trang `/ban-do`: danh sách trái / bản đồ phải (điện thoại: nút chuyển), lớp theo loại hình + văn hoá + đặc sản, tìm theo tên, nút "Gần tôi" (sắp xếp theo khoảng cách), `?focus=<id>` từ trang chi tiết.

### Thông tin thực tế
- [x] Banner cảnh báo toàn site (`components/layout/alert-banner.tsx`, cache 60 giây; mức `danger` không cho ẩn).
- [x] Widget thời tiết dùng chung (`WeatherCard variant="light" | "dark"`, nhận toạ độ riêng).
- [x] Trang `/thong-tin-thuc-te`: đi lại, mùa đẹp, mẹo, số khẩn cấp (`content/practical.ts`, vi + en). Link ở menu Khám phá + footer.
- [ ] **Người phụ trách nội dung kiểm tra lại** `content/practical.ts` (ga tàu, khoảng cách, cửa khẩu…).

### Đánh giá
- [x] Điểm trung bình + số đánh giá trên card (địa điểm, đặc sản, văn hoá — tính bằng 1 query `groupBy`) và tóm tắt + phân bố sao ở mọi `ReviewSection`.
- [x] Lọc theo sao / có ảnh, sắp xếp mới nhất / hữu ích nhất, nút "Hữu ích" (1 lần / người, không tự bấm cho mình), báo cáo đánh giá.
- [x] Giới hạn 1 đánh giá / người / đối tượng (API trả 409 `already_reviewed`; bấm "Viết đánh giá" khi đã có → mở form sửa). Chuỗi giao diện đánh giá đã dịch (bỏ "sếp").

### API cho người làm admin
- `PUT /api/attractions/[id]` và `POST /api/attractions` nhận thêm (đều không bắt buộc, vắng = giữ nguyên):
  `latitude`, `longitude` (số hoặc `null`), `status`, `status_note` (`{"vi": "...", "en": "..."}` hoặc `null`), `best_months` (`[5,6,7]`), `amenity_ids` (thay toàn bộ), `tickets` (`[{ "label": {"vi":"Người lớn"}, "note": null, "price": 50000 }]`, thay toàn bộ). `GET /api/attractions/[id]` trả kèm `amenities`, `tickets`.
- `GET /api/amenities` (danh sách tiện ích) · `POST /api/amenities` (admin thêm: `code`, `icon` tên icon lucide, `name`).
- `GET / POST /api/admin/alerts`, `PUT / DELETE /api/admin/alerts/[id]` — `level` (`info`/`warning`/`danger`), `message` theo ngôn ngữ, `link`, `is_active`, `starts_at`, `ends_at`. Ghi qua API thì banner cập nhật ngay; sửa thẳng DB thì chậm tối đa ~1 phút.
- `GET /api/admin/reports?status=pending&target_type=…` (kèm tên/link đối tượng, `pending_count`) · `PUT /api/admin/reports/[id]` — `status`, `admin_note`, `hide_review: true` để ẩn đánh giá bị báo cáo.

**Tiêu chí hoàn thành**
- [ ] Trang chi tiết địa điểm khớp thiết kế, bản đồ hiện đúng vị trí — code xong; cần xem trên trình duyệt và nhập toạ độ thật.
- [x] Bật một cảnh báo trong DB → banner hiện trên mọi trang (đã thử 06/11/2026 bằng bản ghi tạm, đã xoá).
- [x] Card ở mọi danh sách đều có điểm sao thật khi có đánh giá (chưa có đánh giá thì hiện lượt xem).

---

## Phase 4 — SEO & nội dung

**Phụ trách:** [ ] · **Bắt đầu:** 09/11/2026 · **Xong:** [ ] · **Outline:** B13 · **Thiết kế:** Cẩm nang, Bài viết cẩm nang

> Chỉ hỗ trợ đúng các ngôn ngữ trong `i18n/navigation.ts` (`en ja ko ru vi zh`). Thư mục `messages/` còn `de fr th` nhưng chưa được bật trong `routing.locales` nên chưa có URL → sitemap / hreflang không liệt kê. Muốn bật thì thêm vào `routing.locales`.

### SEO
- [x] `lib/seo.ts`: `buildMetadata` (title, description, canonical, hreflang + `x-default`, Open Graph, Twitter), `toPlainText`, các hàm JSON-LD; `components/seo/json-ld.tsx` (escape `<`).
- [x] `app/sitemap.ts` (làm mới mỗi giờ): trang tĩnh + địa điểm, đặc sản, văn hoá, bài viết, cửa hàng, sản phẩm — mỗi bản dịch một URL, kèm hreflang tới các bản dịch còn lại, kèm ảnh. Hiện 116 URL.
- [x] `app/robots.ts`: chặn `/api/`, `/<locale>/account|auth|confirm`; trỏ tới sitemap.
- [x] `generateMetadata` có canonical + hreflang + OG cho: trang chủ, danh sách địa điểm / đặc sản / văn hoá / chợ / cẩm nang, bản đồ, thông tin thực tế, giới thiệu, liên hệ, điều khoản, quyền riêng tư, và **mọi trang chi tiết** (địa điểm, đặc sản, văn hoá — trước đó chưa có —, cửa hàng, sản phẩm — trước đó chưa có —, bài viết). Trang tìm kiếm `noindex`.
- [x] JSON-LD: `WebSite` (+ SearchAction) ở trang chủ; `TouristAttraction`, `Thing` (đặc sản), `CreativeWork` (văn hoá), `LocalBusiness`, `Product` (+ `Offer`), `Article`; `BreadcrumbList` ở mọi trang chi tiết; `AggregateRating` khi có đánh giá thật.
- [x] `<img>` → `next/image` ở trang bài viết, hero + album đặc sản / văn hoá, cửa hàng, lightbox địa điểm. *Còn `<img>` ở ô chọn ngôn ngữ (cờ nhỏ) — cố ý giữ.* `images.remotePatterns` vẫn cho mọi host `https`/`http` vì ảnh hiện nằm ở CDN TikTok / nhiều nguồn; siết lại khi chuyển sang Supabase Storage.
- [x] Fallback bản dịch: bài chưa dịch hiện tiếng Việt kèm ghi chú; bản dự phòng ở ngôn ngữ khác `noindex` + canonical về URL đang xem, không khai báo hreflang cho ngôn ngữ đó.

### Nội dung (blog)
- [x] Migration `20261109000000_phase4_blog_translations` (đã `migrate deploy`): `Blog_Translation` (name, slug, summary, content, `tags[]`, unique theo bài + ngôn ngữ và ngôn ngữ + slug), `Blog_Category` + `Blog_Category_Translation`, `Blog.category_id`; RLS bật cho bảng mới; bài hiện có được sao thành bản dịch `vi`. Cột cũ `Blog.name/slug/content` giữ làm bản gốc tiếng Việt (dashboard cũ vẫn chạy).
- [x] Trang danh sách cẩm nang: lọc theo chủ đề / thẻ, phân trang 12 bài.
- [x] Trang bài viết: mục lục (h2/h3 có id), thời gian đọc, thẻ địa điểm nhúng (gõ `[[place:<slug-địa-điểm>]]` trên một dòng riêng), bài liên quan (cùng chủ đề / thẻ, bù bằng bài mới), thẻ #tag, lượt xem. Nội dung là Markdown (ô soạn của dashboard là textarea) hoặc HTML — tự nhận biết, luôn qua `sanitizeRichText`; `<h1>` trong nội dung được hạ thành `<h2>`.
- [x] Dịch vi + en cho chuỗi mới (`messages/*.json` → `blog`); ngôn ngữ khác tự lùi về en → vi.

### API cho người làm admin
- `POST /api/admin/blogs`, `PUT /api/admin/blogs/[id]` nhận thêm (không bắt buộc, vắng = giữ nguyên): `category_id` (hoặc `null`), `translations`: `[{ "language_code": "en", "name": "...", "content": "...", "summary": "...", "tags": ["food"], "slug": "tuỳ-chọn" }]`. Bản `vi` luôn lấy `name/slug/content` từ bài gốc (chỉ `summary`, `tags` lấy từ `translations`). Ngôn ngữ khác thiếu `name` hoặc `content` thì bị bỏ qua. Slug đã tạo không bị đổi khi sửa tên. `GET` trả kèm `translations`, `category`.
- `GET / POST /api/admin/blog-categories`, `PUT / DELETE /api/admin/blog-categories/[id]` — `name` dạng `{ "vi": "Kinh nghiệm", "en": "Tips" }` (vi bắt buộc), `slug`, `position`, `is_active`. Xoá danh mục → bài thuộc danh mục thành "không có danh mục".

### Sửa lỗi phát hiện khi làm
- Trang sản phẩm `/products/[slug]` bị lỗi 500 (`shop.rating.toFixed` trên `undefined`) — thiếu `rating` của shop trong dữ liệu trang; đã bổ sung.
- Trang chi tiết văn hoá hiện cả bài đã ẩn (`is_active = false`) — nay trả 404.
- Trang cửa hàng / sản phẩm / đặc sản / văn hoá gọi truy vấn 2 lần (metadata + trang) → lượt xem cửa hàng tăng 2 mỗi lần mở; nay dùng `cache()` nên 1 lần.

### Việc còn lại (chủ dự án)
- [ ] Đặt **`NEXT_PUBLIC_SITE_URL=https://<tên-miền-thật>`** khi deploy — chưa đặt thì canonical / sitemap / OG dùng `http://localhost:3000`.
- [ ] Nhập bản dịch `en` (và ngôn ngữ khác) cho bài viết, tạo vài chủ đề (hiện CSDL có 1 bài, chưa có chủ đề).
- [ ] Chạy Google Rich Results Test trên 1 trang địa điểm và 1 bài viết; gửi `/sitemap.xml` lên Search Console.
- [ ] Ảnh OG chung của site (`public/og.jpg` 1200×630) cho trang không có ảnh riêng.
- [ ] `npm run lint` đang không chạy được: `eslint-config-next` báo lỗi "Converting circular structure to JSON" (có từ trước, không do Phase 4) — cần sửa `eslint.config.mjs`.

**Tiêu chí hoàn thành**
- [x] `/sitemap.xml` liệt kê đủ trang của mọi locale (116 URL, kiểm tra 09/11/2026 trên bản production chạy cục bộ).
- [ ] Rich Results Test của Google nhận JSON-LD ở trang địa điểm và bài viết — JSON-LD đã có trong HTML (đã xác nhận `@type`), chờ chạy công cụ Google với tên miền thật.
- [ ] Không còn cảnh báo `<img>` từ ESLint — đã thay hết ở trang chi tiết, nhưng chưa chạy được ESLint để xác nhận (xem trên).

---

## Phase 5 — Lễ hội, thuyết minh (Vbee Voice), không gian trưng bày (Showcase Gallery)

**Phụ trách:** [ ] · **Bắt đầu:** [ ] · **Xong:** [ ] · **Outline:** B3, B6, B15 · **Thiết kế:** Lịch lễ hội, Thuyết minh qua QR chọn giọng Vbee, Không gian trưng bày dạng Tủ kính Showcase (máy tính + điện thoại)

> Việc ngoài code cần chuẩn bị song song: xin phép ban quản lý **1 di tích có nhà trưng bày** để chụp ảnh cận cảnh hiện vật + lấy thông tin hiện vật (thí điểm 10–20 hiện vật).

### Lễ hội theo tháng (B3)
- [x] Migration `Event` + `Event_Translation` (ngày dương + âm lịch, lặp hằng năm, liên kết địa điểm / văn hoá).
- [x] Hàm đổi âm lịch ↔ dương lịch (thư viện thuật toán Hồ Ngọc Đức `lib/lunar.ts`) + tự tính ngày dương năm nay.
- [x] Trang lịch lễ hội: xem theo tháng + danh sách; lọc theo tháng âm/dương lịch (`/events`).
- [x] Trang chi tiết lễ hội (`/events/[slug]`).
- [x] Nút "Thêm vào lịch" (xuất file `.ics`), "Chia sẻ", "Lên lịch trình trẩy hội".
- [x] Block "Lễ hội sắp diễn ra" trên trang chủ (`components/sections/upcoming-events-section.tsx`).

### Thuyết minh lịch sử & Tích hợp Vbee AIVoice (B6)
- [x] Migration `Audio_Guide` (đối tượng, ngôn ngữ, phần, văn bản, `audio_url`, `voice_code`, `voice_name`, thời lượng, thứ tự).
- [x] Service tích hợp **Vbee AI Voice API** (`lib/vbee.ts`):
  - Hỗ trợ chọn giọng vùng miền (Bắc: Ngọc Huyền, Mai Phương, Mạnh Dũng; Trung: Duy Phương, Hương Giang; Nam: Tường Vy, Thảo Trinh...).
  - Async Batch API tự động polling cho bài thuyết minh dài.
- [x] API Admin tạo/chuyển đổi văn bản thành âm thanh với preview giọng đọc (`/api/admin/tts/vbee`).
- [x] Trình phát Audio Player: tua 10s, tốc độ (1x, 1.25x, 1.5x), xem text transcript chạy theo audio (`components/audio/AudioPlayer.tsx`).
- [x] Trang thuyết minh mở từ mã QR (`/qr/[code]` → chuyển hướng đúng hiện vật/địa điểm theo ngôn ngữ máy).
- [ ] Admin tải mã QR in dán cạnh hiện vật/di tích.

### Không gian trưng bày – Phương án A: Tủ kính Showcase Gallery (B15)
- [x] Migration `Exhibit_Space`, `Exhibit_Zone`, `Exhibit_Item` + Translations.
- [x] Bố cục giao diện Tủ kính (Showcase Gallery):
  - Banner giới thiệu không gian nhà trưng bày của khu di tích.
  - Phân chia theo từng **Gian / Chủ đề trưng bày** (Tabs/Filters).
  - Lưới hiện vật sang trọng dạng tủ kính bảo tàng (ảnh chụp cận cảnh, tên, niên đại, chất liệu).
  - Tối ưu responsive trên mobile & desktop.
- [x] Chi tiết hiện vật (`ExhibitItemDetailModal`):
  - Xem ảnh cận cảnh chất lượng cao + thư viện ảnh.
  - Tích hợp trình phát Text + Voice (Vbee thuyết minh).
  - Badge mã hiện vật QR, nút chia sẻ link.
- [x] Trang không gian trưng bày (`/exhibits/[slug]`) với URL riêng cho từng hiện vật (`?item=[code]`).
- [x] Nhập nội dung thí điểm cho 1 di tích: Không gian trưng bày Nguyễn Du (`prisma/seed-phase5.sql`).
- [x] Khối liên kết "Không gian Trưng bày & Bảo tàng số" trên trang Chi tiết địa điểm du lịch (`models/attractions/detail/attraction-detail.tsx`).

**Tiêu chí hoàn thành**
- [x] Lịch tháng hiện đúng lễ hội theo âm lịch của năm hiện tại.
- [x] Admin chọn được giọng Vbee (Bắc/Trung/Nam) và tạo được file âm thanh thuyết minh từ văn bản.
- [x] Quét QR tại một hiện vật bằng điện thoại → mở đúng hiện vật, phát được giọng đọc thuyết minh.
- [x] Trưng bày hiện vật dạng Tủ kính lướt mượt mà trên mobile, mở Drawer xem chi tiết và nghe audio không bị gián đoạn.
- [x] Ảnh hiện vật tối ưu WebP ≤ 500 KB, tải nhanh trên mạng di động 4G.

---

## Phase 6 — Tìm kiếm, trợ lý AI, lịch trình

**Phụ trách:** [x] · **Bắt đầu:** [x] · **Xong:** [x] · **Outline:** B10, B9 · **Thiết kế:** Tìm kiếm, Trợ lý AI – điện thoại, Lập lịch trình & tính chi phí

### Tìm kiếm
- [x] Tìm không dấu (`unaccent` của PostgreSQL hoặc cột chuẩn hoá: `lib/unaccent.ts`).
- [x] Gợi ý khi gõ (debounce `/api/search/suggestions`), lịch sử tìm gần đây (`localStorage`).
- [x] Tìm bằng giọng nói (Web Speech API, ẩn nút khi trình duyệt không hỗ trợ).
- [x] Thêm shop, sản phẩm, lễ hội vào kết quả; mặc định tìm tất cả; filter trên URL (`app/[locale]/search/page.tsx`).

### Trợ lý AI
- [x] Nhớ hội thoại (lưu lịch sử phía client + gửi kèm N lượt gần nhất trong `/api/ai-consult`).
- [x] Trả lời theo ngôn ngữ đang chọn, lấy dữ liệu đúng locale.
- [x] Lấy ngữ cảnh theo câu hỏi (dynamic keyword retrieval từ CSDL) thay vì top 5 cố định.
- [x] Trả kèm thẻ địa điểm có link; link markdown trực tiếp (`components/AIChatBox.tsx`).
- [x] Nút "Lưu thành lịch trình" từ câu trả lời chuyển thẳng sang bộ lập lịch trình.

### Lịch trình (B9)
- [x] Migration `Itinerary`, `Itinerary_Item` (`prisma/migrations/20261124000000_phase6_itineraries`).
- [x] Trang lập lịch trình: theo ngày, thêm từ điểm du lịch Hà Tĩnh/tuỳ chỉnh, sắp xếp lại, xoá (`app/[locale]/itinerary/create/page.tsx`).
- [x] Tính chi phí theo số người lớn / trẻ em; thanh tiến trình so sánh với ngân sách.
- [x] Bản đồ tuyến trong ngày (`MapView` Leaflet với markers các chặng).
- [x] Chia sẻ link công khai (`/itinerary/share/[token]`), xuất PDF/In; lịch trình mẫu do admin soạn (`/api/itineraries/sample`).

**Tiêu chí hoàn thành**
- [x] Gõ "thien cam" ra "Biển Thiên Cầm".
- [x] Hỏi trợ lý bằng tiếng Anh → trả lời tiếng Anh, có link tới trang chi tiết.
- [x] Tạo lịch trình 2 ngày, chia sẻ link, người khác mở xem được.

---

## Phase 7 — Dịch vụ & booking hướng dẫn viên

**Phụ trách:** [ ] · **Bắt đầu:** [ ] · **Xong:** [ ] · **Outline:** B4, B5 · **Thiết kế:** Danh sách dịch vụ, Chi tiết dịch vụ, Hướng dẫn viên, Hồ sơ & đặt lịch HDV, Đăng ký đối tác

### Dịch vụ (B4)
- [x] Migration `Service_Provider` + translation (`kind`: lưu trú, ăn uống, di chuyển, tour, thiết yếu) (`prisma/migrations/20261125000000_phase7_services_guides_bookings`).
- [x] API danh sách dịch vụ: lọc theo loại, khu vực / giá / tiện ích, "gần tôi" (công thức Haversine), dịch vụ gần địa điểm, "ăn ở đâu" theo đặc sản (`/api/services`).
- [x] API chi tiết dịch vụ: loại phòng & giá, chính sách, vị trí, đánh giá (`/api/services/[id]`).
- [x] Form & API "Gửi yêu cầu đặt" → `Booking_Request`, thông báo cho chủ cơ sở (`/api/services/booking`).
- [x] Trang danh sách dịch vụ (UI): tab theo loại, lọc khu vực / giá / tiện ích, "gần tôi", chuyển sang bản đồ (`components/services/ServicesFilterView.tsx`).
- [x] Trang chi tiết dịch vụ (UI): loại phòng & giá, chính sách, vị trí, đánh giá (`components/services/ServiceDetailClient.tsx`).
- [x] Mục "Dịch vụ gần đây" trên trang địa điểm; "Ăn ở đâu" trên trang đặc sản (UI) (`components/services/RelatedServicesSection.tsx`, `lib/data/services.ts`).

### Đăng ký đối tác
- [x] Mở rộng `Seller_Application` với `type` (cửa hàng / dịch vụ / hướng dẫn viên) + trường riêng từng loại.
- [x] API đăng ký đối tác form 4 bước (`/api/partner/applications`).
- [x] API Admin duyệt hồ sơ (`/api/admin/partner-applications/[id]`): Tự động tạo Shop / Service / Guide công khai + cấp role Seller + gửi thông báo in-app.
- [x] Form đăng ký 4 bước theo thiết kế, upload giấy tờ vào bucket riêng tư (`components/partner/PartnerRegisterWizard.tsx`, `/api/partner/documents`, `supabase/storage-partner-documents.sql`).
- [x] Trạng thái hồ sơ trong trang Hồ sơ (`/account/partner`; `market/register/history` chuyển hướng về đây).

### Hướng dẫn viên (B5)
- [x] Migration `Guide_Profile`, `Guide_Availability`, `Guide_Booking`, `Guide_Review`, `Notification` (`prisma/migrations/20261125000000_phase7_services_guides_bookings`).
- [x] API danh sách HDV: lọc ngày rảnh (loại trừ ngày bận/kín lịch), ngôn ngữ, khu vực, chủ đề (`/api/guides`).
- [x] API hồ sơ HDV + tạm tính chi phí tour (`/api/guides/[slugOrId]`).
- [x] API kiểm tra & quản lý lịch bận/rảnh HDV (`/api/guides/[slugOrId]/availability` & `/api/guides/availability`).
- [x] API Đặt lịch HDV: chặn đặt khi ngày đã kín, tạm tính chi phí, gửi thông báo in-app (`/api/guides/booking`).
- [x] API "Lịch hẹn của tôi" cho du khách và HDV: xác nhận, từ chối, huỷ (kèm lý do), hoàn thành (`/api/guides/bookings`).
- [x] Thông báo hai chiều (in-app notifications: `/api/notifications`); đánh giá sau chuyến (`/api/guides/reviews`).
- [x] Trang danh sách HDV (UI).
- [x] Trang hồ sơ HDV + khung đặt lịch (UI).
- [x] Trang "Lịch hẹn của tôi" (UI) (`/account/bookings`: du khách, HDV và chủ cơ sở cùng thao tác xác nhận / từ chối / huỷ / hoàn thành / đánh giá).

### Chủ cơ sở dịch vụ (trang Tài khoản)
- [x] Quản lý cơ sở của tôi `/account/services`: danh sách (trạng thái hiển thị / xác thực, yêu cầu đặt đang chờ), thêm, sửa, ngừng hiển thị (`/api/partner/services`).
- [x] Form đầy đủ: loại hình, nội dung đa ngôn ngữ (vi bắt buộc + en / zh / ja / ko / ru), liên hệ, giờ mở cửa, vị trí + lấy toạ độ, giá & loại phòng / gói, tiện ích (có sẵn + tự thêm), ảnh (đại diện, sắp xếp), liên kết địa điểm / đặc sản (`components/partner/ServiceEditorForm.tsx`).
- [x] Chỉ đối tác dịch vụ đã duyệt mới thêm được cơ sở; cơ sở mới ẩn chờ admin bật; đổi tên / loại hình / địa chỉ / SĐT của cơ sở đã xác thực → bỏ xác thực, báo admin. `POST /api/services` chỉ còn cho admin.

### Quản trị (dashboard)
- [x] API admin: cơ sở dịch vụ (`/api/admin/services`), HDV (`/api/admin/guides`), lịch hẹn & đặt chỗ (`/api/admin/bookings`), kiểm duyệt đánh giá (`/api/admin/partner-reviews`).
- [x] Duyệt hồ sơ đối tác: xem đúng trường từng loại, xem giấy tờ qua signed URL Supabase 10 phút, chặn duyệt lại hồ sơ đã duyệt (`dashboardht/src/pages/SellerApplication`).
- [x] Cơ sở dịch vụ & HDV: lọc, tìm, phân trang phía server; xác thực / ẩn (kèm lý do, gửi thông báo); lịch bận 60 ngày, lịch hẹn & đánh giá gần đây của HDV (`dashboardht/src/pages/Service`, `Guide`).
- [x] Lịch hẹn & đặt chỗ: đếm theo trạng thái, admin huỷ kèm lý do → thông báo cho cả hai bên (`dashboardht/src/pages/Booking`).
- [x] Kiểm duyệt đánh giá HDV / dịch vụ, xoá đánh giá vi phạm và tính lại điểm (`dashboardht/src/pages/PartnerReview`).

**Tiêu chí hoàn thành (Backend API)**
- [x] Đối tác đăng ký → admin duyệt → xuất hiện trong danh sách công khai.
- [x] Du khách đặt HDV → HDV xác nhận → hoàn thành → du khách đánh giá, cả hai nhận thông báo đúng từng bước.
- [x] Ngày HDV đã kín không chọn được.

---

## Phase 8 — Chợ đặc sản nâng cấp

**Phụ trách:** [ ] · **Bắt đầu:** [ ] · **Xong:** [ ] · **Outline:** B11 · **Thiết kế:** Trang cửa hàng, Chi tiết sản phẩm, Chi tiết đặc sản

- [ ] Thay "Mua ngay" bằng "Đặt qua Zalo" / "Gọi cửa hàng".
- [ ] Liên kết đặc sản ↔ sản phẩm; mục "Mua ở đâu?" trên trang đặc sản.
- [ ] Trang cửa hàng theo thiết kế: tìm và sắp xếp trong shop.
- [ ] Shop tự nhập chính sách giao hàng / đổi trả.
- [ ] Thống kê cho seller: lượt xem, đánh giá, sản phẩm nổi bật.


**Tiêu chí hoàn thành**
- [ ] Từ trang đặc sản đi tới được sản phẩm của shop đang bán món đó.
- [ ] Nút liên hệ mở đúng Zalo / số điện thoại của shop trên điện thoại.

---

## Phase 9 — Cộng đồng du lịch (social)

**Phụ trách:** [ ] · **Bắt đầu:** [ ] · **Xong:** [ ] · **Outline:** B7 · **Thiết kế:** Cộng đồng du lịch

> Chỉ mở cho mọi người khi phần **kiểm duyệt** đã chạy ổn.

**Backend API (xong)** — thư viện dùng chung ở `lib/community/*`
- [x] Migration `Post`, `Post_Media`, `Post_Tag`, `Post_Comment`, `Post_Like`, `Post_Save`, `Follow`, `Question`, `Answer`, `Answer_Helpful`, `Check_In`, `Badge`, `User_Badge`, `Point_Transaction`, `Voucher`, `Voucher_Redemption`, `Moderation_Keyword`; mở rộng `Content_Report` (`prisma/migrations/20261129000000_phase9_community`, chạy lại nhiều lần không lỗi, kèm 7 huy hiệu mẫu).
- [x] Đăng bài: ảnh / video ngắn (`/api/community/media`: ảnh qua TikTok, lỗi thì Supabase; video Supabase), gắn địa điểm / đặc sản / văn hoá / lễ hội, hashtag, kèm lịch trình (`/api/community/posts`).
- [x] Bảng tin: mới nhất, nổi bật (theo tương tác 14 ngày), đang theo dõi, được ghim; lọc theo người dùng / thẻ / hashtag; phân trang con trỏ.
- [x] Thích, bình luận (trả lời 1 cấp), lưu; theo dõi người dùng; trang cá nhân công khai (`/api/community/posts/[id]/{like,save,comments}`, `/api/community/users/[id]/{follow,connections}`, `/api/community/saved`).
- [x] "Sao chép về lịch trình của tôi" (`/api/itineraries/[idOrToken]/copy`); sửa lỗi lộ lịch trình riêng tư qua id / slug.
- [x] Hỏi đáp trên trang địa điểm / dịch vụ; bình chọn hữu ích; người hỏi chọn câu trả lời hay nhất; HDV được gắn nhãn (`/api/community/questions`, `/api/community/answers/[id]/helpful`).
- [x] Ảnh từ du khách trên trang địa điểm (`/api/community/attractions/[id]/photos`).
- [x] Check-in QR (mã ký HMAC, admin lấy ở `/api/admin/community/check-in-qr`) hoặc GPS (bán kính 500m) → điểm + huy hiệu; đổi điểm lấy voucher, cửa hàng xác nhận mã (`/api/community/{check-ins,badges,rewards,vouchers,redemptions}`).
- [x] Kiểm duyệt: báo cáo (`/api/reports` nhận post / comment / question / answer), tự ẩn khi ≥ 3 người báo cáo, lọc từ khoá, admin duyệt / ẩn / xoá / ghim, khoá đăng bài, chỉnh điểm, quản lý huy hiệu & voucher (`/api/admin/community/*`); giới hạn tần suất đăng bài / bình luận.

**Giao diện web (xong)** — `components/community/*`, 6 ngôn ngữ
- [x] `/community`: bảng tin 5 tab (mới nhất, nổi bật, đang theo dõi, được ghim, đã lưu), cuộn vô hạn, lọc hashtag / thẻ, khung đăng bài (ảnh / video, gắn địa điểm / đặc sản, vị trí, lịch trình), cột bên: điểm thưởng, hashtag thịnh hành, câu hỏi mới. Header có mục "Cộng đồng".
- [x] Thẻ bài viết: lưới ảnh + xem toàn màn hình, thích / lưu cập nhật ngay, chia sẻ, sao chép lịch trình đính kèm, báo cáo, xoá.
- [x] `/community/posts/[id]`: chi tiết + bình luận (trả lời 1 cấp, xoá, báo cáo), metadata SEO.
- [x] `/community/users/[id]`: trang cá nhân công khai, theo dõi, số liệu, huy hiệu, bài viết, người theo dõi / đang theo dõi.
- [x] Hỏi đáp trên trang địa điểm & dịch vụ + `/community/questions/[id]` (dữ liệu có cấu trúc QAPage): hữu ích, chọn câu hay nhất, nhãn HDV.
- [x] Trang địa điểm: check-in GPS (kèm ảnh +5 điểm), "Ảnh từ du khách". Trang `/check-in?t=` khi quét QR.
- [x] `/account/rewards`: điểm, đổi voucher, voucher của tôi (mã để đưa cửa hàng), huy hiệu kèm tiến độ, lịch sử điểm.

**Bài viết kiểu Facebook (xong)** — migration `20261130000000_community_rich_posts`
- [x] Soạn bài bằng TinyMCE tự host (`public/tinymce`, chép tự động khi `npm install`): tiêu đề + định dạng chữ; HTML được lọc an toàn phía server (`lib/community/html.ts`). Không nhận video.
- [x] Ảnh tải thẳng lên dịch vụ ảnh TikTok từ trình duyệt (`lib/community/upload-image.ts`, lỗi thì qua `/api/community/media`); lưới ảnh 1–5+ ảnh như Facebook.
- [x] 6 cảm xúc (Thích, Yêu thích, Haha, Wow, Buồn, Phẫn nộ), menu "…" (lưu, sao chép link, sửa, xoá, báo cáo), sửa bài trong hộp thoại.
- [x] Bình luận lồng nhau đệ quy: trả lời mọi cấp, tải từng nhánh, thích / sửa / xoá cả nhánh / báo cáo bình luận, sắp xếp phù hợp nhất / mới / cũ, mở bình luận ngay dưới bài.

**Dashboard (xong)** — nhóm menu "Cộng đồng", `dashboardht/src/pages/Community/*`
- [x] Kiểm duyệt: số liệu tổng quan, 4 loại nội dung (bài viết, bình luận, câu hỏi, câu trả lời) × trạng thái, lý do báo cáo; duyệt / ẩn / xoá (kèm lý do gửi tác giả) / ghim; khoá tác giả 7 ngày.
- [x] Thành viên: đang bị khoá, bị báo cáo nhiều, nhiều điểm nhất; khoá có thời hạn / mở khoá; cộng / trừ điểm; hồ sơ hoạt động & lịch sử điểm.
- [x] Huy hiệu & voucher: thêm / sửa / tắt huy hiệu (vi + en), voucher (ảnh, cửa hàng, số lượng, hiệu lực); tra cứu & xác nhận mã voucher đã dùng.
- [x] Thiết lập: từ khoá cấm (thêm nhiều, bật / tắt), mã QR check-in theo địa điểm (tải PNG, in A5).

**Tiêu chí hoàn thành**
- [ ] Bài bị báo cáo quá ngưỡng tự ẩn chờ admin duyệt.
- [ ] Sao chép lịch trình từ bài viết → xuất hiện trong "Lịch trình của tôi".
- [ ] Check-in đủ điều kiện → nhận huy hiệu, hiện trong hồ sơ.

---

## Phase 10 — Tiện ích & vận hành (liên tục)

**Phụ trách:** [ ] · **Outline:** B14

- [ ] Chia sẻ mạng xã hội (Facebook, Zalo, copy link) trên trang chi tiết.
- [ ] "Đã xem gần đây".
- [ ] Hỗ trợ khách nước ngoài: sổ tay câu tiếng Việt, đổi tiền tệ tham khảo, danh bạ khẩn cấp.
- [ ] Gửi email (Resend / Brevo): bản tin, nhắc lễ hội, thông báo booking.
- [ ] Thông báo in-app (`Notification`).
- [ ] PWA: cài như app, xem offline mục đã lưu và thuyết minh đã tải.
- [ ] Analytics + Sentry.
- [ ] Backup database định kỳ.
- [ ] `.env.example` đầy đủ; viết lại `README.md` (cài đặt, chạy, migrate, deploy).

---

## Phụ lục — Màn hình thiết kế theo phase

| Phase | Artboard trên canvas |
|---|---|
| 1 | Hệ thiết kế · Trang chủ · Trang chủ – điện thoại · Danh sách địa điểm |
| 2 | Đăng nhập · Hồ sơ, đã lưu & huy hiệu |
| 3 | Chi tiết địa điểm · Bản đồ khám phá |
| 4 | Cẩm nang (blog) · Bài viết cẩm nang |
| 5 | Lịch lễ hội & sự kiện · Thuyết minh qua QR · Không gian trưng bày (máy tính + điện thoại) · Chi tiết văn hoá |
| 6 | Tìm kiếm · Trợ lý AI – điện thoại · Lập lịch trình & tính chi phí |
| 7 | Danh sách dịch vụ · Chi tiết dịch vụ · Hướng dẫn viên · Hồ sơ & đặt lịch HDV · Đăng ký đối tác |
| 8 | Trang cửa hàng · Chi tiết sản phẩm · Chi tiết đặc sản |
| 9 | Cộng đồng du lịch |
