const { isDatabaseConfigured, getPool, ensureSchema, hashPassword, verifyPassword, sendJson } = require('./_db');

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') return sendJson(res, 200, { ok: true });
  if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: 'Method not allowed' });

  if (!isDatabaseConfigured()) {
    return sendJson(res, 503, { ok: false, mode: 'local', error: 'Veritabanı bağlantısı yapılandırılmadı (Yerel mod kullanılacak).' });
  }

  try {
    await ensureSchema();
    const pool = getPool();
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const action = body.action;
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (!email || !password) {
      return sendJson(res, 400, { ok: false, error: 'E-posta ve şifre alanları zorunludur.' });
    }

    if (action === 'register') {
      const fullName = String(body.fullName || '').trim() || 'Öğretmen';
      const schoolName = String(body.schoolName || '').trim();
      const existing = await pool.query('SELECT id FROM teachers WHERE email = $1', [email]);
      if (existing.rows.length > 0) {
        return sendJson(res, 409, { ok: false, error: 'Bu e-posta adresi zaten kayıtlı.' });
      }
      const passwordHash = hashPassword(password);
      const inserted = await pool.query(
        'INSERT INTO teachers (full_name, email, password_hash, school_name) VALUES ($1, $2, $3, $4) RETURNING id, full_name, email, school_name, created_at',
        [fullName, email, passwordHash, schoolName]
      );
      return sendJson(res, 201, { ok: true, teacher: inserted.rows[0] });
    }

    if (action === 'login') {
      const found = await pool.query('SELECT id, full_name, email, password_hash, school_name FROM teachers WHERE email = $1', [email]);
      if (found.rows.length === 0 || !verifyPassword(password, found.rows[0].password_hash)) {
        return sendJson(res, 401, { ok: false, error: 'E-posta veya şifre hatalı.' });
      }
      const t = found.rows[0];
      return sendJson(res, 200, {
        ok: true,
        teacher: { id: t.id, full_name: t.full_name, email: t.email, school_name: t.school_name }
      });
    }

    return sendJson(res, 400, { ok: false, error: 'Geçersiz işlem.' });
  } catch (err) {
    console.error('Auth error:', err);
    return sendJson(res, 500, { ok: false, error: 'Sunucu hatası: ' + err.message });
  }
};
