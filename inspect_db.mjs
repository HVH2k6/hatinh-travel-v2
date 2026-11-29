import 'dotenv/config';
import { Pool } from 'pg';

const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;
const pool = new Pool({ connectionString });

async function run() {
  const res = await pool.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'Event_Translation'");
  console.log('Columns:', res.rows);
  await pool.end();
}

run().catch(console.error);
