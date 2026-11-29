# Hà Tĩnh Travel — Outline chức năng

> Tổng hợp toàn bộ chức năng **đã có** và **sẽ làm** của website (phía người dùng; trang admin làm riêng).
> Cập nhật: 27/10/2026. Chi tiết rà soát kỹ thuật xem thêm `note.md`.
>
> Thiết kế giao diện (Claude Design, 16 màn hình): https://claude.ai/artifact/VWuP3tphtsAzjXkbULRsF5
>
> Ký hiệu: ✅ đã có · 🟡 có nhưng chưa hoàn chỉnh · ⬜ chưa làm
> Ưu tiên: 🔴 làm ngay · 🟠 nên có · 🟢 làm sau

**Stack:** Next.js 16 (App Router, Turbopack) · React 19 · Tailwind v4 + shadcn/ui · next-intl (9 ngôn ngữ) · Prisma 7 + PostgreSQL (Supabase) · Supabase Auth · OpenAI (chatbot).

---

## A. ĐÃ CÓ

### A1. Nền tảng
- ✅ Đa ngôn ngữ 9 thứ tiếng: vi, en, ja, ko, zh, th, fr, de, ru (`messages/*.json`, `i18n/`, `proxy.ts`).
- ✅ Bảng dịch cho mọi nội dung (`*_Translation`), API ngôn ngữ (`/api/languages`).
- ✅ Danh mục (Category), loại hình (Attraction_Type), đơn vị (Unit), phường/xã (Ward), địa chỉ đa ngôn ngữ.
- 🟡 SEO: `generateMetadata` mới có ở trang chủ, chi tiết địa điểm, chi tiết đặc sản, chi tiết shop.

### A2. Tài khoản
- ✅ Đăng ký / đăng nhập / đăng xuất / refresh token (`/api/auth/*`), trang `auth/login`, `auth/register`, `confirm`.
- ✅ Phân quyền theo Role; đăng nhập admin riêng (`/api/admin-auth/*`).
- ⬜ Quên mật khẩu, đăng nhập Google, trang hồ sơ người dùng.

### A3. Nội dung du lịch
- ✅ Địa điểm du lịch: CRUD, trang chi tiết, đếm lượt xem (`/api/attractions`, `tourist-attractions/[slug]`).
- 🟡 Chưa có **trang danh sách** địa điểm `/tourist-attractions`.
- ✅ Đặc sản (food): CRUD, danh sách, chi tiết, lượt xem (`/api/local-specialties`, `local-specialty`).
- ✅ Văn hoá nghệ thuật: CRUD, danh sách, chi tiết, video, lượt xem (`/api/cultural-arts`, `cultural-arts`).
- 🟡 Blog: có trang `blog`, `blog/[slug]` và API admin, nhưng **database chưa có bảng `Blog`**, blog chưa đa ngôn ngữ.

### A4. Chợ đặc sản (marketplace)
- ✅ Đăng ký bán hàng (Seller_Application) + lịch sử hồ sơ (`market/register`, `market/register/history`).
- ✅ Admin duyệt hồ sơ, quản lý shop, sản phẩm (`/api/admin/*`).
- ✅ Seller quản lý shop, sản phẩm, trả lời đánh giá (`/api/seller/*`).
- ✅ Trang danh sách shop, chi tiết shop, chi tiết sản phẩm (`market`, `market/[slug]`, `products/[slug]`).
- 🟡 Nút "Mua ngay" chưa có chức năng.

### A5. Tương tác
- ✅ Đánh giá (rating, nội dung, ảnh, phản hồi, ghim, duyệt) cho địa điểm / sản phẩm / shop (`/api/reviews/*`).
- 🟡 Tìm kiếm theo loại + sắp xếp + phân trang (`search`). Chưa có tìm bằng giọng nói, chưa có shop/sản phẩm, link kết quả địa điểm đang sai route.
- 🟡 Chatbot AI tư vấn (`/api/ai-consult`, `AIChatBox`): có dùng thời tiết 3 ngày + top địa điểm. Chưa nhớ hội thoại, chỉ tiếng Việt, chưa rate-limit.
- ✅ Thời tiết (`lib/weather.ts`), hiện mới dùng cho chatbot.

