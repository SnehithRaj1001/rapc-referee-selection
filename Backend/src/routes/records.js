const router = require('express').Router();
const pool   = require('../db/pool');
const { authenticate, authorize } = require('../middleware/auth');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { PDFDocument, rgb, StandardFonts } = require('pdf-lib');
const crypto = require('crypto');
const bcrypt = require('bcrypt');

async function upsertReferee(email, name, address, mobile) {
  const cleanEmail = email.trim().toLowerCase();

  // Only generate credentials if the referee doesn't already have a password
  const existing = await pool.query(
    'SELECT email, password_hash FROM referees WHERE email = $1',
    [cleanEmail]
  );

  if (existing.rows[0]?.password_hash) {
    // Already has credentials — only update profile fields, never touch password
    await pool.query(
      `INSERT INTO referees (email, username, password_hash, must_change_password, name, address, mobile)
       VALUES ($1, $2, $3, TRUE, $4, $5, $6)
       ON CONFLICT (email) DO UPDATE SET
         name = COALESCE(EXCLUDED.name, referees.name),
         address = COALESCE(EXCLUDED.address, referees.address),
         mobile = COALESCE(EXCLUDED.mobile, referees.mobile),
         updated_at = NOW()`,
      [cleanEmail, existing.rows[0].username || cleanEmail.split('@')[0], existing.rows[0].password_hash, name || null, address || null, mobile || null]
    );
    return;
  }

  // New referee — generate credentials
  const baseUsername = cleanEmail.split('@')[0].trim().toLowerCase();
  // Ensure username uniqueness by appending a suffix if needed
  let username = baseUsername;
  const conflict = await pool.query('SELECT email FROM referees WHERE username = $1 AND email != $2', [username, cleanEmail]);
  if (conflict.rows.length > 0) {
    username = baseUsername + '_' + crypto.randomBytes(3).toString('hex');
  }

  const rawPassword = crypto.randomBytes(6).toString('base64url');
  const passwordHash = await bcrypt.hash(rawPassword, 10);

  await pool.query(
    `INSERT INTO referees (email, username, password_hash, must_change_password, name, address, mobile)
     VALUES ($1, $2, $3, TRUE, $4, $5, $6)
     ON CONFLICT (email) DO UPDATE SET
       name = COALESCE(EXCLUDED.name, referees.name),
       address = COALESCE(EXCLUDED.address, referees.address),
       mobile = COALESCE(EXCLUDED.mobile, referees.mobile),
       updated_at = NOW()`,
    [cleanEmail, username, passwordHash, name || null, address || null, mobile || null]
  );
}

// Configure multer storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, '../../uploads');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + '-' + Math.round(Math.random() * 1E9) + path.extname(file.originalname));
  }
});

const fileFilter = (req, file, cb) => {
  if (file.mimetype === 'application/pdf') cb(null, true);
  else cb(new Error('Only PDFs are allowed'), false);
};

const upload = multer({ storage, fileFilter, limits: { fileSize: 10 * 1024 * 1024 } }); // 10MB limit

