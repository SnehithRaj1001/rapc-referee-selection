-- =============================================================================
--  Referee Assignment System — PostgreSQL Schema
--  Run: psql -U <user> -d <database> -f schema.sql
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Extensions
-- ---------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS pgcrypto;   -- for gen_salt / crypt (used if needed, but seeds are done via Node script)


-- ---------------------------------------------------------------------------
-- 1. USERS
--    Roles: 'admin' | 'vc' | 'rapcStaff'
--    Admin and V. C. are seeded automatically via backend seed script.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    id            SERIAL       PRIMARY KEY,
    username      TEXT         NOT NULL UNIQUE,
    password_hash TEXT         NOT NULL,
    role          TEXT         NOT NULL CHECK (role IN ('admin', 'vc', 'rapcStaff')),
    full_name     TEXT,
    email         TEXT,
    is_active     BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 2. SUBJECTS
--    Standalone lookup table — NO foreign keys pointing out of it.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS subjects (
    id          SERIAL       PRIMARY KEY,
    name        TEXT         NOT NULL UNIQUE,   -- e.g. "Computer Science"
    code        TEXT,                           -- optional short code, e.g. "CS"
    faculty     TEXT,
    description TEXT,
    is_active   BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 3. STUDENTS
--    Stores research scholar and guide details.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS students (
    id                SERIAL       PRIMARY KEY,
    phd_scholar_name  TEXT         NOT NULL,
    phd_guide_name    TEXT         NOT NULL,
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    UNIQUE (phd_scholar_name, phd_guide_name)
);

-- ---------------------------------------------------------------------------
-- 4. REFEREES
--    Stores external and internal referees with primary email.
--    Allows reuse across multiple assignment records.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS referees (
    email                 TEXT         PRIMARY KEY,
    username              TEXT         UNIQUE,
    password_hash         TEXT,
    must_change_password  BOOLEAN      NOT NULL DEFAULT TRUE,
    name                  TEXT,
    address               TEXT,
    mobile                TEXT,
    created_at            TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at            TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 5. RECORDS
--    Each record is a filled-in referee-assignment form.
--    Links to students via student_id (FK).
--    Links to referees via ref1_email..ref4_email (FKs).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS records (
    id                    SERIAL       PRIMARY KEY,
    created_by            INT          REFERENCES users(id) ON DELETE SET NULL,
    subject_id            INT          REFERENCES subjects(id) ON DELETE RESTRICT,
    student_id            INT          REFERENCES students(id) ON DELETE SET NULL,
    ref1_email            TEXT         REFERENCES referees(email) ON UPDATE CASCADE ON DELETE SET NULL,
    ref2_email            TEXT         REFERENCES referees(email) ON UPDATE CASCADE ON DELETE SET NULL,
    ref3_email            TEXT         REFERENCES referees(email) ON UPDATE CASCADE ON DELETE SET NULL,
    ref4_email            TEXT         REFERENCES referees(email) ON UPDATE CASCADE ON DELETE SET NULL,
    pdf_path              TEXT,        -- Optional uploaded PDF document
    status                TEXT         NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'selected')),
    opened_by_rapc_staff  BOOLEAN      DEFAULT false,
    selected_referees     INT[]        DEFAULT '{}',
    referee_responses     JSONB        NOT NULL DEFAULT '{}'::jsonb,
    verification_hash     TEXT         UNIQUE,
    is_verified           BOOLEAN      DEFAULT false,
    created_at            TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at            TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_records_created_by ON records(created_by);
CREATE INDEX IF NOT EXISTS idx_records_subject_id  ON records(subject_id);
CREATE INDEX IF NOT EXISTS idx_records_student_id  ON records(student_id);
CREATE INDEX IF NOT EXISTS idx_records_ref1_email  ON records(ref1_email);
CREATE INDEX IF NOT EXISTS idx_records_ref2_email  ON records(ref2_email);
CREATE INDEX IF NOT EXISTS idx_records_ref3_email  ON records(ref3_email);
CREATE INDEX IF NOT EXISTS idx_records_ref4_email  ON records(ref4_email);
CREATE INDEX IF NOT EXISTS idx_records_status      ON records(status);
CREATE INDEX IF NOT EXISTS idx_users_role          ON users(role);
CREATE INDEX IF NOT EXISTS idx_subjects_is_active  ON subjects(is_active);

-- ---------------------------------------------------------------------------
-- Trigger: keep updated_at current on every UPDATE
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_users_updated_at') THEN
        CREATE TRIGGER trg_users_updated_at
        BEFORE UPDATE ON users
        FOR EACH ROW EXECUTE FUNCTION set_updated_at();
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_subjects_updated_at') THEN
        CREATE TRIGGER trg_subjects_updated_at
        BEFORE UPDATE ON subjects
        FOR EACH ROW EXECUTE FUNCTION set_updated_at();
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_students_updated_at') THEN
        CREATE TRIGGER trg_students_updated_at
        BEFORE UPDATE ON students
        FOR EACH ROW EXECUTE FUNCTION set_updated_at();
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_referees_updated_at') THEN
        CREATE TRIGGER trg_referees_updated_at
        BEFORE UPDATE ON referees
        FOR EACH ROW EXECUTE FUNCTION set_updated_at();
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_records_updated_at') THEN
        CREATE TRIGGER trg_records_updated_at
        BEFORE UPDATE ON records
        FOR EACH ROW EXECUTE FUNCTION set_updated_at();
    END IF;
END;
$$;

-- ---------------------------------------------------------------------------
-- Seed: sample subjects (optional — delete / replace as needed)
-- ---------------------------------------------------------------------------
INSERT INTO subjects (name, code, description)
VALUES
    ('Computer Science & Engineering', 'CSE', NULL),
    ('Electronics & Telecommunication', 'EXTC', NULL),
    ('Mechanical Engineering', 'MECH', NULL),
    ('Civil Engineering', 'CIVIL', NULL),
    ('Information Technology', 'IT', NULL),
    ('Physics', 'PHY', NULL),
    ('Chemistry', 'CHEM', NULL),
    ('Mathematics', 'MATH', NULL),
    ('Biotechnology', 'BT', NULL),
    ('Environmental Science', 'ENV', NULL)
ON CONFLICT (name) DO NOTHING;

-- ---------------------------------------------------------------------------
-- Seed: default Admin and V. C. accounts
--   Passwords use pgcrypto's crypt() with blowfish (bf) which is compatible
--   with Node bcrypt verification.
--   Default passwords:
--     admin    → Admin@1234
--     vc → VC@1234
--   Note: These passwords are never force-changed on first login.
-- ---------------------------------------------------------------------------
INSERT INTO users (username, password_hash, role, full_name)
VALUES
    ('admin',
     crypt('Admin@1234', gen_salt('bf', 10)),
     'admin',
     'System Administrator'),

    ('vc',
     crypt('Vc@1234', gen_salt('bf', 10)),
     'vc',
     'V. C.'),

    ('humanities',
     crypt('Humanities@1234', gen_salt('bf', 10)),
     'rapcStaff',
     'Humanities'),

    ('ids',
     crypt('Ids@1234', gen_salt('bf', 10)),
     'rapcStaff',
     'Inter-disciplinary Studies'),

    ('science',
     crypt('Science@1234', gen_salt('bf', 10)),
     'rapcStaff',
     'Science & Technology'),

    ('commerce',
     crypt('Commerce@1234', gen_salt('bf', 10)),
     'rapcStaff',
     'Commerce & Management')
ON CONFLICT (username) DO NOTHING;

-- ---------------------------------------------------------------------------
-- Seed: Subjects by Faculty
-- ---------------------------------------------------------------------------
INSERT INTO subjects (name, code, faculty, description, is_active, created_at, updated_at)
VALUES
    -- Faculty of Humanities
    ('African Studies', NULL, 'Humanities', NULL, TRUE, NOW(), NOW()),
    ('Ancient Indian Culture', NULL, 'Humanities', NULL, TRUE, NOW(), NOW()),
    ('Arabic', NULL, 'Humanities', NULL, TRUE, NOW(), NOW()),
    ('Civics & Politics', NULL, 'Humanities', NULL, TRUE, NOW(), NOW()),
    ('Economics', NULL, 'Humanities', NULL, TRUE, NOW(), NOW()),
    ('English', NULL, 'Humanities', NULL, TRUE, NOW(), NOW()),
    ('Eurasian Studies', NULL, 'Humanities', NULL, TRUE, NOW(), NOW()),
    ('French', NULL, 'Humanities', NULL, TRUE, NOW(), NOW()),
    ('German', NULL, 'Humanities', NULL, TRUE, NOW(), NOW()),
    ('Gujarati', NULL, 'Humanities', NULL, TRUE, NOW(), NOW()),
    ('Hindi', NULL, 'Humanities', NULL, TRUE, NOW(), NOW()),
    ('History', NULL, 'Humanities', NULL, TRUE, NOW(), NOW()),
    ('Islamic Studies', NULL, 'Humanities', NULL, TRUE, NOW(), NOW()),
    ('Kannada', NULL, 'Humanities', NULL, TRUE, NOW(), NOW()),
    ('Labour Studies', NULL, 'Humanities', NULL, TRUE, NOW(), NOW()),
    ('Logic & Philosophy', NULL, 'Humanities', NULL, TRUE, NOW(), NOW()),
    ('Marathi', NULL, 'Humanities', NULL, TRUE, NOW(), NOW()),
    ('Pali', NULL, 'Humanities', NULL, TRUE, NOW(), NOW()),
    ('Persian', NULL, 'Humanities', NULL, TRUE, NOW(), NOW()),
    ('Psychology', NULL, 'Humanities', NULL, TRUE, NOW(), NOW()),
    ('Rural Development', NULL, 'Humanities', NULL, TRUE, NOW(), NOW()),
    ('Russian', NULL, 'Humanities', NULL, TRUE, NOW(), NOW()),
    ('Sanskrit', NULL, 'Humanities', NULL, TRUE, NOW(), NOW()),
    ('Sindhi', NULL, 'Humanities', NULL, TRUE, NOW(), NOW()),
    ('Sociology', NULL, 'Humanities', NULL, TRUE, NOW(), NOW()),
    ('Urdu', NULL, 'Humanities', NULL, TRUE, NOW(), NOW()),

    -- Faculty of Inter-disciplinary Studies
    ('Environmental Science', NULL, 'Inter-disciplinary Studies', NULL, TRUE, NOW(), NOW()),
    ('Geology', NULL, 'Inter-disciplinary Studies', NULL, TRUE, NOW(), NOW()),
    ('Home Science', NULL, 'Inter-disciplinary Studies', NULL, TRUE, NOW(), NOW()),
    ('Communication & Journalism', NULL, 'Inter-disciplinary Studies', NULL, TRUE, NOW(), NOW()),
    ('Geography', NULL, 'Inter-disciplinary Studies', NULL, TRUE, NOW(), NOW()),
    ('Law', NULL, 'Inter-disciplinary Studies', NULL, TRUE, NOW(), NOW()),
    ('Library & Information Science', NULL, 'Inter-disciplinary Studies', NULL, TRUE, NOW(), NOW()),
    ('Linguistics', NULL, 'Inter-disciplinary Studies', NULL, TRUE, NOW(), NOW()),
    ('Social Work', NULL, 'Inter-disciplinary Studies', NULL, TRUE, NOW(), NOW()),
    ('Dance', NULL, 'Inter-disciplinary Studies', NULL, TRUE, NOW(), NOW()),
    ('Education', NULL, 'Inter-disciplinary Studies', NULL, TRUE, NOW(), NOW()),
    ('Fine Arts', NULL, 'Inter-disciplinary Studies', NULL, TRUE, NOW(), NOW()),
    ('Music', NULL, 'Inter-disciplinary Studies', NULL, TRUE, NOW(), NOW()),
    ('Performing Folk Arts', NULL, 'Inter-disciplinary Studies', NULL, TRUE, NOW(), NOW()),
    ('Physical Education', NULL, 'Inter-disciplinary Studies', NULL, TRUE, NOW(), NOW()),
    ('Special Education', NULL, 'Inter-disciplinary Studies', NULL, TRUE, NOW(), NOW()),
    ('Hindu Studies', NULL, 'Inter-disciplinary Studies', NULL, TRUE, NOW(), NOW()),

    -- Faculty of Science & Technology
    ('Applied Biology', NULL, 'Science & Technology', NULL, TRUE, NOW(), NOW()),
    ('Bio-analytical Science', NULL, 'Science & Technology', NULL, TRUE, NOW(), NOW()),
    ('Biochemistry', NULL, 'Science & Technology', NULL, TRUE, NOW(), NOW()),
    ('Bio-physics', NULL, 'Science & Technology', NULL, TRUE, NOW(), NOW()),
    ('Biotechnology', NULL, 'Science & Technology', NULL, TRUE, NOW(), NOW()),
    ('Botany', NULL, 'Science & Technology', NULL, TRUE, NOW(), NOW()),
    ('Chemistry', NULL, 'Science & Technology', NULL, TRUE, NOW(), NOW()),
    ('Computer Science', NULL, 'Science & Technology', NULL, TRUE, NOW(), NOW()),
    ('Forensic Science', NULL, 'Science & Technology', NULL, TRUE, NOW(), NOW()),
    ('Information Technology Science', NULL, 'Science & Technology', NULL, TRUE, NOW(), NOW()),
    ('Life Science', NULL, 'Science & Technology', NULL, TRUE, NOW(), NOW()),
    ('Mathematics', NULL, 'Science & Technology', NULL, TRUE, NOW(), NOW()),
    ('Microbiology', NULL, 'Science & Technology', NULL, TRUE, NOW(), NOW()),
    ('Molecular Biology', NULL, 'Science & Technology', NULL, TRUE, NOW(), NOW()),
    ('Nano Science & Nano Technology', NULL, 'Science & Technology', NULL, TRUE, NOW(), NOW()),
    ('Physics', NULL, 'Science & Technology', NULL, TRUE, NOW(), NOW()),
    ('Statistics', NULL, 'Science & Technology', NULL, TRUE, NOW(), NOW()),
    ('Zoology', NULL, 'Science & Technology', NULL, TRUE, NOW(), NOW()),
    ('Architecture', NULL, 'Science & Technology', NULL, TRUE, NOW(), NOW()),
    ('Biomedical Engineering', NULL, 'Science & Technology', NULL, TRUE, NOW(), NOW()),
    ('Civil Engineering', NULL, 'Science & Technology', NULL, TRUE, NOW(), NOW()),
    ('Computer Engineering', NULL, 'Science & Technology', NULL, TRUE, NOW(), NOW()),
    ('Electrical Engineering', NULL, 'Science & Technology', NULL, TRUE, NOW(), NOW()),
    ('Electronics & Telecommunication Engineering', NULL, 'Science & Technology', NULL, TRUE, NOW(), NOW()),
    ('Electronics Engineering', NULL, 'Science & Technology', NULL, TRUE, NOW(), NOW()),
    ('Information Technology Engineering', NULL, 'Science & Technology', NULL, TRUE, NOW(), NOW()),
    ('Instrumentation Engineering', NULL, 'Science & Technology', NULL, TRUE, NOW(), NOW()),
    ('Mechanical Engineering', NULL, 'Science & Technology', NULL, TRUE, NOW(), NOW()),
    ('Computer Applications', NULL, 'Science & Technology', NULL, TRUE, NOW(), NOW()),
    ('Pharmacy', NULL, 'Science & Technology', NULL, TRUE, NOW(), NOW()),

    -- Faculty of Commerce & Management
    ('Business Policy & Administration', NULL, 'Commerce & Management', NULL, TRUE, NOW(), NOW()),
    ('Business Economics', NULL, 'Commerce & Management', NULL, TRUE, NOW(), NOW()),
    ('Banking & Finance', NULL, 'Commerce & Management', NULL, TRUE, NOW(), NOW()),
    ('Accountancy', NULL, 'Commerce & Management', NULL, TRUE, NOW(), NOW()),
    ('Trade, Transport & Industry', NULL, 'Commerce & Management', NULL, TRUE, NOW(), NOW()),
    ('Business Management', NULL, 'Commerce & Management', NULL, TRUE, NOW(), NOW()),
    ('Management Studies', NULL, 'Commerce & Management', NULL, TRUE, NOW(), NOW())
ON CONFLICT (name) DO UPDATE SET faculty = EXCLUDED.faculty, updated_at = NOW();
