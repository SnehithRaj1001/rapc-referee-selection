require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });
const pool = require('../db/pool');
const bcrypt = require('bcrypt');

async function seed() {
  console.log('Seeding administrative users with bcrypt...');
  try {
    // Default passwords are provided via env or use defaults.
    // Note: These passwords are never force-changed on first login.
    const adminPassword = process.env.ADMIN_DEFAULT_PASSWORD || 'Admin@1234';
    const vcPassword = process.env.VC_DEFAULT_PASSWORD || 'V.C.@1234';

    const adminHash = await bcrypt.hash(adminPassword, 10);
    const vcHash = await bcrypt.hash(vcPassword, 10);

    // Upsert Admin
    await pool.query(
      `INSERT INTO users (username, password_hash, role, full_name)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (username) 
       DO UPDATE SET password_hash = EXCLUDED.password_hash, full_name = EXCLUDED.full_name`,
      ['admin', adminHash, 'admin', 'System Administrator']
    );
    console.log('Admin user upserted.');

    // Upsert V. C.
    await pool.query(
      `INSERT INTO users (username, password_hash, role, full_name)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (username) 
       DO UPDATE SET password_hash = EXCLUDED.password_hash, full_name = EXCLUDED.full_name`,
      ['vc', vcHash, 'vc', 'V. C.']
    );
    console.log('V. C. user upserted.');

    console.log('Seeding completed successfully.');
  } catch (error) {
    console.error('Error seeding database:', error);
  } finally {
    await pool.end();
  }
}

seed();
