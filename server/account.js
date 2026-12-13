// Hesap sayfası API'si (web sitesinden): profil, avatar, e-posta, şifre değiştirme, EP talebi
const db = require('./db');
const { requireAuth, hashPassword, checkPassword } = require('./auth');
const config = require('./config');
const express = require('express');

const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
const AVATAR_RE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

async function migrate() {
  await db.query(`ALTER TABLE accounts ADD COLUMN IF NOT EXISTS email VARCHAR(200)`);
  await db.query(`ALTER TABLE accounts ADD COLUMN IF NOT EXISTS avatar TEXT`);
  await db.query(`CREATE TABLE IF NOT EXISTS ep_requests (
    id SERIAL PRIMARY KEY, account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    amount INTEGER NOT NULL, note VARCHAR(300) NOT NULL DEFAULT '', status VARCHAR(10) NOT NULL DEFAULT 'bekliyor',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(), resolved_at TIMESTAMPTZ)`);
}

function routes(app) {
  const ready = migrate().catch((e) => console.error('hesap göçü', e.message));
  const wrap = (fn) => async (req, res) => {
    try { await ready; await fn(req, res); } catch (e) { console.error('hesap', e); res.status(500).json({ error: 'Sunucu hatası.' }); }
  };

  app.get('/api/account/me', requireAuth, wrap(async (req, res) => {
    const a = (await db.query('SELECT username, email, avatar, ep, created_at, last_login FROM accounts WHERE id = $1', [req.account.id])).rows[0];
    const chars = (await db.query('SELECT name, class, level FROM characters WHERE account_id = $1 ORDER BY level DESC, id', [req.account.id])).rows;
    const reqs = (await db.query('SELECT id, amount, note, status, created_at FROM ep_requests WHERE account_id = $1 ORDER BY id DESC LIMIT 10', [req.account.id])).rows;
    res.json({ username: a.username, email: a.email || '', avatar: a.avatar || '', ep: Number(a.ep) || 0, created: a.created_at, last: a.last_login, characters: chars, epRequests: reqs });
  }));

  app.post('/api/account/password', requireAuth, wrap(async (req, res) => {
    const { oldPassword, newPassword } = req.body || {};
    if (typeof newPassword !== 'string' || newPassword.length < 6 || newPassword.length > 100) return res.status(400).json({ error: 'Yeni şifre en az 6 karakter olmalı.' });
    const row = (await db.query('SELECT password_hash FROM accounts WHERE id = $1', [req.account.id])).rows[0];
    if (!(await checkPassword(String(oldPassword || ''), row.password_hash))) return res.status(403).json({ error: 'Eski şifre yanlış.' });
    await db.query('UPDATE accounts SET password_hash = $2 WHERE id = $1', [req.account.id, await hashPassword(newPassword)]);
    const keep = req.get('authorization')?.replace(/^Bearer /, '');
    await db.query('DELETE FROM sessions WHERE account_id = $1 AND token <> $2', [req.account.id, keep]);   // diğer cihazlar çıkış yapar
    res.json({ ok: true, msg: 'Şifre değişti. Diğer cihazlardaki oturumlar kapatıldı.' });
  }));

  app.post('/api/account/email', requireAuth, wrap(async (req, res) => {
    const email = String((req.body || {}).email || '').trim();
    if (email && !EMAIL_RE.test(email)) return res.status(400).json({ error: 'E-posta adresi geçersiz.' });
    await db.query('UPDATE accounts SET email = $2 WHERE id = $1', [req.account.id, email || null]);
    res.json({ ok: true, msg: email ? 'E-posta kaydedildi.' : 'E-posta silindi.' });
  }));

  app.post('/api/account/avatar', requireAuth, wrap(async (req, res) => {
    const data = String((req.body || {}).data || '');
    if (data && (!AVATAR_RE.test(data) || data.length > 200000)) return res.status(400).json({ error: 'Resim geçersiz veya çok büyük.' });
    await db.query('UPDATE accounts SET avatar = $2 WHERE id = $1', [req.account.id, data || null]);
    res.json({ ok: true, msg: data ? 'Profil resmi güncellendi.' : 'Profil resmi kaldırıldı.' });
  }));

  // EP yükleme talebi: ödeme sağlayıcısı bağlı değil; talep yöneticiye düşer, onaylanınca EP hesaba işlenir
  app.post('/api/account/ep-request', requireAuth, wrap(async (req, res) => {
    const amount = Math.floor(Number((req.body || {}).amount));
    const note = String((req.body || {}).note || '').slice(0, 300);
    if (!(amount >= 10 && amount <= 100000)) return res.status(400).json({ error: 'Miktar 10 ile 100000 EP arasında olmalı.' });
    const open = (await db.query(`SELECT count(*)::int AS n FROM ep_requests WHERE account_id = $1 AND status = 'bekliyor'`, [req.account.id])).rows[0].n;
    if (open >= 3) return res.status(429).json({ error: 'En fazla 3 bekleyen talebin olabilir.' });
    await db.query('INSERT INTO ep_requests (account_id, amount, note) VALUES ($1, $2, $3)', [req.account.id, amount, note]);
    res.json({ ok: true, msg: 'Talebin yöneticiye iletildi.' });
  }));

  app.post('/api/account/logout-all', requireAuth, wrap(async (req, res) => {
    const keep = req.get('authorization')?.replace(/^Bearer /, '');
    await db.query('DELETE FROM sessions WHERE account_id = $1 AND token <> $2', [req.account.id, keep]);
    res.json({ ok: true, msg: 'Diğer tüm cihazlardan çıkış yapıldı.' });
  }));

  // yönetici: bekleyen EP talepleri
  const isAdmin = async (id) => (await db.query('SELECT name FROM characters WHERE account_id = $1', [id])).rows.some((c) => config.gmNames.includes(String(c.name).toLocaleLowerCase('tr-TR')));
  const guard = [requireAuth, async (req, res, next) => (await isAdmin(req.account.id).catch(() => false)) ? next() : res.status(403).json({ error: 'Yönetici değil.' })];
  app.get('/api/admin/ep-requests', ...guard, wrap(async (req, res) => {
    const r = await db.query(`SELECT r.id, a.username, r.amount, r.note, r.status, r.created_at FROM ep_requests r JOIN accounts a ON a.id = r.account_id
      ORDER BY (r.status = 'bekliyor') DESC, r.id DESC LIMIT 50`);
    res.json({ list: r.rows });
  }));
  app.post('/api/admin/ep-resolve', ...guard, wrap(async (req, res) => {
    const id = Number((req.body || {}).id), grant = !!(req.body || {}).grant;
    const r = (await db.query(`UPDATE ep_requests SET status = $2, resolved_at = now() WHERE id = $1 AND status = 'bekliyor' RETURNING account_id, amount`, [id, grant ? 'onaylandı' : 'reddedildi'])).rows[0];
    if (!r) return res.status(404).json({ error: 'Talep bulunamadı veya işlenmiş.' });
    if (grant) await db.query('UPDATE accounts SET ep = ep + $2 WHERE id = $1', [r.account_id, r.amount]);
    res.json({ ok: true, msg: grant ? `${r.amount} EP eklendi.` : 'Reddedildi.' });
  }));
}
module.exports = { routes, avatarParser: express.json({ limit: '300kb' }) };
