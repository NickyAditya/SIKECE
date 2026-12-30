-- ============================================================================
-- SIKECE Dashboard — PostgreSQL Schema & Seed Data (32 Siswa Dummy)
-- Kompatibel dengan pgAdmin (PostgreSQL lokal) DAN Supabase SQL Editor.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.users (
  id TEXT PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  nip TEXT,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('Admin', 'Operator TU', 'Guru')),
  position TEXT,
  department TEXT,
  assigned_classes JSONB NOT NULL DEFAULT '["*"]'::jsonb,
  clearance_level INTEGER NOT NULL DEFAULT 1,
  mfa_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  email TEXT,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  password_hash TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.classes (
  id TEXT PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  grade TEXT NOT NULL,
  homeroom_teacher TEXT,
  academic_year TEXT NOT NULL DEFAULT '2026/2027',
  semester TEXT NOT NULL DEFAULT 'Ganjil'
);

CREATE TABLE IF NOT EXISTS public.students (
  nis TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  gender TEXT NOT NULL CHECK (gender IN ('L', 'P')),
  class_name TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  face_status TEXT NOT NULL DEFAULT 'unregistered',
  face_updated_at TEXT,
  parent_phone TEXT
);

CREATE TABLE IF NOT EXISTS public.attendance_records (
  id TEXT PRIMARY KEY,
  nis TEXT NOT NULL,
  name TEXT NOT NULL,
  class_name TEXT NOT NULL,
  date TEXT NOT NULL,
  time TEXT NOT NULL,
  method TEXT NOT NULL,
  status TEXT NOT NULL,
  note TEXT DEFAULT '',
  confidence NUMERIC(4,2)
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id TEXT PRIMARY KEY,
  seq_index INTEGER NOT NULL,
  timestamp TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  actor_name TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  resource TEXT NOT NULL,
  decision TEXT NOT NULL CHECK (decision IN ('ALLOW', 'DENY')),
  severity TEXT NOT NULL CHECK (severity IN ('INFO', 'WARN', 'CRITICAL')),
  detail TEXT NOT NULL,
  client_info JSONB DEFAULT '{}'::jsonb,
  metadata JSONB DEFAULT '{}'::jsonb,
  prev_hash TEXT NOT NULL,
  hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.revoked_tokens (
  jti TEXT PRIMARY KEY,
  revoked_by TEXT,
  reason TEXT,
  revoked_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- Seed Users (1 Admin & 2 Guru — pembagian 4 kelas dari classes.json)
-- ============================================================================
INSERT INTO public.users (id, username, nip, name, role, position, department, assigned_classes, clearance_level, mfa_enabled, email, active, password_hash)
VALUES
  ('usr-1', 'admin', '198904122015032001', 'Dewi Nurhayati, S.Pd.', 'Admin', 'Kepala Staf TU & Admin SIKECE', 'Tata Usaha', '["*"]'::jsonb, 3, TRUE, 'dewi.nurhayati@masirnamiskin.sch.id', TRUE, 'admin123'),
  ('usr-3', 'guru1', '198702152014021002', 'Ust. Hendra Wijaya, S.Si.', 'Guru', 'Wali Kelas XI-IPA & Pengampu X-A', 'Akademik', '["XI-IPA", "X-A"]'::jsonb, 1, FALSE, 'hendra.wijaya@masirnamiskin.sch.id', TRUE, 'guru123'),
  ('usr-4', 'guru2', '199106182018032005', 'Siti Rahmawati, M.Pd.', 'Guru', 'Wali Kelas XII-IPS & Pengampu X-B', 'Akademik', '["X-B", "XII-IPS"]'::jsonb, 1, FALSE, 'siti.rahmawati@masirnamiskin.sch.id', TRUE, 'guru234')
ON CONFLICT (id) DO UPDATE SET
  username = EXCLUDED.username,
  nip = EXCLUDED.nip,
  name = EXCLUDED.name,
  role = EXCLUDED.role,
  position = EXCLUDED.position,
  department = EXCLUDED.department,
  assigned_classes = EXCLUDED.assigned_classes,
  clearance_level = EXCLUDED.clearance_level,
  mfa_enabled = EXCLUDED.mfa_enabled,
  email = EXCLUDED.email,
  active = EXCLUDED.active;

-- ============================================================================
-- Seed Classes (diselaraskan dengan sikece-backend/data/classes.json)
-- ============================================================================
INSERT INTO public.classes (id, name, grade, homeroom_teacher, academic_year, semester)
VALUES
  ('cls-xi-ipa', 'XI-IPA', 'XI', 'Ust. Hendra Wijaya, S.Si.', '2026/2027', 'Ganjil'),
  ('cls-xa', 'X-A', 'X', 'Dewi Nurhayati, S.Pd.', '2026/2027', 'Ganjil'),
  ('cls-xb', 'X-B', 'X', 'M. Ridwan Fauzi, S.Pd.I.', '2026/2027', 'Ganjil'),
  ('cls-xii-ips', 'XII-IPS', 'XII', 'Siti Rahmawati, M.Pd.', '2026/2027', 'Ganjil')
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- Seed 32 Dummy Students
-- ============================================================================
INSERT INTO public.students (nis, name, gender, class_name, active, face_status, face_updated_at, parent_phone)
VALUES
  -- Kelas X-A (9 siswa)
  ('25261001', 'Ahmad Fauzan', 'L', 'X-A', TRUE, 'registered', '2026-11-18', '081220114401'),
  ('25261002', 'Aisyah Putri Ramadhani', 'P', 'X-A', TRUE, 'registered', '2026-11-18', '081220114402'),
  ('25261003', 'Daffa Alfarizi', 'L', 'X-A', TRUE, 'registered', '2026-11-20', '081220114403'),
  ('25261004', 'Fajar Maulana', 'L', 'X-A', TRUE, 'registered', '2026-11-20', '081220114404'),
  ('25261005', 'Fatimah Zahra', 'P', 'X-A', TRUE, 'registered', '2026-11-22', '081220114405'),
  ('25261006', 'Muhammad Rizky', 'L', 'X-A', TRUE, 'registered', '2026-11-22', '081220114406'),
  ('25261007', 'Nabila Khairunnisa', 'P', 'X-A', TRUE, 'registered', '2026-11-23', '081220114407'),
  ('25261008', 'Nurul Aulia', 'P', 'X-A', TRUE, 'incomplete', '2026-11-24', '081220114408'),
  ('25261009', 'Rafi Pratama', 'L', 'X-A', TRUE, 'unregistered', NULL, '081220114409'),

  -- Kelas X-B (8 siswa)
  ('25261010', 'Salma Salsabila', 'P', 'X-B', TRUE, 'registered', '2026-11-25', '081220114410'),
  ('25261011', 'Siti Nurhaliza', 'P', 'X-B', TRUE, 'unregistered', NULL, '081220114411'),
  ('25261012', 'Zidan Ramadhan', 'L', 'X-B', TRUE, 'registered', '2026-11-25', '081220114412'),
  ('25261013', 'Bagas Saputra', 'L', 'X-B', TRUE, 'registered', '2026-11-25', '081220114413'),
  ('25261014', 'Citra Dewi Lestari', 'P', 'X-B', TRUE, 'registered', '2026-11-25', '081220114414'),
  ('25261015', 'Dimas Aditya Putra', 'L', 'X-B', TRUE, 'registered', '2026-11-26', '081220114415'),
  ('25261016', 'Elsa Rahmawati', 'P', 'X-B', TRUE, 'incomplete', '2026-11-26', '081220114416'),
  ('25261017', 'Farhan Nugraha', 'L', 'X-B', TRUE, 'registered', '2026-11-26', '081220114417'),

  -- Kelas XI-IPA (8 siswa)
  ('24252001', 'Hilmi Abdurrahman', 'L', 'XI-IPA', TRUE, 'registered', '2026-11-12', '081321556601'),
  ('24252002', 'Khadijah Azzahra', 'P', 'XI-IPA', TRUE, 'registered', '2026-11-12', '081321556602'),
  ('24252003', 'Luthfi Hakim', 'L', 'XI-IPA', TRUE, 'incomplete', '2026-11-27', '081321556603'),
  ('24252004', 'Gita Permatasari', 'P', 'XI-IPA', TRUE, 'registered', '2026-11-14', '081321556604'),
  ('24252005', 'Hafiz Maulana', 'L', 'XI-IPA', TRUE, 'registered', '2026-11-14', '081321556605'),
  ('24252006', 'Intan Nuraini', 'P', 'XI-IPA', TRUE, 'registered', '2026-11-15', '081321556606'),
  ('24252007', 'Jihan Fadilah', 'P', 'XI-IPA', TRUE, 'registered', '2026-11-15', '081321556607'),
  ('24252008', 'Kevin Pradipta', 'L', 'XI-IPA', TRUE, 'unregistered', NULL, '081321556608'),

  -- Kelas XII-IPS (7 siswa)
  ('23243001', 'Naufal Dzaky', 'L', 'XII-IPS', TRUE, 'registered', '2026-11-07', '085722998801'),
  ('23243002', 'Rahma Maulida', 'P', 'XII-IPS', TRUE, 'registered', '2026-11-07', '085722998802'),
  ('23243003', 'Yusuf Mansur Hidayat', 'L', 'XII-IPS', TRUE, 'unregistered', NULL, '085722998803'),
  ('23243004', 'Maharani Putri', 'P', 'XII-IPS', TRUE, 'registered', '2026-11-08', '085722998804'),
  ('23243005', 'Nanda Kusuma', 'L', 'XII-IPS', TRUE, 'registered', '2026-11-08', '085722998805'),
  ('23243006', 'Putri Amelia Sari', 'P', 'XII-IPS', TRUE, 'registered', '2026-11-09', '085722998806'),
  ('23243007', 'Rizka Oktaviani', 'P', 'XII-IPS', TRUE, 'registered', '2026-11-09', '085722998807')
ON CONFLICT (nis) DO NOTHING;

-- ============================================================================
-- Enable Supabase Realtime pada tabel audit_logs (aman dijalankan di pgAdmin lokal)
-- ============================================================================
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.audit_logs;
    EXCEPTION WHEN duplicate_object THEN
      NULL;
    END;
  END IF;
END $$;

-- ============================================================================
-- Kebijakan RLS Supabase (mengizinkan anon client dashboard SIKECE)
-- Catatan: untuk pentest lab & prototipe SPA, RLS mengizinkan operasi anon terarah.
-- ============================================================================
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.revoked_tokens ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'users' AND policyname = 'sikece_users_all') THEN
    CREATE POLICY sikece_users_all ON public.users FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'classes' AND policyname = 'sikece_classes_all') THEN
    CREATE POLICY sikece_classes_all ON public.classes FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'students' AND policyname = 'sikece_students_all') THEN
    CREATE POLICY sikece_students_all ON public.students FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'attendance_records' AND policyname = 'sikece_attendance_all') THEN
    CREATE POLICY sikece_attendance_all ON public.attendance_records FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'audit_logs' AND policyname = 'sikece_audit_all') THEN
    CREATE POLICY sikece_audit_all ON public.audit_logs FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'revoked_tokens' AND policyname = 'sikece_revoked_all') THEN
    CREATE POLICY sikece_revoked_all ON public.revoked_tokens FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
  END IF;
END $$;
