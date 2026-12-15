/**
 * Seed dữ liệu du lịch Hà Tĩnh (vi / en / ru / ko):
 * địa điểm, văn hoá - nghệ thuật, đặc sản, chợ (shop + sản phẩm), lễ hội, dịch vụ.
 *
 * Chạy:  npx tsx --env-file=.env scripts/seed-hatinh.ts
 * Chạy lại an toàn: mục nào đã có (theo slug tiếng Việt / email) sẽ bỏ qua.
 * Mật khẩu mọi tài khoản tạo mới: 1234567
 */
import prisma from '../lib/prisma';
import { createAccountAsAdmin } from '../lib/account';
import { generateSlug } from '../lib/slug';

const LANGS = ['vi', 'en', 'ru', 'ko'] as const;
type Lang = (typeof LANGS)[number];
type ML = Record<Lang, string>;
const PASSWORD = '1234567';

// ---------------------------------------------------------------------------
// Ảnh: ưu tiên ảnh thật trên Wikimedia Commons; ảnh nào không tải được sẽ thay bằng ảnh dự phòng
// ---------------------------------------------------------------------------
const W = {
  dongLoc: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/84/Nga_Ba_Dong_Loc.jpg/1280px-Nga_Ba_Dong_Loc.jpg',
  dongLocIncense:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/74/Lighting_incense_at_the_Dong_Loc_Junction_memorial.jpg/1280px-Lighting_incense_at_the_Dong_Loc_Junction_memorial.jpg',
  huongTich:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/31/Ch%C3%B9a_H%C6%B0%C6%A1ng_T%C3%ADch_H%C3%A0_T%C4%A9nh_N%C6%A1i_C%C3%B4ng_Ch%C3%BAa_Di%E1%BB%87u_Thi%E1%BB%87n_H%C3%B3a_Ph%E1%BA%ADt.jpg/1280px-Ch%C3%B9a_H%C6%B0%C6%A1ng_T%C3%ADch_H%C3%A0_T%C4%A9nh_N%C6%A1i_C%C3%B4ng_Ch%C3%BAa_Di%E1%BB%87u_Thi%E1%BB%87n_H%C3%B3a_Ph%E1%BA%ADt.jpg',
  huongTich2: 'https://upload.wikimedia.org/wikipedia/commons/b/ba/Ch%C3%B9a_H%C6%B0%C6%A1ng_T%C3%ADch_1%2C_Can_L%E1%BB%99c%2C_H%C3%A0_T%C4%A9nh.JPG',
  huongTich3: 'https://upload.wikimedia.org/wikipedia/commons/f/f9/Ch%C3%B9a_H%C6%B0%C6%A1ng_T%C3%ADch%2C_H%C3%A0_T%C4%A9nh.JPG',
  huongTichPath:
    'https://upload.wikimedia.org/wikipedia/commons/6/6d/%C4%90%C6%B0%E1%BB%9Dng_l%C3%AAn_ch%C3%B9a_H%C6%B0%C6%A1ng_T%C3%ADch_2%2C_H%C3%A0_T%C4%A9nh.JPG',
  thanhCo:
    'https://upload.wikimedia.org/wikipedia/commons/f/f5/Kh%C3%B4ng_%E1%BA%A3nh_th%C3%A0nh_c%E1%BB%95_H%C3%A0_T%C4%A9nh_nh%C6%B0ng_n%C4%83m_1930-1935.jpg',
  thanhCoPlan: 'https://upload.wikimedia.org/wikipedia/commons/6/68/B%E1%BA%A3n_v%E1%BA%BD_th%C3%A0nh_H%C3%A0_T%C4%A9nh_01.jpg',
  haTinhScenery:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2b/H%C3%A0_T%C4%A9nh_Province_scenery.jpg/1280px-H%C3%A0_T%C4%A9nh_Province_scenery.jpg',
  songLamNghiXuan:
    'https://upload.wikimedia.org/wikipedia/commons/a/a2/S%C3%B4ng_Lam%2C_%C4%91o%E1%BA%A1n_qua_Nghi_Xu%C3%A2n%2C_H%C3%A0_T%C4%A9nh.JPG',
  nghiXuanTown: 'https://upload.wikimedia.org/wikipedia/commons/5/53/Th%E1%BB%8B_tr%E1%BA%A5n_Nghi_Xu%C3%A2n%2C_H%C3%A0_T%C4%A9nh.JPG',
  vuQuangRiver:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4a/S%C3%B4ng_Ng%C3%A0n_S%C3%A2u%2C_%C4%91o%E1%BA%A1n_qua_V%C5%A9_Quang%2C_H%C3%A0_T%C4%A9nh.JPG/1280px-S%C3%B4ng_Ng%C3%A0n_S%C3%A2u%2C_%C4%91o%E1%BA%A1n_qua_V%C5%A9_Quang%2C_H%C3%A0_T%C4%A9nh.JPG',
  huongSon: 'https://upload.wikimedia.org/wikipedia/commons/b/b1/T%C3%A2y_S%C6%A1n%2C_H%C6%B0%C6%A1ng_S%C6%A1n%2C_H%C3%A0_T%C4%A9nh%2C_Vi%E1%BB%87t_Nam.jpg',
  huongKhe: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c6/Huong_Khe_Town.jpg/1280px-Huong_Khe_Town.jpg',
  caTru: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f3/Ca_tr%C3%B9_performance.jpg/1280px-Ca_tr%C3%B9_performance.jpg',
  caTru2: 'https://upload.wikimedia.org/wikipedia/commons/1/1d/Ca_tr%C3%B9_2.jpg',
};
const U = (id: string) => `https://images.unsplash.com/${id}?q=80&w=1200&auto=format&fit=crop`;
const S = {
  beach: U('photo-1507525428034-b723cf961d3e'),
  forest: U('photo-1441974231531-c6227db76b6e'),
  lake: U('photo-1501785888041-af3ef285b470'),
  mountain: U('photo-1506905925346-21bda4d32df4'),
  resortPool: U('photo-1540541338287-41700207dee6'),
  hotel: U('photo-1566073771259-6a8506099945'),
  room: U('photo-1505691938895-1758d7feb511'),
  food: U('photo-1504674900247-0877df9cc836'),
  seafood: U('photo-1615141982883-c7ad0e69fd62'),
  citrus: U('photo-1557800636-894a64c1696f'),
  candy: U('photo-1599599810769-bcde5a160d32'),
  squid: U('photo-1599084993091-1cb5c0721cc6'),
  motorbike: U('photo-1558981806-ec527fa84c39'),
  car: U('photo-1449965408869-eaa3f722e40d'),
  temple: U('photo-1528181304800-259b08848526'),
  heritage: U('photo-1555400038-63f5ba517a47'),
  hospital: U('photo-1519494026892-80bbd2d6fd0d'),
  kayak: U('photo-1526188717906-ab4a2f949f78'),
};
const FALLBACK = W.haTinhScenery;
const FALLBACK_FOOD = S.food;

