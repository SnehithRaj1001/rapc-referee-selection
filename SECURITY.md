# Security Audit — RAPC Assign Referee

Audited: 2026-12-01

---

## Issues Found and Fixed

### 1. Path Traversal in `/uploads` (HIGH)
**File:** `Backend/src/index.js`

**Problem:** The original guard used `path.basename(req.path)`, which only handles flat filenames. After refactoring uploads into subdirectories (`staff/subject/file.pdf`), this check rejected all subpath requests and was otherwise ineffective against crafted paths like `../../etc/passwd`.

**Fix:** Replaced with a `path.resolve().startsWith(uploadsDir)` check. The resolved absolute path of any request must stay within the `uploads/` directory. Any path that escapes it returns HTTP 400.

---

### 2. Password Regenerated on Every Referee Profile Edit (HIGH)
**File:** `Backend/src/routes/records.js` — `upsertReferee()`

**Problem:** Every call to `upsertReferee()` (triggered on `POST`, `PUT`, and `PATCH /referee-email`) generated a new bcrypt-hashed random password and overwrote the existing one in the `ON CONFLICT DO UPDATE` clause. This silently invalidated a referee's login every time their name, address, or mobile was edited.

**Fix:** `upsertReferee()` now first queries the `referees` table. If a `password_hash` already exists, it performs the upsert **without** changing `password_hash` or `must_change_password`. Credentials are only generated for brand-new referees.

---

### 3. Username Collision for Referees with Same Email Local Part (MEDIUM)
**File:** `Backend/src/routes/records.js` — `upsertReferee()`

**Problem:** Usernames were derived by stripping `@domain` from the email. Two referees with emails like `john@spit.ac.in` and `john@gmail.com` would both get `username = 'john'`, causing a `UNIQUE` constraint violation crash.

**Fix:** After computing the base username, `upsertReferee()` checks for an existing referee with that username. If a conflict is found, it appends 3 random hex bytes (e.g., `john_a3f8c1`).

---

### 4. `SELECT *` on Sensitive Table (MEDIUM)
**File:** `Backend/src/routes/records.js` — `PATCH /referee-email`

**Problem:** `SELECT * FROM records WHERE id = $1` returned all columns, including referee emails and status fields, only to discard most of them. While not directly exploitable, it violated the principle of least privilege and increased the attack surface if a future deserialization bug occurred.

**Fix:** Changed to an explicit column list: `SELECT id, created_by, status, ref1_email, ref2_email, ref3_email, ref4_email, selected_referees, pdf_path, student_id FROM records WHERE id = $1`.

---

### 5. Referee Email Not Format-Validated (MEDIUM)
**File:** `Backend/src/routes/records.js` — `PATCH /referee-email`

**Problem:** The email was only length-checked (`> 255`). An invalid string like `notanemail` would be accepted and stored, breaking the referees FK relation and mailer.

**Fix:** Added a basic RFC-style regex check `/^[^\s@]+@[^\s@]+\.[^\s@]+$/` before the length check.

---

### 6. Stamp `pdfX` / `pdfY` Not Validated for Range (MEDIUM)
**File:** `Backend/src/routes/records.js` — `POST /:id/stamp`

**Problem:** Stamp coordinates `pdfX` and `pdfY` are expected to be normalised floats in `[0, 1]`. Values outside this range (e.g., `999`) were silently passed through, potentially causing out-of-bounds rendering or crashes in `pdf-lib`.

**Fix:** Added a bounds check rejecting any `pdfX` or `pdfY` outside `[0, 1]`. Also added a maximum of 20 stamps per request to prevent DoS via large arrays.

---

### 7. Indentation Bug in `auth.js` Password Change Response (LOW)
**File:** `Backend/src/routes/auth.js`

**Problem:** The `return res.json(...)` statement in the referee password-change branch was missing one level of indentation due to a copy-paste merge, which could cause it to fall through to the users block in some edge cases.

**Fix:** Corrected indentation.

---

### 8. JWT Stored in `localStorage` (MEDIUM) ✅ Fixed
**Files:** `Backend/src/routes/auth.js`, `Backend/src/index.js`, `Backend/src/middleware/auth.js`, all frontend pages

**Problem:** JWTs were stored in `localStorage`, making them accessible to any JavaScript on the page. An XSS vulnerability (even from a third-party script) could steal the token.

**Fix:** The server now sets the JWT as an `HttpOnly`, `SameSite=Strict` cookie on login and clears it on logout (`POST /api/auth/logout`). `cookie-parser` is used to read the cookie server-side. The auth middleware reads from `req.cookies.token` first, falling back to `Authorization: Bearer` for non-browser clients. All frontend pages removed explicit `Authorization` header construction; the cookie is sent automatically by the browser. Only the non-sensitive `user` object is kept in `localStorage` for client-side routing.

---

### 9. `must_change_password` Embedded in Stale JWT (LOW) ✅ Fixed
**Files:** `Backend/src/routes/auth.js`

**Problem:** The `must_change_password` flag was encoded in the JWT at login time and not updated when the referee changed their password. A stale token continued to carry `must_change_password: true`.

**Fix:** The referee password-change route now issues a fresh JWT with `must_change_password: false` and sets it as a new HttpOnly cookie, so the flag is immediately reflected without requiring re-login.

---

### 10. No CSRF Protection (LOW) ✅ Fixed
**Files:** `Backend/src/index.js`

**Problem:** With auth migrated to cookies, cross-site requests would automatically carry the auth cookie. Without CSRF protection, a malicious page could forge requests on behalf of a logged-in user.

**Fix:** Implemented the double-submit cookie pattern. On every request the server issues a readable `csrf-token` cookie (`SameSite=Strict`, `httpOnly=false`). All mutating requests (POST/PUT/PATCH/DELETE) except `/api/auth/login` must include the same value in the `X-CSRF-Token` header. The frontend `api.js` reads the cookie and attaches the header automatically via an Axios request interceptor.

---

## Already-Good Practices

- All queries use parameterised statements (`$1`, `$2`, ...) — **no SQL injection risk**.
- `bcrypt` with cost factor 10 is used for all password hashing.
- `helmet` is applied globally — sets `X-Frame-Options`, `X-Content-Type-Options`, `Strict-Transport-Security`, CSP, etc.
- CORS is restricted to explicit origins.
- JSON body size is limited to 1 MB.
- Global rate limiter (100 req/min) and strict login rate limiter (5 req/15 min) are in place.
- Admin cannot change VC's password; admin/VC accounts cannot be deleted.
- File uploads are restricted to PDFs by MIME type and limited to 10 MB.
- Path traversal in the stamp endpoint is already guarded with `path.resolve().startsWith(uploadsDir)`.
- React escapes all rendered content by default — no XSS from displayed data.
