// Oyun sesleri: vuruşlar audio/sfx içindeki kısa örneklerden (tools/music/sfx.py ile üretilir), yoksa WebAudio ile anında üretilir.
// Müzik: audio/music içindeki parçalar (tools/music/compose.py ile bestelenir), bölgeye göre yumuşak geçişle değişir.
// Tarayıcılar sesi ancak ilk dokunuştan sonra açtığı için unlock() ilk dokunuşta çağrılır.
import { SANAT } from './beceri/index.js';

let ctx = null, master = null, noiseBuf = null;
let muted = false;
try { muted = localStorage.getItem('atabis_mute') === '1'; } catch (e) { /* gizli sekme */ }

function init() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = (muted || held) ? 0 : SFX_VOL;
  // ani tepe noktalarını yumuşatır, telefonda cızırtı olmaz
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14; comp.ratio.value = 4;
  master.connect(comp); comp.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  loadSamples();
  return ctx;
}

// ---------- örnek sesler ----------
const SAMPLE_NAMES = ['death_male', 'death_female', 'swing_sword0', 'swing_sword1', 'swing_sword2', 'swing_heavy0', 'swing_heavy1', 'swing_dagger0', 'swing_dagger1', 'swing_staff',
  'bow_shot', 'qi0', 'qi1', 'qi2', 'hit_flesh0', 'hit_flesh1', 'hit_flesh2', 'hit_crit', 'hit_stone', 'hit_armor', 'hit_arrow',
  ...['hya0', 'hya2', 'hya3', 'hya4', 'hya5', 'hya7', 'sharp1', 'myst0'].map((n) => 'voice_' + n),   // kadın sesleri
  ...['ha0', 'ha1', 'ha2', 'ha3', 'ha4', 'ha6', 'ha7', 'ha8', 'hya1', 'hya6', 'sharp0', 'myst1'].map((n) => 'voice_' + n),
  ...['x_graa', 'x_ryaaah', 'x_huuh', 'x_kyaa', 'x_hak', 'x_hyyaa'].map((n) => 'voice_' + n)];   // Kam ve Ejder Fatihi'nin kendi sesleri   // erkek sesleri (Alp, Yalaz)
const samples = {};
function loadSamples() {
  for (const n of SAMPLE_NAMES) {
    fetch(`audio/sfx/${n}.wav`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
      .then((b) => new Promise((res, rej) => ctx.decodeAudioData(b, res, rej)))
      .then((buf) => { samples[n] = buf; }).catch(() => { /* yoksa sentez kullanılır */ });
  }
}
const pick = (base, n) => { const k = base + Math.floor(Math.random() * n); return samples[k] ? k : null; };
// örnek çal: hafif perde ve ses farkıyla her vuruş biraz değişik duyulur
function play(name, vol, t = 0, rate = 1) {
  const buf = name && samples[name]; if (!buf) return false;
  const src = ctx.createBufferSource(); src.buffer = buf;
  src.playbackRate.value = rate * (0.94 + Math.random() * 0.12);
  const g = ctx.createGain(); g.gain.value = vol * (0.9 + Math.random() * 0.2);
  src.connect(g); g.connect(master); src.start(ctx.currentTime + t);
  return true;
}

// ---------- müzik ----------
// HTML ses öğesiyle çalınır (uzun parçalar için daha az bellek); iki öğe arasında yumuşak geçiş yapılır
let musicOn = true;
try { musicOn = localStorage.getItem('atabis_music') !== '0'; } catch (e) { /* yok say */ }
let MUSIC_VOL = 0.38, SFX_VOL = 0.55;
try { const v = JSON.parse(localStorage.getItem('atabis_vol') || 'null'); if (v) { MUSIC_VOL = v.m; SFX_VOL = v.s; } } catch (e) { /* yok say */ }
let curTrack = null, curEl = null, fadeTimer = null;
const els = [];
function musicTarget() { return muted || !musicOn ? 0 : MUSIC_VOL; }
function fadeTo(el, to, ms, done) {
  const from = el.volume, t0 = performance.now();
  const step = () => {
    const k = Math.min(1, (performance.now() - t0) / ms);
    el.volume = Math.max(0, Math.min(1, from + (to - from) * k));
    if (k < 1) el._fade = setTimeout(step, 40); else if (done) done();
  };
  clearTimeout(el._fade); step();
}
export function music(track) {
  if (track === curTrack) { if (curEl && curEl.paused && musicTarget() > 0) curEl.play().catch(() => {}); return; }
  curTrack = track;
  const old = curEl;
  if (old) fadeTo(old, 0, 1500, () => { old.pause(); });
  if (!track) { curEl = null; return; }
  const el = new Audio(`audio/music/${track}.mp3`);
  el.loop = true; el.volume = 0; el.preload = 'auto';
  curEl = el; els.push(el); if (els.length > 3) els.shift();
  if (musicTarget() > 0) el.play().then(() => fadeTo(el, musicTarget(), 2000)).catch(() => { /* ilk dokunuşta yeniden denenir */ });
}
function refreshMusic() {
  if (!curEl) return;
  if (musicTarget() > 0) { if (curEl.paused) curEl.play().catch(() => {}); fadeTo(curEl, musicTarget(), 600); }
  else fadeTo(curEl, 0, 400, () => curEl && curEl.pause());
}
export function isMusicOn() { return musicOn; }
// ayarlar penceresi: efekt ve müzik seviyesi (0..1)
export function volumes() { return { s: SFX_VOL, m: MUSIC_VOL }; }
export function setVolumes(s, m) {
  SFX_VOL = s; MUSIC_VOL = m;
  try { localStorage.setItem('atabis_vol', JSON.stringify({ s, m })); } catch (e) { /* yok say */ }
  if (master && !muted && !held) master.gain.setTargetAtTime(SFX_VOL, ctx.currentTime, 0.05);
  refreshMusic();
}
export function setMusicOn(on) {
  musicOn = on;
  try { localStorage.setItem('atabis_music', on ? '1' : '0'); } catch (e) { /* yok say */ }
  refreshMusic();
}
// haritanın türüne göre müzik
const MAP_MUSIC = { village_winter: 'koy', ada: 'koy', lake: 'koy', pine_forest: 'orman', forest_mist: 'orman', rocky: 'orman', swamp: 'orman',
  desert_dunes: 'col', desert_realm: 'col', desert_canyon: 'col', snow: 'kar', ice_cave: 'kar' };
// Atabis Köyü (ilk harita) kendi müziğini çalar
// Yılbaşı Şenliği sürerken köyde Jingle Bells çalar
let eventTrack = null;
export function setEventTrack(t) { eventTrack = t; }
// boss haritaları tek parça; metin taşı bölgeleri 3 parça arasında dağıtılır
const ID_MUSIC = { 12: 'boss1', 13: 'boss1', 24: 'boss1', 9: 'metin1', 21: 'metin1', 10: 'metin2', 26: 'metin2', 11: 'metin3', 27: 'metin3' };
export function musicForMap(theme, id) { return id === 0 ? (eventTrack || 'koy1') : (ID_MUSIC[id] || MAP_MUSIC[theme] || 'karanlik'); }

export function unlock() {
  const c = init();
  if (c && c.state === 'suspended') c.resume();
  if (curEl && curEl.paused && musicTarget() > 0) curEl.play().then(() => fadeTo(curEl, musicTarget(), 1500)).catch(() => {});
}
export function isMuted() { return muted; }
// geçici susturma (kayda geçmez): dosya indirme ekranı açıkken karakter/efekt sesleri çalmaz
const holds = new Set(); let held = false;
export function hold(on, who = 'predl') { if (on) holds.add(who); else holds.delete(who); held = holds.size > 0; if (master) master.gain.setTargetAtTime((held || muted) ? 0 : SFX_VOL, ctx.currentTime, 0.02); }
export function setMuted(m) {
  muted = m;
  try { localStorage.setItem('atabis_mute', m ? '1' : '0'); } catch (e) { /* yok say */ }
  if (master) master.gain.setTargetAtTime((m || held) ? 0 : SFX_VOL, ctx.currentTime, 0.02);
  refreshMusic();
}

// uzaklığa göre ses seviyesi (dinleyici = kendi karakterin)
let listener = { x: 0, z: 0 };
export function setListener(x, z) { listener = { x, z }; }
function near(pos, range = 32) {
  if (!pos) return 1;
  const d = Math.hypot(pos.x - listener.x, pos.z - listener.z);
  return Math.max(0, 1 - d / range);
}
function ready() { return ctx && ctx.state === 'running' && !muted; }

// ---------- yapı taşları ----------
function env(gain, t, a, peak, dur) {
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
}
function tone({ type = 'sine', f0, f1, t = 0, dur = 0.2, vol = 0.3, a = 0.005, filter }) {
  const now = ctx.currentTime + t;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, now);
  if (f1) o.frequency.exponentialRampToValueAtTime(f1, now + dur);
  env(g, now, a, vol, dur);
  let node = o;
  if (filter) { const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = filter; node.connect(fl); node = fl; }
  node.connect(g); g.connect(master);
  o.start(now); o.stop(now + dur + 0.05);
}
function noise({ t = 0, dur = 0.2, vol = 0.3, type = 'bandpass', f0 = 1000, f1, q = 1, a = 0.005 }) {
  const now = ctx.currentTime + t;
  const s = ctx.createBufferSource(); s.buffer = noiseBuf;
  const fl = ctx.createBiquadFilter(); fl.type = type; fl.Q.value = q;
  fl.frequency.setValueAtTime(f0, now);
  if (f1) fl.frequency.exponentialRampToValueAtTime(f1, now + dur);
  const g = ctx.createGain();
  env(g, now, a, vol, dur);
  s.connect(fl); fl.connect(g); g.connect(master);
  s.start(now, Math.random() * 0.5); s.stop(now + dur + 0.05);
}
const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);

