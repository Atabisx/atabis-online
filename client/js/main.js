// Ekran akışı: giriş/kayıt → karakter seçimi/oluşturma → oyun
import { ready, startGame, modelLoaded, lobbyMode, lobbyShowChar, lobbyLineup, lobbyOnLayout, lobbyRotate, lobbyReplay, lobbySkill, loginHero } from './game.js';
import './install.js';
import { initLogin } from './loginfx.js';
import { loadingShow, loadingHide } from './loading.js';
import { initPredl } from './predl.js';

const $ = (id) => document.getElementById(id);
const screens = ['authScreen', 'charScreen', 'createScreen'];
const login = initLogin();
initPredl();   // ilk açılışta oyun dosyalarını indirme ekranı (bir kez; Sonra denirse 3 gün sormaz)
let heroAsked = false;
function show(id) {
  for (const s of screens) $(s).classList.toggle('show', s === id);
  document.body.classList.toggle('ingame', id === null);
  login.active(id === 'authScreen');
  // arkadaki 3D sahne: girişte kamera döner, seçim ve oluşturmada karakter sunakta
  if (id === 'authScreen') { lobbyMode('login'); if (!heroAsked) { heroAsked = true; loginHero().then((c) => { if (c) login.setHero(c); heroAsked = !!c; }); } }
  else if (id === 'charScreen' || id === 'createScreen') lobbyMode('select');
}
// boş alana sürükleyince karakter döner, dokununca gösteriyi tekrarlar
for (const id of ['charScreen', 'createScreen']) {
  const el = $(id); let drag = null, moved = 0;
  el.addEventListener('pointerdown', (e) => { if (e.target !== el) return; drag = e.clientX; moved = 0; });
  el.addEventListener('pointermove', (e) => { if (drag == null) return; lobbyRotate(e.clientX - drag); moved += Math.abs(e.clientX - drag); drag = e.clientX; });
  const end = () => { if (drag != null && moved < 6) lobbyReplay(); drag = null; };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', () => { drag = null; });
  el.style.touchAction = 'none';
}

// ---------- sunucu istekleri ----------
let token = null;
try { token = localStorage.getItem('atabis_token'); } catch (e) { /* yok */ }
function setToken(t) {
  token = t;
  try { t ? localStorage.setItem('atabis_token', t) : localStorage.removeItem('atabis_token'); } catch (e) { /* yok */ }
}
async function api(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && url !== '/api/login') { setToken(null); show('authScreen'); }
  if (!res.ok) throw new Error(data.error || 'Bir hata oluştu.');
  return data;
}

// ---------- giriş / kayıt ----------
let registerMode = false;
function setMode(reg) {
  registerMode = reg;
  $('tabLogin').classList.toggle('on', !reg);
  $('tabRegister').classList.toggle('on', reg);
  $('password2wrap').style.display = reg ? 'flex' : 'none';
  $('password').autocomplete = reg ? 'new-password' : 'current-password';
  $('authBtn').textContent = reg ? 'Hesap oluştur' : 'Giriş yap';
  $('authMsg').textContent = '';
}
$('tabLogin').addEventListener('click', () => setMode(false));
$('tabRegister').addEventListener('click', () => setMode(true));
// beni hatırla: yalnızca kullanıcı adı saklanır (şifre asla)
try { const u = localStorage.getItem('atabis_user'); if (u) $('username').value = u; if (localStorage.getItem('atabis_remember') === '0') $('remember').checked = false; } catch (e) { /* yok */ }
$('authForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = $('username').value.trim(), password = $('password').value;
  if (registerMode && password !== $('password2').value) { $('authMsg').textContent = 'Şifreler aynı değil.'; return; }
  $('authBtn').disabled = true;
  $('authMsg').textContent = '';
  try {
    const data = await api('POST', registerMode ? '/api/register' : '/api/login', { username, password });
    setToken(data.token);
    try { if ($('remember').checked) { localStorage.setItem('atabis_user', username); localStorage.removeItem('atabis_remember'); } else { localStorage.removeItem('atabis_user'); localStorage.setItem('atabis_remember', '0'); } } catch (e) { /* yok */ }
    $('password').value = $('password2').value = '';
    await login.cinematic();
    await openCharacters();
  } catch (err) {
    $('authMsg').textContent = err.message;
    login.reset();
  } finally { $('authBtn').disabled = false; }
});

