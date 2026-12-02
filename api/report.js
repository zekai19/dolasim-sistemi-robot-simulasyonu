const { isDatabaseConfigured, getPool, ensureSchema, sendJson } = require('./_db');

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') return sendJson(res, 200, { ok: true });

  if (!isDatabaseConfigured()) {
    return sendJson(res, 503, { ok: false, mode: 'local', error: 'Veritabanı bağlantısı yok.' });
  }

  try {
    await ensureSchema();
    const pool = getPool();

    if (req.method === 'GET') {
      const groupsRes = await pool.query('SELECT * FROM student_groups ORDER BY last_active_at DESC');
      const attemptsRes = await pool.query('SELECT * FROM simulation_attempts ORDER BY created_at DESC');
      return sendJson(res, 200, {
        ok: true,
        mode: 'vercel-postgres',
        groups: groupsRes.rows,
        attempts: attemptsRes.rows
      });
    }

    if (req.method === 'DELETE') {
      const groupNo = req.query && req.query.groupNo ? String(req.query.groupNo) : '';
      if (groupNo) {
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
