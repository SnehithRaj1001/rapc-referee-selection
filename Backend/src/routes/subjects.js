const router = require('express').Router();
const pool   = require('../db/pool');
const { authenticate, authorize } = require('../middleware/auth');

// GET /api/subjects — all authenticated users can read (for dropdown)
router.get('/', authenticate, async (req, res) => {
  try {
    if (req.user.role === 'admin') {
      const { rows } = await pool.query('SELECT * FROM subjects ORDER BY name ASC');
      return res.json(rows);
    }

    if (req.user.role === 'rapcStaff') {
      const { rows: userRows } = await pool.query('SELECT full_name FROM users WHERE id = $1', [req.user.id]);
      const facultyName = userRows[0]?.full_name;
      if (facultyName) {
        const { rows: facCheck } = await pool.query(
          'SELECT 1 FROM subjects WHERE faculty = $1 LIMIT 1',
          [facultyName]
        );
        if (facCheck.length > 0) {
          const { rows } = await pool.query(
            'SELECT * FROM subjects WHERE is_active = TRUE AND faculty = $1 ORDER BY name ASC',
            [facultyName]
          );
          return res.json(rows);
        }
      }
    }

    const { rows } = await pool.query('SELECT * FROM subjects WHERE is_active = TRUE ORDER BY name ASC');
    res.json(rows);
  } catch (err) {
    console.error(err.message || err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/subjects/:id — admin only
router.get('/:id', authenticate, authorize('admin'), async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM subjects WHERE id = $1', [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Subject not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error(err.message || err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/subjects — admin only
router.post('/', authenticate, authorize('admin'), async (req, res) => {
  const { name, code, faculty, description } = req.body;
  if (!name) return res.status(400).json({ error: 'Subject name is required' });

  try {
    const { rows } = await pool.query(
      `INSERT INTO subjects (name, code, faculty, description)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [name.trim(), code?.trim() || null, faculty?.trim() || null, description?.trim() || null]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Subject name already exists' });
    }
    console.error(err.message || err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PUT /api/subjects/:id — admin only (update name/code/faculty/description/is_active)
router.put('/:id', authenticate, authorize('admin'), async (req, res) => {
  const { name, code, faculty, description, is_active } = req.body;

  try {
    const fields = [];
    const values = [];
    let idx = 1;

    if (name        !== undefined) { fields.push(`name = $${idx++}`);        values.push(name.trim()); }
    if (code        !== undefined) { fields.push(`code = $${idx++}`);        values.push(code?.trim() || null); }
    if (faculty     !== undefined) { fields.push(`faculty = $${idx++}`);     values.push(faculty?.trim() || null); }
    if (description !== undefined) { fields.push(`description = $${idx++}`); values.push(description?.trim() || null); }
    if (is_active   !== undefined) { fields.push(`is_active = $${idx++}`);   values.push(is_active); }

    if (!fields.length) return res.status(400).json({ error: 'No fields to update' });

    values.push(req.params.id);
    const { rows } = await pool.query(
      `UPDATE subjects SET ${fields.join(', ')} WHERE id = $${idx} RETURNING *`,
      values
    );
    if (!rows[0]) return res.status(404).json({ error: 'Subject not found' });
    res.json(rows[0]);
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Subject name already exists' });
    }
    console.error(err.message || err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /api/subjects/:id — admin only
// Will fail with 409 if records are linked (ON DELETE RESTRICT in DB)
router.delete('/:id', authenticate, authorize('admin'), async (req, res) => {
  try {
    const result = await pool.query('DELETE FROM subjects WHERE id = $1', [req.params.id]);
    if (result.rowCount === 0) return res.status(404).json({ error: 'Subject not found' });
    res.json({ message: 'Subject deleted' });
  } catch (err) {
    if (err.code === '23503') {
      return res.status(409).json({
        error: 'Cannot delete subject with linked records. Deactivate it instead.',
      });
    }
    console.error(err.message || err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