---

## B. SẼ LÀM

### B0. 🔴 Sửa lỗi & bảo mật (làm trước tiên)
- ⬜ Gỡ cookie/session TikTok hard-code trong `app/api/upload-image-single/route.ts`, chuyển upload ảnh sang **Supabase Storage**. Thêm kiểm tra đăng nhập, giới hạn loại và dung lượng file.
- ⬜ Rate-limit + Turnstile cho `/api/ai-consult`.
- ⬜ Sanitize HTML mô tả trước khi render (`dangerouslySetInnerHTML`).
- ⬜ Rà quyền ở mọi API admin/seller (PUT/DELETE).
- ⬜ Sửa link sai: search → `/tourist-attractions/...`; login mobile → `/auth/login`; "Xem thêm" địa điểm ở trang chủ; `next/link` → `Link` của i18n ở `product-detail.tsx`; menu "Cài đặt".
- ⬜ Đưa text hard-code tiếng Việt vào `messages/*.json`.
- ⬜ Đồng bộ `schema.prisma` với database bằng `prisma db pull` (**không dùng `db push`**: sẽ mất cột `status` của shop / hồ sơ bán hàng). Tạo bảng `Blog`.
- ✅ *(27/10)* Đã thêm cột `Ward.district_name`, bỏ khoá ngoại `reviews → auth.users`, tạo khoá ngoại đúng `reviews → User`.

### B1. 🔴 Hoàn thiện khung website
- ⬜ Giao diện mới theo bản thiết kế: font Be Vietnam Pro, logo "Hà Tĩnh Travel", màu cam đậm `#C2410C` + slate.
- ⬜ Header đầy đủ menu (Địa điểm, Ẩm thực & đặc sản, Văn hoá, Lễ hội, Chợ đặc sản, Cẩm nang) + **Footer** + breadcrumb.
- ⬜ Trang chủ mới: tìm kiếm lớn, thời tiết, danh mục, "Tháng này đi đâu", nổi bật, lễ hội sắp tới, trợ lý AI, cẩm nang.
- ⬜ Trang **danh sách địa điểm** có bộ lọc (loại hình, khu vực, giá, tiện ích, tháng đẹp, đang mở cửa), sắp xếp, phân trang.
- ⬜ Card hiển thị điểm đánh giá, giá vé, trạng thái mở cửa, nút lưu.
- ⬜ Trang 404 / lỗi / loading skeleton; trang Giới thiệu, Liên hệ, Điều khoản, Quyền riêng tư.
- ⬜ Thanh điều hướng dưới màn hình trên điện thoại.

### B2. 🔴 Tài khoản & cá nhân hoá
- ⬜ Trang **Hồ sơ**: sửa thông tin, avatar, đổi mật khẩu, đánh giá của tôi.
- ⬜ **Lưu / yêu thích** địa điểm, đặc sản, sản phẩm, shop, dịch vụ (model `Favorite`).
- ⬜ Quên mật khẩu, đăng nhập Google, ghi nhớ đăng nhập.

### B3. 🟠 Lễ hội địa phương theo tháng *(tính năng bổ sung 1)*
- ⬜ Model `Event` + `Event_Translation`: tên, mô tả, ảnh, ngày bắt đầu/kết thúc **dương lịch và âm lịch**, lặp lại hằng năm, địa điểm, liên kết tới di tích / di sản văn hoá.
- ⬜ Trang **Lịch lễ hội**: xem theo tháng (lịch hiện cả ngày âm) và dạng danh sách; lọc theo tháng, khu vực, loại (tâm linh, văn hoá, ẩm thực, thể thao…).
- ⬜ "Nhắc tôi" (email / thông báo), "Thêm vào lịch" (file `.ics` / Google Calendar).
- ⬜ Block "Lễ hội tháng này / sắp diễn ra" ở trang chủ; gợi ý "Tháng này đi đâu" gộp địa điểm, đặc sản theo mùa (`best_months`) và lễ hội.
- ⬜ Trang chi tiết lễ hội: lịch trình các ngày hội, nghi lễ chính, lưu ý trang phục / đi lại, địa điểm trên bản đồ.

