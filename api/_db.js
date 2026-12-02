const { Pool } = require('pg');
const crypto = require('crypto');

let pool = null;
let initialized = false;

function getConnectionString() {
  return process.env.POSTGRES_URL || process.env.DATABASE_URL || '';
}

function isDatabaseConfigured() {
  return Boolean(getConnectionString());
}

function getPool() {
  if (!pool) {
    const connStr = getConnectionString();
    if (!connStr) return null;
    pool = new Pool({
      connectionString: connStr,
      ssl: connStr.includes('localhost') || connStr.includes('127.0.0.1')
        ? false
        : { rejectUnauthorized: false }
    });
  }
  return pool;
}

async function ensureSchema() {
  const p = getPool();
  if (!p) return false;
  if (initialized) return true;

  await p.query(`
    CREATE TABLE IF NOT EXISTS teachers (
      id SERIAL PRIMARY KEY,
      full_name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      school_name TEXT DEFAULT '',
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  await p.query(`
    CREATE TABLE IF NOT EXISTS student_groups (
      id SERIAL PRIMARY KEY,
      group_no TEXT UNIQUE NOT NULL,
      student_names TEXT DEFAULT '',
      class_name TEXT DEFAULT '7. Sınıf',
      created_at TIMESTAMPTZ DEFAULT NOW(),
      last_active_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  await p.query(`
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
  `);

  initialized = true;
  return true;
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(String(password), salt, 10000, 32, 'sha256').toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, hash] = String(stored || '').split(':');
  if (!salt || !hash) return false;
  const candidate = crypto.pbkdf2Sync(String(password), salt, 10000, 32, 'sha256').toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(candidate, 'hex'));
}

function sendJson(res, status, data) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.end(JSON.stringify(data));
}

module.exports = {
  isDatabaseConfigured,
  getPool,
  ensureSchema,
  hashPassword,
  verifyPassword,
  sendJson
};