function sanitizePathPart(val, fallback = 'Unknown') {
  const cleaned = String(val || '').trim().replace(/[<>:"/\\|?*]+/g, '_').replace(/\s+/g, '_');
  return cleaned || fallback;
}

function moveUploadedPdf(tempFilename, staffName, subjectName, studentId, studentName) {
  const safeStaff = sanitizePathPart(staffName, 'Staff');
  const safeSubject = sanitizePathPart(subjectName, 'Subject');
  const safeStudent = sanitizePathPart(studentName, 'Student');
  const safeId = studentId ? String(studentId) : 'NA';

  const targetDir = path.join(__dirname, '../../uploads', safeStaff, safeSubject);
  if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });

  const targetFilename = `${safeId}_${safeStudent}_${safeStaff}.pdf`;
  const oldPath = path.join(__dirname, '../../uploads', tempFilename);
  const newPath = path.join(targetDir, targetFilename);

  if (fs.existsSync(oldPath)) {
    fs.renameSync(oldPath, newPath);
  }
  return `${safeStaff}/${safeSubject}/${targetFilename}`;
}
// ── Helper: build full record query with subject join ─────────────────────────
const SELECT_RECORDS = `
  SELECT
    r.id,
    st.phd_scholar_name,
    st.phd_guide_name,
    NULLIF(CONCAT_WS(E'\n', NULLIF(TRIM(rf1.name), ''), NULLIF(TRIM(rf1.address), ''), CASE WHEN r.ref1_email IS NOT NULL AND TRIM(r.ref1_email) != '' THEN 'Email: ' || TRIM(r.ref1_email) END, CASE WHEN rf1.mobile IS NOT NULL AND TRIM(rf1.mobile) != '' THEN 'Mobile: ' || TRIM(rf1.mobile) END), '') AS maharashtra_referee1,
    NULLIF(CONCAT_WS(E'\n', NULLIF(TRIM(rf2.name), ''), NULLIF(TRIM(rf2.address), ''), CASE WHEN r.ref2_email IS NOT NULL AND TRIM(r.ref2_email) != '' THEN 'Email: ' || TRIM(r.ref2_email) END, CASE WHEN rf2.mobile IS NOT NULL AND TRIM(rf2.mobile) != '' THEN 'Mobile: ' || TRIM(rf2.mobile) END), '') AS maharashtra_referee2,
    NULLIF(CONCAT_WS(E'\n', NULLIF(TRIM(rf3.name), ''), NULLIF(TRIM(rf3.address), ''), CASE WHEN r.ref3_email IS NOT NULL AND TRIM(r.ref3_email) != '' THEN 'Email: ' || TRIM(r.ref3_email) END, CASE WHEN rf3.mobile IS NOT NULL AND TRIM(rf3.mobile) != '' THEN 'Mobile: ' || TRIM(rf3.mobile) END), '') AS outside_referee1,
    NULLIF(CONCAT_WS(E'\n', NULLIF(TRIM(rf4.name), ''), NULLIF(TRIM(rf4.address), ''), CASE WHEN r.ref4_email IS NOT NULL AND TRIM(r.ref4_email) != '' THEN 'Email: ' || TRIM(r.ref4_email) END, CASE WHEN rf4.mobile IS NOT NULL AND TRIM(rf4.mobile) != '' THEN 'Mobile: ' || TRIM(rf4.mobile) END), '') AS outside_referee2,
    rf1.name AS ref1_name,
    rf1.address AS ref1_address,
    r.ref1_email,
    rf1.mobile AS ref1_mobile,
    rf2.name AS ref2_name,
    rf2.address AS ref2_address,
    r.ref2_email,
    rf2.mobile AS ref2_mobile,
    rf3.name AS ref3_name,
    rf3.address AS ref3_address,
    r.ref3_email,
    rf3.mobile AS ref3_mobile,
    rf4.name AS ref4_name,
    rf4.address AS ref4_address,
    r.ref4_email,
    rf4.mobile AS ref4_mobile,
    r.status,
    r.opened_by_rapc_staff,
    r.selected_referees,
    r.referee_responses,
    r.pdf_path,
    r.verification_hash,
    r.is_verified,
    r.created_at,
    r.updated_at,
    r.created_by,
    u.username      AS created_by_username,
    u.full_name     AS created_by_name,
    r.subject_id,
    s.name          AS subject_name,
    s.code          AS subject_code,
    s.faculty       AS subject_faculty
  FROM records r
  LEFT JOIN users     u   ON u.id = r.created_by
  LEFT JOIN subjects  s   ON s.id = r.subject_id
  LEFT JOIN students  st  ON st.id = r.student_id
  LEFT JOIN referees  rf1 ON rf1.email = r.ref1_email
  LEFT JOIN referees  rf2 ON rf2.email = r.ref2_email
  LEFT JOIN referees  rf3 ON rf3.email = r.ref3_email
  LEFT JOIN referees  rf4 ON rf4.email = r.ref4_email
`;