### B4. 🟠 Danh sách nơi cung cấp dịch vụ *(tính năng bổ sung 4)*
- ⬜ Model `Service_Provider` (+ translation) dùng chung cho nhiều loại, có `kind`:
  - Lưu trú: khách sạn, homestay, resort, nhà nghỉ.
  - Ăn uống: nhà hàng, quán ăn đặc sản (liên kết "ăn món này ở đâu" từ trang đặc sản).
  - Di chuyển: xe khách, taxi, thuê xe máy / ô tô, xe điện du lịch.
  - Dịch vụ tour, chụp ảnh, cho thuê đồ cắm trại.
  - Thiết yếu: bệnh viện, nhà thuốc, ATM, trạm xăng, công an.
- ⬜ Thông tin: địa chỉ + toạ độ, giờ mở cửa, khoảng giá, tiện ích, điện thoại / Zalo / website, ảnh, đánh giá.
- ⬜ Trang danh sách có lọc theo loại, khu vực, giá, "gần tôi", hiện trên bản đồ; trang chi tiết.
- ⬜ Chủ dịch vụ đăng ký qua luồng duyệt giống đăng ký bán hàng (dùng lại `Seller_Application` hoặc thêm `type`).
- ⬜ Hiện "Dịch vụ gần đây" ở trang chi tiết địa điểm.

### B5. 🟠 Booking hướng dẫn viên *(tính năng bổ sung 3)*
- ⬜ Hồ sơ **Hướng dẫn viên / người dân bản địa**: ảnh, giới thiệu, ngôn ngữ nói được, khu vực, chuyên môn (lịch sử, ẩm thực, sinh thái…), giá theo buổi / ngày, chứng chỉ HDV, đánh giá.
- ⬜ Đăng ký làm HDV qua luồng duyệt (giấy tờ, thẻ HDV); admin duyệt.
- ⬜ **Lịch rảnh** của HDV; du khách chọn ngày, số người, địa điểm muốn đi, ghi chú → gửi yêu cầu đặt.
- ⬜ Quy trình: chờ xác nhận → HDV chấp nhận / từ chối → hoàn thành → du khách đánh giá. Có huỷ và lý do huỷ.
- ⬜ Thông báo cho cả hai bên (email / in-app / Zalo); trang "Lịch hẹn của tôi" cho du khách và HDV.
- ⬜ Giai đoạn đầu chỉ đặt + liên hệ trực tiếp; sau mới thêm đặt cọc online (VNPay / MoMo).
- ⬜ Model: `Guide_Profile`, `Guide_Availability`, `Guide_Booking` (status: pending / confirmed / rejected / cancelled / completed).

### B6. 🟠 Thuyết minh lịch sử *(tính năng bổ sung 5)*
- ⬜ Mỗi di tích / địa điểm lịch sử có bài **thuyết minh chia thành nhiều phần** (giới thiệu, lịch sử, nhân vật, hiện vật…), có văn bản và âm thanh.
- ⬜ Âm thanh đa ngôn ngữ: tạo sẵn bằng TTS (OpenAI TTS → lưu Supabase Storage) hoặc đọc trực tiếp bằng Web Speech API; admin có thể tải file thu âm thật.
- ⬜ Trình phát: chọn ngôn ngữ, tua, tốc độ, nghe tiếp phần sau, **tải nghe offline**, văn bản đi kèm (hỗ trợ người khiếm thính).
- ⬜ **Mã QR tại điểm**: admin tạo / tải QR cho từng địa điểm; quét → mở thẳng trang thuyết minh đúng ngôn ngữ máy.
- ⬜ Dòng thời gian lịch sử (timeline) và nhân vật liên quan (vd: Nguyễn Du, Ngã ba Đồng Lộc); gợi ý điểm tiếp theo trên cùng tuyến.
- ⬜ Model: `Audio_Guide` (target, ngôn ngữ, phần, tiêu đề, văn bản, `audio_url`, thời lượng, thứ tự).

