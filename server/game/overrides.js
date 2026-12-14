// Yönetim panelinden yapılan değişiklikler (yaratık/eşya/harita ayarları, düşme oranları).
// shared/*.json bellekte yerinde değiştirilir (sunucu ve istemci aynı veriyi görür), değişiklikler
// veritabanındaki settings tablosunda 'overrides' anahtarında saklanır; sunucu açılınca yeniden uygulanır.
const MOBS = require('../../shared/mobs.json');
const ITEMS = require('../../shared/items.json');
const MAPS = require('../../shared/maps.json');
const SKILLS = require('../../shared/skills.json');
const CLASSES = require('../../shared/classes.json');
const R = require('./rules');

const clone = (x) => JSON.parse(JSON.stringify(x));
const SECTIONS = { mobs: MOBS, items: ITEMS, maps: MAPS, skills: null, classes: CLASSES };
const SEC_LIST = ['mobs', 'items', 'maps', 'skills', 'classes'];
const orig = { mobs: {}, items: {}, maps: {}, skills: {}, classes: {} };       // ilk dokunuştaki özgün hal
let saved = { mobs: {}, items: {}, maps: {}, skills: {}, classes: {}, global: { dropMul: 1, yangMul: 1 }, tune: {}, custom: { items: {}, mobs: {} }, deleted: { items: [], mobs: [] } };
let version = 1;

