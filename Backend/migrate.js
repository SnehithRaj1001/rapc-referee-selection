require('dotenv').config();
const { Pool } = require('pg');
const pool = new Pool({
  host:     process.env.DB_HOST || 'localhost',
  port:     parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'referee_db',
  user:     process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'password',
});

async function migrate() {
  const client = await pool.connect();
  try {
    // 1. Rename the column
    try {
      await client.query(`ALTER TABLE records RENAME COLUMN opened_by_faculty_staff TO opened_by_rapc_staff`);
      console.log('Renamed opened_by_faculty_staff -> opened_by_rapc_staff');
    } catch (e) {
      console.log('Column rename skipped (may already be renamed or not exist):', e.message);
    }

    // 2. Drop existing CHECK constraint on role and add the new one
    try {
      const { rows } = await client.query(`
        SELECT conname
        FROM pg_constraint
        WHERE conrelid = 'users'::regclass AND contype = 'c'
      `);
      for (const row of rows) {
        if (row.conname.includes('role')) {
            await client.query(`ALTER TABLE users DROP CONSTRAINT "${row.conname}"`);
            console.log(`Dropped constraint: ${row.conname}`);
        }
      }
      await client.query(`ALTER TABLE users ADD CHECK (role IN ('admin', 'vc', 'rapcStaff'))`);
      console.log('Added new CHECK constraint for roles');
    } catch (e) {
      console.log('Constraint update issue:', e.message);
    }

    // 3. Update existing data
    try {
      const res = await client.query(`UPDATE users SET role = 'rapcStaff' WHERE role = 'facultyStaff'`);
      console.log(`Updated ${res.rowCount} users to rapcStaff`);
    } catch (e) {
      console.log('Data update issue:', e.message);
    }
  } finally {
    client.release();
    pool.end();
  }
}
migrate();