### B7. 🟠 Social du lịch *(tính năng bổ sung 2)*
- ⬜ **Bảng tin cộng đồng**: đăng bài chia sẻ chuyến đi (ảnh, video ngắn, nội dung, gắn địa điểm / đặc sản / lễ hội).
- ⬜ Thích, bình luận, lưu, chia sẻ bài; theo dõi người dùng khác; trang cá nhân công khai.
- ⬜ **Chia sẻ lịch trình** công khai; người khác có thể sao chép lịch trình về tài khoản của mình.
- ⬜ Ảnh check-in từ du khách hiện ở trang địa điểm ("Ảnh từ du khách").
- ⬜ **Hỏi đáp** trên trang địa điểm / dịch vụ: hỏi, trả lời, bình chọn hữu ích. Chatbot AI dùng làm dữ liệu.
- ⬜ Kiểm duyệt: báo cáo bài / bình luận, lọc từ khoá, admin ẩn / xoá, chặn người dùng.
- ⬜ Huy hiệu & điểm thưởng khi check-in (quét QR ở B6 hoặc GPS), đổi voucher của shop.
- ⬜ Model: `Post`, `Post_Media`, `Post_Tag`, `Comment`, `Like`, `Follow`, `Question`, `Answer`, `Content_Report`, `Check_In`, `Badge`, `User_Badge`, `Voucher`.

### B8. 🟠 Bản đồ & thông tin thực tế
- ⬜ Thêm `latitude`, `longitude` cho `Address`; bản đồ trên trang chi tiết; **trang Bản đồ khám phá** có lớp theo loại (địa điểm, đặc sản, văn hoá, cửa hàng, lễ hội, dịch vụ).
- ⬜ "Chỉ đường", "Gần tôi" theo vị trí hiện tại.
- ⬜ Trạng thái đang mở / tạm đóng cửa; bảng giá vé chi tiết (người lớn / trẻ em / gửi xe).
- ⬜ Tiện ích & phù hợp với ai (chỗ đỗ xe, nhà vệ sinh, trẻ em, xe lăn…) — model `Amenity`.
- ⬜ Banner cảnh báo toàn site (bão, lũ, biển động) — model `Alert`.
- ⬜ Widget thời tiết trên web; trang Cẩm nang (đi lại, mùa đẹp, số khẩn cấp, mẹo).
- ⬜ Báo thông tin sai (giá, giờ mở cửa, vị trí) → hàng đợi cho admin.

### B9. 🟠 Lịch trình & chi phí
- ⬜ Tự tạo lịch trình theo ngày từ mục đã lưu; xem tuyến trên bản đồ; thời gian di chuyển giữa các điểm.
- ⬜ Tính chi phí: vé, ăn uống, lưu trú, di chuyển theo số người lớn / trẻ em; so với ngân sách.
- ⬜ Lưu, chia sẻ link, xuất PDF; lịch trình mẫu do admin soạn (1 ngày, 2N1Đ, 3N2Đ).
- ⬜ Model: `Itinerary`, `Itinerary_Item`.

### B10. 🟠 Tìm kiếm & trợ lý AI
- ⬜ Tìm bằng giọng nói (Web Speech API); gợi ý khi gõ; tìm không dấu; lịch sử tìm gần đây.
- ⬜ Tìm thêm shop, sản phẩm, lễ hội, dịch vụ, HDV; filter đồng bộ lên URL; mặc định tìm tất cả loại.
- ⬜ Chatbot: nhớ hội thoại, trả lời theo ngôn ngữ đang chọn, lấy dữ liệu theo câu hỏi (không chỉ top 5), trả kèm link / thẻ địa điểm, streaming.
- ⬜ AI gợi ý lịch trình → nút "Lưu thành lịch trình".

