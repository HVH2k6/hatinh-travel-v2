-- =============================================
-- SEED SCRIPT FOR HATINH TRAVEL
-- 1. Roles (Admin, Seller, User)
-- 2. Wards (69 Xã / Phường Tỉnh Hà Tĩnh)
-- =============================================

-- 1. SEED ROLES
INSERT INTO "Role" ("id", "name", "description", "createdAt", "updatedAt")
VALUES 
  (gen_random_uuid(), 'Admin', 'Quản trị viên toàn hệ thống', NOW(), NOW()),
  (gen_random_uuid(), 'Seller', 'Người bán / Đối tác quản lý gian hàng', NOW(), NOW()),
  (gen_random_uuid(), 'User', 'Người dùng thông thường', NOW(), NOW())
ON CONFLICT ("id") DO NOTHING;

-- 2. SEED WARDS
INSERT INTO "Ward" ("code", "name", "district_name", "created_at")
VALUES
  (18073, 'Phường Thành Sen', 'Thành phố Hà Tĩnh', NOW()),
  (18100, 'Phường Trần Phú', 'Thành phố Hà Tĩnh', NOW()),
  (18115, 'Phường Bắc Hồng Lĩnh', 'Thị xã Hồng Lĩnh', NOW()),
  (18118, 'Phường Nam Hồng Lĩnh', 'Thị xã Hồng Lĩnh', NOW()),
  (18133, 'Xã Hương Sơn', 'Huyện Hương Sơn', NOW()),
  (18160, 'Xã Sơn Hồng', 'Huyện Hương Sơn', NOW()),
  (18163, 'Xã Sơn Tiến', 'Huyện Hương Sơn', NOW()),
  (18172, 'Xã Sơn Tây', 'Huyện Hương Sơn', NOW()),
  (18184, 'Xã Sơn Giang', 'Huyện Hương Sơn', NOW()),
  (18196, 'Xã Sơn Kim 1', 'Huyện Hương Sơn', NOW()),
  (18199, 'Xã Sơn Kim 2', 'Huyện Hương Sơn', NOW()),
  (18202, 'Xã Tứ Mỹ', 'Huyện Hương Sơn', NOW()),
  (18223, 'Xã Kim Hoa', 'Huyện Hương Sơn', NOW()),
  (18229, 'Xã Đức Thọ', 'Huyện Đức Thọ', NOW()),
  (18244, 'Xã Đức Minh', 'Huyện Đức Thọ', NOW()),
  (18262, 'Xã Đức Quang', 'Huyện Đức Thọ', NOW()),
  (18277, 'Xã Đức Thịnh', 'Huyện Đức Thọ', NOW()),
  (18304, 'Xã Đức Đồng', 'Huyện Đức Thọ', NOW()),
  (18313, 'Xã Vũ Quang', 'Huyện Vũ Quang', NOW()),
  (18322, 'Xã Mai Hoa', 'Huyện Đức Thọ', NOW()),
  (18328, 'Xã Thượng Đức', 'Huyện Đức Thọ', NOW()),
  (18352, 'Xã Nghi Xuân', 'Huyện Nghi Xuân', NOW()),
  (18364, 'Xã Đan Hải', 'Huyện Nghi Xuân', NOW()),
  (18373, 'Xã Tiên Điền', 'Huyện Nghi Xuân', NOW()),
  (18394, 'Xã Cổ Đạm', 'Huyện Nghi Xuân', NOW()),
  (18406, 'Xã Can Lộc', 'Huyện Can Lộc', NOW()),
  (18409, 'Xã Hồng Lộc', 'Huyện Can Lộc', NOW()),
  (18418, 'Xã Tùng Lộc', 'Huyện Can Lộc', NOW()),
  (18436, 'Xã Trường Lưu', 'Huyện Can Lộc', NOW()),
  (18466, 'Xã Gia Hanh', 'Huyện Can Lộc', NOW()),
  (18481, 'Xã Xuân Lộc', 'Huyện Can Lộc', NOW()),
  (18484, 'Xã Đồng Lộc', 'Huyện Can Lộc', NOW()),
  (18496, 'Xã Hương Khê', 'Huyện Hương Khê', NOW()),
  (18502, 'Xã Hà Linh', 'Huyện Hương Khê', NOW()),
  (18523, 'Xã Hương Bình', 'Huyện Hương Khê', NOW()),
  (18532, 'Xã Hương Phố', 'Huyện Hương Khê', NOW()),
  (18544, 'Xã Hương Xuân', 'Huyện Hương Khê', NOW()),
  (18547, 'Xã Phúc Trạch', 'Huyện Hương Khê', NOW()),
  (18550, 'Xã Hương Đô', 'Huyện Hương Khê', NOW()),
  (18562, 'Xã Thạch Hà', 'Huyện Thạch Hà', NOW()),
  (18568, 'Xã Lộc Hà', 'Huyện Lộc Hà', NOW()),
  (18583, 'Xã Mai Phụ', 'Huyện Lộc Hà', NOW()),
  (18586, 'Xã Đông Kinh', 'Huyện Thạch Hà', NOW()),
  (18601, 'Xã Việt Xuyên', 'Huyện Thạch Hà', NOW()),
  (18604, 'Xã Thạch Khê', 'Huyện Thạch Hà', NOW()),
  (18619, 'Xã Đồng Tiến', 'Huyện Thạch Hà', NOW()),
  (18628, 'Xã Thạch Lạc', 'Huyện Thạch Hà', NOW()),
  (18634, 'Xã Toàn Lưu', 'Huyện Thạch Hà', NOW()),
  (18652, 'Phường Hà Huy Tập', 'Thành phố Hà Tĩnh', NOW()),
  (18667, 'Xã Thạch Xuân', 'Huyện Thạch Hà', NOW()),
  (18673, 'Xã Cẩm Xuyên', 'Huyện Cẩm Xuyên', NOW()),
  (18676, 'Xã Thiên Cầm', 'Huyện Cẩm Xuyên', NOW()),
  (18682, 'Xã Yên Hòa', 'Huyện Cẩm Xuyên', NOW()),
  (18685, 'Xã Cẩm Bình', 'Huyện Cẩm Xuyên', NOW()),
  (18736, 'Xã Cẩm Hưng', 'Huyện Cẩm Xuyên', NOW()),
  (18739, 'Xã Cẩm Duệ', 'Huyện Cẩm Xuyên', NOW()),
  (18742, 'Xã Cẩm Trung', 'Huyện Cẩm Xuyên', NOW()),
  (18748, 'Xã Cẩm Lạc', 'Huyện Cẩm Xuyên', NOW()),
  (18754, 'Phường Sông Trí', 'Thị xã Kỳ Anh', NOW()),
  (18766, 'Xã Kỳ Xuân', 'Huyện Kỳ Anh', NOW()),
  (18775, 'Xã Kỳ Anh', 'Huyện Kỳ Anh', NOW()),
  (18781, 'Phường Hải Ninh', 'Thị xã Kỳ Anh', NOW()),
  (18787, 'Xã Kỳ Văn', 'Huyện Kỳ Anh', NOW()),
  (18790, 'Xã Kỳ Khang', 'Huyện Kỳ Anh', NOW()),
  (18814, 'Xã Kỳ Hoa', 'Thị xã Kỳ Anh', NOW()),
  (18823, 'Phường Vũng Áng', 'Thị xã Kỳ Anh', NOW()),
  (18832, 'Phường Hoành Sơn', 'Thị xã Kỳ Anh', NOW()),
  (18838, 'Xã Kỳ Lạc', 'Huyện Kỳ Anh', NOW()),
  (18844, 'Xã Kỳ Thượng', 'Huyện Kỳ Anh', NOW())
ON CONFLICT ("code") DO UPDATE 
SET 
  "name" = EXCLUDED."name",
  "district_name" = EXCLUDED."district_name";