// ---------- karakter seçimi ----------
let CLASSES = {};
let characters = [];
let selectedChar = null;
const classesReady = fetch('/shared/classes.json', { cache: 'no-cache' }).then((r) => r.json()).then((j) => { CLASSES = j; });
let SKILLS = {};
const skillsReady = fetch('/shared/skills.json', { cache: 'no-cache' }).then((r) => r.json()).then((j) => { SKILLS = j; }).catch(() => {});
const portre = (k) => `img/portre/${k}.webp`;

async function openCharacters() {
  await classesReady;
  const data = await api('GET', '/api/characters');
  characters = data.characters;
  $('accountName').textContent = `Hesap: ${data.username}`;
  if (!characters.find((c) => c.id === selectedChar)) selectedChar = characters[0] ? characters[0].id : null;
  show('charScreen');
  renderCharacters();
}
function renderCharacters() {
  const list = $('charList');
  list.innerHTML = '';
  for (const c of characters) {
    const b = document.createElement('button');
    b.className = 'charcard' + (c.id === selectedChar ? ' sel' : '');
    const cl = CLASSES[c.skin || c.class] || {};
    b.innerHTML = `<i class="cico" style="background:url(${portre(c.skin || c.class)}) center/cover, radial-gradient(circle at 40% 30%, #fff8, ${cl.color || '#888'} 60%)"><em></em></i><span class="ctext"><b></b><span></span></span>`;
    b.querySelector('.cico em').textContent = String(c.level);
    b.querySelector('b').textContent = c.name;
    b.querySelector('.ctext span').textContent = `${cl.name || c.class} · Sv. ${c.level}`;
    b.addEventListener('click', () => { selectedChar = c.id; renderCharacters(); });
    b.addEventListener('dblclick', () => { selectedChar = c.id; enterGame(); });
    list.appendChild(b);
  }
  if (characters.length < 4) {
    const n = document.createElement('button');
    n.className = 'charcard new';
    n.textContent = '+ Yeni karakter';
    n.addEventListener('click', openCreate);
    list.appendChild(n);
  }
  $('playBtn').disabled = !selectedChar;
  $('deleteBtn').disabled = !selectedChar;
  const c = characters.find((x) => x.id === selectedChar);
  $('selName').textContent = c ? c.name : '';
  $('selSub').textContent = c ? `${(CLASSES[c.skin || c.class] || {}).name || c.class} · Seviye ${c.level}` : '';
  lobbyLineup(characters, selectedChar);
  renderInfo(c || null);
  $('newCharBtn').style.display = characters.length < 4 ? '' : 'none';
  $('charMsg').textContent = characters.length ? '' : 'Henüz karakterin yok. Yeni bir karakter oluştur.';
}
// ---- sağ bilgi paneli ve sahnedeki isim levhaları ----
const STAT_MAX = { atk: 1.2, def: 7, spd: 1.2, hp: 230, mp: 150 };
function renderInfo(c) {
  const box = $('charInfo'); box.classList.toggle('empty', !c);
  if (!c) { $('ciClass').textContent = 'KAHRAMAN SEÇ'; $('ciName').textContent = ''; $('ciLv').textContent = '-'; $('ciDesc').textContent = 'Yeni bir karakter oluştur ya da bir kahramanı seç.'; for (const k of ['Atk', 'Def', 'Spd', 'Hp', 'Mp']) { $('ci' + k).style.width = '0'; $('ci' + k + 'V').textContent = ''; } return; }
  const cl = CLASSES[c.skin || c.class] || {};
  const v = { atk: cl.atk || 1, def: cl.def || 0, spd: cl.speed || 1, hp: cl.hp || 0, mp: cl.mp || 0 };
  $('ciClass').textContent = (cl.name || c.class).toUpperCase(); $('ciName').textContent = c.name; $('ciLv').textContent = c.level;
  $('ciDesc').textContent = cl.desc || '';
  box.style.setProperty('--cc', cl.color || '#c0392b');
  const set = (k, val, txt) => { $('ci' + k).style.width = Math.min(100, (val / STAT_MAX[k.toLowerCase()]) * 100) + '%'; $('ci' + k + 'V').textContent = txt; };
  set('Atk', v.atk, '%' + Math.round(v.atk * 100)); set('Def', v.def, v.def); set('Spd', v.spd, '%' + Math.round(v.spd * 100)); set('Hp', v.hp, v.hp); set('Mp', v.mp, v.mp);
}
const lineupEl = $('lineup'), plates = new Map();
lobbyOnLayout((list) => {
  const seen = new Set();
  let gap = 170; for (let i = 1; i < list.length; i++) gap = Math.min(gap, Math.abs(list[i].x - list[i - 1].x) || gap);
  const pw = Math.max(58, Math.min(170, gap * 0.94));
  for (const it of list) {
    seen.add(it.id);
    let el = plates.get(it.id);
    if (!el) {
      el = document.createElement('div'); el.className = 'lslot' + (it.id === 'new' ? ' new' : '');
      el.innerHTML = '<button class="hit" tabindex="-1" aria-hidden="true"></button><button class="plate"><b></b><small></small></button>';
      const pick = () => { if (it.id === 'new') openCreate(); else { selectedChar = it.id; renderCharacters(); } };
      el.querySelector('.hit').addEventListener('click', pick); el.querySelector('.plate').addEventListener('click', pick);
      el.querySelector('.plate').addEventListener('dblclick', () => { if (it.id !== 'new') { selectedChar = it.id; enterGame(); } });
      el._id = it.id; lineupEl.appendChild(el); plates.set(it.id, el);
    }
    const c = it.id === 'new' ? null : characters.find((x) => x.id === it.id);
    if (c && el._k !== c.name + c.level + c.class) { el._k = c.name + c.level + c.class; el.querySelector('b').textContent = c.name; el.querySelector('small').textContent = `${(CLASSES[c.skin || c.class] || {}).name || c.class} · Sv. ${c.level}`; }
    if (!c && !el._k) { el._k = 'n'; el.querySelector('b').textContent = '+ Yeni karakter'; el.querySelector('small').textContent = 'Kahramanını oluştur'; }
    el.classList.toggle('sel', it.id === selectedChar);
    const h = Math.max(60, it.bottom - it.top);
    el.style.cssText = `left:${it.x.toFixed(1)}px;top:${it.top.toFixed(1)}px;height:${h.toFixed(1)}px;width:${pw.toFixed(0)}px`;
  }
  for (const [id, el] of plates) if (!seen.has(id)) { el.remove(); plates.delete(id); }
});
$('newCharBtn').addEventListener('click', () => openCreate());
$('playBtn').addEventListener('click', () => enterGame());
let deleteArmed = false;
$('deleteBtn').addEventListener('click', async () => {
  const c = characters.find((x) => x.id === selectedChar); if (!c) return;
  if (!deleteArmed) {
    deleteArmed = true;
    $('deleteBtn').textContent = 'Emin misin? Tekrar bas';
    setTimeout(() => { deleteArmed = false; $('deleteBtn').textContent = 'Sil'; }, 4000);
    return;
  }
  deleteArmed = false;
  $('deleteBtn').textContent = 'Sil';
  try { await api('DELETE', `/api/characters/${c.id}`); selectedChar = null; await openCharacters(); }
  catch (err) { $('charMsg').textContent = err.message; }
});
$('logoutBtn').addEventListener('click', async () => {
  await api('POST', '/api/logout').catch(() => {});
  setToken(null);
  show('authScreen');
});