### B11. 🟠 Chợ đặc sản (nâng cấp)
- ⬜ Thay "Mua ngay" bằng "Đặt qua Zalo" / "Gọi cửa hàng" (giai đoạn 1); sau đó giỏ hàng + đơn hàng + thanh toán (`Order`, `Order_Item`).
- ⬜ Liên kết đặc sản ↔ sản phẩm ("Mua ở đâu?").
- ⬜ Shop tự nhập chính sách giao hàng / đổi trả; lọc và tìm sản phẩm; thống kê cho seller.

### B12. 🟠 Đánh giá (nâng cấp)
- ⬜ Điểm trung bình + số đánh giá trên card và trang chi tiết mọi loại nội dung.
- ⬜ Lọc theo sao / có ảnh, nút "Hữu ích", báo cáo; mỗi người 1 đánh giá / đối tượng; chống spam.

### B13. 🟠 SEO & nội dung
- ⬜ `sitemap.ts`, `robots.ts`, metadata cho mọi trang, hreflang 9 ngôn ngữ, canonical, OG image.
- ⬜ JSON-LD: `TouristAttraction`, `Event`, `Product`, `LocalBusiness`, `Article`, `BreadcrumbList`, `AggregateRating`.
- ⬜ `next/image` thay `<img>`; `lang` đặt trên thẻ `<html>`.
- ⬜ Blog đa ngôn ngữ (`Blog_Translation`), danh mục / tag; fallback khi thiếu bản dịch; dịch tự động bằng AI khi nhập nội dung.

### B14. 🟢 Trải nghiệm & tiện ích khác
- ⬜ Chia sẻ mạng xã hội (Facebook, Zalo, copy link); "Gần đây", "Đã xem gần đây".
- ⬜ Hỗ trợ khách nước ngoài: sổ tay câu tiếng Việt, đổi tiền tệ tham khảo, danh bạ khẩn cấp.
- ⬜ Thông báo in-app / email; đăng ký nhận bản tin (`Subscriber`).
- ⬜ PWA, xem offline mục đã lưu và thuyết minh đã tải; dark mode; kiểm tra accessibility.
- ⬜ Analytics, theo dõi lỗi (Sentry), backup DB, `.env.example`, viết lại `README.md`.

### B15. 🟠 Không gian trưng bày tương tác *(bấm vào hiện vật → xem thông tin)*

**Mô tả:** du khách mở ảnh (hoặc ảnh 360°) của một phòng trưng bày / di tích. Trên ảnh có các điểm đánh số đặt đúng vị trí hiện vật. Bấm vào điểm → bảng bên cạnh (máy tính) hoặc khung trượt từ dưới lên (điện thoại) hiện tên, niên đại, chất liệu, kích thước, nguồn gốc, mô tả, ảnh cận cảnh, nghe thuyết minh (dùng chung B6), nút "Hỏi AI về hiện vật này". Có danh sách hiện vật bên cạnh để dùng bàn phím / trình đọc màn hình, chuyển gian, hiện vật trước / sau.

- ⬜ Trang `/[locale]/tourist-attractions/[slug]/khong-gian` (và mỗi hiện vật có URL riêng `?item=…` để chia sẻ, SEO).
- ⬜ Mã QR đặt cạnh từng hiện vật → mở thẳng đúng hiện vật đó (nối với B6, không cần nhận diện ảnh).
- ⬜ Admin: công cụ đặt điểm — mở ảnh, bấm vào vị trí hiện vật để lưu toạ độ, gắn hiện vật.

#### Phân tích khả thi

