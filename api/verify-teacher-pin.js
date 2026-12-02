const {
  isDatabaseConfigured,
  getPool,
  ensureSchema,
  verifyPassword,
  getAuthenticatedUser,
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
    const currentUser = await getAuthenticatedUser(req);
    if (!currentUser) {
      return sendJson(res, 401, { ok: false, error: 'Bu işlem için oturum açmanız gerekmektedir.' });
    }

    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const password = String(body.password || '');
    const teacherEmail = String(body.teacherEmail || '').trim().toLowerCase();

    if (!password) {
      return sendJson(res, 400, { ok: false, error: 'Lütfen öğretmen şifresini giriniz.' });
    }

    const pool = getPool();
    const query = teacherEmail
      ? await pool.query("SELECT id, full_name, email, password_hash FROM users WHERE role = 'teacher' AND email = $1", [teacherEmail])
      : await pool.query("SELECT id, full_name, email, password_hash FROM users WHERE role = 'teacher'");

    if (query.rows.length === 0) {
      return sendJson(res, 404, {
        ok: false,
        error: 'Sistemde kayıtlı öğretmen hesabı bulunamadı. Önce bir öğretmen hesabı oluşturulmalıdır.'
      });
    }

    for (const teacher of query.rows) {
      if (verifyPassword(password, teacher.password_hash)) {
        return sendJson(res, 200, {
          ok: true,
          unlockedBy: { full_name: teacher.full_name, email: teacher.email }
        });
      }
    }

    return sendJson(res, 401, { ok: false, error: 'Öğretmen şifresi hatalı! İpucu ve örnek kod erişimi reddedildi.' });
  } catch (err) {
    console.error('Teacher unlock error:', err);
    return sendJson(res, 500, { ok: false, error: 'Doğrulama hatası: ' + err.message });
  }
};
