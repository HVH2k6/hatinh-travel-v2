/**
 * Admin sửa hồ sơ HDV (PATCH /api/admin/guides/[id]).
 *   npx tsx --experimental-test-module-mocks --test tests/admin-guide-profile.test.mts
 */
import { test, mock, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const ID = '11111111-1111-4111-8111-111111111111';
let guide: Record<string, unknown>;
let isAdmin = true;
const notifications: unknown[] = [];

mock.module('@/lib/prisma', {
  defaultExport: {
    guide_Profile: {
      findUnique: async ({ where }: any) => (where.id === ID ? { ...guide } : null),
      update: async ({ data }: any) => Object.assign(guide, data),
    },
  },
});
mock.module('@/lib/auth', { namedExports: { checkAdmin: async () => isAdmin } });
mock.module('@/lib/notifications', { namedExports: { createNotification: async (n: unknown) => notifications.push(n) } });

const { PATCH } = await import('@/app/api/admin/guides/[id]/route');
const call = (body: unknown, id = ID) =>
  PATCH(new Request('http://x', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }), {
    params: Promise.resolve({ id }),
  });

beforeEach(() => {
  isAdmin = true;
  notifications.length = 0;
  guide = { id: ID, user_id: 'u1', full_name: 'Nguyễn Trần Kiên', avatar_url: null, email: 'a@b.vn', is_active: true, is_verified: true };
});

test('admin đổi ảnh đại diện và thông tin hồ sơ', async () => {
  const res = await call({
    avatar_url: 'https://p16-lp-sg.ibyteimg.com/origin/x',
    full_name: '  Nguyễn Trần Kiên  ',
    daily_rate: '1200000',
    languages: ['vi', 'en'],
    areas: ['Nghi Xuân'],
  });
  assert.equal(res.status, 200);
  assert.equal(guide.avatar_url, 'https://p16-lp-sg.ibyteimg.com/origin/x');
  assert.equal(guide.full_name, 'Nguyễn Trần Kiên');
  assert.equal(guide.daily_rate, 1200000);
  assert.deepEqual(guide.areas, ['Nghi Xuân']);
  assert.equal(notifications.length, 0);
});

test('xoá ảnh riêng (chuỗi rỗng) → lưu null để dùng lại ảnh tài khoản; email rỗng → null', async () => {
  guide.avatar_url = 'https://old/a.png';
  assert.equal((await call({ avatar_url: '', email: '' })).status, 200);
  assert.equal(guide.avatar_url, null);
  assert.equal(guide.email, null);
});

test('dữ liệu sai → 400, không ghi', async () => {
  for (const body of [
    { avatar_url: 'http://insecure/a.png' },
    { avatar_url: 'javascript:alert(1)' },
    { full_name: 'A' },
    { email: 'not-an-email' },
    { languages: [] },
    { daily_rate: -5 },
    {},
  ]) {
    assert.equal((await call(body)).status, 400, JSON.stringify(body));
  }
  assert.equal(guide.avatar_url, null);
  assert.equal(guide.full_name, 'Nguyễn Trần Kiên');
});

test('bật/tắt hiển thị vẫn hoạt động và gửi thông báo', async () => {
  assert.equal((await call({ is_active: false, reason: 'Thẻ hết hạn' })).status, 200);
  assert.equal(guide.is_active, false);
  assert.equal(notifications.length, 1);
});

test('không phải admin → bị chặn; HDV không tồn tại → 404', async () => {
  isAdmin = false;
  assert.equal((await call({ full_name: 'Tên mới' })).status, 403);
  isAdmin = true;
  assert.equal((await call({ full_name: 'Tên mới' }, '22222222-2222-4222-8222-222222222222')).status, 404);
  assert.equal(guide.full_name, 'Nguyễn Trần Kiên');
});
