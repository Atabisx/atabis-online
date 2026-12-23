// Gökyüzünden Gelen Felaket (sunucu etkinliği): geri sayım → meteor düşüşü → parçalanma → yaratıklar → Meteor Lord → ödül.
// Her şey sunucuda yönetilir: zaman, konum, doğuş, hasar, katkı ve ödül istemciden gelen hiçbir değere bağlı değildir.
// Faz: off → warn (5 dk) → fall (4,5 sn) → minions → boss → done. Durum her saniye herkese `metState` olarak yayınlanır
// ve bağlanan/harita değiştiren oyuncuya hemen gönderilir (yeniden bağlanan güncel durumu görür).
const R = require('./rules');

const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const COUNTDOWN = 5 * 60e3;
const FALL_MS = 4500;
const CRATER_R = 13;
const MINIONS = [['meteor_muhafiz', 5], ['meteor_savasci', 7], ['meteor_parazit', 14]];
const MINION_TIMEOUT = 9 * 60e3;       // yaratıklar bu sürede temizlenmezse boss yine de gelir
const DONE_LINGER = 90e3;              // boss yenildikten sonra etkinlik alanı bu kadar açık kalır
const BOSS_KEY = 'meteor_lord';
const MIN_SHARE = 0.02;                // boss'a en az %2 hasar vuran ödül alır

// Meteor Sandığı içeriği (iksir yok: iksirler yalnız simyadan)
function chestRoll() {
  const out = [['meteor_tasi', rnd(1, 3)]];
  if (Math.random() < 0.4) out.push(['kanat_tuyu', rnd(1, 2)]);
  if (Math.random() < 0.25) out.push(['efsun_degis', 1]);
  if (Math.random() < 0.35) out.push(['kutsama', 1]);
  if (Math.random() < 0.02) out.push(['kostum_magma', 1]);
  else if (Math.random() < 0.01) out.push(['kostum_meteor', 1]);
  return out;
}

