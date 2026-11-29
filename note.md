# done
-login register
-crud địa điểm du lịch
-crud category
-crud type
-đa ngôn ngữ

# task 
-crud food
-crud vhnt
-tối ưu ui,ux
-tối ưu seo
-tìm kiếm và tìm kiếm bằng giọng nói
-lưu địa điểm , đặc sản
-đánh giá
-tạo shop
-crud sản phẩm
-chatbot ai

---

# RÀ SOÁT DỰ ÁN (27/10/2026) — CẦN BỔ SUNG / UPDATE

> Mức ưu tiên: 🔴 làm ngay · 🟠 nên có cho web du lịch thực tế · 🟢 nâng cao / làm sau

## 0. 🔴 Lỗi & bảo mật cần xử lý trước

- [ ] **Lộ cookie/session TikTok trong code** — `app/api/upload-image-single/route.ts` hard-code `sessionid`, `sid_tt`, csrf token… và đã commit lên git.
  - Đăng xuất / thu hồi session TikTok đó ngay, xoá khỏi code (và cân nhắc xoá khỏi lịch sử git).
  - Thay bằng storage hợp lệ: **Supabase Storage** (đã có `@supabase/supabase-js`), Cloudinary hoặc S3. Up ảnh lên CDN TikTok là trái điều khoản, link có thể chết bất cứ lúc nào → mất toàn bộ ảnh.
- [ ] API upload **không kiểm tra đăng nhập**, không giới hạn dung lượng / loại file → ai cũng gọi được.
- [ ] `/api/ai-consult` không rate-limit → dễ bị spam tốn tiền OpenAI. Thêm giới hạn theo IP/user + Turnstile (đã cài `@marsidev/react-turnstile`).
- [ ] Mô tả địa điểm render bằng `dangerouslySetInnerHTML` → cần sanitize HTML (DOMPurify / sanitize-html) khi lưu hoặc khi hiển thị.
- [ ] Rà lại toàn bộ API admin/seller: đã check role ở mọi route chưa (đặc biệt PUT/DELETE).
- [ ] Bug link:
  - Trang search link tới `/attractions/{slug}` nhưng route thật là `/tourist-attractions/{slug}` → 404.
  - Header mobile: nút login trỏ `/login` (đúng là `/auth/login`); khi đã đăng nhập vẫn hiện nút login trên mobile.
  - Trang chủ: "Xem thêm" địa điểm du lịch đang là `href="#"`.
  - `product-detail.tsx` dùng `next/link` thay vì `Link` của `@/i18n/navigation` → mất locale khi bấm vào shop.
  - Menu "Cài đặt" trong dropdown user chưa có link.
- [ ] Xoá file test/rác khỏi repo: `test-ai.ts`, `test-reviews.ts`, `update-review-type.ts`, `test.png`, `test.txt`, `app/[locale]/test/page.tsx`.
- [ ] Một số text còn hard-code tiếng Việt (search page: "Tải thêm", "Vui lòng chọn…"; header mobile "Ngôn ngữ") → đưa vào `messages/*.json`.

## 1. 🔴 Hoàn thiện các trang còn thiếu

- [ ] **Trang danh sách địa điểm du lịch** `/tourist-attractions` (hiện chỉ có trang chi tiết): lọc theo loại hình, danh mục, phường/xã, khoảng giá, miễn phí, sắp xếp (nổi bật / xem nhiều / đánh giá cao), phân trang.
- [ ] **Header**: thêm menu Địa điểm, Ẩm thực/Đặc sản, Văn hoá nghệ thuật (đang bị comment); đổi logo "TravelTour" thành thương hiệu Hà Tĩnh Travel.
- [ ] **Footer** (chưa có): giới thiệu, liên hệ, hotline du lịch, mạng xã hội, chính sách, sitemap link.
- [ ] **Trang hồ sơ người dùng**: sửa tên, avatar, số điện thoại, đổi mật khẩu; xem đánh giá đã viết; danh sách đã lưu.
- [ ] **Quên mật khẩu / xác thực email** (trang `confirm` đã có, cần kiểm tra luồng đầy đủ). Cân nhắc đăng nhập Google.
- [ ] Trang `not-found.tsx`, `error.tsx`, `loading.tsx` (skeleton) cho các route chính.
- [ ] Trang Giới thiệu, Liên hệ (form liên hệ), Chính sách bảo mật, Điều khoản sử dụng.
- [ ] Số liệu thống kê trang chủ (50+, 2M+…) đang hard-code → lấy từ DB hoặc bỏ.

