require('dotenv').config();

const express    = require('express');
const cors       = require('cors');
const helmet     = require('helmet');
const rateLimit  = require('express-rate-limit');
const path       = require('path');
const crypto     = require('crypto');
const cookieParser = require('cookie-parser');

const authRoutes     = require('./routes/auth');
const userRoutes     = require('./routes/users');
const subjectRoutes  = require('./routes/subjects');
const recordRoutes   = require('./routes/records');

const app  = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT || 5000;

// ── Security Middleware ───────────────────────────────────────────────────────
// Helmet sets various HTTP security headers (XSS protection, clickjacking, etc.)
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" },
  frameguard: false,
  contentSecurityPolicy: {
    directives: {
      frameAncestors: ["'self'", process.env.FRONTEND_URL].filter(Boolean),
    },
  },
}));

// Disable caching for API endpoints
app.use((req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.setHeader('Surrogate-Control', 'no-store');
  next();
});

app.use(cookieParser());

app.use(cors({
  origin: [
    'http://localhost:5173', 
    'http://127.0.0.1:5173', 
    'http://192.168.1.2:5173',
    process.env.FRONTEND_URL
  ].filter(Boolean),
  credentials: true,  // Required for cookies
}));

// Limit JSON body size to 1MB to prevent payload DoS
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// ── CSRF Protection (double-submit cookie pattern) ────────────────────────────
// On every mutating request (POST/PUT/PATCH/DELETE), the client must echo back
// the csrf-token cookie value in the X-CSRF-Token header.
const CSRF_SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
app.use((req, res, next) => {
  // Issue a csrf-token cookie if not present
  let csrfToken = req.cookies['csrf-token'];
  if (!csrfToken) {
    csrfToken = crypto.randomBytes(32).toString('hex');
    res.cookie('csrf-token', csrfToken, {
      httpOnly: false,       // Must be readable by JS
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'strict',
      secure: process.env.NODE_ENV === 'production',
    });
  }
  res.setHeader('Access-Control-Expose-Headers', 'X-CSRF-Token');
  res.setHeader('X-CSRF-Token', csrfToken);

  // Skip check for login/logout routes and safe methods
  if (CSRF_SAFE_METHODS.has(req.method) || req.path === '/api/auth/login' || req.path === '/api/auth/logout') {
    return next();
  }

  const cookieToken  = req.cookies['csrf-token'];
  const headerToken  = req.headers['x-csrf-token'];
  if (!cookieToken || !headerToken || cookieToken !== headerToken) {
    return res.status(403).json({ error: 'Invalid CSRF token' });
  }
  next();
});

// Serve uploaded PDFs — require authentication and prevent path traversal
const { authenticate } = require('./middleware/auth');
const uploadsDir = process.env.UPLOAD_DIR
  ? path.resolve(process.env.UPLOAD_DIR)
  : path.resolve(__dirname, '../uploads');
app.use('/uploads', authenticate, (req, res, next) => {
  // Prevent path traversal — resolve the full path and ensure it stays inside uploadsDir
  const requestedPath = path.resolve(uploadsDir, req.path.replace(/^\//, ''));
  if (!requestedPath.startsWith(uploadsDir + path.sep) && requestedPath !== uploadsDir) {
    return res.status(400).json({ error: 'Invalid file path' });
  }
  next();
}, express.static(uploadsDir));

// Global rate limiter — 100 requests per minute per IP
const globalLimiter = rateLimit({
  windowMs: 60 * 1000,    // 1 minute
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later.' },
});
app.use(globalLimiter);

// ── Routes ─────────────────────────────────────────────────────────────────────
app.use('/api/auth',     authRoutes);
app.use('/api/users',    userRoutes);
app.use('/api/subjects', subjectRoutes);
app.use('/api/records',  recordRoutes);

// ── Health check ───────────────────────────────────────────────────────────────
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

// ── 404 handler ────────────────────────────────────────────────────────────────
app.use((req, res) => res.status(404).json({ error: 'Route not found' }));

// ── Global error handler ───────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err.message || err);
  res.status(500).json({ error: 'Internal server error' });
});

// ── Start ──────────────────────────────────────────────────────────────────────
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Backend running on http://localhost:${PORT}`);
  });
}

module.exports = app;