function createMeteor(W, ctl) {
  // W: { io, zones, notice, addItem, sendInv, freeSlotsFor, save }, ctl: { active, stopEvent, startEvent }
  const { io, zones } = W;
  let S = null;            // etkinlik durumu (null = kapalı)
  let tickT = null;
  const timers = new Set();
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); try { fn(); } catch (e) { console.error('[meteor]', e); } }, ms); timers.add(t); return t; };

  const wild = () => zones.filter((z) => !z.def.village && !z.def.hidden && !z.def.safe && !z.def.fishing && !z.def.dungeon && !z.def.war && !z.def.pvp && !z.def.worldBoss && !z.def.kabak && z.alive !== false);
  const zoneOf = () => (S && zones.find((z) => z.id === S.zoneId)) || null;
  const evMobs = () => { const z = zoneOf(); return z ? [...z.mobs.values()].filter((m) => m.meteor) : []; };
  const canStart = () => !S && !ctl.active.kardan;

  function view() {
    if (!S) return { phase: 'off' };
    const z = zoneOf(), now = Date.now();
    const v = { phase: S.phase, now, impactAt: S.impactAt, zoneId: S.zoneId, zone: z ? z.def.name : '', x: S.x, z: S.z, craterR: CRATER_R, part: S.part.size, minLeft: 0, minTot: S.minTot, boss: null, run: S.run, total: S.total };
    if (S.phase === 'minions' || S.phase === 'boss' || S.phase === 'done') v.minLeft = evMobs().filter((m) => !m.d.boss).length + (S.phase === 'minions' ? S.pending : 0);
    if (S.bossId && z) { const b = z.mobs.get(S.bossId); if (b) v.boss = { id: b.id, hp: b.hp, max: b.max, name: b.d.name }; }
    if (S.phase === 'done') { v.boss = { hp: 0, max: S.bossMax || 1, name: 'Meteor Lord – Kızıl Felaket' }; v.endsAt = S.doneAt + DONE_LINGER; }
    return v;
  }
  const pushAll = () => io.emit('metState', view());
  const pushTo = (socket) => socket && socket.emit('metState', view());

  // ---------- akış ----------
  function start(opts = {}) {
    if (S) return false;
    const cands = wild(); if (!cands.length) return false;
    const z = cands[Math.floor(Math.random() * cands.length)];
    const [x, zz] = z.randomSpot();
    const cd = opts.countdownMs || COUNTDOWN;
    S = { phase: 'warn', run: Date.now(), zoneId: z.id, x: +x.toFixed(1), z: +zz.toFixed(1), impactAt: Date.now() + cd, total: cd, part: new Set(), warned: new Set(), minTot: 0, pending: 0, bossId: null, bossMax: 0, doneAt: 0, dead: new Set() };
    io.emit('announce', '☄ GÖKYÜZÜNDE ANORMAL ENERJİ TESPİT EDİLDİ!');
    later(() => { if (S && S.phase === 'warn') io.emit('announce', `☄ Gökyüzünden bir cisim yaklaşıyor! Çarpma noktası: ${z.def.name}. Tahmini süre ${Math.max(1, Math.round(cd / 60e3))} dakika.`); }, 2500);
    clearInterval(tickT); tickT = setInterval(loop, 1000);
    pushAll();
    return true;
  }

  function loop() {
    if (!S) return;
    const now = Date.now();
    if (S.phase === 'warn') {
      const left = S.impactAt - now, sec = Math.ceil(left / 1000);
      const marks = [240, 180, 120, 60, 30, 20, 10, 5, 4, 3, 2, 1];
      for (const mk of marks) if (sec <= mk && !S.warned.has(mk)) {
        S.warned.add(mk);
        if (sec < mk - 1) continue;   // geç kalınmış işareti atla
        const txt = mk >= 60 ? `☄ Meteor çarpmasına ${mk / 60} dakika kaldı!` : mk > 5 ? `☄ DİKKAT! Meteor çarpmasına ${mk} saniye!` : `☄ ${mk}...`;
        if (mk > 5 || mk === 5) io.emit('announce', txt);
        io.emit('metWarn', { sec: mk });
      }
      if (left <= 0) fall();
    } else if (S.phase === 'minions') {
      for (const m of evMobs()) for (const id of m.dmgBy.keys()) S.part.add(id);
      if (!S.pending && !evMobs().some((m) => !m.d.boss)) bossPhase();
      else if (now - S.minAt > MINION_TIMEOUT) bossPhase();
    } else if (S.phase === 'boss') {
      for (const m of evMobs()) for (const id of m.dmgBy.keys()) S.part.add(id);
    }
    pushAll();
  }

  function fall() {
    S.phase = 'fall'; S.impactAt = Date.now() + FALL_MS;
    io.emit('metFall', { zoneId: S.zoneId, x: S.x, z: S.z, ms: FALL_MS });
    later(impact, FALL_MS);
    pushAll();
  }
  function impact() {
    if (!S) return;
    S.phase = 'impact'; S.impactAt = Date.now();
    io.emit('metImpact', { zoneId: S.zoneId, x: S.x, z: S.z });
    io.emit('announce', '☄ METEOR DÜŞTÜ! KRATER BÖLGESİNDE TEHLİKELİ YARATIKLAR ORTAYA ÇIKIYOR!');
    // çarpmanın hemen altındaki oyunculara hafif hasar + savrulma (sunucuda hesaplanır, ölümcül değil)
    const z = zoneOf();
    if (z) for (const p of z.players.values()) {
      if (p.dead) continue;
      const d = Math.hypot(p.x - S.x, p.z - S.z);
      if (d < 9) {
        const e = d || 1; p.x = z.clampX(p.x + (p.x - S.x) / e * 5); p.z = z.clampX(p.z + (p.z - S.z) / e * 5); p.lastMove = Date.now();
        if (p.socket) p.socket.emit('knock', { x: +p.x.toFixed(2), z: +p.z.toFixed(2), ms: 420 });
        z.hooks.damagePlayer(p, Math.max(1, Math.round(p.maxHp * 0.08)));
      }
    }
    later(() => { if (S) { io.emit('metBreak', { zoneId: S.zoneId, x: S.x, z: S.z }); pushAll(); } }, 2600);
    later(spawnMinions, 5600);
    pushAll();
  }
  function spawnOne(z, key, delayMs) {
    S.pending++;
    later(() => {
      if (!S) return;
      S.pending = Math.max(0, S.pending - 1);
      const a = Math.random() * Math.PI * 2, r = 3.5 + Math.random() * (CRATER_R - 5);
      const m = z.spawnMob(key, [S.x + Math.cos(a) * r, S.z + Math.sin(a) * r]);
      m.event = true; m.meteor = true; m.ry = a;
      m.state = 'idle';
      z.emit('metSpawn', { id: m.id, x: +m.x.toFixed(1), z: +m.z.toFixed(1), key });
      S.minTot++;
    }, delayMs);
  }
  function spawnMinions() {
    const z = zoneOf(); if (!S || !z) return;
    S.phase = 'minions'; S.minAt = Date.now();
    let i = 0;
    for (const [key, n] of MINIONS) for (let k = 0; k < n; k++) spawnOne(z, key, 250 * i++ + Math.random() * 250);
    pushAll();
  }
  function bossPhase() {
    if (!S || S.phase === 'boss' || S.phase === 'done') return;
    const z = zoneOf(); if (!z) return;
    S.phase = 'boss';
    for (const m of evMobs()) if (!m.d.boss) { z.mobs.delete(m.id); z.emit('mobGone', { id: m.id }); }   // zaman aşımı: artan yaratıklar çekirdeğe çekilir
    io.emit('metCore', { zoneId: S.zoneId, x: S.x, z: S.z });
    io.emit('announce', '☄ Kraterin merkezindeki meteor çekirdeği kızıl parlıyor... METEOR LORD uyanıyor!');
    later(() => {
      if (!S || S.phase !== 'boss') return;
      const m = z.spawnMob(BOSS_KEY, [S.x, S.z]);
      m.event = true; m.meteor = true; m.ry = 0; S.bossId = m.id; S.bossMax = m.max;
      z.emit('metBossSpawn', { id: m.id, x: +m.x.toFixed(1), z: +m.z.toFixed(1) });
      io.emit('announce', '☄ METEOR LORD – KIZIL FELAKET ortaya çıktı! Hasar vuran herkes ödül kazanır!');
      // en yakın oyuncuya kilitlen
      let best = null, bd = 1e9;
      for (const p of z.players.values()) { if (p.dead) continue; const d = Math.hypot(p.x - m.x, p.z - m.z); if (d < bd) { bd = d; best = p; } }
      if (best) { m.state = 'chase'; m.target = best; m.nextSkill = Date.now() + 2500; }
      pushAll();
    }, 5500);
    pushAll();
  }

  // ---------- ödül ----------
  function give(p, z, m, key, n) {
    if (!R.ITEMS[key]) return;
    if (W.freeSlotsFor(p, key, n)) { W.addItem(p, key, n); }
    else z.makeDrop(m.x + (Math.random() - 0.5) * 3, m.z + (Math.random() - 0.5) * 3, p.id, { key, n });   // çanta doluysa yere düşer (sahibi sen)
  }
  function rewards(z, m) {
    let total = 0; for (const v of m.dmgBy.values()) total += v;
    if (total <= 0) return 0;
    const rank = [...m.dmgBy.entries()].filter(([id]) => z.players.has(id)).sort((a, b) => b[1] - a[1]);
    let given = 0;
    rank.forEach(([id, dmg], i) => {
      const p = z.players.get(id);
      if (!p || dmg < total * MIN_SHARE) return;
      p.quests = p.quests || {};
      if (p.quests.met && p.quests.met.run === S.run) return;     // aynı etkinlikte ikinci kez ödül yok
      p.quests.met = { run: S.run };                              // önce işaretle, sonra ver
      const share = dmg / total, got = [];
      const add = (key, n) => { give(p, z, m, key, n); got.push(`${R.ITEMS[key].name}${n > 1 ? ' x' + n : ''}`); };
      add('sandik_meteor', 1 + (i < 3 ? 1 : 0));
      add('meteor_tasi', 2 + Math.min(8, Math.round(share * 20)) + (i === 0 ? 3 : 0));
      if (Math.random() < 0.55) add('kanat_tuyu', rnd(1, 2));
      if (Math.random() < 0.45) add('efsun_degis', 1);
      if (Math.random() < 0.5) add('kutsama', rnd(1, 2));     // Kutsama Kağıdı: yükseltmede eşyayı koruyan "koruyucu geliştirme" kağıdı
      if (Math.random() < 0.04 + (i === 0 ? 0.03 : 0)) { add('kostum_meteor', 1); io.emit('announce', `☄ ${p.name}, Meteor Lord'dan nadir Meteor Zırhı Kostümü kazandı!`); }
      W.sendInv(p); W.save(p);
      if (p.socket) p.socket.emit('metReward', { items: got, share: Math.round(share * 100), rank: i + 1 });
      W.notice(p, `Meteor Lord yenildi! Ödüller: ${got.join(', ')}.`);
      given++;
    });
    return given;
  }

  function onKill(z, m, ownerId) {
    if (!S) return;
    for (const id of m.dmgBy.keys()) S.part.add(id);
    if (!m.d.meteorBoss) return;
    const n = rewards(z, m);
    S.phase = 'done'; S.doneAt = Date.now(); S.bossId = null;
    z.emit('metBossDie', { id: m.id, x: +m.x.toFixed(1), z: +m.z.toFixed(1) });
    io.emit('announce', `☄ METEOR LORD YENİLDİ! ${n} kahraman ödülünü aldı. Felaket sona erdi!`);
    pushAll();
    later(() => ctl.stopEvent('meteor'), DONE_LINGER);
  }

  // ---------- Meteor Lord yetenekleri (telegraflı; hasar gecikmeden sonra ALANDA DURANLARA sunucuda hesaplanır) ----------
  // yumruk: önündeki daire + kırmızı şok dalgası · patlama: göğüs çekirdeği parlar, halka genişler (içte güvenli bölge yok, dışarı kaç) ·
  // yağmur: oyuncuların çevresine kırmızı tehlike diskleri, gecikmeyle küçük göktaşları düşer
  function tick(zone, m, t, dd, now, alive) {
    const d = m.d;
    if (m.castUntil && now < m.castUntil) return true;
    if (!m.enraged && m.hp <= m.max * 0.3) {
      m.enraged = true; m.castUntil = now + 1600; m.nextSkill = now + 2000;
      zone.emit('metEnrage', { id: m.id });
      return true;
    }
    if (!m.nextSkill) m.nextSkill = now + 800;
    if (now < m.nextSkill) return false;
    const fast = m.enraged ? 0.72 : 1;
    m.skillN = (m.skillN || 0) + 1;
    let kind;
    if (m.skillN % 5 === 0) kind = 'rain';
    else if (m.skillN % 3 === 0) kind = 'blast';
    else if (dd <= d.range + 1.5) kind = 'punch';
    else if (m.skillN % 2 === 0) kind = 'rain';
    else return false;
    m.ry = Math.atan2(t.x - m.x, t.z - m.z);
    const fx = Math.sin(m.ry), fz = Math.cos(m.ry);
    const live = () => zone.mobs.has(m.id);
    const targets = () => [...zone.players.values()].filter((p) => !p.dead && p.zone === zone);
    const hurt = (p, mult) => {
      const dodge = R.totals(p).dodge;
      if (dodge && Math.random() * 100 < dodge * 0.5) { zone.emit('mobAttack', { id: m.id, target: p.id, dmg: 0, miss: true }); return false; }
      const dmg = Math.max(1, Math.round(R.mobDamage(d, p, m.key) * mult));
      zone.hooks.damagePlayer(p, dmg, m);
      if (p.socket) p.socket.emit('bossHit', { id: m.id, slide: kind !== 'punch' });
      return true;
    };
    const knock = (p, cx, cz, far) => {
      const e = Math.hypot(p.x - cx, p.z - cz) || 1;
      p.x = zone.clampX(p.x + (p.x - cx) / e * far); p.z = zone.clampX(p.z + (p.z - cz) / e * far); p.lastMove = Date.now();
      if (p.socket) p.socket.emit('knock', { x: +p.x.toFixed(2), z: +p.z.toFixed(2), ms: 360 });
    };
    let delay, extra = 500;
    if (kind === 'punch') {
      delay = Math.round(1350 * fast);
      const r = 6.4, cx = +(m.x + fx * 4.6).toFixed(2), cz = +(m.z + fz * 4.6).toFixed(2);
      zone.emit('metCast', { id: m.id, kind, x: cx, z: cz, r, delay, ox: +m.x.toFixed(2), oz: +m.z.toFixed(2) });
      later(() => { if (!live()) return; for (const p of targets()) if (Math.hypot(p.x - cx, p.z - cz) < r + 0.4 && hurt(p, 1.2)) knock(p, cx, cz, 2.8); }, delay);
    } else if (kind === 'blast') {
      delay = Math.round(2000 * fast);
      const r = 15, cx = +m.x.toFixed(2), cz = +m.z.toFixed(2);
      zone.emit('metCast', { id: m.id, kind, x: cx, z: cz, r, delay });
      later(() => { if (!live()) return; for (const p of targets()) if (Math.hypot(p.x - cx, p.z - cz) < r + 0.4 && hurt(p, 1.0)) knock(p, cx, cz, 3.4); }, delay);
      extra = 900;
    } else {   // rain
      delay = Math.round(1900 * fast);
      const list = [];
      for (const p of targets()) {
        if (Math.hypot(p.x - m.x, p.z - m.z) > 45) continue;
        list.push({ x: +p.x.toFixed(1), z: +p.z.toFixed(1) });                                              // oyuncunun bulunduğu nokta
        for (let i = 0; i < (m.enraged ? 3 : 2); i++) { const a = Math.random() * 6.28, rr = 2 + Math.random() * 6; list.push({ x: +(p.x + Math.cos(a) * rr).toFixed(1), z: +(p.z + Math.sin(a) * rr).toFixed(1) }); }
      }
      const picks = list.slice(0, 30).map((q, i) => ({ x: q.x, z: q.z, r: 3.3, delay: delay + (i % 6) * 140 }));
      zone.emit('metCast', { id: m.id, kind, delay, list: picks });
      for (const q of picks) later(() => { if (!live()) return; for (const p of targets()) if (Math.hypot(p.x - q.x, p.z - q.z) < q.r + 0.3) hurt(p, 0.55); }, q.delay);
      extra = 1300;
    }
    m.castUntil = Date.now() + delay + extra;
    m.nextSkill = Date.now() + delay + extra + Math.round(1400 * fast);
    return true;
  }

  // ---------- bitiş / GM ----------
  function stop() {
    for (const t of timers) clearTimeout(t); timers.clear();
    clearInterval(tickT); tickT = null;
    const z = S && zoneOf();
    if (z) for (const m of [...z.mobs.values()]) if (m.meteor) { z.mobs.delete(m.id); z.emit('mobGone', { id: m.id }); }
    const had = S;
    S = null;
    if (had) { io.emit('metEnd', {}); io.emit('metState', { phase: 'off' }); }
  }
  // GM: dus (geri sayımı atla), boss (hemen boss), iptal/sifirla (ctl.stopEvent'ten gelir)
  function gm(p, sub) {
    if (!p || !p.gm) return;     // yetki sunucuda denetlenir
    if (sub === 'dus') { if (!S) { W.notice(p, 'Meteor etkinliği açık değil: /etkinlik meteor'); return; } if (S.phase === 'warn') fall(); else W.notice(p, 'Meteor zaten düştü.'); return; }
    if (sub === 'boss') {
      if (!S) { W.notice(p, 'Meteor etkinliği açık değil: /etkinlik meteor'); return; }
      if (S.phase === 'warn') { S.impactAt = Date.now(); impact(); later(bossPhase, 800); return; }
      if (S.phase === 'fall' || S.phase === 'impact') { later(bossPhase, 800); return; }
      bossPhase(); return;
    }
    W.notice(p, 'Meteor: /etkinlik meteor [dk] · /etkinlik meteor hizli · dus · boss · iptal · sifirla');
  }
  const info = () => (S ? { phase: S.phase, zone: S.zoneId } : null);
  return { start, stop, canStart, chestRollFor: chestRoll, tick, onKill, gm, view, pushTo, pushAll, info, on: () => !!S };
}

module.exports = { createMeteor, CRATER_R };