## 2. 🟠 Tính năng cốt lõi của 1 website du lịch thực tế

### 2.1 Lưu / yêu thích (đã có trong task, chưa làm)
- [ ] Model `Favorite` (user_id, target_id, target_type: attraction | specialty | art | product | shop).
- [ ] Nút ♥ trên card + trang chi tiết; trang "Đã lưu" trong hồ sơ.

### 2.2 Bản đồ
- [ ] Thêm `latitude`, `longitude` vào `Address` (hiện chỉ có `map_url`).
- [ ] Nhúng bản đồ ở trang chi tiết + **trang bản đồ tổng** hiển thị tất cả điểm (Leaflet + OpenStreetMap miễn phí, hoặc Google Maps).
- [ ] "Chỉ đường" (mở Google Maps với toạ độ), "Gần đây" (địa điểm/quán/shop trong bán kính X km), dùng vị trí hiện tại của người dùng.

### 2.3 Sự kiện & lễ hội
- [ ] Model `Event` (+ translation): tên, thời gian bắt đầu/kết thúc, địa điểm, ảnh, mô tả, liên kết với địa điểm/văn hoá.
- [ ] Trang lịch sự kiện (theo tháng), block "Sắp diễn ra" ở trang chủ. Hà Tĩnh có nhiều lễ hội (Đền Chợ Củi, Chùa Hương Tích, Đại Huệ…) — rất phù hợp.

### 2.4 Lịch trình / gợi ý chuyến đi
- [ ] Model `Itinerary` (tour mẫu 1 ngày, 2N1Đ, 3N2Đ…) gồm danh sách điểm theo thứ tự, thời gian, chi phí ước tính.
- [ ] Cho người dùng **tự tạo lịch trình**: thêm địa điểm đã lưu vào từng ngày, xem trên bản đồ, chia sẻ link.
- [ ] Kết hợp chatbot AI: "lên lịch trình 2 ngày, ngân sách 2 triệu" → AI trả về lịch trình có thể lưu lại.

### 2.5 Lưu trú & ăn uống & dịch vụ
- [ ] Hiện mới có Địa điểm / Đặc sản / Văn hoá / Shop. Web du lịch thực tế cần thêm:
  - **Khách sạn / homestay / resort** (giá, tiện ích, liên hệ đặt phòng, link Booking/Agoda).
  - **Nhà hàng / quán ăn** (gắn với đặc sản: "ăn món này ở đâu").
  - Dịch vụ: xe khách, taxi, thuê xe máy, hướng dẫn viên.
- [ ] Có thể tái dùng `Attraction_Type` hoặc tạo model `Place` chung có `kind` để tránh nhân bản code.

### 2.6 Thông tin thực tế cho du khách
- [ ] Widget **thời tiết** hiển thị trên web (đã có `lib/weather.ts` nhưng chỉ dùng cho AI).
- [ ] Trang "Cẩm nang": thời điểm nên đi, cách di chuyển tới Hà Tĩnh, số điện thoại khẩn cấp, mẹo du lịch.
- [ ] Trạng thái **đang mở cửa / đã đóng** dựa vào `opening_time`/`closing_time`; giờ mở cửa theo thứ trong tuần.
- [ ] Bảng giá vé chi tiết (người lớn / trẻ em / đoàn) thay vì chỉ min–max.

