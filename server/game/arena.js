// Crimson Dragon PvP Arenası: herkes herkese. Bekleme platformu güvenli, doğuşta kısa koruma, seri öldürme duyuruları.
const R = require('./rules');

const ARENA_MAP = R.MAPS.findIndex((m) => m.pvp);
const SHIELD_MS = 4000;
const STREAK_MSG = { 3: 'seri yapıyor!', 5: 'durdurulamıyor!', 7: 'efsane gibi savaşıyor!', 10: 'ARENANIN EJDERİ oldu!' };

function createArena(W) {
  const { io, notice, moveToZone, villageFor } = W;
  const def = R.MAPS[ARENA_MAP];
  const st = new Map();   // charId -> { name, cls, kills, deaths, streak, best }
  let spawnIdx = 0;

  const rec = (p) => { let r = st.get(p.charId); if (!r) { r = { name: p.name, cls: p.class, kills: 0, deaths: 0, streak: 0, best: 0 }; st.set(p.charId, r); } return r; };
  const inArena = (p) => !!(p.zone && p.zone.id === ARENA_MAP);
  const inWait = (p) => { const w = def.waitZone; return !!w && Math.hypot(p.x - w.x, p.z - w.z) <= w.r; };
  const shielded = (p) => (p.arenaShield || 0) > Date.now();
  const nextSpawn = () => def.arenaSpawns[spawnIdx++ % def.arenaSpawns.length];

  function board() {
    return [...st.values()].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths).slice(0, 8)
      .map((r) => ({ name: r.name, cls: r.cls, kills: r.kills, deaths: r.deaths, best: r.best }));
  }
  function online() { const z = W.zones && W.zones[ARENA_MAP]; return z ? z.players.size : 0; }
  const state = () => ({ map: ARENA_MAP, minLevel: def.minLevel, online: online(), board: board() });
  const pushBoard = () => { const z = W.zones && W.zones[ARENA_MAP]; if (z) z.emit('arenaBoard', board()); };

  function join(p) {
    if (p.dead || p.trade) return;
    if (!p.gm && p.level < def.minLevel) { notice(p, `Arenaya girmek için ${def.minLevel}. seviye olmalısın.`); return; }
    if (inArena(p)) return;
    p.arenaShield = Date.now() + SHIELD_MS;
    moveToZone(p, ARENA_MAP, def.waitZone ? [def.waitZone.x, def.waitZone.z] : nextSpawn());
    rec(p);
  }

  const gw = () => W.guildwar;
  const isEnemy = (p, t) => !!(p !== t && !(gw() && gw().friendly(p, t)) && inArena(p) && t.zone === p.zone && !p.dead && !t.dead && !inWait(p) && !inWait(t) && !shielded(p) && !shielded(t));
  function enemies(p) {
    if (!inArena(p) || inWait(p) || shielded(p)) return [];
    const list = [];
    for (const o of p.zone.players.values()) if (isEnemy(p, o)) list.push(o);
    return list;
  }
  function onKill(p, t) {
    if (gw()) gw().onKill(p, t);
    const a = rec(p), b = rec(t);
    a.kills++; a.streak++; a.best = Math.max(a.best, a.streak);
    b.deaths++; b.streak = 0;
    if (p.zone) {
      p.zone.emit('announce', `${p.name}, ${t.name} oyuncusunu yendi!`);
      if (STREAK_MSG[a.streak]) p.zone.emit('announce', `${p.name} ${a.streak} öldürme ${STREAK_MSG[a.streak]}`);
    }
    pushBoard();
  }
  function respawnPos(p) {
    if (!inArena(p)) return null;
    p.arenaShield = Date.now() + SHIELD_MS;
    return (gw() && gw().spawnFor(p)) || nextSpawn();
  }
  function leave(p) { if (inArena(p) && !p.dead) moveToZone(p, villageFor(0)); }

  return {
    onConnect(p, socket) {
      socket.emit('arenaState', state());
      socket.on('arenaJoin', () => join(p));
      socket.on('arenaLeave', () => leave(p));
      socket.on('arenaGet', () => socket.emit('arenaState', state()));
    },
    setGuildWar(g) { W.guildwar = g; },
    isEnemy, enemies, onKill, respawnPos, state, ARENA_MAP,
  };
}

module.exports = { createArena };