const findSkill = (key) => { for (const arr of Object.values(SKILLS)) { const s = arr.find((x) => x.key === key); if (s) return s; } return null; };
const getObj = (sec, key) => (sec === 'maps' ? MAPS.find((m) => String(m.id) === String(key)) : sec === 'skills' ? findSkill(key) : SECTIONS[sec][key]);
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
    evolve: (v) => { v = String(v || '').trim(); if (v && !ITEMS[v]) throw new Error('Böyle bir eşya yok: ' + v); return v; },
  },
  skills: {
    name: (v) => String(v).slice(0, 40), desc: (v) => String(v).slice(0, 300), mp: (v) => Math.round(num(v, 0, 9999)), mpLv: (v) => num(v, 0, 999), cd: (v) => num(v, 0, 600),
    mult: (v) => num(v, 0, 100), multLv: (v) => num(v, 0, 10), radius: (v) => num(v, 0, 60), stun: (v) => num(v, 0, 30), dist: (v) => num(v, 0, 60),
    range: (v) => num(v, 0, 80), splash: (v) => num(v, 0, 60), knock: (v) => num(v, 0, 60), lifesteal: (v) => num(v, 0, 5), crit: (v) => num(v, 0, 100), dot: (v) => num(v, 0, 100),
    count: (v) => Math.round(num(v, 0, 30)), combo: (v) => Math.round(num(v, 0, 30)), blink: (v) => num(v, 0, 60),
  },
  classes: {
    name: (v) => String(v).slice(0, 30), desc: (v) => String(v).slice(0, 300), hp: (v) => Math.round(num(v, 1, 1e6)), mp: (v) => Math.round(num(v, 0, 1e6)),
    atk: (v) => num(v, 0, 100), def: (v) => num(v, 0, 1e5),
  },
  maps: {
    name: (v) => String(v).slice(0, 40), minLevel: (v) => Math.round(num(v, 1, 200)), stones: (v) => Math.round(num(v, 0, 60)),
    bosses: (v) => { if (!Array.isArray(v) || v.length > 12) throw new Error('Boss listesi geçersiz.'); return v.map((k) => { if (!MOBS[k]) throw new Error('Böyle bir yaratık yok: ' + k); return String(k); }); },
    shop: (v) => {
      if (!v || typeof v !== 'object') throw new Error('Dükkân listesi geçersiz.');
      const out = {};
      for (const k of ['potions', 'weapons', 'armor', 'cosmetics']) {
        const arr = v[k] || [];
        if (!Array.isArray(arr) || arr.length > 80) throw new Error('Dükkân listesi geçersiz.');
        for (const it of arr) if (!ITEMS[it]) throw new Error('Böyle bir eşya yok: ' + it);
        out[k] = arr.map(String);
      }
      return out;
    },
    npcList: (v, cur) => {
      if (!Array.isArray(v) || !Array.isArray(cur) || v.length !== cur.length) throw new Error('NPC sayısı değiştirilemez.');
      return v.map((n, i) => ({ ...cur[i], name: String(n.name || cur[i].name).slice(0, 30), x: num(n.x, -500, 500), z: num(n.z, -500, 500) }));
    },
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
    props: (v) => {      // haritaya yüklenen GLB/FBX nesneleri
      if (!Array.isArray(v) || v.length > 200) throw new Error('Nesne listesi geçersiz (en çok 200).');
      return v.map((p) => {
        const model = String(p && p.model || '');
        if (!/^models\/custom\/[\w.\-]+\.(glb|fbx)$/i.test(model)) throw new Error('Model yolu geçersiz: ' + model);
        return { model, x: num(p.x, -500, 500), z: num(p.z, -500, 500), y: num(p.y ?? 0, -50, 200), ry: num(p.ry ?? 0, -7, 7), scale: num(p.scale ?? 1, 0.01, 100), solid: !!p.solid };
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
    if (r.rows[0]) saved = { mobs: {}, items: {}, maps: {}, skills: {}, classes: {}, global: { dropMul: 1, yangMul: 1 }, tune: {}, custom: { items: {}, mobs: {} }, deleted: { items: [], mobs: [] }, ...r.rows[0].value };
    saved.custom = { items: {}, mobs: {}, ...(saved.custom || {}) }; saved.deleted = { items: [], mobs: [], ...(saved.deleted || {}) };
    for (const sec of ['items', 'mobs']) for (const [k, o] of Object.entries(saved.custom[sec])) SECTIONS[sec][k] = clone(o);      // yönetimden eklenen eşya/yaratıklar
  } catch (e) { console.warn('Değişiklikler okunamadı:', e.message); }
  try { R.setTune(saved.tune); } catch (e) { console.warn('Kural ayarları atlandı:', e.message); }
  for (const sec of SEC_LIST) for (const key of Object.keys(saved[sec] || {})) { try { applyOne(sec, key); } catch (e) { console.warn('Değişiklik atlandı', sec, key, e.message); } }
  strip();
  console.log('Yönetim değişiklikleri uygulandı:', SEC_LIST.map((s) => `${s}:${Object.keys(saved[s] || {}).length}`).join(' '));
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
  applyOne(sec, key); strip(); await persist(db);
}
async function reset(db, sec, key) { snapshot(sec, key); delete saved[sec][key]; applyOne(sec, key); strip(); await persist(db); }
// ---- yeni eşya / yaratık ekleme ve silme ----
const slug = (t) => String(t).toLocaleLowerCase('tr').replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 20) || 'yeni';
async function createCustom(db, sec, base, name, opts = {}) {
  if (sec !== 'items' && sec !== 'mobs') throw new Error('Sadece eşya ve yaratık eklenebilir.');
  const src = SECTIONS[sec][base]; if (!src || src.deleted) throw new Error('Örnek kayıt bulunamadı: ' + base);
  name = String(name || '').trim().slice(0, 40); if (!name) throw new Error('Bir ad yaz.');
  let key; do { key = 'c_' + slug(name) + '_' + Math.random().toString(36).slice(2, 6); } while (SECTIONS[sec][key]);
  const o = clone(src); delete o.deleted; delete o.stoneDrop; o.name = name; o.custom = true;
  if (sec === 'mobs' && opts.boss !== undefined) o.boss = !!opts.boss;
  SECTIONS[sec][key] = o; saved.custom[sec][key] = clone(o); version++; await persist(db);
  return key;
}
async function remove(db, sec, key) {
  if (sec !== 'items' && sec !== 'mobs') throw new Error('Sadece eşya ve yaratık silinebilir.');
  const o = SECTIONS[sec][key]; if (!o) throw new Error('Kayıt bulunamadı.');
  if (!saved.deleted[sec].includes(key)) saved.deleted[sec].push(key);
  strip(); version++; await persist(db);
}
// silinenleri dükkân, düşme listesi, doğma ve boss listelerinden temizle (oyuncuların envanterindeki kopyalar bozulmasın diye tanım silinmez, "deleted" olarak işaretlenir)
function strip() {
  const di = new Set(saved.deleted.items), dm = new Set(saved.deleted.mobs);
  for (const k of di) if (ITEMS[k]) ITEMS[k].deleted = true;
  for (const k of dm) if (MOBS[k]) MOBS[k].deleted = true;
  if (di.size) {
    for (const m of Object.values(MOBS)) for (const f of ['drops', 'potions']) if (Array.isArray(m[f])) m[f] = m[f].filter((r) => !di.has(r[0]));
    for (const mp of MAPS) {
      if (mp.shop && typeof mp.shop === 'object') for (const k of Object.keys(mp.shop)) if (Array.isArray(mp.shop[k])) mp.shop[k] = mp.shop[k].filter((x) => !di.has(x));
      if (Array.isArray(mp.stoneDrops)) mp.stoneDrops = mp.stoneDrops.filter((x) => !di.has(x));
    }
  }
  if (dm.size) for (const mp of MAPS) {
    if (Array.isArray(mp.spawns)) mp.spawns = mp.spawns.filter((x) => !dm.has(x.mob));
    if (Array.isArray(mp.bosses)) mp.bosses = mp.bosses.filter((k) => !dm.has(k));
  }
}
async function setGlobal(db, g) {
  saved.global = { dropMul: num(g.dropMul ?? saved.global.dropMul, 0, 100), yangMul: num(g.yangMul ?? saved.global.yangMul, 0, 100) };
  version++; await persist(db);
}
const global = () => saved.global;
// kurallar: { expNeedMul, expGainMul, ..., upChance: [15 sayı] ... }; boş / null alan = özgün değer
async function setTune(db, t) {
  const cur = { ...saved.tune };
  for (const [k, v] of Object.entries(t || {})) { if (v === null) delete cur[k]; else cur[k] = v; }
  R.setTune(cur);                      // geçersizse hata atar, kaydedilmez
  saved.tune = cur; version++; await persist(db);
}
// panelin okuyacağı özet: özgün değerler + yapılan değişiklikler
function info() {
  const base = {};
  for (const sec of SEC_LIST) { base[sec] = {}; for (const key of Object.keys(saved[sec] || {})) base[sec][key] = orig[sec][key] || null; }
  const tuneNow = { ...R.TUNE, upChance: [...R.UP_CHANCE], stoneUpChance: [...R.STONE_UP_CHANCE], stoneAddChance: [...R.STONE_ADD_CHANCE] };
  return { saved, original: base, global: saved.global, tune: { now: tuneNow, base: R.TUNE_DEFAULT, saved: saved.tune }, fields: Object.fromEntries(Object.entries(FIELDS).map(([s, f]) => [s, Object.keys(f)])) };
}
module.exports = { load, set, reset, createCustom, remove, setGlobal, setTune, global, info, version: () => version };
