-- Dolaşım Sistemi Robot Simülasyonu — Vercel Postgres / Neon Veritabanı Şeması

CREATE TABLE IF NOT EXISTS teachers (
  id SERIAL PRIMARY KEY,
  full_name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  school_name TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS student_groups (
  id SERIAL PRIMARY KEY,
  group_no TEXT UNIQUE NOT NULL,
  student_names TEXT DEFAULT '',
  class_name TEXT DEFAULT '7. Sınıf',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  last_active_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS simulation_attempts (
  id SERIAL PRIMARY KEY,
  group_no TEXT NOT NULL REFERENCES student_groups(group_no) ON DELETE CASCADE,
  mission_id INTEGER NOT NULL CHECK (mission_id IN (1, 2, 3)),
  is_success BOOLEAN NOT NULL DEFAULT FALSE,
  error_message TEXT DEFAULT '',
  blocks_used INTEGER NOT NULL DEFAULT 0,
  used_loop BOOLEAN NOT NULL DEFAULT FALSE,
  used_condition BOOLEAN NOT NULL DEFAULT FALSE,
  science_score INTEGER NOT NULL DEFAULT 0,
  algo_score INTEGER NOT NULL DEFAULT 0,
  stars INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_attempts_group ON simulation_attempts(group_no);
CREATE INDEX IF NOT EXISTS idx_attempts_mission ON simulation_attempts(mission_id);
