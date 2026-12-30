// Treant (Kadim Orman Devi) boss yapay zekâsı. Normal yaratık vuruşu yerine 4 telegraflı yetenek kullanır:
//  yumruk (önde daire + şok dalgası), kök hattı (oyuncuya doğru çizgi), sarmaşık (en yakın oyuncuları kısa süre kökler),
//  özel (göğüste yeşil enerji birikir, çevreye patlar). Hepsi önce yerde uyarı çizer; hasar gecikmeden sonra,
//  ALANDA DURANLARA (sunucuda hesaplanır) gelir. Can %20'nin altında öfke: daha hızlı, daha sert, kırmızı gözler.
const R = require('./rules');

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const pctHit = (p, pct) => {
  const red = Math.min(0.35, R.defense(p) / (R.defense(p) + 900));
  return Math.max(1, Math.round(p.maxHp * pct * (1 - red) * (0.9 + Math.random() * 0.2)));
};

// Yalnız kendi silahıyla vuran boss (Boss Vadisi girişi): yetenek, öfke ve yer uyarısı yok; yanına gelir, vuruş animasyonu iner, önündekiler hasar alır
function yalniz(zone, m, t, dd, now) {
  if (dd > m.d.range || (m.nextSkill && now < m.nextSkill)) return false;   // uzaksa kovalar
  const cfg = m.d.bossCfg, delay = 650, r = 3.4;
  m.ry = Math.atan2(t.x - m.x, t.z - m.z);
  const x = +(m.x + Math.sin(m.ry) * cfg.fw).toFixed(2), z = +(m.z + Math.cos(m.ry) * cfg.fw).toFixed(2);
  zone.emit('trCast', { id: m.id, kind: 'punch', yalniz: 1, x, z, r, r2: r, delay });
  m.castUntil = now + 1500; m.nextSkill = now + 2000;
  setTimeout(() => {
    if (!zone.mobs.has(m.id)) return;
    for (const p of [...zone.players.values()]) {
      if (p.dead || p.zone !== zone || Math.hypot(p.x - x, p.z - z) > r + 0.4) continue;
      const dodge = R.totals(p).dodge;
      if (dodge && Math.random() * 100 < dodge * 0.5) { zone.emit('mobAttack', { id: m.id, target: p.id, dmg: 0, miss: true }); continue; }
      zone.hooks.damagePlayer(p, pctHit(p, 0.12 * (cfg.dmg || 1)), m);
      if (p.socket) p.socket.emit('bossHit', { id: m.id });
    }
  }, delay);
  return true;
}

