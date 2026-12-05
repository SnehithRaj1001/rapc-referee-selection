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

## Production Deployment (Railway + Vercel)

### 1. Database (PostgreSQL)
1. Create a PostgreSQL instance and create the database `rapc_assign_referee`.
2. Run `schema.sql` against it:
   ```bash
   psql "<DATABASE_PUBLIC_URL>" -c "CREATE DATABASE rapc_assign_referee;"
   psql "<DATABASE_PUBLIC_URL_WITH_/rapc_assign_referee>" -f schema.sql
   ```

### 2. Backend (Railway / Linux Server)
- **Root Directory:** `Backend`
- **Build:** `npm install`
- **Start:** `npm start`
- **Persistent Volume:** Mount at `/data/uploads` (or `/var/lib/rapc-referee-selection/uploads` on a Linux VPS)
- **Environment Variables:**
  - `DB_HOST`, `DB_PORT`, `DB_NAME=rapc_assign_referee`, `DB_USER`, `DB_PASSWORD`
  - `JWT_SECRET`, `JWT_EXPIRES_IN=8h`
  - `NODE_ENV=production`
  - `FRONTEND_URL=https://<your-vercel-app>.vercel.app`
  - `UPLOAD_DIR=/data/uploads`

### 3. Frontend (Vercel)
- **Root Directory:** `Frontend`
- **Framework:** `Vite` (`npm run build`, output `dist`)
- **Environment Variable (Config):**
  - `VITE_API_URL=https://<your-railway-backend>.up.railway.app`
- `Frontend/vercel.json` handles SPA routing (`/(.*) -> /index.html`).

---

## Self-Hosted Linux Server (University)

### 1. Database & Upload Directory
```bash
sudo -u postgres createdb rapc_assign_referee
sudo -u postgres psql -d rapc_assign_referee -f schema.sql

sudo mkdir -p /var/lib/rapc-referee-selection/uploads
sudo chown -R $USER:$USER /var/lib/rapc-referee-selection/uploads
```

### 2. Backend (`pm2`)
```bash
cd Backend
npm install --omit=dev
```
Set `Backend/.env` with `NODE_ENV=production`, `FRONTEND_URL=https://<your-domain>`, and `UPLOAD_DIR=/var/lib/rapc-referee-selection/uploads`, then start with `pm2`:
```bash
pm2 start src/index.js --name rapc-backend
pm2 save
```

### 3. Frontend
```bash
cd Frontend
npm install
npm run build
```
Serve `Frontend/dist` with any static file server (or `npm run preview`).

---

## Default Accounts (from `schema.sql`)

| Role | Username | Password |
| :--- | :--- | :--- |
| `admin` | `admin` | `Admin@1234` |
| `vc` | `vc` | `VC@1234` |
| `rapcStaff` | `humanities` | `Humanities@1234` |
