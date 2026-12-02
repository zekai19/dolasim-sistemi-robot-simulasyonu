const { clearSessionCookie, sendJson } = require('./_db');

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') return sendJson(res, 200, { ok: true });
  if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
  clearSessionCookie(res, req);
  return sendJson(res, 200, { ok: true, message: 'Oturum güvenli şekilde kapatıldı.' });
};
