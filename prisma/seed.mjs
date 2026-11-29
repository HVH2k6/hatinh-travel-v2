import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';

const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;
const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

const roles = [
  { name: 'Admin', description: 'Quản trị viên toàn hệ thống' },
  { name: 'Seller', description: 'Người bán / Đối tác quản lý gian hàng' },
  { name: 'User', description: 'Người dùng thông thường' },
];

const wards = [
  { code: 18073, name: 'Phường Thành Sen', district_name: 'Thành phố Hà Tĩnh' },
  { code: 18100, name: 'Phường Trần Phú', district_name: 'Thành phố Hà Tĩnh' },
  { code: 18115, name: 'Phường Bắc Hồng Lĩnh', district_name: 'Thị xã Hồng Lĩnh' },
  { code: 18118, name: 'Phường Nam Hồng Lĩnh', district_name: 'Thị xã Hồng Lĩnh' },
  { code: 18133, name: 'Xã Hương Sơn', district_name: 'Huyện Hương Sơn' },
  { code: 18160, name: 'Xã Sơn Hồng', district_name: 'Huyện Hương Sơn' },
  { code: 18163, name: 'Xã Sơn Tiến', district_name: 'Huyện Hương Sơn' },
  { code: 18172, name: 'Xã Sơn Tây', district_name: 'Huyện Hương Sơn' },
  { code: 18184, name: 'Xã Sơn Giang', district_name: 'Huyện Hương Sơn' },
  { code: 18196, name: 'Xã Sơn Kim 1', district_name: 'Huyện Hương Sơn' },
  { code: 18199, name: 'Xã Sơn Kim 2', district_name: 'Huyện Hương Sơn' },
  { code: 18202, name: 'Xã Tứ Mỹ', district_name: 'Huyện Hương Sơn' },
  { code: 18223, name: 'Xã Kim Hoa', district_name: 'Huyện Hương Sơn' },
  { code: 18229, name: 'Xã Đức Thọ', district_name: 'Huyện Đức Thọ' },
  { code: 18244, name: 'Xã Đức Minh', district_name: 'Huyện Đức Thọ' },
  { code: 18262, name: 'Xã Đức Quang', district_name: 'Huyện Đức Thọ' },
  { code: 18277, name: 'Xã Đức Thịnh', district_name: 'Huyện Đức Thọ' },
  { code: 18304, name: 'Xã Đức Đồng', district_name: 'Huyện Đức Thọ' },
  { code: 18313, name: 'Xã Vũ Quang', district_name: 'Huyện Vũ Quang' },
  { code: 18322, name: 'Xã Mai Hoa', district_name: 'Huyện Đức Thọ' },
  { code: 18328, name: 'Xã Thượng Đức', district_name: 'Huyện Đức Thọ' },
  { code: 18352, name: 'Xã Nghi Xuân', district_name: 'Huyện Nghi Xuân' },
  { code: 18364, name: 'Xã Đan Hải', district_name: 'Huyện Nghi Xuân' },
  { code: 18373, name: 'Xã Tiên Điền', district_name: 'Huyện Nghi Xuân' },
  { code: 18394, name: 'Xã Cổ Đạm', district_name: 'Huyện Nghi Xuân' },
  { code: 18406, name: 'Xã Can Lộc', district_name: 'Huyện Can Lộc' },
  { code: 18409, name: 'Xã Hồng Lộc', district_name: 'Huyện Can Lộc' },
  { code: 18418, name: 'Xã Tùng Lộc', district_name: 'Huyện Can Lộc' },
  { code: 18436, name: 'Xã Trường Lưu', district_name: 'Huyện Can Lộc' },
  { code: 18466, name: 'Xã Gia Hanh', district_name: 'Huyện Can Lộc' },
  { code: 18481, name: 'Xã Xuân Lộc', district_name: 'Huyện Can Lộc' },
  { code: 18484, name: 'Xã Đồng Lộc', district_name: 'Huyện Can Lộc' },
  { code: 18496, name: 'Xã Hương Khê', district_name: 'Huyện Hương Khê' },
  { code: 18502, name: 'Xã Hà Linh', district_name: 'Huyện Hương Khê' },
  { code: 18523, name: 'Xã Hương Bình', district_name: 'Huyện Hương Khê' },
  { code: 18532, name: 'Xã Hương Phố', district_name: 'Huyện Hương Khê' },
  { code: 18544, name: 'Xã Hương Xuân', district_name: 'Huyện Hương Khê' },
  { code: 18547, name: 'Xã Phúc Trạch', district_name: 'Huyện Hương Khê' },
  { code: 18550, name: 'Xã Hương Đô', district_name: 'Huyện Hương Khê' },
  { code: 18562, name: 'Xã Thạch Hà', district_name: 'Huyện Thạch Hà' },
  { code: 18568, name: 'Xã Lộc Hà', district_name: 'Huyện Lộc Hà' },
  { code: 18583, name: 'Xã Mai Phụ', district_name: 'Huyện Lộc Hà' },
  { code: 18586, name: 'Xã Đông Kinh', district_name: 'Huyện Thạch Hà' },
  { code: 18601, name: 'Xã Việt Xuyên', district_name: 'Huyện Thạch Hà' },
  { code: 18604, name: 'Xã Thạch Khê', district_name: 'Huyện Thạch Hà' },
  { code: 18619, name: 'Xã Đồng Tiến', district_name: 'Huyện Thạch Hà' },
  { code: 18628, name: 'Xã Thạch Lạc', district_name: 'Huyện Thạch Hà' },
  { code: 18634, name: 'Xã Toàn Lưu', district_name: 'Huyện Thạch Hà' },
  { code: 18652, name: 'Phường Hà Huy Tập', district_name: 'Thành phố Hà Tĩnh' },
  { code: 18667, name: 'Xã Thạch Xuân', district_name: 'Huyện Thạch Hà' },
  { code: 18673, name: 'Xã Cẩm Xuyên', district_name: 'Huyện Cẩm Xuyên' },
  { code: 18676, name: 'Xã Thiên Cầm', district_name: 'Huyện Cẩm Xuyên' },
  { code: 18682, name: 'Xã Yên Hòa', district_name: 'Huyện Cẩm Xuyên' },
  { code: 18685, name: 'Xã Cẩm Bình', district_name: 'Huyện Cẩm Xuyên' },
  { code: 18736, name: 'Xã Cẩm Hưng', district_name: 'Huyện Cẩm Xuyên' },
  { code: 18739, name: 'Xã Cẩm Duệ', district_name: 'Huyện Cẩm Xuyên' },
  { code: 18742, name: 'Xã Cẩm Trung', district_name: 'Huyện Cẩm Xuyên' },
  { code: 18748, name: 'Xã Cẩm Lạc', district_name: 'Huyện Cẩm Xuyên' },
  { code: 18754, name: 'Phường Sông Trí', district_name: 'Thị xã Kỳ Anh' },
  { code: 18766, name: 'Xã Kỳ Xuân', district_name: 'Huyện Kỳ Anh' },
  { code: 18775, name: 'Xã Kỳ Anh', district_name: 'Huyện Kỳ Anh' },
  { code: 18781, name: 'Phường Hải Ninh', district_name: 'Thị xã Kỳ Anh' },
  { code: 18787, name: 'Xã Kỳ Văn', district_name: 'Huyện Kỳ Anh' },
  { code: 18790, name: 'Xã Kỳ Khang', district_name: 'Huyện Kỳ Anh' },
  { code: 18814, name: 'Xã Kỳ Hoa', district_name: 'Thị xã Kỳ Anh' },
  { code: 18823, name: 'Phường Vũng Áng', district_name: 'Thị xã Kỳ Anh' },
  { code: 18832, name: 'Phường Hoành Sơn', district_name: 'Thị xã Kỳ Anh' },
  { code: 18838, name: 'Xã Kỳ Lạc', district_name: 'Huyện Kỳ Anh' },
  { code: 18844, name: 'Xã Kỳ Thượng', district_name: 'Huyện Kỳ Anh' },
];

async function main() {
  console.log('--- Đang bắt đầu seed dữ liệu ---');

  // 1. Seed Roles
  console.log('1. Đang seed Roles...');
  for (const role of roles) {
    const existing = await prisma.role.findFirst({
      where: { name: role.name },
    });
    if (!existing) {
      await prisma.role.create({
        data: role,
      });
      console.log(` + Tạo role: ${role.name}`);
    } else {
      console.log(` = Đã tồn tại role: ${role.name}`);
    }
  }

  // 2. Seed Wards
  console.log('\n2. Đang seed Wards (Xã/Phường Hà Tĩnh)...');
  for (const ward of wards) {
    await prisma.ward.upsert({
      where: { code: ward.code },
      update: {
        name: ward.name,
        district_name: ward.district_name,
      },
      create: {
        code: ward.code,
        name: ward.name,
        district_name: ward.district_name,
      },
    });
  }
  console.log(` + Đã upsert thành công ${wards.length} Xã/Phường!`);

  console.log('\n--- Seed dữ liệu hoàn tất! ---');
}

main()
  .catch((e) => {
    console.error('Lỗi khi seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