// ---------- oyun sesleri ----------
// havai fişek: yükselen ıslık, patlama gümlemesi ve çıtırtı (pos: patlamanın yeri)
export function firework(pos) {
  if (!ready()) return;
  const v = near(pos, 90); if (v <= 0.02) return;
  const w = 0.55 + Math.random() * 0.1;
  tone({ type: 'sine', f0: vary(500), f1: vary(2400), dur: w, vol: 0.05 * v, a: 0.05, filter: 3500 });
  noise({ t: 0, dur: w, vol: 0.03 * v, f0: 1800, f1: 5000, q: 2, a: 0.05 });
  tone({ type: 'sine', f0: vary(110), f1: 40, t: w, dur: 0.5, vol: 0.5 * v, a: 0.004 });
  noise({ t: w, dur: 0.45, vol: 0.32 * v, type: 'lowpass', f0: 1400, f1: 200, q: 0.7, a: 0.003 });
  for (let i = 0; i < 9; i++) noise({ t: w + 0.15 + Math.random() * 0.9, dur: 0.05, vol: (0.05 + Math.random() * 0.06) * v, type: 'highpass', f0: vary(5000, 0.3), q: 1, a: 0.001 });
}

// rastgele perde: aynı ses üst üste gelince makineli tüfek gibi olmasın
const vary = (f, k = 0.08) => f * (1 + (Math.random() - 0.5) * 2 * k);
// madeni çınlama: uyumsuz kısmi tonlar (gerçek metal gibi)
function ring(base, vol, dur, t = 0) {
  for (const [m, g] of [[1, 1], [2.76, 0.55], [5.4, 0.3], [8.93, 0.15]]) tone({ type: 'sine', f0: base * m, t, dur: dur * (1.2 - m * 0.08), vol: vol * g, a: 0.002 });
}
// kılıç/hançer savurma, yay gerilmesi, asa vuruşu
export function swing(cls, pos, combo = 0) {
  if (!ready()) return;
  const v = near(pos); if (v <= 0) return;
  const smp = cls === 'saman' ? 'swing_staff' : combo >= 2 ? pick('swing_heavy', 2) : pick('swing_sword', 3);
  if (play(smp, (0.55 + combo * 0.08) * v, 0, cls === 'sura' ? 0.92 : 1)) return;
  if (cls === 'saman') {
    noise({ dur: 0.28, vol: 0.2 * v, f0: 500, f1: 2600, q: 3 });
    tone({ type: 'sine', f0: vary(520), f1: 980, dur: 0.22, vol: 0.09 * v });
    return;
  }
  // keskin "vuuş": hızlı süpürülen dar bant gürültü + hava basıncı
  const quick = cls === 'ninja' || cls === 'elf';
  const d = quick ? 0.11 : 0.17 + combo * 0.02;
  noise({ dur: d, vol: (0.38 + combo * 0.06) * v, f0: vary(quick ? 5200 : 3800), f1: quick ? 1600 : 900, q: 2.2 });
  noise({ dur: d * 1.2, vol: 0.16 * v, type: 'lowpass', f0: 700, f1: 200 });
}
// isabet: yaratığa ya da taşa (Metin2 gibi dolgun: kesik + et + metal + gümleme)
export function hit(kind, crit, pos) {
  if (!ready()) return;
  const v = near(pos); if (v <= 0) return;
  if (kind === 'stone' && play('hit_stone', 0.75 * v, 0, crit ? 0.9 : 1)) { if (crit) play('hit_crit', 0.4 * v, 0.01); return; }
  if (kind === 'arrow' && play('hit_arrow', 0.7 * v)) { if (crit) play('hit_crit', 0.6 * v, 0.01); return; }
  if (kind === 'player' && play('hit_armor', 0.55 * v)) { play(crit ? 'hit_crit' : pick('hit_flesh', 3), (crit ? 0.8 : 0.55) * v, 0.005); return; }
  if (crit && kind !== 'stone') play(pick('qi', 3), 0.5 * v, 0.02);        // kılıç Qi sesi (kritik vuruşta)
  if (kind !== 'stone' && play(crit ? 'hit_crit' : pick('hit_flesh', 3), (crit ? 0.95 : 0.75) * v)) return;
  if (kind === 'stone') {
    ring(vary(620, 0.05), 0.09 * v, 0.35);
    noise({ dur: 0.06, vol: 0.35 * v, type: 'highpass', f0: 1800 });
    noise({ dur: 0.18, vol: 0.25 * v, type: 'lowpass', f0: 900, f1: 200 });
    tone({ type: 'sine', f0: 90, f1: 45, dur: 0.18, vol: 0.3 * v });
  } else {
    noise({ dur: 0.012, vol: 0.5 * v, type: 'highpass', f0: 3000 });                            // ilk temas çıtırtısı
    noise({ dur: 0.13, vol: 0.42 * v, f0: vary(1500), f1: 380, q: 1.6 });                         // kesme/et sesi
    tone({ type: 'sine', f0: vary(150), f1: 48, dur: 0.16, vol: 0.5 * v });                       // gövde gümlemesi
    ring(vary(1900, 0.1), 0.035 * v, 0.16, 0.005);                                                 // kılıç parıltısı
  }
  if (crit) {
    ring(vary(2600, 0.04), 0.09 * v, 0.45);                                                         // "şiing"
    tone({ type: 'sine', f0: 80, f1: 34, dur: 0.35, vol: 0.45 * v });
    noise({ dur: 0.25, vol: 0.22 * v, type: 'lowpass', f0: 1200, f1: 150 });
  }
}
// Metin2 tarzı vuruş bağırışları (gerçek ses kayıtları, audio/sfx/voice_*.wav):
// 'light' sıradan vuruşta ara sıra kısa bağırış, 'strong' 3. kombo ve becerilerde, 'magic' büyülerde.
// Kadın karakterler (Akıncı, Kam, Avcı) sadece ince (kadın) kayıtları kullanır, perdeleri kalınlaştırılmaz.
// Alp (Kızıl Gölge Kılıcı) ve Yalaz (Altın Fırtına İmparatoru) erkek: kalın "ha" kayıtları onlarda.
// Kesin ayrım: erkek sadece "hya" kayıtları, kadın sadece "ha" kayıtları (kullanıcı dinleyip doğruladı) (sharp/myst karışık duyulduğu için kullanılmıyor).
const FEMALE_LIGHT = ['ha1', 'ha2', 'ha6'];
const FEMALE_STRONG = ['ha0', 'ha1', 'ha2', 'ha3', 'ha4', 'ha6', 'ha7', 'ha8'];
const MALE_LIGHT = ['hya4', 'hya0', 'hya5'];
const MALE_STRONG = ['hya0', 'hya2', 'hya3', 'hya4', 'hya5', 'hya7'];
const MALE = { light: MALE_LIGHT, strong: MALE_STRONG, magic: MALE_STRONG };
const FEMALE = { light: FEMALE_LIGHT, strong: FEMALE_STRONG, magic: FEMALE_STRONG };
const VOICES = {
  savasci: { ...MALE, rate: 0.97 },
  sura: { ...MALE, rate: 0.95 },
  elf: { ...FEMALE, rate: 0.98 },
  ninja: { ...FEMALE, rate: 1.04 },
  saman: { light: ['x_huuh', 'x_hak', 'x_kyaa'], strong: ['x_ryaaah', 'x_hyyaa', 'x_kyaa'], magic: ['x_graa', 'x_ryaaah', 'x_hyyaa'], rate: 1.0 },
  okcu: { light: ['x_hak', 'x_huuh', 'x_kyaa'], strong: ['x_ryaaah', 'x_hyyaa', 'x_kyaa'], magic: ['x_graa', 'x_ryaaah', 'x_hyyaa'], rate: 0.95 },
};
let lastShout = 0;
export function shout(cls, kind = 'light', pos = null) {
  if (!ready()) return;
  if (kind === true) kind = 'strong'; else if (kind === false) kind = 'light';
  const v = near(pos, 26); if (v <= 0) return;
  const now = ctx.currentTime;
  if (now - lastShout < (kind === 'light' ? 0.7 : 0.35)) return;
  const set = VOICES[cls] || VOICES.savasci;
  const list = (set[kind] || set.strong).map((n) => 'voice_' + n).filter((n) => samples[n]);
  if (!list.length) return;
  lastShout = now;
  play(list[Math.floor(Math.random() * list.length)], (kind === 'light' ? 0.5 : 0.7) * v, 0, set.rate);
}
// beceri kullanırken kısa "hah!" (tonlu, ağız boşluğu gibi süzülmüş)
export function grunt(pos, female = false) {
  if (!ready()) return;
  const v = near(pos, 20); if (v <= 0) return;
  const f0 = vary(female ? 260 : 150, 0.06);
  const now = ctx.currentTime;
  const o = ctx.createOscillator(); o.type = 'sawtooth';
  o.frequency.setValueAtTime(f0 * 1.15, now); o.frequency.exponentialRampToValueAtTime(f0 * 0.8, now + 0.22);
  const g = ctx.createGain(); env(g, now, 0.012, 0.22 * v, 0.24);
  const f1 = ctx.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = female ? 900 : 700; f1.Q.value = 3;
  const f2 = ctx.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = female ? 1900 : 1250; f2.Q.value = 4;
  o.connect(f1); o.connect(f2); f1.connect(g); f2.connect(g); g.connect(master);
  o.start(now); o.stop(now + 0.3);
  noise({ dur: 0.18, vol: 0.08 * v, f0: 1400, q: 1.2 });   // nefes
}
// karakterin hasar alması
export function hurt() {
  if (!ready()) return;
  tone({ type: 'sawtooth', f0: 140, f1: 70, dur: 0.16, vol: 0.14, filter: 700 });
  noise({ dur: 0.1, vol: 0.2, type: 'lowpass', f0: 900 });
}
// yaratık saldırısı (pençe/ısırık)
export function mobAttack(pos) {
  if (!ready()) return;
  const v = near(pos, 20); if (v <= 0) return;
  noise({ dur: 0.14, vol: 0.18 * v, f0: 1800, f1: 600, q: 2 });
}
// yaratık ölümü; boss için derin gümbürtü
export function die(boss, pos) {
  if (!ready()) return;
  const v = boss ? 1 : near(pos); if (v <= 0) return;
  tone({ type: 'sawtooth', f0: boss ? 220 : 340, f1: boss ? 40 : 90, dur: boss ? 0.9 : 0.35, vol: (boss ? 0.25 : 0.14) * v, filter: 1200 });
  if (boss) {
    noise({ dur: 1.2, vol: 0.35, type: 'lowpass', f0: 600, f1: 80, a: 0.02 });
    [0, 4, 7, 12].forEach((n, i) => tone({ type: 'triangle', f0: NOTE(67 + n), t: 0.5 + i * 0.09, dur: 0.4, vol: 0.12 }));
  }
}
// oyuncu ölüm çığlığı (gerçek kayıt): erkek sınıflar (Şövalye, Lanetli, Paladin, İblis) erkek sesi, diğerleri kadın sesi. pos yoksa kendi ölümün (tam ses)
const MALE_CLS = ['savasci', 'sura', 'iblis', 'gok_muhafizi', 'alev_lordu', 'ak_ejder'];
export function playerDeath(cls, pos = null) {
  if (!ready()) return;
  const v = near(pos, 28); if (v <= 0) return;
  play(MALE_CLS.includes(cls) ? 'death_male' : 'death_female', 0.9 * v, 0, 1);
}
// metin taşı kırıldı
export function stoneBreak(pos) {
  if (!ready()) return;
  const v = near(pos, 40); if (v <= 0) return;
  noise({ dur: 0.7, vol: 0.45 * v, type: 'lowpass', f0: 3000, f1: 150, a: 0.003 });
  tone({ type: 'sine', f0: 110, f1: 35, dur: 0.6, vol: 0.4 * v });
  [0, 5, 9].forEach((n, i) => tone({ type: 'triangle', f0: NOTE(79 + n), t: 0.25 + i * 0.07, dur: 0.3, vol: 0.06 * v }));
}
// ganimet toplama: yang için para sesi
export function pickup(yang) {
  if (!ready()) return;
  if (yang) { tone({ type: 'square', f0: 1320, dur: 0.06, vol: 0.06, filter: 4000 }); tone({ type: 'square', f0: 1760, t: 0.06, dur: 0.12, vol: 0.06, filter: 4000 }); }
  else { tone({ type: 'triangle', f0: 660, dur: 0.08, vol: 0.18 }); tone({ type: 'triangle', f0: 990, t: 0.07, dur: 0.14, vol: 0.18 }); }
}
// iksir içme: fokurtu
export function potion() {
  if (!ready()) return;
  for (let i = 0; i < 4; i++) tone({ type: 'sine', f0: 300 + i * 120, f1: 600 + i * 150, t: i * 0.06, dur: 0.07, vol: 0.12 });
}
// beceri sesi: türüne göre
// Şaman becerilerinin kendine özgü sesleri (hepsi kodla üretilir)
function shamanSound(key, v) {
  switch (key) {
    // ----- Kızıl Ejder Savaş Lordu: her beceride ejder kükremesi, ateş ve vuruş sesi ayrı -----
    case 'w_kesik':     // kılıç indirme: hışırtı, ateş çıtırtısı, ağır çarpma
      noise({ dur: 0.25, vol: 0.3 * v, f0: 800, f1: 3000, q: 1.2 }); noise({ t: 0.2, dur: 0.4, vol: 0.35 * v, type: 'lowpass', f0: 2000, f1: 200 }); tone({ type: 'sine', f0: 110, f1: 40, t: 0.2, dur: 0.4, vol: 0.45 * v }); return true;
    case 'w_patlama':   // yere saplama + sütun patlamaları + alçak ejder homurtusu
      tone({ type: 'sine', f0: 140, f1: 35, dur: 0.5, vol: 0.5 * v }); tone({ type: 'sawtooth', f0: 90, f1: 50, t: 0.25, dur: 0.9, vol: 0.3 * v, filter: 600 });
      [0.15, 0.3, 0.45].forEach((t) => noise({ t, dur: 0.3, vol: 0.3 * v, type: 'lowpass', f0: 1800, f1: 150 })); return true;
    case 'w_meteor':    // gök gürültüsü, art arda meteor düşüşü
      tone({ type: 'sawtooth', f0: 70, f1: 45, dur: 1.0, vol: 0.28 * v, filter: 500 });
      for (let i = 0; i < 7; i++) { const t = 0.35 + i * 0.22; noise({ t, dur: 0.25, vol: 0.25 * v, f0: 3000, f1: 400, q: 1.5 }); tone({ type: 'sine', f0: 120, f1: 32, t: t + 0.18, dur: 0.3, vol: 0.4 * v }); } return true;
    case 'w_nefes':     // ejder soluğu: uzun ateş püskürtme
      noise({ dur: 0.9, vol: 0.38 * v, type: 'bandpass', f0: 600, f1: 1800, q: 0.8 }); tone({ type: 'sawtooth', f0: 95, f1: 60, dur: 0.9, vol: 0.28 * v, filter: 800 }); noise({ t: 0.1, dur: 0.7, vol: 0.2 * v, type: 'highpass', f0: 2500 }); return true;
    case 'w_hayalet':   // ejder kükremesi: yükselip düşen ton + rüzgâr
      tone({ type: 'sawtooth', f0: 150, f1: 420, dur: 0.3, vol: 0.3 * v, filter: 1200 }); tone({ type: 'sawtooth', f0: 420, f1: 70, t: 0.3, dur: 0.6, vol: 0.34 * v, filter: 1000 });
      noise({ dur: 0.8, vol: 0.25 * v, type: 'bandpass', f0: 400, f1: 2400, q: 1.0 }); return true;
    case 'w_kiyamet':   // büyük kükreme + dalış çığlığı + dev patlama
      tone({ type: 'sawtooth', f0: 60, f1: 130, dur: 0.9, vol: 0.38 * v, filter: 700 }); tone({ type: 'sawtooth', f0: 380, f1: 90, t: 0.5, dur: 1.0, vol: 0.3 * v, filter: 1400 });
      noise({ t: 0.5, dur: 1.0, vol: 0.28 * v, f0: 800, f1: 3500, q: 1.2 });
      tone({ type: 'sine', f0: 100, f1: 26, t: 1.6, dur: 1.0, vol: 0.6 * v }); noise({ t: 1.6, dur: 0.9, vol: 0.5 * v, type: 'lowpass', f0: 2200, f1: 100 }); return true;
    case 'm_ejdatis':   // ateş ejderhası: yükselen hışırtı + alçak kükreme + çıtırtı
      noise({ dur: 0.5, vol: 0.3 * v, f0: 500, f1: 3500, q: 1.5 }); tone({ type: 'sawtooth', f0: 110, f1: 55, dur: 0.6, vol: 0.28 * v, filter: 900 });
      noise({ t: 0.35, dur: 0.3, vol: 0.3 * v, type: 'lowpass', f0: 1600, f1: 200 }); return true;
    case 'm_kukreme':   // geniş kükreme: derin gümbürtü, üç patlama
      tone({ type: 'sawtooth', f0: 80, f1: 40, dur: 0.9, vol: 0.4 * v, filter: 700 });
      [0, 0.2, 0.4].forEach((t) => { noise({ t, dur: 0.3, vol: 0.35 * v, type: 'lowpass', f0: 1400, f1: 120 }); tone({ type: 'sine', f0: 100, f1: 36, t, dur: 0.3, vol: 0.4 * v }); }); return true;
    case 'm_simsek':    // keskin yıldırım: çıtırtı + hızlı düşen ton
      noise({ dur: 0.18, vol: 0.4 * v, type: 'highpass', f0: 3000 }); tone({ type: 'sawtooth', f0: 2200, f1: 180, dur: 0.18, vol: 0.18 * v }); return true;
    case 'm_cagir':     // gök gürültüsü yaklaşır, büyük çakma
      noise({ dur: 0.6, vol: 0.2 * v, type: 'lowpass', f0: 200, f1: 500 }); tone({ type: 'sine', f0: 60, f1: 90, dur: 0.6, vol: 0.2 * v });
      noise({ t: 0.6, dur: 0.35, vol: 0.5 * v, type: 'highpass', f0: 2000 }); tone({ type: 'sine', f0: 120, f1: 35, t: 0.6, dur: 0.6, vol: 0.5 * v }); return true;
    case 'm_pence':     // art arda elektrik çıtırtıları
      for (let i = 0; i < 5; i++) { noise({ t: i * 0.07, dur: 0.1, vol: 0.32 * v, type: 'highpass', f0: 2600 }); tone({ type: 'square', f0: 1400 - i * 180, f1: 200, t: i * 0.07, dur: 0.1, vol: 0.08 * v }); } return true;
    case 'm_enerji':    // enerji toplanır, sonra patlar
      tone({ type: 'sine', f0: 200, f1: 1200, dur: 0.38, vol: 0.2 * v }); tone({ type: 'triangle', f0: 400, f1: 2400, dur: 0.38, vol: 0.08 * v });
      noise({ t: 0.4, dur: 0.35, vol: 0.4 * v, f0: 2000, f1: 300, q: 1 }); tone({ type: 'sine', f0: 140, f1: 45, t: 0.4, dur: 0.4, vol: 0.4 * v }); return true;
    case 'm_kutsama':   // çan gibi altın akor
      [0, 7, 12, 16].forEach((n, i) => tone({ type: 'sine', f0: NOTE(67 + n), t: i * 0.08, dur: 0.9, vol: 0.12 * v, a: 0.01 })); noise({ dur: 0.6, vol: 0.05 * v, type: 'highpass', f0: 6000 }); return true;
    case 'm_ejdyar':    // kükreme + parıltı
      tone({ type: 'sawtooth', f0: 140, f1: 70, dur: 0.7, vol: 0.25 * v, filter: 1100 }); noise({ dur: 0.7, vol: 0.12 * v, f0: 800, f1: 4500, q: 3 });
      [0, 4, 7].forEach((n, i) => tone({ type: 'sine', f0: NOTE(79 + n), t: 0.4 + i * 0.06, dur: 0.5, vol: 0.08 * v })); return true;
    case 'm_yansit':    // metalik ayna çınlaması
      [0, 0.12].forEach((t) => { tone({ type: 'square', f0: 1760, f1: 1500, t, dur: 0.3, vol: 0.07 * v, filter: 5000 }); tone({ type: 'sine', f0: 2637, t, dur: 0.4, vol: 0.08 * v }); }); noise({ dur: 0.2, vol: 0.12 * v, type: 'highpass', f0: 5000 }); return true;
    case 'm_hiz':       // rüzgâr çizgisi + yükselen arpej
      noise({ dur: 0.5, vol: 0.28 * v, f0: 500, f1: 6000, q: 2 }); [0, 4, 7, 12, 16].forEach((n, i) => tone({ type: 'triangle', f0: NOTE(72 + n), t: i * 0.05, dur: 0.2, vol: 0.1 * v })); return true;
    case 'm_guc':       // güç yükselişi: alçak ton yükselir + parlama
      tone({ type: 'sawtooth', f0: 90, f1: 360, dur: 0.6, vol: 0.2 * v, filter: 1500 }); noise({ dur: 0.6, vol: 0.18 * v, f0: 600, f1: 3500, q: 2 });
      tone({ type: 'sine', f0: NOTE(79), t: 0.45, dur: 0.4, vol: 0.1 * v }); return true;
    default: return false;
  }
}
// Daelithra - Kızıl Fırtına: yükselen dönüş uğultusu, her dönüşte dalga gümbürtüsü, sıçrayış ve yere çarpma patlaması (3 sn)
function stormSound(v) {
  tone({ type: 'sawtooth', f0: 80, f1: 300, dur: 0.3, vol: 0.12 * v, filter: 1200 }); noise({ dur: 0.3, vol: 0.14 * v, f0: 500, f1: 4000, q: 3 });
  tone({ type: 'sawtooth', f0: 120, f1: 560, t: 0.3, dur: 1.75, vol: 0.08 * v, filter: 1500 });
  for (let i = 0; i < 14; i++) { const t = 0.3 + 1.75 * Math.pow(i / 14, 0.75); noise({ t, dur: 0.2, vol: 0.2 * v, f0: 600 + i * 220, f1: 3200 + i * 250, q: 2 }); noise({ t: t + 0.03, dur: 0.1, vol: 0.14 * v, type: 'highpass', f0: 8000, f1: 3000, q: 1 }); }
  [0.75, 1.15, 1.55, 1.95].forEach((t, i) => { tone({ type: 'sine', f0: 170 - i * 12, f1: 50, t, dur: 0.4, vol: 0.3 * v }); noise({ t, dur: 0.35, vol: 0.22 * v, f0: 3500, f1: 500, q: 1.5 }); });
  noise({ t: 2.0, dur: 0.5, vol: 0.3 * v, f0: 400, f1: 5000, q: 2 }); tone({ type: 'triangle', f0: 200, f1: 900, t: 2.0, dur: 0.5, vol: 0.1 * v });
  tone({ type: 'sine', f0: 95, f1: 26, t: 2.55, dur: 1.3, vol: 0.62 * v }); tone({ type: 'square', f0: 62, f1: 30, t: 2.55, dur: 0.9, vol: 0.2 * v, filter: 420 });
  noise({ t: 2.55, dur: 1.0, vol: 0.5 * v, f0: 3200, f1: 80, q: 1 });
  for (let i = 0; i < 8; i++) noise({ t: 2.62 + i * 0.07, dur: 0.1, vol: 0.14 * v, type: 'highpass', f0: 6000, f1: 2500, q: 1 });
}
// Daelithra ateş becerileri
function fireSound(key, v) {
  const roar = (t, d, vol = 0.2, f0 = 300, f1 = 1800) => noise({ t, dur: d, vol: vol * v, f0, f1, q: 1.5 });
  const crack = (t0, d, n) => { for (let i = 0; i < n; i++) noise({ t: t0 + Math.random() * d, dur: 0.05, vol: (0.12 + Math.random() * 0.12) * v, type: 'highpass', f0: 4000 + Math.random() * 3000, f1: 1500, q: 1 }); };
  const boom = (t, f0 = 100, vol = 0.6) => { tone({ type: 'sine', f0, f1: 24, t, dur: 1.4, vol: vol * v }); tone({ type: 'square', f0: 60, f1: 28, t, dur: 0.9, vol: 0.18 * v, filter: 400 }); noise({ t, dur: 1.0, vol: 0.5 * v, f0: 3500, f1: 80, q: 1 }); };
  const whoosh = (t, f0 = 9000, vol = 0.3) => { noise({ t: t - 0.05, dur: 0.2, vol: vol * v, type: 'highpass', f0, f1: 1500, q: 1 }); roar(t - 0.05, 0.3, 0.2, 400, 4000); };
  if (key === 'd_yer') {
    tone({ type: 'sawtooth', f0: 60, f1: 190, t: 0.1, dur: 0.9, vol: 0.13 * v, filter: 800 }); roar(0.2, 0.8, 0.14, 250, 2200); crack(0.2, 0.7, 12);
    noise({ t: 0.85, dur: 0.18, vol: 0.4 * v, type: 'highpass', f0: 8000, f1: 1500, q: 1 });
    boom(1.0, 70, 0.95); roar(1.0, 1.4, 0.35, 300, 6000); crack(1.05, 1.2, 16); boom(1.3, 95, 0.5); noise({ t: 1.0, dur: 0.5, vol: 0.4 * v, f0: 900, f1: 120, q: 0.8 });
  } else if (key === 'd_uclu') {
    whoosh(0.3, 9000, 0.3); tone({ type: 'sine', f0: 260, f1: 70, t: 0.38, dur: 0.3, vol: 0.3 * v }); roar(0.34, 0.4, 0.2, 500, 4500);
    whoosh(0.68, 11000, 0.34); tone({ type: 'sine', f0: 300, f1: 80, t: 0.76, dur: 0.25, vol: 0.3 * v }); crack(0.72, 0.4, 8);
    noise({ t: 0.9, dur: 0.4, vol: 0.12 * v, type: 'highpass', f0: 3000, f1: 8000, q: 1 }); whoosh(1.3, 8000, 0.4);
    boom(1.42, 90, 0.85); roar(1.42, 1.0, 0.32, 600, 5000); crack(1.45, 0.9, 12);
  } else if (key === 'd_diz') {
    noise({ t: 0.02, dur: 0.4, vol: 0.28 * v, type: 'highpass', f0: 5000, f1: 1200, q: 1 }); roar(0.05, 0.4, 0.16, 300, 2500);
    tone({ type: 'square', f0: 950, f1: 420, t: 0.42, dur: 0.14, vol: 0.2 * v, filter: 3000 }); noise({ t: 0.42, dur: 0.16, vol: 0.35 * v, type: 'highpass', f0: 7000, f1: 2500, q: 1 });
    tone({ type: 'sine', f0: 120, f1: 50, t: 0.85, dur: 0.2, vol: 0.2 * v });
    boom(1.18, 80, 0.8); noise({ t: 1.18, dur: 0.25, vol: 0.45 * v, f0: 2500, f1: 200, q: 1 });
    tone({ type: 'sawtooth', f0: 90, f1: 300, t: 1.22, dur: 0.7, vol: 0.2 * v, filter: 1400 }); tone({ type: 'sawtooth', f0: 140, f1: 420, t: 1.25, dur: 0.6, vol: 0.12 * v, filter: 2200 });   // ejder kükremesi
    roar(1.2, 1.0, 0.3, 400, 5000); crack(1.25, 0.8, 12);
    whoosh(1.62, 7000, 0.3); boom(1.7, 100, 0.7); roar(1.7, 0.9, 0.25, 500, 5000);
  }
}
// Nurcan becerileri
function roseSound(key, v) {
  const crack = (t, vol = 0.3) => { for (let i = 0; i < 4; i++) noise({ t: t + i * 0.035 + Math.random() * 0.015, dur: 0.05, vol: vol * v, f0: 2600 - i * 350, f1: 500, q: 5 }); tone({ type: 'sawtooth', f0: 70, f1: 150, t, dur: 0.25, vol: 0.1 * v, filter: 600 }); };
  const whip = (t, vol = 0.4) => { noise({ t: t - 0.16, dur: 0.16, vol: vol * 0.5 * v, type: 'bandpass', f0: 600, f1: 4500, q: 2 }); noise({ t, dur: 0.07, vol: vol * v, type: 'highpass', f0: 9000, f1: 2500, q: 1 }); };
  const boom = (t, f0 = 100, vol = 0.6) => { tone({ type: 'sine', f0, f1: 25, t, dur: 1.2, vol: vol * v }); noise({ t, dur: 0.9, vol: 0.4 * v, f0: 3200, f1: 80, q: 1 }); };
  const bell = (t, n, vol = 0.1, d = 1.4) => { tone({ type: 'sine', f0: NOTE(n), t, dur: d, vol: vol * v }); tone({ type: 'triangle', f0: NOTE(n + 12), t, dur: d * 0.5, vol: vol * 0.3 * v }); };
  if (key === 'r_diken') { for (let i = 0; i < 7; i++) crack(0.24 + i * 0.09, 0.22 + i * 0.02); [57, 60, 63].forEach((n, i) => bell(0.05 + i * 0.12, n, 0.08)); boom(1.15, 95, 0.7); crack(1.15, 0.4); }
  else if (key === 'r_kirbac') { [0.25, 0.4, 0.6, 0.8, 1.0].forEach((t) => whip(t, 0.32)); noise({ t: 0.15, dur: 1.0, vol: 0.16 * v, type: 'bandpass', f0: 300, f1: 1200, q: 2 }); whip(1.28, 0.5); boom(1.3, 90, 0.75); crack(1.3, 0.35); }
  else if (key === 'r_gul') { [57, 60, 64, 69, 72].forEach((n, i) => bell(0.1 + i * 0.12, n, 0.09)); [0.6, 1.0, 1.4].forEach((t) => { tone({ type: 'sine', f0: 75, f1: 40, t, dur: 0.28, vol: 0.5 * v }); tone({ type: 'sine', f0: 60, f1: 35, t: t + 0.14, dur: 0.22, vol: 0.3 * v }); }); crack(0.3, 0.2); tone({ type: 'sawtooth', f0: 100, f1: 460, t: 1.55, dur: 0.35, vol: 0.09 * v, filter: 1600 }); boom(1.9, 105, 0.75); [76, 81, 84].forEach((n, i) => bell(1.93 + i * 0.07, n, 0.09, 1.6)); }
  else { for (let i = 0; i < 9; i++) crack(0.2 + i * 0.07, 0.18); [45, 52, 57, 60, 64, 69].forEach((n, i) => bell(0.1 + i * 0.22, n, 0.1, 2.4)); [0.9, 1.3, 1.7, 2.1].forEach((t, i) => { boom(t, 80 + i * 8, 0.35); whip(t, 0.22); }); tone({ type: 'sawtooth', f0: 70, f1: 560, t: 1.8, dur: 0.7, vol: 0.1 * v, filter: 2000 }); boom(2.5, 66, 1.0); crack(2.5, 0.45); [69, 72, 76, 81, 84].forEach((n, i) => bell(2.53 + i * 0.06, n, 0.11, 2.4)); }
}
// Gölge Elfi becerileri
function elfSound(key, v) {
  const rip = (t, vol = 0.32) => { noise({ t: t - 0.04, dur: 0.16, vol: vol * v, type: 'highpass', f0: 9000, f1: 1500, q: 1 }); for (let i = 0; i < 3; i++) noise({ t: t + i * 0.03, dur: 0.09, vol: vol * 0.7 * v, f0: 5000 - i * 900, f1: 700, q: 4 }); };
  const boom = (t, f0 = 100, vol = 0.6) => { tone({ type: 'sine', f0, f1: 25, t, dur: 1.2, vol: vol * v }); noise({ t, dur: 0.9, vol: 0.42 * v, f0: 3600, f1: 80, q: 1 }); };
  const roar = (t, d, vol = 0.2) => noise({ t, dur: d, vol: vol * v, f0: 350, f1: 3500, q: 1.5 });
  const bell = (t, n, vol = 0.1, d = 1.2) => { tone({ type: 'sine', f0: NOTE(n), t, dur: d, vol: vol * v }); tone({ type: 'sine', f0: NOTE(n + 12), t, dur: d * 0.6, vol: vol * 0.4 * v }); };
  if (key === 'g_girdap') { rip(0.12, 0.26); noise({ t: 0.2, dur: 1.3, vol: 0.32 * v, type: 'bandpass', f0: 300, f1: 2600, q: 2.5 }); tone({ type: 'sine', f0: 140, f1: 620, t: 0.25, dur: 1.2, vol: 0.09 * v }); [0.4, 0.75, 1.1].forEach((t) => rip(t, 0.2)); rip(1.48, 0.45); boom(1.5, 110, 0.65); }
  else if (key === 'g_orkide') { [0, 3, 6, 10].forEach((n, i) => bell(0.05 + i * 0.1, 64 + n, 0.08)); rip(0.58, 0.3); [0.6, 1.0, 1.4].forEach((t) => { tone({ type: 'sine', f0: 75, f1: 40, t, dur: 0.28, vol: 0.5 * v }); tone({ type: 'sine', f0: 60, f1: 35, t: t + 0.14, dur: 0.22, vol: 0.3 * v }); bell(t + 0.1, 81, 0.05, 0.6); }); tone({ type: 'sawtooth', f0: 90, f1: 480, t: 1.5, dur: 0.4, vol: 0.1 * v, filter: 1600 }); boom(1.9, 105, 0.7); rip(1.9, 0.3); }   // kalp atışı
  else if (key === 'g_infaz') { noise({ t: 0.05, dur: 0.3, vol: 0.22 * v, f0: 3000, f1: 200, q: 1.5 }); [0.4, 0.55, 0.7, 0.85, 1.0, 1.15].forEach((t, i) => { rip(t, 0.26 + i * 0.02); tone({ type: 'square', f0: 900 + i * 120, f1: 300, t, dur: 0.08, vol: 0.05 * v, filter: 3000 }); }); noise({ t: 1.28, dur: 0.26, vol: 0.34 * v, type: 'highpass', f0: 1200, f1: 6500, q: 1 }); boom(1.55, 80, 0.9); noise({ t: 1.55, dur: 0.5, vol: 0.3 * v, type: 'highpass', f0: 7000, f1: 1200, q: 1 }); }
  else { [0, 4, 7, 12].forEach((n, i) => bell(0.05 + i * 0.12, 57 + n, 0.1, 2)); [0.9, 1.1, 1.3, 1.5, 1.7, 1.9].forEach((t, i) => { boom(t, 120 - i * 6, 0.42); bell(t, 60 + i * 2, 0.09, 0.9); }); tone({ type: 'sawtooth', f0: 80, f1: 640, t: 1.9, dur: 0.6, vol: 0.1 * v, filter: 2200 }); boom(2.5, 70, 1.0); roar(2.5, 1.5, 0.3); [69, 73, 76, 81].forEach((n, i) => bell(2.52 + i * 0.05, n, 0.12, 2.2)); }
}
// Paladin savaşçı becerileri
function warriorSound(key, v) {
  const sh = (t, f1 = 8000, f2 = 1200, vol = 0.22) => noise({ t, dur: 0.16, vol: vol * v, type: 'highpass', f0: f1, f1: f2, q: 1 });
  const boom = (t, f0 = 110, vol = 0.55) => { tone({ type: 'sine', f0, f1: 26, t, dur: 1.3, vol: vol * v }); noise({ t, dur: 0.9, vol: 0.45 * v, f0: 4000, f1: 80, q: 1 }); };
  const bell = (t, n, vol = 0.1, d = 1.4) => { tone({ type: 'sine', f0: NOTE(n), t, dur: d, vol: vol * v }); tone({ type: 'sine', f0: NOTE(n + 12), t, dur: d * 0.6, vol: vol * 0.4 * v }); };
  if (key === 'f_dans') {
    for (let i = 0; i < 14; i++) sh(0.12 + i * 0.11, 9000 - i * 250, 2000, 0.16); tone({ type: 'sawtooth', f0: 260, f1: 900, t: 0.1, dur: 1.5, vol: 0.05 * v, filter: 2500 });
    [0.35, 0.7, 1.05].forEach((t, i) => { sh(t, 9000, 900, 0.3); tone({ type: 'sine', f0: 700 + i * 150, f1: 200, t, dur: 0.3, vol: 0.18 * v }); bell(t, 76 + i * 3, 0.07, 0.6); });
    boom(1.7, 120, 0.5); bell(1.7, 79, 0.14, 1.8); noise({ t: 1.7, dur: 0.8, vol: 0.3 * v, f0: 600, f1: 7000, q: 2 });
  } else if (key === 'f_ay') {
    tone({ type: 'sawtooth', f0: 80, f1: 220, t: 0.1, dur: 0.5, vol: 0.1 * v, filter: 1200 }); noise({ t: 0.1, dur: 0.5, vol: 0.18 * v, f0: 500, f1: 4000, q: 2 });
    tone({ type: 'sine', f0: 110, f1: 330, t: 0.45, dur: 0.9, vol: 0.14 * v }); tone({ type: 'triangle', f0: 220, f1: 660, t: 0.5, dur: 0.8, vol: 0.08 * v }); bell(0.6, 57, 0.12, 1.6);
    noise({ t: 1.3, dur: 0.3, vol: 0.4 * v, type: 'highpass', f0: 3000, f1: 9000, q: 1 }); tone({ type: 'sawtooth', f0: 1200, f1: 150, t: 1.3, dur: 0.25, vol: 0.14 * v, filter: 3000 });
    boom(1.52, 95, 0.7); tone({ type: 'square', f0: 62, f1: 28, t: 1.52, dur: 0.9, vol: 0.18 * v, filter: 400 }); sh(1.55, 6000, 800, 0.3);
  } else if (key === 'f_ejder') {
    tone({ type: 'sine', f0: 90, f1: 260, t: 0.05, dur: 0.6, vol: 0.2 * v }); noise({ t: 0.1, dur: 0.5, vol: 0.14 * v, f0: 400, f1: 3000, q: 2 });
    tone({ type: 'sawtooth', f0: 70, f1: 150, t: 0.5, dur: 0.6, vol: 0.2 * v, filter: 700 }); tone({ type: 'sawtooth', f0: 75, f1: 40, t: 0.55, dur: 0.55, vol: 0.12 * v, filter: 500 });   // ejder kükremesi
    noise({ t: 0.6, dur: 0.5, vol: 0.28 * v, f0: 1500, f1: 6000, q: 3 }); bell(0.6, 72, 0.08, 0.6);
    boom(1.1, 100, 0.65); bell(1.1, 67, 0.12, 1.6); bell(1.15, 79, 0.09, 1.4);
  } else if (key === 'f_idam') {
    [0, 4, 7, 12, 16].forEach((n, i) => bell(0.1 + i * 0.12, 64 + n, 0.1, 1.8)); noise({ t: 0.2, dur: 0.8, vol: 0.12 * v, f0: 500, f1: 4500, q: 2 });
    for (let i = 0; i < 20; i++) { const t = 0.4 + i * 0.05; tone({ type: 'sine', f0: NOTE(84 + (i % 5) * 2), t, dur: 0.25, vol: 0.05 * v }); }
    for (let i = 0; i < 24; i++) { const t = 1.55 + i * 0.033; sh(t, 9500, 1500, 0.18); if (i % 4 === 0) tone({ type: 'sine', f0: 200, f1: 60, t: t + 0.18, dur: 0.2, vol: 0.12 * v }); }
    boom(2.5, 90, 0.8); bell(2.5, 55, 0.16, 2.2); bell(2.52, 67, 0.12, 2.0); bell(2.55, 79, 0.1, 2.0); noise({ t: 2.5, dur: 1.2, vol: 0.35 * v, f0: 800, f1: 8000, q: 1 });
  }
}
// Uçurum İmparatoriçesi: bıçak sesleri (her beceri ayrı)
function bladeSound(key, v) {
  const sh = (t, f1 = 7000, f2 = 1500) => noise({ t, dur: 0.14, vol: 0.3 * v, type: 'highpass', f0: f1, f1: f2, q: 1 });
  if (key === 'i_darbe') { noise({ dur: 0.18, vol: 0.3 * v, f0: 6000, f1: 300, q: 1 }); sh(0.18); sh(0.3, 8000, 2500); tone({ type: 'sawtooth', f0: 300, f1: 70, t: 0.18, dur: 0.3, vol: 0.18 * v, filter: 1500 }); return true; }
  if (key === 'i_klon') { for (let i = 0; i < 3; i++) { tone({ type: 'sine', f0: 200 - i * 40, f1: 60, t: i * 0.22, dur: 0.25, vol: 0.2 * v }); sh(0.12 + i * 0.22); } noise({ t: 0.7, dur: 0.4, vol: 0.2 * v, f0: 3000, f1: 300, q: 2 }); return true; }
  if (key === 'i_hilal') { sh(0); sh(0.1, 8000, 3000); noise({ t: 0.15, dur: 0.5, vol: 0.28 * v, f0: 900, f1: 5000, q: 3 }); tone({ type: 'sawtooth', f0: 180, f1: 700, t: 0.15, dur: 0.4, vol: 0.14 * v, filter: 2500 }); return true; }
  if (key === 'i_kesis') { for (let i = 0; i < 7; i++) sh(0.08 + i * 0.17, 9000 - i * 500, 2000); tone({ type: 'sawtooth', f0: 90, f1: 60, dur: 1.2, vol: 0.12 * v, filter: 600 }); tone({ type: 'sine', f0: 140, f1: 35, t: 1.25, dur: 0.6, vol: 0.5 * v }); noise({ t: 1.25, dur: 0.6, vol: 0.4 * v, f0: 3000, f1: 200, q: 1.5 }); return true; }
  return false;
}
export function skill(sk, pos) {
  if (!ready() || !sk) return;
  const v = near(pos); if (v <= 0) return;
  if (sk.target !== 'self' && sk.target !== 'heal') play(pick('qi', 3), 0.42 * v, 0.06, sk.target === 'aoe' ? 0.85 : 1);   // Qi katmanı: asıl beceri sesinin üstüne
  if (SANAT[sk.key]) {   // Savaş Sanatları: her becerinin sesi kendi modülünde
    const k = (o) => ({ ...o, vol: (o.vol || 0.2) * v }), T = (o) => tone(k(o)), N = (o) => noise(k(o));
    SANAT[sk.key].ses({ tone: T, noise: N, sh: (t, f0 = 7000, f1 = 1500, g = 1) => N({ t, dur: 0.16, vol: 0.32 * g, type: 'highpass', f0, f1, q: 1 }), kukre: (t) => { T({ type: 'sawtooth', f0: 74, f1: 40, t, dur: 1.1, vol: 0.36, filter: 560 }); T({ type: 'sawtooth', f0: 150, f1: 270, t, dur: 0.5, vol: 0.14, filter: 1100 }); N({ t, dur: 1.0, vol: 0.28, type: 'lowpass', f0: 950, f1: 170, q: 1.2 }); },
      boom: (t, f0 = 90, g = 0.6) => { T({ type: 'sine', f0, f1: 25, t, dur: 1.2, vol: g }); N({ t, dur: 0.7, vol: g * 0.55, f0: 3000, f1: 90, q: 1 }); } }); return;
  }
  if (sk.key === 'd_firtina') { stormSound(v); return; }
  if (/^f_(dans|ay|ejder|idam)$/.test(sk.key)) { warriorSound(sk.key, v); return; }
  const es = { v_sarmasik: 'g_infaz', v_spor: 'g_hukum', v_nefes: 'g_girdap', v_kadim: 'g_hukum', y_hilal: 'g_girdap', y_iksir: 'g_girdap', y_yildiz: 'g_infaz', y_tutulma: 'g_hukum' }[sk.key];   // Orman Ecesi ve Ay Kılıççısı
  if (es) { (es[0] === 'r' ? roseSound : elfSound)(es, v); return; }
  if (/^r_(diken|kirbac|gul|bahce)$/.test(sk.key)) { roseSound(sk.key, v); return; }
  if (/^g_(girdap|orkide|infaz|hukum)$/.test(sk.key)) { elfSound(sk.key, v); return; }
  if (/^d_(yer|uclu|diz)$/.test(sk.key)) { fireSound(sk.key, v); return; }
  if (sk.key[0] === 'i' && bladeSound(sk.key, v)) return;
  if (shamanSound(sk.key, v)) return;
  if (sk.target === 'heal') { [0, 4, 7, 12].forEach((n, i) => tone({ type: 'sine', f0: NOTE(72 + n), t: i * 0.07, dur: 0.35, vol: 0.12 * v })); return; }
  if (sk.target === 'self') { tone({ type: 'triangle', f0: 220, f1: 660, dur: 0.45, vol: 0.14 * v }); noise({ dur: 0.45, vol: 0.12 * v, f0: 800, f1: 4000, q: 4 }); return; }
  if (sk.target === 'chain') { for (let i = 0; i < 3; i++) noise({ t: i * 0.06, dur: 0.1, vol: 0.3 * v, type: 'highpass', f0: 2500 }); tone({ type: 'sawtooth', f0: 900, f1: 120, dur: 0.3, vol: 0.1 * v, filter: 3000 }); return; }
  if (sk.target === 'aoe') { noise({ dur: 0.5, vol: 0.35 * v, f0: 400, f1: 3000, q: 1.5 }); tone({ type: 'sine', f0: 120, f1: 50, dur: 0.4, vol: 0.35 * v }); return; }
  if (sk.target === 'dash') { noise({ dur: 0.3, vol: 0.35 * v, f0: 5000, f1: 600, q: 1 }); tone({ type: 'sine', f0: 150, f1: 50, t: 0.15, dur: 0.25, vol: 0.4 * v }); return; }
  noise({ dur: 0.25, vol: 0.28 * v, f0: 2500, f1: 800, q: 2 });
  tone({ type: 'triangle', f0: 400, f1: 900, dur: 0.2, vol: 0.12 * v });
}
// metin taşından ejder kükremesi: derin hırıltı, yükselen çığlık, boğuk gümbürtü
export function dragonRoar(pos) {
  if (!ready()) return;
  const v = near(pos, 40); if (v <= 0) return;
  tone({ type: 'sawtooth', f0: 70, f1: 38, dur: 1.1, vol: 0.38 * v, filter: 520 });
  tone({ type: 'sawtooth', f0: 150, f1: 260, dur: 0.5, vol: 0.14 * v, filter: 1100 });
  tone({ type: 'sawtooth', f0: 260, f1: 90, t: 0.45, dur: 0.6, vol: 0.14 * v, filter: 900 });
  noise({ dur: 1.0, vol: 0.3 * v, type: 'lowpass', f0: 900, f1: 160, q: 1.2 });
  noise({ t: 0.05, dur: 0.5, vol: 0.18 * v, f0: 1800, f1: 600, q: 2 });
}
// at kişnemesi: yükselen tiz çığlık, titreyen tepe ve hırıltılı düşüş + soluk (binekli atlar dakikada bir)
export function horseNeigh(pos) {
  if (!ready()) return;
  const v = near(pos, 40); if (v <= 0) return;
  const n = ctx.currentTime, o = ctx.createOscillator(), vb = ctx.createOscillator(), vg = ctx.createGain(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
  o.type = 'sawtooth'; o.frequency.setValueAtTime(420, n); o.frequency.exponentialRampToValueAtTime(980, n + 0.35); o.frequency.setValueAtTime(980, n + 0.5); o.frequency.exponentialRampToValueAtTime(330, n + 1.25);   // çığlık yükselir, titrer, düşer
  vb.frequency.value = 26; vg.gain.setValueAtTime(0, n); vg.gain.linearRampToValueAtTime(60, n + 0.45); vg.gain.linearRampToValueAtTime(12, n + 1.2);   // tepede titreme (kişneme)
  vb.connect(vg); vg.connect(o.frequency);
  fl.type = 'bandpass'; fl.Q.value = 2.2; fl.frequency.setValueAtTime(1100, n); fl.frequency.linearRampToValueAtTime(1900, n + 0.4); fl.frequency.linearRampToValueAtTime(800, n + 1.25);
  env(g, n, 0.06, 0.34 * v, 1.3);
  o.connect(fl); fl.connect(g); g.connect(master);
  o.start(n); vb.start(n); o.stop(n + 1.4); vb.stop(n + 1.4);
  noise({ t: 0.0, dur: 0.45, vol: 0.12 * v, f0: 2600, f1: 1400, q: 1.5 });
  noise({ t: 1.15, dur: 0.4, vol: 0.1 * v, type: 'lowpass', f0: 700, f1: 200, q: 1 });   // sonda burun soluğu
}
// seviye atlama: kısa zafer melodisi
export function levelUp() {
  if (!ready()) return;
  const seq = [[60, 0], [64, 0.1], [67, 0.2], [72, 0.3], [76, 0.42], [79, 0.54]];
  for (const [n, t] of seq) {
    tone({ type: 'triangle', f0: NOTE(n), t, dur: 0.35, vol: 0.2 });
    tone({ type: 'square', f0: NOTE(n + 12), t, dur: 0.18, vol: 0.04, filter: 3000 });
  }
  [72, 76, 79, 84].forEach((n) => tone({ type: 'sine', f0: NOTE(n), t: 0.7, dur: 1.1, vol: 0.1, a: 0.02 }));
  noise({ t: 0.7, dur: 1.0, vol: 0.08, type: 'highpass', f0: 6000 });
}
// efsun: parıltı
export function enchant() {
  if (!ready()) return;
  [84, 88, 91, 96, 91, 96].forEach((n, i) => tone({ type: 'sine', f0: NOTE(n), t: i * 0.06, dur: 0.25, vol: 0.1 }));
}
// balık oltaya geldi: suya düşen damla
export function fishBite() {
  if (!ready()) return;
  tone({ type: 'sine', f0: 900, f1: 250, dur: 0.18, vol: 0.3 });
  noise({ dur: 0.15, vol: 0.15, type: 'lowpass', f0: 1200 });
}
// arayüz tıklaması (satın alma vb.)
export function click() {
  if (!ready()) return;
  tone({ type: 'triangle', f0: 1100, dur: 0.05, vol: 0.08 });
}