### 2.7 Chợ / Shop / Sản phẩm
- [ ] Nút **"Mua ngay" hiện chưa làm gì**. Chọn 1 trong 2 hướng:
  - Đơn giản: nút liên hệ shop (gọi điện, Zalo, Messenger) — phù hợp giai đoạn đầu.
  - Đầy đủ: giỏ hàng → đặt hàng (model `Order`, `Order_Item`) → shop xác nhận → trạng thái đơn; sau đó mới tính thanh toán (VNPay/MoMo).
- [ ] Danh mục sản phẩm, lọc theo giá, tìm sản phẩm.
- [ ] Dashboard cho seller: thống kê lượt xem, đánh giá, đơn hàng.
- [ ] Liên kết **Đặc sản ↔ Sản phẩm**: trang đặc sản hiển thị "Mua ở đâu" (các shop bán món đó).
- [ ] Chính sách vận chuyển/đổi trả trên trang sản phẩm đang là text cố định → cho shop tự nhập.

### 2.8 Đánh giá
- [ ] Hiển thị điểm trung bình + số lượt đánh giá trên **card** và trang chi tiết địa điểm/đặc sản (hiện chỉ shop có `rating`).
- [ ] Lọc review theo số sao, có ảnh; nút "Hữu ích"; báo cáo review xấu.
- [ ] Chống spam: 1 user chỉ 1 review / đối tượng, captcha, kiểm duyệt từ khoá.

### 2.9 Tìm kiếm
- [ ] Tìm kiếm bằng giọng nói (task cũ, chưa làm) — Web Speech API.
- [ ] Gợi ý tự động (autocomplete) ngay trên header, tìm không dấu ("ha tinh" = "Hà Tĩnh"), lưu từ khoá gần đây.
- [ ] Mặc định chọn sẵn tất cả loại (hiện phải tick ít nhất 1 loại mới tìm được → UX khó hiểu).
- [ ] Đồng bộ filter lên URL (`?q=...&types=...`) để chia sẻ / back được. Thêm shop & sản phẩm vào kết quả.

### 2.10 Chatbot AI
- [ ] Giữ lịch sử hội thoại (hiện mỗi tin nhắn gửi riêng, AI không nhớ ngữ cảnh).
- [ ] Trả lời theo **ngôn ngữ người dùng đang chọn** (đang cố định tiếng Việt + chỉ lấy data `vi`).
- [ ] Context đang chỉ lấy top 5 mỗi loại → nên tìm theo câu hỏi (search DB / embedding) rồi mới đưa vào prompt; trả kèm link tới trang chi tiết.
- [ ] Streaming câu trả lời, nút gợi ý câu hỏi nhanh.

## 3. 🟠 SEO (task cũ "tối ưu seo")

- [ ] `sitemap.ts` + `robots.ts` (chưa có), sitemap đa ngôn ngữ.
- [ ] `generateMetadata` cho **tất cả** trang: còn thiếu ở danh sách đặc sản, văn hoá, blog, search, chi tiết văn hoá, sản phẩm… Trang chủ chỉ có vi/en, 7 ngôn ngữ còn lại fallback tiếng Việt.
- [ ] `alternates.languages` (hreflang) cho 9 ngôn ngữ, canonical URL, OG image cho từng trang chi tiết.
- [ ] JSON-LD structured data: `TouristAttraction`, `Product`, `LocalBusiness` (shop), `Event`, `Article` (blog), `BreadcrumbList`, `AggregateRating`.
- [ ] Breadcrumb hiển thị trên trang chi tiết.
- [ ] Dùng `next/image` thay `<img>` (nhiều chỗ đang dùng `<img>` / `unoptimized`), cấu hình `remotePatterns`.
- [ ] `layout.tsx` locale đang bọc `<div lang>` — nên set `lang` trên thẻ `<html>`.
- [ ] Slug nên unique theo (ngôn ngữ, slug) trong DB.