const okCache = new Map<string, boolean>();
async function urlOk(url: string): Promise<boolean> {
  if (okCache.has(url)) return okCache.get(url)!;
  let ok = false;
  try {
    const res = await fetch(url, { method: 'GET', headers: { 'User-Agent': 'hatinh-seed/1.0', Range: 'bytes=0-1023' } });
    ok = res.ok && (res.headers.get('content-type') || '').startsWith('image/');
    await res.body?.cancel();
  } catch {
    ok = false;
  }
  okCache.set(url, ok);
  return ok;
}
/** Trả về ảnh đầu tiên tải được trong danh sách, cuối cùng là ảnh dự phòng. */
async function img(...candidates: string[]): Promise<string> {
  for (const c of candidates) if (await urlOk(c)) return c;
  console.warn(`  ! ảnh không tải được, dùng ảnh dự phòng: ${candidates[0]}`);
  return (await urlOk(FALLBACK)) ? FALLBACK : candidates[0];
}
async function imgs(list: string[]): Promise<string[]> {
  const out: string[] = [];
  for (const c of list) if (await urlOk(c)) out.push(c);
  return out;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const slugs = (name: ML): ML => Object.fromEntries(LANGS.map((l) => [l, generateSlug(name[l], l)])) as ML;
const p = (...paras: string[]) => paras.map((x) => `<p>${x}</p>`).join('');
/** Giờ địa phương (UTC+7) → giá trị cột TIME (lưu theo UTC như dữ liệu hiện có). */
const localTime = (h: number, m = 0) => new Date(Date.UTC(1970, 0, 1, h - 7, m));

async function fixKoreanLanguageCode() {
  const upper = await prisma.language.findUnique({ where: { code: 'Ko' } });
  if (!upper) return;
  console.log('• Chuẩn hoá mã ngôn ngữ Ko → ko');
  await prisma.$transaction(async (tx) => {
    const lower = await tx.language.findUnique({ where: { code: 'ko' } });
    if (!lower) {
      await tx.language.create({
        data: { code: 'ko', name: upper.name, flag_icon: upper.flag_icon, is_active: upper.is_active, created_at: upper.created_at },
      });
    }
    const where = { language_code: 'Ko' };
    const data = { language_code: 'ko' };
    await tx.category_Translation.updateMany({ where, data });
    await tx.attraction_Type_Translation.updateMany({ where, data });
    await tx.address_Translation.updateMany({ where, data });
    await tx.tourist_Attraction_Translation.updateMany({ where, data });
    await tx.shop_Translation.updateMany({ where, data });
    await tx.unit_Translation.updateMany({ where, data });
    await tx.product_Translation.updateMany({ where, data });
    await tx.local_Specialty_Translation.updateMany({ where, data });
    await tx.cultural_Art_Translation.updateMany({ where, data });
    await tx.blog_Translation.updateMany({ where, data });
    await tx.blog_Category_Translation.updateMany({ where, data });
    await tx.event_Translation.updateMany({ where, data });
    await tx.exhibit_Space_Translation.updateMany({ where, data });
    await tx.exhibit_Zone_Translation.updateMany({ where, data });
    await tx.exhibit_Item_Translation.updateMany({ where, data });
    await tx.service_Provider_Translation.updateMany({ where, data });
    await tx.audio_Guide.updateMany({ where, data });
    await tx.language.delete({ where: { code: 'Ko' } });
  }, { timeout: 60000, maxWait: 20000 });
}

async function ensureCategory(name: ML, image?: string) {
  const found = await prisma.category_Translation.findFirst({ where: { language_code: 'vi', name: name.vi } });
  if (found) return found.category_id;
  const s = slugs(name);
  const c = await prisma.category.create({
    data: { image, translations: { create: LANGS.map((l) => ({ language_code: l, name: name[l], slug: s[l] })) } },
  });
  console.log(`• Danh mục: ${name.vi}`);
  return c.id;
}

async function typeId(viName: string) {
  const t = await prisma.attraction_Type_Translation.findFirst({ where: { language_code: 'vi', name: viName } });
  if (!t) throw new Error(`Không thấy loại hình "${viName}"`);
  return t.type_id;
}

async function ensureUnit(code: string, name: ML) {
  const u = await prisma.unit.findUnique({ where: { code } });
  if (u) return u.id;
  const created = await prisma.unit.create({
    data: { code, translations: { create: LANGS.map((l) => ({ language_code: l, name: name[l] })) } },
  });
  return created.id;
}

async function createAddress(a: { ward: number; detail: ML; lat?: number; lng?: number }) {
  const map_url = a.lat && a.lng ? `https://www.google.com/maps?q=${a.lat},${a.lng}` : null;
  const addr = await prisma.address.create({
    data: {
      ward_code: a.ward,
      detail: a.detail.vi,
      latitude: a.lat ?? null,
      longitude: a.lng ?? null,
      map_url,
      translations: { create: LANGS.map((l) => ({ language_code: l, detail: a.detail[l] })) },
    },
  });
  return addr.id;
}

async function ensureUser(email: string, username: string, roleName: string, phone: string, description?: string) {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return existing.id;
  const role = await prisma.role.findFirst({ where: { name: roleName } });
  // Tạo qua Supabase Auth (để đăng nhập được) + User cùng id. Cần SUPABASE_SERVICE_ROLE_KEY trong .env
  const user = await createAccountAsAdmin({
    email,
    username,
    password: PASSWORD,
    roleId: role?.id,
    phoneNumber: phone,
    description,
  });
  console.log(`• Tài khoản: ${email} (${roleName})`);
  return user.id;
}

// ---------------------------------------------------------------------------
// 1. Tiện ích địa điểm
// ---------------------------------------------------------------------------
const AMENITIES: { code: string; icon: string; name: ML }[] = [
  { code: 'parking', icon: 'car', name: { vi: 'Bãi đỗ xe', en: 'Parking', ru: 'Парковка', ko: '주차장' } },
  { code: 'toilet', icon: 'bath', name: { vi: 'Nhà vệ sinh', en: 'Restrooms', ru: 'Туалеты', ko: '화장실' } },
  { code: 'restaurant', icon: 'utensils', name: { vi: 'Nhà hàng, quán ăn', en: 'Restaurants', ru: 'Рестораны', ko: '식당' } },
  { code: 'guide', icon: 'users', name: { vi: 'Thuyết minh viên', en: 'Tour guide', ru: 'Экскурсовод', ko: '해설사' } },
  { code: 'souvenir', icon: 'gift', name: { vi: 'Quầy lưu niệm', en: 'Souvenir shop', ru: 'Сувенирная лавка', ko: '기념품 가게' } },
  { code: 'camping', icon: 'tent', name: { vi: 'Khu cắm trại', en: 'Camping area', ru: 'Кемпинг', ko: '캠핑장' } },
  { code: 'wifi', icon: 'wifi', name: { vi: 'Wi-Fi', en: 'Wi-Fi', ru: 'Wi-Fi', ko: '와이파이' } },
  { code: 'cable_car', icon: 'cable-car', name: { vi: 'Cáp treo', en: 'Cable car', ru: 'Канатная дорога', ko: '케이블카' } },
];

async function seedAmenities() {
  const ids: Record<string, string> = {};
  for (const [i, a] of AMENITIES.entries()) {
    const row = await prisma.amenity.upsert({
      where: { code: a.code },
      update: {},
      create: { code: a.code, icon: a.icon, name: a.name, position: i },
    });
    ids[a.code] = row.id;
  }
  return ids;
}

// ---------------------------------------------------------------------------
// 2. Địa điểm du lịch
// ---------------------------------------------------------------------------
type AttractionSeed = {
  key: string;
  type: string;
  name: ML;
  description: ML;
  address: { ward: number; detail: ML; lat: number; lng: number };
  images: string[];
  open?: [number, number];
  close?: [number, number];
  min: number;
  max: number;
  featured?: boolean;
  best_months: number[];
  amenities: string[];
  tickets?: { label: ML; price: number; note?: ML }[];
};

const ATTRACTIONS: AttractionSeed[] = [
  {
    key: 'nguyen-du',
    type: 'Lịch sử',
    name: {
      vi: 'Khu lưu niệm Đại thi hào Nguyễn Du',
      en: 'Nguyen Du Memorial Site',
      ru: 'Мемориальный комплекс великого поэта Нгуен Зу',
      ko: '대시호 응우옌주 기념관',
    },
    description: {
      vi: p(
        'Khu lưu niệm Đại thi hào Nguyễn Du nằm tại quê hương Tiên Điền, huyện Nghi Xuân – nơi gắn với dòng họ Nguyễn Tiên Điền danh tiếng và tác giả của kiệt tác <em>Truyện Kiều</em>. Di tích được xếp hạng Di tích quốc gia đặc biệt năm 2015.',
        'Quần thể gồm nhà tưởng niệm, nhà trưng bày các bản Truyện Kiều cổ và bản dịch ra nhiều thứ tiếng, nhà thờ đại tôn họ Nguyễn, khu mộ Nguyễn Du và vườn tượng. Đây là điểm đến không thể bỏ qua với những ai yêu văn chương Việt Nam.'
      ),
      en: p(
        'The Nguyen Du Memorial Site lies in Tien Dien, Nghi Xuan – the home village of the renowned Nguyen Tien Dien clan and of Nguyen Du, author of the masterpiece <em>The Tale of Kieu</em>. It was recognised as a Special National Relic in 2015.',
        'The complex includes a memorial hall, an exhibition of ancient editions and translations of The Tale of Kieu into many languages, the Nguyen clan temple, Nguyen Du’s tomb and a sculpture garden.'
      ),
      ru: p(
        'Мемориальный комплекс Нгуен Зу находится в деревне Тьендьен уезда Нгихуан — на родине автора шедевра вьетнамской литературы «Повесть о Кьеу». В 2015 году комплексу присвоен статус особого национального памятника.',
        'Здесь расположены мемориальный зал, экспозиция старинных изданий «Повести о Кьеу» и её переводов на многие языки, храм рода Нгуен и могила поэта.'
      ),
      ko: p(
        '응우옌주 기념관은 베트남 문학의 걸작 《쭈옌끼에우》의 저자 응우옌주의 고향인 응이쑤언현 띠엔디엔에 있습니다. 2015년 국가 특별 유적으로 지정되었습니다.',
        '기념관, 여러 언어로 번역된 쭈옌끼에우 고판본 전시관, 응우옌 가문 사당, 응우옌주의 묘소와 조각 정원으로 구성되어 있습니다.'
      ),
    },
    address: {
      ward: 18373,
      detail: {
        vi: 'Thôn Tiên Điền, xã Tiên Điền, Nghi Xuân, Hà Tĩnh',
        en: 'Tien Dien village, Tien Dien commune, Nghi Xuan, Ha Tinh',
        ru: 'Деревня Тьендьен, уезд Нгихуан, провинция Хатинь',
        ko: '하띤성 응이쑤언현 띠엔디엔사',
      },
      lat: 18.6548,
      lng: 105.7545,
    },
    images: [S.heritage, W.songLamNghiXuan, W.nghiXuanTown],
    open: [7, 0],
    close: [17, 30],
    min: 0,
    max: 0,
    featured: true,
    best_months: [3, 4, 8, 9, 10],
    amenities: ['parking', 'toilet', 'guide', 'souvenir'],
    tickets: [
      {
        label: { vi: 'Vé tham quan', en: 'Admission', ru: 'Вход', ko: '입장료' },
        price: 0,
        note: { vi: 'Miễn phí', en: 'Free', ru: 'Бесплатно', ko: '무료' },
      },
    ],
  },
  {
    key: 'dong-loc',
    type: 'Lịch sử',
    name: {
      vi: 'Khu di tích Ngã ba Đồng Lộc',
      en: 'Dong Loc Junction Historical Site',
      ru: 'Исторический памятник «Перекрёсток Донглок»',
      ko: '동록 삼거리 유적지',
    },
    description: {
      vi: p(
        'Ngã ba Đồng Lộc là “tọa độ lửa” trên tuyến đường chi viện chiến trường miền Nam thời kháng chiến chống Mỹ. Ngày 24/7/1968, 10 nữ thanh niên xung phong Tiểu đội 4 đã anh dũng hy sinh khi đang làm nhiệm vụ san lấp hố bom.',
        'Khu di tích là Di tích quốc gia đặc biệt, gồm khu mộ 10 cô gái, nhà tưởng niệm, đài tưởng niệm và bảo tàng trưng bày kỷ vật. Du khách thường dâng hương, hoa và gương lược – những món quà mộc mạc dành cho các cô.'
      ),
      en: p(
        'Dong Loc Junction was a heavily bombed choke point on the supply route to the South during the American War. On 24 July 1968, ten young female volunteers of Squad 4 were killed while filling bomb craters.',
        'Now a Special National Relic, the site includes the tomb of the ten girls, a memorial hall, a monument and a museum. Visitors often leave incense, flowers, mirrors and combs as gifts for the young women.'
      ),
      ru: p(
        'Перекрёсток Донглок был одной из самых опасных точек на пути снабжения Юга во время войны. 24 июля 1968 года здесь погибли десять девушек-добровольцев, засыпавших воронки от бомб.',
        'Сегодня это особый национальный памятник: могилы десяти девушек, мемориальный зал, монумент и музей.'
      ),
      ko: p(
        '동록 삼거리는 항미 전쟁 당시 남부 전선 보급로의 핵심 지점이었습니다. 1968년 7월 24일 폭탄 구덩이를 메우던 청년 돌격대 여성 대원 10명이 이곳에서 희생되었습니다.',
        '국가 특별 유적으로 10명의 소녀 묘역, 추모관, 기념탑, 박물관이 있으며 방문객들은 향과 꽃, 거울과 빗을 바칩니다.'
      ),
    },
    address: {
      ward: 18484,
      detail: {
        vi: 'Xã Đồng Lộc, Can Lộc, Hà Tĩnh',
        en: 'Dong Loc commune, Can Loc, Ha Tinh',
        ru: 'Коммуна Донглок, уезд Канлок, провинция Хатинь',
        ko: '하띤성 깐록현 동록사',
      },
      lat: 18.4033,
      lng: 105.615,
    },
    images: [W.dongLoc, W.dongLocIncense],
    open: [6, 30],
    close: [18, 0],
    min: 0,
    max: 0,
    featured: true,
    best_months: [3, 4, 7, 10, 11],
    amenities: ['parking', 'toilet', 'guide', 'souvenir'],
    tickets: [
      {
        label: { vi: 'Vé tham quan', en: 'Admission', ru: 'Вход', ko: '입장료' },
        price: 0,
        note: { vi: 'Miễn phí', en: 'Free', ru: 'Бесплатно', ko: '무료' },
      },
    ],
  },
  {
    key: 'huong-tich',
    type: 'Tâm linh',
    name: {
      vi: 'Chùa Hương Tích',
      en: 'Huong Tich Pagoda',
      ru: 'Пагода Хыонгтить',
      ko: '흐엉띡 사원',
    },
    description: {
      vi: p(
        'Chùa Hương Tích nằm trên đỉnh Hương Tích thuộc dãy Hồng Lĩnh, được mệnh danh là “Hoan Châu đệ nhất danh thắng”. Theo truyền thuyết, đây là nơi công chúa Diệu Thiện tu hành và đắc đạo.',
        'Du khách có thể leo bộ theo đường núi hoặc đi cáp treo lên chùa, ngắm toàn cảnh núi Hồng và đồng bằng Can Lộc. Lễ khai hội được tổ chức vào mùng 6 tháng Giêng âm lịch hằng năm.'
      ),
      en: p(
        'Huong Tich Pagoda sits atop Huong Tich peak in the Hong Linh range and is known as “the foremost scenic spot of Hoan Chau”. Legend says Princess Dieu Thien practised Buddhism and attained enlightenment here.',
        'Visitors can hike the mountain trail or take the cable car to enjoy panoramic views of the Hong Linh mountains. The festival opens on the 6th day of the first lunar month.'
      ),
      ru: p(
        'Пагода Хыонгтить стоит на вершине горы Хыонгтить в хребте Хонглинь. По легенде, здесь достигла просветления принцесса Зьеу Тхиен.',
        'Подняться можно пешком или на канатной дороге. Праздник открывается на 6-й день первого лунного месяца.'
      ),
      ko: p(
        '흐엉띡 사원은 홍린 산맥의 흐엉띡 봉우리에 자리하며 “호안쩌우 제일의 명승지”로 불립니다. 전설에 따르면 지에우티엔 공주가 이곳에서 수행하여 득도했다고 합니다.',
        '등산로나 케이블카로 오를 수 있으며, 매년 음력 1월 6일에 개산 축제가 열립니다.'
      ),
    },
    address: {
      ward: 18406,
      detail: {
        vi: 'Núi Hồng Lĩnh, xã Thiên Lộc (cũ), Can Lộc, Hà Tĩnh',
        en: 'Hong Linh mountain, former Thien Loc commune, Can Loc, Ha Tinh',
        ru: 'Гора Хонглинь, уезд Канлок, провинция Хатинь',
        ko: '하띤성 깐록현 홍린산',
      },
      lat: 18.5292,
      lng: 105.695,
    },
    images: [W.huongTich, W.huongTich2, W.huongTich3, W.huongTichPath],
    open: [6, 0],
    close: [18, 0],
    min: 0,
    max: 250000,
    featured: true,
    best_months: [1, 2, 3],
    amenities: ['parking', 'toilet', 'restaurant', 'souvenir', 'cable_car'],
    tickets: [
      {
        label: { vi: 'Vé cáp treo khứ hồi (người lớn)', en: 'Return cable car (adult)', ru: 'Канатная дорога туда-обратно (взрослый)', ko: '왕복 케이블카 (성인)' },
        price: 250000,
        note: { vi: 'Giá tham khảo, có thể thay đổi mùa lễ hội', en: 'Reference price, may change in festival season', ru: 'Ориентировочная цена', ko: '참고 가격, 축제 기간 변동 가능' },
      },
      {
        label: { vi: 'Vé cáp treo khứ hồi (trẻ em)', en: 'Return cable car (child)', ru: 'Канатная дорога туда-обратно (ребёнок)', ko: '왕복 케이블카 (어린이)' },
        price: 150000,
        note: { vi: 'Giá tham khảo', en: 'Reference price', ru: 'Ориентировочная цена', ko: '참고 가격' },
      },
    ],
  },
  {
    key: 'xuan-thanh',
    type: 'Thiên nhiên',
    name: { vi: 'Biển Xuân Thành', en: 'Xuan Thanh Beach', ru: 'Пляж Сюантхань', ko: '쑤언타인 해변' },
    description: {
      vi: p(
        'Biển Xuân Thành thuộc huyện Nghi Xuân, cách TP Vinh khoảng 20 km, nổi tiếng với bãi cát trắng mịn trải dài, nước biển trong xanh và hàng phi lao rợp bóng.',
        'Khu vực có nhiều khu nghỉ dưỡng, nhà hàng hải sản tươi sống. Mùa đẹp nhất là từ tháng 5 đến tháng 8, buổi sáng sớm có thể ra bến xem ngư dân kéo lưới.'
      ),
      en: p(
        'Xuan Thanh Beach in Nghi Xuan district, about 20 km from Vinh city, is known for its long stretch of fine white sand, clear water and shady casuarina trees.',
        'The area has resorts and fresh seafood restaurants. The best season is May to August; early in the morning you can watch fishermen hauling their nets.'
      ),
      ru: p(
        'Пляж Сюантхань в уезде Нгихуан, примерно в 20 км от города Винь, славится белым песком, чистой водой и казуаринами.',
        'Лучшее время для отдыха — с мая по август. Здесь много курортов и ресторанов с морепродуктами.'
      ),
      ko: p(
        '응이쑤언현의 쑤언타인 해변은 빈시에서 약 20km 떨어져 있으며, 길게 뻗은 고운 백사장과 맑은 바다, 그늘진 목마황 숲으로 유명합니다.',
        '리조트와 해산물 식당이 많고, 5월부터 8월까지가 가장 좋은 시기입니다.'
      ),
    },
    address: {
      ward: 18394,
      detail: {
        vi: 'Khu du lịch biển Xuân Thành, Nghi Xuân, Hà Tĩnh',
        en: 'Xuan Thanh beach resort area, Nghi Xuan, Ha Tinh',
        ru: 'Курортная зона Сюантхань, уезд Нгихуан, Хатинь',
        ko: '하띤성 응이쑤언현 쑤언타인 해변 관광지',
      },
      lat: 18.639,
      lng: 105.821,
    },
    images: [S.beach, W.haTinhScenery],
    min: 0,
    max: 0,
    featured: true,
    best_months: [5, 6, 7, 8],
    amenities: ['parking', 'toilet', 'restaurant', 'wifi'],
  },
  {
    key: 'vu-quang',
    type: 'Thiên nhiên',
    name: { vi: 'Vườn quốc gia Vũ Quang', en: 'Vu Quang National Park', ru: 'Национальный парк Вукуанг', ko: '부꽝 국립공원' },
    description: {
      vi: p(
        'Vườn quốc gia Vũ Quang nằm ở phía Tây Hà Tĩnh, giáp biên giới Việt – Lào, rộng hơn 57.000 ha. Đây là nơi các nhà khoa học phát hiện loài sao la (1992) và mang lớn (1994) – những loài thú lớn mới cho khoa học thế giới.',
        'Du khách có thể trekking xuyên rừng nguyên sinh, tắm suối, cắm trại và tìm hiểu đời sống hoang dã. Nên đi cùng kiểm lâm hoặc hướng dẫn viên địa phương.'
      ),
      en: p(
        'Vu Quang National Park lies in western Ha Tinh on the Vietnam–Laos border and covers over 57,000 ha. Scientists discovered the saola (1992) and the giant muntjac (1994) here – large mammals new to science.',
        'Visitors can trek through primary forest, swim in streams and camp. Going with a ranger or local guide is recommended.'
      ),
      ru: p(
        'Национальный парк Вукуанг площадью более 57 000 га расположен на западе Хатиня у границы с Лаосом. Здесь были открыты сайола (1992) и гигантский мунтжак (1994).',
        'Можно совершать походы по первичному лесу, купаться в ручьях и разбивать лагерь — лучше с местным гидом.'
      ),
      ko: p(
        '부꽝 국립공원은 하띤성 서부 베트남–라오스 국경에 있으며 면적이 57,000ha가 넘습니다. 이곳에서 사올라(1992)와 큰문착(1994)이 새로 발견되었습니다.',
        '원시림 트레킹, 계곡 물놀이, 캠핑을 즐길 수 있으며 산림 경비원이나 현지 가이드와 함께하는 것을 권장합니다.'
      ),
    },
    address: {
      ward: 18313,
      detail: {
        vi: 'Xã Vũ Quang, huyện Vũ Quang, Hà Tĩnh',
        en: 'Vu Quang commune, Vu Quang district, Ha Tinh',
        ru: 'Коммуна Вукуанг, уезд Вукуанг, Хатинь',
        ko: '하띤성 부꽝현 부꽝사',
      },
      lat: 18.301,
      lng: 105.422,
    },
    images: [W.vuQuangRiver, S.forest],
    open: [7, 0],
    close: [17, 0],
    min: 0,
    max: 100000,
    best_months: [3, 4, 5, 10, 11],
    amenities: ['parking', 'toilet', 'guide', 'camping'],
    tickets: [
      {
        label: { vi: 'Vé vào rừng (người lớn)', en: 'Park entry (adult)', ru: 'Вход в парк (взрослый)', ko: '공원 입장 (성인)' },
        price: 50000,
        note: { vi: 'Giá tham khảo', en: 'Reference price', ru: 'Ориентировочная цена', ko: '참고 가격' },
      },
    ],
  },
  {
    key: 'son-kim',
    type: 'Thiên nhiên',
    name: {
      vi: 'Suối nước khoáng nóng Sơn Kim',
      en: 'Son Kim Hot Springs',
      ru: 'Горячие источники Шонким',
      ko: '선낌 온천',
    },
    description: {
      vi: p(
        'Mỏ nước khoáng nóng Sơn Kim nằm ở huyện Hương Sơn, gần cửa khẩu quốc tế Cầu Treo. Nước khoáng tự nhiên có nhiệt độ cao, giàu khoáng chất, tốt cho xương khớp và thư giãn.',
        'Khu vực được bao quanh bởi núi rừng Trường Sơn và những đồi cam bù, chè xanh – rất thích hợp cho kỳ nghỉ cuối tuần kết hợp nghỉ dưỡng.'
      ),
      en: p(
        'The Son Kim hot mineral springs are in Huong Son district, near the Cau Treo international border gate. The naturally hot, mineral-rich water is good for joints and relaxation.',
        'Surrounded by the Truong Son mountains and hills of cam bu oranges and green tea, it is ideal for a relaxing weekend.'
      ),
      ru: p(
        'Горячие минеральные источники Шонким находятся в уезде Хыонгшон, недалеко от погранперехода Каутрео. Вода богата минералами и полезна для суставов.',
        'Вокруг — горы Чыонгшон, апельсиновые сады и чайные плантации.'
      ),
      ko: p(
        '선낌 온천은 흐엉선현 꺼우째오 국제 국경 검문소 근처에 있습니다. 천연 고온 광천수는 미네랄이 풍부해 관절 건강과 휴식에 좋습니다.',
        '쯔엉선 산맥과 깜부 오렌지 과수원, 녹차 언덕으로 둘러싸여 주말 휴양지로 제격입니다.'
      ),
    },
    address: {
      ward: 18196,
      detail: {
        vi: 'Xã Sơn Kim 1, Hương Sơn, Hà Tĩnh',
        en: 'Son Kim 1 commune, Huong Son, Ha Tinh',
        ru: 'Коммуна Шонким 1, уезд Хыонгшон, Хатинь',
        ko: '하띤성 흐엉선현 선낌1사',
      },
      lat: 18.4105,
      lng: 105.176,
    },
    images: [S.resortPool, W.huongSon],
    open: [7, 0],
    close: [21, 0],
    min: 100000,
    max: 300000,
    best_months: [1, 2, 11, 12],
    amenities: ['parking', 'toilet', 'restaurant', 'wifi'],
    tickets: [
      {
        label: { vi: 'Tắm khoáng (người lớn)', en: 'Mineral bath (adult)', ru: 'Минеральная ванна (взрослый)', ko: '온천욕 (성인)' },
        price: 100000,
        note: { vi: 'Giá tham khảo', en: 'Reference price', ru: 'Ориентировочная цена', ko: '참고 가격' },
      },
    ],
  },
  {
    key: 'cho-cui',
    type: 'Tâm linh',
    name: { vi: 'Đền Chợ Củi', en: 'Cho Cui Temple', ru: 'Храм Чокуй', ko: '쩌꾸이 사당' },
    description: {
      vi: p(
        'Đền Chợ Củi nằm bên bờ sông Lam, thờ Đức thánh Hoàng Mười – vị thần được nhân dân xứ Nghệ tôn kính. Ngôi đền là điểm hành hương tâm linh nổi tiếng của Nghi Xuân.',
        'Lễ hội đền Chợ Củi diễn ra quanh ngày giỗ Đức thánh Hoàng Mười 10/10 âm lịch với nhiều nghi lễ truyền thống, hát ví giặm và các trò chơi dân gian.'
      ),
      en: p(
        'Cho Cui Temple stands on the bank of the Lam River and worships the Holy Hoang Muoi, a deity revered across the Nghe region. It is a well-known pilgrimage site in Nghi Xuan.',
        'The temple festival takes place around Hoang Muoi’s death anniversary on the 10th day of the 10th lunar month, with traditional rituals, Vi Giam singing and folk games.'
      ),
      ru: p(
        'Храм Чокуй на берегу реки Лам посвящён святому Хоанг Мыоi, почитаемому во всём регионе Нгетинь.',
        'Праздник храма проходит около 10-го дня 10-го лунного месяца с обрядами, пением ви-зьам и народными играми.'
      ),
      ko: p(
        '쩌꾸이 사당은 람강변에 있으며 응에 지방 사람들이 숭배하는 호앙므어이 성인을 모십니다.',
        '사당 축제는 음력 10월 10일 호앙므어이 기일 무렵에 열리며 전통 의식, 비잠 민요, 민속놀이가 펼쳐집니다.'
      ),
    },
    address: {
      ward: 18352,
      detail: {
        vi: 'Xã Nghi Xuân (xã Xuân Hội cũ), Nghi Xuân, Hà Tĩnh',
        en: 'Nghi Xuan commune (former Xuan Hoi), Nghi Xuan, Ha Tinh',
        ru: 'Коммуна Нгихуан, провинция Хатинь',
        ko: '하띤성 응이쑤언사',
      },
      lat: 18.731,
      lng: 105.739,
    },
    images: [S.temple, W.songLamNghiXuan],
    open: [6, 0],
    close: [20, 0],
    min: 0,
    max: 0,
    best_months: [1, 2, 10, 11],
    amenities: ['parking', 'toilet', 'souvenir'],
  },
  {
    key: 'tran-phu',
    type: 'Lịch sử',
    name: {
      vi: 'Khu lưu niệm Tổng Bí thư Trần Phú',
      en: 'General Secretary Tran Phu Memorial Site',
      ru: 'Мемориал Генерального секретаря Чан Фу',
      ko: '쩐푸 총비서 기념관',
    },
    description: {
      vi: p(
        'Khu lưu niệm Tổng Bí thư Trần Phú (1904–1931) – Tổng Bí thư đầu tiên của Đảng Cộng sản Việt Nam – nằm tại quê nội của ông ở xã Tùng Ảnh, huyện Đức Thọ.',
        'Khu di tích gồm nhà thờ họ Trần, nhà trưng bày tư liệu, hiện vật về cuộc đời và sự nghiệp cách mạng cùng câu nói nổi tiếng “Hãy giữ vững chí khí chiến đấu”.'
      ),
      en: p(
        'The memorial to Tran Phu (1904–1931), the first General Secretary of the Communist Party of Vietnam, is located in his paternal home village of Tung Anh, Duc Tho district.',
        'It includes the Tran family temple and an exhibition of documents and artefacts about his life and revolutionary career.'
      ),
      ru: p(
        'Мемориал Чан Фу (1904–1931), первого Генерального секретаря Компартии Вьетнама, расположен на его родине в деревне Тунгань уезда Дыктхо.',
        'Здесь находятся родовой храм и экспозиция документов о его жизни.'
      ),
      ko: p(
        '베트남 공산당 초대 총비서 쩐푸(1904–1931)의 기념관은 그의 고향인 득토현 뚱아인에 있습니다.',
        '쩐 가문 사당과 그의 생애와 혁명 활동에 관한 자료 전시관이 있습니다.'
      ),
    },
    address: {
      ward: 18229,
      detail: {
        vi: 'Xã Tùng Ảnh (cũ), Đức Thọ, Hà Tĩnh',
        en: 'Former Tung Anh commune, Duc Tho, Ha Tinh',
        ru: 'Тунгань, уезд Дыктхо, Хатинь',
        ko: '하띤성 득토현 뚱아인',
      },
      lat: 18.547,
      lng: 105.594,
    },
    images: [S.heritage, W.haTinhScenery],
    open: [7, 0],
    close: [17, 0],
    min: 0,
    max: 0,
    best_months: [5, 9],
    amenities: ['parking', 'toilet', 'guide'],
  },
  {
    key: 'thanh-co',
    type: 'Lịch sử',
    name: { vi: 'Thành cổ Hà Tĩnh', en: 'Ha Tinh Ancient Citadel', ru: 'Древняя цитадель Хатинь', ko: '하띤 고성' },
    description: {
      vi: p(
        'Thành cổ Hà Tĩnh được xây dựng từ năm 1831 dưới triều Minh Mạng, khi tỉnh Hà Tĩnh được thành lập. Thành có hình vuông, xây bằng đá ong và gạch, có hào nước bao quanh.',
        'Ngày nay di tích còn lại một phần tường thành, cổng thành và hào nước giữa lòng thành phố, là chứng tích lịch sử gần 200 năm của vùng đất Hà Tĩnh.'
      ),
      en: p(
        'Ha Tinh Citadel was built in 1831 under Emperor Minh Mang, when Ha Tinh province was founded. Square in shape, it was built of laterite and brick and surrounded by a moat.',
        'Parts of the walls, the gate and the moat still remain in the city centre – a witness to nearly 200 years of local history.'
      ),
      ru: p(
        'Цитадель Хатинь построена в 1831 году при императоре Минь Мангe. Квадратная крепость из латерита и кирпича окружена рвом.',
        'В центре города сохранились части стен, ворота и ров.'
      ),
      ko: p(
        '하띤 고성은 하띤성이 설립된 1831년 민망 황제 시대에 건설되었습니다. 라테라이트와 벽돌로 쌓은 정사각형 성으로 해자가 둘러싸고 있습니다.',
        '오늘날 시내 중심에 성벽 일부와 성문, 해자가 남아 있습니다.'
      ),
    },
    address: {
      ward: 18073,
      detail: {
        vi: 'Phường Thành Sen, TP Hà Tĩnh',
        en: 'Thanh Sen ward, Ha Tinh city',
        ru: 'Район Тханьшен, город Хатинь',
        ko: '하띤시 타인센동',
      },
      lat: 18.341,
      lng: 105.9,
    },
    images: [W.thanhCo, W.thanhCoPlan],
    min: 0,
    max: 0,
    best_months: [3, 4, 10, 11],
    amenities: ['parking'],
  },
  {
    key: 'hai-thuong',
    type: 'Lịch sử',
    name: {
      vi: 'Khu lưu niệm Hải Thượng Lãn Ông Lê Hữu Trác',
      en: 'Hai Thuong Lan Ong Le Huu Trac Memorial',
      ru: 'Мемориал Хай Тхыонг Лан Онг Ле Хыу Чака',
      ko: '하이트엉란옹 레흐우짝 기념관',
    },
    description: {
      vi: p(
        'Khu lưu niệm Đại danh y Hải Thượng Lãn Ông Lê Hữu Trác (1724–1791) – ông tổ ngành y học cổ truyền Việt Nam – nằm tại xã Sơn Trung (cũ), huyện Hương Sơn, nơi ông sống, bốc thuốc chữa bệnh và soạn bộ <em>Hải Thượng y tông tâm lĩnh</em>.',
        'Quần thể gồm đền thờ, nhà trưng bày, vườn thuốc nam và khu mộ trên núi Minh Từ. Ngày giỗ của ông vào rằm tháng Giêng thu hút đông đảo thầy thuốc và du khách.'
      ),
      en: p(
        'The memorial to the great physician Hai Thuong Lan Ong Le Huu Trac (1724–1791), father of traditional Vietnamese medicine, is in former Son Trung commune, Huong Son, where he lived, treated patients and wrote his medical encyclopedia.',
        'It includes a temple, an exhibition hall, a medicinal herb garden and his tomb. His death anniversary on the 15th day of the first lunar month draws many physicians and visitors.'
      ),
      ru: p(
        'Мемориал великого врача Ле Хыу Чака (1724–1791), основателя традиционной вьетнамской медицины, находится в уезде Хыонгшон, где он жил и лечил людей.',
        'Здесь есть храм, выставочный зал, сад лекарственных растений и могила врача.'
      ),
      ko: p(
        '베트남 전통 의학의 시조인 명의 레흐우짝(1724–1791) 기념관은 그가 살며 환자를 치료하고 의서를 집필한 흐엉선현에 있습니다.',
        '사당, 전시관, 약초원, 묘소가 있으며 음력 1월 15일 기일에 많은 의사와 방문객이 찾습니다.'
      ),
    },
    address: {
      ward: 18133,
      detail: {
        vi: 'Xã Sơn Trung (cũ), Hương Sơn, Hà Tĩnh',
        en: 'Former Son Trung commune, Huong Son, Ha Tinh',
        ru: 'Шончунг, уезд Хыонгшон, Хатинь',
        ko: '하띤성 흐엉선현 선쭝',
      },
      lat: 18.49,
      lng: 105.405,
    },
    images: [S.heritage, W.huongSon],
    open: [7, 0],
    close: [17, 0],
    min: 0,
    max: 0,
    best_months: [1, 2, 3],
    amenities: ['parking', 'toilet', 'guide'],
  },
];

async function seedAttractions(categoryId: string, amenityIds: Record<string, string>) {
  const ids: Record<string, string> = {};
  // Địa điểm đã có sẵn (Biển Thiên Cầm, Hồ Kẻ Gỗ) để gắn với dịch vụ / lễ hội
  for (const [key, vi] of [
    ['thien-cam', 'Biển Thiên Cầm'],
    ['ke-go', 'Hồ Kẻ Gỗ'],
  ]) {
    const t = await prisma.tourist_Attraction_Translation.findFirst({ where: { language_code: 'vi', name: vi } });
    if (t) ids[key] = t.attraction_id;
  }

  for (const a of ATTRACTIONS) {
    const s = slugs(a.name);
    const existing = await prisma.tourist_Attraction_Translation.findFirst({ where: { language_code: 'vi', slug: s.vi } });
    if (existing) {
      ids[a.key] = existing.attraction_id;
      continue;
    }
    const [main, ...rest] = await Promise.all([img(a.images[0]), ...a.images.slice(1).map((x) => Promise.resolve(x))]);
    const sub = await imgs(rest);
    const addressId = await createAddress(a.address);
    const row = await prisma.tourist_Attraction.create({
      data: {
        image: main,
        sub_image: sub,
        category_id: categoryId,
        type_id: await typeId(a.type),
        address_id: addressId,
        opening_time: a.open ? localTime(...a.open) : null,
        closing_time: a.close ? localTime(...a.close) : null,
        min_price: a.min,
        max_price: a.max,
        is_featured: a.featured ?? false,
        best_months: a.best_months,
        translations: {
          create: LANGS.map((l) => ({ language_code: l, name: a.name[l], slug: s[l], description: a.description[l] })),
        },
        amenities: { create: a.amenities.filter((c) => amenityIds[c]).map((c) => ({ amenity_id: amenityIds[c] })) },
        tickets: {
          create: (a.tickets || []).map((t, i) => ({ label: t.label, note: t.note, price: t.price, position: i })),
        },
      },
    });
    ids[a.key] = row.id;
    console.log(`• Địa điểm: ${a.name.vi}`);
  }
  return ids;
}

// ---------------------------------------------------------------------------
// 3. Văn hoá - Nghệ thuật
// ---------------------------------------------------------------------------
const CULTURAL: {
  name: ML;
  description: ML;
  images: string[];
  address?: { ward: number; detail: ML; lat?: number; lng?: number };
  featured?: boolean;
}[] = [
  {
    name: {
      vi: 'Dân ca Ví, Giặm Hà Tĩnh',
      en: 'Vi and Giam Folk Songs of Ha Tinh',
      ru: 'Народные песни ви и зьам Нгетиня',
      ko: '응에띤 비·잠 민요',
    },
    description: {
      vi: p(
        'Dân ca Ví, Giặm là lối hát dân gian của cư dân hai tỉnh Nghệ An và Hà Tĩnh, được UNESCO ghi danh là Di sản văn hóa phi vật thể đại diện của nhân loại ngày 27/11/2014.',
        'Ví thường không có nhịp phách cố định, tha thiết và mênh mang; Giặm có nhịp điệu, mang tính kể chuyện. Các làn điệu gắn liền với lao động: ví phường vải, ví phường nón, ví đò đưa, ví phường cấy… Nghi Xuân, Can Lộc, Đức Thọ là những cái nôi của Ví, Giặm Hà Tĩnh.'
      ),
      en: p(
        'Vi and Giam are folk songs of the people of Nghe An and Ha Tinh provinces, inscribed by UNESCO on the Representative List of the Intangible Cultural Heritage of Humanity on 27 November 2014.',
        'Vi is free-rhythmed and lyrical, while Giam has a steady beat and tells stories. The songs are tied to daily work – spinning, hat-making, rowing and rice planting. Nghi Xuan, Can Loc and Duc Tho are cradles of the genre in Ha Tinh.'
      ),
      ru: p(
        'Ви и зьам — народные песни провинций Нгеан и Хатинь, внесённые ЮНЕСКО в Репрезентативный список нематериального культурного наследия человечества 27 ноября 2014 года.',
        'Песни ви лиричны и свободны по ритму, зьам — ритмичны и повествовательны. Они связаны с трудом: прядением, плетением шляп, греблей, посадкой риса.'
      ),
      ko: p(
        '비·잠 민요는 응에안성과 하띤성 사람들의 민요로, 2014년 11월 27일 유네스코 인류무형문화유산 대표목록에 등재되었습니다.',
        '비는 자유로운 박자의 서정적인 노래이고, 잠은 일정한 리듬으로 이야기를 들려줍니다. 길쌈, 모자 만들기, 뱃노래, 모내기 등 노동과 깊이 연결되어 있습니다.'
      ),
    },
    images: [W.songLamNghiXuan, W.nghiXuanTown],
    address: {
      ward: 18352,
      detail: { vi: 'Nghi Xuân, Hà Tĩnh', en: 'Nghi Xuan, Ha Tinh', ru: 'Нгихуан, Хатинь', ko: '하띤성 응이쑤언' },
    },
    featured: true,
  },
  {
    name: { vi: 'Ca trù Cổ Đạm', en: 'Ca Tru of Co Dam', ru: 'Ка чу деревни Кодам', ko: '꼬담 까쭈' },
    description: {
      vi: p(
        'Ca trù là loại hình nghệ thuật hát thơ độc đáo của người Việt, được UNESCO ghi danh là Di sản văn hóa phi vật thể cần bảo vệ khẩn cấp năm 2009. Làng Cổ Đạm (Nghi Xuân) là một trong những cái nôi ca trù nổi tiếng của xứ Nghệ.',
        'Một chầu ca trù gồm ca nương gõ phách, kép đàn đáy và quan viên cầm chầu. Câu lạc bộ ca trù Cổ Đạm hiện vẫn duy trì sinh hoạt, truyền dạy cho thế hệ trẻ.'
      ),
      en: p(
        'Ca tru is a unique Vietnamese form of sung poetry, inscribed by UNESCO in 2009 on the List of Intangible Cultural Heritage in Need of Urgent Safeguarding. Co Dam village in Nghi Xuan is one of its famous cradles in the Nghe region.',
        'A performance features a female singer with clappers, a male lute (dan day) player and a connoisseur beating a drum. The Co Dam ca tru club still performs and teaches the young generation.'
      ),
      ru: p(
        'Ка чу — уникальное вьетнамское искусство пения стихов, внесённое ЮНЕСКО в 2009 году в список наследия, нуждающегося в срочной охране. Деревня Кодам — один из его известных центров.',
        'Исполняют певица с кастаньетами, музыкант на лютне дан дай и знаток, отбивающий ритм на барабане.'
      ),
      ko: p(
        '까쭈는 베트남 고유의 시가 예술로, 2009년 유네스코 긴급보호무형유산으로 등재되었습니다. 응이쑤언의 꼬담 마을은 응에 지방의 대표적인 까쭈 발상지입니다.',
        '박자판을 치는 여가수, 단자이를 연주하는 악사, 북을 치는 감상자가 함께 공연합니다.'
      ),
    },
    images: [W.caTru, W.caTru2],
    address: {
      ward: 18394,
      detail: { vi: 'Xã Cổ Đạm, Nghi Xuân, Hà Tĩnh', en: 'Co Dam commune, Nghi Xuan, Ha Tinh', ru: 'Коммуна Кодам, Нгихуан, Хатинь', ko: '하띤성 응이쑤언현 꼬담사' },
    },
    featured: true,
  },
  {
    name: {
      vi: 'Mộc bản Trường học Phúc Giang',
      en: 'Woodblocks of Phuc Giang School',
      ru: 'Ксилографические доски школы Фукзянг',
      ko: '푹장 서원 목판',
    },
    description: {
      vi: p(
        'Mộc bản Trường học Phúc Giang của dòng họ Nguyễn Huy ở làng Trường Lưu (Can Lộc) gồm hàng trăm tấm ván khắc chữ Hán dùng để in sách giáo khoa dạy học từ thế kỷ XVIII.',
        'Năm 2016, Mộc bản Trường học Phúc Giang được UNESCO công nhận là Di sản tư liệu thuộc Chương trình Ký ức Thế giới khu vực châu Á – Thái Bình Dương. Làng Trường Lưu còn nổi tiếng với hát ví phường vải và nhiều nhà khoa bảng.'
      ),
      en: p(
        'The woodblocks of Phuc Giang School, kept by the Nguyen Huy clan in Truong Luu village (Can Loc), comprise hundreds of carved Han-character boards used to print textbooks since the 18th century.',
        'In 2016 they were inscribed on UNESCO’s Memory of the World Register for Asia and the Pacific. Truong Luu is also known for weaving-guild Vi singing and its many scholars.'
      ),
      ru: p(
        'Ксилографические доски школы Фукзянг рода Нгуен Хюи из деревни Чыонглыу — сотни досок с иероглифами для печати учебников с XVIII века.',
        'В 2016 году они включены в Азиатско-Тихоокеанский реестр программы ЮНЕСКО «Память мира».'
      ),
      ko: p(
        '깐록현 쯔엉르우 마을 응우옌후이 가문의 푹장 서원 목판은 18세기부터 교과서를 인쇄하는 데 쓰인 수백 장의 한자 목판입니다.',
        '2016년 유네스코 아시아·태평양 지역 세계기록유산으로 등재되었습니다.'
      ),
    },
    images: [S.heritage, W.haTinhScenery],
    address: {
      ward: 18436,
      detail: { vi: 'Làng Trường Lưu, Can Lộc, Hà Tĩnh', en: 'Truong Luu village, Can Loc, Ha Tinh', ru: 'Деревня Чыонглыу, Канлок, Хатинь', ko: '하띤성 깐록현 쯔엉르우 마을' },
    },
  },
  {
    name: {
      vi: 'Truyện Kiều – kiệt tác của Nguyễn Du',
      en: 'The Tale of Kieu – Nguyen Du’s Masterpiece',
      ru: '«Повесть о Кьеу» — шедевр Нгуен Зу',
      ko: '쭈옌끼에우 – 응우옌주의 걸작',
    },
    description: {
      vi: p(
        '<em>Đoạn trường tân thanh</em>, quen gọi là Truyện Kiều, là truyện thơ Nôm gồm 3.254 câu lục bát của Đại thi hào Nguyễn Du (1765–1820), người làng Tiên Điền, Nghi Xuân.',
        'Tác phẩm đã được dịch ra hàng chục thứ tiếng và đi vào đời sống dân gian qua lẩy Kiều, bói Kiều, vịnh Kiều. Năm 2015, UNESCO vinh danh Nguyễn Du nhân kỷ niệm 250 năm năm sinh của ông.'
      ),
      en: p(
        '<em>Doan truong tan thanh</em>, commonly known as The Tale of Kieu, is a verse novel of 3,254 lines in luc bat metre by Nguyen Du (1765–1820) from Tien Dien village, Nghi Xuan.',
        'Translated into dozens of languages, it lives on in folk practices such as quoting, reciting and fortune-telling with Kieu verses. UNESCO honoured Nguyen Du on his 250th birth anniversary in 2015.'
      ),
      ru: p(
        '«Повесть о Кьеу» — поэма из 3254 строк размером лук бат великого поэта Нгуен Зу (1765–1820) из деревни Тьендьен.',
        'Поэма переведена на десятки языков, в том числе на русский. В 2015 году ЮНЕСКО отметило 250-летие поэта.'
      ),
      ko: p(
        '《단장신성》, 흔히 《쭈옌끼에우》로 불리는 작품은 응이쑤언 띠엔디엔 출신 대시호 응우옌주(1765–1820)가 육팔체로 쓴 3,254행의 장편 서사시입니다.',
        '수십 개 언어로 번역되었으며, 2015년 유네스코는 응우옌주 탄생 250주년을 기념했습니다.'
      ),
    },
    images: [S.heritage, W.songLamNghiXuan],
    address: {
      ward: 18373,
      detail: { vi: 'Tiên Điền, Nghi Xuân, Hà Tĩnh', en: 'Tien Dien, Nghi Xuan, Ha Tinh', ru: 'Тьендьен, Нгихуан, Хатинь', ko: '하띤성 응이쑤언현 띠엔디엔' },
    },
    featured: true,
  },
  {
    name: {
      vi: 'Nghề đúc đồng Trung Lương',
      en: 'Trung Luong Bronze Casting',
      ru: 'Бронзовое литьё Чунглыонг',
      ko: '쭝르엉 청동 주조',
    },
    description: {
      vi: p(
        'Làng nghề đúc đồng Trung Lương (thị xã Hồng Lĩnh) có lịch sử hàng trăm năm, nổi tiếng với các sản phẩm chuông, đỉnh, lư hương, nồi đồng và đồ thờ.',
        'Nghệ nhân vẫn giữ kỹ thuật làm khuôn đất, nấu đồng và đổ khuôn thủ công truyền thống. Du khách có thể ghé xưởng để xem quy trình đúc đồng.'
      ),
      en: p(
        'The Trung Luong bronze casting village in Hong Linh town has a history of several hundred years and is famed for bells, incense burners, pots and ritual objects.',
        'Artisans still use traditional clay moulds and hand pouring. Visitors can stop by the workshops to watch the casting process.'
      ),
      ru: p(
        'Деревня бронзового литья Чунглыонг в городе Хонглинь существует несколько сотен лет и славится колоколами, курильницами и ритуальными предметами.',
        'Мастера по-прежнему используют глиняные формы и ручную заливку.'
      ),
      ko: p(
        '홍린시의 쭝르엉 청동 주조 마을은 수백 년의 역사를 지니며 종, 향로, 솥, 제기로 유명합니다.',
        '장인들은 지금도 전통 흙 거푸집과 수작업 주조 방식을 지키고 있습니다.'
      ),
    },
    images: [S.heritage, W.haTinhScenery],
    address: {
      ward: 18115,
      detail: { vi: 'Phường Trung Lương (cũ), TX Hồng Lĩnh, Hà Tĩnh', en: 'Former Trung Luong ward, Hong Linh town, Ha Tinh', ru: 'Чунглыонг, город Хонглинь, Хатинь', ko: '하띤성 홍린시 쭝르엉' },
    },
  },
];

async function seedCultural(categoryId: string) {
  for (const [i, c] of CULTURAL.entries()) {
    const s = slugs(c.name);
    if (await prisma.cultural_Art_Translation.findFirst({ where: { language_code: 'vi', slug: s.vi } })) continue;
    const image = await img(c.images[0]);
    const list = await imgs(c.images.slice(1));
    const addressId = c.address ? await createAddress(c.address) : null;
    await prisma.cultural_Art.create({
      data: {
        image,
        list_image: list,
        address_id: addressId,
        category_id: categoryId,
        is_featured: c.featured ?? false,
        position: i,
        translations: {
          create: LANGS.map((l) => ({ language_code: l, name: c.name[l], slug: s[l], description: c.description[l] })),
        },
      },
    });
    console.log(`• Văn hoá: ${c.name.vi}`);
  }
}

// ---------------------------------------------------------------------------
// 4. Đặc sản
// ---------------------------------------------------------------------------
const UNITS: Record<string, ML> = {
  goi: { vi: 'Gói', en: 'Pack', ru: 'Упаковка', ko: '봉지' },
  hop: { vi: 'Hộp', en: 'Box', ru: 'Коробка', ko: '상자' },
  qua: { vi: 'Quả', en: 'Piece', ru: 'Штука', ko: '개' },
  kg: { vi: 'Kg', en: 'Kg', ru: 'Кг', ko: 'kg' },
  dia: { vi: 'Đĩa', en: 'Plate', ru: 'Тарелка', ko: '접시' },
  chai: { vi: 'Chai', en: 'Bottle', ru: 'Бутылка', ko: '병' },
  lang: { vi: 'Lạng (100g)', en: '100 g', ru: '100 г', ko: '100g' },
};

type SpecialtySeed = {
  key: string;
  name: ML;
  ingredients: ML;
  description: ML;
  unit: keyof typeof UNITS;
  price: number;
  images: string[];
  address: { ward: number; detail: ML; lat?: number; lng?: number };
  featured?: boolean;
};

const SPECIALTIES: SpecialtySeed[] = [
  {
    key: 'cu-do',
    name: { vi: 'Kẹo cu đơ Hà Tĩnh', en: 'Ha Tinh Cu Do Candy', ru: 'Конфеты ку до из Хатиня', ko: '하띤 꾸도 사탕' },
    ingredients: {
      vi: 'Mạch nha, đường phên (đường đen), lạc rang, gừng tươi, bánh đa vừng',
      en: 'Malt syrup, brown cane sugar, roasted peanuts, fresh ginger, sesame rice paper',
      ru: 'Солодовый сироп, тростниковый сахар, жареный арахис, имбирь, рисовые лепёшки с кунжутом',
      ko: '맥아 조청, 흑설탕, 볶은 땅콩, 생강, 참깨 라이스페이퍼',
    },
    description: {
      vi: p(
        'Kẹo cu đơ là món quà quê nổi tiếng nhất của Hà Tĩnh: lớp kẹo mạch nha – đường phên dẻo quánh, thơm vị gừng, đầy lạc rang được kẹp giữa hai lớp bánh đa vừng giòn rụm.',
        'Có hai loại: cu đơ dẻo và cu đơ giòn. Ngon nhất là thưởng thức cùng chén nước chè xanh nóng – thói quen của người Hà Tĩnh.'
      ),
      en: p(
        'Cu do candy is Ha Tinh’s most famous gift: a chewy layer of malt and brown sugar with ginger and roasted peanuts, sandwiched between two crispy sesame rice crackers.',
        'It comes in soft and crunchy versions and is best enjoyed with a cup of hot green tea, as locals do.'
      ),
      ru: p(
        'Ку до — самый известный сувенир Хатиня: тягучая карамель из солода и тростникового сахара с имбирём и арахисом между двумя хрустящими рисовыми лепёшками с кунжутом.',
        'Лучше всего — с чашкой горячего зелёного чая.'
      ),
      ko: p(
        '꾸도 사탕은 하띤의 대표 특산품입니다. 생강 향이 나는 쫀득한 조청·흑설탕 사탕에 볶은 땅콩을 가득 넣고 바삭한 참깨 라이스페이퍼 두 장 사이에 끼웠습니다.',
        '뜨거운 녹차 한 잔과 함께 먹는 것이 현지식입니다.'
      ),
    },
    unit: 'goi',
    price: 40000,
    images: [S.candy, FALLBACK_FOOD],
    address: {
      ward: 18073,
      detail: { vi: 'TP Hà Tĩnh', en: 'Ha Tinh city', ru: 'Город Хатинь', ko: '하띤시' },
    },
    featured: true,
  },
  {
    key: 'buoi-phuc-trach',
    name: { vi: 'Bưởi Phúc Trạch', en: 'Phuc Trach Pomelo', ru: 'Помело Фукчать', ko: '푹짝 자몽' },
    ingredients: {
      vi: 'Bưởi tươi trồng tại vùng Phúc Trạch, Hương Khê',
      en: 'Fresh pomelo grown in Phuc Trach, Huong Khe',
      ru: 'Свежее помело из Фукчать, уезд Хыонгкхе',
      ko: '흐엉케현 푹짝 지역에서 재배한 생자몽',
    },
    description: {
      vi: p(
        'Bưởi Phúc Trạch (Hương Khê) có vỏ mỏng, múi to, tép mọng màu hồng nhạt, vị ngọt thanh và mát. Sản phẩm đã được cấp chỉ dẫn địa lý và từng là đặc sản tiến vua.',
        'Mùa thu hoạch chính từ tháng 8 đến tháng 10. Bưởi để được lâu, càng để càng ngọt – rất thích hợp làm quà.'
      ),
      en: p(
        'Phuc Trach pomelo from Huong Khe has thin skin, large segments and juicy pale-pink pulp with a refreshing sweetness. It holds a geographical indication and was once offered to the king.',
        'The main harvest runs from August to October. It keeps well and grows sweeter with time – a great gift.'
      ),
      ru: p(
        'Помело Фукчать из уезда Хыонгкхе — тонкая кожура, крупные дольки, сочная розоватая мякоть. Продукт имеет географическое указание.',
        'Сезон сбора — с августа по октябрь.'
      ),
      ko: p(
        '흐엉케의 푹짝 자몽은 껍질이 얇고 과육이 크며 연분홍색 알갱이가 촉촉하고 달콤합니다. 지리적 표시 인증을 받았으며 옛날 왕에게 진상되던 특산품입니다.',
        '주 수확기는 8월~10월입니다.'
      ),
    },
    unit: 'qua',
    price: 60000,
    images: [S.citrus, W.huongKhe],
    address: {
      ward: 18547,
      detail: { vi: 'Xã Phúc Trạch, Hương Khê, Hà Tĩnh', en: 'Phuc Trach commune, Huong Khe, Ha Tinh', ru: 'Коммуна Фукчать, Хыонгкхе, Хатинь', ko: '하띤성 흐엉케현 푹짝사' },
    },
    featured: true,
  },
  {
    key: 'cam-bu',
    name: { vi: 'Cam bù Hương Sơn', en: 'Huong Son Cam Bu Orange', ru: 'Апельсин камбу из Хыонгшона', ko: '흐엉선 깜부 오렌지' },
    ingredients: {
      vi: 'Cam bù tươi trồng trên đồi Hương Sơn',
      en: 'Fresh cam bu oranges grown on the hills of Huong Son',
      ru: 'Свежие апельсины камбу с холмов Хыонгшона',
      ko: '흐엉선 언덕에서 재배한 생 깜부 오렌지',
    },
    description: {
      vi: p(
        'Cam bù Hương Sơn có vỏ vàng sần, múi mọng nước, vị ngọt đậm xen chút chua nhẹ và hương thơm đặc trưng. Cam được trồng trên đồi đất đỏ bazan vùng Sơn Kim, Sơn Trường, Sơn Hồng.',
        'Mùa cam chín từ tháng 11 đến Tết Nguyên đán – lúc nhà vườn mở cửa đón khách tham quan, chụp ảnh và mua cam tại vườn.'
      ),
      en: p(
        'Huong Son cam bu oranges have bumpy golden skin, juicy segments and a rich, slightly tangy sweetness. They grow on red soil hills in Son Kim, Son Truong and Son Hong.',
        'The season runs from November to Lunar New Year, when orchards welcome visitors to pick and buy fruit.'
      ),
      ru: p(
        'Апельсины камбу из Хыонгшона — бугристая золотистая кожура, сочная сладкая мякоть с лёгкой кислинкой.',
        'Сезон — с ноября до Тэта; сады открыты для посетителей.'
      ),
      ko: p(
        '흐엉선 깜부 오렌지는 울퉁불퉁한 노란 껍질에 과즙이 풍부하고 새콤달콤한 맛이 진합니다.',
        '11월부터 설날까지가 제철이며, 이 시기에 농장 방문과 직접 수확 체험이 가능합니다.'
      ),
    },
    unit: 'kg',
    price: 50000,
    images: [S.citrus, W.huongSon],
    address: {
      ward: 18160,
      detail: { vi: 'Xã Sơn Hồng, Hương Sơn, Hà Tĩnh', en: 'Son Hong commune, Huong Son, Ha Tinh', ru: 'Коммуна Шонхонг, Хыонгшон, Хатинь', ko: '하띤성 흐엉선현 선홍사' },
    },
    featured: true,
  },
  {
    key: 'banh-muot',
    name: { vi: 'Ram bánh mướt', en: 'Ram with Banh Muot', ru: 'Рам с бань мыот', ko: '람 반므엇' },
    ingredients: {
      vi: 'Bánh mướt (bánh cuốn mỏng), ram (nem rán nhỏ) nhân thịt, nấm mèo, miến; rau sống, nước chấm chua ngọt',
      en: 'Thin steamed rice sheets, small fried spring rolls with pork, wood-ear mushroom and glass noodles; herbs and sweet-sour dipping sauce',
      ru: 'Тонкие рисовые блинчики, жареные мини-роллы со свининой и грибами, зелень, кисло-сладкий соус',
      ko: '얇은 쌀전병, 돼지고기·목이버섯·당면 소를 넣은 작은 튀김 춘권, 생채소, 새콤달콤한 소스',
    },
    description: {
      vi: p(
        'Ram bánh mướt là món ăn sáng quen thuộc của người Hà Tĩnh. Bánh mướt tráng mỏng, mềm mượt, ăn kèm những chiếc ram nhỏ chiên giòn, rau sống và chén nước chấm pha chua ngọt.',
        'Món ăn có ở hầu khắp các quán sáng TP Hà Tĩnh, giá bình dân, rất đáng thử khi ghé thăm.'
      ),
      en: p(
        'Ram banh muot is a favourite breakfast in Ha Tinh: silky thin steamed rice sheets served with crispy mini spring rolls, fresh herbs and a sweet-sour dipping sauce.',
        'You will find it at breakfast stalls all over Ha Tinh city at very affordable prices.'
      ),
      ru: p(
        'Рам бань мыот — любимый завтрак в Хатине: нежные рисовые блинчики с хрустящими мини-роллами, зеленью и кисло-сладким соусом.',
        'Блюдо продаётся почти во всех утренних кафе города.'
      ),
      ko: p(
        '람 반므엇은 하띤 사람들이 즐겨 먹는 아침 식사입니다. 얇고 부드러운 쌀전병에 바삭한 작은 춘권, 생채소, 새콤달콤한 소스를 곁들입니다.',
        '하띤시 아침 식당 어디서나 저렴하게 맛볼 수 있습니다.'
      ),
    },
    unit: 'dia',
    price: 30000,
    images: [FALLBACK_FOOD],
    address: {
      ward: 18100,
      detail: { vi: 'TP Hà Tĩnh', en: 'Ha Tinh city', ru: 'Город Хатинь', ko: '하띤시' },
    },
  },
  {
    key: 'muc-nhay',
    name: { vi: 'Mực nhảy Vũng Áng', en: 'Vung Ang Fresh Squid', ru: 'Свежие кальмары Вунганг', ko: '붕앙 활오징어' },
    ingredients: {
      vi: 'Mực ống tươi đánh bắt ven bờ biển Kỳ Anh',
      en: 'Fresh squid caught off the Ky Anh coast',
      ru: 'Свежие кальмары с побережья Киань',
      ko: '끼아인 연안에서 잡은 싱싱한 오징어',
    },
    description: {
      vi: p(
        'Mực nhảy là mực được đánh bắt ban đêm và đưa vào bờ khi còn sống, thân trong suốt, thịt giòn ngọt. Vùng biển Vũng Áng – Kỳ Anh nổi tiếng với mực nhảy vào mùa từ tháng 3 đến tháng 8.',
        'Mực nhảy ngon nhất khi hấp gừng, nướng than hoặc nhúng giấm, chấm nước mắm gừng.'
      ),
      en: p(
        '“Jumping squid” is caught at night and brought ashore still alive, with translucent bodies and sweet, crunchy flesh. The Vung Ang – Ky Anh coast is famous for it from March to August.',
        'It is best steamed with ginger, grilled over charcoal or dipped in vinegar hot pot with ginger fish sauce.'
      ),
      ru: p(
        '«Прыгающих кальмаров» ловят ночью и доставляют на берег живыми. Побережье Вунганг — Киань славится ими с марта по август.',
        'Лучше всего — на пару с имбирём или на гриле.'
      ),
      ko: p(
        '활오징어는 밤에 잡아 살아 있는 채로 들여오는 오징어로, 몸이 투명하고 살이 달고 쫄깃합니다. 붕앙–끼아인 바다는 3월~8월 활오징어로 유명합니다.',
        '생강 찜, 숯불구이, 식초 샤부샤부로 즐기면 가장 맛있습니다.'
      ),
    },
    unit: 'kg',
    price: 350000,
    images: [S.squid, S.seafood],
    address: {
      ward: 18823,
      detail: { vi: 'Phường Vũng Áng, TX Kỳ Anh, Hà Tĩnh', en: 'Vung Ang ward, Ky Anh town, Ha Tinh', ru: 'Вунганг, город Киань, Хатинь', ko: '하띤성 끼아인시 붕앙동' },
    },
  },
  {
    key: 'nuoc-mam',
    name: { vi: 'Nước mắm Cẩm Nhượng', en: 'Cam Nhuong Fish Sauce', ru: 'Рыбный соус Камньыонг', ko: '깜니엉 피시소스' },
    ingredients: {
      vi: 'Cá cơm tươi, muối biển; ủ chượp truyền thống 12–18 tháng',
      en: 'Fresh anchovies and sea salt, traditionally fermented for 12–18 months',
      ru: 'Свежие анчоусы и морская соль, ферментация 12–18 месяцев',
      ko: '신선한 멸치와 천일염, 12~18개월 전통 숙성',
    },
    description: {
      vi: p(
        'Làng biển Cẩm Nhượng (Cẩm Xuyên) có nghề làm nước mắm truyền thống lâu đời. Cá cơm tươi được trộn muối theo tỉ lệ gia truyền, ủ trong thùng gỗ hơn một năm để cho ra nước mắm màu cánh gián, thơm, đậm vị.',
        'Nước mắm Cẩm Nhượng là gia vị không thể thiếu trong bữa cơm người Hà Tĩnh và là món quà được nhiều du khách lựa chọn.'
      ),
      en: p(
        'The fishing village of Cam Nhuong (Cam Xuyen) has a long tradition of making fish sauce. Fresh anchovies are mixed with salt in family ratios and fermented in wooden barrels for over a year, producing an amber, fragrant and rich sauce.',
        'It is an essential condiment in Ha Tinh homes and a popular gift for visitors.'
      ),
      ru: p(
        'Рыбацкая деревня Камньыонг славится традиционным рыбным соусом: анчоусы с солью выдерживают в деревянных бочках более года.',
        'Соус янтарного цвета с насыщенным вкусом — популярный подарок.'
      ),
      ko: p(
        '깜쓰엔현 깜니엉 어촌은 오랜 전통의 피시소스 마을입니다. 신선한 멸치에 소금을 섞어 나무통에서 1년 이상 숙성해 호박색의 향긋하고 진한 소스를 만듭니다.',
        '하띤 가정의 필수 양념이자 인기 있는 선물입니다.'
      ),
    },
    unit: 'chai',
    price: 80000,
    images: [S.seafood, W.haTinhScenery],
    address: {
      ward: 18676,
      detail: { vi: 'Làng biển Cẩm Nhượng, Cẩm Xuyên, Hà Tĩnh', en: 'Cam Nhuong fishing village, Cam Xuyen, Ha Tinh', ru: 'Деревня Камньыонг, Камсюен, Хатинь', ko: '하띤성 깜쓰엔현 깜니엉 어촌' },
    },
  },
  {
    key: 'loc-nhung',
    name: { vi: 'Lộc nhung Hương Sơn', en: 'Huong Son Deer Antler Velvet', ru: 'Панты оленя из Хыонгшона', ko: '흐엉선 녹용' },
    ingredients: {
      vi: 'Nhung non của hươu sao nuôi tại Hương Sơn',
      en: 'Young antler velvet from sika deer raised in Huong Son',
      ru: 'Молодые панты пятнистых оленей, выращенных в Хыонгшоне',
      ko: '흐엉선에서 기른 꽃사슴의 어린 녹용',
    },
    description: {
      vi: p(
        'Hương Sơn là “thủ phủ” nuôi hươu sao của cả nước. Lộc nhung Hương Sơn được cắt khi nhung còn non, mọng, dùng làm thuốc bổ trong y học cổ truyền.',
        'Lộc nhung Hương Sơn đã được cấp chỉ dẫn địa lý. Du khách có thể ghé các trang trại hươu ở Sơn Lộc, Sơn Trung để tham quan.'
      ),
      en: p(
        'Huong Son is Vietnam’s capital of sika deer farming. Its antler velvet is harvested while young and full, and used as a tonic in traditional medicine.',
        'Huong Son antler velvet holds a geographical indication. Visitors can tour deer farms in the area.'
      ),
      ru: p(
        'Хыонгшон — главный центр разведения пятнистых оленей во Вьетнаме. Панты используются в традиционной медицине.',
        'Продукт имеет географическое указание; можно посетить оленьи фермы.'
      ),
      ko: p(
        '흐엉선은 베트남 최대의 꽃사슴 사육지입니다. 어리고 통통할 때 자른 녹용은 전통 의학에서 보약으로 쓰입니다.',
        '흐엉선 녹용은 지리적 표시 인증을 받았으며, 사슴 농장 방문도 가능합니다.'
      ),
    },
    unit: 'lang',
    price: 2500000,
    images: [W.huongSon],
    address: {
      ward: 18133,
      detail: { vi: 'Huyện Hương Sơn, Hà Tĩnh', en: 'Huong Son district, Ha Tinh', ru: 'Уезд Хыонгшон, Хатинь', ko: '하띤성 흐엉선현' },
    },
  },
];

async function seedSpecialties(categoryId: string, unitIds: Record<string, string>) {
  const ids: Record<string, string> = {};
  for (const sp of SPECIALTIES) {
    const s = slugs(sp.name);
    const existing = await prisma.local_Specialty_Translation.findFirst({ where: { language_code: 'vi', slug: s.vi } });
    if (existing) {
      ids[sp.key] = existing.local_specialty_id;
      continue;
    }
    const image = await img(...sp.images, FALLBACK_FOOD);
    const row = await prisma.local_Specialty.create({
      data: {
        image,
        list_image: [],
        price: sp.price,
        unit_id: unitIds[sp.unit],
        category_id: categoryId,
        is_featured: sp.featured ?? false,
        address_id: await createAddress(sp.address),
        translations: {
          create: LANGS.map((l) => ({
            language_code: l,
            name: sp.name[l],
            slug: s[l],
            ingredients: sp.ingredients[l],
            description: sp.description[l],
          })),
        },
      },
    });
    ids[sp.key] = row.id;
    console.log(`• Đặc sản: ${sp.name.vi}`);
  }
  return ids;
}

// ---------------------------------------------------------------------------
// 5. Chợ: người bán, cửa hàng, sản phẩm
// ---------------------------------------------------------------------------
type ShopSeed = {
  email: string;
  username: string;
  phone: string;
  name: ML;
  description: ML;
  address: { ward: number; detail: ML; lat: number; lng: number };
  logo: string;
  cover: string;
  delivery: string;
  returns: string;
  products: { name: ML; description: ML; price: number; unit: keyof typeof UNITS; image: string; specialty?: string; featured?: boolean }[];
};

const SHOPS: ShopSeed[] = [
  {
    email: 'cudo.senque@hatinh.test',
    username: 'Cu Đơ Sen Quê',
    phone: '0912401235',
    name: { vi: 'Cu Đơ Sen Quê', en: 'Sen Que Cu Do Candy', ru: 'Ку до «Шен Кюэ»', ko: '센꾸에 꾸도' },
    description: {
      vi: 'Cơ sở làm kẹo cu đơ gia truyền ba đời tại TP Hà Tĩnh. Kẹo làm thủ công mỗi ngày, dùng đường phên Hương Sơn, lạc Can Lộc và gừng quê.',
      en: 'A three-generation family workshop in Ha Tinh city making cu do candy by hand every day with Huong Son cane sugar, Can Loc peanuts and local ginger.',
      ru: 'Семейная мастерская в третьем поколении в городе Хатинь: ку до ручной работы из местного сахара, арахиса и имбиря.',
      ko: '하띤시에서 3대째 이어온 꾸도 공방. 흐엉선 흑설탕, 깐록 땅콩, 현지 생강으로 매일 손으로 만듭니다.',
    },
    address: {
      ward: 18100,
      detail: { vi: 'Đường Phan Đình Phùng, phường Trần Phú, TP Hà Tĩnh', en: 'Phan Dinh Phung street, Tran Phu ward, Ha Tinh city', ru: 'Улица Фан Динь Фунг, город Хатинь', ko: '하띤시 쩐푸동 판딘풍 거리' },
      lat: 18.3437,
      lng: 105.9046,
    },
    logo: S.candy,
    cover: W.haTinhScenery,
    delivery: 'Giao hàng toàn quốc qua bưu điện và các đơn vị vận chuyển. Nội thành TP Hà Tĩnh giao trong ngày.',
    returns: 'Đổi trả trong 3 ngày nếu sản phẩm bị lỗi, móp hộp hoặc hết hạn.',
    products: [
      {
        name: { vi: 'Kẹo cu đơ dẻo gừng (gói 10 chiếc)', en: 'Soft ginger cu do candy (10 pcs)', ru: 'Мягкие ку до с имбирём (10 шт.)', ko: '생강 쫀득 꾸도 (10개입)' },
        description: {
          vi: 'Cu đơ dẻo, thơm gừng, nhiều lạc, bánh đa vừng giòn. Hạn dùng 30 ngày.',
          en: 'Chewy cu do with ginger, plenty of peanuts and crispy sesame crackers. Best before 30 days.',
          ru: 'Мягкие ку до с имбирём и арахисом. Срок хранения 30 дней.',
          ko: '생강 향의 쫀득한 꾸도, 땅콩 듬뿍. 유통기한 30일.',
        },
        price: 40000,
        unit: 'goi',
        image: S.candy,
        specialty: 'cu-do',
        featured: true,
      },
      {
        name: { vi: 'Kẹo cu đơ giòn hộp quà 500g', en: 'Crunchy cu do gift box 500 g', ru: 'Хрустящие ку до, подарочная коробка 500 г', ko: '바삭 꾸도 선물 상자 500g' },
        description: {
          vi: 'Phiên bản giòn, đóng hộp quà sang trọng – thích hợp biếu tặng.',
          en: 'Crunchy version in an elegant gift box – perfect as a present.',
          ru: 'Хрустящий вариант в подарочной коробке.',
          ko: '바삭한 버전, 고급 선물 상자 포장.',
        },
        price: 95000,
        unit: 'hop',
        image: S.candy,
        specialty: 'cu-do',
      },
      {
        name: { vi: 'Chè xanh Hà Tĩnh búp tươi 500g', en: 'Fresh Ha Tinh green tea leaves 500 g', ru: 'Свежий зелёный чай Хатинь 500 г', ko: '하띤 생녹차 잎 500g' },
        description: {
          vi: 'Chè xanh hái buổi sáng từ đồi chè Hương Sơn, nấu nước uống cùng kẹo cu đơ đúng kiểu Hà Tĩnh.',
          en: 'Green tea picked in the morning from Huong Son hills – brew it to enjoy with cu do the Ha Tinh way.',
          ru: 'Утренний сбор с чайных холмов Хыонгшона — заваривайте и пейте с ку до.',
          ko: '흐엉선 차밭에서 아침에 딴 녹차 잎. 꾸도와 함께 하띤식으로 즐기세요.',
        },
        price: 30000,
        unit: 'goi',
        image: S.food,
      },
    ],
  },
  {
    email: 'nongsan.huongkhe@hatinh.test',
    username: 'Nông Sản Ngàn Sâu',
    phone: '0913562478',
    name: { vi: 'Nông Sản Ngàn Sâu', en: 'Ngan Sau Farm Produce', ru: 'Фермерские продукты «Нган Шау»', ko: '응안사우 농산물' },
    description: {
      vi: 'Hợp tác xã nông sản vùng sông Ngàn Sâu, chuyên bưởi Phúc Trạch, cam bù Hương Sơn và mật ong rừng. Hàng tuyển chọn tại vườn, có truy xuất nguồn gốc.',
      en: 'A farm co-operative along the Ngan Sau river specialising in Phuc Trach pomelo, Huong Son oranges and wild honey, hand-picked with traceable origin.',
      ru: 'Фермерский кооператив у реки Нган Шау: помело Фукчать, апельсины камбу и дикий мёд.',
      ko: '응안사우강 유역 농산물 협동조합. 푹짝 자몽, 흐엉선 깜부 오렌지, 야생 꿀 전문.',
    },
    address: {
      ward: 18547,
      detail: { vi: 'Xã Phúc Trạch, Hương Khê, Hà Tĩnh', en: 'Phuc Trach commune, Huong Khe, Ha Tinh', ru: 'Фукчать, Хыонгкхе, Хатинь', ko: '하띤성 흐엉케현 푹짝사' },
      lat: 18.065,
      lng: 105.795,
    },
    logo: S.citrus,
    cover: W.huongKhe,
    delivery: 'Giao toàn quốc. Bưởi, cam đóng thùng carton có lót xốp. Đơn từ 10 kg miễn phí vận chuyển nội tỉnh.',
    returns: 'Hoàn tiền hoặc đổi hàng nếu quả bị dập, hỏng khi nhận (gửi ảnh trong 24 giờ).',
    products: [
      {
        name: { vi: 'Bưởi Phúc Trạch loại 1 (1,2–1,5 kg/quả)', en: 'Phuc Trach pomelo grade 1 (1.2–1.5 kg)', ru: 'Помело Фукчать, 1-й сорт (1,2–1,5 кг)', ko: '푹짝 자몽 1등급 (1.2~1.5kg)' },
        description: {
          vi: 'Bưởi chính gốc Phúc Trạch, tép hồng, ngọt thanh. Mùa vụ tháng 8 – 10.',
          en: 'Authentic Phuc Trach pomelo with pink pulp and a clean sweetness. Season: August – October.',
          ru: 'Настоящее помело Фукчать с розовой мякотью. Сезон: август – октябрь.',
          ko: '정통 푹짝 자몽, 분홍 과육, 깔끔한 단맛. 제철 8~10월.',
        },
        price: 65000,
        unit: 'qua',
        image: S.citrus,
        specialty: 'buoi-phuc-trach',
        featured: true,
      },
      {
        name: { vi: 'Cam bù Hương Sơn (thùng 5 kg)', en: 'Huong Son cam bu oranges (5 kg box)', ru: 'Апельсины камбу (коробка 5 кг)', ko: '흐엉선 깜부 오렌지 (5kg 박스)' },
        description: {
          vi: 'Cam bù chín cây, mọng nước, vị ngọt đậm. Mùa vụ tháng 11 – Tết.',
          en: 'Tree-ripened, juicy and richly sweet. Season: November – Lunar New Year.',
          ru: 'Созревшие на дереве, сочные и сладкие. Сезон: ноябрь – Тэт.',
          ko: '나무에서 익힌 과즙 풍부한 오렌지. 제철 11월~설날.',
        },
        price: 250000,
        unit: 'kg',
        image: S.citrus,
        specialty: 'cam-bu',
        featured: true,
      },
      {
        name: { vi: 'Mật ong rừng Vũ Quang 500ml', en: 'Vu Quang wild honey 500 ml', ru: 'Дикий мёд Вукуанг 500 мл', ko: '부꽝 야생 꿀 500ml' },
        description: {
          vi: 'Mật ong khai thác từ rừng tự nhiên vùng đệm Vườn quốc gia Vũ Quang, màu vàng sậm, thơm hương hoa rừng.',
          en: 'Honey gathered from natural forest in the buffer zone of Vu Quang National Park – dark amber with wild-flower aroma.',
          ru: 'Мёд из буферной зоны национального парка Вукуанг с ароматом лесных цветов.',
          ko: '부꽝 국립공원 완충 지역 자연림에서 채취한 진한 호박색 꿀.',
        },
        price: 220000,
        unit: 'chai',
        image: S.food,
      },
    ],
  },
  {
    email: 'haisan.camnhuong@hatinh.test',
    username: 'Hải Sản Cẩm Nhượng',
    phone: '0915783026',
    name: { vi: 'Hải Sản Khô Cẩm Nhượng', en: 'Cam Nhuong Dried Seafood', ru: 'Сушёные морепродукты Камньыонг', ko: '깜니엉 건해산물' },
    description: {
      vi: 'Cơ sở chế biến hải sản của gia đình ngư dân làng biển Cẩm Nhượng: nước mắm cá cơm truyền thống, mực một nắng, cá khô. Không chất bảo quản.',
      en: 'A fishing-family business from Cam Nhuong village: traditional anchovy fish sauce, sun-dried squid and dried fish. No preservatives.',
      ru: 'Семейное производство рыбаков деревни Камньыонг: рыбный соус, вяленые кальмары и сушёная рыба без консервантов.',
      ko: '깜니엉 어촌 어부 가족이 운영. 전통 멸치 피시소스, 반건조 오징어, 건어물. 무방부제.',
    },
    address: {
      ward: 18676,
      detail: { vi: 'Làng biển Cẩm Nhượng, Cẩm Xuyên, Hà Tĩnh', en: 'Cam Nhuong fishing village, Cam Xuyen, Ha Tinh', ru: 'Камньыонг, Камсюен, Хатинь', ko: '하띤성 깜쓰엔현 깜니엉' },
      lat: 18.2575,
      lng: 106.118,
    },
    logo: S.seafood,
    cover: S.beach,
    delivery: 'Giao toàn quốc. Mực một nắng đóng gói hút chân không, giao kèm đá khô.',
    returns: 'Đổi trả trong 2 ngày nếu sản phẩm có mùi lạ hoặc bao bì hỏng.',
    products: [
      {
        name: { vi: 'Nước mắm cá cơm Cẩm Nhượng 30 độ đạm (chai 1 lít)', en: 'Cam Nhuong anchovy fish sauce 30°N (1 L)', ru: 'Рыбный соус из анчоусов 30°N (1 л)', ko: '깜니엉 멸치 피시소스 30도 (1L)' },
        description: {
          vi: 'Ủ chượp thùng gỗ 18 tháng, màu cánh gián, thơm dịu, hậu ngọt.',
          en: 'Barrel-fermented for 18 months – amber colour, gentle aroma and sweet finish.',
          ru: 'Выдержка в бочках 18 месяцев, янтарный цвет, сладкое послевкусие.',
          ko: '나무통 18개월 숙성, 호박색, 은은한 향과 단 뒷맛.',
        },
        price: 85000,
        unit: 'chai',
        image: S.seafood,
        specialty: 'nuoc-mam',
        featured: true,
      },
      {
        name: { vi: 'Mực một nắng Kỳ Anh (500g)', en: 'Ky Anh sun-dried squid (500 g)', ru: 'Вяленые кальмары Киань (500 г)', ko: '끼아인 반건조 오징어 (500g)' },
        description: {
          vi: 'Mực tươi phơi đúng một nắng, giữ vị ngọt; nướng than hoặc chiên nước mắm đều ngon.',
          en: 'Fresh squid dried in the sun for one day to keep its sweetness – great grilled or fried with fish sauce.',
          ru: 'Кальмары, высушенные за один солнечный день; хороши на гриле.',
          ko: '하루만 햇볕에 말려 단맛을 살린 오징어. 숯불구이나 피시소스 볶음으로 좋습니다.',
        },
        price: 280000,
        unit: 'goi',
        image: S.squid,
        specialty: 'muc-nhay',
      },
    ],
  },
];

async function seedShops(unitIds: Record<string, string>, specialtyIds: Record<string, string>) {
  for (const sh of SHOPS) {
    const userId = await ensureUser(sh.email, sh.username, 'Seller', sh.phone, sh.description.vi);
    if (await prisma.shop.findUnique({ where: { user_id: userId } })) continue;

    await prisma.seller_Application.create({
      data: {
        user_id: userId,
        type: 'shop',
        shop_name: sh.name.vi,
        phone_number: sh.phone,
        description: sh.description.vi,
        documents: [],
        status: 'approved',
        business_address: sh.address.detail.vi,
      },
    });

    const s = slugs(sh.name);
    const shop = await prisma.shop.create({
      data: {
        user_id: userId,
        address_id: await createAddress(sh.address),
        logo_url: await img(sh.logo, FALLBACK_FOOD),
        cover_image_url: await img(sh.cover),
        phone_number: sh.phone,
        contact_email: sh.email,
        zalo_link: `https://zalo.me/${sh.phone}`,
        delivery_policy: sh.delivery,
        return_policy: sh.returns,
        status: 'active',
        translations: {
          create: LANGS.map((l) => ({ language_code: l, name: sh.name[l], slug: s[l], description: sh.description[l] })),
        },
      },
    });
    console.log(`• Cửa hàng: ${sh.name.vi}`);

    for (const pr of sh.products) {
      const ps = slugs(pr.name);
      await prisma.product.create({
        data: {
          shop_id: shop.id,
          unit_id: unitIds[pr.unit],
          price: pr.price,
          image: await img(pr.image, FALLBACK_FOOD),
          list_image: [],
          is_featured: pr.featured ?? false,
          translations: {
            create: LANGS.map((l) => ({ language_code: l, name: pr.name[l], slug: ps[l], description: pr.description[l] })),
          },
          product_specialties:
            pr.specialty && specialtyIds[pr.specialty] ? { create: [{ specialty_id: specialtyIds[pr.specialty] }] } : undefined,
        },
      });
      console.log(`    – Sản phẩm: ${pr.name.vi}`);
    }
  }
}

// ---------------------------------------------------------------------------
// 6. Lễ hội
// ---------------------------------------------------------------------------
type EventSeed = {
  name: ML;
  description: ML;
  content: ML;
  location: ML;
  attraction?: string;
  lunar?: [number, number];
  solar?: string;
  best_months: number[];
  image: string;
};

const EVENTS: EventSeed[] = [
  {
    name: { vi: 'Lễ khai hội chùa Hương Tích', en: 'Huong Tich Pagoda Festival Opening', ru: 'Открытие праздника пагоды Хыонгтить', ko: '흐엉띡 사원 개산 축제' },
    description: {
      vi: 'Khai hội vào mùng 6 tháng Giêng, mở đầu mùa hành hương lên “Hoan Châu đệ nhất danh thắng”.',
      en: 'Opens on the 6th day of the first lunar month, starting the pilgrimage season to “the foremost scenic spot of Hoan Chau”.',
      ru: 'Открывается на 6-й день первого лунного месяца — начало сезона паломничества.',
      ko: '음력 1월 6일에 열리며 “호안쩌우 제일 명승지” 순례 시즌의 시작을 알립니다.',
    },
    content: {
      vi: p(
        'Lễ khai hội chùa Hương Tích được tổ chức trang trọng vào mùng 6 tháng Giêng âm lịch tại Khu du lịch chùa Hương Tích, thường là sự kiện mở đầu năm du lịch Hà Tĩnh.',
        'Phần lễ gồm dâng hương, tụng kinh cầu quốc thái dân an; phần hội có hát ví giặm, trò chơi dân gian. Mùa lễ hội kéo dài đến hết tháng 3 âm lịch, cao điểm là ngày khánh đản Quán Thế Âm 18/2 âm lịch.'
      ),
      en: p(
        'The opening ceremony is held on the 6th day of the first lunar month at the Huong Tich Pagoda tourist area and usually kicks off Ha Tinh’s tourism year.',
        'Rituals include incense offerings and prayers for peace; festivities feature Vi Giam singing and folk games. The season lasts until the end of the third lunar month.'
      ),
      ru: p(
        'Церемония проходит на 6-й день первого лунного месяца и открывает туристический год Хатиня.',
        'Обряды, молитвы, пение ви-зьам и народные игры; сезон длится до конца третьего лунного месяца.'
      ),
      ko: p('개산 의식은 음력 1월 6일 흐엉띡 사원 관광지에서 열리며 하띤 관광의 해를 여는 행사입니다.', '헌향과 기도, 비잠 민요, 민속놀이가 펼쳐지며 축제 시즌은 음력 3월 말까지 이어집니다.'),
    },
    location: { vi: 'Chùa Hương Tích, Can Lộc', en: 'Huong Tich Pagoda, Can Loc', ru: 'Пагода Хыонгтить, Канлок', ko: '깐록 흐엉띡 사원' },
    attraction: 'huong-tich',
    lunar: [6, 1],
    best_months: [1, 2, 3],
    image: W.huongTich,
  },
  {
    name: { vi: 'Lễ giỗ Đại danh y Hải Thượng Lãn Ông', en: 'Death Anniversary of Hai Thuong Lan Ong', ru: 'День памяти врача Хай Тхыонг Лан Онга', ko: '명의 하이트엉란옹 기일' },
    description: {
      vi: 'Tưởng nhớ ông tổ ngành y học cổ truyền Việt Nam vào rằm tháng Giêng tại Hương Sơn.',
      en: 'Commemorating the father of traditional Vietnamese medicine on the 15th day of the first lunar month in Huong Son.',
      ru: 'Память основателя традиционной вьетнамской медицины — 15-й день первого лунного месяца.',
      ko: '음력 1월 15일 흐엉선에서 베트남 전통 의학의 시조를 기립니다.',
    },
    content: {
      vi: p(
        'Hằng năm vào ngày 15 tháng Giêng âm lịch, ngành y tế cùng nhân dân Hương Sơn tổ chức lễ giỗ Hải Thượng Lãn Ông Lê Hữu Trác tại khu lưu niệm.',
        'Ngoài nghi lễ dâng hương, còn có hoạt động khám chữa bệnh, cấp thuốc miễn phí và trưng bày dược liệu.'
      ),
      en: p(
        'Every year on the 15th day of the first lunar month, health workers and locals hold the anniversary ceremony at the memorial site.',
        'Besides incense offerings, there are free medical check-ups, medicine distribution and herb exhibitions.'
      ),
      ru: p('Ежегодно в 15-й день первого лунного месяца проходит церемония в мемориале.', 'Также проводятся бесплатные медосмотры и выставки лекарственных трав.'),
      ko: p('매년 음력 1월 15일 의료인과 주민들이 기념관에서 기일 제례를 올립니다.', '무료 진료, 약 나눔, 약초 전시도 함께 열립니다.'),
    },
    location: { vi: 'Khu lưu niệm Hải Thượng Lãn Ông, Hương Sơn', en: 'Hai Thuong Lan Ong Memorial, Huong Son', ru: 'Мемориал, Хыонгшон', ko: '흐엉선 하이트엉란옹 기념관' },
    attraction: 'hai-thuong',
    lunar: [15, 1],
    best_months: [2],
    image: W.huongSon,
  },
  {
    name: { vi: 'Lễ hội Cầu ngư Nhượng Bạn', en: 'Nhuong Ban Whale Worship Festival', ru: 'Праздник Кау Нгы в Ньыонгбане', ko: '니엉반 풍어제' },
    description: {
      vi: 'Lễ hội cầu ngư của ngư dân Cẩm Nhượng ngày 8/4 âm lịch – Di sản văn hóa phi vật thể quốc gia.',
      en: 'Fishermen’s festival in Cam Nhuong on the 8th day of the 4th lunar month – a national intangible cultural heritage.',
      ru: 'Праздник рыбаков Камньыонга на 8-й день 4-го лунного месяца — национальное нематериальное наследие.',
      ko: '음력 4월 8일 깜니엉 어민들의 풍어제 – 국가 무형문화유산.',
    },
    content: {
      vi: p(
        'Lễ hội Cầu ngư Nhượng Bạn diễn ra ngày 7–8/4 âm lịch tại miếu Ngư Ông, xã Cẩm Nhượng, gắn với tục thờ cá Ông (cá voi) – vị thần che chở ngư dân trên biển.',
        'Phần lễ gồm rước thần, tế cá Ông; phần hội có hò chèo cạn, đua thuyền, kéo co. Lễ hội đã được công nhận là Di sản văn hóa phi vật thể quốc gia.'
      ),
      en: p(
        'The festival takes place on the 7th–8th days of the 4th lunar month at the Ngu Ong shrine in Cam Nhuong, honouring the whale – protector of fishermen at sea.',
        'Rituals include a procession and offerings to the whale god; festivities feature cheo can boat songs, boat races and tug of war.'
      ),
      ru: p('Праздник проходит 7–8-го дня 4-го лунного месяца у храма Нгы Онг в честь кита — покровителя рыбаков.', 'Процессия, жертвоприношения, гонки лодок и перетягивание каната.'),
      ko: p('음력 4월 7~8일 깜니엉의 응으옹 사당에서 어민의 수호신인 고래를 기리는 축제입니다.', '신위 행렬과 제례, 노래, 보트 경주, 줄다리기가 펼쳐집니다.'),
    },
    location: { vi: 'Miếu Ngư Ông, Cẩm Nhượng, Cẩm Xuyên', en: 'Ngu Ong shrine, Cam Nhuong, Cam Xuyen', ru: 'Храм Нгы Онг, Камньыонг', ko: '깜쓰엔 깜니엉 응으옹 사당' },
    attraction: 'thien-cam',
    lunar: [8, 4],
    best_months: [5],
    image: S.beach,
  },
  {
    name: { vi: 'Kỷ niệm ngày sinh Tổng Bí thư Trần Phú', en: 'Birthday Anniversary of General Secretary Tran Phu', ru: 'Годовщина рождения Чан Фу', ko: '쩐푸 총비서 탄생 기념일' },
    description: {
      vi: 'Dâng hương tưởng niệm Tổng Bí thư đầu tiên của Đảng (sinh ngày 1/5/1904) tại quê nhà Đức Thọ.',
      en: 'Incense offering for the Party’s first General Secretary (born 1 May 1904) in his home district of Duc Tho.',
      ru: 'Церемония памяти первого Генерального секретаря (род. 1 мая 1904 г.) в Дыктхо.',
      ko: '당 초대 총비서(1904년 5월 1일생)를 기리는 헌향 행사, 득토현.',
    },
    content: {
      vi: p('Ngày 1/5 hằng năm, lãnh đạo tỉnh và nhân dân Đức Thọ dâng hương, dâng hoa tại Khu lưu niệm Tổng Bí thư Trần Phú.', 'Các năm chẵn thường có thêm hội thảo, triển lãm và chương trình văn nghệ.'),
      en: p('Every 1 May, provincial leaders and locals offer incense and flowers at the Tran Phu Memorial Site.', 'Milestone years include conferences, exhibitions and performances.'),
      ru: p('Ежегодно 1 мая проходит возложение цветов в мемориале Чан Фу.', 'В юбилейные годы — конференции и выставки.'),
      ko: p('매년 5월 1일 성 지도자와 주민들이 쩐푸 기념관에서 헌향·헌화합니다.', '주년에는 세미나와 전시, 공연이 함께 열립니다.'),
    },
    location: { vi: 'Khu lưu niệm Trần Phú, Đức Thọ', en: 'Tran Phu Memorial, Duc Tho', ru: 'Мемориал Чан Фу, Дыктхо', ko: '득토 쩐푸 기념관' },
    attraction: 'tran-phu',
    solar: '2026-05-01',
    best_months: [5],
    image: W.haTinhScenery,
  },
  {
    name: { vi: 'Lễ tưởng niệm 10 cô gái Ngã ba Đồng Lộc', en: 'Commemoration of the Ten Girls of Dong Loc', ru: 'День памяти десяти девушек Донглока', ko: '동록 삼거리 10명의 소녀 추모식' },
    description: {
      vi: 'Tưởng niệm ngày 10 nữ thanh niên xung phong hy sinh 24/7/1968 – ngày người dân và cựu TNXP cả nước tìm về Đồng Lộc.',
      en: 'Remembering the ten young volunteers killed on 24 July 1968 – a day when people and veterans from across the country return to Dong Loc.',
      ru: 'Память десяти девушек-добровольцев, погибших 24 июля 1968 года.',
      ko: '1968년 7월 24일 희생된 10명의 청년 돌격대원을 기리는 날.',
    },
    content: {
      vi: p(
        'Ngày 24/7 hằng năm, Khu di tích Ngã ba Đồng Lộc tổ chức lễ dâng hương, thắp nến tri ân 10 cô gái Tiểu đội 4 và các anh hùng liệt sĩ, gắn với dịp kỷ niệm ngày Thương binh – Liệt sĩ 27/7.',
        'Buổi tối thường có lễ thắp nến tri ân với hàng nghìn ngọn nến quanh khu mộ.'
      ),
      en: p(
        'Every 24 July, the Dong Loc site holds incense and candle-lighting ceremonies for the ten girls of Squad 4 and other martyrs, alongside War Invalids and Martyrs Day on 27 July.',
        'In the evening, thousands of candles are lit around the tomb.'
      ),
      ru: p('Ежегодно 24 июля проходят церемонии памяти, вечером зажигают тысячи свечей.', 'Событие связано с Днём инвалидов войны и павших героев 27 июля.'),
      ko: p('매년 7월 24일 동록 유적지에서 헌향과 촛불 추모식이 열립니다.', '저녁에는 묘역 주변에 수천 개의 촛불이 밝혀집니다.'),
    },
    location: { vi: 'Ngã ba Đồng Lộc, Can Lộc', en: 'Dong Loc Junction, Can Loc', ru: 'Перекрёсток Донглок, Канлок', ko: '깐록 동록 삼거리' },
    attraction: 'dong-loc',
    solar: '2026-07-24',
    best_months: [7],
    image: W.dongLocIncense,
  },
  {
    name: { vi: 'Lễ giỗ Đại thi hào Nguyễn Du', en: 'Death Anniversary of Great Poet Nguyen Du', ru: 'День памяти поэта Нгуен Зу', ko: '대시호 응우옌주 기일' },
    description: {
      vi: 'Giỗ Đại thi hào Nguyễn Du ngày 10/8 âm lịch tại Tiên Điền, với lễ dâng hương, ngâm Kiều và hát ví giặm.',
      en: 'Nguyen Du’s death anniversary on the 10th day of the 8th lunar month in Tien Dien, with incense, Kieu recitals and Vi Giam singing.',
      ru: 'День памяти Нгуен Зу — 10-й день 8-го лунного месяца в Тьендьене.',
      ko: '음력 8월 10일 띠엔디엔에서 열리는 응우옌주 기일, 헌향과 끼에우 낭송, 비잠 공연.',
    },
    content: {
      vi: p(
        'Nguyễn Du mất ngày 10 tháng 8 năm Canh Thìn (1820). Hằng năm vào ngày này, dòng họ Nguyễn Tiên Điền và nhân dân Nghi Xuân tổ chức lễ giỗ tại Khu lưu niệm.',
        'Chương trình gồm lễ dâng hương, thi ngâm Kiều, lẩy Kiều, hát ví giặm và các hoạt động văn hóa thu hút đông đảo người yêu văn chương.'
      ),
      en: p(
        'Nguyen Du died on the 10th day of the 8th lunar month in 1820. Each year the Nguyen Tien Dien clan and locals hold the anniversary at the Memorial Site.',
        'The programme includes incense offerings, Kieu recitation contests, Vi Giam singing and cultural activities.'
      ),
      ru: p('Нгуен Зу умер в 10-й день 8-го лунного месяца 1820 года.', 'Программа: возложение благовоний, чтение «Кьеу», пение ви-зьам.'),
      ko: p('응우옌주는 1820년 음력 8월 10일에 세상을 떠났습니다.', '헌향, 끼에우 낭송 대회, 비잠 민요 공연 등이 열립니다.'),
    },
    location: { vi: 'Khu lưu niệm Nguyễn Du, Tiên Điền', en: 'Nguyen Du Memorial, Tien Dien', ru: 'Мемориал Нгуен Зу, Тьендьен', ko: '띠엔디엔 응우옌주 기념관' },
    attraction: 'nguyen-du',
    lunar: [10, 8],
    best_months: [9],
    image: W.songLamNghiXuan,
  },
  {
    name: { vi: 'Lễ hội đền Chợ Củi', en: 'Cho Cui Temple Festival', ru: 'Праздник храма Чокуй', ko: '쩌꾸이 사당 축제' },
    description: {
      vi: 'Lễ giỗ Đức thánh Hoàng Mười 10/10 âm lịch – lễ hội tâm linh lớn nhất Nghi Xuân.',
      en: 'The death anniversary of the Holy Hoang Muoi on the 10th day of the 10th lunar month – the largest spiritual festival in Nghi Xuan.',
      ru: 'День памяти святого Хоанг Мыои — 10-й день 10-го лунного месяца.',
      ko: '음력 10월 10일 호앙므어이 성인 기일 – 응이쑤언 최대의 신앙 축제.',
    },
    content: {
      vi: p(
        'Lễ hội đền Chợ Củi thường kéo dài từ cuối tháng 9 đến giữa tháng 10 âm lịch, cao điểm là lễ giỗ Đức thánh Hoàng Mười ngày 10/10 âm lịch.',
        'Phần lễ có rước kiệu, tế lễ; phần hội có hát ví giặm, chèo, thi đấu thể thao và trò chơi dân gian bên bờ sông Lam.'
      ),
      en: p(
        'The festival usually runs from late in the 9th to mid 10th lunar month, peaking on the anniversary of the Holy Hoang Muoi on the 10th day of the 10th month.',
        'There are palanquin processions, rituals, Vi Giam singing, cheo theatre, sports and folk games on the Lam River bank.'
      ),
      ru: p('Праздник длится с конца 9-го до середины 10-го лунного месяца, кульминация — 10-й день 10-го месяца.', 'Шествия, обряды, пение ви-зьам и народные игры.'),
      ko: p('축제는 보통 음력 9월 말부터 10월 중순까지 이어지며 10월 10일이 절정입니다.', '가마 행렬, 제례, 비잠 민요, 민속놀이가 람강변에서 펼쳐집니다.'),
    },
    location: { vi: 'Đền Chợ Củi, Nghi Xuân', en: 'Cho Cui Temple, Nghi Xuan', ru: 'Храм Чокуй, Нгихуан', ko: '응이쑤언 쩌꾸이 사당' },
    attraction: 'cho-cui',
    lunar: [10, 10],
    best_months: [11],
    image: S.temple,
  },
];

async function seedEvents(attractionIds: Record<string, string>) {
  for (const ev of EVENTS) {
    const s = slugs(ev.name);
    if (await prisma.event.findUnique({ where: { slug: s.vi } })) continue;
    await prisma.event.create({
      data: {
        slug: s.vi,
        image_url: await img(ev.image),
        attraction_id: ev.attraction ? attractionIds[ev.attraction] ?? null : null,
        lunar_day: ev.lunar?.[0] ?? null,
        lunar_month: ev.lunar?.[1] ?? null,
        solar_date: ev.solar ? new Date(ev.solar) : null,
        is_annual: true,
        best_months: ev.best_months,
        translations: {
          create: LANGS.map((l) => ({
            language_code: l,
            name: ev.name[l],
            slug: s[l],
            description: ev.description[l],
            content: ev.content[l],
            location_name: ev.location[l],
          })),
        },
      },
    });
    console.log(`• Lễ hội: ${ev.name.vi}`);
  }
}

// ---------------------------------------------------------------------------
// 7. Dịch vụ
// ---------------------------------------------------------------------------
type ServiceSeed = {
  kind: 'stay' | 'food' | 'transport' | 'tour' | 'essential';
  name: ML;
  description: ML;
  address: ML;
  policies?: ML;
  district: string;
  phone: string;
  email?: string;
  lat: number;
  lng: number;
  price: [number, number];
  rating: number;
  reviews: number;
  cover: string;
  gallery?: string[];
  amenities: string[];
  room_types?: { name: string; price: number; capacity?: number; description?: string }[];
  opening_hours?: string;
  attraction?: string;
  specialties?: string[];
  owned?: boolean;
};

const SERVICES: ServiceSeed[] = [
  {
    kind: 'stay',
    name: { vi: 'Khách sạn Biển Thiên Cầm Bay', en: 'Thien Cam Bay Hotel', ru: 'Отель «Тхиенкам Бэй»', ko: '티엔깜 베이 호텔' },
    description: {
      vi: 'Khách sạn 3 sao nằm sát bãi tắm Thiên Cầm, phòng nhìn ra biển và núi Thiên Cầm. Nhà hàng phục vụ hải sản Cẩm Nhượng tươi mỗi ngày.',
      en: 'A 3-star hotel right on Thien Cam beach with sea- and mountain-view rooms. The restaurant serves fresh Cam Nhuong seafood daily.',
      ru: 'Трёхзвёздочный отель прямо на пляже Тхиенкам с видом на море. Ресторан со свежими морепродуктами.',
      ko: '티엔깜 해변 바로 앞 3성급 호텔. 바다와 산이 보이는 객실, 매일 신선한 깜니엉 해산물 레스토랑.',
    },
    address: {
      vi: 'Đường ven biển Thiên Cầm, xã Thiên Cầm, Cẩm Xuyên, Hà Tĩnh',
      en: 'Thien Cam coastal road, Thien Cam, Cam Xuyen, Ha Tinh',
      ru: 'Прибрежная дорога Тхиенкам, Камсюен, Хатинь',
      ko: '하띤성 깜쓰엔현 티엔깜 해안도로',
    },
    policies: {
      vi: 'Nhận phòng 14:00, trả phòng 12:00. Trẻ em dưới 6 tuổi miễn phí khi ngủ chung giường bố mẹ. Huỷ miễn phí trước 3 ngày.',
      en: 'Check-in 14:00, check-out 12:00. Children under 6 stay free using existing beds. Free cancellation up to 3 days before arrival.',
      ru: 'Заезд 14:00, выезд 12:00. Дети до 6 лет бесплатно. Бесплатная отмена за 3 дня.',
      ko: '체크인 14:00, 체크아웃 12:00. 6세 미만 무료. 3일 전까지 무료 취소.',
    },
    district: 'Cẩm Xuyên',
    phone: '0916234517',
    email: 'booking@thiencambay.test',
    lat: 18.2565,
    lng: 106.1095,
    price: [650000, 1800000],
    rating: 4.5,
    reviews: 64,
    cover: S.hotel,
    gallery: [S.room, S.beach],
    amenities: ['wifi', 'parking', 'breakfast', 'ac', 'pool'],
    room_types: [
      { name: 'Standard 2 giường đơn', price: 650000, capacity: 2 },
      { name: 'Deluxe hướng biển', price: 950000, capacity: 2 },
      { name: 'Family 2 phòng ngủ', price: 1800000, capacity: 5 },
    ],
    attraction: 'thien-cam',
    owned: true,
  },
  {
    kind: 'stay',
    name: { vi: 'Homestay Làng cổ Trường Lưu', en: 'Truong Luu Ancient Village Homestay', ru: 'Гостевой дом в деревне Чыонглыу', ko: '쯔엉르우 옛마을 홈스테이' },
    description: {
      vi: 'Nhà gỗ truyền thống hơn 100 năm tuổi trong làng khoa bảng Trường Lưu. Khách được trải nghiệm nấu cơm quê, nghe hát ví phường vải và đạp xe quanh làng.',
      en: 'A century-old traditional wooden house in the scholarly village of Truong Luu. Guests can cook country meals, listen to Vi singing and cycle around the village.',
      ru: 'Столетний деревянный дом в деревне Чыонглыу: деревенская кухня, пение ви, велопрогулки.',
      ko: '쯔엉르우 학자 마을의 100년 넘은 전통 목조 가옥. 시골 요리, 비 민요 감상, 마을 자전거 투어.',
    },
    address: { vi: 'Làng Trường Lưu, Can Lộc, Hà Tĩnh', en: 'Truong Luu village, Can Loc, Ha Tinh', ru: 'Деревня Чыонглыу, Канлок, Хатинь', ko: '하띤성 깐록현 쯔엉르우 마을' },
    policies: {
      vi: 'Bao gồm bữa sáng. Không hút thuốc trong nhà. Giữ yên tĩnh sau 22:00.',
      en: 'Breakfast included. No smoking indoors. Quiet hours after 22:00.',
      ru: 'Завтрак включён. Не курить в доме. Тишина после 22:00.',
      ko: '조식 포함. 실내 금연. 22시 이후 정숙.',
    },
    district: 'Can Lộc',
    phone: '0917345628',
    lat: 18.4185,
    lng: 105.6905,
    price: [350000, 900000],
    rating: 4.8,
    reviews: 37,
    cover: S.room,
    amenities: ['wifi', 'parking', 'breakfast', 'Xe đạp miễn phí', 'Lớp nấu ăn'],
    room_types: [
      { name: 'Phòng đôi nhà gỗ', price: 450000, capacity: 2 },
      { name: 'Nguyên căn (6 khách)', price: 900000, capacity: 6 },
    ],
    owned: true,
  },
  {
    kind: 'stay',
    name: { vi: 'Sơn Kim Hot Spring Resort', en: 'Son Kim Hot Spring Resort', ru: 'Курорт «Шонким Хот Спринг»', ko: '선낌 온천 리조트' },
    description: {
      vi: 'Khu nghỉ dưỡng bên mỏ khoáng nóng Sơn Kim, có bể khoáng ngoài trời, phòng tắm khoáng riêng và bungalow giữa vườn cam.',
      en: 'A resort beside the Son Kim hot springs with an outdoor mineral pool, private mineral bathrooms and bungalows among orange orchards.',
      ru: 'Курорт у источников Шонким: открытый минеральный бассейн и бунгало среди апельсиновых садов.',
      ko: '선낌 온천 옆 리조트. 야외 온천 수영장, 개별 온천 욕실, 오렌지 과수원 속 방갈로.',
    },
    address: { vi: 'Xã Sơn Kim 1, Hương Sơn, Hà Tĩnh', en: 'Son Kim 1 commune, Huong Son, Ha Tinh', ru: 'Шонким 1, Хыонгшон, Хатинь', ko: '하띤성 흐엉선현 선낌1사' },
    district: 'Hương Sơn',
    phone: '0918456739',
    lat: 18.4112,
    lng: 105.1771,
    price: [900000, 2500000],
    rating: 4.4,
    reviews: 22,
    cover: S.resortPool,
    amenities: ['wifi', 'pool', 'parking', 'breakfast', 'ac', 'Tắm khoáng'],
    room_types: [
      { name: 'Bungalow vườn', price: 1100000, capacity: 2 },
      { name: 'Villa có bồn khoáng riêng', price: 2500000, capacity: 4 },
    ],
    attraction: 'son-kim',
  },
  {
    kind: 'food',
    name: { vi: 'Nhà hàng Hải sản Thạch Hải', en: 'Thach Hai Seafood Restaurant', ru: 'Ресторан морепродуктов «Тхатхай»', ko: '타익하이 해산물 식당' },
    description: {
      vi: 'Nhà hàng hải sản ven biển Thạch Hải, cách TP Hà Tĩnh 15 km. Nổi tiếng với mực nhảy hấp gừng, ghẹ hấp, cháo hàu và gỏi cá trích.',
      en: 'A beachfront seafood restaurant at Thach Hai, 15 km from Ha Tinh city, known for ginger-steamed squid, steamed crab, oyster porridge and herring salad.',
      ru: 'Ресторан на пляже Тхатхай в 15 км от Хатиня: кальмары с имбирём, крабы, каша с устрицами.',
      ko: '하띤시에서 15km 떨어진 타익하이 해변 해산물 식당. 생강 오징어찜, 꽃게찜, 굴죽, 청어 회무침이 유명합니다.',
    },
    address: { vi: 'Bãi biển Thạch Hải, Thạch Hà, Hà Tĩnh', en: 'Thach Hai beach, Thach Ha, Ha Tinh', ru: 'Пляж Тхатхай, Тхатха, Хатинь', ko: '하띤성 타익하현 타익하이 해변' },
    district: 'Thạch Hà',
    phone: '0919567840',
    lat: 18.392,
    lng: 105.993,
    price: [150000, 600000],
    rating: 4.3,
    reviews: 118,
    cover: S.seafood,
    amenities: ['parking', 'wifi', 'ac'],
    opening_hours: '09:00 – 22:00',
    specialties: ['muc-nhay', 'nuoc-mam'],
    owned: true,
  },
  {
    kind: 'food',
    name: { vi: 'Quán Ram Bánh Mướt Cô Hoa', en: 'Co Hoa Ram Banh Muot', ru: 'Закусочная «Рам бань мыот у Хоа»', ko: '꼬호아 람 반므엇' },
    description: {
      vi: 'Quán ăn sáng lâu năm ở trung tâm TP Hà Tĩnh, bánh mướt tráng tại chỗ, ram chiên giòn nóng hổi, nước chấm chua ngọt đậm vị xứ Nghệ.',
      en: 'A long-standing breakfast spot in central Ha Tinh: rice sheets steamed on the spot, hot crispy ram and a tangy Nghe-style dipping sauce.',
      ru: 'Давняя утренняя закусочная в центре Хатиня: блинчики готовят при вас.',
      ko: '하띤시 중심의 오래된 아침 식당. 즉석에서 찐 쌀전병, 갓 튀긴 람, 응에식 소스.',
    },
    address: { vi: 'Đường Nguyễn Công Trứ, TP Hà Tĩnh', en: 'Nguyen Cong Tru street, Ha Tinh city', ru: 'Улица Нгуен Конг Чы, Хатинь', ko: '하띤시 응우옌꽁쯔 거리' },
    district: 'TP Hà Tĩnh',
    phone: '0981234765',
    lat: 18.3412,
    lng: 105.9075,
    price: [25000, 50000],
    rating: 4.6,
    reviews: 203,
    cover: S.food,
    amenities: ['Mang về'],
    opening_hours: '05:30 – 10:00',
    specialties: ['banh-muot'],
  },
  {
    kind: 'transport',
    name: { vi: 'Thuê xe máy Hà Tĩnh – Hồng Lĩnh Moto', en: 'Hong Linh Moto Rental', ru: 'Прокат мотоциклов «Хонглинь Мото»', ko: '홍린 모토 오토바이 렌탈' },
    description: {
      vi: 'Cho thuê xe số, xe ga đời mới, giao xe tận khách sạn tại TP Hà Tĩnh. Có mũ bảo hiểm, áo mưa và bản đồ cung đường gợi ý.',
      en: 'Manual and automatic scooters for rent with free delivery to hotels in Ha Tinh city. Helmets, raincoats and suggested route maps included.',
      ru: 'Прокат скутеров с доставкой в отель. Шлемы, дождевики и карты маршрутов включены.',
      ko: '수동·자동 스쿠터 대여, 하띤시 호텔 무료 배달. 헬멧, 우비, 추천 코스 지도 제공.',
    },
    address: { vi: 'Đường Hà Huy Tập, TP Hà Tĩnh', en: 'Ha Huy Tap street, Ha Tinh city', ru: 'Улица Ха Хюи Тап, Хатинь', ko: '하띤시 하후이떱 거리' },
    policies: {
      vi: 'Đặt cọc CCCD hoặc hộ chiếu. Xe số 120.000đ/ngày, xe ga 150.000đ/ngày.',
      en: 'ID card or passport as deposit. Manual 120,000đ/day, automatic 150,000đ/day.',
      ru: 'Залог — паспорт. 120 000 донгов/день (механика), 150 000/день (автомат).',
      ko: '신분증 또는 여권 보증. 수동 120,000동/일, 자동 150,000동/일.',
    },
    district: 'TP Hà Tĩnh',
    phone: '0982345876',
    lat: 18.3485,
    lng: 105.8982,
    price: [120000, 150000],
    rating: 4.7,
    reviews: 48,
    cover: S.motorbike,
    amenities: ['Giao xe tận nơi', 'Mũ bảo hiểm'],
    opening_hours: '06:30 – 21:00',
    owned: true,
  },
  {
    kind: 'transport',
    name: { vi: 'Xe đưa đón sân bay Vinh – Hà Tĩnh', en: 'Vinh Airport – Ha Tinh Shuttle', ru: 'Трансфер аэропорт Винь – Хатинь', ko: '빈 공항 – 하띤 셔틀' },
    description: {
      vi: 'Xe 4–16 chỗ đưa đón sân bay Vinh đi TP Hà Tĩnh, Xuân Thành, Thiên Cầm, Kỳ Anh. Đón theo giờ hạ cánh, giá trọn gói không phát sinh.',
      en: '4–16 seat vehicles between Vinh airport and Ha Tinh city, Xuan Thanh, Thien Cam and Ky Anh. Pick-up timed to your flight, all-inclusive price.',
      ru: 'Автомобили на 4–16 мест из аэропорта Винь в Хатинь, Сюантхань, Тхиенкам, Киань.',
      ko: '빈 공항에서 하띤시, 쑤언타인, 티엔깜, 끼아인까지 4~16인승 차량. 도착 시간 맞춤 픽업, 추가 요금 없음.',
    },
    address: { vi: 'TP Hà Tĩnh', en: 'Ha Tinh city', ru: 'Город Хатинь', ko: '하띤시' },
    district: 'TP Hà Tĩnh',
    phone: '0983456987',
    lat: 18.3435,
    lng: 105.9012,
    price: [450000, 1500000],
    rating: 4.6,
    reviews: 31,
    cover: S.car,
    amenities: ['ac', 'Đón theo chuyến bay'],
    opening_hours: '24/7',
  },
  {
    kind: 'tour',
    name: { vi: 'Tour chèo SUP & cắm trại Hồ Kẻ Gỗ', en: 'Ke Go Lake SUP & Camping Tour', ru: 'SUP-тур и кемпинг на озере Кего', ko: '께고 호수 SUP & 캠핑 투어' },
    description: {
      vi: 'Tour 1 ngày hoặc 2 ngày 1 đêm: chèo SUP ngắm bình minh trên hồ Kẻ Gỗ, tham quan đảo, BBQ và cắm trại ven rừng. Bao gồm thiết bị, áo phao và hướng dẫn viên.',
      en: '1-day or 2-day/1-night tour: sunrise SUP on Ke Go Lake, island visits, BBQ and forest-side camping. Equipment, life jackets and guide included.',
      ru: 'Тур на 1–2 дня: SUP на рассвете, острова, барбекю и кемпинг. Снаряжение и гид включены.',
      ko: '당일 또는 1박 2일: 께고 호수 일출 SUP, 섬 탐방, 바비큐, 숲속 캠핑. 장비·구명조끼·가이드 포함.',
    },
    address: { vi: 'Hồ Kẻ Gỗ, Cẩm Xuyên, Hà Tĩnh', en: 'Ke Go Lake, Cam Xuyen, Ha Tinh', ru: 'Озеро Кего, Камсюен, Хатинь', ko: '하띤성 깜쓰엔현 께고 호수' },
    policies: {
      vi: 'Trẻ em trên 8 tuổi. Huỷ do thời tiết được hoàn 100%.',
      en: 'Children over 8. 100% refund if cancelled due to weather.',
      ru: 'Дети старше 8 лет. Полный возврат при отмене из-за погоды.',
      ko: '8세 이상. 기상 악화로 취소 시 100% 환불.',
    },
    district: 'Cẩm Xuyên',
    phone: '0984567198',
    lat: 18.2085,
    lng: 105.9785,
    price: [550000, 1450000],
    rating: 4.9,
    reviews: 56,
    cover: S.kayak,
    gallery: [S.lake],
    amenities: ['Thiết bị SUP', 'Áo phao', 'Hướng dẫn viên'],
    room_types: [
      { name: 'Tour 1 ngày', price: 550000, capacity: 1 },
      { name: 'Tour 2 ngày 1 đêm cắm trại', price: 1450000, capacity: 1 },
    ],
    attraction: 'ke-go',
    owned: true,
  },
  {
    kind: 'tour',
    name: { vi: 'Trekking Vườn quốc gia Vũ Quang 2N1Đ', en: 'Vu Quang National Park Trek (2D1N)', ru: 'Трекинг в парке Вукуанг (2 дня)', ko: '부꽝 국립공원 트레킹 1박 2일' },
    description: {
      vi: 'Hành trình xuyên rừng nguyên sinh cùng kiểm lâm, tắm thác, ngủ lán giữa rừng và tìm hiểu câu chuyện phát hiện sao la.',
      en: 'Trek through primary forest with rangers, swim at waterfalls, sleep in a forest hut and learn the story of the saola discovery.',
      ru: 'Поход по первичному лесу с рейнджерами, водопады, ночёвка в лесной хижине.',
      ko: '산림 경비원과 원시림 트레킹, 폭포 수영, 숲속 오두막 숙박, 사올라 발견 이야기.',
    },
    address: { vi: 'Vườn quốc gia Vũ Quang, Hà Tĩnh', en: 'Vu Quang National Park, Ha Tinh', ru: 'Национальный парк Вукуанг, Хатинь', ko: '하띤성 부꽝 국립공원' },
    policies: {
      vi: 'Yêu cầu sức khoẻ tốt, từ 14 tuổi. Đoàn tối thiểu 4 khách.',
      en: 'Good fitness required, minimum age 14. Minimum group of 4.',
      ru: 'Хорошая физическая форма, от 14 лет, группа от 4 человек.',
      ko: '건강한 체력 필요, 14세 이상, 최소 4인.',
    },
    district: 'Vũ Quang',
    phone: '0985678209',
    lat: 18.3012,
    lng: 105.4223,
    price: [1650000, 1650000],
    rating: 4.8,
    reviews: 19,
    cover: S.forest,
    gallery: [W.vuQuangRiver],
    amenities: ['Hướng dẫn viên', 'Bảo hiểm du lịch'],
    room_types: [{ name: 'Trọn gói 2 ngày 1 đêm / khách', price: 1650000, capacity: 1 }],
    attraction: 'vu-quang',
  },
  {
    kind: 'essential',
    name: { vi: 'Bệnh viện Đa khoa tỉnh Hà Tĩnh', en: 'Ha Tinh General Hospital', ru: 'Больница провинции Хатинь', ko: '하띤성 종합병원' },
    description: {
      vi: 'Bệnh viện tuyến tỉnh lớn nhất Hà Tĩnh, cấp cứu 24/7. Gọi 115 khi cần cấp cứu.',
      en: 'The largest provincial hospital in Ha Tinh with 24/7 emergency care. Call 115 in an emergency.',
      ru: 'Крупнейшая больница провинции, круглосуточная неотложная помощь. Скорая — 115.',
      ko: '하띤성 최대 종합병원, 24시간 응급실 운영. 응급 시 115.',
    },
    address: { vi: '75 Hải Thượng Lãn Ông, TP Hà Tĩnh', en: '75 Hai Thuong Lan Ong, Ha Tinh city', ru: '75 Хай Тхыонг Лан Онг, Хатинь', ko: '하띤시 하이트엉란옹 75' },
    district: 'TP Hà Tĩnh',
    phone: '115',
    lat: 18.3485,
    lng: 105.8935,
    price: [0, 0],
    rating: 0,
    reviews: 0,
    cover: S.hospital,
    amenities: ['Cấp cứu 24/7'],
    opening_hours: '24/7',
  },
];

async function seedServices(attractionIds: Record<string, string>, specialtyIds: Record<string, string>, ownerId: string) {
  for (const sv of SERVICES) {
    const s = slugs(sv.name);
    if (await prisma.service_Provider_Translation.findFirst({ where: { language_code: 'vi', slug: s.vi } })) continue;
    await prisma.service_Provider.create({
      data: {
        owner_id: sv.owned ? ownerId : null,
        kind: sv.kind,
        phone: sv.phone,
        email: sv.email,
        district: sv.district,
        address: sv.address.vi,
        lat: sv.lat,
        lng: sv.lng,
        price_min: sv.price[0],
        price_max: sv.price[1],
        rating_avg: sv.rating,
        reviews_count: sv.reviews,
        cover_image: await img(sv.cover),
        gallery: await imgs(sv.gallery || []),
        amenities: sv.amenities,
        room_types: sv.room_types || [],
        opening_hours: sv.opening_hours,
        policies: sv.policies?.vi,
        related_attraction_id: sv.attraction ? attractionIds[sv.attraction] ?? null : null,
        related_specialty_ids: (sv.specialties || []).map((k) => specialtyIds[k]).filter(Boolean),
        is_verified: true,
        translations: {
          create: LANGS.map((l) => ({
            language_code: l,
            name: sv.name[l],
            slug: s[l],
            description: sv.description[l],
            address: sv.address[l],
            policies: sv.policies?.[l],
          })),
        },
      },
    });
    console.log(`• Dịch vụ: ${sv.name.vi}`);
  }
}

// ---------------------------------------------------------------------------
async function main() {
  await fixKoreanLanguageCode();

  const attractionCat = await ensureCategory({ vi: 'Địa điểm du lịch', en: 'Tourist attractions', ru: 'Достопримечательности', ko: '관광지' });
  const specialtyCat = await ensureCategory({ vi: 'Ẩm thực & Đặc sản', en: 'Food & Specialties', ru: 'Кухня и деликатесы', ko: '음식·특산품' });
  const cultureCat = await ensureCategory({ vi: 'Di sản văn hoá', en: 'Cultural heritage', ru: 'Культурное наследие', ko: '문화유산' });

  const unitIds: Record<string, string> = {};
  for (const [code, name] of Object.entries(UNITS)) unitIds[code] = await ensureUnit(code, name);

  const amenityIds = await seedAmenities();
  const attractionIds = await seedAttractions(attractionCat, amenityIds);
  await seedCultural(cultureCat);
  const specialtyIds = await seedSpecialties(specialtyCat, unitIds);
  await seedShops(unitIds, specialtyIds);
  await seedEvents(attractionIds);

  const ownerId = await ensureUser('doitac.dichvu@hatinh.test', 'Đối tác Dịch vụ Hà Tĩnh', 'Seller', '0911223344');
  await seedServices(attractionIds, specialtyIds, ownerId);

  console.log('\nXong.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
