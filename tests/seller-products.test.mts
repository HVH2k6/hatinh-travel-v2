/**
 * Test API sản phẩm của người bán (web + dashboard) với DB giả lập.
 *   npm run test:seller
 */
import { test, mock, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

type T = { id: string; product_id: string; language_code: string; name: string; slug: string; description: string | null };
type P = { id: string; shop_id: string; price: number; image: string; list_image: string[]; status: string; is_featured: boolean; unit_id: string | null };
const db = { shops: [] as { id: string; user_id: string; status: string }[], products: [] as P[], translations: [] as T[] };
let currentUser: string | null = null;

const withTr = (p: P) => ({ ...p, translations: db.translations.filter((t) => t.product_id === p.id) });
const matchWhere = (p: P, w: any) =>
  (w.id === undefined || p.id === w.id) &&
  (w.shop_id === undefined || p.shop_id === w.shop_id) &&
  (w.status === undefined || (typeof w.status === 'string' ? p.status === w.status : p.status !== w.status.not));

const prismaFake: any = {
  shop: { findUnique: async ({ where }: any) => db.shops.find((s) => s.user_id === where.user_id) ?? null },
  product: {
    create: async ({ data }: any) => {
      const p: P = { id: randomUUID(), shop_id: data.shop_id, price: data.price, image: data.image, list_image: data.list_image, status: data.status, is_featured: data.is_featured, unit_id: data.unit_id };
      db.products.push(p);
      for (const t of data.translations.create) db.translations.push({ id: randomUUID(), product_id: p.id, ...t });
      return withTr(p);
    },
    findFirst: async ({ where }: any) => {
      const p = db.products.find((x) => matchWhere(x, where));
      return p ? withTr(p) : null;
    },
    findMany: async ({ where }: any) => db.products.filter((x) => matchWhere(x, where)).map(withTr),
    count: async ({ where }: any) => db.products.filter((x) => matchWhere(x, where)).length,
    update: async ({ where, data }: any) => {
      const p = db.products.find((x) => x.id === where.id)!;
      const { updated_at, ...rest } = data;
      Object.assign(p, rest);
      return withTr(p);
    },
  },
  product_Translation: {
    findFirst: async ({ where }: any) =>
      db.translations.find(
        (t) => t.slug === where.slug && t.language_code === where.language_code && (!where.product_id || t.product_id !== where.product_id.not),
      ) ?? null,
    update: async ({ where, data }: any) => {
      const t = db.translations.find((x) => x.id === where.id)!;
      const { updated_at, ...rest } = data;
      Object.assign(t, rest);
      return t;
    },
    create: async ({ data }: any) => {
      const t = { id: randomUUID(), ...data };
      db.translations.push(t);
      return t;
    },
  },
};
prismaFake.$transaction = async (fn: any) => fn(prismaFake);

mock.module('@/lib/prisma', { defaultExport: prismaFake });
mock.module('@/lib/auth', { namedExports: { checkUser: async () => currentUser } });

const list = await import('@/app/api/seller/products/route');
const one = await import('@/app/api/seller/products/[id]/route');

const req = (method: string, body?: unknown) =>
  new Request('http://x/api/seller/products?page=1&limit=50', { method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const IMG = 'https://p16-lp-sg.ibyteimg.com/origin/a';
const IMG2 = 'https://p16-lp-sg.ibyteimg.com/origin/b';
const valid = (over: Record<string, unknown> = {}) => ({
  price: 120000,
  image: IMG,
  list_image: [IMG, IMG2],
  status: 'active',
  is_featured: false,
  unit_id: null,
  translations: [{ language_code: 'vi', name: 'Kẹo cu đơ Hà Tĩnh', description: 'Ngon' }],
  ...over,
});

beforeEach(() => {
  db.shops = [
    { id: 'shop-a', user_id: 'seller-a', status: 'active' },
    { id: 'shop-b', user_id: 'seller-b', status: 'active' },
    { id: 'shop-locked', user_id: 'seller-locked', status: 'inactive' },
  ];
  db.products = [];
  db.translations = [];
  currentUser = 'seller-a';
});

test('thêm sản phẩm: lưu đủ thông tin, slug không dấu, ảnh đại diện nằm trong bộ ảnh', async () => {
  const res = await list.POST(req('POST', valid()));
  assert.equal(res.status, 200);
  const p = db.products[0];
  assert.equal(p.shop_id, 'shop-a');
  assert.deepEqual(p.list_image, [IMG, IMG2]);
  assert.equal(db.translations[0].slug, 'keo-cu-do-ha-tinh');
});

test('thêm sản phẩm trùng tên → slug thêm -2, không lỗi trùng', async () => {
  await list.POST(req('POST', valid()));
  await list.POST(req('POST', valid()));
  assert.deepEqual(db.translations.map((t) => t.slug), ['keo-cu-do-ha-tinh', 'keo-cu-do-ha-tinh-2']);
});

test('thêm sản phẩm: dữ liệu sai → 400 với thông báo rõ, không ghi DB', async () => {
  const cases = [
    valid({ translations: [] }),
    valid({ translations: [{ language_code: 'en', name: 'Candy' }] }),
    valid({ price: -1 }),
    valid({ image: '', list_image: [] }),
    valid({ image: 'http://insecure/a.png' }),
    valid({ status: 'deleted' }),
  ];
  for (const body of cases) {
    const res = await list.POST(req('POST', body));
    assert.equal(res.status, 400, JSON.stringify(body));
    assert.ok((await res.json()).message);
  }
  assert.equal(db.products.length, 0);
});

test('chưa đăng nhập → 401; shop bị khoá / không có shop → 403', async () => {
  currentUser = null;
  assert.equal((await list.POST(req('POST', valid()))).status, 401);
  currentUser = 'seller-locked';
  assert.equal((await list.POST(req('POST', valid()))).status, 403);
  currentUser = 'no-shop';
  assert.equal((await list.GET(req('GET'))).status, 403);
});

test('sửa sản phẩm (PUT, dashboard dùng): đổi tên → đổi slug; giữ tên → giữ slug', async () => {
  await list.POST(req('POST', valid()));
  const id = db.products[0].id;
  let res = await one.PUT(req('PUT', valid({ price: 99000 })), ctx(id));
  assert.equal(res.status, 200);
  assert.equal(db.products[0].price, 99000);
  assert.equal(db.translations[0].slug, 'keo-cu-do-ha-tinh');
  res = await one.PUT(req('PUT', valid({ translations: [{ language_code: 'vi', name: 'Kẹo cu đơ đặc biệt' }] })), ctx(id));
  assert.equal(res.status, 200);
  assert.equal(db.translations[0].slug, 'keo-cu-do-dac-biet');
});

test('PUT từ dashboard chỉ gửi 1 ảnh (không có list_image) → giữ bộ ảnh cũ', async () => {
  await list.POST(req('POST', valid()));
  const id = db.products[0].id;
  const { list_image, ...body } = valid({ image: IMG2 });
  await one.PUT(req('PUT', body), ctx(id));
  assert.equal(db.products[0].image, IMG2);
  assert.deepEqual(db.products[0].list_image, [IMG2, IMG]);
});

test('PUT thêm bản dịch mới (en) → tạo bản dịch, giữ bản vi', async () => {
  await list.POST(req('POST', valid()));
  const id = db.products[0].id;
  await one.PUT(req('PUT', valid({ translations: [{ language_code: 'vi', name: 'Kẹo cu đơ Hà Tĩnh' }, { language_code: 'en', name: 'Cu Do candy' }] })), ctx(id));
  assert.deepEqual(db.translations.map((t) => `${t.language_code}:${t.slug}`).sort(), ['en:cu-do-candy', 'vi:keo-cu-do-ha-tinh']);
});

test('không sửa / xem / xoá được sản phẩm của shop khác → 404', async () => {
  await list.POST(req('POST', valid()));
  const id = db.products[0].id;
  currentUser = 'seller-b';
  assert.equal((await one.GET(req('GET'), ctx(id))).status, 404);
  assert.equal((await one.PUT(req('PUT', valid({ price: 1 })), ctx(id))).status, 404);
  assert.equal((await one.PATCH(req('PATCH', { is_featured: true }), ctx(id))).status, 404);
  assert.equal((await one.DELETE(req('DELETE'), ctx(id))).status, 404);
  assert.equal(db.products[0].price, 120000);
  assert.equal((await one.GET(req('GET'), ctx('not-a-uuid'))).status, 404);
});

test('PATCH: bật nổi bật / tạm ẩn được; trạng thái lạ → 400', async () => {
  await list.POST(req('POST', valid()));
  const id = db.products[0].id;
  assert.equal((await one.PATCH(req('PATCH', { is_featured: true }), ctx(id))).status, 200);
  assert.equal((await one.PATCH(req('PATCH', { status: 'inactive' }), ctx(id))).status, 200);
  assert.equal(db.products[0].is_featured, true);
  assert.equal(db.products[0].status, 'inactive');
  assert.equal((await one.PATCH(req('PATCH', { status: 'deleted' }), ctx(id))).status, 400);
});

test('xoá: xoá mềm, biến mất khỏi danh sách và không sửa được nữa', async () => {
  await list.POST(req('POST', valid()));
  await list.POST(req('POST', valid({ translations: [{ language_code: 'vi', name: 'Mè xửng' }] })));
  const id = db.products[0].id;
  assert.equal((await one.DELETE(req('DELETE'), ctx(id))).status, 200);
  assert.equal(db.products[0].status, 'deleted');
  const body = await (await list.GET(req('GET'))).json();
  assert.equal(body.total, 1);
  assert.equal(body.data.length, 1);
  assert.equal((await one.PUT(req('PUT', valid()), ctx(id))).status, 404);
});