## 4. 🟠 Nội dung & đa ngôn ngữ

- [ ] **Blog chưa đa ngôn ngữ** (model `Blog` chỉ có `name`, `content` 1 ngôn ngữ) → thêm `Blog_Translation`; thêm danh mục/tag blog, bài liên quan.
- [ ] Fallback khi bản dịch chưa có (hiện có thể trả rỗng) → fallback về `vi` + báo "chưa có bản dịch".
- [ ] Hỗ trợ dịch tự động bằng AI trong admin khi tạo nội dung (đỡ phải nhập 9 ngôn ngữ).
- [ ] Hiển thị giá theo đơn vị tiền tệ phù hợp (đã có `formatCurrency`, kiểm tra quy đổi VND → USD…).
- [ ] Video (Cultural_Art có `link_video`) → thêm cho địa điểm; ảnh 360° / tour ảo cho điểm nổi bật (nâng cao).

## 5. 🟠 Database (schema)

- [ ] Thêm `@@unique([xxx_id, language_code])` cho tất cả bảng `*_Translation` (hiện chỉ `Cultural_Art_Translation` có).
- [ ] Thêm index cho `slug`, `language_code`, `reviewable_id + reviewable_type`, `is_active`, `is_featured`.
- [ ] `Review.reviewable_type` dạng string tự do → dùng enum; cân nhắc lưu `avg_rating`, `review_count` trên từng bảng để không phải tính lại.
- [ ] `status` của Shop/Product/Seller_Application đang là String → đổi sang enum.
- [ ] `updated_at` đang `@default(now())` nhưng không tự cập nhật → dùng `@updatedAt`.
- [ ] Soft delete (`deleted_at`) cho nội dung quan trọng.
- [ ] Bảng mới đề xuất: `Favorite`, `Event`(+translation), `Itinerary`/`Itinerary_Item`, `Accommodation`/`Restaurant` (hoặc `Place` chung), `Order`/`Order_Item`, `Notification`, `Contact_Message`, `Blog_Translation`.

## 6. 🟢 Trải nghiệm người dùng (UI/UX)

- [ ] Chia sẻ mạng xã hội (Facebook, Zalo, copy link) trên trang chi tiết.

- [ ] "Địa điểm liên quan / gần đây" cuối trang chi tiết; "Đã xem gần đây".
- [ ] Skeleton loading, empty state, toast thông báo thống nhất.
- [ ] Dark mode (tuỳ chọn), kiểm tra responsive mobile toàn bộ trang, accessibility (alt ảnh có nghĩa, aria-label, tương phản màu).
- [ ] PWA: cài như app, xem offline những trang đã lưu (hữu ích khi đi vùng sóng yếu).
- [ ] Thông báo (in-app / email): shop được duyệt, có trả lời review, sự kiện sắp diễn ra.
- [ ] Đổi trang chủ: thêm block Sự kiện sắp tới, Bản đồ, Lịch trình gợi ý, Thời tiết, Blog mới nhất.

## 7. 🟢 Admin & vận hành

- [ ] Dashboard thống kê: lượt xem theo thời gian, top địa điểm, số user mới, số review, số shop chờ duyệt.
- [ ] Kiểm duyệt nội dung tập trung (review, sản phẩm, shop) + log hoạt động admin.
- [ ] Quản lý banner/hero trang chủ, quản lý trang tĩnh, quản lý sự kiện.
- [ ] Google Analytics / Vercel Analytics, theo dõi lỗi (Sentry).
- [ ] Backup DB định kỳ; biến môi trường gom vào `.env.example`; viết lại `README.md` (đang là mặc định của create-next-app).
- [ ] Gỡ bớt thư mục skill trùng lặp (`.agents/`, `.claude/`, `.windsurf/` cùng nội dung) nếu không cần thiết.

---

## 8. ✨ TÍNH NĂNG MỚI THIẾT THỰC (bổ sung)

