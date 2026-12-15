/**
 * Test luồng tạo / sửa / đăng nhập tài khoản với DB + Supabase GIẢ LẬP (không đụng DB thật).
 *   npm run test:account
 */
import { test, mock, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

// ---------------- DB giả (bảng User + Role) ----------------
type U = { id: string; email: string | null; username: string | null; password: string | null; roleId: string | null; status: boolean; [k: string]: unknown };
const db = { users: [] as U[], failNextUserCreate: false };
const ROLE_USER = 'role-user';

const matchEmail = (cond: unknown, email: string | null) => {
  if (cond === undefined) return true;
  if (typeof cond === 'string') return email === cond;
  const c = cond as { equals: string; mode?: string };
  return c.mode === 'insensitive' ? email?.toLowerCase() === c.equals.toLowerCase() : email === c.equals;
};
const matches = (u: U, where: Record<string, any>) =>
  (where.id === undefined || (typeof where.id === 'string' ? u.id === where.id : u.id !== where.id.not)) && matchEmail(where.email, u.email);

const prismaFake = {
  user: {
    findUnique: async ({ where }: any) => db.users.find((u) => (where.id ? u.id === where.id : u.email === where.email)) ?? null,
    findFirst: async ({ where }: any) => db.users.find((u) => matches(u, where)) ?? null,
    create: async ({ data }: any) => {
      if (db.failNextUserCreate) {
        db.failNextUserCreate = false;
        throw new Error('DB down');
      }
      if (data.email && db.users.some((u) => u.email === data.email)) throw new Error('Unique constraint failed on email');
      const u: U = { id: data.id ?? randomUUID(), username: null, password: null, roleId: null, status: true, ...data };
      db.users.push(u);
      return u;
    },
    update: async ({ where, data }: any) => {
      const u = db.users.find((x) => x.id === where.id);
      if (!u) throw new Error('Record not found');
      Object.assign(u, data);
      return u;
    },
  },
  role: { findFirst: async () => ({ id: ROLE_USER, name: 'User' }) },
};

// ---------------- Supabase Auth giả ----------------
type A = { id: string; email: string; password: string; confirmed: boolean; user_metadata: Record<string, unknown> };
const auth = { users: [] as A[], serviceKey: true as boolean, calls: [] as string[] };
const err = (message: string, code?: string, status = 400) => ({ message, code, status });
const asUser = (a: A) => ({ id: a.id, email: a.email, user_metadata: a.user_metadata, identities: [{ provider: 'email' }] });

const supabaseFake = {
  auth: {
    signUp: async ({ email, password, options }: any) => {
      auth.calls.push('signUp');
      if (auth.users.some((u) => u.email === email)) {
        // Hành vi thật của Supabase khi bật xác nhận email: trả user giả, identities rỗng, id ngẫu nhiên
        return { data: { user: { id: randomUUID(), email, identities: [] }, session: null }, error: null };
      }
      const a: A = { id: randomUUID(), email, password, confirmed: false, user_metadata: options?.data ?? {} };
      auth.users.push(a);
      return { data: { user: asUser(a), session: null }, error: null };
    },
    signInWithPassword: async ({ email, password }: any) => {
      const a = auth.users.find((u) => u.email === email && u.password === password);
      if (!a) return { data: { session: null, user: null }, error: err('Invalid login credentials') };
      return { data: { session: { access_token: 'at', refresh_token: 'rt' }, user: asUser(a) }, error: null };
    },
    admin: {
      createUser: async ({ email, password, email_confirm, user_metadata }: any) => {
        auth.calls.push('admin.createUser');
        if (auth.users.some((u) => u.email === email)) return { data: { user: null }, error: err('A user with this email address has already been registered', 'email_exists', 422) };
        const a: A = { id: randomUUID(), email, password, confirmed: !!email_confirm, user_metadata: user_metadata ?? {} };
        auth.users.push(a);
        return { data: { user: asUser(a) }, error: null };
      },
      deleteUser: async (id: string) => {
        auth.calls.push('admin.deleteUser');
        auth.users = auth.users.filter((u) => u.id !== id);
        return { error: null };
      },
      updateUserById: async (id: string, attrs: any) => {
        auth.calls.push('admin.updateUserById');
        const a = auth.users.find((u) => u.id === id);
        if (!a) return { data: { user: null }, error: err('User not found', 'user_not_found', 404) };
        if (attrs.email && auth.users.some((u) => u.email === attrs.email && u.id !== id)) return { data: { user: null }, error: err('Email exists', 'email_exists', 422) };
        if (attrs.email) a.email = attrs.email;
        if (attrs.password) a.password = attrs.password;
        return { data: { user: asUser(a) }, error: null };
      },
    },
  },
};

// ---------------- Thay các module thật bằng bản giả ----------------
let isAdmin = true;
mock.module('@/lib/prisma', { defaultExport: prismaFake });
// lib/*.ts được tsx biên dịch dạng CommonJS (require) → mock cả bản CJS lẫn bản ESM của gói
const supabaseMock = { namedExports: { createClient: () => supabaseFake } };
mock.module(import.meta.resolve('@supabase/supabase-js'), supabaseMock);
mock.module(pathToFileURL(createRequire(import.meta.url).resolve('@supabase/supabase-js')).href, supabaseMock);
mock.module('@/lib/auth', { namedExports: { checkAdmin: async () => isAdmin } });
mock.module('next/headers', { namedExports: { cookies: async () => ({ get: () => undefined, set: () => {} }) } });
mock.module('@/lib/auth-session', {
  namedExports: {
    createStatelessSupabase: () => supabaseFake,
    getSiteOrigin: async () => 'http://localhost:3000',
    setAuthCookies: () => {},
  },
});

const account = await import('@/lib/account');
const adminUsers = await import('@/app/api/admin/users/route');
const adminUser = await import('@/app/api/admin/users/[id]/route');
const actions = await import('@/actions/handle-auth');
const registerApi = await import('@/app/api/auth/register/route');
const loginApi = await import('@/app/api/auth/login/route');

const json = (body: unknown) => new Request('http://x', { method: 'POST', body: JSON.stringify(body) });
const params = (id: string) => ({ params: Promise.resolve({ id }) });
const authOf = (email: string) => auth.users.find((u) => u.email === email);
const userOf = (email: string) => db.users.find((u) => u.email === email);
/** Bất biến chính: mỗi tài khoản Auth có đúng 1 User cùng id + cùng email, và ngược lại; User.password luôn NULL */
function assertInSync() {
  assert.equal(db.users.length, auth.users.length, 'số bản ghi User và Auth phải bằng nhau');
  for (const u of db.users) {
    const a = auth.users.find((x) => x.id === u.id);
    assert.ok(a, `User ${u.email} không có tài khoản Auth cùng id`);
    assert.equal(a.email, u.email, 'email User và Auth phải trùng');
    assert.equal(u.password, null, 'User.password phải NULL (mật khẩu chỉ nằm ở Supabase Auth)');
  }
}

beforeEach(() => {
  db.users = [];
  db.failNextUserCreate = false;
  auth.users = [];
  auth.calls = [];
  isAdmin = true;
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://supabase.local';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-key';
});

// =============== Admin tạo tài khoản (dashboard → POST /api/admin/users) ===============
test('admin tạo user: Auth và User cùng id, cùng email, đăng nhập được, User.password NULL', async () => {
  const res = await adminUsers.POST(json({ email: '  New.User@Mail.com ', password: '123456', username: 'new', roleId: 'r1' }));
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.data.password, undefined, 'không trả mật khẩu ra API');
  assertInSync();
  assert.equal(userOf('new.user@mail.com')?.roleId, 'r1');
  assert.equal(authOf('new.user@mail.com')?.confirmed, true, 'admin tạo → email đã xác nhận');
  const login = await actions.handleServerLogin({ email: 'NEW.USER@mail.com', password: '123456' }, 'vi');
  assert.equal(login.success, true, 'tài khoản admin tạo phải đăng nhập được');
});

