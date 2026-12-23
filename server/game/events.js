// Etkinlikler: Metin Yağmuru, Tecrübe Şöleni, Boss İstilası, Ganimet Bereketi.
// Zamanlayıcı İstanbul saatine göre çalışır; GM "/etkinlik <tür> [dakika]" ile elle başlatabilir, "/etkinlik bitir <tür>" ile bitirir.
const R = require('./rules');
const { createKardan } = require('./kardan');
const { createMeteor } = require('./meteor');

const ist = (ms = Date.now()) => new Date(ms + 3 * 3600e3);
const TYPES = {
  metin: { name: 'Metin Yağmuru', icon: '🪨', min: 15, desc: 'Bütün vahşi haritalara ek metin taşları düşer. Ruh taşı ve yaprak toplamanın tam zamanı!',
    schedule: [{ days: [0, 1, 2, 3, 4, 5, 6], hour: 20, minute: 0 }] },
  exp: { name: 'Tecrübe Şöleni', icon: '✨', min: 60, desc: 'Canavarlardan 2 kat tecrübe kazanılır.',
    schedule: [{ days: [5, 6, 0], hour: 19, minute: 0 }] },
  boss: { name: 'Boss İstilası', icon: '👹', min: 20, desc: 'Her vahşi haritada ek boss\'lar ortaya çıkar. Grubunu topla!',
    schedule: [{ days: [0, 1, 2, 3, 4, 5, 6], hour: 22, minute: 0 }] },
  kabak: { name: 'Kabak Şenliği', icon: '🎃', min: 30, desc: 'Lavlı karanlık Kabak Diyarı açılır! Kabak Metinlerini kır: bol iksir, zor düşen Kutsama, Efsun ve Efsun Değiştirme, çok nadir Cadı Kabağı peti. Sv. 20+.',
    schedule: [{ days: [5, 6, 0], hour: 20, minute: 30 }] },
  yilbasi: { name: 'Yılbaşı Şenliği', icon: '🎆', min: 120, desc: 'Köyde havai fişek şöleni! Canavarlardan 2 kat tecrübe kazanılır; vahşi haritalarda süslü Yılbaşı Metinleri belirir: bol iksir, nadir Kutsama, Efsun ve Pet Yumurtası. Mutlu yıllar!',
    schedule: [{ date: [12, 31], hour: 22, minute: 30 }, { date: [1, 1], hour: 20, minute: 0 }] },
  kardan: { name: 'Kardan Adam Avı', icon: '⛄', min: 60, desc: 'Kış etkinliği başladı! Kardan Adamları avla ve özel ödüller kazan! Kış Ovası, Volkan Metin Ovası ve Kale Metin Meydanı\'nda Kardan Adamlar, Buz Kardan Adamları ve Dev Kardan Adam Bossu çıkar. Kar Kristali topla, köydeki Kış Etkinliği Görevlisi\'nden ödül al.',
    schedule: [{ days: [0, 1, 2, 3, 4, 5, 6], hour: 17, minute: 0 }] },
  meteor: { name: 'Gökyüzünden Gelen Felaket', icon: '☄', min: 40, desc: 'Gökyüzünden dev bir meteor düşüyor! 5 dakikalık geri sayımdan sonra rastgele bir vahşi haritaya çarpar; kraterden Meteor Muhafızları, Kızıl Savaşçılar ve Parazitler çıkar, hepsi temizlenince Meteor Lord – Kızıl Felaket uyanır. Hasar vuran herkes Meteor Sandığı, Kızıl Meteor Taşı, Kanat Tüyü, Efsun Değiştirme ve nadir kostümler kazanır.',
    schedule: [{ days: [1, 4, 6], hour: 21, minute: 15 }] },
  drop: { name: 'Ganimet Bereketi', icon: '💰', min: 60, desc: 'Canavarlardan eşya düşme şansı 2 katına çıkar.',
    schedule: [{ days: [2, 4], hour: 20, minute: 30 }] },
};