> Chọn những tính năng giải quyết vấn đề thật của du khách khi đến Hà Tĩnh, chi phí làm vừa phải, tận dụng code sẵn có.

### 8.1 🟠 QR code + thuyết minh tự động đa ngôn ngữ (audio guide)
- Mỗi địa điểm / di tích có 1 mã QR (in đặt tại điểm, hoặc in trên tờ rơi). Du khách quét → mở trang thuyết minh đúng ngôn ngữ của máy.
- Nút **"Nghe thuyết minh"**: đọc mô tả bằng Text-to-Speech (Web Speech API miễn phí, hoặc OpenAI TTS tạo sẵn file mp3 lưu storage).
- Rất hợp với khách nước ngoài và các di tích (Ngã ba Đồng Lộc, khu lưu niệm Nguyễn Du, chùa Hương Tích…) vốn ít biển thuyết minh ngoại ngữ.
- Admin: nút "Tạo QR" / tải QR PNG cho từng địa điểm. DB: thêm `audio_url` vào bảng translation.

### 8.2 🔴 Báo thông tin sai / cập nhật từ cộng đồng
- Nút **"Báo thông tin sai"** trên trang chi tiết: giá vé đã đổi, giờ mở cửa sai, địa điểm đóng cửa, sai vị trí bản đồ.
- Admin có hàng đợi xử lý. Giữ dữ liệu luôn đúng — điều quan trọng nhất của web du lịch.
- DB: `Content_Report` (user_id?, target_id, target_type, reason, note, status).

### 8.3 🔴 Trạng thái & cảnh báo theo thời gian thực
- Trường `status` cho địa điểm: đang mở / **tạm đóng cửa** / đang sửa chữa / đóng theo mùa + ghi chú + ngày mở lại.
- **Banner cảnh báo toàn site** do admin bật: bão, lũ, nắng nóng, cấm đường, biển động (Hà Tĩnh mùa mưa bão tháng 9–11). Có thể tự gợi ý từ dữ liệu thời tiết (`lib/weather.ts`).
- DB: `Alert` (tiêu đề, nội dung đa ngôn ngữ, mức độ, thời gian bắt đầu/kết thúc, vùng ảnh hưởng).

### 8.4 🟠 "Tháng này đi đâu?" – gợi ý theo mùa
- Mỗi địa điểm / đặc sản / lễ hội gắn **các tháng đẹp nhất** (vd: biển Thiên Cầm tháng 5–8, bưởi Phúc Trạch tháng 8–10, lễ hội chùa Hương Tích tháng Giêng–Ba).
- Block trang chủ tự đổi theo tháng hiện tại + bộ lọc "theo tháng" ở trang danh sách.
- DB: `best_months Int[]` trên Tourist_Attraction, Local_Specialty.

### 8.5 🟠 Tính chi phí chuyến đi (trip budget)
- Chọn số người lớn/trẻ em, số ngày, các điểm muốn đi → ước tính vé tham quan + ăn uống + lưu trú + di chuyển.
- Tận dụng `min_price`/`max_price` sẵn có; gắn vào tính năng lịch trình (2.4) và chatbot AI.
- Kết quả có thể lưu / chia sẻ link / xuất PDF.

### 8.6 🟠 Tiện ích & phù hợp với ai (bộ lọc thực tế)
- Gắn tag cho địa điểm: có chỗ đỗ ô tô, nhà vệ sinh, wifi, hợp gia đình có trẻ nhỏ, người cao tuổi, **lối đi xe lăn**, cho phép thú cưng, cần leo bộ, có cắm trại, check-in đẹp.
- Hiển thị dạng icon ở trang chi tiết + lọc ở trang danh sách & tìm kiếm. Giúp người đi gia đình quyết định nhanh.
- DB: `Amenity` (+translation) và bảng nối `Attraction_Amenity`.

