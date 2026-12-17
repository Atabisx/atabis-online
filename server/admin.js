// Yönetim paneli API'si (/admin sayfası bunu kullanır).
// Sadece GM karakteri (.env GM_NAMES) olan hesaplar girebilir.
const db = require('./db');
const config = require('./config');
const { requireAuth } = require('./auth');
const OV = require('./game/overrides');

async function isAdmin(accountId) {
  const r = await db.query('SELECT name FROM characters WHERE account_id = $1', [accountId]);
  return r.rows.some((c) => config.gmNames.includes(String(c.name).toLocaleLowerCase('tr-TR')));
}

function routes(app, world) {
  const A = world.admin;
  const R = require('./game/rules');
  // demirci ekranı için herkese açık sayılar (şanslar, ücret çarpanı, taş yükseltme eşyaları)
  app.get('/api/tune', (req, res) => res.json({ upChance: R.UP_CHANCE, stoneUpChance: R.STONE_UP_CHANCE, stoneAddChance: R.STONE_ADD_CHANCE, upgradeCostMul: R.TUNE.upgradeCostMul, stoneUpItems: R.TUNE.stoneUpItems }));
  const guard = [requireAuth, async (req, res, next) => {
    try {
      if (!(await isAdmin(req.account.id))) return res.status(403).json({ error: 'Bu hesap yönetici değil. GM karakteri olan hesapla giriş yap.' });
      return next();
    } catch (e) { res.status(500).json({ error: 'Sunucu hatası.' }); }
  }];
  // hata yakalayan sarmalayıcı: işlem mesajı { ok, msg } olarak döner
  const act = (fn) => async (req, res) => {
    try { const out = await fn(req.body || {}, req); res.json(typeof out === 'string' ? { ok: true, msg: out } : out); }
    catch (e) { res.status(400).json({ error: e.message || 'İşlem yapılamadı.' }); }
  };

  // GM ata / al: panelden eklenenler veritabanında (settings.gm_names) saklanır; .env'dekiler panelden alınamaz
  app.post('/api/admin/gm', ...guard, act(async (b) => {
    const name = String(b.name || '').trim(); const l = name.toLocaleLowerCase('tr-TR');
    const r = await db.query('SELECT name FROM characters WHERE lower(name) = $1', [l]);
    if (!r.rows[0]) throw new Error(`${name} adında karakter yok.`);
    const real = r.rows[0].name; const rl = real.toLocaleLowerCase('tr-TR');
    const envGm = (process.env.GM_NAMES || 'Atabis').split(',').map((s) => s.trim().toLocaleLowerCase('tr-TR'));
    const cur = await db.query("SELECT value FROM settings WHERE key = 'gm_names'");
    let list = cur.rows[0] ? (typeof cur.rows[0].value === 'string' ? JSON.parse(cur.rows[0].value) : cur.rows[0].value) : [];
    list = list.filter((n) => String(n).toLocaleLowerCase('tr-TR') !== rl);
    if (b.on) { list.push(real); if (!config.gmNames.includes(rl)) config.gmNames.push(rl); }
    else {
      if (envGm.includes(rl)) throw new Error('Bu GM .env dosyasından (GM_NAMES) geliyor; panelden alınamaz.');
      const i = config.gmNames.indexOf(rl); if (i >= 0) config.gmNames.splice(i, 1);
    }
    await db.query("INSERT INTO settings (key, value) VALUES ('gm_names', $1) ON CONFLICT (key) DO UPDATE SET value = $1", [JSON.stringify(list)]);
    let kicked = false; try { if (A.online().some((o) => o.name === real)) { A.kick(real); kicked = true; } } catch (e) { /* yoksay */ }
    return { ok: true, msg: `${real} artık ${b.on ? 'GM' : 'GM değil'}.${kicked ? ' Oyundaysa yeniden girmesi için oyundan atıldı.' : ''}` };
  }));
  app.get('/api/admin/me', ...guard, (req, res) => res.json({ username: req.account.username }));

  app.get('/api/admin/summary', ...guard, act(async () => {
    const q = async (sql) => (await db.query(sql)).rows[0];
    const acc = await q('SELECT count(*)::int AS n FROM accounts');
    const ch = await q('SELECT count(*)::int AS n, coalesce(max(level), 0) AS top, coalesce(sum(yang), 0)::text AS yang FROM characters');
    const today = await q("SELECT count(*)::int AS n FROM characters WHERE last_played > now() - interval '1 day'");
    const newAcc = await q("SELECT count(*)::int AS n FROM accounts WHERE created_at > now() - interval '7 days'");
    const cls = (await db.query('SELECT class, count(*)::int AS n FROM characters GROUP BY class ORDER BY n DESC')).rows;
    const top = (await db.query('SELECT name, class, level FROM characters ORDER BY level DESC, exp DESC LIMIT 10')).rows;
    return { accounts: acc.n, characters: ch.n, topLevel: ch.top, totalYang: ch.yang, activeToday: today.n, newAccounts: newAcc.n, classes: cls, top,
      online: A.online(), events: A.events(), eventTypes: A.eventTypes(), expRate: A.expRate() };
  }));

  app.get('/api/admin/players', ...guard, act(async (b, req) => {
    const s = String((req.query || {}).q || '').trim();
    const r = await db.query(
      `SELECT c.name, c.class, c.level, c.yang::text AS yang, c.map_id, c.last_played, a.username FROM characters c JOIN accounts a ON a.id = c.account_id
       WHERE $1 = '' OR c.name ILIKE '%' || $1 || '%' OR a.username ILIKE '%' || $1 || '%'
       ORDER BY c.last_played DESC NULLS LAST LIMIT 200`, [s]);
    const on = new Set(A.online().map((o) => o.name));
    return { players: r.rows.map((x) => ({ ...x, online: on.has(x.name) })) };
  }));

  app.get('/api/admin/player/:name', ...guard, act(async (b, req) => {
    const c = await A.character(req.params.name);
    if (!c) throw new Error(`${req.params.name} adında karakter yok.`);
    c.gm = config.gmNames.includes(String(c.name).toLocaleLowerCase('tr-TR'));
    return c;
  }));

  app.post('/api/admin/give', ...guard, act((b) => A.give(String(b.name || ''), String(b.key || ''), b.n, b.maxed !== false)));
  app.post('/api/admin/remove', ...guard, act((b) => A.removeItem(String(b.name || ''), b.uid)));
  app.post('/api/admin/level', ...guard, act((b) => A.setLevel(String(b.name || ''), b.level)));
  app.post('/api/admin/yang', ...guard, act((b) => A.setYang(String(b.name || ''), b.yang)));
  app.post('/api/admin/ep', ...guard, act((b) => A.ep(String(b.name || ''), b.amount)));
  app.post('/api/admin/teleport', ...guard, act((b) => A.teleport(String(b.name || ''), Number(b.map))));
  app.post('/api/admin/kick', ...guard, act((b) => A.kick(String(b.name || ''))));
  app.post('/api/admin/announce', ...guard, act((b) => A.announce(b.text)));
  app.post('/api/admin/exprate', ...guard, act((b) => A.setExpRate(b.mul, b.minutes)));
  app.post('/api/admin/event', ...guard, act((b) => A.event(String(b.type || ''), b.minutes, !!b.stop)));
  // ---- oyun verisi düzenleme: yaratık, eşya, harita, düşme oranları ----
  app.get('/api/admin/data', ...guard, act(async () => OV.info()));
  // { section: 'mobs'|'items'|'maps', key, patch: { alan: değer | null } }
  app.post('/api/admin/set', ...guard, act(async (b) => {
    await OV.set(db, String(b.section), String(b.key), b.patch);
    const n = b.section === 'mobs' ? A.respawn(String(b.key)) : b.section === 'maps' ? A.respawn(null, b.key) : 0;
    return { ok: true, msg: 'Kaydedildi.' + (n ? ` ${n} harita yeniden dolduruldu.` : '') };
  }));
  app.post('/api/admin/reset', ...guard, act(async (b) => {
    await OV.reset(db, String(b.section), String(b.key));
    const n = b.section === 'mobs' ? A.respawn(String(b.key)) : b.section === 'maps' ? A.respawn(null, b.key) : 0;
    return { ok: true, msg: 'Özgün değerlere döndürüldü.' + (n ? ` ${n} harita yeniden dolduruldu.` : '') };
  }));
  // yeni eşya / yaratık / boss: var olan bir kaydın kopyasından başlar, sonra düzenlenir
  app.post('/api/admin/create', ...guard, act(async (b) => { const key = await OV.createCustom(db, String(b.section), String(b.base), b.name, { boss: b.boss }); return { ok: true, msg: 'Eklendi.', key }; }));
  app.post('/api/admin/delete', ...guard, act(async (b) => {
    await OV.remove(db, String(b.section), String(b.key));
    const n = b.section === 'mobs' ? A.respawn(null, undefined) : 0;
    return { ok: true, msg: 'Silindi; dükkân, düşme ve doğma listelerinden çıkarıldı.' + (n ? ' Haritalar yeniden dolduruldu.' : '') };
  }));
  // haritaya konacak GLB / FBX nesneler (client/models/custom/)
  const fs = require('fs'), path = require('path'), express = require('express');
  const MDIR = path.join(__dirname, '..', 'client', 'models', 'custom');
  app.get('/api/admin/models', ...guard, act(async () => ({ ok: true, files: fs.existsSync(MDIR) ? fs.readdirSync(MDIR).filter((f) => /\.(glb|fbx)$/i.test(f)).map((f) => ({ file: 'models/custom/' + f, size: fs.statSync(path.join(MDIR, f)).size })) : [] })));
  app.post('/api/admin/upload-model', ...guard, express.raw({ type: '*/*', limit: '60mb' }), act(async (b, req) => {
    const name = String(req.query.name || '').toLowerCase().replace(/[^a-z0-9_.\-]/g, '_').slice(-60);
    const ext = (name.match(/\.(glb|fbx)$/) || [])[1];
    if (!ext) throw new Error('Sadece .glb veya .fbx yüklenebilir.');
    const buf = req.body;
    if (!Buffer.isBuffer(buf) || buf.length < 100) throw new Error('Dosya boş.');
    const head = buf.slice(0, 20).toString('latin1');
    if (ext === 'glb' ? !head.startsWith('glTF') : !(head.startsWith('Kaydara FBX Binary') || head.startsWith('; FBX'))) throw new Error('Dosya içeriği ' + ext.toUpperCase() + ' gibi görünmüyor.');
    fs.mkdirSync(MDIR, { recursive: true });
    fs.writeFileSync(path.join(MDIR, name), buf);
    return { ok: true, msg: 'Yüklendi.', file: 'models/custom/' + name };
  }));
  app.post('/api/admin/delete-model', ...guard, act(async (b) => {
    const f = String(b.file || ''); if (!/^models\/custom\/[\w.\-]+\.(glb|fbx)$/i.test(f)) throw new Error('Geçersiz dosya.');
    const used = require('../shared/maps.json').filter((m) => (m.props || []).some((p) => p.model === f)).map((m) => m.name);
    if (used.length) throw new Error('Şu haritalarda kullanılıyor, önce oradan kaldır: ' + used.join(', '));
    fs.rmSync(path.join(__dirname, '..', 'client', f), { force: true }); return { ok: true, msg: 'Silindi.' };
  }));
  app.post('/api/admin/tune', ...guard, act(async (b) => { await OV.setTune(db, b); return { ok: true, msg: 'Kaydedildi.' }; }));
  app.post('/api/admin/global', ...guard, act(async (b) => { await OV.setGlobal(db, b); return { ok: true, msg: 'Kaydedildi.' }; }));
  app.post('/api/admin/respawn', ...guard, act(async (b) => ({ ok: true, msg: `${A.respawn(null, b.map)} harita yeniden dolduruldu.` })));
  app.post('/api/admin/worldboss', ...guard, act((b) => A.worldBoss(b.action)));
}

module.exports = { routes };
