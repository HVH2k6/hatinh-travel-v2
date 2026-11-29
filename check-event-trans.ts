import prisma from './lib/prisma';

async function check() {
  const cols: any = await prisma.$queryRawUnsafe(
    "SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'Event_Translation'"
  );
  console.log('Event_Translation columns:', cols.map((c: any) => c.column_name));
}

check().catch(console.error).finally(() => prisma.$disconnect());
