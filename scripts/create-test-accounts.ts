/**
 * Tạo N tài khoản test (role User) với email ngẫu nhiên @hatinh.test — đi qua Supabase Auth + bảng User.
 *   npx tsx --env-file=.env scripts/create-test-accounts.ts <số lượng> <mật khẩu>
 * Cần SUPABASE_SERVICE_ROLE_KEY. Email đã xác nhận sẵn, không gửi thư.
 */
import { randomBytes } from 'node:crypto';
import prisma from '../lib/prisma';
import { createAccountAsAdmin } from '../lib/account';

const count = Number(process.argv[2] ?? 10);
const password = process.argv[3];

async function main() {
  if (!password) throw new Error('Thiếu mật khẩu: create-test-accounts.ts <số lượng> <mật khẩu>');
  for (let i = 0; i < count; i++) {
    const tag = randomBytes(4).toString('hex');
    const email = `test.${tag}@hatinh.test`;
    const user = await createAccountAsAdmin({ email, password, username: `Test ${tag}` });
    console.log(`${user.email}\t${user.id}`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
