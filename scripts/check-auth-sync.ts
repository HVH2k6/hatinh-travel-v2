/**
 * So khớp tài khoản Supabase Auth (auth.users) với bảng public."User". CHỈ ĐỌC.
 *   npx tsx --env-file=.env scripts/check-auth-sync.ts
 */
import prisma from '../lib/prisma';

type Row = { id: string; email: string | null };

async function main() {
  const auth = await prisma.$queryRaw<(Row & { confirmed: boolean; provider: string | null })[]>`
    SELECT id::text, lower(email) AS email, (email_confirmed_at IS NOT NULL) AS confirmed,
           raw_app_meta_data->>'provider' AS provider
    FROM auth.users`;
  const pub = await prisma.$queryRaw<(Row & { has_password: boolean })[]>`
    SELECT id::text, lower(email) AS email, (password IS NOT NULL) AS has_password FROM public."User"`;

  const authById = new Map(auth.map((a) => [a.id, a]));
  const pubById = new Map(pub.map((p) => [p.id, p]));
  const authByEmail = new Map(auth.map((a) => [a.email, a]));

  const onlyAuth = auth.filter((a) => !pubById.has(a.id));
  const onlyPub = pub.filter((p) => !authById.has(p.id));
  const emailMismatch = pub.filter((p) => authById.has(p.id) && authById.get(p.id)!.email !== p.email);
  const idMismatch = onlyPub.filter((p) => p.email && authByEmail.has(p.email));

  console.log(`auth.users: ${auth.length} | public.User: ${pub.length} | khớp id: ${pub.length - onlyPub.length}`);
  console.log(`\n[1] Có trong auth.users nhưng KHÔNG có trong User (${onlyAuth.length}):`);
  onlyAuth.forEach((a) => console.log(`   ${a.id}  ${a.email}  confirmed=${a.confirmed} provider=${a.provider}`));
  console.log(`\n[2] Có trong User nhưng KHÔNG có trong auth.users → không đăng nhập được (${onlyPub.length}):`);
  onlyPub.forEach((p) => console.log(`   ${p.id}  ${p.email}  password_hash=${p.has_password}${p.email && authByEmail.has(p.email) ? `  (auth có cùng email, id ${authByEmail.get(p.email)!.id})` : ''}`));
  console.log(`\n[3] Cùng id nhưng khác email (${emailMismatch.length}):`);
  emailMismatch.forEach((p) => console.log(`   ${p.id}  User=${p.email}  auth=${authById.get(p.id)!.email}`));
  console.log(`\n[4] Cùng email nhưng khác id (${idMismatch.length})`);
  console.log(`\nUser có cột password (bcrypt) khác NULL: ${pub.filter((p) => p.has_password).length}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
