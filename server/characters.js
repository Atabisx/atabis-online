// Karakter listeleme, oluşturma, silme
const db = require('./db');
const config = require('./config');
const { requireAuth } = require('./auth');
const CLASSES = require('../shared/classes.json');
const R = require('./game/rules');

const NAME_RE = /^[a-zA-Z0-9_çğıöşüÇĞİÖŞÜ]{3,14}$/;

function publicChar(row) {
  return { id: row.id, name: row.name, class: ['ay_buyucusu', 'orman_ecesi'].includes(row.skin) ? 'sura' : row.class, level: row.level, equip: R.fixEquip(row.equip), empire: row.empire || 0, skin: row.skin || null };
}

function routes(app) {
  app.get('/api/characters', requireAuth, async (req, res) => {
    const r = await db.query('SELECT * FROM characters WHERE account_id = $1 ORDER BY id', [req.account.id]);
    res.json({ username: req.account.username, characters: r.rows.map(publicChar) });
  });

  app.post('/api/characters', requireAuth, async (req, res) => {
    try {
      const { name, cls } = req.body || {};
      const empire = [1, 2, 3].includes(Number((req.body || {}).empire)) ? Number(req.body.empire) : null;
      if (!NAME_RE.test(String(name || ''))) {
        return res.status(400).json({ error: 'Karakter adı 3-14 karakter olmalı; harf, rakam ve _ kullanılabilir.' });
      }
      if (!CLASSES[cls]) return res.status(400).json({ error: 'Geçersiz sınıf.' });
      if (CLASSES[cls].retired) return res.status(400).json({ error: `${CLASSES[cls].name} sınıfı artık seçilemiyor.` });
      const count = await db.query('SELECT count(*)::int AS n FROM characters WHERE account_id = $1', [req.account.id]);
      if (count.rows[0].n >= config.maxCharactersPerAccount) {
        return res.status(400).json({ error: `Bir hesapta en fazla ${config.maxCharactersPerAccount} karakter olabilir.` });
      }
      const taken = await db.query('SELECT 1 FROM characters WHERE lower(name) = lower($1)', [name]);
      if (taken.rowCount) return res.status(409).json({ error: 'Bu karakter adı alınmış.' });
      // Sv. 70-99 sunucusu: karakter 70. seviyede başlar; başlangıç seti (at, ışınlanma yüzüğü, kılıç, zırh…)
      // ilk girişte oyun sunucusunda verilir (world.js startKit)
      const r = await db.query(
        'INSERT INTO characters (account_id, name, class, equip, inventory, empire, level, skin) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *',
        [req.account.id, name, CLASSES[cls].base || cls, JSON.stringify({}), JSON.stringify([]), empire, R.START_LEVEL, CLASSES[cls].base ? cls : null]);
      res.json({ character: publicChar(r.rows[0]) });
    } catch (e) {
      if (e.code === '23505') return res.status(409).json({ error: 'Bu karakter adı alınmış.' });
      console.error('create character', e);
      res.status(500).json({ error: 'Sunucu hatası.' });
    }
  });

  app.delete('/api/characters/:id', requireAuth, async (req, res) => {
    const r = await db.query('DELETE FROM characters WHERE id = $1 AND account_id = $2', [Number(req.params.id), req.account.id]);
    res.json({ ok: r.rowCount > 0 });
  });
}

module.exports = { routes };
