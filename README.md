# RAPC Referee Selection

Internal web application for PhD referee selection and PDF stamping (RAPC Staff, Vice Chancellor, and Admin).

## Tech Stack

### Frontend
- **React 19** (`react`, `react-dom`)
- **React Router 7** (`react-router-dom`)
- **Vite 8** (`vite`, `@vitejs/plugin-react`)
- **Axios** (`axios`) — HTTP client with cookie auth & CSRF/401 interceptors
- **react-pdf** (`react-pdf`) — PDF viewing
- **ESLint 10** (`eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`)

### Backend
- **Node.js** + **Express 4** (`express`)
- **PostgreSQL** (`pg`, `pgcrypto` extension)
- **Authentication & Security:**
  - `jsonwebtoken` — 8h JWT stored in `HttpOnly` cookies
  - `bcrypt` — password hashing
  - `helmet` — security headers
  - `cors` — CORS configuration
  - `cookie-parser` — cookie parsing
  - `express-rate-limit` — rate limiting
  - Built-in SVG CAPTCHA on login (`crypto`)
- **PDF & File Handling:**
  - `pdf-lib` — PDF stamping & verification hash embedding
  - `multer` — PDF file uploads
- **Config & Dev/Test:**
  - `dotenv` — environment variables
  - `nodemon` — dev server auto-reload
  - `jest` & `supertest` — testing

---

## Quick Setup

### 1. Database (PostgreSQL)
Create a database and run `schema.sql`:

```bash
createdb rapc_referee_selection
psql -U <user> -d rapc_referee_selection -f schema.sql
```

### 2. Backend
```bash
cd Backend
npm install
```

Create `Backend/.env`:
```env
PORT=5000
DATABASE_URL=postgresql://<user>:<password>@localhost:5432/rapc_referee_selection
JWT_SECRET=your_secret_key
JWT_EXPIRES_IN=8h
NODE_ENV=development
UPLOAD_DIR=/var/lib/rapc-referee-selection/uploads
```

Start the backend:
```bash
npm run dev
```

### 3. Frontend
```bash
cd Frontend
npm install
npm run dev
```

---

## Default Accounts (from `schema.sql`)

| Role | Username | Password |
| :--- | :--- | :--- |
| `admin` | `admin` | `Admin@1234` |
| `vc` | `vc` | `VC@1234` |
| `rapcStaff` | `humanities` | `Humanities@1234` |
