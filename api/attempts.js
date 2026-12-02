const { isDatabaseConfigured, getPool, ensureSchema, sendJson } = require('./_db');

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') return sendJson(res, 200, { ok: true });
  if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: 'Method not allowed' });

  if (!isDatabaseConfigured()) {
    return sendJson(res, 503, { ok: false, mode: 'local', error: 'Veritabanı bağlantısı yok.' });
  }

  try {
    await ensureSchema();
    const pool = getPool();
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const groupNo = String(body.groupNo || '').trim();
    const studentNames = String(body.studentNames || '').trim();
    const className = String(body.className || '7. Sınıf').trim();

    if (!groupNo) {
      return sendJson(res, 400, { ok: false, error: 'Grup No zorunludur.' });
    }

    // Upsert student group
    await pool.query(
      `INSERT INTO student_groups (group_no, student_names, class_name, last_active_at)
       VALUES ($1, $2, $3, NOW())
       ON CONFLICT (group_no) DO UPDATE SET
         student_names = CASE WHEN EXCLUDED.student_names <> '' THEN EXCLUDED.student_names ELSE student_groups.student_names END,
         class_name = CASE WHEN EXCLUDED.class_name <> '' THEN EXCLUDED.class_name ELSE student_groups.class_name END,
         last_active_at = NOW()`,
      [groupNo, studentNames, className]
    );

    // If this is just a group registration/check-in (no missionId), return ok
    if (!body.missionId) {
      return sendJson(res, 200, { ok: true, groupNo });
    }

    const inserted = await pool.query(
      `INSERT INTO simulation_attempts
        (group_no, mission_id, is_success, error_message, blocks_used, used_loop, used_condition, science_score, algo_score, stars)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
      [
        groupNo,
        Number(body.missionId),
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

    return sendJson(res, 201, { ok: true, attempt: inserted.rows[0] });
  } catch (err) {
    console.error('Attempts error:', err);
    return sendJson(res, 500, { ok: false, error: 'Kayıt hatası: ' + err.message });
  }
};
