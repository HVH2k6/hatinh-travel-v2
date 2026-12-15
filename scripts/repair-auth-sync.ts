/**
 * Đồng bộ lại Supabase Auth (auth.users) và bảng public."User".
 *
 *   npx tsx --env-file=.env scripts/repair-auth-sync.ts           # chỉ in ra việc sẽ làm
 *   npx tsx --env-file=.env scripts/repair-auth-sync.ts --apply   # ghi thật
 *
 * - User có mà Auth chưa có (vd. tạo bởi seed / admin bản cũ): tạo tài khoản Auth CÙNG id, giữ nguyên mật khẩu
 *   cũ bằng password_hash (bcrypt) rồi xoá cột User.password. Cần SUPABASE_SERVICE_ROLE_KEY.
 * - Auth có mà User chưa có (vd. đăng ký lỗi giữa chừng): tạo hồ sơ User cùng id.
 */
import prisma from '../lib/prisma';
import { ensureAppUser, supabaseAdmin } from '../lib/account';

const APPLY = process.argv.includes('--apply');
const isBcrypt = (h: string | null) => !!h && /^\$2[aby]\$\d{2}\$/.test(h);

async function main() {
  const authUsers = await prisma.$queryRaw<{ id: string; email: string | null; raw_user_meta_data: Record<string, unknown> | null }[]>`
    SELECT id::text, email, raw_user_meta_data FROM auth.users`;
  const appUsers = await prisma.user.findMany({ select: { id: true, email: true, password: true } });

  const authIds = new Set(authUsers.map((u) => u.id));
  const appIds = new Set(appUsers.map((u) => u.id));
  const missingAuth = appUsers.filter((u) => !authIds.has(u.id));
  const missingApp = authUsers.filter((u) => !appIds.has(u.id));
  const staleHash = appUsers.filter((u) => authIds.has(u.id) && u.password);

  console.log(`${APPLY ? 'GHI THẬT' : 'CHẠY THỬ (thêm --apply để ghi)'}\n`);
  console.log(`Tạo tài khoản Auth cho ${missingAuth.length} User:`);
  missingAuth.forEach((u) => console.log(`  ${u.id}  ${u.email}  ${isBcrypt(u.password) ? 'giữ mật khẩu cũ' : 'KHÔNG có mật khẩu → phải dùng "Quên mật khẩu"'}`));
  console.log(`Tạo hồ sơ User cho ${missingApp.length} tài khoản Auth:`);
  missingApp.forEach((u) => console.log(`  ${u.id}  ${u.email}`));
  console.log(`Xoá bản băm thừa ở User.password (đã có Auth): ${staleHash.length}`);

  if (!APPLY) return;

  if (missingAuth.length) {
    const admin = supabaseAdmin();
    if (!admin) throw new Error('Thiếu SUPABASE_SERVICE_ROLE_KEY trong .env');
    for (const u of missingAuth) {
      if (!u.email) {
        console.log(`  bỏ qua ${u.id}: không có email`);
        continue;
      }
      const { error } = await admin.auth.admin.createUser({
        id: u.id,
        email: u.email.toLowerCase(),
        email_confirm: true,
        ...(isBcrypt(u.password) ? { password_hash: u.password! } : {}),
      });
      if (error) {
        console.log(`  LỖI ${u.email}: ${error.message}`);
        continue;
      }
      await prisma.user.update({ where: { id: u.id }, data: { password: null, updatedAt: new Date() } });
      console.log(`  ✓ ${u.email}`);
    }
  }

  for (const u of missingApp) {
    try {
      await ensureAppUser({ id: u.id, email: u.email ?? undefined, user_metadata: u.raw_user_meta_data ?? {} });
      console.log(`  ✓ User ${u.email}`);
    } catch (e) {
      console.log(`  LỖI User ${u.email}: ${(e as Error).message}`);
    }
  }

  if (staleHash.length) {
    await prisma.user.updateMany({ where: { id: { in: staleHash.map((u) => u.id) } }, data: { password: null } });
  }
  console.log('\nXong. Chạy scripts/check-auth-sync.ts để kiểm tra lại.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