function tick(zone, m, t, dd, now, alive) {
  const d = m.d;
  if (m.castUntil && now < m.castUntil) return true;            // yetenek sırasında yerinde durur
  if (d.bossCfg && d.bossCfg.yalniz) return yalniz(zone, m, t, dd, now);
  if (!m.enraged && m.hp <= m.max * 0.2) {
    m.enraged = true; m.castUntil = now + 1400; m.nextSkill = now + 1900;
    zone.emit('trEnrage', { id: m.id });
    return true;
  }
  const cfg = d.bossCfg || {}, th = cfg.theme || 'wood';
  const mult = (m.enraged ? 1.25 : 1) * (cfg.dmg || 1), fast = m.enraged ? 0.7 : 1;
  if (!m.nextSkill) m.nextSkill = now + 1500;
  if (now < m.nextSkill) return false;
  m.ry = Math.atan2(t.x - m.x, t.z - m.z);
  const fx = Math.sin(m.ry), fz = Math.cos(m.ry);
  m.skillN = (m.skillN || 0) + 1;
  // yakında ise yumruk ağırlıklı; uzaktaysa kök/sarmaşık/özel
  let kind;
  if (m.skillN % 5 === 0) kind = 'burst';
  else if (dd <= d.range + 1.5) kind = m.skillN % 2 ? 'punch' : 'vine';
  else kind = m.skillN % 2 ? 'root' : 'vine';
  const dmgOf = (p, pct) => pctHit(p, pct * mult);
  const hurt = (p, dmg) => {
    const dodge = R.totals(p).dodge;
    if (dodge && Math.random() * 100 < dodge * 0.5) { zone.emit('mobAttack', { id: m.id, target: p.id, dmg: 0, miss: true }); return; }
    zone.hooks.damagePlayer(p, dmg, m);
    if (p.socket) p.socket.emit('bossHit', { id: m.id, slide: kind !== 'punch' });   // istemci: sert temas hissi (sarsıntı, kırmızı ekran)
  };
  const live = () => zone.mobs.has(m.id);
  const targets = () => [...zone.players.values()].filter((p) => !p.dead && p.zone === zone);
  let delay, after;
  if (kind === 'punch') {
    delay = Math.round(1250 * fast);
    let R1 = cfg.fw != null || th === 'wood' ? 5.0 : 4.2, R2 = cfg.fw != null || th === 'wood' ? 10 : 8.5, fw = cfg.fw != null ? cfg.fw : th === 'wood' ? 1.2 : 5.2;   // Treant: iki yumruk gövdenin iki yanında yere iner (~1,2 m önde)
    // kemik animasyonlu saldırı çeşitleri (yalnız kol iskeleti uygun boss'lar): tek kol, çift yumruk, yatay savurma, ayak basma — her biri kendi çarpışma alanı ve zamanıyla
    let mv = null, dm1 = 0.2, dm2 = 0.08;
    if (cfg.moves) {
      m.punchN = (m.punchN || 0) + 1; mv = ['down', 'double', 'sweep', 'stomp'][(m.punchN - 1) % 4];
      if (mv === 'double') { R1 *= 1.15; R2 *= 1.1; delay = Math.round(1400 * fast); dm1 = 0.24; }
      else if (mv === 'sweep') { R1 *= 0.95; R2 = R1 * 1.5; fw *= 0.6; delay = Math.round(1000 * fast); dm1 = 0.2; dm2 = 0.06; }
      else if (mv === 'stomp') { fw = 0; R1 *= 1.05; R2 = R1 * 2.1; delay = Math.round(1300 * fast); dm1 = 0.2; dm2 = 0.1; }
    }
    const cx = +(m.x + fx * fw).toFixed(2), cz = +(m.z + fz * fw).toFixed(2);
    zone.emit('trCast', { id: m.id, kind, th, x: cx, z: cz, r: R1, r2: R2, delay, mv });
    // temas anında: yakındakilere alan hasarı + darbenin merkezinden dışa doğru geri savrulma (iç halka güçlü, dış halka hafif)
    const knock = (p, e, dist) => {
      if (p.dead || !p.socket) return;
      const dx = e < 0.05 ? fx : (p.x - cx) / e, dz = e < 0.05 ? fz : (p.z - cz) / e;
      p.x = zone.clampX(p.x + dx * dist); p.z = zone.clampX(p.z + dz * dist); p.lastMove = Date.now();
      p.socket.emit('knock', { x: +p.x.toFixed(2), z: +p.z.toFixed(2), ms: 380 });
    };
    after = () => { for (const p of targets()) { const e = Math.hypot(p.x - cx, p.z - cz); if (e < R1 + 0.4) { hurt(p, dmgOf(p, dm1)); knock(p, e, 3.6); } else if (e < R2 + 0.4) { hurt(p, dmgOf(p, dm2)); knock(p, e, 1.6); } } };
  } else if (kind === 'root') {
    delay = Math.round(1500 * fast);
    const dash = !!cfg.dash;   // Cerberus: çizgi boyunca atılır (boss çizginin ucuna gider)
    const len = dash ? Math.min(18, Math.max(8, dd + 3)) : 20, w = dash ? 3.4 : 3.0, x0 = m.x, z0 = m.z;
    if (dash) delay = Math.round(1100 * fast);
    zone.emit('trCast', { id: m.id, kind: dash ? 'dash' : 'root', th, x: x0, z: z0, dx: +fx.toFixed(3), dz: +fz.toFixed(3), len, w, delay });
    after = () => {
      if (dash) { m.x = zone.clampX(x0 + fx * len); m.z = zone.clampX(z0 + fz * len); } for (const p of targets()) {
      const rx = p.x - x0, rz = p.z - z0, along = rx * fx + rz * fz, side = Math.abs(rx * fz - rz * fx);
      if (along > 0 && along < len + 0.5 && side < w / 2 + 0.4) hurt(p, dmgOf(p, dash ? 0.2 : 0.16));
    } };
  } else if (kind === 'vine') {
    delay = Math.round(1300 * fast);
    const spots = alive.filter((p) => dist(m, p) < 24).sort((a, b) => dist(m, a) - dist(m, b)).slice(0, m.enraged ? 4 : 3).map((p) => [+p.x.toFixed(2), +p.z.toFixed(2)]);
    if (!spots.length) { m.nextSkill = now + 800; return false; }
    const r = 2.3;
    zone.emit('trCast', { id: m.id, kind, th, spots, r, delay });
    after = () => { for (const p of targets()) if (spots.some(([x, z]) => Math.hypot(p.x - x, p.z - z) < r + 0.3)) {
      if (cfg.rooted === false) { hurt(p, dmgOf(p, 0.13)); return; }
      hurt(p, dmgOf(p, 0.07));
      p.rootUntil = Date.now() + 2200;                           // sunucu: 2,2 sn hareket edemez (move olayı reddedilir)
      if (p.socket) p.socket.emit('rooted', { sec: 2.2 });
    } };
  } else {
    delay = Math.round(2600 * fast);
    const r = m.enraged ? 13 : 11, cx = m.x, cz = m.z;
    zone.emit('trCast', { id: m.id, kind, th, x: cx, z: cz, r, delay });
    after = () => { for (const p of targets()) if (Math.hypot(p.x - cx, p.z - cz) < r + 0.4) hurt(p, dmgOf(p, 0.3)); };
  }
  m.castUntil = now + delay + 500;
  m.nextSkill = now + delay + (m.enraged ? 1600 : 2600);
  setTimeout(() => { if (live()) after(); }, delay);
  return true;
}

module.exports = { tick };