function createEvents(W) {
  const { io, zones } = W;
  const active = {};                     // tür -> bitiş zamanı
  const fired = new Set();
  const fw = {};
  const kardan = createKardan(W, { active });
  const meteor = createMeteor(W, { active, stopEvent: (t) => stop(t) });
  const kabakZone = () => zones.find((z) => z.def.kabak);
  const wild = () => zones.filter((z) => !z.def.village && !z.def.hidden && !z.def.safe && !z.def.fishing);

  function nextOf(type) {
    const now = ist();
    let dated = 0;
    for (const s of TYPES[type].schedule) {
      if (!s.date) continue;
      for (const y of [now.getUTCFullYear(), now.getUTCFullYear() + 1]) {
        const at = Date.UTC(y, s.date[0] - 1, s.date[1], s.hour, s.minute) - 3 * 3600e3;
        if (at > Date.now() && (!dated || at < dated)) dated = at;
      }
    }
    if (dated) return dated;
    for (let d = 0; d < 8; d++) {
      const t = new Date(now.getTime() + d * 86400e3);
      let best = 0;
      for (const s of TYPES[type].schedule) {
        if (!s.days.includes(t.getUTCDay())) continue;
        const at = Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate(), s.hour, s.minute) - 3 * 3600e3;
        if (at > Date.now() && (!best || at < best)) best = at;
      }
      if (best) return best;
    }
    return 0;
  }
  const list = () => Object.entries(TYPES).map(([key, t]) => ({ key, name: t.name, icon: t.icon, desc: t.desc, active: !!active[key], ends: active[key] || 0, next: nextOf(key) }));
  const broadcast = () => io.emit('events', list());

  function start(type, minutes, opts) {
    const t = TYPES[type]; if (!t || active[type]) return false;
    if (type === 'meteor' && !meteor.canStart()) return false;                     // aynı anda ikinci meteor (ya da kış etkinliği açıkken) başlamaz
    if (type === 'kardan' && meteor.on()) return false;
    if (type === 'meteor' && !meteor.start(opts || {})) return false;
    active[type] = Date.now() + (minutes || t.min) * 60e3;
    if (type === 'metin') for (const z of wild()) for (let i = 0; i < 6; i++) z.spawnExtraStone();
    if (type === 'boss') for (const z of wild()) for (const key of z.def.bosses) { const m = z.spawnMob(key, null); m.event = true; }
    if (type === 'kardan') kardan.start(minutes || t.min);
    if (type === 'kabak') { const z = kabakZone(); if (z) { z.eventOn = true; for (let i = 0; i < (z.def.stoneCount || 14); i++) z.spawnStone(); } }
    if (type === 'yilbasi') for (const z of wild()) for (let i = 0; i < 5; i++) z.spawnExtraStone('yilbasi');
    if (type === 'yilbasi') { clearInterval(fw.t); fw.t = setInterval(() => { if (!active.yilbasi) return clearInterval(fw.t); for (const z of zones) if (z.players.size) for (const q of z.players.values()) q.socket.emit('fireworks', { n: 2 + ((Math.random() * 3) | 0) }); }, 4000); }
    if (type !== 'meteor') io.emit('announce', `${t.icon} ${t.name} başladı! ${minutes || t.min} dakika sürecek. ${t.desc}`);
    broadcast();
    return true;
  }
  function stop(type) {
    if (!active[type]) return;
    delete active[type];
    if (type === 'kardan') kardan.stop();
    if (type === 'meteor') meteor.stop();
    if (type === 'kabak') { const z = kabakZone(); if (z) { z.eventOn = false; z.clearStones(); for (const q of [...z.players.values()]) { W.notice(q, 'Kabak Şenliği sona erdi, köye dönüyorsun.'); W.moveToZone(q, W.villageFor(0)); } } }
    if (type === 'metin' || type === 'boss' || type === 'yilbasi') for (const z of wild()) z.removeExtras();
    io.emit('announce', `${TYPES[type].name} sona erdi.`);
    broadcast();
  }
  setInterval(() => {
    const now = Date.now();
    for (const type of Object.keys(TYPES)) {
      if (active[type]) { if (now >= active[type]) stop(type); continue; }
      const nx = nextOf(type); if (!nx) continue;
      const left = nx - now;
      if (left <= 5 * 60e3 && left > 4 * 60e3 && !fired.has(type + nx + 'w')) { fired.add(type + nx + 'w'); io.emit('announce', `${TYPES[type].icon} ${TYPES[type].name} 5 dakika sonra başlıyor!`); }
      if (left <= 1000 && !fired.has(type + nx)) { fired.add(type + nx); start(type); }
    }
  }, 1000);

  function onConnect(p, socket) {
    socket.emit('events', list());
    kardan.onConnect(p, socket);
    meteor.pushTo(socket);
    socket.on('metGet', () => meteor.pushTo(socket));
    socket.on('eventsGet', () => socket.emit('events', list()));
    socket.on('kabakJoin', () => {
      const z = kabakZone();
      if (!z || !active.kabak) { W.notice(p, 'Kabak Şenliği şu an açık değil.'); return; }
      if (p.level < z.def.minLevel && !p.gm) { W.notice(p, `Katılmak için ${z.def.minLevel}. seviye olmalısın.`); return; }
      if (p.dead || p.trade || p.duel || (p.zone && (p.zone.def.dungeon || p.zone.def.war || p.zone.def.pvp || p.zone.def.worldBoss))) { W.notice(p, 'Önce bulunduğun yerden çık.'); return; }
      W.moveToZone(p, z.id);
    });
    socket.on('kabakLeave', () => { if (p.zone && p.zone.def.kabak && !p.dead) W.moveToZone(p, W.villageFor(0)); });
  }
  function gm(p, args) {
    if (!p || !p.gm) return;     // GM yetkisi sunucuda denetlenir
    if (args[0] === 'meteor' && ['dus', 'boss'].includes(args[1])) { meteor.gm(p, args[1]); return; }
    if (args[0] === 'meteor' && (args[1] === 'iptal' || args[1] === 'sifirla')) {
      const was = meteor.on() || !!active.meteor;
      if (active.meteor) stop('meteor'); else meteor.stop();
      meteor.stop(); delete active.meteor; broadcast();
      W.notice(p, was ? 'Meteor etkinliği ' + (args[1] === 'iptal' ? 'iptal edildi.' : 'sıfırlandı.') : 'Açık meteor etkinliği yok.'); return;
    }
    if (args[0] === 'meteor' && args[1] === 'hizli') { if (!start('meteor', 0, { countdownMs: 20e3 })) W.notice(p, 'Meteor başlatılamadı (zaten açık ya da kış etkinliği sürüyor).'); return; }
    if (args[0] === 'bitir') { stop(args[1]); return; }
    if (!TYPES[args[0]]) { W.notice(p, 'Etkinlikler: ' + Object.keys(TYPES).join(', ') + ' · /etkinlik <tür> [dakika] · /etkinlik bitir <tür>'); return; }
    if (!start(args[0], Number(args[1]) || 0)) W.notice(p, TYPES[args[0]].name + ' başlatılamadı (zaten açık ya da başka bir etkinlik engelliyor).');
  }
  return {
    onConnect, gm, start, stop, list, active, kardan, meteor,
    expBonus: () => (active.exp ? 1 : 0) + (active.yilbasi ? 1 : 0),
    dropMul: () => (active.drop ? 2 : 1),
    anyActive: () => Object.values(active).some((t) => t > Date.now()),
  };
}

module.exports = { createEvents, EVENT_TYPES: TYPES };
