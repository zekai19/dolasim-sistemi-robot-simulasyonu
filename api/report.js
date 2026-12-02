const {
  isDatabaseConfigured,
  getPool,
  ensureSchema,
  getAuthenticatedUser,
  sendJson
} = require('./_db');

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') return sendJson(res, 200, { ok: true });

  if (!isDatabaseConfigured()) {
    return sendJson(res, 503, { ok: false, mode: 'local', error: 'Veritabanı bağlantısı yok.' });
  }

  try {
    await ensureSchema();
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return sendJson(res, 401, { ok: false, error: 'Raporlara erişmek için giriş yapmanız gerekmektedir.' });
    }

    const pool = getPool();

    if (req.method === 'GET') {
      // Teachers see all groups; students see only their own group/user records
      if (user.role === 'teacher') {
        const groupsRes = await pool.query('SELECT * FROM student_groups ORDER BY last_active_at DESC');
        const attemptsRes = await pool.query('SELECT * FROM simulation_attempts ORDER BY created_at DESC');
        return sendJson(res, 200, {
          ok: true,
          mode: 'vercel-postgres',
          scope: 'all',
          groups: groupsRes.rows,
          attempts: attemptsRes.rows
        });
      } else {
        const groupsRes = await pool.query(
          'SELECT * FROM student_groups WHERE user_id = $1 OR group_no = $2 ORDER BY last_active_at DESC',
          [user.id, user.group_no]
        );
        const attemptsRes = await pool.query(
          'SELECT * FROM simulation_attempts WHERE user_id = $1 OR group_no = $2 ORDER BY created_at DESC',
          [user.id, user.group_no]
        );
        return sendJson(res, 200, {
          ok: true,
          mode: 'vercel-postgres',
          scope: 'self',
          groups: groupsRes.rows,
          attempts: attemptsRes.rows
        });
      }
    }

    if (req.method === 'DELETE') {
      if (user.role !== 'teacher') {
        return sendJson(res, 403, { ok: false, error: 'Kayıt silme yetkisi sadece öğretmenlere aittir.' });
      }
      const groupNo = req.query && req.query.groupNo ? String(req.query.groupNo) : '';
      if (groupNo) {
        await pool.query('DELETE FROM simulation_attempts WHERE group_no = $1', [groupNo]);
        await pool.query('DELETE FROM student_groups WHERE group_no = $1', [groupNo]);
      }
      return sendJson(res, 200, { ok: true });
    }

    return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
  } catch (err) {
    console.error('Report error:', err);
    return sendJson(res, 500, { ok: false, error: 'Rapor hatası: ' + err.message });
  }
};
