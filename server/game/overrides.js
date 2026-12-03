// Yönetim panelinden yapılan değişiklikler (yaratık/eşya/harita ayarları, düşme oranları).
// shared/*.json bellekte yerinde değiştirilir (sunucu ve istemci aynı veriyi görür), değişiklikler
// veritabanındaki settings tablosunda 'overrides' anahtarında saklanır; sunucu açılınca yeniden uygulanır.
const MOBS = require('../../shared/mobs.json');
const ITEMS = require('../../shared/items.json');
const MAPS = require('../../shared/maps.json');

const clone = (x) => JSON.parse(JSON.stringify(x));
const SECTIONS = { mobs: MOBS, items: ITEMS, maps: MAPS };
const orig = { mobs: {}, items: {}, maps: {} };       // ilk dokunuştaki özgün hal
let saved = { mobs: {}, items: {}, maps: {}, global: { dropMul: 1, yangMul: 1 } };
let version = 1;

const getObj = (sec, key) => (sec === 'maps' ? MAPS.find((m) => String(m.id) === String(key)) : SECTIONS[sec][key]);
const num = (v, lo, hi) => { const n = Number(v); if (!Number.isFinite(n) || n < lo || n > hi) throw new Error(`Sayı ${lo}-${hi} arasında olmalı.`); return n; };
const pair = (v) => { if (!Array.isArray(v) || v.length !== 2) throw new Error('İki sayı gerekli.'); const a = num(v[0], 0, 1e12), b = num(v[1], 0, 1e12); return [Math.min(a, b), Math.max(a, b)]; };
const dropList = (v) => {
  if (!Array.isArray(v) || v.length > 80) throw new Error('Düşme listesi geçersiz.');
  return v.map((r) => {
    if (!Array.isArray(r) || !ITEMS[r[0]]) throw new Error('Böyle bir eşya yok: ' + (r && r[0]));
    return [String(r[0]), num(r[1], 0, 1)];
  });
};
// alan doğrulayıcıları: değeri doğrulayıp temiz halini döndürür
const FIELDS = {
  mobs: {
    name: (v) => String(v).slice(0, 40), lv: (v) => Math.round(num(v, 1, 200)), hp: (v) => Math.round(num(v, 1, 1e9)), atk: (v) => Math.round(num(v, 0, 1e7)),
    def: (v) => Math.round(num(v, 0, 1e7)), exp: (v) => Math.round(num(v, 0, 1e10)), speed: (v) => num(v, 0, 30), aggro: (v) => num(v, 0, 80), range: (v) => num(v, 0.5, 40),
    cd: (v) => Math.round(num(v, 200, 20000)), scale: (v) => num(v, 0.2, 8), respawn: (v) => Math.round(num(v, 1, 86400)),
    yang: pair, drops: dropList, potions: dropList,
  },
  items: {
    name: (v) => String(v).slice(0, 40), desc: (v) => String(v).slice(0, 300), lv: (v) => Math.round(num(v, 1, 200)), rarity: (v) => Math.round(num(v, 0, 9)),
    price: (v) => Math.round(num(v, 0, 1e12)), def: (v) => Math.round(num(v, 0, 1e7)), hp: (v) => Math.round(num(v, 0, 1e8)), atk: (v) => Math.round(num(v, 0, 1e7)),
    mp: (v) => Math.round(num(v, 0, 1e8)), stack: (v) => Math.round(num(v, 1, 9999)), heal: (v) => Math.round(num(v, 0, 1e8)), mana: (v) => Math.round(num(v, 0, 1e8)),
    leaves: (v) => Math.round(num(v, 0, 999)), stoneDrop: pair,
  },
  maps: {
    name: (v) => String(v).slice(0, 40), minLevel: (v) => Math.round(num(v, 1, 200)), stones: (v) => Math.round(num(v, 0, 60)),
    bosses: (v) => { if (!Array.isArray(v) || v.length > 12) throw new Error('Boss listesi geçersiz.'); return v.map((k) => { if (!MOBS[k]) throw new Error('Böyle bir yaratık yok: ' + k); return String(k); }); },
    spawns: (v, cur) => {
      if (!Array.isArray(v) || v.length > 30) throw new Error('Doğma listesi geçersiz.');
      return v.map((s, i) => {
        if (!s || !MOBS[s.mob]) throw new Error('Böyle bir yaratık yok: ' + (s && s.mob));
        const out = { mob: String(s.mob), count: Math.round(num(s.count, 0, 300)) };
        const z = s.zone !== undefined ? s.zone : (cur && cur[i] && cur[i].mob === s.mob ? cur[i].zone : undefined);
        if (Array.isArray(z) && z.length === 3) out.zone = z.map(Number);
        return out;
      });
    },
    stoneDrops: (v) => { if (!Array.isArray(v) || v.length > 40) throw new Error('Taş listesi geçersiz.'); return v.map((k) => { if (!ITEMS[k]) throw new Error('Böyle bir eşya yok: ' + k); return String(k); }); },
  },
};

