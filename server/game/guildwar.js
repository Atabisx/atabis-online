// Lonca savaşı: iki lonca Crimson Dragon Arenası'nda takım olarak çarpışır. Lider/subay meydan okur, karşı lider/subay kabul eder.
// 15 dakika sürer; takım arkadaşları birbirine vuramaz, rakip loncaya her öldürme 1 puan. Kazanan loncaya kasaya Yang + galibiyet.
const R = require('./rules');

const MINUTES = 15, REWARD = 500000, MIN_MEMBERS = 1;
const ARENA = R.MAPS.findIndex((m) => m.pvp);

function createGuildWar(W) {
  const { io, players, notice, moveToZone, guilds } = W;
  let war = null;       // { a, b, score:{a,b}, ends, pending? }
  let invite = null;    // { from: guild, to: guild, by, at }
  const def = R.MAPS[ARENA];

  const side = (p) => (war && p.guild ? (p.guild.id === war.a.id ? 'a' : p.guild.id === war.b.id ? 'b' : null) : null);
  const state = () => (war ? { active: true, a: war.a.name, b: war.b.name, score: war.score, ends: war.ends } : { active: false });
  const broadcast = () => { for (const p of Object.values(players)) if (side(p) || !war) p.socket.emit('gwState', state()); };
  const say = (t) => io.emit('announce', t);
  const officers = (g) => Object.values(players).filter((o) => o.guild === g && o.guildRank >= 1);

  function challenge(p, name) {
    if (!p.guild || p.guildRank < 1) { notice(p, 'Meydan okumak için lonca lideri ya da subayı olmalısın.'); return; }
    if (war) { notice(p, 'Şu an devam eden bir lonca savaşı var.'); return; }
    const t = guilds.byName(name);
    if (!t || t === p.guild) { notice(p, 'Bu isimde başka bir lonca bulunamadı.'); return; }
    const to = officers(t);
    if (!to.length) { notice(p, `${t.name} loncasının lideri ya da subayı çevrimiçi değil.`); return; }
    invite = { from: p.guild, to: t, at: Date.now() };
    notice(p, `${t.name} loncasına meydan okudun.`);
    for (const o of to) o.socket.emit('gwInvite', { from: p.guild.name });
  }
  function answer(p, ok) {
    if (!invite || !p.guild || p.guild !== invite.to || p.guildRank < 1) return;
    const inv = invite; invite = null;
    if (Date.now() - inv.at > 120000) { notice(p, 'Meydan okumanın süresi dolmuş.'); return; }
    if (!ok) { for (const o of officers(inv.from)) notice(o, `${inv.to.name} meydan okumayı reddetti.`); return; }
    if (war) return;
    war = { a: inv.from, b: inv.to, score: { a: 0, b: 0 }, ends: Date.now() + MINUTES * 60e3 };
    say(`LONCA SAVAŞI! ${war.a.name} ile ${war.b.name} Crimson Dragon Arenası'nda çarpışıyor. Üyeler etkinlik penceresinden katılabilir!`);
    for (const o of Object.values(players)) if (side(o)) o.socket.emit('gwInvite', { join: true });
    broadcast();
  }
  function join(p) {
    const s = side(p);
    if (!s) { notice(p, 'Savaşta lonca üyesi olarak yer almıyorsun.'); return; }
    if (p.dead || p.trade) return;
    if (p.zone && p.zone.id === ARENA) return;
    p.arenaShield = Date.now() + 4000;
    moveToZone(p, ARENA, def.arenaSpawns[s === 'a' ? 0 : 1]);
  }
  const friendly = (p, t) => { const s = side(p); return !!s && s === side(t); };
  // arenada bu iki oyuncu savaşan iki farklı lonca mı?
  const versus = (p, t) => { const s = side(p), u = side(t); return !!s && !!u && s !== u; };
  function onKill(p, t) { if (versus(p, t)) { war.score[side(p)]++; broadcast(); } }
  function spawnFor(p) { const s = side(p); return s ? def.arenaSpawns[s === 'a' ? 0 : 1] : null; }

  function end() {
    if (!war) return;
    const w = war; war = null;
    const { a, b, score } = w;
    for (const p of Object.values(players)) p.socket.emit('gwState', { active: false, last: { a: a.name, b: b.name, score } });
    if (score.a === score.b) { say(`Lonca savaşı berabere bitti: ${a.name} ${score.a} - ${score.b} ${b.name}`); return; }
    const win = score.a > score.b ? a : b;
    guilds.reward(win, REWARD);
    say(`Lonca savaşını ${win.name} kazandı! (${a.name} ${score.a} - ${score.b} ${b.name}) Lonca kasasına ${REWARD.toLocaleString('tr-TR')} Yang eklendi.`);
  }
  setInterval(() => { if (war && Date.now() >= war.ends) end(); }, 1000);

  return {
    onConnect(p, socket) {
      socket.emit('gwState', state());
      socket.on('gwChallenge', (n) => challenge(p, n));
      socket.on('gwAnswer', (ok) => answer(p, !!ok));
      socket.on('gwJoin', () => join(p));
    },
    friendly, versus, onKill, spawnFor, side, end, get active() { return !!war; },
  };
}

module.exports = { createGuildWar };
