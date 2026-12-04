# Referee Assignment System

A modern, role-based web application designed to digitize and streamline the assignment of referees for academic processes. It features PDF document processing, real-time status tracking, and a sleek glassmorphism UI.

## 🚀 Features

- **Role-Based Access Control:** Separate dashboards and permissions for Admins, Vice Chancellors (V.C.), and Faculty Staff.
- **Faculty Staff Dashboard:** Create, edit, and upload referee assignment documents. Features a robust search and filter system, including a "NEW!" badge for unread records.
- **V.C. Dashboard:** Review pending records, assign referees, and apply dynamic, vector-based PDF stamps with pinpoint accuracy.
- **Admin Dashboard:** Comprehensive oversight, manage users (create Faculty Staff, change passwords), manage academic subjects, and oversee all records.
- **Document Verification:** Built-in verification hash system to confirm the authenticity of generated documents.
- **Live Print Preview:** Seamlessly preview and print generated documents or original PDFs directly from the browser, with an auto-hidden UI for a clean printout.
- **Modern Aesthetic:** A fully responsive, dark-mode-ready interface featuring micro-animations and a premium, clean layout.

## 🛠️ Technology Stack

- **Frontend:** React (Vite), Vanilla CSS, React-PDF, React Router
- **Backend:** Node.js, Express, `pg` (PostgreSQL Client), `pdf-lib` (for PDF manipulation), Multer (file uploads), bcrypt (password hashing)
- **Database:** PostgreSQL
- **Authentication:** JWT (JSON Web Tokens)

---

## 💻 Local Setup Instructions

### 1. Database Setup

1. Ensure PostgreSQL is installed and running on your machine.
2. Create a new database for the application (e.g., `rapc-assign-referee`).
3. Run the provided `schema.sql` script against your database to create all necessary tables and constraints.
   ```bash
   psql -U postgres -d referee_db -f schema.sql
   ```

### 2. Backend Setup

1. Navigate to the `Backend` directory:
   ```bash
   cd Backend
   ```
2. Install the dependencies:
   ```bash
   npm install
   ```
3. Set up your environment variables:
   - Copy `.env.example` to `.env` (if applicable)
   - Update the `.env` file with your database credentials (`DB_USER`, `DB_PASSWORD`, `DB_NAME`, etc.) and set a secure `JWT_SECRET`.
4. Run the database seed script to create the default administrative accounts (make sure the DB is running):
   ```bash
   npm run seed
   ```
5. Start the backend development server:
   ```bash
   npm run dev
   ```
   _(The server will run on http://localhost:5000)_

### 3. Frontend Setup

1. Open a new terminal and navigate to the `Frontend` directory:
   ```bash
   cd Frontend
   ```
2. Install the dependencies:
   ```bash
   npm install
   ```
3. Start the frontend development server:
   ```bash
   npm run dev
   ```
   _(The frontend will run on http://localhost:5173)_

---

## 🔑 Default Accounts (from seed)

After running the seed script (`npm run seed`), the following default administrative accounts are available:

- **Admin:** Username: `admin` | Password: `Admin@1234`
- **Vice Chancellor (V.C.):** Username: `vc` | Password: `V. C.@1234`

_(Note: Faculty Staff accounts must be created by the Admin from the Admin Dashboard. The Admin can also change any user's password at any time)._

---

## 🔒 Recent Security & Feature Updates

### Feature Enhancements

- **Verification Tracking:** Added an `is_verified` boolean column to track mandatory VC verification checks.
- **Mandatory Referee Selection for PDFs:** When stamping PDFs, the VC must now explicitly select exactly 2 referees using checkboxes, matching the flow of auto-generated documents.
- **Dynamic Confirmation Text:** The VC dashboard now displays dynamic approval text showing which specific referee numbers are selected.
- **UI Polish:** Disabled confirmation buttons now correctly appear faded and unclickable to improve UX.
- **Dashboard Columns:** Replaced the "Verified" column with a "Selected Referees" column on the Admin and Faculty/Staff dashboards.

### Security Fixes

- **Secret Management:** Ensured `.env` files and the `/uploads/` directory are completely ignored by git.
- **Protected Documents:** PDF files in `/uploads` are now strictly protected behind JWT authentication and path traversal safeguards.
- **Password Enforcement:** Added an 8-character minimum password length requirement for user creation and password resets.
- **API Validation:** Hardened the `/stamp` API endpoint with strict input validation for PDF coordinates and referee selections.
- **State Protection:** Prevented finalized ("selected") records from being re-stamped or modified.
- **Data Exposure:** Reduced the data payload of the public `/verify/:hash` endpoint to only necessary verification fields.
- **Access Control:** Faculty/Staff can now only mark their _own_ records as "read", preventing unauthorized status changes.