| Phương án | Cách làm | Thiết bị / chi phí nội dung | Công sức (1 dev) | Đánh giá |
|---|---|---|---|---|
| **1. Ảnh tĩnh có điểm nóng** | Ảnh chụp toàn cảnh phòng; điểm lưu theo % `x`, `y`; hiển thị bằng `<div>` định vị tuyệt đối + `next/image` | Điện thoại / máy ảnh thường | ~1,5–2 tuần (giao diện + dữ liệu + admin đặt điểm) | ✅ **Làm trước (MVP)** – rẻ, chạy mọi máy, dễ bảo trì |
| **2. Ảnh 360° nhiều gian** | Ảnh equirectangular; điểm lưu theo `yaw`/`pitch`; đi lại giữa các gian. Thư viện mã nguồn mở: Photo Sphere Viewer (plugin markers, virtual tour), Pannellum hoặc Marzipano | Camera 360° (thuê hoặc mua) hoặc ghép ảnh điện thoại; mỗi gian 1–2 giờ chụp | +2–3 tuần sau MVP | ✅ **Nên làm ở giai đoạn 2** – trải nghiệm "như đang đứng trong phòng" |
| **3. Mô hình 3D cả không gian** | Quét photogrammetry / Gaussian splatting, hiển thị bằng three.js | Chi phí quét cao, file nặng (chục–trăm MB) | 1–2 tháng | ⚠️ Không khuyến nghị lúc đầu – nặng trên điện thoại. Chỉ dùng **3D cho từng hiện vật nổi bật** (file GLB qua `<model-viewer>`) |
| **4. Nhận diện hiện vật bằng camera** | Chụp ảnh hiện vật → AI nhận diện → mở thông tin | Chi phí gọi AI mỗi lần, độ chính xác phụ thuộc ánh sáng / kính tủ | 2–3 tuần + thử nghiệm | ⚠️ Để sau – **QR cạnh hiện vật** đạt cùng mục đích, rẻ và chắc chắn hơn |

**Kết luận:** **khả thi cao** với phương án 1 → 2. Kỹ thuật không phải điểm khó; điểm khó là **nội dung và quyền sử dụng**.

**Rủi ro & điều kiện cần:**
- **Cần ban quản lý di tích đồng ý** cho chụp và công bố hình ảnh hiện vật, đồng thời cung cấp / duyệt thông tin (niên đại, nguồn gốc). Không có nguồn này thì không nên tự viết nội dung lịch sử.
- Chụp trong nhà trưng bày khó: thiếu sáng, kính tủ phản chiếu → cần chụp kỹ, có thể phải xin chụp ngoài giờ.
- Hiệu năng: ảnh 360° gốc 8K nặng 10–20 MB → nén WebP ~4K (2–3 MB), tải ảnh mờ trước, dùng ảnh chia ô (tiles) khi cần độ nét cao; tải thư viện viewer bằng `next/dynamic` với `ssr: false`.
- Lưu trữ: Supabase Storage (gói miễn phí 1 GB đủ thí điểm vài gian); khi nhiều di tích cần gói trả phí hoặc CDN.
- Bảo trì: hiện vật thay đổi vị trí khi trưng bày lại → admin phải sửa điểm; ảnh tĩnh sửa dễ hơn 360°.
- Đa ngôn ngữ: mô tả hiện vật × 9 ngôn ngữ → dùng AI dịch nháp, người duyệt lại.
- Truy cập: luôn có danh sách hiện vật song song với ảnh (bàn phím, trình đọc màn hình); âm thanh có văn bản đi kèm.

**Đề xuất thí điểm:** chọn **1 di tích có nhà trưng bày**, 1–2 gian, 10–20 hiện vật; làm phương án 1 trước, đo lượt dùng, rồi mới nâng lên 360°.

**Dữ liệu:** `Exhibit_Space` (thuộc địa điểm), `Exhibit_Scene` (ảnh, loại `image` | `panorama`, góc nhìn ban đầu, thứ tự), `Scene_Link` (nối gian → gian), `Exhibit_Item` + `Exhibit_Item_Translation` (tên, niên đại, chất liệu, kích thước, nguồn gốc, mô tả), `Item_Hotspot` (scene, item, `x`/`y` hoặc `yaw`/`pitch`), `Item_Media` (ảnh, `audio_url` theo ngôn ngữ, `model_url` tuỳ chọn). Âm thanh dùng chung `Audio_Guide` (B6).