// ---------- karakter oluşturma ----------
let chosenClass = 'gok_muhafizi';
const EMPIRES = { 1: { name: 'Kızıl Ejder', color: '#e0453a' }, 2: { name: 'Altın Kartal', color: '#e8b54a' }, 3: { name: 'Gök Kurt', color: '#3d8fe0' } };
let chosenEmpire = 1 + Math.floor(Math.random() * 3);
const ROL = { savasci: 'Şövalye • Ağır kılıç', ninja: 'Suikastçı • Hançer', imparatorice: 'Büyücü • Çift bıçak ve asa', daelithra: 'Şeytan soyu • Çift kılıç', paladin: 'Kutsal savaşçı • Kılıç', diken_kralice: 'Büyücü • Yıldırım asası', elf_golge: 'Elf • Çift hançer', nurcan: 'Lanetli • Gül ve diken', orman_ecesi: 'Fırtına savaşçısı • Şimşek kılıcı', ay_buyucusu: 'Gece savaşçısı • Ay kılıcı', gok_muhafizi: 'Kılıç ustası • Uçan kılıçlar', alev_lordu: 'Alev efendisi • İkiz alev', ak_ejder: 'Ejder hükümdarı • Buz ve ejder' };
const YENI = new Set(['gok_muhafizi', 'alev_lordu', 'ak_ejder']);
let builtList = false;
function openCreate() {
  const list = $('classList');
  if (CLASSES[chosenClass] && CLASSES[chosenClass].retired) chosenClass = 'savasci';
  if (!builtList) {   // kartlar bir kez kurulur: seçimde liste başa sarmaz
    builtList = true;
    for (const [key, c] of Object.entries(CLASSES).sort((a, b) => YENI.has(b[0]) - YENI.has(a[0]))) {   // yeniler başta
      if (c.retired) continue;      // kaldırılan sınıf (Avcı) yeni karakterde seçilemez
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'cs-card'; b.dataset.k = key; b.style.setProperty('--cc', c.color);
      b.innerHTML = `<img src="${portre(key)}" alt="" width="64" height="64"><span><b></b><small></small></span>${YENI.has(key) ? '<i>YENİ</i>' : ''}`;
      b.querySelector('b').textContent = c.name; b.querySelector('small').textContent = ROL[key] || '';
      b.addEventListener('click', () => { chosenClass = key; openCreate(); });
      list.appendChild(b);
    }
  }
  for (const b of list.children) { const on = b.dataset.k === chosenClass; b.classList.toggle('sel', on); b.setAttribute('aria-pressed', on); }
  const el = $('empireList'); el.innerHTML = '';
  for (const [k, e] of Object.entries(EMPIRES)) {
    const b = document.createElement('button'); b.type = 'button';
    b.className = Number(k) === chosenEmpire ? 'sel' : ''; b.style.color = e.color;
    b.innerHTML = `<i style="background:${e.color}"></i><span style="color:#f4f1e8"></span>`;
    b.querySelector('span').textContent = e.name;
    b.addEventListener('click', () => { chosenEmpire = Number(k); openCreate(); });
    el.appendChild(b);
  }
  const cl = CLASSES[chosenClass] || {};
  $('classdesc').textContent = cl.desc || '';
  $('newClassName').textContent = cl.name || '';
  $('newClassSub').textContent = ROL[chosenClass] || '';
  document.querySelector('#createScreen .cs-right').style.setProperty('--cc', cl.color || '#e8b54a');
  $('classBars').innerHTML = [['Saldırı', (cl.atk || 1) / STAT_MAX.atk], ['Savunma', (cl.def || 0) / STAT_MAX.def], ['Can', (cl.hp || 0) / STAT_MAX.hp], ['Mana', (cl.mp || 0) / STAT_MAX.mp]].map(([n, v]) => `<span>${n}<em><u style="width:${Math.min(100, v * 100).toFixed(0)}%"></u></em></span>`).join('');
  const sb = $('classSkills'); sb.innerHTML = '';
  const key0 = chosenClass; skillsReady.then(() => {
    if (key0 !== chosenClass) return; sb.innerHTML = '';
    (SKILLS[chosenClass] || SKILLS[cl.base] || []).forEach((sk, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'cs-skill';
      b.innerHTML = `<img src="img/beceri/${sk.key}.webp" alt="" width="52" height="52"><span><b></b><small></small></span>`;
      b.querySelector('b').textContent = sk.name; b.querySelector('small').textContent = sk.desc;
      b.addEventListener('click', () => { for (const o of sb.children) o.classList.toggle('on', o === b); lobbySkill(i); });
      sb.appendChild(b);
    });
  });
  $('createMsg').textContent = '';
  show('createScreen');
  // seçilen sınıf sunakta başlangıç eşyalarıyla görünür
  lobbyShowChar({ id: 'yeni', class: (CLASSES[chosenClass] || {}).base || chosenClass, skin: (CLASSES[chosenClass] || {}).base ? chosenClass : null, level: 70, equip: { weapon: { key: ((CLASSES[chosenClass] || {}).base || chosenClass) === 'saman' ? (chosenClass === 'diken_kralice' ? 'diken_asa' : 'staff9') : ['elf_golge', 'ninja'].includes(chosenClass) ? 'excalibur' : chosenClass === 'ay_buyucusu' ? 'hilal_asa' : chosenClass === 'orman_ecesi' ? 'menekse_asa' : chosenClass === 'nurcan' ? 'nurcan_kilic' : chosenClass === 'gok_muhafizi' ? 'gok_kilic' : chosenClass === 'alev_lordu' ? 'ikizalev_kilic' : chosenClass === 'ak_ejder' ? 'akejder_kilic' : 'sword9' }, armor: { key: 'zirh_dikengolge' }, helmet: { key: 'helmet9' }, shield: { key: 'shield9' } } });
}
$('createBack').addEventListener('click', () => { show('charScreen'); renderCharacters(); });
$('createForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const data = await api('POST', '/api/characters', { name: $('charName').value.trim(), cls: chosenClass, empire: chosenEmpire });
    $('charName').value = '';
    selectedChar = data.character.id;
    await openCharacters();
  } catch (err) { $('createMsg').textContent = err.message; }
});

