const { Pool } = require('pg');
const crypto = require('crypto');

let pool = null;
let initialized = false;

const SESSION_COOKIE = 'kardiyobot_session';
const DEFAULT_DAILY_LIMIT = 15;

function getConnectionString() {
  return process.env.POSTGRES_URL || process.env.DATABASE_URL || '';
}

function isDatabaseConfigured() {
  return Boolean(getConnectionString());
}

function getSessionSecret() {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  const seed = getConnectionString() || 'kardiyobot-local-dev-secret';
  return crypto.createHash('sha256').update('kb-session:' + seed).digest('hex');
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
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      full_name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'teacher')),
      group_no TEXT DEFAULT '',
      class_name TEXT DEFAULT '7-A',
      school_name TEXT DEFAULT '',
      daily_limit INTEGER NOT NULL DEFAULT ${DEFAULT_DAILY_LIMIT},
      created_at TIMESTAMPTZ DEFAULT NOW(),
      last_active_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  await p.query(`
    CREATE TABLE IF NOT EXISTS student_groups (
      id SERIAL PRIMARY KEY,
      group_no TEXT UNIQUE NOT NULL,
      student_names TEXT DEFAULT '',
      class_name TEXT DEFAULT '7-A',
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      last_active_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  await p.query(`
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
  `);

  // Safe migrations for existing tables created in earlier iteration
  await p.query(`ALTER TABLE student_groups ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users(id) ON DELETE SET NULL;`);
  await p.query(`ALTER TABLE simulation_attempts ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users(id) ON DELETE CASCADE;`);
  await p.query(`CREATE INDEX IF NOT EXISTS idx_attempts_user_date ON simulation_attempts(user_id, created_at);`);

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

function signSession(payload) {
  const data = Buffer.from(JSON.stringify({ ...payload, exp: Date.now() + 7 * 24 * 60 * 60 * 1000 })).toString('base64url');
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifySession(token) {
  if (!token || !token.includes('.')) return null;
  const [data, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', getSessionSecret()).update(data).digest('base64url');
  try {
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

function parseCookies(req) {
  const header = req.headers && req.headers.cookie ? req.headers.cookie : '';
  const out = {};
  header.split(';').forEach(part => {
    const idx = part.indexOf('=');
    if (idx > 0) {
      out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
    }
  });
  return out;
}

function setSessionCookie(res, req, payload) {
  const token = signSession(payload);
  const isHttps = Boolean((req.headers && req.headers['x-forwarded-proto'] === 'https') || process.env.VERCEL);
  const attrs = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${7 * 24 * 60 * 60}`
  ];
  if (isHttps) attrs.push('Secure');
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function clearSessionCookie(res, req) {
  const isHttps = Boolean((req.headers && req.headers['x-forwarded-proto'] === 'https') || process.env.VERCEL);
  const attrs = [
    `${SESSION_COOKIE}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0'
  ];
  if (isHttps) attrs.push('Secure');
  res.setHeader('Set-Cookie', attrs.join('; '));
}

async function getAuthenticatedUser(req) {
  const cookies = parseCookies(req);
  const session = verifySession(cookies[SESSION_COOKIE]);
  if (!session || !session.userId) return null;
  const pool = getPool();
  if (!pool) return null;
  const res = await pool.query(
    'SELECT id, full_name, email, role, group_no, class_name, school_name, daily_limit, created_at FROM users WHERE id = $1',
    [session.userId]
  );
  return res.rows[0] || null;
}

async function getUserQuota(userId, dailyLimit = DEFAULT_DAILY_LIMIT) {
  const pool = getPool();
  const limit = Number(dailyLimit || DEFAULT_DAILY_LIMIT);
  const q = await pool.query(
    `SELECT COUNT(*)::int AS used_today
     FROM simulation_attempts
     WHERE user_id = $1
       AND (created_at AT TIME ZONE 'Europe/Istanbul')::date = (NOW() AT TIME ZONE 'Europe/Istanbul')::date`,
    [userId]
  );
  const usedToday = q.rows[0] ? q.rows[0].used_today : 0;
  const remaining = Math.max(0, limit - usedToday);
  return {
    period: 'daily',
    dailyLimit: limit,
    usedToday,
    remaining,
    exceeded: remaining <= 0,
    resetLabel: 'Yarın 00:00 (TSİ)'
  };
}

function sendJson(res, status, data) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

module.exports = {
  DEFAULT_DAILY_LIMIT,
  isDatabaseConfigured,
  getPool,
  ensureSchema,
  hashPassword,
  verifyPassword,
  setSessionCookie,
  clearSessionCookie,
  getAuthenticatedUser,
  getUserQuota,
  sendJson
};
