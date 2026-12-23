// Kardan Adam Avı (kış etkinliği): kardan adamlar, boss, telegraflı saldırılar, Kar Kristali, ödül mağazası, görevler.
// Her şey sunucuda doğrulanır: hasar, ödül, kristal, satın alma ve görev ilerlemesi istemciden gelen sayıya güvenmez.
// Kristal ve görev durumu oyuncu kaydında (p.quests.kar) tutulur; oyuncu çıkıp girse kaybolmaz.
const R = require('./rules');

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const istDay = () => new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);

// etkinlik haritaları ve yaratık sayıları (boss yalnız Kış Ovası'nda doğar)
const PLAN = {
  'Kış Ovası': { normal: 14, ice: 6, boss: true },
  'Volkan Metin Ovası': { normal: 8, ice: 3 },
  'Kale Metin Meydanı': { normal: 8, ice: 3 },
};
const RESPAWN = { kardan_adam: 22000, buz_kardan: 40000 };   // ms; etkinlik sürerken yeniden doğar
const BOSS_KEY = 'dev_kardan';
const CRYSTAL = { kardan_adam: [1, 3], buz_kardan: [3, 6], dev_kardan: [20, 50] };

// ödül mağazası (fiyatlar Kar Kristali). unique: aynı eşyadan bir tane yeter (tekrar satın alınamaz)
const SHOP = [
  { id: 'sandik', key: 'sandik_kis', n: 1, cost: 20 },
  { id: 'kostum', key: 'kostum_noel', n: 1, cost: 100, unique: true },
  { id: 'silah', key: 'wskin_buz', n: 1, cost: 150, unique: true },
  { id: 'kanat', key: 'kanat_buz', n: 1, cost: 200, unique: true },
  { id: 'binek', key: 'kar_muhru', n: 1, cost: 250, unique: true },
  { id: 'kutsama', key: 'kutsama', n: 3, cost: 30 },
  { id: 'efsundegis', key: 'efsun_degis', n: 2, cost: 40 },
  { id: 'efsun', key: 'efsun', n: 2, cost: 40 },
  { id: 'yaprak_mor', key: 'yaprak_mor', n: 5, cost: 35 },
  { id: 'yaprak_mavi', key: 'yaprak_mavi', n: 5, cost: 35 },
  { id: 'yaprak_kirmizi', key: 'yaprak_kirmizi', n: 5, cost: 35 },
];
// günlük görevler (her gün İstanbul gece yarısı sıfırlanır); ilerleme yalnız etkinlik açıkken artar
const QUESTS = [
  { id: 0, field: 'n1', need: 10, name: '10 Kardan Adam öldür', reward: { c: 15 } },
  { id: 1, field: 'n2', need: 5, name: '5 Buz Kardan Adamı öldür', reward: { c: 20 } },
  { id: 2, field: 'nb', need: 1, name: 'Dev Kardan Adam Bossunu yen', reward: { c: 50, item: ['sandik_kis', 1] } },
  { id: 3, field: 'ce', need: 50, name: '50 Kar Kristali topla', reward: { c: 30, item: ['kutsama', 2] } },
];

// Etkinlik sandığı içeriği
function chestRoll() {
  const out = [['p_hp4', rnd(4, 8)], ['p_mp4', rnd(4, 8)]];
  if (Math.random() < 0.35) out.push([['yaprak_mor', 'yaprak_mavi', 'yaprak_kirmizi'][rnd(0, 2)], rnd(1, 3)]);
  if (Math.random() < 0.3) out.push(['kanat_tuyu', rnd(1, 3)]);
  if (Math.random() < 0.25) out.push(['kutsama', 1]);
  if (Math.random() < 0.15) out.push(['efsun_degis', 1]);
  if (Math.random() < 0.2) out.push([Math.random() < 0.85 ? 'inci_mavi' : 'inci_kirmizi', 1]);
  return out;
}

