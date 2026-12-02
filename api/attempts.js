const {
  isDatabaseConfigured,
  getPool,
  ensureSchema,
  getAuthenticatedUser,
  getUserQuota,
  sendJson
} = require('./_db');

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') return sendJson(res, 200, { ok: true });
  if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: 'Method not allowed' });

  if (!isDatabaseConfigured()) {
    return sendJson(res, 503, { ok: false, mode: 'local', error: 'Veritabanı bağlantısı yok.' });
  }

  try {
    await ensureSchema();
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return sendJson(res, 401, { ok: false, error: 'Bu işlem için giriş yapmanız gerekmektedir.' });
    }

    const pool = getPool();
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const quota = await getUserQuota(user.id, user.daily_limit);

    // Pre-check mode (called right before starting a simulation run)
    if (body.checkOnly) {
      if (quota.exceeded) {
        return sendJson(res, 429, {
          ok: false,
          quotaExceeded: true,
          quota,
          error: `Günlük simülasyon kullanım kotanız (${quota.usedToday}/${quota.dailyLimit}) doldu! Yeni haklarınız ${quota.resetLabel} yenilenecektir.`
        });
      }
      return sendJson(res, 200, { ok: true, quota });
    }

    if (quota.exceeded) {
      return sendJson(res, 429, {
        ok: false,
        quotaExceeded: true,
        quota,
        error: `Günlük simülasyon kullanım kotanız (${quota.usedToday}/${quota.dailyLimit}) doldu! Yeni haklarınız ${quota.resetLabel} yenilenecektir.`
      });
    }

    const groupNo = String(body.groupNo || user.group_no || user.full_name || 'Grup').trim();
    const studentNames = String(body.studentNames || user.full_name || '').trim();
    const className = String(body.className || user.class_name || '7-A').trim();

    await pool.query(
      `INSERT INTO student_groups (group_no, student_names, class_name, user_id, last_active_at)
       VALUES ($1, $2, $3, $4, NOW())
       ON CONFLICT (group_no) DO UPDATE SET
         student_names = CASE WHEN EXCLUDED.student_names <> '' THEN EXCLUDED.student_names ELSE student_groups.student_names END,
         class_name = CASE WHEN EXCLUDED.class_name <> '' THEN EXCLUDED.class_name ELSE student_groups.class_name END,
         last_active_at = NOW()`,
      [groupNo, studentNames, className, user.id]
    );

    const inserted = await pool.query(
      `INSERT INTO simulation_attempts
        (user_id, group_no, mission_id, is_success, error_message, blocks_used, used_loop, used_condition, science_score, algo_score, stars)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING *`,
      [
        user.id,
        groupNo,
        Number(body.missionId || 1),
        Boolean(body.isSuccess),
        String(body.errorMessage || ''),
        Number(body.blocksUsed || 0),
        Boolean(body.usedLoop),
        Boolean(body.usedCondition),
        Number(body.scienceScore || 0),
        Number(body.algoScore || 0),
        Number(body.stars || 0)
      ]
    );

    const updatedQuota = await getUserQuota(user.id, user.daily_limit);
    return sendJson(res, 201, { ok: true, mode: 'vercel-postgres', attempt: inserted.rows[0], quota: updatedQuota });
  } catch (err) {
    console.error('Attempts error:', err);
    return sendJson(res, 500, { ok: false, error: 'Kayıt hatası: ' + err.message });
  }
};
