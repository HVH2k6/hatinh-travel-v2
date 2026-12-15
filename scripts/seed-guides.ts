/**
 * Tạo hồ sơ hướng dẫn viên từ "DANH SÁCH HDV" (họ tên, SĐT, năm sinh, giới tính, loại thẻ, năm kinh nghiệm).
 * Các mục danh sách không có (ngôn ngữ, khu vực, chuyên môn, giới thiệu, giá) là dữ liệu điền tạm, admin sửa sau.
 * Không bịa số thẻ HDV (card_number = null) và không bịa đánh giá.
 *
 *   npx tsx --env-file=.env scripts/seed-guides.ts           # chạy thử
 *   npx tsx --env-file=.env scripts/seed-guides.ts --apply   # ghi thật
 *
 * Mỗi HDV có 1 tài khoản (Supabase Auth + User, role Seller) với email tạm @hatinh.test và mật khẩu ngẫu nhiên:
 * admin đổi email / mật khẩu trong dashboard khi bàn giao cho HDV. Chạy lại an toàn: bỏ qua SĐT đã có hồ sơ.
 */
import { randomBytes } from 'node:crypto';
import prisma from '../lib/prisma';
import { createAccountAsAdmin } from '../lib/account';
import { generateSlug } from '../lib/slug';

const APPLY = process.argv.includes('--apply');

type Guide = {
  full_name: string;
  phone: string;
  birth_year: number;
  gender: 'Nam' | 'Nữ';
  card_type: string;
  experience_years: number;
  // ---- điền tạm ----
  languages: string[];
  areas: string[];
  specialties: string[];
  daily_rate: number;
  half_day_rate: number;
  bio: string;
};

const GUIDES: Guide[] = [
  {
    full_name: 'Hồ Văn Châu',
    phone: '0948364251',
    birth_year: 1987,
    gender: 'Nam',
    card_type: 'Nội địa',
    experience_years: 15,
    languages: ['vi', 'en'],
    areas: ['TP Hà Tĩnh', 'Can Lộc', 'Nghi Xuân'],
    specialties: ['Văn hoá - Lịch sử', 'Tâm linh'],
    daily_rate: 1000000,
    half_day_rate: 600000,
    bio: 'Hướng dẫn viên du lịch nội địa với 15 năm kinh nghiệm, chuyên các tuyến di tích lịch sử và tâm linh Hà Tĩnh như Ngã ba Đồng Lộc, chùa Hương Tích, khu lưu niệm Nguyễn Du.',
  },
  {
    full_name: 'Hoàng Trọng Thái',
    phone: '0985156575',
    birth_year: 1986,
    gender: 'Nam',
    card_type: 'Nội địa',
    experience_years: 10,
    languages: ['vi'],
    areas: ['Hương Sơn', 'Vũ Quang', 'Hương Khê'],
    specialties: ['Du lịch sinh thái', 'Trekking - Khám phá'],
    daily_rate: 900000,
    half_day_rate: 500000,
    bio: 'Hơn 10 năm dẫn đoàn khám phá vùng núi phía tây Hà Tĩnh: suối nước nóng Sơn Kim, Vườn quốc gia Vũ Quang, thác Vũ Môn. Am hiểu văn hoá và ẩm thực địa phương.',
  },
  {
    full_name: 'Quách Trọng Đức',
    phone: '0973723459',
    birth_year: 1991,
    gender: 'Nam',
    card_type: 'Nội địa',
    experience_years: 10,
    languages: ['vi', 'en'],
    areas: ['Thạch Hà', 'Lộc Hà', 'TP Hà Tĩnh'],
    specialties: ['Du lịch biển', 'Ẩm thực'],
    daily_rate: 900000,
    half_day_rate: 500000,
    bio: '10 năm kinh nghiệm dẫn tour biển và ẩm thực Hà Tĩnh: biển Thạch Hải, Lộc Hà, các làng nghề và chợ hải sản. Nhiệt tình, chu đáo với đoàn gia đình.',
  },
  {
    full_name: 'Phan Tiến Khương',
    phone: '0947929527',
    birth_year: 1993,
    gender: 'Nam',
    card_type: 'Nội địa',
    experience_years: 8,
    languages: ['vi'],
    areas: ['Kỳ Anh', 'Cẩm Xuyên', 'Thiên Cầm'],
    specialties: ['Du lịch biển', 'Văn hoá - Lịch sử'],
    daily_rate: 800000,
    half_day_rate: 450000,
    bio: '8 năm dẫn đoàn tại khu vực phía nam Hà Tĩnh: biển Thiên Cầm, đèo Ngang, Kỳ Anh. Thông thạo các điểm check-in và lịch trình nghỉ dưỡng ngắn ngày.',
  },
  {
    full_name: 'Nguyễn Trần Kiên',
    phone: '0944911043',
    birth_year: 1984,
    gender: 'Nam',
    card_type: 'Nội địa',
    experience_years: 15,
    languages: ['vi', 'en'],
    areas: ['Nghi Xuân', 'Hồng Lĩnh', 'Đức Thọ'],
    specialties: ['Văn hoá - Lịch sử', 'Ca trù - Ví giặm'],
    daily_rate: 1000000,
    half_day_rate: 600000,
    bio: '15 năm kinh nghiệm, chuyên tuyến văn hoá xứ Nghệ - Tĩnh: quê hương Nguyễn Du, núi Hồng Lĩnh, nhà thờ Lê Hữu Trác; có thể giới thiệu và tổ chức nghe dân ca ví giặm, ca trù.',
  },
];

async function main() {
  const role = await prisma.role.findFirst({ where: { name: 'Seller' } });
  if (!role) throw new Error('Không có role Seller');
  console.log(APPLY ? 'GHI THẬT\n' : 'CHẠY THỬ (thêm --apply để ghi)\n');

  for (const g of GUIDES) {
    const existing = await prisma.guide_Profile.findFirst({ where: { phone: g.phone } });
    if (existing) {
      console.log(`- bỏ qua ${g.full_name} (${g.phone}): đã có hồ sơ ${existing.slug}`);
      continue;
    }
    const base = generateSlug(g.full_name, 'vi');
    const slug = `${base}-${g.phone.slice(-4)}`;
    const email = `hdv.${base.replace(/-/g, '')}.${g.phone.slice(-4)}@hatinh.test`;
    console.log(`+ ${g.full_name} | ${g.phone} | sinh ${g.birth_year} | ${g.experience_years} năm | ${slug} | ${email}`);
    if (!APPLY) continue;

    const user = await createAccountAsAdmin({
      email,
      password: randomBytes(12).toString('base64url'),
      username: g.full_name,
      roleId: role.id,
      phoneNumber: g.phone,
    });
    try {
      await prisma.guide_Profile.create({
        data: {
          user_id: user.id,
          full_name: g.full_name,
          slug,
          phone: g.phone,
          email,
          card_number: null,
          card_type: g.card_type,
          languages: g.languages,
          areas: g.areas,
          specialties: g.specialties,
          bio: `${g.bio} (${g.gender}, sinh năm ${g.birth_year}.)`,
          experience_years: g.experience_years,
          daily_rate: g.daily_rate,
          half_day_rate: g.half_day_rate,
          is_verified: true,
          is_active: true,
        },
      });
      console.log('  ✓ đã tạo');
    } catch (e) {
      console.log(`  LỖI tạo hồ sơ: ${(e as Error).message}`);
    }
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
