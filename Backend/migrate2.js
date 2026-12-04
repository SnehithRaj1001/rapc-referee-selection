require('dotenv').config();
const { Pool } = require('pg');
const pool = new Pool({
  host:     process.env.DB_HOST || 'localhost',
  port:     parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'referee_db',
  user:     process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'password',
});

async function run() {
  try {
    await pool.query(`ALTER TABLE users ADD CHECK (role IN ('admin', 'vc', 'rapcStaff'))`);
    console.log('Constraint added');
  } catch(e) {
    console.error(e.message);
  } finally {
    pool.end();
  }
}
run();