---

## C. MÀN HÌNH THIẾT KẾ ↔ CHỨC NĂNG

| Màn hình trên canvas | Chức năng |
|---|---|
| Trang chủ (desktop + điện thoại) | B1, B3, B8, B10 |
| Danh sách địa điểm | B1, B8 |
| Chi tiết địa điểm | B2, B6, B7 (hỏi đáp), B8, B12 |
| Chi tiết đặc sản | B4 (ăn ở đâu), B11 (mua ở đâu) |
| Chi tiết văn hoá | B3, B6 |
| Trang cửa hàng / chi tiết sản phẩm | B11, B12 |
| Tìm kiếm | B10 |
| Bản đồ khám phá | B4, B8 |
| Lịch lễ hội | B3 |
| Lập lịch trình & chi phí | B9 |
| Hồ sơ, đã lưu & huy hiệu | B2, B7 |
| Đăng nhập | B2 |
| Thuyết minh qua QR (điện thoại) | B6, B7 (check-in) |
| Trợ lý AI (điện thoại) | B9, B10 |
| Danh sách dịch vụ / chi tiết dịch vụ | B4 |
| Hướng dẫn viên / hồ sơ & đặt lịch HDV | B5 |
| Cộng đồng du lịch (bảng tin) | B7 |
| Đăng ký đối tác (cửa hàng / dịch vụ / HDV) | A4, B4, B5 |
| Cẩm nang (blog) / bài viết | B13 |
| Hệ thiết kế (token màu, chữ, component shadcn) | B1 — dùng khi code giao diện |
| Không gian trưng bày (máy tính + điện thoại) | B15, B6 |

---

## D. BẢNG DỮ LIỆU MỚI (tóm tắt)

| Nhóm | Bảng |
|---|---|
| Cá nhân | `Favorite`, `Notification`, `Subscriber` |
| Lễ hội | `Event`, `Event_Translation` |
| Dịch vụ | `Service_Provider`, `Service_Provider_Translation` |
| Hướng dẫn viên | `Guide_Profile`, `Guide_Availability`, `Guide_Booking` |
| Thuyết minh | `Audio_Guide` |
| Không gian trưng bày | `Exhibit_Space`, `Exhibit_Scene`, `Scene_Link`, `Exhibit_Item`, `Exhibit_Item_Translation`, `Item_Hotspot`, `Item_Media` |
| Social | `Post`, `Post_Media`, `Post_Tag`, `Comment`, `Like`, `Follow`, `Question`, `Answer`, `Content_Report` |
| Gamification | `Check_In`, `Badge`, `User_Badge`, `Voucher` |
| Lịch trình | `Itinerary`, `Itinerary_Item` |
| Thông tin thực tế | `Amenity`, `Attraction_Amenity`, `Alert`; thêm `latitude`/`longitude` vào `Address`, `best_months` vào địa điểm / đặc sản |
| Chợ | `Order`, `Order_Item` |
| Nội dung | `Blog` (tạo lại), `Blog_Translation` |

---

## E. LỘ TRÌNH ĐỀ XUẤT

| Giai đoạn | Nội dung |
|---|---|
| 1 | B0 sửa lỗi & bảo mật → B1 khung giao diện mới → B2 tài khoản & yêu thích |
| 2 | B8 bản đồ & thông tin thực tế → B12 đánh giá → B13 SEO |
| 3 | **B3 lễ hội theo tháng** → **B6 thuyết minh lịch sử** (QR + audio) → **B15 không gian trưng bày** (ảnh tĩnh, thí điểm 1 di tích) → B10 tìm kiếm & AI |
| 4 | **B4 danh sách dịch vụ** → **B5 booking hướng dẫn viên** → B9 lịch trình & chi phí |
| 5 | **B7 social du lịch** (cần kiểm duyệt nội dung chắc chắn trước khi mở) → B11 chợ nâng cấp → B14 |