// GET /api/records
//   - admin/vc: all records
//   - rapcStaff:      only their own
router.get('/', authenticate, async (req, res) => {
  try {
    let query  = SELECT_RECORDS;
    const vals = [];

    query += ' ORDER BY r.created_at DESC';
    const { rows } = await pool.query(query, vals);
    res.json(rows);
  } catch (err) {
    console.error(err.message || err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/records/verify/:hash — public endpoint, limited data exposure
router.get('/verify/:hash', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT 
        r.id, st.phd_scholar_name, st.phd_guide_name, r.status, r.is_verified,
        r.selected_referees, r.verification_hash, r.pdf_path, r.updated_at,
        NULLIF(CONCAT_WS(E'\n', NULLIF(TRIM(rf1.name), ''), NULLIF(TRIM(rf1.address), ''), CASE WHEN r.ref1_email IS NOT NULL AND TRIM(r.ref1_email) != '' THEN 'Email: ' || TRIM(r.ref1_email) END, CASE WHEN rf1.mobile IS NOT NULL AND TRIM(rf1.mobile) != '' THEN 'Mobile: ' || TRIM(rf1.mobile) END), '') AS maharashtra_referee1,
        NULLIF(CONCAT_WS(E'\n', NULLIF(TRIM(rf2.name), ''), NULLIF(TRIM(rf2.address), ''), CASE WHEN r.ref2_email IS NOT NULL AND TRIM(r.ref2_email) != '' THEN 'Email: ' || TRIM(r.ref2_email) END, CASE WHEN rf2.mobile IS NOT NULL AND TRIM(rf2.mobile) != '' THEN 'Mobile: ' || TRIM(rf2.mobile) END), '') AS maharashtra_referee2,
        NULLIF(CONCAT_WS(E'\n', NULLIF(TRIM(rf3.name), ''), NULLIF(TRIM(rf3.address), ''), CASE WHEN r.ref3_email IS NOT NULL AND TRIM(r.ref3_email) != '' THEN 'Email: ' || TRIM(r.ref3_email) END, CASE WHEN rf3.mobile IS NOT NULL AND TRIM(rf3.mobile) != '' THEN 'Mobile: ' || TRIM(rf3.mobile) END), '') AS outside_referee1,
        NULLIF(CONCAT_WS(E'\n', NULLIF(TRIM(rf4.name), ''), NULLIF(TRIM(rf4.address), ''), CASE WHEN r.ref4_email IS NOT NULL AND TRIM(r.ref4_email) != '' THEN 'Email: ' || TRIM(r.ref4_email) END, CASE WHEN rf4.mobile IS NOT NULL AND TRIM(rf4.mobile) != '' THEN 'Mobile: ' || TRIM(rf4.mobile) END), '') AS outside_referee2,
        s.name AS subject_name, s.code AS subject_code
      FROM records r
      LEFT JOIN subjects s ON s.id = r.subject_id
      LEFT JOIN students st ON st.id = r.student_id
      LEFT JOIN referees rf1 ON rf1.email = r.ref1_email
      LEFT JOIN referees rf2 ON rf2.email = r.ref2_email
      LEFT JOIN referees rf3 ON rf3.email = r.ref3_email
      LEFT JOIN referees rf4 ON rf4.email = r.ref4_email
      WHERE r.verification_hash = $1`,
      [req.params.hash]
    );
    if (!rows[0]) return res.status(404).json({ error: 'No record found with this hash' });
    res.json(rows[0]);
  } catch (err) {
    console.error(err.message || err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/records/:id
router.get('/:id', authenticate, async (req, res) => {
  try {
    const { rows } = await pool.query(
      SELECT_RECORDS + ' WHERE r.id = $1',
      [req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Record not found' });

    // All authenticated users can fetch any record. Ownership checks for editing are handled in PUT/DELETE endpoints.


    res.json(rows[0]);
  } catch (err) {
    console.error(err.message || err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/records — rapcStaff and admin can create
router.post('/', authenticate, authorize('admin', 'rapcStaff'), upload.single('pdf'), async (req, res) => {
  let {
    subject_id,
    phd_scholar_name,
    phd_guide_name,
    ref1_name,
    ref1_address,
    ref1_email,
    ref1_mobile,
    ref2_name,
    ref2_address,
    ref2_email,
    ref2_mobile,
    ref3_name,
    ref3_address,
    ref3_email,
    ref3_mobile,
    ref4_name,
    ref4_address,
    ref4_email,
    ref4_mobile,
    status,
  } = req.body;

  // selected_referees might come as stringified array or normal array depending on FormData vs JSON
  let selected_referees = req.body.selected_referees;
  if (typeof selected_referees === 'string') {
    try { selected_referees = JSON.parse(selected_referees); } catch(e) {}
  }

  let pdf_path = req.file ? req.file.filename : null;

  if (req.file) {
    const filePath = path.join(__dirname, '../../uploads', req.file.filename);
    const buffer = Buffer.alloc(5);
    try {
      const fd = fs.openSync(filePath, 'r');
      fs.readSync(fd, buffer, 0, 5, 0);
      fs.closeSync(fd);
      if (buffer.toString('utf8') !== '%PDF-') {
        fs.unlinkSync(filePath);
        return res.status(400).json({ error: 'Invalid file type. Only PDFs are allowed.' });
      }
    } catch (e) {
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      return res.status(500).json({ error: 'Error validating file' });
    }
  }

  if (!subject_id) {
    return res.status(400).json({ error: 'subject_id is required' });
  }

  if (status && !['pending', 'selected'].includes(status)) {
    return res.status(400).json({ error: "status must be 'pending' or 'selected'" });
  }

  // String length validation
  const MAX_LEN = 2000;
  const textFields = {
    phd_scholar_name, phd_guide_name,
    ref1_name, ref1_address, ref1_email, ref1_mobile,
    ref2_name, ref2_address, ref2_email, ref2_mobile,
    ref3_name, ref3_address, ref3_email, ref3_mobile,
    ref4_name, ref4_address, ref4_email, ref4_mobile
  };
  for (const [key, val] of Object.entries(textFields)) {
    if (val !== undefined && typeof val === 'string' && val.length > MAX_LEN) {
      if (req.file) {
        const filePath = path.join(__dirname, '../../uploads', req.file.filename);
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      }
      return res.status(400).json({ error: `${key} exceeds maximum length of ${MAX_LEN} characters` });
    }
  }

  try {
    // 1. Upsert student record
    let student_id = null;
    if (phd_scholar_name && phd_guide_name) {
      const studentRes = await pool.query(
        `INSERT INTO students (phd_scholar_name, phd_guide_name)
         VALUES ($1, $2)
         ON CONFLICT (phd_scholar_name, phd_guide_name) DO UPDATE SET updated_at = NOW()
         RETURNING id`,
        [phd_scholar_name.trim(), phd_guide_name.trim()]
      );
      student_id = studentRes.rows[0]?.id || null;
    }

    // 2. Upsert referees (existing email can be reused again)
    const refereeEntries = [
      { email: ref1_email, name: ref1_name, address: ref1_address, mobile: ref1_mobile },
      { email: ref2_email, name: ref2_name, address: ref2_address, mobile: ref2_mobile },
      { email: ref3_email, name: ref3_name, address: ref3_address, mobile: ref3_mobile },
      { email: ref4_email, name: ref4_name, address: ref4_address, mobile: ref4_mobile },
    ];

    for (const ref of refereeEntries) {
      if (ref.email && ref.email.trim()) {
        await upsertReferee(
          ref.email,
          ref.name ? ref.name.trim() : null,
          ref.address ? ref.address.trim() : null,
          ref.mobile ? ref.mobile.trim() : null
        );
      }
    }

    if (req.file) {
      const subRes = await pool.query('SELECT name FROM subjects WHERE id = $1', [subject_id]);
      const userRes = await pool.query('SELECT full_name, username FROM users WHERE id = $1', [req.user.id]);
      const subjectName = subRes.rows[0]?.name || 'Subject';
      const staffName = userRes.rows[0]?.full_name || userRes.rows[0]?.username || req.user.username || 'Staff';
      pdf_path = moveUploadedPdf(req.file.filename, staffName, subjectName, student_id, phd_scholar_name);
    }

    const { rows } = await pool.query(
      `INSERT INTO records
         (created_by, subject_id, student_id,
          ref1_email, ref2_email, ref3_email, ref4_email,
          status, selected_referees, pdf_path)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING id`,
      [
        req.user.id,
        subject_id,
        student_id,
        ref1_email        ? ref1_email.trim() : null,
        ref2_email        ? ref2_email.trim() : null,
        ref3_email        ? ref3_email.trim() : null,
        ref4_email        ? ref4_email.trim() : null,
        status            || 'pending',
        selected_referees || [],
        pdf_path
      ]
    );

    // Return full record with joins
    const full = await pool.query(SELECT_RECORDS + ' WHERE r.id = $1', [rows[0].id]);
    res.status(201).json(full.rows[0]);
  } catch (err) {
    if (err.code === '23503') {
      return res.status(400).json({ error: 'Invalid subject_id' });
    }
    console.error(err.message || err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PUT /api/records/:id — rapcStaff (own records), admin/vc (any)
router.put('/:id', authenticate, authorize('admin', 'rapcStaff', 'vc'), upload.single('pdf'), async (req, res) => {
  try {
    // If a new PDF was uploaded, validate PDF magic bytes
    if (req.file) {
      const filePath = path.join(__dirname, '../../uploads', req.file.filename);
      const buffer = Buffer.alloc(5);
      try {
        const fd = fs.openSync(filePath, 'r');
        fs.readSync(fd, buffer, 0, 5, 0);
        fs.closeSync(fd);
        if (buffer.toString('utf8') !== '%PDF-') {
          fs.unlinkSync(filePath);
          return res.status(400).json({ error: 'Invalid file type. Only PDFs are allowed.' });
        }
      } catch (e) {
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
        return res.status(500).json({ error: 'Error validating file' });
      }
    }

    // Fetch existing record details to check status and ownership
    const { rows: check } = await pool.query('SELECT created_by, status, pdf_path FROM records WHERE id = $1', [req.params.id]);
    if (!check[0]) {
      if (req.file) {
        const fp = path.join(__dirname, '../../uploads', req.file.filename);
        if (fs.existsSync(fp)) fs.unlinkSync(fp);
      }
      return res.status(404).json({ error: 'Record not found' });
    }

    // Block modifications for rapcStaff if already marked as 'selected'
    if (check[0].status === 'selected' && req.user.role === 'rapcStaff') {
      if (req.file) {
        const fp = path.join(__dirname, '../../uploads', req.file.filename);
        if (fs.existsSync(fp)) fs.unlinkSync(fp);
      }
      return res.status(400).json({ error: 'Cannot modify a finalized/selected record' });
    }

    // Ownership check for rapcStaff
    if (req.user.role === 'rapcStaff' && check[0].created_by !== req.user.id) {
      if (req.file) {
        const fp = path.join(__dirname, '../../uploads', req.file.filename);
        if (fs.existsSync(fp)) fs.unlinkSync(fp);
      }
      return res.status(403).json({ error: 'Access denied' });
    }

    let {
      subject_id,
      phd_scholar_name,
      phd_guide_name,
      ref1_name,
      ref1_address,
      ref1_email,
      ref1_mobile,
      ref2_name,
      ref2_address,
      ref2_email,
      ref2_mobile,
      ref3_name,
      ref3_address,
      ref3_email,
      ref3_mobile,
      ref4_name,
      ref4_address,
      ref4_email,
      ref4_mobile,
      status,
      selected_referees,
    } = req.body;

    // ── Input validation ────────────────────────────────────────────────────
    if (status && !['pending', 'selected'].includes(status)) {
      return res.status(400).json({ error: "status must be 'pending' or 'selected'" });
    }

    // Validate selected_referees: must be an array of integers in range 1-4, max 2 entries
    if (selected_referees !== undefined) {
      if (!Array.isArray(selected_referees)) {
        return res.status(400).json({ error: 'selected_referees must be an array' });
      }
      if (selected_referees.length > 2) {
        return res.status(400).json({ error: 'selected_referees cannot have more than 2 entries' });
      }
      const validNums = [1, 2, 3, 4];
      for (const num of selected_referees) {
        if (!validNums.includes(num)) {
          return res.status(400).json({ error: 'selected_referees values must be integers 1-4' });
        }
      }
    }

    // String length limits (prevent oversized inputs)
    const MAX_LEN = 2000;
    const textFields = {
      phd_scholar_name, phd_guide_name,
      ref1_name, ref1_address, ref1_email, ref1_mobile,
      ref2_name, ref2_address, ref2_email, ref2_mobile,
      ref3_name, ref3_address, ref3_email, ref3_mobile,
      ref4_name, ref4_address, ref4_email, ref4_mobile
    };
    for (const [key, val] of Object.entries(textFields)) {
      if (val !== undefined && typeof val === 'string' && val.length > MAX_LEN) {
        return res.status(400).json({ error: `${key} exceeds maximum length of ${MAX_LEN} characters` });
      }
    }

    // ── Build update fields ─────────────────────────────────────────────────
    const fields = [];
    const values = [];
    let idx = 1;

    // V. C.s can ONLY update status, selected_referees, and verification_hash
    if (req.user.role === 'vc') {
      if (subject_id !== undefined || phd_scholar_name !== undefined || phd_guide_name !== undefined) {
        return res.status(403).json({ error: 'V. C.s can only update status and selected referees' });
      }
      if (status               !== undefined) { fields.push(`status = $${idx++}`);             values.push(status); }
      if (selected_referees    !== undefined) { fields.push(`selected_referees = $${idx++}`);   values.push(selected_referees); }
      if (req.body.verificationHash !== undefined) { fields.push(`verification_hash = $${idx++}`); values.push(req.body.verificationHash); }
      if (req.body.is_verified !== undefined) { fields.push(`is_verified = $${idx++}`); values.push(req.body.is_verified); }
    } else {
      // Admin and rapcStaff can update all content fields
    // Upsert student record if scholar or guide name is updated
    let student_id = null;
    if (phd_scholar_name && phd_guide_name) {
      const studentRes = await pool.query(
        `INSERT INTO students (phd_scholar_name, phd_guide_name)
         VALUES ($1, $2)
         ON CONFLICT (phd_scholar_name, phd_guide_name) DO UPDATE SET updated_at = NOW()
         RETURNING id`,
        [phd_scholar_name.trim(), phd_guide_name.trim()]
      );
      if (studentRes.rows[0]) {
        student_id = studentRes.rows[0].id;
        fields.push(`student_id = $${idx++}`);
        values.push(student_id);
      }
    }

    // Upsert referees table for any provided referee emails
    const refUpdates = [
      { email: ref1_email, name: ref1_name, address: ref1_address, mobile: ref1_mobile },
      { email: ref2_email, name: ref2_name, address: ref2_address, mobile: ref2_mobile },
      { email: ref3_email, name: ref3_name, address: ref3_address, mobile: ref3_mobile },
      { email: ref4_email, name: ref4_name, address: ref4_address, mobile: ref4_mobile },
    ];
    for (const ref of refUpdates) {
      if (ref.email && ref.email.trim()) {
        await upsertReferee(
          ref.email,
          ref.name ? ref.name.trim() : null,
          ref.address ? ref.address.trim() : null,
          ref.mobile ? ref.mobile.trim() : null
        );
      }
    }

    if (subject_id           !== undefined) { fields.push(`subject_id = $${idx++}`);            values.push(subject_id); }
    if (ref1_email           !== undefined) { fields.push(`ref1_email = $${idx++}`);             values.push(ref1_email ? ref1_email.trim() : null); }
    if (ref2_email           !== undefined) { fields.push(`ref2_email = $${idx++}`);             values.push(ref2_email ? ref2_email.trim() : null); }
    if (ref3_email           !== undefined) { fields.push(`ref3_email = $${idx++}`);             values.push(ref3_email ? ref3_email.trim() : null); }
    if (ref4_email           !== undefined) { fields.push(`ref4_email = $${idx++}`);             values.push(ref4_email ? ref4_email.trim() : null); }
      if (req.file) {
        const effectiveSubjectId = subject_id !== undefined ? subject_id : check[0].subject_id;
        const subRes = await pool.query('SELECT name FROM subjects WHERE id = $1', [effectiveSubjectId]);
        const userRes = await pool.query('SELECT full_name, username FROM users WHERE id = $1', [check[0].created_by || req.user.id]);
        const subjectName = subRes.rows[0]?.name || 'Subject';
        const staffName = userRes.rows[0]?.full_name || userRes.rows[0]?.username || req.user.username || 'Staff';
        const effectiveStudentId = student_id || check[0].student_id;
        const effectiveStudentName = phd_scholar_name || 'Student';

        // Clean up old pdf file if exists
        if (check[0].pdf_path) {
          const oldPath = path.join(__dirname, '../../uploads', check[0].pdf_path);
          if (fs.existsSync(oldPath)) {
            try { fs.unlinkSync(oldPath); } catch(e) {}
          }
        }

        const organizedPath = moveUploadedPdf(req.file.filename, staffName, subjectName, effectiveStudentId, effectiveStudentName);
        fields.push(`pdf_path = $${idx++}`);
        values.push(organizedPath);
      }
      if (status               !== undefined) { fields.push(`status = $${idx++}`);                 values.push(status); }
      if (selected_referees    !== undefined) { fields.push(`selected_referees = $${idx++}`);      values.push(selected_referees); }
    }

    if (!fields.length) return res.status(400).json({ error: 'No fields to update' });

    values.push(req.params.id);
    await pool.query(
      `UPDATE records SET ${fields.join(', ')} WHERE id = $${idx}`,
      values
    );

    const full = await pool.query(SELECT_RECORDS + ' WHERE r.id = $1', [req.params.id]);
    const updatedRecord = full.rows[0];

    res.json(updatedRecord);
  } catch (err) {
    if (err.code === '23503') {
      return res.status(400).json({ error: 'Invalid subject_id' });
    }
    console.error(err.message || err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /api/records/:id — admin only
router.delete('/:id', authenticate, authorize('admin'), async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT pdf_path FROM records WHERE id = $1', [req.params.id]);
    const result = await pool.query('DELETE FROM records WHERE id = $1', [req.params.id]);
    if (result.rowCount === 0) return res.status(404).json({ error: 'Record not found' });
    
    if (rows[0] && rows[0].pdf_path) {
      const filePath = path.join(__dirname, '../../uploads', rows[0].pdf_path);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }
    
    res.json({ message: 'Record deleted' });
  } catch (err) {
    console.error(err.message || err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/records/:id/stamp — vc stamps and approves a PDF
router.post('/:id/stamp', authenticate, authorize('vc'), async (req, res) => {
  const { stamps, verificationHash } = req.body;
  if (!Array.isArray(stamps) || stamps.length === 0) {
    return res.status(400).json({ error: 'stamps array is required' });
  }
  if (stamps.length > 20) {
    return res.status(400).json({ error: 'Too many stamps' });
  }

  // Validate each stamp entry has required fields
  for (const stamp of stamps) {
    if (typeof stamp.pageIndex !== 'number' || typeof stamp.pdfX !== 'number' || typeof stamp.pdfY !== 'number') {
      return res.status(400).json({ error: 'Each stamp must have numeric pageIndex, pdfX, and pdfY' });
    }
    if (stamp.pdfX < 0 || stamp.pdfX > 1 || stamp.pdfY < 0 || stamp.pdfY > 1) {
      return res.status(400).json({ error: 'pdfX and pdfY must be in range [0, 1]' });
    }
  }

  // Validate selected_referees
  const selected_referees = req.body.selected_referees;
  if (selected_referees !== undefined) {
    if (!Array.isArray(selected_referees) || selected_referees.length > 2) {
      return res.status(400).json({ error: 'selected_referees must be an array with at most 2 entries' });
    }
    const validNums = [1, 2, 3, 4];
    for (const num of selected_referees) {
      if (!validNums.includes(num)) {
        return res.status(400).json({ error: 'selected_referees values must be integers 1-4' });
      }
    }
    if (selected_referees.length === 2 && !selected_referees.some(n => n === 3 || n === 4)) {
      return res.status(400).json({ error: 'At least one referee must be selected from 3 or 4' });
    }
  }

  try {
    const { rows } = await pool.query('SELECT pdf_path, status FROM records WHERE id = $1', [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Record not found' });
    if (!rows[0].pdf_path) return res.status(400).json({ error: 'No PDF associated with this record' });
    if (rows[0].status === 'selected') return res.status(400).json({ error: 'Record is already finalized' });

    const filePath = path.join(__dirname, '../../uploads', rows[0].pdf_path);
    // Prevent path traversal via malicious pdf_path in DB
    const uploadsDir = path.resolve(__dirname, '../../uploads');
    if (!path.resolve(filePath).startsWith(uploadsDir)) {
      return res.status(400).json({ error: 'Invalid file path' });
    }
    if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'PDF file missing on server' });

    // Load PDF
    const existingPdfBytes = fs.readFileSync(filePath);
    const pdfDoc = await PDFDocument.load(existingPdfBytes);
    const pages = pdfDoc.getPages();

    const drawNumberStamp = (page, cx, cy, numStr) => {
      const red = rgb(0.85, 0.17, 0.12);
      const radius = 14;

      page.drawCircle({
        x: cx,
        y: cy,
        size: radius,
        borderColor: red,
        borderWidth: 2,
        borderOpacity: 1,
      });

      const text = String(numStr || '');
      const fontSize = 14;
      const textWidth = font.widthOfTextAtSize(text, fontSize);
      const textHeight = fontSize * 0.7; // approximate font cap-height

      page.drawText(text, {
        x: cx - textWidth / 2,
        y: cy - textHeight / 2 + 1,
        size: fontSize,
        font: font,
        color: red,
      });
    };

    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);

    for (const stamp of stamps) {
      const { pageIndex, pdfX, pdfY, isApprovalStamp, refereeNumber } = stamp;
      if (pageIndex < 0 || pageIndex >= pages.length) continue;
      
      const p = pages[pageIndex];
      const cx = Number(pdfX) * p.getWidth();
      const cy = p.getHeight() - (Number(pdfY) * p.getHeight());
      
      if (isApprovalStamp) {
        const line1 = 'Approved by VC';
        const line2 = verificationHash || '';
        const width1 = font.widthOfTextAtSize(line1, 12);
        const width2 = font.widthOfTextAtSize(line2, 12);

        const rectWidth = Math.max(width1, width2) + 16;
        const rectHeight = 36;
        
        // Clamp rect within page boundaries
        const clampedRectX = Math.max(2, Math.min(cx - rectWidth / 2, p.getWidth() - rectWidth - 2));
        const clampedRectY = Math.max(2, Math.min(cy - 14, p.getHeight() - rectHeight - 2));
        const centerX = clampedRectX + rectWidth / 2;
        const baseY = clampedRectY + 14;

        p.drawRectangle({
          x: clampedRectX,
          y: clampedRectY,
          width: rectWidth,
          height: rectHeight,
          borderColor: rgb(0.85, 0.17, 0.12),
          borderWidth: 2,
        });

        p.drawText(line1, {
          x: centerX - width1 / 2,
          y: baseY + 6,
          size: 12,
          font: font,
          color: rgb(0.85, 0.17, 0.12),
        });
        p.drawText(line2, {
          x: centerX - width2 / 2,
          y: baseY - 8,
          size: 12,
          font: font,
          color: rgb(0.85, 0.17, 0.12),
        });
      } else {
        drawNumberStamp(p, cx, cy, refereeNumber || '');
      }
    }

    const pdfBytes = await pdfDoc.save();
    fs.writeFileSync(filePath, pdfBytes);

    // Update DB record to mark as selected and save hash
    await pool.query(
      'UPDATE records SET status = $1, selected_referees = $2, verification_hash = $3, is_verified = $4 WHERE id = $5',
      ['selected', req.body.selected_referees || [], verificationHash, req.body.is_verified || false, req.params.id]
    );

    const full = await pool.query(SELECT_RECORDS + ' WHERE r.id = $1', [req.params.id]);
    const updatedRecord = full.rows[0];

    res.json(updatedRecord);
  } catch (err) {
    console.error(err.message || err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Mark record as opened by rapcStaff
router.put('/:id/read', authenticate, authorize('rapcStaff'), async (req, res) => {
  try {
    const { id } = req.params;
    // Ownership check — only let rapc staff mark their own records
    const { rows: check } = await pool.query('SELECT created_by FROM records WHERE id = $1', [id]);
    if (!check[0]) return res.status(404).json({ error: 'Record not found' });
    if (check[0].created_by !== req.user.id) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const result = await pool.query(
      `UPDATE records 
       SET opened_by_rapc_staff = true 
       WHERE id = $1 AND status = 'selected'
       RETURNING *`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Record not found or not selected yet' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});


// PATCH /api/records/:id/reassign-referee — staff reassigns a rejected referee slot to another referee on the record
router.patch('/:id/reassign-referee', authenticate, authorize('rapcStaff', 'admin'), async (req, res) => {
  const { id } = req.params;
  const { rejectedSlot, newSlot } = req.body;
  const rSlot = Number(rejectedSlot);
  const nSlot = Number(newSlot);

  if (![1, 2, 3, 4].includes(rSlot) || ![1, 2, 3, 4].includes(nSlot) || rSlot === nSlot) {
    return res.status(400).json({ error: 'Valid distinct rejectedSlot and newSlot (1-4) are required' });
  }

  try {
    const { rows } = await pool.query(SELECT_RECORDS + ' WHERE r.id = $1', [id]);
    if (!rows[0]) return res.status(404).json({ error: 'Record not found' });

    const rec = rows[0];
    const selected = rec.selected_referees || [];
    const responses = { ...(rec.referee_responses || {}) };

    if (!selected.includes(rSlot) || responses[String(rSlot)] !== 'rejected') {
      return res.status(400).json({ error: 'The specified slot is not a rejected selected referee' });
    }
    if (selected.includes(nSlot)) {
      return res.status(400).json({ error: 'The target referee slot is already selected' });
    }
    if (!rec[`ref${nSlot}_email`]) {
      return res.status(400).json({ error: `Referee #${nSlot} does not have an email address` });
    }

    const updatedSelected = selected.map((s) => (s === rSlot ? nSlot : s));
    delete responses[String(rSlot)];
    delete responses[String(nSlot)];

    await pool.query(
      'UPDATE records SET selected_referees = $1, referee_responses = $2::jsonb, updated_at = NOW() WHERE id = $3',
      [updatedSelected, JSON.stringify(responses), id]
    );

    const updated = await pool.query(SELECT_RECORDS + ' WHERE r.id = $1', [id]);
    res.json(updated.rows[0]);
  } catch (err) {
    console.error('Reassign referee error:', err.message || err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