function snapshot(sec, key) {
  const o = getObj(sec, key); if (!o) throw new Error('Kayıt bulunamadı: ' + key);
  if (!orig[sec][key]) orig[sec][key] = clone(o);
  return o;
}
function applyOne(sec, key) {
  const o = snapshot(sec, key), base = orig[sec][key], patch = saved[sec][key] || {};
  for (const f of Object.keys(FIELDS[sec])) {
    if (f in patch) o[f] = clone(patch[f]);
    else if (f in base) o[f] = clone(base[f]);
    else delete o[f];
  }
  version++;
}

async function load(db) {
  try {
    const r = await db.query("SELECT value FROM settings WHERE key = 'overrides'");
    if (r.rows[0]) saved = { mobs: {}, items: {}, maps: {}, global: { dropMul: 1, yangMul: 1 }, ...r.rows[0].value };
  } catch (e) { console.warn('Değişiklikler okunamadı:', e.message); }
  for (const sec of ['mobs', 'items', 'maps']) for (const key of Object.keys(saved[sec])) { try { applyOne(sec, key); } catch (e) { console.warn('Değişiklik atlandı', sec, key, e.message); } }
  console.log('Yönetim değişiklikleri uygulandı:', ['mobs', 'items', 'maps'].map((s) => `${s}:${Object.keys(saved[s]).length}`).join(' '));
}
async function persist(db) {
  await db.query("INSERT INTO settings (key, value) VALUES ('overrides', $1) ON CONFLICT (key) DO UPDATE SET value = $1", [JSON.stringify(saved)]);
}
// patch: { alan: değer | null }  (null = o alanı özgün haline döndür)
async function set(db, sec, key, patch) {
  if (!FIELDS[sec]) throw new Error('Bilinmeyen bölüm.');
  const o = snapshot(sec, key);
  const cur = saved[sec][key] ? { ...saved[sec][key] } : {};
  for (const [f, v] of Object.entries(patch || {})) {
    if (!FIELDS[sec][f]) throw new Error('Bu alan değiştirilemez: ' + f);
    if (v === null) delete cur[f]; else cur[f] = FIELDS[sec][f](v, o[f]);
  }
  if (Object.keys(cur).length) saved[sec][key] = cur; else delete saved[sec][key];
  applyOne(sec, key); await persist(db);
}
async function reset(db, sec, key) { snapshot(sec, key); delete saved[sec][key]; applyOne(sec, key); await persist(db); }
async function setGlobal(db, g) {
  saved.global = { dropMul: num(g.dropMul ?? saved.global.dropMul, 0, 100), yangMul: num(g.yangMul ?? saved.global.yangMul, 0, 100) };
  version++; await persist(db);
}
const global = () => saved.global;
// panelin okuyacağı özet: özgün değerler + yapılan değişiklikler
function info() {
  const base = {};
  for (const sec of ['mobs', 'items', 'maps']) { base[sec] = {}; for (const key of Object.keys(saved[sec])) base[sec][key] = orig[sec][key] || null; }
  return { saved, original: base, global: saved.global, fields: Object.fromEntries(Object.entries(FIELDS).map(([s, f]) => [s, Object.keys(f)])) };
}
module.exports = { load, set, reset, setGlobal, global, info, version: () => version };
