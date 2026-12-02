const {
  DEFAULT_DAILY_LIMIT,
  isDatabaseConfigured,
  getPool,
  ensureSchema,
  hashPassword,
  verifyPassword,
  setSessionCookie,
  getUserQuota,
  sendJson
} = require('./_db');

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') return sendJson(res, 200, { ok: true });
  if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: 'Method not allowed' });

  if (!isDatabaseConfigured()) {
    return sendJson(res, 503, { ok: false, mode: 'local', error: 'Veritabanı bağlantısı yapılandırılmadı.' });
  }

  try {
    await ensureSchema();
    const pool = getPool();
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const action = body.action;
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (!email || !email.includes('@') || password.length < 6) {
      return sendJson(res, 400, { ok: false, error: 'Geçerli bir e-posta adresi ve en az 6 karakterli şifre giriniz.' });
    }

    if (action === 'register') {
      const role = body.role === 'teacher' ? 'teacher' : 'student';
      const fullName = String(body.fullName || '').trim();
      const groupNo = String(body.groupNo || '').trim();
      const className = String(body.className || '7-A').trim();
      const schoolName = String(body.schoolName || '').trim();

      if (!fullName) {
        return sendJson(res, 400, { ok: false, error: 'Ad Soyad alanı zorunludur.' });
      }
      if (role === 'student' && !groupNo) {
        return sendJson(res, 400, { ok: false, error: 'Öğrenci kaydı için Grup No zorunludur (Örn: Grup 1).' });
      }

      const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
      if (existing.rows.length > 0) {
        return sendJson(res, 409, { ok: false, error: 'Bu e-posta adresi zaten kayıtlı. Lütfen giriş yapın.' });
      }

      const passwordHash = hashPassword(password);
      const dailyLimit = role === 'teacher' ? 50 : DEFAULT_DAILY_LIMIT;
      const inserted = await pool.query(
        `INSERT INTO users (full_name, email, password_hash, role, group_no, class_name, school_name, daily_limit)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING id, full_name, email, role, group_no, class_name, school_name, daily_limit, created_at`,
        [fullName, email, passwordHash, role, groupNo, className, schoolName, dailyLimit]
      );
      const user = inserted.rows[0];

      if (role === 'student' && groupNo) {
        await pool.query(
          `INSERT INTO student_groups (group_no, student_names, class_name, user_id, last_active_at)
           VALUES ($1, $2, $3, $4, NOW())
           ON CONFLICT (group_no) DO UPDATE SET
             student_names = CASE WHEN EXCLUDED.student_names <> '' THEN EXCLUDED.student_names ELSE student_groups.student_names END,
             class_name = EXCLUDED.class_name,
             user_id = COALESCE(student_groups.user_id, EXCLUDED.user_id),
             last_active_at = NOW()`,
          [groupNo, fullName, className, user.id]
        );
      }

      setSessionCookie(res, req, { userId: user.id, role: user.role });
      const quota = await getUserQuota(user.id, user.daily_limit);
      return sendJson(res, 201, { ok: true, mode: 'vercel-postgres', user, quota });
    }

    if (action === 'login') {
      const found = await pool.query(
        'SELECT id, full_name, email, password_hash, role, group_no, class_name, school_name, daily_limit FROM users WHERE email = $1',
        [email]
      );
      if (found.rows.length === 0 || !verifyPassword(password, found.rows[0].password_hash)) {
        return sendJson(res, 401, { ok: false, error: 'E-posta veya şifre hatalı.' });
      }
      const row = found.rows[0];
      await pool.query('UPDATE users SET last_active_at = NOW() WHERE id = $1', [row.id]);
      const user = {
        id: row.id,
        full_name: row.full_name,
        email: row.email,
        role: row.role,
        group_no: row.group_no,
        class_name: row.class_name,
        school_name: row.school_name,
        daily_limit: row.daily_limit
      };
      setSessionCookie(res, req, { userId: user.id, role: user.role });
      const quota = await getUserQuota(user.id, user.daily_limit);
      return sendJson(res, 200, { ok: true, mode: 'vercel-postgres', user, quota });
    }

    return sendJson(res, 400, { ok: false, error: 'Geçersiz işlem.' });
  } catch (err) {
    console.error('Auth error:', err);
    return sendJson(res, 500, { ok: false, error: 'Sunucu hatası: ' + err.message });
  }
};
