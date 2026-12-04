const router    = require('express').Router();
const bcrypt    = require('bcrypt');
const pool      = require('../db/pool');
const { authenticate, authorize } = require('../middleware/auth');

// GET /api/users/rapc-staff — list all RAPC staff (accessible to all authenticated users)
router.get('/rapc-staff', authenticate, async (req, res) => {
  try {
    const { rows } = await pool.query(
      "SELECT id, full_name, username FROM users WHERE role = 'rapcStaff' AND is_active = true ORDER BY full_name ASC"
    );
    res.json(rows);
  } catch (err) {
    console.error(err.message || err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// All other user management is admin-only
router.use(authenticate, authorize('admin'));

// GET /api/users — list all users
router.get('/', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT id, username, role, full_name, email, is_active, created_at FROM users ORDER BY created_at DESC'
    );
    res.json(rows);
  } catch (err) {
    console.error(err.message || err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/users/:id
router.get('/:id', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT id, username, role, full_name, email, is_active, created_at FROM users WHERE id = $1',
      [req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'User not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error(err.message || err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/users — create a new rapcStaff (admin creates these)
router.post('/', async (req, res) => {
  const { username, password, full_name, email, role } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }
  const complexityRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{8,}$/;
  if (!complexityRegex.test(password)) {
    return res.status(400).json({ error: 'Password must be at least 8 characters long, and include an uppercase letter, lowercase letter, number, and special character' });
  }

  // Admin can only create rapcStaff via this endpoint
  const allowedRoles = ['rapcStaff'];
  const assignedRole = allowedRoles.includes(role) ? role : 'rapcStaff';

  try {
    const hash = await bcrypt.hash(password, 10);
    const { rows } = await pool.query(
      `INSERT INTO users (username, password_hash, role, full_name, email)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, username, role, full_name, email, is_active, created_at`,
      [username.trim().toLowerCase(), hash, assignedRole, full_name || null, email || null]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Username already exists' });
    }
    console.error(err.message || err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PUT /api/users/:id — update a user (name, email, password, is_active)
router.put('/:id', async (req, res) => {
  const { full_name, email, password, is_active } = req.body;

  try {
    // Build dynamic SET clause
    const fields = [];
    const values = [];
    let idx = 1;

    if (full_name !== undefined) { fields.push(`full_name = $${idx++}`);  values.push(full_name); }
    if (email     !== undefined) { fields.push(`email = $${idx++}`);      values.push(email); }
    if (is_active !== undefined) { fields.push(`is_active = $${idx++}`);  values.push(is_active); }
    if (password)                { 
      const complexityRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{8,}$/;
      if (!complexityRegex.test(password)) {
        return res.status(400).json({ error: 'Password must be at least 8 characters long, and include an uppercase letter, lowercase letter, number, and special character' });
      }

      // Prevent admin from changing vc's password
      const { rows: check } = await pool.query('SELECT role FROM users WHERE id = $1', [req.params.id]);
      if (check[0] && check[0].role === 'vc') {
        return res.status(403).json({ error: 'Admin cannot change vc password. V. C. must change it themselves.' });
      }

      const hash = await bcrypt.hash(password, 10);
      fields.push(`password_hash = $${idx++}`);
      values.push(hash);
    }

    if (!fields.length) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    values.push(req.params.id);
    const { rows } = await pool.query(
      `UPDATE users SET ${fields.join(', ')} WHERE id = $${idx}
       RETURNING id, username, role, full_name, email, is_active, created_at`,
      values
    );
    if (!rows[0]) return res.status(404).json({ error: 'User not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error(err.message || err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /api/users/:id — hard delete (only for rapcStaff, not admin/vc)
router.delete('/:id', async (req, res) => {
  try {
    // Prevent deleting admin or vc accounts
    const { rows: check } = await pool.query('SELECT role FROM users WHERE id = $1', [req.params.id]);
    if (!check[0]) return res.status(404).json({ error: 'User not found' });
    if (['admin', 'vc'].includes(check[0].role)) {
      return res.status(403).json({ error: 'Cannot delete admin or vc accounts' });
    }

    await pool.query('DELETE FROM users WHERE id = $1', [req.params.id]);
    res.json({ message: 'User deleted' });
  } catch (err) {
    console.error(err.message || err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