// ---------- oyuna giriş ----------
let started = false;
async function enterGame() {
  if (!selectedChar || started) return;
  $('playBtn').disabled = true;
  $('charMsg').textContent = 'Oyun yükleniyor…';
  loadingShow();
  await ready;
  if (!modelLoaded()) console.warn('Karakter modeli yüklenemedi; basit karakter kullanılacak.');
  const socket = io(window.ORZA_API || undefined, { auth: { token, characterId: selectedChar }, reconnection: true });   // uygulamada: gerçek sunucu adresi
  socket.on('connect_error', (err) => {
    $('charMsg').textContent = err.message === 'auth' ? 'Oturum süresi doldu, tekrar giriş yap.' : 'Sunucuya bağlanılamadı.';
    $('playBtn').disabled = false;
    loadingHide();
    socket.close();
    if (err.message === 'auth') { setToken(null); show('authScreen'); }
  });
  startGame(socket, {
    onWelcome: () => {
      started = true;
      show(null);
      loadingHide();
      if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
    },
    onKicked: (msg) => { alert(msg); location.reload(); },
  });
}

// ---------- açılış ----------
(async () => {
  if (token) {
    try { await openCharacters(); return; } catch (e) { /* oturum geçersiz */ }
  }
  setMode(false);
  show('authScreen');
})();
