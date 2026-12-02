const {
  isDatabaseConfigured,
  ensureSchema,
  getAuthenticatedUser,
  getUserQuota,
  sendJson
} = require('./_db');

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') return sendJson(res, 200, { ok: true });
  if (req.method !== 'GET') return sendJson(res, 405, { ok: false, error: 'Method not allowed' });

  if (!isDatabaseConfigured()) {
    return sendJson(res, 503, { ok: false, mode: 'local', error: 'Veritabanı bağlantısı yok.' });
  }

  try {
    await ensureSchema();
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return sendJson(res, 401, { ok: false, authenticated: false, error: 'Oturum açmanız gerekiyor.' });
    }
    const quota = await getUserQuota(user.id, user.daily_limit);
    return sendJson(res, 200, { ok: true, authenticated: true, mode: 'vercel-postgres', user, quota });
  } catch (err) {
    console.error('Me error:', err);
    return sendJson(res, 500, { ok: false, error: 'Sunucu hatası: ' + err.message });
  }
};
