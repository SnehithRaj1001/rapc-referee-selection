const router = require('express').Router();
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const pool = require('../db/pool');

// In-memory CAPTCHA store (captchaId -> { text, expiresAt })
const captchaStore = new Map();
const CAPTCHA_TTL_MS = 5 * 60 * 1000;
const CAPTCHA_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateCaptchaSvg(text) {
  const width = 160;
  const height = 48;
  const colors = ['#1e293b', '#0f172a', '#334155', '#1d4ed8', '#0369a1'];

  const lines = Array.from({ length: 4 }, () => {
    const x1 = Math.floor(Math.random() * width);
    const y1 = Math.floor(Math.random() * height);
    const x2 = Math.floor(Math.random() * width);
    const y2 = Math.floor(Math.random() * height);
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#94a3b8" stroke-width="1.2" opacity="0.6" />`;
  }).join('');

  const chars = text.split('').map((ch, i) => {
    const x = 18 + i * 22;
    const y = 30 + Math.floor(Math.random() * 7) - 3;
    const rotate = Math.floor(Math.random() * 24) - 12;
    const color = colors[Math.floor(Math.random() * colors.length)];
    return `<text x="${x}" y="${y}" font-family="monospace, sans-serif" font-size="22" font-weight="bold" fill="${color}" transform="rotate(${rotate} ${x} ${y})">${ch}</text>`;
  }).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" style="background:#f1f5f9;border-radius:6px;user-select:none;">${lines}${chars}</svg>`;
}

// GET /api/auth/captcha
router.get('/captcha', (req, res) => {
  const now = Date.now();
  for (const [id, entry] of captchaStore.entries()) {
    if (entry.expiresAt < now) captchaStore.delete(id);
  }

  let text = '';
  for (let i = 0; i < 6; i++) {
    text += CAPTCHA_CHARS[crypto.randomInt(0, CAPTCHA_CHARS.length)];
  }

  const captchaId = crypto.randomUUID();
  captchaStore.set(captchaId, { text, expiresAt: now + CAPTCHA_TTL_MS });

  res.json({ captchaId, svg: generateCaptchaSvg(text) });
});

// Strict rate limiter for password change
const passwordChangeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,  // 15 minutes
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many password change attempts. Please try again after 15 minutes.' },
});

const COOKIE_OPTS = {
  httpOnly: true,
  sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'strict',
  secure: process.env.NODE_ENV === 'production',
  maxAge: 8 * 60 * 60 * 1000, // 8 hours
};

function setAuthCookie(res, token) {
  res.cookie('token', token, COOKIE_OPTS);
}

function clearAuthCookie(res) {
  res.clearCookie('token', {
    httpOnly: true,
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'strict',
    secure: process.env.NODE_ENV === 'production',
  });
}

const VALID_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const { username, password, captchaId, captchaText } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  if (!captchaId || !captchaText) {
    return res.status(400).json({ error: 'CAPTCHA verification is required' });
  }

  const storedCaptcha = captchaStore.get(captchaId);
  captchaStore.delete(captchaId);
  if (
    !storedCaptcha ||
    storedCaptcha.expiresAt < Date.now() ||
    storedCaptcha.text !== String(captchaText).trim().toUpperCase()
  ) {
    return res.status(400).json({ error: 'Invalid or expired CAPTCHA' });
  }

  try {
    const { rows } = await pool.query(
      'SELECT id, username, password_hash, role, full_name, is_active FROM users WHERE username = $1',
      [username.trim().toLowerCase()]
    );

    const user = rows[0];
    if (user) {
      if (!user.is_active) {
        return res.status(403).json({ error: 'Account is deactivated' });
      }

      const valid = await bcrypt.compare(password, user.password_hash);
      if (!valid) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      const token = jwt.sign(
        { id: user.id, username: user.username, role: user.role },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
      );

      setAuthCookie(res, token);
      return res.json({
        user: {
          id: user.id,
          username: user.username,
          role: user.role,
          full_name: user.full_name,
        },
      });
    }

    return res.status(401).json({ error: 'Invalid credentials' });
  } catch (err) {
    console.error('Login error:', err.message || err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/auth/me  — returns current user from token
const { authenticate } = require('../middleware/auth');
router.get('/me', authenticate, async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT id, username, role, full_name, email FROM users WHERE id = $1',
      [req.user.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'User not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error('Me error:', err.message || err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PUT /api/auth/me/password — user changes own password
router.put('/me/password', authenticate, passwordChangeLimiter, async (req, res) => {
  const { current_password, new_password } = req.body;
  if (!current_password) return res.status(400).json({ error: 'Current password is required' });
  if (!new_password) return res.status(400).json({ error: 'New password is required' });

  const complexityRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{8,}$/;
  if (!complexityRegex.test(new_password)) {
    return res.status(400).json({ error: 'Password must be at least 8 characters long, and include an uppercase letter, lowercase letter, number, and special character' });
  }

  try {
    const { rows } = await pool.query('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);
    if (!rows[0]) return res.status(404).json({ error: 'User not found' });

    const valid = await bcrypt.compare(current_password, rows[0].password_hash);
    if (!valid) return res.status(401).json({ error: 'Incorrect current password' });

    const hash = await bcrypt.hash(new_password, 10);
    await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [hash, req.user.id]);
    res.json({ message: 'Password updated successfully' });
  } catch (err) {
    console.error('Password change error:', err.message || err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/auth/logout — clears the auth cookie
router.post('/logout', (req, res) => {
  clearAuthCookie(res);
  res.json({ message: 'Logged out' });
});

module.exports = router;