### 8.7 🟠 Yêu cầu đặt dịch vụ / liên hệ nhanh (lead form)
- Chưa cần thanh toán online: form **"Yêu cầu đặt tour / hướng dẫn viên / phòng / xe"** gửi về admin hoặc đối tác (email + Zalo).
- Nút **Zalo / gọi điện** nổi trên mobile ở trang chi tiết & shop (người Việt dùng Zalo là chính).
- DB: `Booking_Request` (tên, sđt, ngày đi, số người, dịch vụ, ghi chú, status). Là bước đệm trước khi làm booking/thanh toán thật.

### 8.8 🟢 Hướng dẫn viên & người dân bản địa
- Cho người dân / HDV đăng ký hồ sơ (tái dùng luồng duyệt `Seller_Application`): ngôn ngữ nói được, khu vực, giá theo ngày, đánh giá.
- Du khách xem và gửi yêu cầu thuê qua form 8.7. Tạo thu nhập cho người địa phương — điểm cộng khi giới thiệu dự án.

### 8.9 🟢 Ảnh & hỏi đáp từ cộng đồng
- Du khách đăng ảnh check-in lên trang địa điểm (có kiểm duyệt) → album "Ảnh từ du khách".
- **Hỏi đáp (Q&A)** trên trang địa điểm: "Có chỗ gửi xe máy không?", "Trẻ em có mất vé không?" — người đã đi hoặc admin trả lời. Chatbot AI có thể dùng Q&A này làm dữ liệu.

### 8.10 🟢 Hành trình khám phá & huy hiệu (gamification nhẹ)
- Check-in tại điểm (quét QR ở 8.1 hoặc xác nhận vị trí GPS) → tích điểm, nhận huy hiệu: "Về nguồn Nghi Xuân", "Biển Hà Tĩnh", "Ẩm thực xứ Nghệ"…
- Đổi điểm lấy **voucher của shop** trong chợ → kéo người dùng sang mua đặc sản.
- DB: `Check_In`, `Badge`, `User_Badge`, `Voucher`.

### 8.11 🟢 Hỗ trợ khách nước ngoài
- Sổ tay **câu tiếng Việt thông dụng** (chào hỏi, hỏi giá, gọi món, hỏi đường) có phiên âm + nút phát âm.
- Đổi đơn vị tiền tệ tham khảo (VND → USD/EUR/JPY/KRW/CNY… theo 9 ngôn ngữ đang hỗ trợ).
- Danh bạ khẩn cấp: 113/114/115, bệnh viện, đồn công an, đại sứ quán / lãnh sự gần nhất.

### 8.12 🟢 Đăng ký nhận tin (newsletter)
- Ô đăng ký email ở footer → gửi bản tin hàng tháng: lễ hội sắp tới, đặc sản theo mùa, bài blog mới, cảnh báo thời tiết.
- Dùng Resend / Brevo (có gói miễn phí). DB: `Subscriber` (email, language_code, verified).

---

## Gợi ý thứ tự làm

1. Mục 0 (bảo mật + bug link) — đặc biệt thay chỗ upload ảnh TikTok.
2. Trang danh sách địa điểm, header/footer, hồ sơ user, 404.
3. Yêu thích + bản đồ (lat/lng) + rating trên card.
4. SEO: sitemap, robots, metadata đầy đủ, JSON-LD.
5. Sự kiện/lễ hội + lịch trình gợi ý + nâng cấp chatbot AI.
6. Lưu trú/ăn uống, đặt hàng cho chợ, dashboard admin/seller.

**Lồng tính năng mới (mục 8) vào lộ trình:**
- Làm cùng bước 2–3: 8.2 Báo thông tin sai, 8.3 Trạng thái & cảnh báo, 8.6 Tiện ích (ít code, giá trị cao).
- Làm cùng bước 5: 8.1 QR + thuyết minh, 8.4 Gợi ý theo mùa, 8.5 Tính chi phí, 8.7 Yêu cầu đặt dịch vụ.
- Để sau: 8.8 → 8.12.

