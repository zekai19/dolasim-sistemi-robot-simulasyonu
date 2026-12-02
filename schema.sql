-- KardiyoBot: Dolaşım Sistemi Robot Simülasyonu — Vercel Postgres (Neon) Şeması

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  full_name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'teacher')),
  group_no TEXT DEFAULT '',
  class_name TEXT DEFAULT '7-A',
  school_name TEXT DEFAULT '',
  daily_limit INTEGER NOT NULL DEFAULT 15,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  last_active_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS student_groups (
  id SERIAL PRIMARY KEY,
  group_no TEXT UNIQUE NOT NULL,
  student_names TEXT DEFAULT '',
  class_name TEXT DEFAULT '7-A',
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  last_active_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS simulation_attempts (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  group_no TEXT NOT NULL,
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

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_attempts_user_date ON simulation_attempts(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_attempts_group ON simulation_attempts(group_no);
