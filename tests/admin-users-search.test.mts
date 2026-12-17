/**
 * Tìm kiếm / lọc user ở dashboard (GET /api/admin/users).
 *   npx tsx --experimental-test-module-mocks --test tests/admin-users-search.test.mts
 */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';

let lastArgs: any = null;
let isAdmin = true;

mock.module('@/lib/prisma', {
  defaultExport: {
    user: {
      findMany: async (args: any) => {
        lastArgs = args;
        return [{ id: 'u1', email: 'a@b.vn', password: 'secret', role: null }];
      },
      count: async () => 1,
    },
  },
});
mock.module('@/lib/auth', { namedExports: { checkAdmin: async () => isAdmin } });
mock.module('@/lib/account', { namedExports: { AccountError: class extends Error {}, createAccountAsAdmin: async () => ({}) } });

const { GET } = await import('@/app/api/admin/users/route');
const get = (qs: string) => GET(new Request(`http://x/api/admin/users?${qs}`));
const ROLE = '11111111-1111-4111-8111-111111111111';

test('q tìm theo tên, email, SĐT (không phân biệt hoa thường); trả tổng theo bộ lọc', async () => {
  const res = await get('q=%20Kien%20&page=1&limit=10');
  assert.equal(res.status, 200);
  const where = lastArgs.where;
  assert.deepEqual(where.OR, [
    { username: { contains: 'Kien', mode: 'insensitive' } },
    { email: { contains: 'Kien', mode: 'insensitive' } },
    { phoneNumber: { contains: 'Kien' } },
  ]);
  const body = await res.json();
  assert.equal(body.pagination.total, 1);
  assert.equal(body.data[0].password, undefined);
});

test('q là UUID → tìm cả theo ID', async () => {
  await get(`q=${ROLE}`);
  assert.deepEqual(lastArgs.where.OR.at(-1), { id: ROLE });
});

test('lọc theo vai trò và trạng thái; giá trị lạ bị bỏ qua', async () => {
  await get(`roleId=${ROLE}&status=locked`);
  assert.equal(lastArgs.where.roleId, ROLE);
  assert.equal(lastArgs.where.status, false);
  await get('roleId=none&status=active');
  assert.equal(lastArgs.where.roleId, null);
  assert.equal(lastArgs.where.status, true);
  await get("roleId=x'%20OR%201=1&status=weird");
  assert.deepEqual(lastArgs.where, {});
});

test('page/limit được giới hạn hợp lệ', async () => {
  await get('page=-3&limit=100000');
  assert.equal(lastArgs.skip, 0);
  assert.equal(lastArgs.take, 100);
});

test('không phải admin → 403', async () => {
  isAdmin = false;
  assert.equal((await get('q=a')).status, 403);
  isAdmin = true;
});