function createKardan(W, ctl) {
  // W: { io, zones, notice, addItem, sendInv, freeSlotsFor, save, sendQuests }, ctl: { active } (events.js)
  const { io, zones } = W;
  const timers = new Set();
  let bossId = null, bossZone = null;

  const zonesOf = () => zones.filter((z) => PLAN[z.def.name] && !z.def.hidden);
  const on = () => !!(ctl.active.kardan && ctl.active.kardan > Date.now());

  function st(p) {
    p.quests = p.quests || {};
    let k = p.quests.kar;
    if (!k) k = p.quests.kar = { c: 0, tot: 0, day: '', n1: 0, n2: 0, nb: 0, ce: 0, cl: [0, 0, 0, 0], ice: 0 };
    const d = istDay();
    if (k.day !== d) { k.day = d; k.n1 = k.n2 = k.nb = k.ce = 0; k.cl = [0, 0, 0, 0]; }
    return k;
  }
  const owns = (p, key) => p.inventory.some((i) => i.key === key) || Object.values(p.equip || {}).some((e) => e && e.key === key);

  function view(p) {
    const k = st(p);
    return {
      on: on(), ends: ctl.active.kardan || 0, c: k.c, tot: k.tot, n1: k.n1, n2: k.n2, nb: k.nb, ce: k.ce, cl: k.cl, ice: k.ice ? 1 : 0,
      quests: QUESTS.map((q) => ({ id: q.id, name: q.name, need: q.need, have: Math.min(q.need, k[q.field] || 0), done: (k[q.field] || 0) >= q.need, claimed: !!k.cl[q.id],
        reward: `${q.reward.c} Kar Kristali${q.reward.item ? ' + ' + R.ITEMS[q.reward.item[0]].name + ' x' + q.reward.item[1] : ''}` })),
      shop: SHOP.map((s) => ({ id: s.id, key: s.key, n: s.n, cost: s.cost, name: R.ITEMS[s.key].name + (s.n > 1 ? ` x${s.n}` : ''), desc: R.ITEMS[s.key].desc || '', owned: s.unique ? owns(p, s.key) : false })),
    };
  }
  const push = (p) => { if (p && p.socket) p.socket.emit('karState', view(p)); };

  // ---------- doğuş ----------
  function spawnOne(z, key) {
    const m = z.spawnMob(key, null);
    m.event = true; m.kardan = true;
    z.emit('snSpawn', { id: m.id, x: +m.x.toFixed(1), z: +m.z.toFixed(1), boss: false });   // doğarken kar patlaması
    return m;
  }
  function spawnBoss() {
    if (!on()) return false;
    if (bossId && bossZone && bossZone.mobs.has(bossId)) return false;
    const z = zonesOf().find((q) => PLAN[q.def.name].boss);
    if (!z) return false;
    const spot = z.bossSpots && z.bossSpots[0];
    const m = z.spawnMob(BOSS_KEY, spot);
    m.event = true; m.kardan = true; bossId = m.id; bossZone = z;
    z.emit('snSpawn', { id: m.id, x: +m.x.toFixed(1), z: +m.z.toFixed(1), boss: true });
    io.emit('announce', `❄ Dev Kardan Adam Bossu ${z.def.name} haritasında ortaya çıktı! Hemen toplan ve onu yen!`);
    return true;
  }
  function start(minutes) {
    for (const z of zonesOf()) {
      const pl = PLAN[z.def.name];
      for (let i = 0; i < pl.normal; i++) spawnOne(z, 'kardan_adam');
      for (let i = 0; i < pl.ice; i++) spawnOne(z, 'buz_kardan');
    }
    const dur = minutes * 60e3;
    for (const f of [0.1, 0.55]) { const t = setTimeout(() => { timers.delete(t); spawnBoss(); }, Math.round(dur * f)); timers.add(t); }
    io.emit('announce', 'Kış etkinliği başladı! Kardan Adamları avla ve özel ödüller kazan!');
    for (const z of zones) for (const p of z.players.values()) push(p);
  }
  function stop() {
    for (const t of timers) clearTimeout(t); timers.clear();
    for (const z of zonesOf()) for (const m of [...z.mobs.values()]) if (m.kardan) { z.mobs.delete(m.id); z.emit('mobGone', { id: m.id }); }
    bossId = null; bossZone = null;
    for (const z of zones) for (const p of z.players.values()) push(p);
  }

  // ---------- ölüm: kristal, görev, ödül, yeniden doğuş ----------
  function give(p, z, m, key, n) {
    if (W.freeSlotsFor(p, key, n)) { W.addItem(p, key, n); W.sendInv(p); }
    else z.makeDrop(m.x, m.z, p.id, { key, n });   // çanta doluysa yere düşer (sahibi sen)
  }
  function onKill(z, m, ownerId) {
    const d = m.d, key = m.key, boss = !!d.boss;
    const winners = [];
    if (boss) {   // boss: en az %2 hasar vuran herkes (kendi ödülünü alır, çoğaltma yok: oyuncu başına bir kez)
      for (const [id, dmg] of m.dmgBy) { const p = z.players.get(id); if (p && dmg >= m.max * 0.02) winners.push(p); }
    } else {
      const p = ownerId ? z.players.get(ownerId) : null; if (p) winners.push(p);
    }
    if (on()) for (const p of winners) {
      const k = st(p), [a, b] = CRYSTAL[key] || [1, 1], n = rnd(a, b);
      k.c += n; k.tot += n; k.ce += n;
      if (key === 'kardan_adam') k.n1++; else if (key === 'buz_kardan') k.n2++; else if (boss) k.nb++;
      p.socket.emit('karGain', { n, boss });
      if (boss) {
        give(p, z, m, 'sandik_kis', 1 + (Math.random() < 0.3 ? 1 : 0));
        W.notice(p, `Dev Kardan Adam yenildi! ${n} Kar Kristali ve Etkinlik Sandığı kazandın.`);
      }
      push(p);
    }
    if (boss) {
      io.emit('announce', `Dev Kardan Adam Bossu yenildi! ${winners.length} kahraman ödülünü aldı.`);
      bossId = null; bossZone = null;
      z.emit('snBossDie', { id: m.id, x: +m.x.toFixed(1), z: +m.z.toFixed(1) });
    } else if (RESPAWN[key] && on()) {
      const gen = z.gen || 0;
      const t = setTimeout(() => { timers.delete(t); if (on() && z.alive && gen === (z.gen || 0)) spawnOne(z, key); }, RESPAWN[key]);
      timers.add(t);
    }
  }

  // ---------- Telegraflı saldırılar ----------
  // normal: Kar Yumruğu; buz: Kar Yumruğu + Buz Darbesi; boss: üçü + öfke (can %25 altı).
  // Her saldırı önce yerde uyarı çizer; hasar gecikmeden sonra ALANDA DURANLARA sunucuda hesaplanır (kaçılabilir).
  function tick(zone, m, t, dd, now, alive) {
    const d = m.d, boss = !!d.boss, icy = d.snowKind === 'buz';
    if (m.castUntil && now < m.castUntil) return true;
    if (boss && !m.enraged && m.hp <= m.max * 0.25) {
      m.enraged = true; m.castUntil = now + 1300; m.nextSkill = now + 1700;
      zone.emit('snEnrage', { id: m.id });
      return true;
    }
    if (!m.nextSkill) m.nextSkill = now + 500;
    if (now < m.nextSkill) return false;
    const sc = d.scale || 1, fast = m.enraged ? 0.75 : 1;
    // hangi saldırı: yakındaysa yumruk; buz/boss belli aralıkla buz darbesi; boss uzaktan fırtına
    m.skillN = (m.skillN || 0) + 1;
    let kind = null;
    if (boss) {
      if (dd > d.range + 3 && m.skillN % 2 === 0) kind = 'storm';
      else if (m.skillN % 3 === 0) kind = 'ice';
      else if (dd <= d.range + 1.2) kind = 'punch';
      else if (m.skillN % 4 === 1) kind = 'storm';
      else return false;
    } else if (icy) {
      if (m.skillN % 3 === 0 && dd < 8.5) kind = 'ice';
      else if (dd <= d.range + 0.6) kind = 'punch';
      else return false;
    } else {
      if (dd <= d.range + 0.6) kind = 'punch'; else return false;
    }
    m.ry = Math.atan2(t.x - m.x, t.z - m.z);
    const fx = Math.sin(m.ry), fz = Math.cos(m.ry);
    const live = () => zone.mobs.has(m.id);
    const targets = () => [...zone.players.values()].filter((p) => !p.dead && p.zone === zone);
    const hurt = (p, mult) => {
      const dodge = R.totals(p).dodge;
      if (dodge && Math.random() * 100 < dodge * 0.5) { zone.emit('mobAttack', { id: m.id, target: p.id, dmg: 0, miss: true }); return false; }
      const dmg = Math.max(1, Math.round(R.mobDamage(d, p, m.key) * mult));
      zone.hooks.damagePlayer(p, dmg, m);
      if (p.socket && boss) p.socket.emit('bossHit', { id: m.id, slide: kind !== 'punch' });
      return true;
    };
    let delay;
    if (kind === 'punch') {
      delay = Math.round((boss ? 1300 : 1100) * fast);
      const r = (boss ? 6.2 : icy ? 2.9 : 2.5), fw = (boss ? 4.2 : 1.5), cx = +(m.x + fx * fw).toFixed(2), cz = +(m.z + fz * fw).toFixed(2), mult = boss ? 1.15 : icy ? 1.3 : 1.25;
      zone.emit('snCast', { id: m.id, kind, x: cx, z: cz, r, delay, boss });
      setTimeout(() => { if (!live()) return; for (const p of targets()) if (Math.hypot(p.x - cx, p.z - cz) < r + 0.4) {
        if (hurt(p, mult) && boss && p.socket) { const e = Math.hypot(p.x - cx, p.z - cz) || 1; p.x = zone.clampX(p.x + (p.x - cx) / e * 2.6); p.z = zone.clampX(p.z + (p.z - cz) / e * 2.6); p.lastMove = Date.now(); p.socket.emit('knock', { x: +p.x.toFixed(2), z: +p.z.toFixed(2), ms: 340 }); }
      } }, delay);
    } else if (kind === 'ice') {
      delay = Math.round((boss ? 1800 : 1500) * fast);
      const r = boss ? 12.5 : 5.4, cx = +m.x.toFixed(2), cz = +m.z.toFixed(2), mult = boss ? 0.95 : 1.0;
      zone.emit('snCast', { id: m.id, kind, x: cx, z: cz, r, delay, boss });
      setTimeout(() => { if (!live()) return; for (const p of targets()) if (Math.hypot(p.x - cx, p.z - cz) < r + 0.4) {
        if (hurt(p, mult)) { p.rootUntil = Date.now() + 1300; if (p.socket) p.socket.emit('rooted', { sec: 1.3, ice: true }); }   // buza yakalanır: 1,3 sn hareket edemez
      } }, delay);
    } else {   // storm: hedefe doğru koni; üç dalga halinde kar savrulur
      delay = Math.round(1700 * fast);
      const len = 17, half = 0.62, cx = +m.x.toFixed(2), cz = +m.z.toFixed(2), dx = +fx.toFixed(3), dz = +fz.toFixed(3);
      zone.emit('snCast', { id: m.id, kind, x: cx, z: cz, dx, dz, len, half, delay, boss });
      for (let i = 0; i < 3; i++) setTimeout(() => { if (!live()) return; for (const p of targets()) {
        const rx = p.x - cx, rz = p.z - cz, along = rx * dx + rz * dz;
        if (along < 0.5 || along > len) continue;
        if (Math.abs(Math.atan2(rx * dz - rz * dx, along)) < half) hurt(p, 0.5);
      } }, delay + i * 380);
    }
    m.castUntil = Date.now() + delay + (kind === 'storm' ? 1200 : 450);
    m.nextSkill = Date.now() + delay + Math.round((boss ? 1500 : 2300) * fast) + (kind === 'storm' ? 1200 : 0);
    return true;
  }

  // ---------- oyuncu işlemleri ----------
  function buy(p, id) {
    const s = SHOP.find((x) => x.id === id);
    if (!s) return;
    const k = st(p);
    if (s.unique && owns(p, s.key)) { W.notice(p, 'Bu eşyaya zaten sahipsin.'); return; }
    if (k.c < s.cost) { W.notice(p, `Yeterli Kar Kristalin yok (${s.cost} gerekli).`); return; }
    if (!W.freeSlotsFor(p, s.key, s.n)) { W.notice(p, 'Çantanda yer yok.'); return; }
    if (!W.addItem(p, s.key, s.n)) { W.notice(p, 'Çantanda yer yok.'); return; }   // önce eşya, sonra kristal: kristal ancak eşya eklenince düşer
    k.c -= s.cost;
    W.sendInv(p); push(p); W.save(p);
    W.notice(p, `${R.ITEMS[s.key].name}${s.n > 1 ? ' x' + s.n : ''} satın aldın. (-${s.cost} Kar Kristali)`);
  }
  function claim(p, qi) {
    const q = QUESTS.find((x) => x.id === qi); if (!q) return;
    const k = st(p);
    if (k.cl[q.id]) { W.notice(p, 'Bu ödülü zaten aldın.'); return; }
    if ((k[q.field] || 0) < q.need) { W.notice(p, 'Görev henüz tamamlanmadı.'); return; }
    if (q.reward.item && !W.freeSlotsFor(p, q.reward.item[0], q.reward.item[1])) { W.notice(p, 'Çantanda yer yok.'); return; }
    k.cl[q.id] = 1;   // önce işaretle: aynı ödül iki kez alınamaz
    k.c += q.reward.c; k.tot += q.reward.c;
    if (q.reward.item) { W.addItem(p, q.reward.item[0], q.reward.item[1]); W.sendInv(p); }
    push(p); W.save(p);
    W.notice(p, `Görev ödülü: ${q.reward.c} Kar Kristali${q.reward.item ? ' ve ' + R.ITEMS[q.reward.item[0]].name : ''}.`);
  }
  function toggleIce(p) {
    const k = st(p); k.ice = k.ice ? 0 : 1;
    W.notice(p, k.ice ? 'Buz efektli silah görünümü açıldı.' : 'Buz efektli silah görünümü kapatıldı.');
    push(p);
    return !!k.ice;
  }
  function onConnect(p, socket) {
    st(p); push(p);
    socket.on('karGet', () => push(p));
    socket.on('karBuy', (id) => { if (typeof id === 'string') buy(p, id); });
    socket.on('karClaim', (qi) => { if (Number.isInteger(qi)) claim(p, qi); });
  }
  return { start, stop, tick, onKill, onConnect, spawnBoss, toggleIce, chestRollFor: chestRoll, view, push, iceOn: (p) => !!st(p).ice, SHOP, QUESTS };
}

module.exports = { createKardan, chestRoll };
