// Ekran akışı: giriş/kayıt → karakter seçimi/oluşturma → oyun
import { ready, startGame, modelLoaded, lobbyMode, lobbyShowChar, lobbyLineup, lobbyOnLayout, lobbyRotate, lobbyReplay, loginHero } from './game.js';
import './install.js';
import { initLogin } from './loginfx.js';
import { loadingShow, loadingHide } from './loading.js';

const $ = (id) => document.getElementById(id);
const screens = ['authScreen', 'charScreen', 'createScreen'];
const login = initLogin();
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
const EMPIRES_CS = { 1: { name: 'Kızıl Ejder' }, 2: { name: 'Altın Kartal' }, 3: { name: 'Gök Kurt' } };
const classesReady = fetch('/shared/classes.json').then((r) => r.json()).then((j) => { CLASSES = j; });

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
    const cl = CLASSES[c.class] || {};
    b.innerHTML = '<i class="cport"></i><span class="ctext"><small></small><b></b><em></em></span><i class="cemb"></i>';
    b.querySelector('.cport').style.background = `radial-gradient(circle at 40% 25%, #fff6, ${cl.color || '#888'} 70%)`;
    b.querySelector('.cport').textContent = (CLS_INI[c.class] || (cl.name || '?')[0]);
    b.querySelector('.cemb').style.background = `radial-gradient(circle at 40% 30%, #fff8, ${cl.color || '#888'} 60%)`;
    b.querySelector('small').textContent = `Lv.${c.level} ${cl.name || c.class}`;
    b.querySelector('b').textContent = c.name;
    const em = EMPIRES_CS[c.empire]; b.querySelector('em').textContent = em ? em.name : '';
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
  $('selSub').textContent = c ? `${(CLASSES[c.class] || {}).name || c.class} · Seviye ${c.level}` : '';
  lobbyLineup(characters, selectedChar);
  renderInfo(c || null);
  renderClassNav(c || null);
  $('charCount').textContent = `Karakter Sayısı: ${characters.length} / 4`;
  $('newCharBtn').style.display = characters.length < 4 ? '' : 'none';
  $('charMsg').textContent = characters.length ? '' : 'Henüz karakterin yok. Yeni bir karakter oluştur.';
}
// ---- sol sınıf listesi (karakter seçim ekranı) ----
const CLS_INI = { savasci: 'Ş', ninja: 'S', sura: 'L', saman: 'B', okcu: 'E', elf: 'S' };
function renderClassNav(sel) {
  const nav = $('classNav'); nav.innerHTML = '';
  for (const [k, cl] of Object.entries(CLASSES)) {
    const have = characters.filter((x) => x.class === k);
    const b = document.createElement('button');
    b.className = 'csn' + (sel && sel.class === k ? ' sel' : '') + (have.length ? '' : ' none');
    b.innerHTML = '<i></i><span></span>';
    const i = b.querySelector('i'); i.textContent = CLS_INI[k] || cl.name[0];
    i.style.background = `radial-gradient(circle at 40% 30%, #fff9, ${cl.color || '#888'} 62%)`;
    b.querySelector('span').textContent = cl.name;
    b.addEventListener('click', () => { if (have.length) { const cur = have.findIndex((x) => x.id === selectedChar); selectedChar = have[(cur + 1) % have.length].id; renderCharacters(); } else openCreate(); });
    nav.appendChild(b);
  }
}
// ---- sağ bilgi paneli ve sahnedeki isim levhaları ----
const STAT_MAX = { atk: 1.2, def: 7, spd: 1.2, hp: 230, mp: 150 };
function renderInfo(c) {
  const box = $('charInfo'); box.classList.toggle('empty', !c);
  if (!c) { $('ciClass').textContent = 'KAHRAMAN SEÇ'; $('ciName').textContent = ''; $('ciLv').textContent = '-'; $('ciDesc').textContent = 'Yeni bir karakter oluştur ya da bir kahramanı seç.'; for (const k of ['Atk', 'Def', 'Spd', 'Hp', 'Mp']) { $('ci' + k).style.width = '0'; $('ci' + k + 'V').textContent = ''; } return; }
  const cl = CLASSES[c.class] || {};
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
    if (c && el._k !== c.name + c.level + c.class) { el._k = c.name + c.level + c.class; el.querySelector('b').textContent = c.name; el.querySelector('small').textContent = `${(CLASSES[c.class] || {}).name || c.class} · Sv. ${c.level}`; }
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
    deleteArmed = true; $('deleteBtn').classList.add('armed');
    $('deleteBtn').textContent = 'Emin misin? Tekrar bas';
    setTimeout(() => { deleteArmed = false; $('deleteBtn').classList.remove('armed'); $('deleteBtn').textContent = 'Sil'; }, 4000);
    return;
  }
  deleteArmed = false; $('deleteBtn').classList.remove('armed');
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
let chosenClass = 'savasci';
const EMPIRES = { 1: { name: 'Kızıl Ejder', color: '#e0453a' }, 2: { name: 'Altın Kartal', color: '#e8b54a' }, 3: { name: 'Gök Kurt', color: '#3d8fe0' } };
let chosenEmpire = 1 + Math.floor(Math.random() * 3);
function openCreate() {
  const list = $('classList');
  list.innerHTML = '';
  if (CLASSES[chosenClass] && CLASSES[chosenClass].retired) chosenClass = 'savasci';
  for (const [key, c] of Object.entries(CLASSES)) {
    if (c.retired) continue;      // kaldırılan sınıf (Avcı) yeni karakterde seçilemez
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'classbtn' + (key === chosenClass ? ' sel' : '');
    b.innerHTML = `<i style="background:${c.color}"></i><b></b>`;
    b.querySelector('b').textContent = c.name;
    b.addEventListener('click', () => { chosenClass = key; openCreate(); });
    list.appendChild(b);
  }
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
  $('newClassSub').textContent = 'Yeni karakter · Seviye 1';
  $('createMsg').textContent = '';
  show('createScreen');
  // seçilen sınıf sunakta başlangıç eşyalarıyla görünür
  lobbyShowChar({ id: 'yeni', class: chosenClass, level: 70, equip: { weapon: { key: chosenClass === 'saman' ? 'staff9' : 'sword9' }, armor: { key: 'armor9' }, helmet: { key: 'helmet9' }, shield: { key: 'shield9' } } });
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
  const socket = io({ auth: { token, characterId: selectedChar }, reconnection: true });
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