test('admin tạo user: email trùng (khác hoa/thường) → 400, không tạo gì thêm', async () => {
  await adminUsers.POST(json({ email: 'a@x.com', password: '123456' }));
  const res = await adminUsers.POST(json({ email: 'A@X.com', password: '123456' }));
  assert.equal(res.status, 400);
  assert.equal(auth.users.length, 1);
  assertInSync();
});

test('admin tạo user: email đã có trong Auth nhưng chưa có User → 400, không tạo User lệch', async () => {
  auth.users.push({ id: randomUUID(), email: 'ghost@x.com', password: 'x', confirmed: true, user_metadata: {} });
  const res = await adminUsers.POST(json({ email: 'ghost@x.com', password: '123456' }));
  assert.equal(res.status, 400);
  assert.equal(db.users.length, 0);
});

test('admin tạo user: ghi User lỗi → xoá tài khoản Auth vừa tạo (không để lại bản ghi mồ côi)', async () => {
  db.failNextUserCreate = true;
  const res = await adminUsers.POST(json({ email: 'b@x.com', password: '123456' }));
  assert.equal(res.status, 500);
  assert.ok(auth.calls.includes('admin.deleteUser'));
  assert.equal(auth.users.length, 0);
  assert.equal(db.users.length, 0);
});

test('admin tạo user: thiếu SUPABASE_SERVICE_ROLE_KEY → báo lỗi rõ, không tạo User không đăng nhập được', async () => {
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  const res = await adminUsers.POST(json({ email: 'c@x.com', password: '123456' }));
  assert.equal(res.status, 500);
  assert.match((await res.json()).message, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.equal(db.users.length, 0);
});

test('admin tạo user: thiếu email/mật khẩu, mật khẩu < 6 ký tự, không phải admin', async () => {
  assert.equal((await adminUsers.POST(json({ email: 'd@x.com' }))).status, 400);
  assert.equal((await adminUsers.POST(json({ email: 'd@x.com', password: '123' }))).status, 400);
  isAdmin = false;
  assert.equal((await adminUsers.POST(json({ email: 'd@x.com', password: '123456' }))).status, 403);
  assert.equal(auth.users.length + db.users.length, 0);
});

// =============== Admin sửa tài khoản (PUT /api/admin/users/:id) ===============
test('admin đổi mật khẩu: cập nhật ở Supabase Auth, đăng nhập bằng mật khẩu mới được, cũ thì không', async () => {
  await adminUsers.POST(json({ email: 'e@x.com', password: 'old-pass' }));
  const id = userOf('e@x.com')!.id;
  const res = await adminUser.PUT(json({ password: 'new-pass' }), params(id));
  assert.equal(res.status, 200);
  assertInSync();
  assert.equal((await actions.handleServerLogin({ email: 'e@x.com', password: 'new-pass' }, 'vi')).success, true);
  assert.equal((await actions.handleServerLogin({ email: 'e@x.com', password: 'old-pass' }, 'vi')).success, false);
});

test('admin đổi email: Auth và User cùng đổi', async () => {
  await adminUsers.POST(json({ email: 'f@x.com', password: '123456' }));
  const id = userOf('f@x.com')!.id;
  assert.equal((await adminUser.PUT(json({ email: 'F2@x.com' }), params(id))).status, 200);
  assertInSync();
  assert.ok(userOf('f2@x.com') && authOf('f2@x.com'));
});

test('admin đổi email trùng tài khoản khác → 400, không đổi gì', async () => {
  await adminUsers.POST(json({ email: 'g@x.com', password: '123456' }));
  await adminUsers.POST(json({ email: 'h@x.com', password: '123456' }));
  const res = await adminUser.PUT(json({ email: 'G@x.com' }), params(userOf('h@x.com')!.id));
  assert.equal(res.status, 400);
  assertInSync();
});

test('admin sửa user cũ chưa có trong Auth → báo lỗi rõ, User không bị đổi', async () => {
  db.users.push({ id: 'legacy', email: 'legacy@x.com', username: 'l', password: '$2b$10$abc', roleId: null, status: true });
  const res = await adminUser.PUT(json({ password: 'whatever1' }), params('legacy'));
  assert.equal(res.status, 400);
  assert.match((await res.json()).message, /repair-auth-sync/);
  assert.equal(userOf('legacy@x.com')!.password, '$2b$10$abc');
});

test('admin chỉ sửa username/role: không gọi Supabase Auth', async () => {
  await adminUsers.POST(json({ email: 'i@x.com', password: '123456' }));
  auth.calls = [];
  const res = await adminUser.PUT(json({ username: 'Tên mới', roleId: 'r2', email: 'i@x.com' }), params(userOf('i@x.com')!.id));
  assert.equal(res.status, 200);
  assert.deepEqual(auth.calls, []);
  assert.equal(userOf('i@x.com')!.username, 'Tên mới');
});

// =============== Đăng ký trên web ===============
test('đăng ký: User dùng chung id với Auth, password NULL, email chuẩn hoá', async () => {
  const r = await actions.handleServerRegister({ email: ' Reg@Mail.com', password: '123456', username: 'Reg' }, 'vi');
  assert.equal(r.success, true);
  assertInSync();
  assert.equal(userOf('reg@mail.com')!.username, 'Reg');
});

test('đăng ký: email đã có trong Auth (Supabase trả user giả) → báo lỗi, KHÔNG tạo User với id giả', async () => {
  auth.users.push({ id: randomUUID(), email: 'dup@x.com', password: 'x', confirmed: true, user_metadata: {} });
  const r = await actions.handleServerRegister({ email: 'dup@x.com', password: '123456' }, 'vi');
  assert.equal(r.success, false);
  assert.equal(db.users.length, 0);
});

test('đăng ký: email đã có trong User (khác hoa/thường) → báo lỗi, không gọi Supabase', async () => {
  await actions.handleServerRegister({ email: 'k@x.com', password: '123456' }, 'vi');
  auth.calls = [];
  const r = await actions.handleServerRegister({ email: 'K@X.COM', password: '123456' }, 'vi');
  assert.equal(r.success, false);
  assert.deepEqual(auth.calls, []);
});

test('đăng ký: ghi User lỗi → xoá tài khoản Auth vừa tạo', async () => {
  db.failNextUserCreate = true;
  const r = await actions.handleServerRegister({ email: 'l@x.com', password: '123456' }, 'vi');
  assert.equal(r.success, false);
  assert.equal(auth.users.length, 0);
  assert.equal(db.users.length, 0);
});

test('đăng ký: mật khẩu ngắn / thiếu email bị chặn', async () => {
  assert.equal((await actions.handleServerRegister({ email: 'm@x.com', password: '123' }, 'vi')).success, false);
  assert.equal((await actions.handleServerRegister({ email: '', password: '123456' }, 'vi')).success, false);
  assert.equal(auth.users.length, 0);
});

test('API /api/auth/register dùng chung logic: 201 khi thành công, 400 khi trùng', async () => {
  const ok = await registerApi.POST(json({ email: 'api@x.com', password: '123456', username: 'api' }));
  assert.equal(ok.status, 201);
  assertInSync();
  assert.equal((await registerApi.POST(json({ email: 'api@x.com', password: '123456' }))).status, 400);
});

// =============== Đăng nhập + tự đồng bộ ===============
test('đăng nhập: Auth có mà User chưa có → tự tạo User cùng id rồi đăng nhập được', async () => {
  auth.users.push({ id: randomUUID(), email: 'orphan@x.com', password: '123456', confirmed: true, user_metadata: { username: 'Mồ côi' } });
  const r = await actions.handleServerLogin({ email: 'orphan@x.com', password: '123456' }, 'vi');
  assert.equal(r.success, true);
  assertInSync();
  assert.equal(userOf('orphan@x.com')!.username, 'Mồ côi');
});

test('đăng nhập: email đã gắn với User khác id → từ chối, không gộp tài khoản', async () => {
  db.users.push({ id: 'other', email: 'conflict@x.com', username: null, password: null, roleId: null, status: true });
  auth.users.push({ id: randomUUID(), email: 'conflict@x.com', password: '123456', confirmed: true, user_metadata: {} });
  const r = await actions.handleServerLogin({ email: 'conflict@x.com', password: '123456' }, 'vi');
  assert.equal(r.success, false);
  assert.equal(db.users.length, 1);
});

test('đăng nhập: sai mật khẩu / tài khoản bị khoá', async () => {
  await adminUsers.POST(json({ email: 'n@x.com', password: '123456', status: false }));
  assert.equal((await actions.handleServerLogin({ email: 'n@x.com', password: 'sai' }, 'vi')).success, false);
  const locked = await actions.handleServerLogin({ email: 'n@x.com', password: '123456' }, 'vi');
  assert.equal(locked.success, false);
  assert.match(String(locked.error), /khóa/);
});

// =============== Google (ensureAppUser) ===============
test('Google lần đầu: tạo User cùng id, lấy tên + ảnh từ Google; lần sau không tạo trùng', async () => {
  const g = { id: randomUUID(), email: 'g@gmail.com', user_metadata: { full_name: 'Google Name' } };
  const u1 = await account.ensureAppUser(g, { avatar: 'https://lh3.googleusercontent.com/a=s256-c' });
  const u2 = await account.ensureAppUser(g);
  assert.equal(u1.id, g.id);
  assert.equal(u1.username, 'Google Name');
  assert.equal(u2.id, u1.id);
  assert.equal(db.users.length, 1);
});

test('API /api/auth/login: Auth có mà User chưa có → tự tạo User, trả token; email hoa vẫn đăng nhập được', async () => {
  auth.users.push({ id: randomUUID(), email: 'apilogin@x.com', password: '123456', confirmed: true, user_metadata: {} });
  const res = await loginApi.POST(json({ email: 'ApiLogin@X.com', password: '123456' }));
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.access_token, 'at');
  assert.equal(body.user.password, undefined);
  assertInSync();
});
