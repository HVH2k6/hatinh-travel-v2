/**
 * Tạo bù cửa hàng cho hồ sơ "Cửa hàng đặc sản" đã duyệt mà chưa có cửa hàng.
 *   npx tsx --experimental-test-module-mocks --test tests/ensure-shop.test.mts
 */
import { test, mock, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

type App = { user_id: string; type: string | null; status: string; shop_name: string; phone_number: string; description: string | null; updated_at: Date };
const db = { shops: [] as any[], apps: [] as App[] };

const fake: any = {
  shop: {
    findUnique: async ({ where }: any) => db.shops.find((s) => s.user_id === where.user_id) ?? null,
    create: async ({ data }: any) => {
      const s = { id: `shop-${db.shops.length + 1}`, user_id: data.user_id, status: data.status, phone_number: data.phone_number, translations: [data.translations.create] };
      db.shops.push(s);
      return { id: s.id, status: s.status };
    },
  },
  seller_Application: {
    findFirst: async ({ where }: any) =>
      db.apps
        .filter((a) => a.user_id === where.user_id && a.status === where.status && (a.type === 'shop' || a.type === null))
        .sort((x, y) => +y.updated_at - +x.updated_at)[0] ?? null,
  },
};
fake.$transaction = async (fn: any) => fn(fake);
mock.module('@/lib/prisma', { defaultExport: fake });

const { getOrRepairShop } = await import('@/lib/seller/ensure-shop');

const app = (over: Partial<App> = {}): App => ({
  user_id: 'u1', type: 'shop', status: 'approved', shop_name: 'Cu Đơ Sen Quê', phone_number: '0900000000', description: null, updated_at: new Date(), ...over,
});

beforeEach(() => {
  db.shops = [];
  db.apps = [];
});

test('hồ sơ cửa hàng đã duyệt, chưa có shop → tạo shop active với tên và slug từ hồ sơ', async () => {
  db.apps = [app()];
  const shop = await getOrRepairShop('u1');
  assert.equal(shop?.status, 'active');
  assert.equal(db.shops.length, 1);
  assert.equal(db.shops[0].translations[0].name, 'Cu Đơ Sen Quê');
  assert.match(db.shops[0].translations[0].slug, /^cu-do-sen-que-\d{4}$/);
});

test('đã có shop → trả shop sẵn có, không tạo thêm', async () => {
  db.apps = [app()];
  db.shops = [{ id: 'old', user_id: 'u1', status: 'inactive' }];
  assert.deepEqual(await getOrRepairShop('u1'), db.shops[0]);
  assert.equal(db.shops.length, 1);
});

test('không tạo shop cho hồ sơ chưa duyệt, bị từ chối, hay hồ sơ HDV / dịch vụ', async () => {
  db.apps = [app({ status: 'pending' }), app({ status: 'rejected' }), app({ type: 'guide' }), app({ type: 'service' })];
  assert.equal(await getOrRepairShop('u1'), null);
  assert.equal(db.shops.length, 0);
});
