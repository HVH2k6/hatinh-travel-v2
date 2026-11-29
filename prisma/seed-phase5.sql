-- =============================================
-- SEED DATA THÍ ĐIỂM CHO PHASE 5
-- 1. Lễ hội truyền thống Hà Tĩnh (Events)
-- 2. Không gian trưng bày Nguyễn Du (Exhibit Space, Zones & Items)
-- =============================================

-- 1. THÊM CÁC LỄ HỘI LỚN HÀ TĨNH
INSERT INTO "Event" ("id", "slug", "image_url", "lunar_day", "lunar_month", "is_annual", "best_months", "is_active", "created_at", "updated_at")
VALUES
  ('e1111111-1111-1111-1111-111111111111', 'le-hoi-chua-huong-tich', 'https://images.unsplash.com/photo-1544644181-1484b3fdfc62?q=80&w=1200&auto=format&fit=crop', 6, 1, true, ARRAY[1, 2]::INTEGER[], true, NOW(), NOW()),
  ('e2222222-2222-2222-2222-222222222222', 'le-hoi-hai-thuong-lan-ong', 'https://images.unsplash.com/photo-1579783902614-a3fb3927b675?q=80&w=1200&auto=format&fit=crop', 15, 1, true, ARRAY[1, 2]::INTEGER[], true, NOW(), NOW()),
  ('e3333333-3333-3333-3333-333333333333', 'le-hoi-den-cho-cui', 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?q=80&w=1200&auto=format&fit=crop', 3, 3, true, ARRAY[3, 4]::INTEGER[], true, NOW(), NOW()),
  ('e4444444-4444-4444-4444-444444444444', 'le-hoi-den-chieu-trung-le-khoi', 'https://images.unsplash.com/photo-1528127269322-539801943592?q=80&w=1200&auto=format&fit=crop', 2, 5, true, ARRAY[5, 6]::INTEGER[], true, NOW(), NOW())
ON CONFLICT ("slug") DO UPDATE SET "image_url" = EXCLUDED."image_url";

INSERT INTO "Event_Translation" ("id", "event_id", "language_code", "name", "description", "location_name", "created_at", "updated_at")
VALUES
  (gen_random_uuid(), 'e1111111-1111-1111-1111-111111111111', 'vi', 'Lễ hội Chùa Hương Tích', 'Mở đầu cho mùa du lịch Hà Tĩnh, lễ hội Chùa Hương Tích trên đỉnh Hồng Lĩnh thu hút hàng vạn phật tử và du khách thập phương về trẩy hội đầu xuân.', 'Chùa Hương Tích, Can Lộc, Hà Tĩnh', NOW(), NOW()),
  (gen_random_uuid(), 'e2222222-2222-2222-2222-222222222222', 'vi', 'Lễ hội Hải Thượng Lãn Ông Lê Hữu Trác', 'Di sản văn hoá phi vật thể quốc gia tôn vinh Đại danh y Lê Hữu Trác, diễn ra dịp rằm tháng Giêng với lễ rước và hội thi thể thao dân gian.', 'Khu lưu niệm Lê Hữu Trác, Hương Sơn, Hà Tĩnh', NOW(), NOW()),
  (gen_random_uuid(), 'e3333333-3333-3333-3333-333333333333', 'vi', 'Lễ hội Đền Chợ Củi (Đền Ông Hoàng Mười)', 'Lễ hội tâm linh linh thiêng bên bờ sông Lam, hướng về ngày giỗ Quan Hoàng Mười cầu bình an, tài lộc.', 'Đền Chợ Củi, Nghi Xuân, Hà Tĩnh', NOW(), NOW()),
  (gen_random_uuid(), 'e4444444-4444-4444-4444-444444444444', 'vi', 'Lễ hội Đền Chiêu Trưng Đại Vương Lê Khôi', 'Lễ hội tưởng nhớ công đức vị tướng tài ba thời Hậu Lê với đoàn rước thuyền rồng hoành tráng trên sông Cửa Sót.', 'Đền Chiêu Trưng, Thạch Hà - Lộc Hà, Hà Tĩnh', NOW(), NOW())
ON CONFLICT ("event_id", "language_code") DO UPDATE SET "name" = EXCLUDED."name";

-- 2. TẠO KHÔNG GIAN TRƯNG BÀY THÍ ĐIỂM (KHU LƯU NIỆM NGUYỄN DU)
-- Lấy id của di tích đầu tiên hoặc tạo không gian
DO $$
DECLARE
  v_attraction_id UUID;
  v_space_id UUID := 's1111111-1111-1111-1111-111111111111';
  v_zone1_id UUID := 'z1111111-1111-1111-1111-111111111111';
  v_zone2_id UUID := 'z2222222-2222-2222-2222-222222222222';
BEGIN
  -- Tìm 1 di tích bất kỳ để gắn kết
  SELECT "id" INTO v_attraction_id FROM "Tourist_Attraction" LIMIT 1;

  IF v_attraction_id IS NOT NULL THEN
    -- Tạo không gian trưng bày
    INSERT INTO "Exhibit_Space" ("id", "attraction_id", "slug", "cover_image", "is_active", "created_at", "updated_at")
    VALUES (v_space_id, v_attraction_id, 'nha-trung-bay-nguyen-du', 'https://images.unsplash.com/photo-1582555172866-f73bb12a2ab3?q=80&w=1200&auto=format&fit=crop', true, NOW(), NOW())
    ON CONFLICT ("slug") DO NOTHING;

    INSERT INTO "Exhibit_Space_Translation" ("id", "space_id", "language_code", "name", "description", "created_at", "updated_at")
    VALUES (gen_random_uuid(), v_space_id, 'vi', 'Nhà trưng bày hiện vật - Khu lưu niệm Đại thi hào Nguyễn Du', 'Nơi lưu giữ hàng trăm hiện vật, cổ vật quý báu gắn liền với cuộc đời, thân thế và kiệt tác Đoạn Trường Tân Thanh của Đại thi hào Nguyễn Du.', NOW(), NOW())
    ON CONFLICT ("space_id", "language_code") DO NOTHING;

    -- Tạo 2 Gian trưng bày
    INSERT INTO "Exhibit_Zone" ("id", "space_id", "position", "created_at", "updated_at")
    VALUES 
      (v_zone1_id, v_space_id, 1, NOW(), NOW()),
      (v_zone2_id, v_space_id, 2, NOW(), NOW())
    ON CONFLICT ("id") DO NOTHING;

    INSERT INTO "Exhibit_Zone_Translation" ("id", "zone_id", "language_code", "name", "description", "created_at", "updated_at")
    VALUES
      (gen_random_uuid(), v_zone1_id, 'vi', 'Gian 1: Gia thế & Tuổi thơ', 'Các hiện vật thời thơ ấu và di sản dòng tộc họ Nguyễn Tiên Điền', NOW(), NOW()),
      (gen_random_uuid(), v_zone2_id, 'vi', 'Gian 2: Kiệt tác Truyện Kiều', 'Các bản in cổ khắc gỗ, bản dịch và thư tịch cổ của Truyện Kiều', NOW(), NOW())
    ON CONFLICT ("zone_id", "language_code") DO NOTHING;

    -- Thêm các hiện vật vào tủ kính
    INSERT INTO "Exhibit_Item" ("id", "space_id", "zone_id", "code", "image_url", "period", "material", "position", "voice_name", "audio_duration", "is_active", "created_at", "updated_at")
    VALUES
      ('i1111111-1111-1111-1111-111111111111', v_space_id, v_zone2_id, 'ND-001', 'https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?q=80&w=800&auto=format&fit=crop', 'Năm 1871 (Tự Đức 24)', 'Bản khắc mộc, giấy dó', 1, 'Duy Phương (Miền Trung)', 95, true, NOW(), NOW()),
      ('i2222222-2222-2222-2222-222222222222', v_space_id, v_zone1_id, 'ND-002', 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?q=80&w=800&auto=format&fit=crop', 'Thế kỷ XVIII', 'Đá sa thạch xanh, chạm rồng', 2, 'Ngọc Huyền (Hà Nội)', 80, true, NOW(), NOW()),
      ('i3333333-3333-3333-3333-333333333333', v_space_id, v_zone1_id, 'ND-003', 'https://images.unsplash.com/photo-1583485088034-697b5bc54ccd?q=80&w=800&auto=format&fit=crop', 'Triều Lê - Trịnh', 'Lông chồn, cán tre ngà', 3, 'Duy Phương (Miền Trung)', 65, true, NOW(), NOW()),
      ('i4444444-4444-4444-4444-444444444444', v_space_id, v_zone2_id, 'ND-004', 'https://images.unsplash.com/photo-1544816155-12df9643f363?q=80&w=800&auto=format&fit=crop', 'Năm 1884', 'Gỗ thị, chạm khắc thủ công', 4, 'Mai Phương (Hà Nội)', 110, true, NOW(), NOW())
    ON CONFLICT ("code") DO NOTHING;

    INSERT INTO "Exhibit_Item_Translation" ("id", "item_id", "language_code", "name", "summary", "content_text", "created_at", "updated_at")
    VALUES
      (gen_random_uuid(), 'i1111111-1111-1111-1111-111111111111', 'vi', 'Bản Kiều Liễu Văn Đường cổ (1871)', 'Bản in Truyện Kiều cổ quý hiếm thời vua Tự Đức', 'Đây là một trong những bản in khắc gỗ Truyện Kiều cổ xưa và hoàn chỉnh nhất còn lưu giữ được tại Việt Nam. Bản khắc được thực hiện tại phường Hàng Gai, Hà Nội vào năm Tự Đức thứ 24 (1871), lưu giữ nguyên vẹn 3.254 câu thơ lục bát nguyên bản của Cụ Nguyễn Du.', NOW(), NOW()),
      (gen_random_uuid(), 'i2222222-2222-2222-2222-222222222222', 'vi', 'Nghiên mực chạm rồng thời Lê', 'Nghiên mực của dòng họ Nguyễn Tiên Điền', 'Nghiên mực được chế tác từ đá sa thạch tự nhiên, viền chạm khắc hình lưỡng long chầu nguyệt tinh xảo. Đây là vật dụng thư phòng truyền đời của quan Tể tướng Xuân Quận công Nguyễn Nghiễm (thân phụ Đại thi hào Nguyễn Du), từng theo Nguyễn Du qua nhiều năm tháng đèn sách.', NOW(), NOW()),
      (gen_random_uuid(), 'i3333333-3333-3333-3333-333333333333', 'vi', 'Cây bút lông quan Thượng thư', 'Bút lông ngà khảm xà cừ', 'Chiếc bút lông có phần cán làm bằng tre ngà già, khảm hoa văn cúc đại đóa bằng xà cừ biển Cửa Sót. Đầu bút được bó bằng lông chồn núi Hồng Lĩnh, tượng trưng cho nét chữ thanh tao và cốt cách kiên định của người nho sĩ Hà Tĩnh.', NOW(), NOW()),
      (gen_random_uuid(), 'i4444444-4444-4444-4444-444444444444', 'vi', 'Mộc bản khắc thơ chữ Hán Nguyễn Du', 'Bản khắc mộc gỗ thị thế kỷ XIX', 'Mộc bản gồm 4 mặt khắc tinh xảo bài thơ chữ Hán trích trong tập Thanh Hiên thi tập. Chất liệu gỗ thị dẻo dai giúp các nét chữ chân phương vẫn sắc sảo qua hơn 140 năm biến thiên của lịch sử.', NOW(), NOW())
    ON CONFLICT ("item_id", "language_code") DO NOTHING;
  END IF;
END $$;
