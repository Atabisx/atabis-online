// ATABİS ONLINE – 3D istemci (Three.js)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { mat, esc } from './util.js';
import { buildAmbient } from './world/ambient.js';
import { ensureMapAssets } from './mapdl.js';
import { makeSlamRig, slamAnimate } from './entities/slam.js';
import { fitMask, MASK_FIT } from './entities/mask.js';
import { streamFocus, moodFor, horizonFar, themeOf, loadMap, updateMap, setMapQuality, colliders, circles, BOUNDS, groundH, blockedAt, hasGround, setGroundEnabled } from './world/map.js';
import { buildMob } from './entities/mobs.js';
import { buildArmorParts } from './entities/armorparts.js';
import { soyMaske, soyGeo } from './entities/soy.js';
import { itemModel, ITEM_MODELS, attachMountModel, MOUNT, MOUNTS, WORN, loadWorn, loadModel } from './entities/models.js';
import { buildOutfit, undersuitColor } from './entities/outfits.js';
import { createTrail } from './weapon-trail.js';
import { retargetClips, correctFrame, liftHead } from './entities/retarget.js';
import * as sfx from './audio.js';
import * as fx from './fx.js';
import { SANAT, sanatHareket, sanatHazirla, sanatIsik } from './beceri/index.js';
import { ikiElle } from './entities/ikiel.js';
import { sirtOnce, sirtGuncelle, savasta } from './entities/sirt.js';
import { initKardan } from './kardan.js';
import { initMeteor } from './meteor.js';
import { startStoneDeath } from './stonedeath.js';
import * as icons from './icons.js';
import { buildStage, updateStage, setPlaza, floorTexture } from './lobby.js';
import * as social from './social.js';
import * as settings from './settings.js';
import { buildWings, buildPet, buildCloudMount } from './entities/cosmetics.js';
import { spawnChickens } from './entities/chickens.js';
import { relicMesh, KIND_OF as RELIC_KIND, DEFAULT_TIER as RELIC_TIER } from './world/relics.js';

let FACE_OFFSET = Math.PI;     // model yüklenince otomatik hesaplanır
// ---------- uyarlanabilir çözünürlük (FPS'e göre) ----------
let baseRatio = Math.min(window.devicePixelRatio, 1.75), resScale = 1, fpsAcc = 0, fpsN = 0, fpsCool = 0;
function applyRatio() { renderer.setPixelRatio(Math.max(0.6, baseRatio * resScale)); renderer.setSize(window.innerWidth, window.innerHeight); }
function adaptRes(rawDt) {
  if (document.hidden || rawDt > 0.5) return;            // sekme arka planda / takılma: ölçme
  fpsAcc += rawDt; fpsN++;
  if (fpsAcc < 2) return;                                // 2 saniyede bir karar ver
  const fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0;
  if (fpsCool > 0) { fpsCool--; return; }
  if (fps < 28 && resScale > 0.6) { resScale = Math.max(0.6, resScale - 0.15); applyRatio(); fpsCool = 1; }
  else if (fps > 56 && resScale < 1) { resScale = Math.min(1, resScale + 0.1); applyRatio(); fpsCool = 2; }
}
const SPEED = 6;               // metre / saniye
const ATTACK_RANGE = 4.4;

// ---------- sahne ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));   // telefonda daha keskin görüntü
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
// sinematik renk: parlak yerler patlamaz, karakterlerin yüzleri ve zırhları daha canlı görünür
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
document.body.prepend(renderer.domElement);
const MAX_ANISO = renderer.capabilities.getMaxAnisotropy();

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.5, 220);
fx.initFx(scene, camera, renderer);
fx.setGround(groundH);   // model haritalarında efektler zemine otursun

const hemi = new THREE.HemisphereLight('#dfefff', '#4a6a35', 0.9);
scene.add(hemi);
// ortam yansıması: metal zırhlar, silahlar ve deri gerçekçi parlar (dış bağımlılık yok: küçük bir ışık kubbesinden üretilir)
(() => {
  const es = new THREE.Scene();
  const geo = new THREE.SphereGeometry(10, 32, 16), col = [], c = new THREE.Color();
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / 10;
    if (y > 0) c.set('#cfe4ff').lerp(new THREE.Color('#fff4e0'), Math.max(0, 1 - y * 2.2)); else c.set('#6a5a44').lerp(new THREE.Color('#2a2620'), -y);
    col.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  es.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: THREE.BackSide, vertexColors: true })));
  const panel = (w, h, color, k, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); es.add(m); };
  panel(6, 4, '#fff6ea', 5, 3, 6, 5);     // önden-yukarıdan yumuşak ışık kutusu
  panel(3, 6, '#9fc8ff', 3, -6, 3, -4);   // arkadan soğuk kenar ışığı
  panel(8, 2, '#ffd9a0', 1.6, 0, 1, -8);  // ufukta sıcak yansıma
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(es, 0.03).texture;
  scene.environmentIntensity = 0.55;
  pm.dispose();
})();
const sun = new THREE.DirectionalLight('#fff3dc', 2.0);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -24; sun.shadow.camera.right = 24;
sun.shadow.camera.top = 24; sun.shadow.camera.bottom = -24;
sun.shadow.camera.near = 1; sun.shadow.camera.far = 90;
scene.add(sun, sun.target);
// yüz ışığı: kamera tarafından karaktere vurur, gölge yapmaz — yüzler ve zırh önleri karanlıkta kalmaz
const faceLight = new THREE.DirectionalLight('#fff4e6', 0.85);
scene.add(faceLight, faceLight.target);

// harita verisi (sunucuyla aynı dosya)
let MAPS = [];
let SKILLS = {};
let currentMap = null, mapInfo = { portals: [], npcs: [] };
let kaleLabel = null, kaleArm = true;   // Gölge Kalesi'nin mor dairesi: üstündeki yazı ve girince bir kez zindana ışınlama
function kaleDaire(x, z) {
  const g = currentMap && currentMap.zindanGiris; if (!g) return;
  const d = Math.hypot(x - g[0], z - g[1]);
  if (d < 2.6 && kaleArm) { kaleArm = false; socket.emit('dungeonEnter'); } else if (d > 5) kaleArm = true;
}


// ---------- yazılar (isim, can barı) ----------
const labelsEl = document.getElementById('labels');
function makeLabel(text, color, withHp) {
  const el = document.createElement('div');
  el.className = 'label';
  el.style.color = color;
  const tn = document.createTextNode(text);
  el.appendChild(tn);
  let hp = null;
  if (withHp) {
    const wrap = document.createElement('div'); wrap.className = 'hp';
    hp = document.createElement('div'); hp.style.width = '100%';
    wrap.appendChild(hp); el.appendChild(wrap);
  }
  labelsEl.appendChild(el);
  return { el, hp, tn };
}
const tmpV = new THREE.Vector3();
// oyuncunun yazdığı mesaj başının üstünde balon olarak birkaç saniye görünür (yalnızca herkese açık sohbet)
function chatBubble(id, text, gm) {
  const o = id && players[id]; if (!o || !o.label || !text) return;
  if (o.bubble) { o.bubble.remove(); clearTimeout(o.bubbleT); }
  const b = document.createElement('div'); b.className = 'cbub' + (gm ? ' gm' : ''); b.textContent = String(text).slice(0, 80);
  o.label.el.appendChild(b); o.bubble = b;
  o.bubbleT = setTimeout(() => { b.remove(); if (o.bubble === b) o.bubble = null; }, 4000 + Math.min(3000, text.length * 60));
}
function placeLabel(label, x, y, z) {
  tmpV.set(x, y, z).project(camera);
  if (tmpV.z > 1) { label.el.style.display = 'none'; return; }
  label.el.style.display = '';
  const sx = (tmpV.x * 0.5 + 0.5) * window.innerWidth;
  const sy = (-tmpV.y * 0.5 + 0.5) * window.innerHeight;
  label.el.style.transform = `translate(${sx}px, ${sy}px) translate(-50%, -100%)`;
}
// 12500 -> 12.5k, 1250000 -> 1.25M
function fmtK(n) {
  n = Math.round(n);
  if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 1 : 2).replace(/\.?0+$/, '') + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(n >= 1e5 ? 0 : 1).replace(/\.0$/, '') + 'k';
  return String(n);
}
// kendi vuruşların: son vuruş ve 6 sn içindeki toplam ekranın üstünde
const dmgMeter = { el: null, total: 0, hits: 0, last: 0, at: 0, timer: null };
function meterHit(dmg, crit) {
  if (!dmgMeter.el) {
    const el = document.createElement('div'); el.id = 'dmgMeter';
    el.innerHTML = '<div class="dmLast"></div><div class="dmSum"></div>';
    document.getElementById('hud').appendChild(el); dmgMeter.el = el;
  }
  const now = performance.now();
  if (now - dmgMeter.at > 6000) { dmgMeter.total = 0; dmgMeter.hits = 0; }
  dmgMeter.total += dmg; dmgMeter.hits++; dmgMeter.at = now;
  const el = dmgMeter.el;
  el.querySelector('.dmLast').textContent = (crit ? 'KRİTİK ' : '') + fmtK(dmg);
  el.querySelector('.dmSum').textContent = `Toplam ${fmtK(dmgMeter.total)} · ${dmgMeter.hits} vuruş`;
  el.classList.toggle('crit', !!crit);
  el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop', 'show');
  clearTimeout(dmgMeter.timer);
  dmgMeter.timer = setTimeout(() => el.classList.remove('show'), 6000);
}
function floatText(text, x, y, z, crit) {
  tmpV.set(x, y + groundH(x, z), z).project(camera);
  const el = document.createElement('div');
  el.className = 'dmg' + (crit ? ' crit' : '');
  el.textContent = text;
  const sx = (tmpV.x * 0.5 + 0.5) * window.innerWidth + (Math.random() - 0.5) * 50;
  const sy = (-tmpV.y * 0.5 + 0.5) * window.innerHeight;
  el.style.transform = `translate(${sx}px, ${sy}px)`;
  document.body.appendChild(el);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    el.style.transform = `translate(${sx}px, ${sy - 60}px)`;
    el.style.opacity = '0';
  }));
  setTimeout(() => el.remove(), 850);
}
const logEl = document.getElementById('log');
function log(html) {
  const d = document.createElement('div'); d.innerHTML = html;
  logEl.appendChild(d);
  while (logEl.children.length > 60) logEl.firstChild.remove();   // geçmiş: kutuya basınca açılır; kapalıyken son 2 satır görünür
  if (logEl.classList.contains('open')) logEl.scrollTop = logEl.scrollHeight;
}
logEl.addEventListener('click', () => { logEl.classList.toggle('open'); logEl.scrollTop = logEl.scrollHeight; });


// ---------- metin taşları ----------
const stones = {};
// ---------- metin taşları (Metin2 tarzı) ----------
// İri, koyu, yontulmuş bir kaya; her yüzünde oyulmuş, içi ışıyan büyük bir yazı sütunu.
// Adı ve rün rengi taşın seviyesinden gelir (Gölge, Sertlik, Şeytan, Düşüş, Ölüm, Katliam, Pung-Ma…).
const stoneTexCache = {};
function stoneTextures(rune, rock = '#3e3a48') {
  const ck = rune + rock;
  if (stoneTexCache[ck]) return stoneTexCache[ck];
  const W = 256, H = 512;
  const base = document.createElement('canvas'); base.width = W; base.height = H;
  const glowC = document.createElement('canvas'); glowC.width = W; glowC.height = H;
  const g = base.getContext('2d'), e = glowC.getContext('2d');
  const rc = new THREE.Color(rock), hex = (c) => '#' + c.getHexString();
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, hex(rc.clone().multiplyScalar(1.35))); gr.addColorStop(0.55, rock); gr.addColorStop(1, hex(rc.clone().multiplyScalar(0.55)));
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  let seed = 11 + [...ck].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 100000, 0);   // her taş türünün kendi yazısı
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // kaya dokusu: benekler, lekeler, yosun izi
  for (let i = 0; i < 2600; i++) { const v = rnd() < 0.5 ? 0 : 255; g.fillStyle = `rgba(${v},${v},${v},${0.03 + rnd() * 0.06})`; g.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 4, 1 + rnd() * 4); }
  for (let i = 0; i < 14; i++) { const r = 12 + rnd() * 30; const gg = g.createRadialGradient(0, 0, 0, 0, 0, r); gg.addColorStop(0, 'rgba(0,0,0,0.25)'); gg.addColorStop(1, 'rgba(0,0,0,0)');
    g.save(); g.translate(rnd() * W, rnd() * H); g.fillStyle = gg; g.fillRect(-r, -r, r * 2, r * 2); g.restore(); }
  e.fillStyle = '#000'; e.fillRect(0, 0, W, H);
  // ince çatlaklar (sadece kayada)
  for (let c = 0; c < 6; c++) {
    let x = rnd() * W, y = rnd() * H * 0.3;
    g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 8; k++) { x += (rnd() - 0.5) * 30; y += 12 + rnd() * 26; g.lineTo(x, y); }
    g.stroke();
  }
  // büyük oyma yazı: Metin2'deki gibi yüzün ortasında dikey dört işaret
  const glyph = (ctx, cx, cy, sz, r) => {
    ctx.beginPath();
    const n = 3 + Math.floor(r() * 3);
    for (let k = 0; k < n; k++) {
      const t = Math.floor(r() * 5);
      const yy = cy - sz + r() * sz * 2;
      if (t === 0) { ctx.moveTo(cx - sz, yy); ctx.lineTo(cx + sz, yy); }
      else if (t === 1) { const ox = (r() - 0.5) * sz * 1.4; ctx.moveTo(cx + ox, cy - sz); ctx.lineTo(cx + ox, cy + sz); }
      else if (t === 2) { ctx.moveTo(cx - sz * 0.8, cy + sz * 0.9); ctx.quadraticCurveTo(cx, cy, cx + sz * 0.2, cy - sz); }
      else if (t === 3) { ctx.moveTo(cx + sz * 0.9, cy + sz * 0.9); ctx.lineTo(cx, cy); }
      else { ctx.rect(cx - sz * 0.45, yy - sz * 0.3, sz * 0.9, sz * 0.6); }
    }
    ctx.stroke();
  };
  g.lineCap = e.lineCap = 'square'; g.lineJoin = e.lineJoin = 'miter';
  // çerçeve: oyulmuş dikey kartuş
  g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 5; g.strokeRect(W * 0.3, H * 0.2, W * 0.4, H * 0.62);
  e.strokeStyle = rune; e.globalAlpha = 0.35; e.lineWidth = 2; e.strokeRect(W * 0.3, H * 0.2, W * 0.4, H * 0.62); e.globalAlpha = 1;
  for (let row = 0; row < 4; row++) {
    const cy = H * 0.28 + row * H * 0.155, s0 = seed;
    g.strokeStyle = 'rgba(5,5,8,0.95)'; g.lineWidth = 11; glyph(g, W / 2, cy, 22, rnd);
    seed = s0;
    e.strokeStyle = rune; e.lineWidth = 6; e.shadowColor = rune; e.shadowBlur = 14; glyph(e, W / 2, cy, 22, rnd);
    e.shadowBlur = 0;
  }
  const mk = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  return (stoneTexCache[ck] = { map: mk(base), emissiveMap: mk(glowC) });
}
// taş biçimleri: 0 dik dikili taş, 1 sivri tepeli kaya, 2 eğik yarık taş, 3 iki tepeli kaya
function stoneGeometry(shape, rr) {
  const dims = [[1.7, 3.5, 1.2], [2.1, 3.2, 1.6], [1.6, 3.7, 1.25], [2.3, 3.0, 1.5]][shape % 4];
  const geo = new THREE.BoxGeometry(dims[0], dims[1], dims[2], 6, 10, 5);
  const pos = geo.attributes.position, hh = dims[1] / 2;
  const n = (x, y, z) => Math.sin(x * 3.1 + y * 1.7) * Math.cos(z * 2.9 - y * 2.3) + Math.sin(x * 7.3 - z * 5.1 + y * 4.7) * 0.4;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const t = (y + hh) / dims[1];                       // 0 dip, 1 tepe
    let taper = 1.08 - t * 0.32;                        // aşağısı geniş
    if (shape % 4 === 1) taper *= 1 - Math.pow(t, 3) * 0.75;   // sivri tepe
    x *= taper; z *= taper;
    // tepe: yuvarlatılmış ya da eğik kırık
    if (t > 0.85) {
      const k = (t - 0.85) / 0.15;
      if (shape % 4 === 0) y -= k * (x / dims[0] + 0.5) * 0.45;
      if (shape % 4 === 2) y -= k * (0.5 - x / dims[0]) * 0.7;
      if (shape % 4 === 3) y -= k * Math.max(0, 0.35 - Math.abs(x / dims[0])) * 1.4;
      x *= 1 - k * 0.18; z *= 1 - k * 0.18;
    }
    const d = n(x, y, z) * 0.07 + (rr() - 0.5) * 0.035;
    const len = Math.hypot(x, z) || 1;
    pos.setXYZ(i, x + (x / len) * d, y + (t > 0.97 ? d * 0.5 : 0), z + (z / len) * d);
  }
  geo.computeVertexNormals();
  geo.translate(0, hh, 0);
  return geo;
}
let auraTex = null, coreTex = null; const coreV = new THREE.Vector3();
// Taş Ocağı madenleri (kullanıcının 6 taşı; tools/bottles.py): dosya, kıvılcım renkleri
const MINERALS = [{ f: 'yakut', c: ['#ff3040', '#ff9aa0'] }, { f: 'elmas', c: ['#dff2ff', '#ffffff'] }, { f: 'gumus', c: ['#c8d0d8', '#f0f4f8'] }, { f: 'altin', c: ['#ffb020', '#ffe08a'] }, { f: 'zumrut', c: ['#20d070', '#a0ffc8'] }, { f: 'lapis', c: ['#3050ff', '#ffd880'] }];
// Metin türü -> model, boy, renk (tools/eggstone.py; renk: kasırga, yerdeki halka ve kıvılcımlar taşın kendi renginde). Listede olmayan ad obsidyen yumurtayı alır
const METIN_MODEL = (() => { const Z = ['metin_zumrut', 3.8, '#4dff2e'], K = ['metin_kor', 3.5, '#ff6a24'], O = ['metin_yumurta', 3.8, '#9a5cff'], R = ['metin_kizil', 3.1, '#ff2418'], V = ['metin_volkan', 3.8, '#ffa21a'], C = ['metin_kozmik', 4.6, '#7a6cff', 0.85], P = ['metin_prizma', 4.4, '#3fe0d8', 0.06], L = ['metin_lav', 4.4, '#ff7a24', 0.5], Y = ['metin_zirhli', 5.0, '#6aa8ff', 0.8];   // C: Kozmik Kristal (sivri dibi toprağa gömülü: 4. değer)
  return { 'Keder': Z, 'Sertlik': Z, 'Savaş': K, 'Açgözlülük': V, 'Pung-Ma': C, 'Gölge': O, 'Düşüş': C, 'Ölüm': Z, 'Şeytan': V, 'Katliam': R, 'Prizması': P, 'Damarı': L, 'Zırhlı': Y }; })();
const metinModel = (s) => METIN_MODEL[(/(\S+) Metini/.exec(s.name || '') || [])[1]] || METIN_MODEL['Gölge'];
// Enerji kasırgası: kullanıcının Tornado Vortex modeli (props/kasirga.glb, tools/vortex.py); taşı sarıp üstünde yükselir, iki kat farklı hızda döner
function addVortex(id, color) {
  loadModel('models/props/kasirga.glb').then((src) => {
    const st = stones[id]; if (!st || st.vortex) return;
    let mesh = null; src.traverse((o) => { if (o.isMesh) mesh = o; }); if (!mesh) return;
    const geo = mesh.geometry;
    if (!geo.attributes.color) {   // etek ve tepe yumuşakça söner
      const P = geo.attributes.position, c = new Float32Array(P.count * 3);
      for (let i = 0; i < P.count; i++) { const y = P.getY(i), f = Math.min(1, 0.25 + y / 0.12) * Math.min(1, (1.04 - y) / 0.3); c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = f; }
      geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
    }
    const g = new THREE.Group(), k = st.big ? 1.25 : 1, mats = [], layers = [];
    for (const [w, h, y, op] of [[1.45, 1, 0, 0.95], [1.75, 0.86, 0.02, 0.5]]) {
      const mat = new THREE.MeshBasicMaterial({ map: mesh.material.map, color, vertexColors: true, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
      const m = new THREE.Mesh(geo, mat); m.scale.set(w * 4.6, h * 4.6, w * 4.6); m.position.y = y * 4.6; m.rotation.y = Math.random() * 6.28; m.userData.op = op; g.add(m); mats.push(mat); layers.push(m);
    }
    g.position.y = 1.25 * k; g.scale.setScalar(k); st.group.add(g); st.vortex = { g, mats, layers };
  }).catch(() => {});
}
function updateVortex(s, dt, t, me) {
  const v = s.vortex; if (!v) return;
  const d = me ? Math.hypot(me.group.position.x - s.x, me.group.position.z - s.z) : 0, near = Math.min(1, Math.max(0, (60 - d) / 12));   // uzakta söner
  v.g.visible = near > 0; if (!v.g.visible) return;
  const sp = 1 + (s.flash || 0) * 1.6, ph = s.phase || 0;   // vurulunca ve kırılırken hızlanır
  v.layers[0].rotation.y += dt * 2.6 * sp; v.layers[1].rotation.y += dt * 1.7 * sp;
  v.layers.forEach((m, i) => { m.material.opacity = Math.min(1, m.userData.op * (0.82 + 0.18 * Math.sin(t * 2.3 + ph + i * 2)) * (1 + (s.flash || 0) * 0.4)) * near; });
  const b = 1 + Math.sin(t * 1.5 + ph) * 0.04; v.g.scale.set((s.big ? 1.25 : 1) * b, (s.big ? 1.25 : 1) * (2 - b), (s.big ? 1.25 : 1) * b);
}
function createStone(s) {
  if (stones[s.id]) return;
  const plain = s.kind === 'tas';      // Taş Ocağı'ndaki sıradan taş: rünsüz, ışıksız, daha küçük
  const color = plain ? '#8a877f' : (s.rune || (s.color === 'purple' ? '#9a7dff' : '#ff4a2f'));
  const tex = stoneTextures(color, s.rock);
  if (!plain && s.kind !== 'kabak' && s.kind !== 'yilbasi') ensureStoneHead();
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ map: tex.map, emissiveMap: tex.emissiveMap, emissive: new THREE.Color(plain ? '#000000' : color), emissiveIntensity: plain ? 0 : 1.2, roughness: 0.95, metalness: 0.02, flatShading: true });
  let sd = (s.id * 9301 + 49297) % 233280; const rr = () => ((sd = (sd * 9301 + 49297) % 233280) / 233280);
  const body = new THREE.Mesh(stoneGeometry(s.shape || 0, rr), stoneMat);
  body.castShadow = true; body.receiveShadow = true; body.rotation.y = rr() * Math.PI * 2; body.position.y = -0.15;
  const inner = new THREE.Group(); inner.add(body);
  if (plain) {   // Taş Ocağı taşı: kullanıcının maden taşları (yakut, elmas, gümüş, altın, zümrüt, lapis); kristalli yüzü ocağın ortasına bakar
    const el = MINERALS[(s.shape || 0) % MINERALS.length], [mx, mz] = (currentMap && currentMap.spawn) || [25, 25], ry = Math.atan2(mx - s.x, mz - s.z) + (rr() - 0.5) * 1.4;
    inner.remove(body);
    loadModel('models/mobs/maden_' + el.f + '.glb').then((src) => {
      const m = src.clone(true), bb = new THREE.Box3().setFromObject(m), k = 2.15 / Math.max(1e-3, bb.max.y - bb.min.y);
      m.scale.setScalar(k); m.position.y = -bb.min.y * k - 0.12;
      const h = new THREE.Group(), st = stones[s.id]; h.add(m); h.rotation.y = ry;
      m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.material = o.material.clone(); o.material.emissive = new THREE.Color('#ffffff'); o.material.emissiveMap = o.material.map; o.material.emissiveIntensity = 0.1; if (st) st.oreMat = o.material; } });
      if (st) st.elColor = el.c;
      inner.add(h);
    }).catch(() => {});
  }
  if (!s.kind) {   // metin taşı: kullanıcının beş taşı (METIN_MODEL); çatlakları nabız atar, kırılınca içinden ejderha çıkar
    const ry = rr() * Math.PI * 2, [mf, mh, , mb = 0.14] = metinModel(s);
    loadModel(`models/mobs/${mf}.glb`).then((src) => {
      const m = src.clone(true), bb = new THREE.Box3().setFromObject(m), k = mh / Math.max(1e-3, bb.max.y - bb.min.y);
      m.scale.setScalar(k); m.position.set(-(bb.min.x + bb.max.x) / 2 * k, -bb.min.y * k - mb, -(bb.min.z + bb.max.z) / 2 * k);
      const h = new THREE.Group(), st = stones[s.id]; h.add(m); h.rotation.set((rr() - 0.5) * 0.1, ry, (rr() - 0.5) * 0.1);
      h.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.material = o.material.clone(); if (st) { st.mat = o.material; st.egg = true; } } });
      inner.remove(body); inner.add(h);
    }).catch(() => {});   // yüklenemezse eski rünlü taş kalır
  }
  if (s.kind === 'kabak') {   // Kabak Metini: kullanıcının Buz Yıldırımı Ağacı (eski kabak modeli: models/mobs/kabak_feneri.glb)
    inner.remove(body); const ry = rr() * Math.PI * 2;
    loadModel('models/mobs/buz_metini.glb').then((src) => {
      const m = src.clone(true), bb = new THREE.Box3().setFromObject(m), k = 4.8 / Math.max(1e-3, bb.max.y - bb.min.y);
      m.scale.setScalar(k); m.position.set(-(bb.min.x + bb.max.x) / 2 * k, -bb.min.y * k - 0.12, -(bb.min.z + bb.max.z) / 2 * k);
      const h = new THREE.Group(), st = stones[s.id]; h.add(m); h.rotation.y = ry;
      h.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.material = o.material.clone(); if (st) st.iceMat = o.material; } });
      inner.add(h);
    }).catch(() => {});
  }
  if (s.kind === 'ates') {   // Ateş Metini: taş yerine Firestone modeli (ateş kristali), kırmızı-turuncu parıltı
    inner.remove(body); const ry = rr() * Math.PI * 2;
    loadModel('models/mobs/ates_tasi.glb').then((src) => {
      const m = SkeletonUtils.clone(src); m.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(m), k = (s.big ? 3.4 : 2.7) / Math.max(1e-3, bb.max.y - bb.min.y);
      m.scale.setScalar(k); m.position.set(-(bb.min.x + bb.max.x) / 2 * k, -bb.min.y * k + 0.1, -(bb.min.z + bb.max.z) / 2 * k);
      const h = new THREE.Group(); h.add(m); h.rotation.y = ry;
      h.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; o.material = o.material.clone(); o.material.emissive = new THREE.Color('#ff5a10'); o.material.emissiveIntensity = 0.35; } });
      const st = stones[s.id];   // kollar küçültülür (taş gibi dursun); gövde animasyonu oynar
      if (st) {   // göğüs çekirdeği: nabız atan enerji (malzeme emissive + toplamsal parıltı küresi + kıvılcım)
        st.mats = []; m.traverse((o) => { if (o.isMesh) st.mats.push(o.material); });
        m.traverse((o) => { if (o.isBone && /Bip01_Spine2$/.test(o.name)) st.chest = o; });
        st.core = true; st.pt = Math.random() * 2; st.pd = 2.6; st.pk = 1.6; st.pf = false; st.pI = 0;
      }
      const arms = []; m.traverse((o) => { if (o.isBone && /(L|R)_(Clavicle|UpperArm)$|Bip01_Head$/.test(o.name)) arms.push(o); });
      if (st) { st.arms = arms; if (src.animations && src.animations.length) { st.mixer = new THREE.AnimationMixer(m); st.mixer.clipAction(src.animations[0]).play(); } }
      arms.forEach((b) => b.scale.setScalar(0.0001));
      inner.add(h);
    }).catch(() => {});
  }
  if (s.kind === 'yilbasi') {   // Yılbaşı Metini: süslü çam ağacı, dibinde hediye kutuları, tepede yıldız
    inner.remove(body);
    loadModel('models/props/xmas_tree_dec.glb').then((src) => {
      const m = src.clone(true), bb = new THREE.Box3().setFromObject(m), k = 3.4 / Math.max(1e-3, bb.max.y - bb.min.y);
      m.scale.setScalar(k); m.position.set(-(bb.min.x + bb.max.x) / 2 * k, -bb.min.y * k, -(bb.min.z + bb.max.z) / 2 * k);
      const h = new THREE.Group(); h.add(m);
      h.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.material = o.material.clone(); o.material.emissive = new THREE.Color('#ffcf6a'); o.material.emissiveIntensity = 0.18; } });
      const colors = ['#d62d3a', '#2f8f4e', '#f2c230', '#3a6fd6', '#b0307a'];
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * Math.PI * 2 + 0.3, r = 1.05 + (i % 2) * 0.35, w = 0.42 + (i % 3) * 0.1, col = colors[i % colors.length];
        const gift = new THREE.Group();
        gift.add(new THREE.Mesh(new THREE.BoxGeometry(w, w * 0.85, w), new THREE.MeshStandardMaterial({ color: col, roughness: 0.55 })));
        const rb = new THREE.MeshStandardMaterial({ color: '#ffe9a6', emissive: '#ffcf6a', emissiveIntensity: 0.5, roughness: 0.4 });
        gift.add(new THREE.Mesh(new THREE.BoxGeometry(w * 1.04, w * 0.88, w * 0.16), rb), new THREE.Mesh(new THREE.BoxGeometry(w * 0.16, w * 0.88, w * 1.04), rb));
        gift.position.set(Math.cos(a) * r, w * 0.42, Math.sin(a) * r); gift.rotation.y = a * 2; h.add(gift);
      }
      // tepede dönen altın yıldız
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), new THREE.MeshBasicMaterial({ color: '#fff1a8', toneMapped: false }));
      star.position.y = 3.65; h.add(star);
      const st = stones[s.id]; if (st) st.star = star;
      inner.add(h);
    }).catch(() => {});
  }
  if (s.big) inner.scale.setScalar(1.25);
  if (plain) inner.scale.setScalar(0.5 + rr() * 0.22);
  // dipte toprağa gömülü kaya parçaları
  const rubbleMat = new THREE.MeshStandardMaterial({ map: tex.map, roughness: 1, flatShading: true });
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2 + rr(), r = 1.15 + rr() * 0.6;
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16 + rr() * 0.26, 0), rubbleMat);
    m.position.set(Math.cos(a) * r, 0.05, Math.sin(a) * r); m.rotation.set(rr() * 3, rr() * 3, 0); m.scale.y = 0.6; m.castShadow = true;
    g.add(m);
  }
  const shards = new THREE.Group();     // eski sürümle uyum: boş grup
  // yerde hafif ışık halkası
  const glowCol = s.kind ? color : metinModel(s)[2];
  const glow = new THREE.Mesh(new THREE.RingGeometry(1.3, 2.6, 40), new THREE.MeshBasicMaterial({ color: glowCol, transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.rotation.x = -Math.PI / 2; glow.position.y = 0.06;
  if (plain) { glow.material.color.set(MINERALS[(s.shape || 0) % MINERALS.length].c[0]); glow.material.opacity = 0.2; }
  g.add(inner, shards, glow);
  g.position.set(s.x, 0, s.z);
  scene.add(g);
  const label = makeLabel(plain ? s.name : `${s.name} · Sv. ${s.lv}`, plain ? '#d8d3c4' : s.rune ? '#' + new THREE.Color(s.rune).lerp(new THREE.Color('#ffffff'), 0.45).getHexString() : s.color === 'purple' ? '#c8d0ff' : '#ffb4a3', true);
  label.hp.style.width = (100 * s.hp / s.max) + '%';
  stones[s.id] = { ...s, group: g, rock: inner, label, shake: 0, mat: stoneMat, glow, shards, glowColor: glowCol, flash: 0, wisp: 0, phase: rr() * 6 };
  if (!s.kind || s.kind === 'ates') addVortex(s.id, s.kind ? '#ff6a1a' : glowCol);
}
// taşın içinden çıkan ruh ejderi: ışıyan gövde halkaları, boynuzlu baş ve çırpan kanatlar; taşın etrafında spiral çizip göğe yükselir ve silinir
const DR_N = 30, DR_DUR = 5.0;
let drGlow = null, drHeadGeo = null, drHornGeo = null, drWingGeo = null;
function drSprite() {
  if (drGlow) return drGlow;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 1, 32, 32, 30); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.7)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); drGlow = new THREE.CanvasTexture(c); drGlow.colorSpace = THREE.SRGBColorSpace;
  drHeadGeo = new THREE.ConeGeometry(0.26, 0.9, 5); drHeadGeo.rotateX(Math.PI / 2);
  drHornGeo = new THREE.ConeGeometry(0.05, 0.4, 4);
  drWingGeo = new THREE.BufferGeometry();
  drWingGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1.5, 0.3, -0.2, 1.1, -0.1, -0.7, 1.6, -0.25, -1.0, 0.5, -0.1, -0.9, 0, 0, -0.6], 3));
  drWingGeo.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5]);
  return drGlow;
}
function createSpiritDragon(color) {
  const tex = drSprite(), g = new THREE.Group(), col = new THREE.Color(color), hot = col.clone().lerp(new THREE.Color('#ffffff'), 0.55);
  const segs = [];
  for (let i = 0; i < DR_N; i++) {
    const m = new THREE.SpriteMaterial({ map: tex, color: i < 3 ? hot : col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const sp = new THREE.Sprite(m); const k = 0.5 + 0.55 * Math.sin(Math.PI * (0.12 + 0.88 * (1 - i / DR_N))) ; sp.userData.k = k; g.add(sp); segs.push(sp);
  }
  const bm = new THREE.MeshBasicMaterial({ color: hot, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const head = new THREE.Group(); head.add(new THREE.Mesh(drHeadGeo, bm));
  for (const sg of [-1, 1]) { const h = new THREE.Mesh(drHornGeo, bm); h.position.set(sg * 0.12, 0.14, -0.2); h.rotation.set(-1.0, 0, sg * 0.5); head.add(h); }
  const eye = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: '#ffffff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); eye.scale.setScalar(0.28); eye.position.set(0, 0.1, 0.1); head.add(eye);
  g.add(head);
  const wings = [];
  for (const sg of [-1, 1]) { const w = new THREE.Mesh(drWingGeo, new THREE.MeshBasicMaterial({ color: col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, opacity: 0.55 })); w.scale.set(sg * 0.75, 0.75, 0.75); g.add(w); wings.push(w); }
  g.visible = false;
  return { g, segs, head, wings, mats: [bm, eye.material, ...wings.map((w) => w.material), ...segs.map((x) => x.material)], bm };
}
function dragonPath(tau, ph, out) {          // taşın etrafında yükselen spiral (yerel koordinat)
  const a = tau * 3.0 + ph, r = 1.0 + 0.45 * Math.sin(tau * 1.6) + Math.min(1.6, tau * 0.25);
  return out.set(Math.cos(a) * r, 1.4 + tau * 1.15 + Math.sin(tau * 2.4) * 0.35, Math.sin(a) * r);
}
const _dp = new THREE.Vector3(), _dq = new THREE.Vector3();
function updateSpiritDragon(s, dt, t, near) {
  return;   // taşın üstünde belirip kaybolan beyaz ruh ejderi kaldırıldı (yalnız taş yok olurken ejderha çıkar)
  if (s.kind === 'kabak') return;
  if (s.drT === undefined) s.drT = 2 + Math.random() * 8;
  if (!s.dr) {
    if (!near) return;
    s.drT -= dt; if (s.drT > 0) return;
    s.dr = createSpiritDragon(s.glowColor); scene.add(s.dr.g); s.drA = 0; s.flash = 1; s.drPh = Math.random() * 6.283;
  }
  const d = s.dr; s.drA += dt;
  const A = s.drA, fade = Math.min(1, A / 0.6) * Math.min(1, (DR_DUR - A) / 1.0);
  if (A >= DR_DUR) { scene.remove(d.g); d.mats.forEach((m) => m.dispose()); s.dr = null; s.drT = 8 + Math.random() * 9; return; }
  d.g.visible = true; d.g.position.set(s.x, s.group.position.y, s.z);
  const tauH = A * 0.85;
  for (let i = 0; i < DR_N; i++) {
    const tau = Math.max(0, tauH - i * 0.05); dragonPath(tau, s.drPh, _dp);
    const sp = d.segs[i]; sp.position.copy(_dp); const k = sp.userData.k * 1.0 * (0.7 + 0.3 * Math.min(1, A * 2)); sp.scale.setScalar(k); sp.material.opacity = fade * (i < 2 ? 1 : 0.9 - i * 0.022);
  }
  dragonPath(tauH, s.drPh, _dp); dragonPath(tauH + 0.05, s.drPh, _dq);
  d.head.position.copy(_dp); d.head.lookAt(_dp.x + (_dq.x - _dp.x), _dp.y + (_dq.y - _dp.y), _dp.z + (_dq.z - _dp.z));
  const flap = Math.sin(t * 11) * 0.7;
  d.wings.forEach((w, i) => { dragonPath(Math.max(0, tauH - 0.35), s.drPh, w.position); w.rotation.set(0, 0, (i ? -1 : 1) * (0.4 + flap)); });
  d.bm.opacity = fade; d.mats.forEach((m, i) => { if (i === 0 || i === 1) m.opacity = fade; else if (i < 4) m.opacity = fade * 0.55; });
}
// ---------- metin taşına vurunca üstünden çıkan gerçek ejderha kafası ----------
// ejder_kafa.glb (boy 1, burun +z, ağız y≈.43 z≈.62). Taşın tepesinden boynuyla yükselir, hedefe döner, ağzından 3 kez alev püskürtür, geri çekilir.
const SH_T = 3.6, SH_MOUTH = [0, 0.43, 0.62];
let shSrc = null, shLoading = false;
const stoneDeaths = [];     // oynayan taş ölüm efektleri (stonedeath.js)
function ensureStoneHead() {
  if (shSrc || shLoading) return;
  shLoading = true;
  loadModel('models/mobs/ejder_kafa.glb').then((m) => { shSrc = m; }).catch(() => { shLoading = false; });
}
const _shV = new THREE.Vector3(), _shD = new THREE.Vector3(), _shQ = new THREE.Quaternion(), _dUp = new THREE.Vector3(0, 1, 0);
function stoneHeadShow(s, toward) {
  if (!shSrc) { ensureStoneHead(); return false; }
  if (!s.hd) {
    const k = s.big ? 1.25 : 1, HH = 3.0 * k;
    const bb = new THREE.Box3().setFromObject(s.rock), top = Math.max(1.6, bb.max.y - s.group.position.y);
    const g = new THREE.Group(), pivot = new THREE.Group(), model = shSrc.clone(true);
    model.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
    pivot.add(model); pivot.scale.setScalar(HH);
    // boyun: taşın gövdesinden çıkıp başın alt açıklığına bağlanan koyu silindir (her karede iki ucu başa göre ayarlanır)
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * HH, 0.26 * HH, 1, 10, 1, true),
      new THREE.MeshStandardMaterial({ color: '#2a0f0c', roughness: 0.85, emissive: '#3a0a04', emissiveIntensity: 0.25, side: THREE.DoubleSide }));
    neck.visible = false; s.group.add(neck);
    g.add(pivot); g.visible = false; s.group.add(g);
    s.hd = { g, pivot, HH, baseY: top - 0.55 * k, top, t: -1, yaw: 0, burst: 0, neck };
  }
  const h = s.hd;
  if (toward) h.yaw = Math.atan2(toward.x - s.x, toward.z - s.z);
  if (h.t >= 0) { if (h.t > 2.4) { h.t = 0.9; h.burst = 1; } return true; }   // zaten çıkık: geri çekilmeden yeniden alev püskürtür
  h.t = 0; h.burst = 0; h.g.visible = true; h.neck.visible = true;
  return true;
}
function updateStoneHead(s, dt) {
  const h = s.hd; if (!h || h.t < 0) return;
  h.t += dt;
  if (h.t >= SH_T) { h.t = -1; h.g.visible = false; h.neck.visible = false; return; }
  const t = h.t, up = Math.min(1, t / 0.55), down = Math.min(1, Math.max(0, (t - (SH_T - 0.6)) / 0.6));
  const e = 1 - Math.pow(1 - up, 3), k = e * (1 - down * down);
  h.g.position.set(0, h.baseY - (1 - k) * h.HH * 1.35, 0);
  const breathing = (t > 0.55 && t < SH_T - 0.55);
  h.pivot.rotation.set(-0.12 - (breathing ? 0.1 + Math.sin(t * 7) * 0.03 : 0), h.yaw + Math.sin(t * 2.1) * 0.12, Math.sin(t * 3.3) * 0.03, 'YXZ');
  h.pivot.position.set(Math.sin(h.yaw) * 0.12 * h.HH * k, h.HH * 0.2, Math.cos(h.yaw) * 0.12 * h.HH * k);
  { // boyun: taşın içinden (A) başın tabanına (B)
    const A = _shV.set(0, h.top * 0.35, 0), B = _shD.set(h.g.position.x + h.pivot.position.x, h.g.position.y + h.pivot.position.y + 0.05 * h.HH, h.g.position.z + h.pivot.position.z);
    const len = Math.max(0.01, B.distanceTo(A)); h.neck.position.copy(A).add(B).multiplyScalar(0.5); h.neck.scale.set(1, len, 1);
    _shQ.setFromUnitVectors(_dUp, B.sub(A).normalize()); h.neck.quaternion.copy(_shQ);
  }
  // üç alev püskürtmesi: 0.65 sn, 1.6 sn, 2.5 sn
  const due = [0.65, 1.6, 2.5];
  if (h.burst < 3 && t >= due[h.burst]) {
    h.burst++;
    h.pivot.updateWorldMatrix(true, false);
    _shV.set(SH_MOUTH[0], SH_MOUTH[1], SH_MOUTH[2]); h.pivot.localToWorld(_shV);
    h.pivot.getWorldQuaternion(_shQ); _shD.set(0, 0.1, 1).applyQuaternion(_shQ).normalize();
    fx.stoneBreath({ x: _shV.x, y: _shV.y - groundH(_shV.x, _shV.z), z: _shV.z }, { x: _shD.x, y: _shD.y, z: _shD.z }, '#ff5a14', 0.9);
    if (h.burst === 1) sfx.dragonRoar(s);
  }
}
// Ateş Metini'ne vurunca kullanıcının patlama modeli (sütun şeklinde ateş patlaması) bir kez oynar
const blasts = []; let blastK = 0;
function spawnBlast(x, z, h) {
  if (blasts.length >= 3 || fx.fxQuality() < 0.45) return;
  loadModel('models/mobs/ates_patlama.glb').then((src) => {
    if (!src.animations || !src.animations.length) return;
    const m = src.clone(true), w = new THREE.Group(), mx = new THREE.AnimationMixer(m), clip = src.animations[0], act = mx.clipAction(clip);
    act.setLoop(THREE.LoopOnce, 1); act.clampWhenFinished = true; act.play();
    if (!blastK) { mx.setTime(clip.duration * 0.5); w.add(m); w.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(w), hh = bb.max.y - bb.min.y; blastK = hh > 1e-3 ? 1 / hh : 1; w.remove(m); mx.setTime(0); }
    w.add(m); w.scale.setScalar(blastK * h); w.position.set(x, hasGround() ? groundH(x, z) : 0, z);
    m.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = false; } });
    mx.timeScale = 2.6; scene.add(w); blasts.push({ w, mx, life: clip.duration / 2.6 + 0.2 });
  }).catch(() => {});
}
function updateBlasts(dt) {
  for (let i = blasts.length - 1; i >= 0; i--) { const b = blasts[i]; b.mx.update(dt); b.life -= dt; if (b.life <= 0) { scene.remove(b.w); blasts.splice(i, 1); } }
}
// her karede: rün nabzı, vurulunca parlama, dönen kırıklar, ışık zerreleri
const FIRE = ['#ff4a10', '#ff9a20', '#ffd860'];
const ICE_SPARK = ['#4aa8ff', '#9adcff', '#e8faff'];
const XMAS_SPARK = ['#ffd36b', '#ff4a4a', '#6bff8a', '#ffffff'];
function updateStones(dt, t) {
  for (const s of Object.values(stones)) {
    if (hasGround()) s.group.position.y = groundH(s.x, s.z);
    if (s.shake > 0) { s.shake -= dt; s.rock.position.x = (Math.random() - 0.5) * 0.25; } else s.rock.position.x = 0;
    if (s.vortex) updateVortex(s, dt, t, players[myId]);
    if (s.mixer) { s.mixer.update(dt); for (const b of s.arms) b.scale.setScalar(0.0001); }
    if (s.kind === 'kabak') {      // Kabak Metini (buz ağacı): dallardan buz kıvılcımı yağar, gövdede arada bir yıldırım çakar
      const me = players[myId];
      if (!me || Math.hypot(me.group.position.x - s.x, me.group.position.z - s.z) < 70) {
        s.zap = Math.max(0, (s.zap || 0) - dt * 4); s.zapT = (s.zapT === undefined ? Math.random() * 3 : s.zapT) - dt;
        const k = s.big ? 1.25 : 1;
        if (s.zapT <= 0) {
          s.zapT = 1.6 + Math.random() * 2.6; s.zap = 1;
          for (let i = 0; i < 8; i++) fx.emit(s.x + (Math.random() - 0.5) * 1.2 * k, (1 + Math.random() * 2.6) * k, s.z + (Math.random() - 0.5) * 1.2 * k, { vx: (Math.random() - 0.5) * 3, vy: Math.random() * 2, vz: (Math.random() - 0.5) * 3, color: '#d8f4ff', size: 0.24, life: 0.4, drag: 1.5 });
        }
        if (s.iceMat) s.iceMat.emissiveIntensity = 1 + Math.sin(t * 2 + s.phase) * 0.2 + s.zap * 1.6 + s.flash * 1.2;
        s.fl = (s.fl || 0) + dt;
        while (s.fl > 0.09) {
          s.fl -= 0.09;
          const a = Math.random() * 6.283, r = Math.random() * 2 * k;
          fx.emit(s.x + Math.cos(a) * r, (2.4 + Math.random() * 2) * k, s.z + Math.sin(a) * r, { vx: (Math.random() - 0.5) * 0.4, vy: -0.5 - Math.random() * 0.6, vz: (Math.random() - 0.5) * 0.4, color: ICE_SPARK[(Math.random() * 3) | 0], size: 0.2 + Math.random() * 0.14, life: 1.5, drag: 0.4 });
        }
      }
    }
    if (s.kind === 'ates' && s.core && s.mats) {   // göğüs çekirdeği nabzı: yavaş yükselen parlama → aşırı patlama → sert sönme → karanlık bekleme → tekrar
      const me2 = players[myId];
      if (!me2 || Math.hypot(me2.group.position.x - s.x, me2.group.position.z - s.z) < 60) {
        s.pt += dt + s.flash * dt * 0.5;
        const T = s.pd, u = s.pt / T;
        const tC = s.pk;                       // yükselme süresi
        let I;
        if (s.pt < tC) { const q = s.pt / tC; I = 0.12 + 0.75 * q * q * q + Math.sin(s.pt * 23 + s.phase) * 0.05 * q; }                 // gittikçe parlar, hafif titrer
        else if (s.pt < tC + 0.1) I = 0.9 + 3.1 * ((s.pt - tC) / 0.1);                                                             // ani patlama
        else if (s.pt < tC + 0.26) I = 4.0 * (1 - (s.pt - tC - 0.1) / 0.16) ** 2 + 0.03;                                             // sert sönme
        else I = 0.02;                                                                                                              // karanlık
        if (!s.pf && s.pt >= tC) { s.pf = true; if (s.chest) s.chest.getWorldPosition(coreV); for (let i = 0; i < 9; i++) fx.emit(coreV.x, coreV.y, coreV.z, { vx: (Math.random() - 0.5) * 3.2, vy: 0.8 + Math.random() * 2.4, vz: (Math.random() - 0.5) * 3.2, color: Math.random() < 0.5 ? '#ff5a14' : '#ffb040', size: 0.16 + Math.random() * 0.14, life: 0.7 + Math.random() * 0.5, drag: 0.5, alpha: 0.95 }); }
        if (s.pt >= T) { s.pt = 0; s.pf = false; s.pd = 2.1 + Math.random() * 1.3; s.pk = 1.1 + Math.random() * 0.9; }   // her döngü biraz farklı: organik
        s.pI = I; const w = Math.min(1, I / 4);
        for (const mt of s.mats) { mt.emissiveIntensity = 0.04 + I * 0.9; mt.emissive.setRGB(1, 0.2 + 0.5 * w, 0.03 + 0.4 * w * w); }
      }
    }
    if (s.kind === 'yilbasi') {    // Yılbaşı Metini: ağaçtan altın, kırmızı ve yeşil ışıltılar yağar, yıldız döner
      if (s.star) { s.star.rotation.y += dt * 1.8; s.star.scale.setScalar(1 + Math.sin(t * 4 + s.phase) * 0.18); }
      const me = players[myId];
      if (!me || Math.hypot(me.group.position.x - s.x, me.group.position.z - s.z) < 60) {
        s.fl = (s.fl || 0) + dt;
        while (s.fl > 0.07) {
          s.fl -= 0.07;
          const k = s.big ? 1.25 : 1, a = Math.random() * 6.283, r = Math.random() * 1.3 * k, c = XMAS_SPARK[(Math.random() * 4) | 0];
          fx.emit(s.x + Math.cos(a) * r, 3.2 * k + Math.random() * 0.6, s.z + Math.sin(a) * r, { vx: (Math.random() - 0.5) * 0.4, vy: -0.6 - Math.random() * 0.8, vz: (Math.random() - 0.5) * 0.4, color: c, size: 0.2 + Math.random() * 0.14, life: 1.6, drag: 0.3, alpha: 0.9 });
        }
      }
    }
    if (s.hd) updateStoneHead(s, dt);
    if (s.kind === 'tas') {   // maden taşı: ışıldar, çevresinde kendi renginde kıvılcımlar yükselir
      s.flash = Math.max(0, s.flash - dt * 3);
      if (s.oreMat) s.oreMat.emissiveIntensity = 0.1 + Math.max(0, Math.sin(t * 1.6 + s.phase)) * 0.08 + s.flash * 0.7;   // hafif ışıltı, vurulunca parlar
      if (s.orb) { const pu = 1 + Math.sin(t * 2.4 + s.phase) * 0.12 + s.flash * 0.25; s.orb.scale.setScalar(s.orbS * pu); s.orb.rotation.y += dt * 1.6; s.orb.rotation.x += dt * 0.7; }
      const me = players[myId];
      if (s.elColor && (!me || Math.hypot(me.group.position.x - s.x, me.group.position.z - s.z) < 40)) {
        s.fl = (s.fl || 0) + dt;
        while (s.fl > 0.12) { s.fl -= 0.12; const a = Math.random() * 6.283, r = 0.3 + Math.random() * 0.7;
          fx.emit(s.x + Math.cos(a) * r, 0.2 + Math.random() * 1.6, s.z + Math.sin(a) * r, { vx: (Math.random() - 0.5) * 0.2, vy: 0.5 + Math.random() * 0.8, vz: (Math.random() - 0.5) * 0.2, color: s.elColor[(Math.random() * 2) | 0], size: 0.2, life: 1.2, drag: 0.4, alpha: 0.9 }); }
      }
      continue;
    }
    if (!s.mat) continue;
    { const me2 = players[myId]; updateSpiritDragon(s, dt, t, !me2 || Math.hypot(me2.group.position.x - s.x, me2.group.position.z - s.z) < 55); }
    s.flash = Math.max(0, s.flash - dt * 3);
    // ışık çıkan yerler (rün çizgileri) güçlü parlar: emissive haritası zaten sadece onları aydınlatır
    const pulse = s.egg ? 1.7 + Math.sin(t * 1.8 + s.phase) * 0.8 : 2.6 + Math.sin(t * 1.8 + s.phase) * 0.9;
    s.mat.emissiveIntensity = pulse + s.flash * 3;
    s.glow.material.opacity = 0.11 + Math.sin(t * 1.6 + s.phase) * 0.04 + s.flash * 0.3;
    s.shards.rotation.y += dt * 0.8;
    s.wisp += dt;
    if (s.wisp > 0.35) { s.wisp = 0; fx.stoneWisp(s, s.glowColor); }
  }
}
function removeStone(id) {
  const s = stones[id]; if (!s) return;
  scene.remove(s.group); s.label.el.remove(); if (s.vortex) s.vortex.mats.forEach((m) => m.dispose()); if (s.hd) { s.hd.neck.geometry.dispose(); s.hd.neck.material.dispose(); } if (s.dr) { scene.remove(s.dr.g); s.dr.mats.forEach((m) => m.dispose()); } delete stones[id];
}


// ---------- eşya tanımları ----------
let ITEMS = {};
let CLASSES = {};
const itemsReady = Promise.all([
  fetch('/shared/items.json').then((r) => r.json()).then((j) => { ITEMS = j; }),
  fetch('/shared/classes.json', { cache: 'no-cache' }).then((r) => r.json()).then((j) => { CLASSES = j; }),
  fetch('/shared/maps.json').then((r) => r.json()).then((j) => { MAPS = j; }),
  fetch('/shared/mobs.json').then((r) => r.json()).then((j) => { MOBS = j; }),
  fetch('/shared/skills.json').then((r) => r.json()).then((j) => { SKILLS = j; }),
]).catch((e) => console.warn('Veri dosyaları yüklenemedi', e));
const RARITY = ['#f4f1e8', '#7fb3ff', '#ffb347'];
// zırhın kadın görünüşü ayrıdır (items.json modelK, classes.json kadin): eşya aynı, modeli giyene göre değişir
const kadinMi = (skin, cls) => !!(CLASSES[skin] || CLASSES[cls] || {}).kadin, kadinEsya = new WeakMap();
function cinsEsya(def, kadin) {
  if (!def || !def.modelK || !kadin) return def;
  let d = kadinEsya.get(def); if (!d) { d = { ...def, model: def.modelK }; kadinEsya.set(def, d); } return d;
}

// ---------- karakter modeli ve kalibrasyon ----------
const V3 = THREE.Vector3;
let gltf = null, calib = null;
const loader = new GLTFLoader();
// Sınıfa özel karakter modelleri (mixamo iskeletli, kendi kıyafeti ve dokusuyla).
// Bekleme/yürüme/koşma Soldier'dan aktarılır, böylece silah tutuşu ve saldırı pozları aynı kalır.
// hide: silah takılıyken gizlenen parçalar (modelin kendi asası gibi); skip: ölçüde sayılmayan parçalar.
// k: boy ölçeği (verilmezse ölçülür); helm: kask takılınca gizlenen kendi miğferi;
// helmet: false → kapüşonlu modele kask eşyası giydirilmez (iç içe geçmesin)
const CHAR_MODELS = {
  // hepsi kullanıcının getirdiği iskeletsiz modeller; tools/glbrig.py ile iskelet giydirildi (ayak tabanı y=0),
  // ellerindeki kendi silahları kesildi (oyunun silahı takılır). k: saç/topuz boyu saymasın diye ölçek
  savasci: { url: 'models/chars/savasci.glb' },                // Kızıl Gölge Kılıcı (kızıl pelerinli, maskeli erkek)
  ninja: { url: 'models/chars/ninja.glb', k: 1.0 },            // Gölge Kılıcı (kızıl atkılı kadın ninja; at kuyruğu boyu etkilemesin)
  sura: { url: 'models/chars/sura.glb', k: 1.03 },             // Altın Fırtına İmparatoru (siyah-altın zırhlı erkek)
  saman: { url: 'models/chars/saman.glb' },
  imparatorice: { url: 'models/chars/imparatorice.glb', k: 0.235 },   // Uçurum İmparatoriçesi: Büyücü sınıfının görünümü                    // Boşluk Hükümdarı (mor portal halkalı, dikenli siyah zırhlı kral; kılıcı kesildi)
  paladin: { url: 'models/chars/paladin.glb', k: 1.0, bilek: 0.72 },   // Paladin (Stylized Paladin): Şövalye tabanlı görünüm; tools/fbx2glb.py(DUMP) + prims2atlas.py + glbrig.py (tools/rig/paladin.json)
  diken_kralice: { url: 'models/chars/diken_kralice.glb', k: 1.0, noParts: true, headUp: 25 },   // Diken Kraliçesi (Neon Thorn Empress): Büyücü tabanlı görünüm; tools/charmeshy.py (tools/rig/diken_kralice.json). noParts: elbisesinin üstüne zırh plakası takılmaz; headUp: baş kaç derece doğrultulur (yere bakmasın)
  orman_ecesi: { url: 'models/chars/orman_ecesi.glb', k: 1.0, noParts: true },   // Fırtına Ecesi (Violet Thornwarden): kılıç becerileri v_*; tools/charmeshy.py (tools/rig/orman_ecesi.json)
  ay_buyucusu: { url: 'models/chars/ay_buyucusu.glb', k: 1.0, noParts: true },   // Ay Kılıççısı (Crescentbound Enchantress): kılıç becerileri y_*; tools/charmeshy.py (tools/rig/ay_buyucusu.json)
  nurcan: { url: 'models/chars/nurcan.glb', k: 1.0, noParts: true, headUp: 6 },   // Nurcan (Dark Thorn Queen Ultra): kendi becerileri r_*; tools/charmeshy.py (tools/rig/nurcan.json)
  // 9.407 üç erkek karakter; becerileri client/js/beceri/ içinde (h_*, a_*, j_*)
  gok_muhafizi: { url: 'models/chars/gok_muhafizi.glb', k: 1.0, noParts: true },   // Gök Muhafızı (Azure Warden)
  alev_lordu: { url: 'models/chars/alev_lordu.glb', k: 1.0, noParts: true },       // İkiz Alev Lordu (Eclipse of Twin Flames; katı alevler tools/alevayir.py ile ayrıldı)
  ak_ejder: { url: 'models/chars/ak_ejder.glb', k: 1.0, noParts: true },           // Ak Ejder Hükümdarı (Azure Dragon Sovereign)
  elf_golge: { url: 'models/chars/elf_golge.glb', k: 1.0, noParts: true, headUp: 18 },   // Gölge Elfi (Elf Assassin): Suikastçı tabanlı görünüm; tools/posechar.py (tools/rig/elf_golge.json)
  daelithra: { url: 'models/chars/daelithra.glb', k: 1.05, bilek: 0.8 },   // Daelithra (şeytan kız): Suikastçı tabanlı görünüm; tools/objatlas2glb.py + glbrig.py (tools/rig/daelithra.json)
  elf: { url: 'models/chars/elf.glb', k: 1.0 },                // Solgun Elf Suikastçısı: boss/yaratık modeli (mobs/solgun_elf.glb) tools/glbrig.py ile iskeletlendi (tools/rig/elf_suikastci.json)
  okcu: { url: 'models/chars/okcu.glb' },
  iblis: { url: 'models/chars/iblis.glb', k: 0.4 },   // Cehennem Ejder İblisi: Ejder Fatihi sınıfının görünümü                      // Kızıl Ejder Savaş Lordu (beyaz-kızıl zırhlı, kolunda ejder başı; kılıcı kesildi)
};
const charModels = {};   // cls -> { scene, calib, clips }
// karakter kalitesi: bilgisayarda (fare, büyük ekran) 4096 piksel dokulu sürüm (models/chars_hq),
// telefonda aynı ayrıntılı model 2048 piksel dokuyla (models/chars), Grafik: Düşük seçilirse hafif sürüm (models/chars_lq)
const GFX = (() => { try { return JSON.parse(localStorage.getItem('atabis_settings') || '{}').gfx; } catch (e) { return undefined; } })();
const HQ_CHARS = (() => {
  try {
    if (GFX === 0) return false;
    if (GFX === 2 && Math.min(screen.width, screen.height) >= 700) return true;
    return matchMedia('(pointer: fine)').matches && Math.min(screen.width, screen.height) >= 700;
  } catch (e) { return false; }
})();
const CHAR_DIR = HQ_CHARS ? '/chars_hq/' : GFX === 0 ? '/chars_lq/' : '/chars/';
// bekleme duruşu yana dönük (savaş duruşu): kalçayı dikey eksende 'deg' derece öne çevirir, gövde de onunla döner
function turnIdle(sc, clips, deg) {
  const idle = clips.find((c) => c.name === 'Idle'); if (!idle) return;
  let hip = null; sc.traverse((o) => { if (!hip && o.isBone && /Hips$/.test(o.name)) hip = o; });
  const t = hip && idle.tracks.find((x) => x.name === hip.name + '.quaternion'); if (!t) return;
  sc.updateMatrixWorld(true);
  const P = hip.parent.getWorldQuaternion(new THREE.Quaternion());
  const R = new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), THREE.MathUtils.degToRad(deg));
  const L = P.clone().invert().multiply(R).multiply(P), q = new THREE.Quaternion();
  for (let i = 0; i < t.values.length; i += 4) q.fromArray(t.values, i).premultiply(L).toArray(t.values, i);
}
// bekleme duruşunda bükük dizleri düzeltir (s: 0 aynen, 1 tamamen dik); ayaklar yerde kalsın diye kalça yükselir
function straightenIdle(sc, clips, s) {
  const idle = clips.find((c) => c.name === 'Idle'); if (!idle) return;
  const S = SkeletonUtils.clone(sc); S.updateMatrixWorld(true);
  const bones = {}; S.traverse((o) => { if (o.isBone) bones[o.name] = o; });
  const rest = {}; for (const [n, b] of Object.entries(bones)) rest[n] = b.quaternion.clone();
  const hip = Object.values(bones).find((b) => /Hips$/.test(b.name));
  const foot = Object.values(bones).find((b) => /LeftFoot$/.test(b.name));
  if (!hip || !foot) return;
  const footY = (clip) => {
    const m = new THREE.AnimationMixer(S); const a = m.clipAction(clip); a.play(); m.update(0); S.updateMatrixWorld(true);
    const y = foot.getWorldPosition(new V3()).y; a.stop(); m.uncacheRoot(S); return y;
  };
  const before = footY(idle);
  const q = new THREE.Quaternion(), r = new THREE.Quaternion();
  for (const t of idle.tracks) {
    const m = t.name.match(/^(.*(?:Left|Right)(?:UpLeg|Leg|Foot))\.quaternion$/); if (!m || !rest[m[1]]) continue;
    r.copy(rest[m[1]]);
    for (let i = 0; i < t.values.length; i += 4) { q.fromArray(t.values, i).slerp(r, s).toArray(t.values, i); }
  }
  const dy = before - footY(idle);              // ayak bu kadar aşağı indi -> kalça bu kadar kalkmalı
  const ht = idle.tracks.find((t) => t.name === hip.name + '.position'); if (!ht || !(dy > 0)) return;
  hip.parent.updateMatrixWorld(true);
  const w0 = hip.getWorldPosition(new V3()), p0 = hip.parent.worldToLocal(w0.clone()), p1 = hip.parent.worldToLocal(w0.clone().add(new V3(0, dy, 0)));
  const d = p1.sub(p0);
  for (let i = 0; i < ht.values.length; i += 3) { ht.values[i] += d.x; ht.values[i + 1] += d.y; ht.values[i + 2] += d.z; }
}
function sharpen(root) {   // dokular eğik açıdan da net görünsün (yüz, zırh deseni)
  root.traverse((o) => {
    // küçültülmüş dosyalarda sıralı indeks yok (köşeler üçgen başına ayrı): burada kurulur
    if (o.isMesh && o.geometry && !o.geometry.index) {
      const n = o.geometry.attributes.position.count;
      o.geometry.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(n).map((_, i) => i) : new Uint16Array(n).map((_, i) => i), 1));
    }
    if (!o.material) return; for (const m of [].concat(o.material)) for (const k of ['map', 'normalMap', 'emissiveMap']) if (m[k]) { m[k].anisotropy = MAX_ANISO; m[k].needsUpdate = true; } });
}
function loadGlb(url) { return new Promise((res) => loader.load(url, (g) => { sharpen(g.scene); res(g); }, undefined, (e) => { console.warn('Model yüklenemedi:', url, e); res(null); })); }
const modelReady = (async () => {
  const g = await loadGlb('models/Soldier.glb');
  if (!g) { console.warn('Model yüklenemedi, basit karakter kullanılacak'); return; }
  gltf = g;
  try { calib = calibrate(g.scene); FACE_OFFSET = calib.faceOffset; } catch (e) { console.warn('Kalibrasyon başarısız', e); calib = null; return; }
  // kılıç saldırı animasyonları (kullanıcının getirdiği 3 klip): Soldier'la aynı yöne çevrilir
  const atk = await loadGlb('models/anim/kilic_anim.glb');
  if (atk) { try { atk.scene.rotation.y = calibrate(atk.scene).faceOffset - calib.faceOffset; } catch (e) { console.warn('Kılıç animasyonu hazırlanamadı', e); } }
  // KinemIQ / Quaternius kılıç animasyonları (CC0): kılıçla bekleme, kılıç savurma, kılıçla savunma
  const kq = {};
  await Promise.all([['idle', 'kq_kilic_bekle'], ['slash', 'kq_kilic_vurus'], ['block', 'kq_kilic_blok'], ['death', 'kq_olum'], ['rage', 'kq_ofke']].map(async ([k, f]) => {
    const g2 = await loadGlb(`models/anim/${f}.glb`); if (!g2) return;
    try { g2.scene.rotation.y = calibrate(g2.scene).faceOffset - calib.faceOffset; kq[k] = g2; } catch (e) { console.warn('KinemIQ animasyonu hazırlanamadı', f, e); }
  }));
  await Promise.all(Object.entries(CHAR_MODELS).map(async ([cls, cfg]) => {
    let c = CHAR_DIR !== '/chars/' && await loadGlb(cfg.url.replace('/chars/', CHAR_DIR)); cfg.yol = c ? cfg.url.replace('/chars/', CHAR_DIR) : cfg.url; if (!c) c = await loadGlb(cfg.url); if (!c) return;   // yol: gerçekten yüklenen dosya (zırh maskesi ona göre)
    try {
      const sc = c.scene;
      // parça adı nesnede ya da üst gruplarında geçebilir (çok parçalı asa gibi)
      const part = (o, list) => { for (let q = o; q && q !== sc; q = q.parent) if (list.some((k) => q.name.toLowerCase().includes(k))) return true; return false; };
      // ölçüm sırasında asa ve dış çizgiyi gizle (boyu ve zemini yanlış hesaplamasın)
      const hidden = [];
      sc.traverse((o) => { if (o.isMesh && part(o, cfg.skip || [])) { hidden.push(o); o.visible = false; } });
      const c0 = calibrate(sc);
      sc.rotation.y = c0.faceOffset - calib.faceOffset;          // Soldier ile aynı yöne baksın
      const cc = calibrate(sc, cfg.k);
      for (const o of hidden) o.visible = true;
      sc.traverse((o) => {
        if (!o.isMesh) return;
        if (part(o, cfg.hide || [])) o.userData.hideWithWeapon = true;
        if (part(o, cfg.helm || [])) o.userData.ownHelmet = true;
        if (part(o, ['outline'])) o.userData.outline = true;
      });
      const moves = retargetClips(g.scene, sc, g.animations.filter((a) => a.name !== 'TPose'));
      if (cfg.straight) straightenIdle(sc, moves, cfg.straight);
      if (cfg.turn) turnIdle(sc, moves, cfg.turn);
      if (atk) moves.push(...atkClips(retargetClips(atk.scene, sc, atk.animations)));
      moves.push(...kqClips(sc, kq));
      if (cfg.headUp) liftHead(sc, moves, cfg.headUp);
      for (const k of Object.keys(cc)) if (cc[k] && cc[k].bone) cc[k] = correctFrame(cc[k], moves);
      charModels[cls] = { scene: sc, calib: cc, clips: moves, cfg };
    } catch (e) { console.warn('Karakter modeli hazırlanamadı', cls, e); }
  }));
})();

const FORTUNES = ['Kâhin: Kristal bu gece altın parlıyor; bir efsun nesnesi yolda.', 'Kâhin: +9 yolunda sabret; şans demirci ocağının yanında bekler.', 'Kâhin: Köprünün ötesinde bir boss uyanıyor. Hazırlıklı ol.', 'Kâhin: Yeşil yaprak topla, kutsama kağıdını sakın unutma.', 'Kâhin: Bu yıl yılbaşı hediyesi sana gülümsüyor.'];
// ---------- özel NPC modelleri ----------
// Işınlayıcı: kullanıcının eklediği ruh modeli (iskeletsiz, tek parça). Yüklenene kadar yer tutucu görünür.
const NPC_MODELS = {
  teleport: { url: 'models/npc/isinlayici.glb', height: 2.35, hover: 0.25, glow: '#9b6bff' },
  // köy NPC'lerinin her biri ayrı bir model (kullanıcının getirdikleri)
  blacksmith: { url: 'models/npc/demirci.glb', height: 1.85, anim: 'idle', still: true },
  potions: { url: 'models/npc/bilge.glb', height: 1.8, still: true },
  stable: { url: 'models/npc/ciftci.glb', height: 1.7, still: true },
  depot: { url: 'models/npc/mechanic.glb', height: 1.8, still: true },   // Depocu: tamirci
  oracle: { url: 'models/npc/kure.glb', height: 1.5, hover: 0.55, glow: '#8a5cff' },
  // Silahçı, Zırhçı, Kostümcü: oyundan kalkan insansı boss modelleri (her biri farklı)
  alchemist: { url: 'models/npc/simyaci.glb', height: 1.9, still: true },
  weapons: { url: 'models/npc/viking.glb', height: 1.85, still: true },   // Silahçı: Viking
  armor: { url: 'models/npc/barbarian.glb', height: 1.88, still: true },   // Zırhçı: Barbar
  cosmetics: { url: 'models/mobs/solgun_elf.glb', height: 1.95, still: true },
  guide: { url: 'models/npc/gezgin.glb', height: 1.85, still: true },
  kis: { url: 'models/mobs/kardan_adam.glb', height: 2.3, anim: 'Idle', still: true, ring: '#7fd8ff' },   // Kış Etkinliği Görevlisi: dost Kardan Adam   // Rehber: oyun hakkında bilgi verir
};
const npcModel = {};          // kind -> yüklenen sahne
const npcWaiting = {};        // kind -> modeli bekleyen NPC'ler
for (const [kind, cfg] of Object.entries(NPC_MODELS)) {
  loader.load(cfg.url, (g) => {
    g.scene.userData.clips = g.animations;
    g.scene.traverse((o) => {
      if (cfg.glow && o.isMesh && o.material && o.material.map) {
        // hafif kendi ışığıyla parlasın, karlı köyde de seçilsin
        o.material.emissive = new THREE.Color('#ffffff');
        o.material.emissiveMap = o.material.map;
        o.material.emissiveIntensity = 0.45;
        o.material.roughness = 0.6;
      }
    });
    npcModel[kind] = g.scene;
    for (const obj of npcWaiting[kind] || []) if (players[obj.id] === obj) dressNpc(obj, kind);
    npcWaiting[kind] = [];
  }, undefined, (e) => console.warn('NPC modeli yüklenemedi:', cfg.url, e));
}
function dressNpc(obj, kind) {
  const cfg = NPC_MODELS[kind], src = npcModel[kind];
  if (!src) { (npcWaiting[kind] = npcWaiting[kind] || []).push(obj); return false; }
  // eski görünümü kaldır (asker modeli ya da kapsül), halkayı ve savurma izini bırak
  for (const c of [...obj.group.children]) if (c !== obj.slash && !c.userData.keep) obj.group.remove(c);
  const model = cfg.anim ? SkeletonUtils.clone(src) : src.clone(true);
  model.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
  const box = new THREE.Box3().setFromObject(model);
  // iskeletli modellerde sınır kutusu bozuk çıkabilir (Noel Baba: kemikler cm, köprü ölçeği 0,01): sabit ölçek verilmişse onu kullan, ayaklar yerde
  const k = cfg.scale || cfg.height / Math.max(0.01, box.max.y - box.min.y);
  model.scale.setScalar(k);
  model.position.y = cfg.scale ? 0 : -box.min.y * k;
  model.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  const holder = new THREE.Group();
  holder.add(model);
  obj.group.add(holder);
  // yerde parlayan ışık halkası (ruh ve değerli eşya NPC'lerinde)
  let glow = null;
  if (cfg.glow || cfg.ring) {
    glow = new THREE.Mesh(new THREE.CircleGeometry(cfg.ring ? 0.9 : 1.3, 32), new THREE.MeshBasicMaterial({ color: cfg.glow || cfg.ring, transparent: true, opacity: 0.35, depthWrite: false }));
    glow.rotation.x = -Math.PI / 2; glow.position.y = 0.06;
    obj.group.add(glow);
  }
  obj.model = null; obj.mixer = null; obj.bones = null; obj.materials = [];
  obj.npcMixer = null;
  if (cfg.anim && src.userData.clips) {
    const clip = src.userData.clips.find((c) => c.name === cfg.anim) || src.userData.clips[0];
    if (clip) { obj.npcMixer = new THREE.AnimationMixer(model); obj.npcMixer.clipAction(clip).play(); obj.npcMixer.setTime(Math.random() * clip.duration); }
  }
  if (cfg.wander) {
    const cx = obj.group.position.x, cz = obj.group.position.z;
    obj.wander = { cx, cz, r: cfg.wander, tx: cx, tz: cz, wait: 1 + Math.random() * 2 };
  }
  obj.spirit = { holder, glow, hover: cfg.hover || 0, still: !!cfg.still, phase: Math.random() * 6 };
  obj.labelY = cfg.height + (cfg.hover || 0) + 0.45;
  return true;
}

function boneByName(root, name) {
  let found = null;
  root.traverse((o) => {
    if (found || !o.isBone) return;
    if (o.name.replace(/^mixamorig[:_]?/i, '') === name) found = o;
  });
  return found;
}
function basisQuat(x, y, z) {
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}
// dünya koordinatında istenen duruşu kemiğin kendi koordinatına çevir
function localTransform(bone, wPos, wQuat, wScale) {
  const m = new THREE.Matrix4().compose(wPos, wQuat, new V3(wScale, wScale, wScale));
  const l = bone.matrixWorld.clone().invert().multiply(m);
  const p = new V3(), q = new THREE.Quaternion(), s = new V3();
  l.decompose(p, q, s);
  return { p, q, s };
}
// modelin baktığı yönü, boyunu ve kılıç/zırh yerlerini dinlenme pozundan hesapla
function calibrate(root, kOver) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  root.traverse((o) => { if (o.isMesh && o.visible) box.expandByObject(o); });
  if (box.isEmpty()) box.setFromObject(root);
  const height = box.max.y - box.min.y;
  const k = kOver || height / 1.8;               // modelin 1 metresi
  const L = boneByName(root, 'LeftArm'), R = boneByName(root, 'RightArm');
  const handL = boneByName(root, 'LeftHand');
  const hand = boneByName(root, 'RightHand'), finger = boneByName(root, 'RightHandMiddle1') || boneByName(root, 'RightHandIndex1');
  const spine = boneByName(root, 'Spine2') || boneByName(root, 'Spine1') || boneByName(root, 'Spine');
  const head = boneByName(root, 'Head');
  const hips = boneByName(root, 'Hips');
  if (!L || !R || !hand || !spine || !head) throw new Error('kemikler bulunamadı');
  const pl = L.getWorldPosition(new V3()), pr = R.getWorldPosition(new V3());
  const up = new V3(0, 1, 0);
  const right = pr.clone().sub(pl); right.y = 0; right.normalize();
  const fwd = new V3().crossVectors(up, right).normalize();
  const faceOffset = -Math.atan2(fwd.x, fwd.z);

  const ph = hand.getWorldPosition(new V3());
  const grip = finger ? ph.clone().lerp(finger.getWorldPosition(new V3()), 0.6) : ph.clone();
  const qSword = basisQuat(up.clone(), fwd.clone(), right.clone().negate());
  const qBody = basisQuat(right.clone().negate(), up.clone(), fwd.clone());
  const ps = spine.getWorldPosition(new V3());
  const pHead = head.getWorldPosition(new V3());
  return {
    k, height, minY: box.min.y, faceOffset,
    sword: { bone: hand.name, ...localTransform(hand, grip, qSword, k) },
    swordL: handL ? { bone: handL.name, ...localTransform(handL, handL.getWorldPosition(new V3()).lerp((boneByName(root, 'LeftHandMiddle1') || handL).getWorldPosition(new V3()), 0.6), qSword, k) } : null,   // sol el (çift silah)
    chest: { bone: spine.name, ...localTransform(spine, ps.clone().addScaledVector(fwd, 0.02 * k).addScaledVector(up, -0.02 * k), qBody, k) },
    helmet: { bone: head.name, ...localTransform(head, pHead.clone().addScaledVector(up, 0.1 * k).addScaledVector(fwd, 0.01 * k), qBody, k) },
    padL: { bone: L.name, ...localTransform(L, pl.clone().addScaledVector(up, 0.05 * k), qBody, k) },
    padR: { bone: R.name, ...localTransform(R, pr.clone().addScaledVector(up, 0.05 * k), qBody, k) },
    // sınıf kostümleri için: sırt (pelerin/sadak), boyun ve kalça (cüppe/kemer)
    back: { bone: spine.name, ...localTransform(spine, ps.clone().addScaledVector(fwd, -0.13 * k).addScaledVector(up, 0.12 * k), qBody, k) },
    neck: { bone: spine.name, ...localTransform(spine, ps.clone().addScaledVector(up, 0.2 * k), qBody, k) },
    hips: hips ? { bone: hips.name, ...localTransform(hips, hips.getWorldPosition(new V3()), qBody, k) } : null,
    // uzuv çerçeveleri (kemik doğrultusunda): omuzluk, bileklik, uyluk plakası, dizlik
    shoulderL: limbFrame(root, 'LeftArm', 'LeftForeArm', 0.12, true, fwd, k),
    shoulderR: limbFrame(root, 'RightArm', 'RightForeArm', 0.12, true, fwd, k),
    foreL: limbFrame(root, 'LeftForeArm', 'LeftHand', 0.55, false, fwd, k),
    foreR: limbFrame(root, 'RightForeArm', 'RightHand', 0.55, false, fwd, k),
    thighL: limbFrame(root, 'LeftUpLeg', 'LeftLeg', 0.08, true, fwd, k),
    thighR: limbFrame(root, 'RightUpLeg', 'RightLeg', 0.08, true, fwd, k),
    shinL: limbFrame(root, 'LeftLeg', 'LeftFoot', 0.45, false, fwd, k),
    shinR: limbFrame(root, 'RightLeg', 'RightFoot', 0.45, false, fwd, k),
  };
}
// kemik boyunca hizalı çerçeve: y = kemikten çocuğuna (flip ise tersi), z = öne yakın, x = yana
function limbFrame(root, name, childName, t, flip, fwd, k) {
  const b = boneByName(root, name), c = boneByName(root, childName);
  if (!b || !c) return null;
  const a = b.getWorldPosition(new V3()), e = c.getWorldPosition(new V3());
  const y = e.clone().sub(a).normalize(); if (flip) y.negate();
  const z = fwd.clone().sub(y.clone().multiplyScalar(fwd.dot(y)));
  if (z.lengthSq() < 1e-6) z.set(0, 0, 1);
  z.normalize();
  const x = new V3().crossVectors(y, z).normalize();
  return { bone: b.name, ...localTransform(b, a.clone().lerp(e, t), basisQuat(x, y, z), k) };
}

// ---------- sınıf görünümleri: her sınıfın kendi silueti (Metin2'deki gibi ayırt edilsin) ----------
// Gövde oranı (genişlik), temel renk tonu ve bedene takılan kostüm parçaları.
const CLASS_LOOK = {
  savasci: { bulk: 1.08, tint: '#9a4a36' },
  ninja: { bulk: 0.92, tint: '#2c2f3c' },
  sura: { bulk: 1.0, tint: '#3e2c4e' },
  saman: { bulk: 0.97, tint: '#d8cfa8' },
  okcu: { bulk: 1.0, tint: '#3a2a30' },
  elf: { bulk: 0.92, tint: '#26242c' },
};
// ---------- ekipman görselleri (metre cinsinden) ----------
function swordMesh(def) {
  const g = new THREE.Group();
  const len = def.len || 0.9;
  const metal = new THREE.MeshStandardMaterial({ color: def.color, metalness: 0.7, roughness: 0.3,
    emissive: def.glow ? def.color : '#000000', emissiveIntensity: def.glow ? 0.45 : 0 });
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, len, 0.012), metal);
  blade.position.y = 0.06 + len / 2;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.12, 4), metal);
  tip.position.y = 0.06 + len + 0.06; tip.scale.z = 0.3;
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.035, 0.05), mat('#6b5530'));
  guard.position.y = 0.04;
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.16, 6), mat('#3a2a1c'));
  handle.position.y = -0.05;
  const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 5), mat('#6b5530'));
  pommel.position.y = -0.14;
  g.add(blade, tip, guard, handle, pommel);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}
function pickMesh(def) {      // kazma: ahşap sap, gri demir başlık, iki yana hafif aşağı kıvrık sivri uç
  const g = new THREE.Group(), len = (def.len || 0.9) * 1.25;
  const metal = new THREE.MeshStandardMaterial({ color: '#9aa0a6', metalness: 0.65, roughness: 0.38 });
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, len, 7), mat('#6b4a2e')); handle.position.y = len / 2 - 0.12;
  const hub = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.075), metal); hub.position.y = len - 0.14;
  g.add(handle, hub);
  for (const sx of [-1, 1]) {
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.34, 6), metal);
    sp.rotation.z = sx * (-Math.PI / 2 - 0.32); sp.position.set(sx * 0.2, len - 0.17, 0);
    g.add(sp);
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}
function daggerMesh(def) {
  return swordMesh({ ...def, len: def.len || 0.42 });
}
function staffMesh(def) {
  const g = new THREE.Group();
  const len = def.len || 1.5;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, len, 6), mat('#6b4a2e'));
  shaft.position.y = len / 2 - 0.35;
  const orbM = new THREE.MeshStandardMaterial({ color: def.color, emissive: def.color, emissiveIntensity: def.glow ? 0.8 : 0.3, roughness: 0.2 });
  const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.075, 1), orbM);
  orb.position.y = len - 0.3;
  const claw = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.012, 5, 10), mat('#6b5530'));
  claw.position.y = len - 0.3; claw.rotation.x = Math.PI / 2;
  g.add(shaft, orb, claw);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}
function bowMesh(def) {
  const g = new THREE.Group();
  const len = def.len || 1.2;
  const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, -len / 2, 0), new THREE.Vector3(0, 0, 0.28), new THREE.Vector3(0, len / 2, 0));
  const limb = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.02, 5, false),
    new THREE.MeshStandardMaterial({ color: def.color, roughness: 0.6, emissive: def.glow ? def.color : '#000000', emissiveIntensity: def.glow ? 0.4 : 0 }));
  const string = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, len, 3), mat('#e8e2d0'));
  g.add(limb, string);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}
function weaponMesh(def) {
  if (def.type === 'pickaxe') return pickMesh(def);
  if (def.model && ITEM_MODELS[def.model]) return itemModel(def.model, def.type === 'staff' ? staffMesh(def) : swordMesh(def));   // kullanıcının modeli
  if (def.type === 'dagger') return daggerMesh(def);
  if (def.type === 'staff') return staffMesh(def);
  if (def.type === 'bow') return bowMesh(def);
  return swordMesh(def);
}
function chestMesh(def) {
  const g = new THREE.Group();
  const plate = new THREE.MeshStandardMaterial({ color: def.plate, metalness: 0.5, roughness: 0.45 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.26), plate);
  g.add(body);
  if (def.trim) {
    const trimM = new THREE.MeshStandardMaterial({ color: def.trim, metalness: 0.8, roughness: 0.25 });
    const t1 = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.03, 0.27), trimM); t1.position.y = 0.14;
    const t2 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.3, 0.02), trimM); t2.position.z = 0.135;
    g.add(t1, t2);
  }
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.05, 0.27), mat('#3a2a1c')); belt.position.y = -0.17;
  g.add(belt);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}
function padMesh(def) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: def.trim || def.plate, metalness: 0.6, roughness: 0.35 }));
  m.scale.set(1.25, 0.7, 1.1); m.castShadow = true;
  return m;
}
function helmetMesh(def) {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: def.color, metalness: 0.65, roughness: 0.3 });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), m);
  dome.scale.set(1, 1.05, 1.08);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.128, 0.014, 6, 18), m);
  rim.rotation.x = Math.PI / 2; rim.position.y = -0.05;
  g.add(dome, rim);
  if (def.plume) {
    const pl = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.12, 0.24), mat(def.plume));
    pl.position.set(0, 0.16, -0.03);
    g.add(pl);
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}
function attach(p, info, mesh) {
  const bone = p.boneMap[info.bone];
  if (!bone) return;
  mesh.position.copy(info.p); mesh.quaternion.copy(info.q); mesh.scale.multiply(info.s);
  bone.add(mesh);
  p.equipMeshes.push(mesh);
}
// ---------- silah ve zırh aurası (Metin2'deki +9 parıltısı gibi) ----------
// Kademe yükseldikçe renk ve yoğunluk artar; efsanevi eşyalar altın parlar.
// eşyanın parıltısı: kademeye göre; +9 olan her eşya (Metin2 gibi) ayrıca parlar
// +5'ten +15'e her seviyenin kendi rengi ve gücü var; +9'dan sonra "plus9" (daha büyük halka ve kıvılcım), +15'te gökkuşağı
const UP_AURA = { 5: ['#9fd0ff', 0.3], 6: ['#7fe0ff', 0.4], 7: ['#6fffd0', 0.5], 8: ['#b6ff6a', 0.65], 9: ['#8fd8ff', 0.95], 10: ['#ffe36a', 1.05], 11: ['#ffb23a', 1.15], 12: ['#ff7a3a', 1.25], 13: ['#ff4a6a', 1.35], 14: ['#d05aff', 1.45], 15: ['#ffffff', 1.6] };
const RAINBOW = ['#ff5a5a', '#ffd23f', '#7dff6a', '#5ad8ff', '#b06bff', '#ff6adf'];
function brighten(c) { return '#' + new THREE.Color(c).lerp(new THREE.Color('#ffffff'), 0.28).getHexString(); }
function auraOf(def, up = 0, wcol = null) {
  if (!def) return null;
  if (def.tier == null && up < 5) return null;                     // evrim zinciri silahlarında 'tier' yok: sadece artıya göre parlar
  const base = def.tier == null ? null : auraOfTier(def);
  if (up < 5) return base;
  const [color, k] = UP_AURA[Math.min(up, 15)];
  const r = { color: up >= 9 && wcol ? brighten(wcol) : up >= 9 || !base ? color : base.color, k: (base ? base.k * 0.6 : 0) + k, plus9: up >= 9 };
  if (up >= 15) r.rainbow = true;
  return r;
}
function auraOfTier(def) {
  const leg = def.rarity >= 2;
  if (def.tier >= 15 || leg) return { color: '#ffd23f', k: leg ? 1.3 : 1.1 };
  if (def.tier >= 12) return { color: '#ff5a3a', k: 0.95 };
  if (def.tier >= 9) return { color: '#b06bff', k: 0.8 };
  if (def.tier >= 6) return { color: '#6fa8ff', k: 0.6 };
  return null;
}
const _av = new THREE.Vector3();
// ---- silah parlaması (+4..+9): sınıfa göre iki renkli enerji; seviye arttıkça kademeli güçlenir ----
// kademe 1: +4/+5 hafif parıltı · 2: +6/+7 hareketli ışık ve dalgalanma · 3: +8 güçlü ışık, parçacık, hafif hale · 4: +9 klasik parlama
const WPAL = { savasci: ['#ff3a2a', '#ffd23f'], sura: ['#a24bff', '#4a1485'], ninja: ['#5dff8f', '#f0fff4'], saman: ['#ffd23f', '#4aa8ff'], okcu: ['#ff7a2a', '#ffd23f'], elf: ['#9a5cff', '#dfe8ff'] };
const WPAL_DEF = ['#7fc8ff', '#ffffff'];   // normal silah: mavi-beyaz
function weaponAuraOf(def, up, cls, base) {
  if (!def || up < 4) return base;
  let [c1, c2] = WPAL[cls] || WPAL_DEF; const stage = up >= 9 ? 4 : up >= 8 ? 3 : up >= 6 ? 2 : 1;
  if (stage === 4) { c1 = '#' + new THREE.Color(base && base.color || '#bfe4ff').lerp(new THREE.Color('#ffffff'), 0.4).getHexString(); c2 = '#ffffff'; }   // +9: klasik Metin2 — silahın kendi rengine yakın, beyaza çalan ince parlama
  return { color: c1, color2: c2, stage, plus9: stage === 4, k: [0, 0.18, 0.3, 0.46, 0.62][stage], lightCol: c1, boltDots: c2 };
}
function glowTex() {
  if (glowTex.t) return glowTex.t;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const cx = cv.getContext('2d'), gr = cx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); cx.fillStyle = gr; cx.fillRect(0, 0, 64, 64);
  return (glowTex.t = new THREE.CanvasTexture(cv));
}
// +8/+9: bıçağın ortasında yoğunlaşan ışık; +9: bıçağı saran, dönen iki enerji halkası
function addWeaponExtras(wa, root, len) {
  const grp = new THREE.Group(); grp.renderOrder = 6; root.add(grp);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: wa.color, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.position.y = len * 0.5; glow.scale.setScalar(len * 0.7); grp.add(glow);
  wa.glow = glow; wa.rings = [];
  if (false) {   // +9 halkaları kaldırıldı (klasik Metin2 +9'da halka yok)
    for (let i = 0; i < 2; i++) {
      const m = new THREE.Mesh(new THREE.TorusGeometry(0.1 + i * 0.03, 0.006, 5, 22), new THREE.MeshBasicMaterial({ color: i ? wa.color2 : wa.color, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
      m.rotation.x = Math.PI / 2; m.userData.ph = i * 3.1; m.frustumCulled = false; grp.add(m); wa.rings.push(m);
    }
  }
  wa.extraGrp = grp;
}
// +9 silah: bıçak çevresinde çatırdayan mavi-beyaz şimşek ağları (Metin2 tarzı)
function addLightning(wa, root) {
  const grp = new THREE.Group(); grp.renderOrder = 6; root.add(grp);
  const mk = (col, op) => new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false });
  const cv = document.createElement('canvas'); cv.width = cv.height = 32; const cx = cv.getContext('2d'), gr = cx.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, '#fff'); gr.addColorStop(0.3, 'rgba(200,230,255,.8)'); gr.addColorStop(1, 'rgba(200,230,255,0)'); cx.fillStyle = gr; cx.fillRect(0, 0, 32, 32);
  const tex = new THREE.CanvasTexture(cv), bolts = [];
  for (let i = 0; i < 3; i++) {
    const n = 9, pos = new Float32Array(n * 3), geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const core = new THREE.Line(geo, mk('#ffffff', 0.4)), halo = new THREE.Line(geo, mk(wa.lightCol || '#7fc8ff', 0.22));
    const dots = new THREE.Points(geo, new THREE.PointsMaterial({ map: tex, color: wa.boltDots || '#bfe8ff', size: 0.06, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.scale.setScalar(1.04); core.frustumCulled = halo.frustumCulled = dots.frustumCulled = false;
    grp.add(halo, core, dots); bolts.push({ geo, pos, n, core, halo, dots });
  }
  wa.bolts = bolts; wa.boltT = 0; wa.boltGrp = grp;
}
function zapBolts(wa) {
  for (const b of wa.bolts) {
    const vis = Math.random() < 0.6; b.core.visible = b.halo.visible = b.dots.visible = vis; if (!vis) continue;
    const a = Math.random() * Math.PI * 2, rad = (wa.rad || 0.05) + Math.random() * (wa.radJ || 0.12), y0 = (wa.y0 || 0.05) + Math.random() * wa.len * 0.5, y1 = y0 + 0.25 + Math.random() * wa.len * 0.55;
    for (let i = 0; i < b.n; i++) {
      const k = i / (b.n - 1), j = (i === 0 || i === b.n - 1) ? 0 : 1;
      const th = a + k * (wa.rad ? 0.9 : 1.5 + Math.random() * 0.8);
      b.pos[i * 3] = Math.cos(th) * rad + (Math.random() - 0.5) * 0.09 * j;
      b.pos[i * 3 + 1] = y0 + (y1 - y0) * k;
      b.pos[i * 3 + 2] = Math.sin(th) * rad + (Math.random() - 0.5) * 0.09 * j;
    }
    b.geo.attributes.position.needsUpdate = true;
  }
}
// eşyanın üstüne hafif büyütülmüş, eklemeli parlayan bir kabuk
function addGlowShell(root, color, list, p9) {
  const meshes = [];
  root.traverse((o) => { if (o.isMesh && !o.userData.shell) meshes.push(o); });
  for (const o of meshes) {
    const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide });
    m.userData.p9 = !!p9;
    const sh = new THREE.Mesh(o.geometry, m);
    sh.userData.shell = true; sh.scale.setScalar(p9 ? 1.1 : 1.03); sh.renderOrder = 5;
    o.add(sh);
    list.push(m);
    if (p9) {   // klasik +9: ince, yoğun iç ışık + silahın kenarlarından yayılan yumuşak dış hale
      const m2 = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide });
      m2.userData.outer = true;
      const s2 = new THREE.Mesh(o.geometry, m2); s2.userData.shell = true; s2.scale.setScalar(1.26); s2.renderOrder = 5; o.add(s2); list.push(m2);
    }
  }
}
function setupAuras(p, wMesh, w, a) {
  p.auraMats = [];
  p.weaponAura = null; p.armorAura = null; p.bodyBolt = null;
  const ups = (p.look && p.look.up) || {};
  const wcol = w && w.color && w.color !== '#ffffff' ? w.color : null;
  const wa = weaponAuraOf(w, ups.weapon || 0, p.cls, auraOf(w, ups.weapon || 0, wcol)), aa = null;   // zırh parlamaz: yalnız silahlar parlar
  void auraOf;   // silah: +4'ten itibaren sınıf renkleriyle kademeli parlar
  const mkAura = (mesh) => {   // bir silah (çift hançerde iki el için ayrı) parlama nesnesi
    const A = { ...wa, mesh, len: (w.len || 1.0) + 0.1, acc: 0 };
    if (wa.stage || w.dual) { A.stage = A.stage || 1; A.shellMats = []; A.cA = new THREE.Color(wa.color); A.cB = new THREE.Color(wa.color2); }
    const go = () => addGlowShell(mesh, wa.color, A.stage ? A.shellMats : p.auraMats, A.plus9);
    let ready = null;
    mesh.traverse((o) => { if (o.userData && o.userData.ready) ready = o.userData.ready; });
    if (ready) ready.then(go); else go();
    // (+9 şimşekleri kaldırıldı: klasik Metin2 +9 yalnız kenar ışığı + hafif kıvılcım)
    // (+9 uzun mavi ışık sütunu kaldırıldı: kılıcın üstünde uzun çubuk gibi duruyordu; parlama kabuğu + şimşek + halkalar kaldı)
    if (A.stage >= 3) addWeaponExtras(A, mesh, A.len);
    return A;
  };
  p.weaponAuraL = null;
  if (wa && wMesh) {
    p.weaponAura = mkAura(wMesh);
    if (p.wMeshL) p.weaponAuraL = mkAura(p.wMeshL);   // çift hançer: sol hançer de aynı +9 parlamasıyla
  }
  if (aa) {
    p.armorAura = { ...aa, acc: 0, ph: Math.random() * 6 };
    // ayak altında hafif halka
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.95, 40), new THREE.MeshBasicMaterial({ color: aa.color, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05;
    p.group.add(ring); p.equipMeshes.push(ring);
    p.auraMats.push(ring.material);
    p.armorAura.ring = ring;
    if (aa.plus9) {          // +9 zırh: vücut çevresinde (kol, bacak, gövde) çatırdayan şimşekler
      const bb = { len: 1.45, rad: 0.34, radJ: 0.16, y0: 0.1, lightCol: '#7fc8ff' };
      addLightning(bb, p.group); p.equipMeshes.push(bb.boltGrp); p.bodyBolt = bb;
    }
  }
}
// +9 zırh: Hologram Dissolve tarzı efekt — zırhın üstünde yukarı süpüren parlak kenar, tarama çizgileri ve titreyen bloklar
const holoU = { uT: { value: 0 } };
function holoMat(y0, y1) {
  const m = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.FrontSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uT = holoU.uT; sh.uniforms.uY0 = { value: y0 }; sh.uniforms.uY1 = { value: y1 };
    sh.vertexShader = 'varying vec3 vHP;\n' + sh.vertexShader.replace('#include <skinning_vertex>', '#include <skinning_vertex>\n vHP = transformed;');
    sh.fragmentShader = 'varying vec3 vHP; uniform float uT; uniform float uY0; uniform float uY1;\nfloat hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\n' + sh.fragmentShader.replace('#include <dithering_fragment>', `
      float h = clamp((vHP.y - uY0) / max(0.0001, uY1 - uY0), 0.0, 1.0);
      float sw = fract(uT * 0.32) * 1.5 - 0.25;                     // aşağıdan yukarı süpüren dalga
      float edge = smoothstep(0.07, 0.0, abs(h - sw));
      float trail = smoothstep(0.0, 0.45, sw - h) * smoothstep(0.7, 0.0, sw - h) * 0.45;
      float scan = step(0.55, fract(h * 55.0 - uT * 1.8)) * 0.1;
      vec2 bl = floor(vec2(vHP.x + vHP.z, h) * vec2(14.0, 20.0) + floor(uT * 7.0));
      float flick = step(0.9, hh(bl)) * 0.35;                        // titreyen bloklar
      float k = 0.04 + scan + trail * 0.8 + flick + edge * 1.4;
      vec3 col = mix(vec3(0.08, 0.7, 1.0), vec3(0.75, 1.0, 1.0), clamp(edge + flick, 0.0, 1.0));
      gl_FragColor = vec4(col * k, 1.0);
      #include <dithering_fragment>`);
  };
  return m;
}
// +9 eşya (zırh veya silah): Metin2'deki gibi ayak altında dönen gökkuşağı/camgöbeği halka, gövdeyi saran ışık sütunu, yükselen kıvılcımlar
let p9Tex = null;
function p9Textures() {
  if (p9Tex) return p9Tex;
  const mk = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const ring = mk(128, 128, (x, w) => {   // dönen renkli halka (koni renk geçişi + radyal solma)
    const cx = w / 2, cols = ['#35e8ff', '#7a6bff', '#ff6bd6', '#ffe36b', '#6bff9a', '#35e8ff'];
    const g = x.createConicGradient ? x.createConicGradient(0, cx, cx) : null;
    if (g) { cols.forEach((c, i) => g.addColorStop(i / (cols.length - 1), c)); x.fillStyle = g; } else x.fillStyle = '#6fe8ff';
    x.fillRect(0, 0, w, w); x.globalCompositeOperation = 'destination-in';
    const r = x.createRadialGradient(cx, cx, 0, cx, cx, cx); r.addColorStop(0, 'rgba(0,0,0,0)'); r.addColorStop(0.5, 'rgba(0,0,0,0.25)'); r.addColorStop(0.78, 'rgba(0,0,0,1)'); r.addColorStop(0.95, 'rgba(0,0,0,0.35)'); r.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = r; x.fillRect(0, 0, w, w);
  });
  const beam = mk(8, 128, (x, w, h) => { const g = x.createLinearGradient(0, h, 0, 0); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(0.35, 'rgba(255,255,255,.4)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
  return (p9Tex = { ring, beam });
}
function buildP9Fx(p) {
  const T = p9Textures(), g = new THREE.Group(); g.renderOrder = 7;
  const add = (o) => { o.frustumCulled = false; g.add(o); return o; };
  const mat = (map, op) => new THREE.MeshBasicMaterial({ map, color: '#ffffff', transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const r1 = add(new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), mat(T.ring, 0.85))), r2 = add(new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), mat(T.ring, 0.9)));
  r1.rotation.x = r2.rotation.x = -Math.PI / 2; r1.position.y = 0.06; r2.position.y = 0.08;
  const beam = add(new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.8, 2.9, 20, 1, true), mat(T.beam, 0.5))); beam.position.y = 1.45;
  const glow = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: '#7fe8ff', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })));
  glow.position.y = 1.1; glow.scale.setScalar(2.8);
  const N = 14, pos = new Float32Array(N * 3), seed = [];
  for (let i = 0; i < N; i++) seed.push({ a: Math.random() * 6.28, r: 0.35 + Math.random() * 0.55, s: 0.5 + Math.random() * 0.9, h: Math.random() * 2.6 });
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const sparks = add(new THREE.Points(pg, new THREE.PointsMaterial({ map: glowTex(), color: '#c8f6ff', size: 0.22, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })));
  p.group.add(g);
  return { g, r1, r2, beam, glow, sparks, pos, seed, N };
}
function updateP9Fx(p, t, dt) {
  const up = (p.look && p.look.up) || {};
  const on = false;   // karakter üstü ışık (halka/sütun/parıltı) kaldırıldı: +9'da yalnız silah mavi parlar
  if (!on) { if (p.p9fx) { p.p9fx.g.removeFromParent(); p.p9fx = null; } return; }
  const me = players[myId];
  const near = !me || p === me || Math.hypot(me.group.position.x - p.group.position.x, me.group.position.z - p.group.position.z) < 40;
  if (!p.p9fx) { if (!near) return; p.p9fx = buildP9Fx(p); }
  const f = p.p9fx; f.g.visible = near && !p.dead; if (!f.g.visible) return;
  f.r1.rotation.z += dt * 0.9; f.r2.rotation.z -= dt * 1.5;
  const hue = (t * 0.12) % 1, c = new THREE.Color().setHSL(0.5 + Math.sin(t * 0.8) * 0.12, 1, 0.62);
  f.beam.material.color.copy(c); f.glow.material.color.copy(c.clone().offsetHSL(0.12, 0, 0.05));
  const pulse = 0.5 + 0.5 * Math.sin(t * 3);
  f.beam.material.opacity = 0.34 + pulse * 0.2; f.glow.material.opacity = 0.4 + pulse * 0.25; f.glow.scale.setScalar(2.5 + pulse * 0.5);
  f.beam.scale.set(1 + pulse * 0.06, 1, 1 + pulse * 0.06);
  for (let i = 0; i < f.N; i++) { const s = f.seed[i]; s.h += dt * s.s; if (s.h > 2.7) s.h = 0; s.a += dt * 1.4; f.pos[i * 3] = Math.cos(s.a) * s.r; f.pos[i * 3 + 1] = s.h; f.pos[i * 3 + 2] = Math.sin(s.a) * s.r; }
  f.sparks.geometry.attributes.position.needsUpdate = true;
}
function updateHolo(p, t) {
  const up = (p.look && p.look.up && p.look.up.armor) || 0;
  const src = null;   // zırh holo parıltısı kaldırıldı
  if (p.holo && p.holo.userData.src !== src) { p.holo.removeFromParent(); p.holo.material.dispose(); p.holo = null; }
  if (src && !p.holo) {
    const g = src.geometry; if (!g.boundingBox) g.computeBoundingBox();
    const h = new THREE.SkinnedMesh(g, holoMat(g.boundingBox.min.y, g.boundingBox.max.y));
    h.position.copy(src.position); h.quaternion.copy(src.quaternion); h.scale.copy(src.scale);
    h.bind(src.skeleton, src.bindMatrix); h.frustumCulled = false; h.renderOrder = 6; h.userData.src = src;
    src.parent.add(h); p.holo = h;
  }
  holoU.uT.value = t;
}
function potionVfx(col) { const me = players[myId]; if (me) fx.vtPotion(me.group.position, col || undefined); }   // col: içilen iksirin rengi (kırmızı/mavi/yeşil)
function updateAuras(p, dt, t) {
  if (!p.weaponAura && !p.armorAura) return;
  const me = players[myId];
  const near = !me || p === me || Math.hypot(me.group.position.x - p.group.position.x, me.group.position.z - p.group.position.z) < 45;
  const pulse = 0.5 + 0.5 * Math.sin(t * 3.2 + (p.armorAura ? p.armorAura.ph : 0));
  for (const m of p.auraMats || []) m.opacity = m.userData.cyl ? 0.12 + pulse * 0.16 : m.userData.p9 ? 0.08 + pulse * 0.06 : (m.type === 'MeshBasicMaterial' && m.side === THREE.BackSide ? 0.08 : 0.07) + pulse * 0.07;
  if (!near || p.dead) return;
  for (const wa of [p.weaponAura, p.weaponAuraL]) {
    if (!wa) continue;
  if (wa && wa.stage && wa.shellMats && !p.dead) {
    // nefes alır gibi yavaşça artıp azalan parlama; +6'dan itibaren iki renk arasında akan ışık
    const st = wa.stage, br = 0.5 + 0.5 * Math.sin(t * 1.2 + (p.armorAura ? p.armorAura.ph : 0)), fl = 0.5 + 0.5 * Math.sin(t * (st === 2 ? 2.2 : 1.4));   // yavaş, yumuşak nefes
    const hit = (p.atkT > 0 || p.swingT > 0 || p.castT > 0) ? 1 : 0; wa.boost = (wa.boost || 0) + (hit - (wa.boost || 0)) * Math.min(1, dt * (hit ? 18 : 5));   // saldırıda parlama kısa süre artar
    const bo = 1 + wa.boost * 1.6;
    const base = [0, 0.03, 0.04, 0.055, 0.5][st], amp = [0, 0.01, 0.015, 0.02, 0.14][st];   // hafif, ince aura (%65 azaltıldı)
    for (const m of wa.shellMats) { m.opacity = (base + amp * br) * bo * (m.userData.outer ? 0.4 : 1); if (st >= 2) m.color.copy(wa.cA).lerp(wa.cB, fl * (st >= 4 ? 0.7 : 0.45)); }
    if (wa.glow) {
      wa.glow.material.opacity = wa.plus9 ? (0.2 + 0.1 * br) * (1 + (wa.boost || 0) * 1.2) : 0.03 + 0.05 * br; wa.glow.scale.setScalar(wa.len * ((wa.plus9 ? 0.6 : 0.4) + 0.08 * br)); wa.glow.material.color.copy(wa.cA).lerp(wa.cB, fl * 0.4);
      for (const r of wa.rings) {   // +9: bıçak boyunca yükselen, genişleyip sönen enerji dalgaları
        const u = ((t * 0.7 + r.userData.ph) % 1 + 1) % 1;
        r.position.y = 0.08 + u * wa.len * 0.9; r.scale.setScalar(0.55 + u * 0.15); r.material.opacity = 0.16 * Math.sin(u * Math.PI);
      }
    }
  }
  if (wa && wa.mesh.parent) {
    if (wa.bolts) { wa.boltT -= dt; if (wa.boltT <= 0) { wa.boltT = 0.16 + Math.random() * 0.2; zapBolts(wa); } }
    // bıçak boyunca kıvılcımlar
    wa.acc += dt * 10 * wa.k * (1 + (wa.boost || 0) * 2.5);
    while (wa.acc > 1) {
      wa.acc -= 1;
      _av.set((Math.random() - 0.5) * 0.04, 0.1 + Math.random() * wa.len, 0);
      wa.mesh.localToWorld(_av);
      const up2 = wa.stage >= 3;   // +8/+9: kenarlardan yukarı yükselen enerji parçacıkları, iki renk
      fx.emit(_av.x, _av.y, _av.z, { vx: (Math.random() - 0.5) * 0.4, vy: (up2 ? 0.3 : 0.15) + Math.random() * (up2 ? 0.3 : 0.2), vz: (Math.random() - 0.5) * 0.4, color: wa.rainbow ? RAINBOW[Math.floor(t * 8) % 6] : (wa.color2 && Math.random() < 0.4 ? wa.color2 : wa.color), size: 0.07 * wa.k + 0.035, life: up2 ? 0.55 : 0.4, drag: 2.5 });
    }
  }
  }
  const bb = p.bodyBolt;
  if (bb) { bb.boltT -= dt; if (bb.boltT <= 0) { bb.boltT = 0.06 + Math.random() * 0.08; zapBolts(bb); } }
  const aa = p.armorAura;
  if (aa) {
    // gövdeyi saran yükselen ışık sarmalı
    aa.acc += dt * 14 * aa.k;
    const g = p.group.position;
    while (aa.acc > 1) {
      aa.acc -= 1;
      const ang = t * 3 + Math.random() * Math.PI * 2, r = 0.45 + Math.random() * 0.15;
      fx.emit(g.x + Math.cos(ang) * r, 0.15 + Math.random() * 0.4, g.z + Math.sin(ang) * r, { vx: -Math.sin(ang) * 0.6, vy: 1.1 + Math.random() * 0.8, vz: Math.cos(ang) * 0.6, color: aa.rainbow ? RAINBOW[Math.floor(t * 6 + ang) % 6] : aa.color, size: 0.16 * aa.k, life: 1.1, drag: 0.6 });
    }
    if (aa.ring) aa.ring.rotation.z += dt * 0.8;
  }
}

// ---------- Solgun Elf görünümü: mor-siyah zırh boyası, ışıklı mor gözler, sivri kulaklar, karanlık aura ----------
const _ev = new THREE.Vector3();
function elfLook(p) {
  const dark = new THREE.Color('#1f1d24'), glow = new THREE.Color('#000000');   // mor boya azaltıldı: model kendi rengiyle görünür
  p.model.traverse((o) => {
    if (!o.isMesh || o.userData.outline) return;
    for (const m of [].concat(o.material)) {
      if (!m.userData.base) continue;
      m.color.copy(m.userData.base).lerp(dark, 0.05);
      if (m.emissive) { m.emissive.copy(glow); m.emissiveIntensity = 0; }
    }
  });
  return;   // kendi modelinin kulak/gözü var (mobs/solgun_elf.glb); ek parça gerekmez
  if (p.elfMeshes) return;
  const head = p.boneMap.mixamorigHead || Object.values(p.boneMap).find((b) => /head$/i.test(b.name));
  if (!head) return;
  p.group.updateMatrixWorld(true);
  head.getWorldScale(_ev);
  const u = 1 / (_ev.x || 1);                 // metre -> kemik birimi
  const root = new THREE.Group(); root.scale.setScalar(u);
  const earMat = new THREE.MeshStandardMaterial({ color: '#4a3a66', roughness: 0.6, emissive: '#2a0f55', emissiveIntensity: 0.4 });
  for (const sd of [1, -1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.24, 6), earMat);
    ear.position.set(sd * 0.105, 0.13, -0.01);
    ear.rotation.set(0, 0, -sd * 1.15); ear.rotation.y = sd * 0.25;
    ear.scale.set(1, 1, 0.45);
    root.add(ear);
    // parlayan mor göz
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), new THREE.MeshBasicMaterial({ color: '#d9a0ff' }));
    eye.scale.set(1.5, 0.6, 0.5); eye.position.set(sd * 0.045, 0.1, 0.095); eye.rotation.z = sd * 0.25;
    root.add(eye);
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 6), new THREE.MeshBasicMaterial({ color: '#8a2cff', transparent: true, opacity: 0.55, depthWrite: false }));
    halo.scale.set(1.6, 0.8, 0.6); halo.position.copy(eye.position); halo.rotation.z = eye.rotation.z;
    root.add(halo);
  }
  head.add(root);
  p.elfMeshes = root;
}

function applyLook(p, look) {
  p.look = look || {};
  applyCosmetics(p);
  const calib = p.calib || calibBase();
  if (!p.model || !calib) return;
  for (const m of p.equipMeshes) { m.parent && m.parent.remove(m); if (m.userData && m.userData.armor && !m.userData.shared && m.geometry) m.geometry.dispose(); }
  p.equipMeshes = [];
  const kstm = ITEMS[p.look.costume];   // 9.418: giyim kostümü (palto, elbise) zırhın yerine görünür; zırhın gücü sunucuda aynen sayılır
  const w = ITEMS[p.look.weapon], a = kstm && kstm.giyim ? kstm : cinsEsya(ITEMS[p.look.armor], kadinMi((p.look && p.look.skin) || p.skin, p.cls)), h = ITEMS[p.look.helmet];
  let wMesh = null;
  if (w) { wMesh = weaponMesh(w); attach(p, calib.sword, wMesh); wMesh.visible = !p.rod; }
  p.wMesh = wMesh; p.wMeshL = null; { const sp = w && w.model && ITEM_MODELS[w.model]; p.ikiel = sp && sp.ikiel ? sp : null; }
  // yüz maskesi: baş kemiğine, kafanın ölçüsüne göre oturtulur (mask.js)
  { const mk = ITEMS[p.look.mask], tok = p._maskTok = (p._maskTok || 0) + 1;
    const head = p.boneMap && (p.boneMap.mixamorigHead || Object.values(p.boneMap).find((b) => /head$/i.test(b.name)));
    if (mk && mk.model && head) loadModel(`models/items/${mk.model}.glb`).then((scene) => {
      if (p._maskTok !== tok || !p.model) return;
      const node = scene.children[0], dims = (node && node.userData && node.userData.dims) || [1, 1.3, 0.6];
      const r = fitMask(p.model, head, scene, dims, MASK_FIT[p.cls] || MASK_FIT[p.skin] || {});
      if (r) p.equipMeshes.push(r.frame);
    }).catch((e) => console.warn('Maske takılamadı', e)); }
  { const sp = w && w.type === 'staff' && w.model && ITEM_MODELS[w.model];   // asa: ucunda sürekli büyü parıltısı
    p.staffSpec = w && w.type === 'staff' ? { tip: sp ? sp.len * (1 - sp.grip) - 0.04 : (w.len || 1.5) - 0.3, col: w.color, big: w.model === 'sihirli_asa' } : null; p.isStaff = !!p.staffSpec; }
  { const up9 = ((p.look && p.look.up && p.look.up.weapon) || 0) >= 9, sp2 = w && w.model && ITEM_MODELS[w.model];   // +9 silah: Sihirli Asa'daki gibi ucunda dönen ışık noktaları, parıltı ve akan kıvılcımlar
    p.plusSpecL = null; p.plusSpec = up9 && w && w.type !== 'staff' && w.type !== 'bow' ? { tip: sp2 ? sp2.len * (1 - sp2.grip) - 0.04 : (w.len || 1.0) - 0.2, col: (p.weaponAura && p.weaponAura.color) || w.color || '#bfe4ff', big: true } : null; }
  if (w && (w.dual || /Hançer/i.test(w.name || '')) && calib.swordL) { const l = weaponMesh(w); attach(p, calib.swordL, l); l.visible = !p.rod; p.wMeshL = l; }   // Suikastçı silahları iki elde
  const cos = null;   // kostümler kaldırıldı: takılı olsa da görünmez
  if (p.custom) {
    // giyilebilir kostüm/zırh karakterin üstünde görünür (kostüm zırhı örter); öbür kostümler kıyafeti boyar
    const wornOf = (d) => (d && d.model && WORN.has(d.model) ? d.model : null);
    const cosWorn = null;   // tüm bedeni değiştiren takım kullanılmaz: karakterin kendi modeli (yüz, saç, beden) hep kalır
    dressWorn(p, cosWorn);
    // zırh: omuzluk, göğüslük, kol, kemer, bacak parçaları karakterin kendi kemiklerine bağlanır (kemikle birlikte hareket eder)
    // zırh giyilince karakterin kendi kıyafeti kalkar (soy.js: yüz, saç, taç ve eller kalır), yerine zırhın gerçek modeli gelir; çıkarınca kendi kıyafeti döner
    { const tok = p._armTok = (p._armTok || 0) + 1, cfg = p.charCfg || {}, temel = (o) => o.userData.baseGeo || (o.userData.baseGeo = o.geometry);
      const soyun = (L) => p.model.traverse((o) => { if (!o.isSkinnedMesh || o.userData.armor || o.userData.outline) return; const b = temel(o); o.geometry = (L && soyGeo(b, L)) || b; });
      soyun(null);
      if (a && a.model && p.bodyMesh) {
        p.group.updateWorldMatrix(true, false); const fq = p.group.getWorldQuaternion(new THREE.Quaternion());
        (async () => {
          const L = await soyMaske(cfg.yol || cfg.url), soy = !!(L && soyGeo(temel(p.bodyMesh), L)); if (!soy && cfg.noParts) return;
          const list = await buildArmorParts(p.bodyMesh, fq, a, p.look.armor, { soy, bilek: cfg.bilek });
          if (p._armTok !== tok || !p.model) { for (const o of list) { o.parent && o.parent.remove(o); if (!o.userData.shared && o.geometry) o.geometry.dispose(); } return; }
          if (soy && list.length) soyun(L); for (const o of list) p.equipMeshes.push(o);
        })().catch((e) => console.warn('Zırh giydirilemedi', e));
      } }
    p.model.traverse((o) => {
      if (!o.isMesh || o.userData.outline) return;
      for (const m of [].concat(o.material)) {
        if (!m.userData.base) continue;
        m.color.copy(m.userData.base);
        if (m.emissive) m.emissive.set('#000000'), m.emissiveIntensity = 0;
      }
    });
    // kendi kıyafeti olan karakter: kostüm parçası ve renk boyası yok; silah takılıysa kendi asası gizlenir
    // miğfer ve kalkan karakterde görünmez: takılınca sadece güç verir (modelin kendi başlığı hep görünür)
    p.model.traverse((o) => { if (o.userData.hideWithWeapon) o.visible = !w; if (o.userData.ownHelmet) o.visible = true; });
    p.capes = []; p.robe = null;
    if (p.cls === 'elf') elfLook(p);
    setupAuras(p, wMesh, w, a);
    return;
  }
  // sınıfa göre vücut oranı ve renk; zırh varsa onun rengi ağır basar
  const cl = CLASS_LOOK[p.cls];
  // alttaki modeli sınıfın koyu iç giysisine doğru karart; metal parçalar zırhın rengini alır
  const under = undersuitColor(p.cls);
  const tint = new THREE.Color(under || '#ffffff');
  for (const m of p.materials) m.color.copy(m.userData.base).lerp(tint, under ? 0.6 : 0);
  if (p.model && p.model.parent && cl) { const base = 1 / calib.k; p.model.parent.scale.set(base * cl.bulk, base, base * cl.bulk); }
  p.capes = [];
  p.robe = null;
  const outfit = cl ? buildOutfit(p.cls, { metal: cos && cos.tint ? cos.tint : null, tier: null, legendary: !!cos, hasHelmet: false }) : [];
  for (const [where, mesh] of outfit) {
    if (!calib[where]) continue;
    attach(p, calib[where], mesh);
    if (mesh.userData.cape) p.capes.push(mesh);
    if (mesh.userData.robe) p.robe = mesh;
  }
  if (false && a && a.plate) {
    // sınıflı karakterde zırh, takımın kendisidir (renk ve süs); sınıfsızlarda eski göğüslük
    if (!CLASS_LOOK[p.cls]) { attach(p, calib.chest, chestMesh(a)); attach(p, calib.padL, padMesh(a)); attach(p, calib.padR, padMesh(a)); }
  }
  // miğfer ve kalkan karakterde görünmez: takılınca sadece güç verir
  setupAuras(p, wMesh, w, a);
}

// giysiyi karakterin kendi iskeletine bağlar; örttüğü beden üçgenleri gizlenir
function dressWorn(p, key, tint) {
  const wk = key ? key + '|' + (tint || '') : null;
  if ((p.worn ? p.worn.wk : null) === wk) return;
  const body = p.bodyMesh;
  if (p.worn) {
    if (p.worn.mesh) { p.worn.mesh.removeFromParent(); if (p.worn.mat) p.worn.mat.dispose(); }
    if (p.holo) { p.holo.removeFromParent(); p.holo = null; }
    if (p.worn.tubes) p.worn.tubes.forEach((t) => t.removeFromParent());
    if (body) body.geometry = body.userData.baseGeo;
    p.worn = null;
  }
  if (!key || !body) return;
  const cur = p.worn = { key, wk, mesh: null };
  loadWorn(key, p.skin ? null : p.cls).then((w) => {
    if (!w || p.worn !== cur || !body.parent) return;
    const names = body.skeleton.bones.map((x) => x.name);
    // zırhın hangi bölgeleri örttüğü: zırh üçgenlerinin baskın kemiğinden bulunur
    const wg = w.geometry, wi = wg.attributes.skinIndex, ww = wg.attributes.skinWeight, ix = wg.index.array;
    const domOf = (ia, wa, v) => { let bi = 0, bw = -1; for (let k = 0; k < 4; k++) if (wa.getComponent(v, k) > bw) { bw = wa.getComponent(v, k); bi = ia.getComponent(v, k); } return bi; };
    const wornCnt = new Map(), bodyCnt = new Map();
    const headTri = new Uint8Array(ix.length / 3);
    for (let t = 0; t < headTri.length; t++) {
      const bi = domOf(wi, ww, ix[t * 3]);
      // üçgenin herhangi bir köşesi baş/boyun kemiğine belirgin bağlıysa (yaka, kapüşon kenarı) yüzü örtmesin diye atılır
      let hw = 0;
      for (let c = 0; c < 3 && !hw; c++) { const v = ix[t * 3 + c]; let sum = 0; for (let k = 0; k < 4; k++) if (/Head|Neck/i.test(names[wi.getComponent(v, k)] || '')) sum += ww.getComponent(v, k); if (sum > 0.3) hw = 1; }
      if (hw || /Head|Neck/i.test(names[bi] || '')) headTri[t] = 1; else wornCnt.set(bi, (wornCnt.get(bi) || 0) + 1);
    }
    const bg = body.userData.baseGeo, bix = bg.index.array;
    for (let t = 0; t < bix.length / 3; t++) { const bi = domOf(bg.attributes.skinIndex, bg.attributes.skinWeight, bix[t * 3]); bodyCnt.set(bi, (bodyCnt.get(bi) || 0) + 1); }
    // yüz, saç ve boyun her zaman karakterin kendisidir; zırhın baş/boyun parçası atılır
    if (!w.noHead) {
      const keepIx = []; for (let t = 0; t < headTri.length; t++) if (!headTri[t]) keepIx.push(ix[t * 3], ix[t * 3 + 1], ix[t * 3 + 2]);
      w.noHead = wg.clone(); w.noHead.setIndex(keepIx);
    }
    // zırha özel malzeme: eşyanın rengi metale işlenir; belirgin metal parlaklığı, kenar/süs detayları için hafif kendi ışığı
    const wm = w.material.clone(); cur.mat = wm;
    if (tint && /^kostum_/.test(key) === false) {
      if (wm.color) wm.color.lerp(new THREE.Color(tint), 0.4);
      if ('metalness' in wm) { wm.metalness = Math.max(wm.metalness || 0, 0.7); wm.roughness = Math.min(wm.roughness == null ? 0.6 : wm.roughness, 0.42); }
      if (wm.emissive) { wm.emissive.set(wm.color ? wm.color.getHex() : tint); wm.emissiveIntensity = 0.06; }
    }
    const m = new THREE.SkinnedMesh(w.noHead, wm);
    m.position.copy(body.position); m.quaternion.copy(body.quaternion); m.scale.copy(body.scale);
    m.bind(body.skeleton, body.bindMatrix);
    m.frustumCulled = false; m.castShadow = true;
    body.parent.add(m);
    // önce kendi kıyafeti çıkar: gövde ve kollar/bacaklar gizlenir; baş/boyun hep kalır, el ve ayak zırhta yoksa karakterin kendisi kalır
    // zırhın örttüğü kemikler (örtüm oranı yeterli) için gövde gizlenir; zırhın örtmediği kol/bacak/el/ayak karakterin kendisi kalır
    const core = new Set();
    names.forEach((n, i) => {
      if (/Head|Neck/i.test(n)) return;
      if ((wornCnt.get(i) || 0) >= Math.max(6, 0.3 * (bodyCnt.get(i) || 0))) core.add(i);
    });
    // suikast takımı: giysi yetmeyen bölgelerde karakterin kendi gövdesi kalır (eksik/yırtık görünmesin)
    if (key === 'kostum_suikast') {
      core.clear();
      names.forEach((n, i) => { if (/Head|Neck|Hand/i.test(n)) return; if ((wornCnt.get(i) || 0) >= Math.max(6, 0.5 * (bodyCnt.get(i) || 1))) core.add(i); });
    }
    // forma: karakterin kendi kıyafeti gizlenir; kollar çıplak (deri tonlu) tüplerle çizilir, yüz, boyun ve eller kalır
    if (/^kostum_forma/.test(key)) {
      core.clear(); names.forEach((n, i) => { if (!/Head|Neck|Hand/i.test(n)) core.add(i); });
      const skin = new THREE.MeshLambertMaterial({ color: '#d9b08c' }), tubes = [];
      for (const side of ['Left', 'Right']) {
        const up = body.skeleton.bones.find((b) => b.name.endsWith(side + 'Arm')), fo = body.skeleton.bones.find((b) => b.name.endsWith(side + 'ForeArm')), hd = body.skeleton.bones.find((b) => b.name.endsWith(side + 'Hand'));
        for (const [a, b, rk] of [[up, fo, 0.17], [fo, hd, 0.14]]) {
          if (!a || !b) continue;
          const pv = b.position.clone(), len = pv.length(); if (len < 1e-6) continue;
          const t = new THREE.Mesh(new THREE.CylinderGeometry(len * rk * 0.85, len * rk, len, 8), skin);
          t.position.copy(pv).multiplyScalar(0.5); t.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), pv.clone().normalize());
          t.castShadow = true; t.frustumCulled = false; a.add(t); tubes.push(t);
        }
      }
      cur.tubes = tubes;
    }
    body.geometry = w.bodyFor(body.userData.baseGeo, core);
    cur.mesh = m;
  });
}
const calibBase = () => calib;
// ---------- oyuncular ----------
const players = {};
let myId = null;
function createPlayer(p) {
  if (players[p.id]) return players[p.id];
  const group = new THREE.Group();
  const obj = { id: p.id, name: p.name, cls: p.cls, level: p.level || 1, npc: !!p.npc, dead: !!p.dead, group, mixer: null, actions: {}, current: 'Idle',
    target: new V3(p.x, 0, p.z), ry: p.ry || 0, moving: false, model: null, boneMap: {}, bones: null,
    materials: [], equipMeshes: [], look: {}, swingT: 0, combo: 0 };
  if (gltf) {
    const cm = !p.npc && (charModels[p.look && p.look.skin] || charModels[p.cls]);   // skin: imparatorice / iblis görünümü
    const model = SkeletonUtils.clone(cm ? cm.scene : gltf.scene);
    obj.calib = cm ? cm.calib : calib;
    obj.custom = !!cm; obj.charCfg = cm ? cm.cfg : null; obj.skin = (p.look && p.look.skin) || null;
    fx.preloadSkin(obj.skin);   // beceri modelleri (pençe, çiçek, balta) önceden iner
    model.traverse((o) => {
      if (o.isBone) obj.boneMap[o.name] = o;
      if (o.isMesh) {
        o.castShadow = !o.userData.outline;
        o.frustumCulled = false;   // derili model: animasyonda sınır kutusu dışına taşabilir
        o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone();
        for (const m of [].concat(o.material)) { m.userData.base = m.color.clone(); if (!cm) obj.materials.push(m); }
        if (cm && o.isSkinnedMesh && !o.userData.outline && !obj.bodyMesh) { obj.bodyMesh = o; o.userData.baseGeo = o.geometry; }
      }
    });
    const wrap = new THREE.Group();
    wrap.add(model);
    if (obj.calib) { wrap.scale.setScalar(1 / obj.calib.k); wrap.position.y = -obj.calib.minY / obj.calib.k; }
    group.add(wrap);
    obj.model = model;
    obj.mixer = new THREE.AnimationMixer(model);
    for (const clip of cm ? cm.clips : gltf.animations) obj.actions[clip.name] = obj.mixer.clipAction(clip);
    if (obj.actions.Idle) obj.actions.Idle.play();
    const find = (n) => Object.values(obj.boneMap).find((b) => b.name.replace(/^mixamorig[:_]?/i, '') === n);
    obj.bones = { spine: find('Spine1') || find('Spine'), arm: find('RightArm'), fore: find('RightForeArm'),
      chest: find('Spine2'), armL: find('LeftArm'), neck: find('Neck'), foreL: find('LeftForeArm'),
      upL: find('LeftUpLeg'), upR: find('RightUpLeg'), legL: find('LeftLeg'), legR: find('RightLeg') };
    if (!obj.bones.spine || !obj.bones.arm) obj.bones = null;
  } else {
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.4, 1.0, 4, 8), mat(p.id === myId ? '#c0392b' : '#2f6fd0'));
    body.position.y = 0.9; body.castShadow = true; group.add(body);
  }
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.95, 28), new THREE.MeshBasicMaterial({
    color: p.npc ? '#7be08f' : p.id === myId ? '#e8b54a' : '#8ec5ff', transparent: true, opacity: 0.85 }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.07;
  ring.userData.keep = true;
  group.add(ring);
  const slash = new THREE.Mesh(new THREE.RingGeometry(1.0, 2.3, 24, 1, Math.PI * 0.15, Math.PI * 0.7),
    new THREE.MeshBasicMaterial({ color: '#fff4d0', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
  slash.rotation.x = -Math.PI / 2; slash.position.y = 1.1;
  group.add(slash);
  obj.slash = slash;
  group.position.set(p.x, 0, p.z);
  scene.add(group);
  obj.label = makeLabel(p.npc ? p.name : `${p.name} · Sv. ${obj.level}`, p.npc ? '#7be08f' : p.gm ? '#ffe14a' : p.id === myId ? '#e8b54a' : '#8ec5ff', !p.npc);
  if (p.gm) {
    // Metin2 tarzı GM rozeti
    const b = document.createElement('div'); b.className = 'gmtag';
    b.innerHTML = '<img src="img/gm.png" alt="GM" draggable="false">';
    obj.label.el.insertBefore(b, obj.label.tn);
    obj.label.el.classList.add('gm');
  }
  if (!p.npc && social.inParty(p.id)) obj.label.el.classList.add('party');
  setGuildTag(obj, p.guild);
  setTitleTag(obj, p.title);
  setEmpireTag(obj, p.empire);
  if (isWarFoe(obj)) setTimeout(() => markFoe(obj.id, true), 0);
  if (obj.label.hp) { obj.label.hp.parentNode.classList.add('player'); obj.label.hp.style.width = (p.maxHp ? 100 * p.hp / p.maxHp : 100) + '%'; }
  players[p.id] = obj;
  applyLook(obj, p.look);
  if (p.isik) sanatIsik(obj, p.isik);   // Alev Kılıcı açıkken haritaya giren oyuncu: kılıcı yanar
  return obj;
}
// krallık işareti (ismin önünde renkli elmas)
const EMP_COLORS = { 1: '#e0453a', 2: '#e8b54a', 3: '#3d8fe0' };
let myEmpire = 0;
function setEmpireTag(obj, e) {
  obj.empire = e || 0;
  let t = obj.label.el.querySelector('.emp');
  if (!e) { if (t) t.remove(); return; }
  if (!t) { t = document.createElement('span'); t.className = 'emp'; obj.label.el.insertBefore(t, obj.label.tn); }
  t.style.background = EMP_COLORS[e];
}
// savaş meydanında düşman krallıktan oyuncular kırmızı halka ve isimle görünür
function isWarFoe(p) {
  const w = social.warState();
  if (currentMap && currentMap.pvp) {
    const gs = social.gwState(), me = social.myGuildName(), tg = p.label && p.label.el.querySelector('.gtag');
    if (gs && gs.active && me && tg && tg.textContent === `[${me}]` && (me === gs.a || me === gs.b)) return false;   // lonca savaşında takım arkadaşı
    const z = currentMap.waitZone; return !!(p && !p.npc && p.id !== myId && !(z && Math.hypot(p.group.position.x - z.x, p.group.position.z - z.z) <= z.r)); }
  return !!(w && w.active && currentMap && currentMap.war && p && !p.npc && p.id !== myId && p.empire && myEmpire && p.empire !== myEmpire);
}
function refreshFoes() { for (const p of Object.values(players)) if (!p.npc && p.id !== myId) markFoe(p.id, p.id === duelFoe || isWarFoe(p)); social.refreshWar(); }
function foesList() {
  const list = [];
  for (const p of Object.values(players)) if (!p.dead && (p.id === duelFoe || isWarFoe(p))) list.push(p);
  return list;
}
// ---------- pazar tezgâhları ----------
const stallObjs = {};
const STALL_CLOTH = ['#b23a24', '#2f6fd0', '#3f7a3a', '#8a3ab2', '#c98a1a'];
function addStall(s) {
  if (stallObjs[s.id]) { stallObjs[s.id].label.tn.textContent = `${s.title}`; stallObjs[s.id].label.el.querySelector('small').textContent = `${s.owner} · ${s.n} eşya`; return; }
  const g = new THREE.Group();
  const wood = mat('#7a5232'), cloth = mat(STALL_CLOTH[s.id % STALL_CLOTH.length]);
  const top = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 1.1), wood); top.position.y = 0.95; g.add(top);
  const front = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.8, 0.08), mat('#5e3d22')); front.position.set(0, 0.5, 0.52); g.add(front);
  for (const [x, z] of [[-1.02, -0.48], [1.02, -0.48], [-1.02, 0.48], [1.02, 0.48]]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 6), wood); post.position.set(x, 1.1, z); g.add(post);
  }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.08, 1.5), cloth); roof.position.set(0, 2.2, 0.1); roof.rotation.x = 0.18; g.add(roof);
  for (let i = 0; i < 5; i++) {   // perde saçağı
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.22, 0.03), i % 2 ? mat('#f4e8c8') : cloth); f.position.set(-1 + i * 0.5, 2.0, 0.83); f.rotation.x = 0.18; g.add(f);
  }
  for (const [x, c] of [[-0.6, '#e8b54a'], [0, '#7fb3ff'], [0.6, '#ff8a7a']]) {   // tezgâh üstündeki mallar
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.32), mat(c)); b.position.set(x, 1.15, 0); b.rotation.y = x; g.add(b);
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.position.set(s.x, 0, s.z);
  scene.add(g);
  const label = makeLabel(s.title, '#ffd36b', false);
  label.el.classList.add('stall');
  const sm = document.createElement('small'); sm.textContent = `${s.owner} · ${s.n} eşya`; label.el.appendChild(sm);
  stallObjs[s.id] = { ...s, group: g, label };
}
function removeStall(id) { const s = stallObjs[id]; if (!s) return; scene.remove(s.group); s.label.el.remove(); delete stallObjs[id]; }
function pickStallAt(cx, cy) {
  let best = null, bd = 70;
  for (const s of Object.values(stallObjs)) {
    _proj.set(s.x, 1.2, s.z).project(camera); if (_proj.z > 1) continue;
    const d = Math.hypot((_proj.x + 1) / 2 * window.innerWidth - cx, (1 - _proj.y) / 2 * window.innerHeight - cy);
    if (d < bd) { bd = d; best = s; }
  }
  return best;
}
// ---------- görünüş: kanat ve evcil hayvan ----------
const PET_SCALE = [1, 1.2, 1.45, 1.75], PET_COLORS = ['#ffffff', '#6fa8ff', '#b06bff', '#ffd23f'];
const WING_SCALE = [1, 1.1, 1.22, 1.38], WING_GLOW = ['#ffffff', '#ffd6f0', '#9fd8ff', '#ffd23f'];
const TF_COLORS = { savasci: '#ff3b2f', ninja: '#7a5cff', sura: '#b01cff', saman: '#3fd0ff', okcu: '#ff3b5c', elf: '#a24dff' };
// kanadın sırta oturacağı nokta: omurga kemiğinin yüksekliği, göğüs hizasında gövdenin gerçek arka yüzü (sınıfa göre bir kez ölçülür)
const wingAnchorCache = {};
function wingAnchor(p) {
  if (wingAnchorCache[p.cls]) return wingAnchorCache[p.cls];
  const res = { y: (p.labelY || 2.2) * 0.58, z: -0.22 };
  try {
    const chest = p.bones && (p.bones.chest || p.bones.spine), mesh = p.bodyMesh;
    if (chest && mesh && mesh.geometry.attributes.position) {
      p.group.updateMatrixWorld(true);
      const inv = new THREE.Matrix4().copy(p.group.matrixWorld).invert();
      const cp = new THREE.Vector3(); chest.getWorldPosition(cp); cp.applyMatrix4(inv);
      const m = new THREE.Matrix4().multiplyMatrices(inv, mesh.matrixWorld), pos = mesh.geometry.attributes.position, v = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
      const zs = [];
      for (let i = 0; i < pos.count; i += 2) {
        v.fromBufferAttribute(pos, i).applyMatrix4(m).applyAxisAngle(Y, FACE_OFFSET);   // kanat çerçevesi: -z sırt
        if (Math.abs(v.y - cp.y) < 0.2 && Math.abs(v.x) < 0.26) zs.push(v.z);
      }
      if (zs.length > 20) {
        zs.sort((a, b) => a - b);
        const back = zs[Math.floor(zs.length * 0.06)];
        res.y = cp.y + 0.04; res.z = Math.max(-0.7, Math.min(-0.06, back - 0.03));
      }
    }
  } catch (e) { console.warn('kanat konumu', e); }
  return (wingAnchorCache[p.cls] = res);
}
function applyCosmetics(p) {
  const tf = !!p.look.tf;
  if (!!p.tfOn !== tf) { p.tfOn = tf; p.group.scale.setScalar(tf ? 1.3 : 1); }
  const haloOn = ((p.look.up && p.look.up.armor) || 0) >= 9;   // +9 zırh: omuzlardan açılan ışık kanatları ve dönen kıvılcımlar
  const wk = (p.look.wings ? p.look.wings + ':' + (p.look.wingEvo || 0) : null) || haloOn ? (p.look.wings ? p.look.wings + ':' + (p.look.wingEvo || 0) : '') + (haloOn ? '|h' : '') : null, wk0 = p.look.wings, wevo = p.look.wingEvo || 0, pk0 = p.look.pet, pevo = p.look.petEvo || 0, pk = pk0 ? pk0 + ':' + pevo : null;
  if (p.wingKey !== wk) {
    if (p.wings) p.group.remove(p.wings);
    p.wings = null; p.wingKey = wk;
    const d = ITEMS[wk0];
    const realWing = d && d.wing && d.wing.kind !== 'halo' ? d.wing : null;
    if (realWing || haloOn) {
      const w = realWing ? buildWings(realWing) : new THREE.Group();
      if (!realWing) w.userData.flap = () => {};
      if (haloOn) { const hh = buildWings({ kind: 'halo', color: '#bfe3ff', glow: '#8fd0ff', glowOnly: true }), f0 = w.userData.flap; w.add(hh); w.userData.flap = (tt, mv) => { f0 && f0(tt, mv); hh.userData.flap(tt, mv); }; }
      // kanat sırtta: karakterin baktığı yönün tersine, omuz hizasında
      const holder = new THREE.Group();
      holder.rotation.y = -FACE_OFFSET;
      const an = wingAnchor(p), ws = WING_SCALE[wevo] || 1;
      w.position.set(0, an.y / ws, an.z / ws);
      holder.add(w);
      holder.scale.setScalar(ws);
      p.group.add(holder);
      p.wings = holder; p.wingMesh = w; p.wingEvo = wevo; p.wingSpark = (realWing && realWing.spark) || null;
      // kanat gövdeyle birleşik: göğüs kemiğinin duruştan sapmasını her karede kanada uygula
      p.wingBone = null;
      const cb = p.bones && (p.bones.chest || p.bones.spine);
      if (cb) {
        p.group.updateMatrixWorld(true); holder.updateMatrix();
        const inv = new THREE.Matrix4().copy(p.group.matrixWorld).invert();
        p.wingBone = cb; p.wingH0 = holder.matrix.clone();
        p.wingC0inv = new THREE.Matrix4().multiplyMatrices(inv, cb.matrixWorld).invert();
        holder.matrixAutoUpdate = false;
      }
    }
  }
  if (p.petKey !== pk) {
    if (p.pet) scene.remove(p.pet.root);
    p.pet = null; p.petKey = pk;
    const d = ITEMS[pk0];
    if (d && d.pet) {
      const v = buildPet(d);
      v.root.scale.multiplyScalar(PET_SCALE[pevo] || 1);
      const gp = p.group.position;
      v.root.position.set(gp.x + 1, 0, gp.z + 1);
      scene.add(v.root);
      p.pet = { root: v.root, v, evo: pevo, acc: 0, t: Math.random() * 10, fly: d.pet.shape === 'flyer', glide: !!d.pet.glide, air: 0, atk: !!d.pet.atk, spark: d.pet.spark || null, sAcc: 0 };   // Ejder Yavrusu havada değil, yerde yürür
    }
  }
}
// Yılbaşı gecesi: açık hava haritalarında gökyüzü, sis ve ışıklar kararır
let nightOn = false, nightSaved = null, showNight = false, camLift = 0, fwUntil = 0;
function applyNight() {
  const th = currentMap && currentMap.theme, indoor = !currentMap || ['crimson_arena', 'dungeon', 'kabak'].includes(th) || currentMap.hidden;
  const want = (nightOn || showNight) && !indoor;
  if (want && !nightSaved) {
    nightSaved = { bg: scene.background.clone(), fog: scene.fog ? scene.fog.color.clone() : null, hc: hemi.color.clone(), hg: hemi.groundColor.clone(), hi: hemi.intensity, sc: sun.color.clone(), si: sun.intensity };
    const sky = new THREE.Color('#070b22');
    scene.background = sky.clone(); if (scene.fog) scene.fog.color.copy(sky);
    hemi.color.set('#5a6cc8'); hemi.groundColor.set('#10142a'); hemi.intensity = 0.55;
    sun.color.set('#8fa3ff'); sun.intensity = 0.7;
  } else if (!want && nightSaved) {
    const s = nightSaved; nightSaved = null;
    scene.background = s.bg; if (scene.fog && s.fog) scene.fog.color.copy(s.fog);
    hemi.color.copy(s.hc); hemi.groundColor.copy(s.hg); hemi.intensity = s.hi; sun.color.copy(s.sc); sun.intensity = s.si;
  }
  fx.setBright(!nightSaved && scene.background && (0.299 * scene.background.r + 0.587 * scene.background.g + 0.114 * scene.background.b) > 0.62);
}
// Köyde her 6 dakikada bir 50 sn'lik yılbaşı gösterisi: hava kararır, gökte havai fişekler patlar (Aralık - Ocak başı)
let showWas = false, showNext = 0;
setInterval(() => {
  const d = new Date(), seasonal = d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 7);
  const on = seasonal && !!currentMap && !!currentMap.village && !currentMap.hidden && !document.hidden && (Date.now() % 360000) < 50000;
  if (on !== showWas) { showWas = on; showNight = on; try { applyNight(); } catch (e) {} if (on) { try { toast('🎆 Yılbaşı gösterisi başladı!'); } catch (e) {} } }
  if (on && performance.now() > showNext && window.__fwBurst) { showNext = performance.now() + 2600; window.__fwBurst(3); }
}, 1000);
function elfWings(p, dur) {
  if (p.tempWings) { p.group.remove(p.tempWings.holder); p.tempWings = null; }
  const w = buildWings({ model: 'kanat_karanlik', scale: 1, glow: '#d81e1e' });
  const holder = new THREE.Group(); holder.rotation.y = -FACE_OFFSET;
  const an = wingAnchor(p), ws = 1.9;
  w.position.set(0, an.y / ws, an.z / ws);
  holder.add(w); holder.scale.setScalar(0.001); p.group.add(holder);
  p.tempWings = { holder, w, s: ws, t0: clock.elapsedTime, dur };
}
const _wm1 = new THREE.Matrix4(), _wm2 = new THREE.Matrix4();
function updateCosmetics(p, dt, t) {
  if (p.cls === 'elf' && p.custom && !p.dead) {            // karanlık aura: ayaklardan yükselen mor duman ve kılıçta mor alev
    const hot = p.elfFire && clock.elapsedTime < p.elfFire;
    p.elfAcc = (p.elfAcc || 0) + dt * (hot ? 34 : 16);
    const gp = p.group.position;
    while (p.elfAcc > 1) {
      p.elfAcc -= 1;
      const ang = Math.random() * Math.PI * 2, r = 0.25 + Math.random() * 0.35;
      fx.emit(gp.x + Math.cos(ang) * r, 0.1 + Math.random() * 0.3, gp.z + Math.sin(ang) * r, { vx: Math.cos(ang) * 0.25, vy: 0.9 + Math.random() * 0.9, vz: Math.sin(ang) * 0.25, color: Math.random() < 0.4 ? '#ff5a4a' : '#2a0808', size: 0.2 + Math.random() * 0.14, life: 0.9, drag: 1.2 });
      if (p.wMesh && p.wMesh.parent && Math.random() < (hot ? 1.5 : 0.7)) { _ev.set((Math.random() - 0.5) * 0.04, 0.1 + Math.random() * 0.9, 0); p.wMesh.localToWorld(_ev); fx.emit(_ev.x, _ev.y, _ev.z, { vx: (Math.random() - 0.5) * 0.4, vy: 0.5 + Math.random() * 0.6, vz: (Math.random() - 0.5) * 0.4, color: Math.random() < 0.5 ? '#ff7a5a' : '#d81e1e', size: 0.16, life: 0.5, drag: 1.5 }); }
    }
  }
  if (p.tempWings) {                                         // Kıyamet: geçici dev karanlık kanatlar
    const tw = p.tempWings, k = Math.min(1, (t - tw.t0) / 0.5), out = Math.max(0, Math.min(1, (tw.t0 + tw.dur - t) / 0.6));
    tw.holder.scale.setScalar(tw.s * (k * (3 - 2 * k)) * (out < 1 ? out : 1) + 0.001);
    tw.w.userData.flap(t * 1.6, true);
    if (t > tw.t0 + tw.dur) { p.group.remove(tw.holder); p.tempWings = null; }
  }
  if (p.wingMesh) {
    if (p.wingBone) {
      p.group.updateMatrixWorld(); p.wingBone.updateWorldMatrix(true, false);
      const gi = _wm1.copy(p.group.matrixWorld).invert();
      _wm2.multiplyMatrices(gi, p.wingBone.matrixWorld).multiply(p.wingC0inv);
      p.wings.matrix.multiplyMatrices(_wm2, p.wingH0); p.wings.matrixWorldNeedsUpdate = true;
    }
    p.wings.visible = !p.dead; p.wingMesh.userData.flap(t + (p.id.length || 0), p.moving);
    if (p.wingSpark && !p.dead && Math.random() < dt * (p.moving ? 16 : 8)) { const gp = p.group.position, fr = p.group.rotation.y - FACE_OFFSET, sx = (Math.random() - 0.5) * 2.2; fx.emit(gp.x - Math.sin(fr) * 0.45 + Math.cos(fr) * sx, gp.y + 0.8 + Math.random() * 1.2, gp.z - Math.cos(fr) * 0.45 - Math.sin(fr) * sx, { vx: (Math.random() - 0.5) * 0.6, vy: Math.random() * 0.7 - 0.2, vz: (Math.random() - 0.5) * 0.6, color: Math.random() < 0.25 ? '#ffffff' : p.wingSpark, size: 0.06 + Math.random() * 0.07, life: 0.55, drag: 1 }); }
    if (p.wingEvo >= 2 && !p.dead && Math.random() < dt * 6) { const gp = p.group.position; fx.emit(gp.x + (Math.random() - 0.5) * 1.6, gp.y + 1 + Math.random(), gp.z + (Math.random() - 0.5) * 1.6, { vy: 0.4, color: WING_GLOW[p.wingEvo], size: 0.1, life: 0.8, drag: 1 }); }
  }
  if (p.tfOn && !p.dead) {                       // dönüşüm aurası
    p.tfAcc = (p.tfAcc || 0) + dt * 22;
    while (p.tfAcc > 1) { p.tfAcc -= 1; const gp = p.group.position; fx.emit(gp.x + (Math.random() - 0.5) * 1.4, gp.y + 0.1, gp.z + (Math.random() - 0.5) * 1.4, { vy: 1.6 + Math.random(), color: TF_COLORS[p.cls] || '#ff3b2f', size: 0.22, life: 0.7, drag: 1 }); }
  }
  const pet = p.pet; if (!pet) return;
  pet.root.visible = !p.dead && p.group.visible;
  // sahibinin sol arkasında dur
  const f = p.group.rotation.y - FACE_OFFSET, gp = p.group.position;
  let tx = gp.x - Math.sin(f) * 1.4 + Math.cos(f) * 1.0, tz = gp.z - Math.cos(f) * 1.4 - Math.sin(f) * 1.0;
  // boşta gezinti: sahip durunca 2-3 adım (kuşta 2-3 kanat çırpışı) atıp geri döner
  const ownerMoved = Math.hypot(gp.x - (pet.lx ?? gp.x), gp.z - (pet.lz ?? gp.z)) > 0.02; pet.lx = gp.x; pet.lz = gp.z;
  if (ownerMoved || p.dead) { pet.wd = null; pet.idle = 0; }
  else if (!pet.wd) {
    pet.idle = (pet.idle || 0) + dt;
    if (pet.idle > (pet.nextIdle ??= 2 + Math.random() * 3)) {
      const a = Math.random() * 6.283, r = pet.fly ? 2.4 + Math.random() * 1.6 : 1.2 + Math.random() * 1.0;
      pet.wd = { x: tx + Math.cos(a) * r, z: tz + Math.sin(a) * r, back: false, t0: pet.t }; pet.idle = 0; if (pet.glide) pet.flyUntil = pet.t + 3.2; pet.nextIdle = 3 + Math.random() * 4;
    }
  }
  if (pet.wd) {
    const w = pet.wd;
    if (!w.back) { tx = w.x; tz = w.z; if (Math.hypot(tx - pet.root.position.x, tz - pet.root.position.z) < 0.25 || pet.t - w.t0 > 3) w.back = true; }
    else if (Math.hypot(tx - pet.root.position.x, tz - pet.root.position.z) < 0.3) pet.wd = null;
  }
  const dx = tx - pet.root.position.x, dz = tz - pet.root.position.z, d = Math.hypot(dx, dz);
  const moving = d > 0.25;
  if (d > 25) pet.root.position.set(tx, 0, tz);
  else if (moving) { const k = Math.min(1, dt * (2 + d * 1.6)); pet.root.position.x += dx * k; pet.root.position.z += dz * k; pet.root.rotation.y = angleLerp(pet.root.rotation.y, Math.atan2(dx, dz), 1 - Math.exp(-8 * dt)); }
  pet.t += dt;
  if (pet.glide) {   // Koloss: çoğu zaman yerde durur, ara sıra kanat çırpıp havalanır
    if (pet.nextFly === undefined) pet.nextFly = pet.t + 6 + Math.random() * 6;
    if (pet.t > pet.nextFly) { pet.flyUntil = pet.t + 3 + Math.random() * 2; pet.nextFly = pet.t + 12 + Math.random() * 10; }
    const want = pet.flyUntil && pet.t < pet.flyUntil ? 1 : 0;
    pet.air += (want - pet.air) * Math.min(1, dt * 2.5);
  }
  pet.root.position.y = (pet.glide ? pet.air * (1.3 + Math.sin(pet.t * 3) * 0.12 + Math.abs(Math.sin(pet.t * 8)) * 0.18) : pet.fly ? 1.1 + (pet.wd ? 0.45 + Math.abs(Math.sin(pet.t * 9)) * 0.35 : Math.sin(pet.t * 3) * 0.15) : 0) + groundH(pet.root.position.x, pet.root.position.z);
  // saldıran evcil (Fırtına Yarasası): sahibi vurdukça o da aynı yöne atılıp ısırır
  let pAtk = 0;
  if (pet.atk && (p.atkT > 0 || p.swingT > 0 || p.castT > 0) && !p.dead) {
    pet.root.rotation.y = angleLerp(pet.root.rotation.y, f, 1 - Math.exp(-10 * dt));
    if (pet.t > (pet.nextAtk || 0)) { pAtk = 1; pet.nextAtk = pet.t + 1.1; if (pet.spark) fx.emit(pet.root.position.x, pet.root.position.y + 0.5, pet.root.position.z, { vy: 0.3, color: pet.spark, size: 0.5, life: 0.25, drag: 1 }); }
  }
  if (pet.v.update) pet.v.update(pet.t, moving || (pet.glide && pet.air > 0.3), pAtk, dt);
  if (pet.spark && pet.root.visible) {   // kanatlarından dökülen şimşek kıvılcımları
    pet.sAcc += dt * (moving ? 14 : 7);
    while (pet.sAcc > 1) { pet.sAcc -= 1; const r = 0.6 * PET_SCALE[pet.evo]; fx.emit(pet.root.position.x + (Math.random() - 0.5) * r * 2, pet.root.position.y + (0.3 + Math.random() * 0.5) * PET_SCALE[pet.evo], pet.root.position.z + (Math.random() - 0.5) * r * 2, { vx: (Math.random() - 0.5) * 0.8, vy: -0.4 - Math.random() * 0.5, vz: (Math.random() - 0.5) * 0.8, color: Math.random() < 0.3 ? '#e8ffff' : pet.spark, size: 0.06 + Math.random() * 0.06, life: 0.45, drag: 1 }); }
  }
  // evrimleşen evcil hayvanın etrafında kademesinin renginde kıvılcımlar (Genç mavi, Olgun mor, Efsanevi altın)
  if (pet.evo > 0 && pet.root.visible) {
    pet.acc += dt * (4 + pet.evo * 4);
    while (pet.acc > 1) { pet.acc -= 1; const r = 0.5 * PET_SCALE[pet.evo]; fx.emit(pet.root.position.x + (Math.random() - 0.5) * r * 2, pet.root.position.y + 0.2 + Math.random() * r * 1.6, pet.root.position.z + (Math.random() - 0.5) * r * 2, { vy: 0.5 + Math.random() * 0.6, color: PET_COLORS[pet.evo], size: 0.1 + pet.evo * 0.03, life: 0.7, drag: 1 }); }
  }
}
// lonca adı etiketin üstünde
function setGuildTag(obj, name) {
  let t = obj.label.el.querySelector('.gtag');
  if (!name) { if (t) t.remove(); return; }
  if (!t) { t = document.createElement('span'); t.className = 'gtag'; obj.label.el.insertBefore(t, obj.label.el.firstChild); }
  t.textContent = `[${name}]`;
}
// unvan isim etiketinin yanında
function setTitleTag(obj, title) {
  let t = obj.label.el.querySelector('.ttag');
  if (!title) { if (t) t.remove(); return; }
  if (!t) { t = document.createElement('span'); t.className = 'ttag'; obj.label.el.insertBefore(t, obj.label.tn); }
  t.textContent = `«${title}»`;
}
// at: binince karakterin altına at modeli gelir
const isCloud = (k) => k === 'bulut' || k === 'karbulut';   // bulut bineği türleri (üstünde ayakta durulur)
// on: false ya da binek türü ('at', 'kaplan'); eski sunucudan true gelirse at
function setMount(p, on) {
  const kind = on === true ? 'at' : on || null;
  p.mounted = kind;
  if (kind && p.horse && p.horse.mountKind !== kind) { p.group.remove(p.horse.root); p.horse = null; }
  if ((kind === 'bulut' || kind === 'karbulut') && !p.horse) {
    p.horse = buildCloudMount(kind === 'karbulut');
    p.group.add(p.horse.root);
  } else if (kind && !p.horse) {
    // önce kodla çizilmiş at görünür, binek modeli yüklenince onunla değişir
    p.horse = buildMob({ shape: 'horse', color: kind === 'ejder' ? '#ff8ac8' : kind === 'karkaplan' ? '#c8d8ee' : kind === 'tuylu' ? '#2f9fd8' : kind === 'anka' ? '#4fbf8a' : kind === 'leviathan' ? '#3a7fd8' : kind === 'seething' ? '#8a2a3a' : kind === 'savasati' || kind === 'korat' ? '#6a2a1a' : kind === 'kaplan' ? '#3a3632' : kind === 'raptor' ? '#c9702a' : kind === 'mamut' ? '#8a7a6a' : '#6b4a2e', scale: 1 }, null);
    p.group.add(p.horse.root);
    p.horse.onModel = () => { if (p.mounted) seatRider(p); };
    attachMountModel(p.horse, kind);
  }
  // at, binicinin baktığı yöne baksın (karakter modelleri FACE_OFFSET kadar dönük)
  if (p.horse) { p.horse.root.visible = on; p.horse.root.rotation.y = -FACE_OFFSET; }
  seatRider(p);
}
const HIP_REF = 0.876;   // referans bacak boyu (Şövalye); kısa/uzun bacaklı sınıflarda kalça aynı yüksekliğe gelsin
function hipHeight(p) {
  if (p.hipH !== undefined) return p.hipH;
  if (!p.bones || !p.bones.upL || !p.model) return null;
  p.group.updateMatrixWorld(true);
  const h = p.bones.upL.matrixWorld.elements[13] - p.group.matrixWorld.elements[13] - p.model.parent.position.y;
  if (h > 0.2 && h < 2) p.hipH = h;
  return p.hipH ?? null;
}
function riderBaseY(p) {
  let lift = p.mounted ? (p.horse && p.horse.modelLoaded ? (p.horse.riderY || MOUNT.riderY) + (p.horse.seatY || 0) : 1.0) : 0;
  if (p.mounted && !isCloud(p.mounted)) { const h = hipHeight(p); if (h) lift += HIP_REF - h; }
  const calib = p.calib || calibBase();
  return (calib ? -calib.minY / calib.k : 0) + lift;
}
function seatRider(p) {
  if (p.model) p.model.parent.position.y = riderBaseY(p);
}
// beceri hareketleri: kılıç fırtınasında dönme, buff ve seviye atlamada sıçrama
// ---------- beceri hareketleri (Metin2 tarzı): sıçrama, takla, dönme, atılma, eğilme ----------
// jump: yükseklik, jumpAt: [başla, bitir] (süre oranı), spin: tur, flip: +1 öne / -1 geriye takla,
// lunge: öne (eksi: geriye) kayma, lean: öne eğilme, combos: [zaman oranı, kombo] kılıç vuruşları, cast: büyü pozu
// yere çakılma sarsıntısı (yakında olursa)
const shake = { t: 0, dur: 0, amp: 0 };
const cine = { t: -1 };
const CINE_KF = [[0, 0], [0.3, -6], [1.0, -4], [1.9, -1], [2.2, -6], [2.5, -9], [2.55, -9.5], [2.65, 12], [3.0, 3], [3.5, 0]];   // saniye, görüş açısı farkı
function cineStart() {
  cine.t = 0;
  for (const c of ['kf-vig', 'kf-flash']) { const d = document.createElement('div'); d.className = c; document.body.appendChild(d); setTimeout(() => d.remove(), 3600); }
}
fx.onShake((amp, dur, x, z) => {
  const me = players[myId]; if (!me) return;
  const d = x == null ? 0 : Math.hypot(me.group.position.x - x, me.group.position.z - z);
  if (d > 14) return;
  shake.amp = Math.max(shake.t > 0 ? shake.amp : 0, amp * (1 - d / 14)); shake.t = shake.dur = dur;
});
// Kızıl Üçlü İnfaz: kılıç kolunun yatay dönüşü (sağ -, sol +) saniyeye göre; hem poz (applyCast) hem kalça dönüşü (MOVES.fn) bunu kullanır
const _sm = (x) => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
const triYaw = (t) => (-1.2 * _sm(t / 0.2) + 2.4 * _sm((t - 0.2) / 0.16) - 2.3 * _sm((t - 0.6) / 0.14) + 0.7 * _sm((t - 0.82) / 0.33) + 1.2 * _sm((t - 1.28) / 0.16)) * (1 - _sm((t - 1.6) / 0.35));
const MOVES = {
  s_ucluk: { dur: 0.8, lunge: 1.0, wave: 3, jump: 0.45, jumpAt: [0.55, 0.85], combos: [[0, 0], [0.3, 1], [0.62, 2]] },
  s_firtina: { dur: 0.95, jump: 1.6, jumpAt: [0.05, 0.9], spin: 3, combos: [[0.2, 0], [0.45, 1], [0.84, 2]] },
  s_hamle: { dur: 0.5, lean: 0.5, lunge: 0.8, combos: [[0.55, 2]] },
  s_demir: { dur: 0.8, jump: 0.55, jumpAt: [0.05, 0.48], cast: 'raise' },
  s_ofke: { dur: 2.2, clip: 'Rage' },
  n_golge: { dur: 0.6, jump: 1.1, jumpAt: [0, 0.6], flip: 1, lunge: 1.2, combos: [[0.6, 2]] },
  n_zehir: { dur: 0.45, lean: 0.25, combos: [[0, 1]] },
  n_yagmur: { dur: 1.0, jump: 2.6, jumpAt: [0, 0.85], flip: -1, spin: 0.5, combos: [[0.3, 0], [0.5, 1], [0.82, 2]] },
  n_adim: { dur: 0.65, jump: 1.0, jumpAt: [0, 0.9], flip: -1, lunge: -1.3, combos: [[0.15, 1]] },
  u_kara: { dur: 0.85, jump: 0.9, jumpAt: [0.15, 0.75], lunge: 0.6, combos: [[0.1, 0], [0.68, 2]] },
  u_emme: { dur: 0.8, lean: -0.25, cast: 'push' },
  e_golge: { dur: 0.6, jump: 1.1, jumpAt: [0, 0.6], flip: 1, lunge: 1.4, combos: [[0.6, 2]] },
  i_darbe: { dur: 0.65, jump: 0.9, jumpAt: [0, 0.55], flip: 1, lunge: 1.5, combos: [[0.18, 1], [0.38, 2]] },
  i_klon: { dur: 1.0, jump: 0.5, jumpAt: [0.1, 0.7], spin: 1.5, lunge: 0.5, combos: [[0.2, 0], [0.45, 1], [0.7, 2]] },
  i_hilal: { dur: 0.7, lean: 0.35, lunge: 0.7, combos: [[0.12, 1], [0.3, 2]] },
  i_hilal_s: { dur: 1.1, jump: 1.0, jumpAt: [0.08, 0.5], lunge: 0.35, cast: 'slam' },   // asa: havaya sıçrayıp asayı yere sert vurur
  // Daelithra - Kızıl Fırtına: fn(saniye) -> {yaw,y,pitch,fwd}: 0.3-2.05 sn arası hızlanan 7 tur dönüş, 2.0-2.55 sıçrayıp yere çakılma
  // Daelithra ateş becerileri (fx.js d_* ve sunucu hits ile aynı zamanlama)
  d_yer: { dur: 1.9, cast: 'fsmash', fn: (t) => {   // Alevli Kılıç: çömel, kılıç iki elle başın üstüne, 1.0'de sert iniş (zıplama yok, ağır ve sağlam)
    const c01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), sm = (x) => x * x * (3 - 2 * x);
    const y = -0.3 * sm(c01(t / 0.35)) * (1 - sm(c01((t - 0.55) / 0.3))) + 0.35 * Math.sin(Math.PI * c01((t - 0.55) / 0.4)) * (t < 0.95 ? 1 : 0) - 0.22 * Math.sin(Math.PI * c01((t - 1.0) / 0.5));
    return { yaw: 0, y, pitch: 0.4 * sm(c01((t - 0.8) / 0.2)) * (1 - sm(c01((t - 1.1) / 0.35))), fwd: 0.9 * sm(c01((t - 0.7) / 0.3)) * (1 - sm(c01((t - 1.5) / 0.4))) };
  } },
  d_uclu: { dur: 2.1, cast: 'fspin', fn: (t) => {   // Kasırga Kılıç: kendi etrafında 3 tam dönüş (0.2-0.7, 0.7-1.2, 1.2-1.7); vuruşlar dönüşlerin ortasında (0.45 / 0.95 / 1.45)
    const c01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), sm = (x) => x * x * (3 - 2 * x);
    const yaw = Math.PI * 2 * (sm(c01((t - 0.2) / 0.5)) + sm(c01((t - 0.7) / 0.5)) + sm(c01((t - 1.2) / 0.5)));
    const y = -0.15 * sm(c01(t / 0.2)) * (1 - sm(c01((t - 1.7) / 0.2))) + 0.35 * Math.sin(Math.PI * c01((t - 1.2) / 0.5));
    return { yaw, y, pitch: 0, fwd: 0.5 * sm(c01((t - 0.2) / 1.5)) * (1 - sm(c01((t - 1.7) / 0.3))) };
  } },
  d_diz: { dur: 2.2, cast: 'fmoon', fn: (t) => {   // Karanlık Ay Kesişi: sırt dönük geri çekiş (0-0.6), sıçrayış + 180° dönüş (0.7-1.0), 1.0'da çapraz darbe
    const c01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), sm = (x) => x * x * (3 - 2 * x);
    const yaw = Math.PI * sm(c01(t / 0.6)) + Math.PI * sm(c01((t - 0.68) / 0.32));
    const u = c01((t - 0.65) / 0.4);
    const y = -0.25 * sm(c01(t / 0.5)) * (1 - sm(c01((t - 0.55) / 0.12))) + (u > 0 && u < 1 ? 2.3 * Math.sin(Math.PI * Math.pow(u, 0.8)) : 0) - 0.3 * Math.sin(Math.PI * c01((t - 1.0) / 0.45));
    return { yaw, y, pitch: 0.35 * sm(c01((t - 0.85) / 0.15)) * (1 - sm(c01((t - 1.1) / 0.3))), fwd: 2.2 * sm(c01((t - 0.65) / 0.4)) * (1 - sm(c01((t - 1.5) / 0.4))) };
  } },
  d_firtina: { dur: 2.905, cast: 'storm', fn: (t) => {
    const c01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), sm = (x) => x * x * (3 - 2 * x);
    let yaw = 0, y = 0, pitch = 0, fwd = 0;
    if (t >= 0.3) yaw = Math.PI * 2 * 7 * Math.pow(c01((t - 0.3) / 1.75), 1.35);
    y = -0.14 * sm(c01(t / 0.3)) * (1 - sm(c01((t - 1.85) / 0.15)));                      // dönmeden önce çömelir
    if (t >= 2.0 && t < 2.55) { if (t < 2.32) y = -0.0 + 2.7 * Math.sin(c01((t - 2.0) / 0.32) * Math.PI / 2); else y = 2.7 * (1 - Math.pow(c01((t - 2.32) / 0.23), 2)); }
    if (t >= 2.55) y = -0.28 * Math.sin(Math.PI * c01((t - 2.55) / 0.4));                  // çarpma sonrası çökme
    pitch = 0.2 * sm(c01((t - 2.3) / 0.25)) * (1 - sm(c01((t - 2.62) / 0.3)));              // inerken öne eğilir
    fwd = 1.0 * Math.sin(c01((t - 2.0) / 0.9) * Math.PI);                                    // sıçrarken öne atılır, sonra geri
    return { yaw, y, pitch, fwd };
  } },
  // Paladin savaşçı becerileri (fx.js f_* ve sunucu hits ile aynı zamanlama; fn saniye cinsinden)
  f_dans: { dur: 1.85, cast: 'fdans', fn: (t) => {
    const c01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), sm = (x) => x * x * (3 - 2 * x);
    return { yaw: Math.PI * 2 * 5 * sm(c01((t - 0.1) / 1.6)), y: 0.25 * Math.sin(c01((t - 0.1) / 1.7) * Math.PI) - 0.08 * sm(c01(t / 0.1)) * (1 - sm(c01((t - 0.2) / 0.1))), pitch: 0, fwd: 0 };
  } },
  f_ay: { dur: 1.95, cast: 'fay', fn: (t) => {
    const c01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), sm = (x) => x * x * (3 - 2 * x);
    const y = t < 0.1 ? -0.15 * c01(t / 0.1) : t < 0.6 ? -0.15 + 4.35 * Math.sin(c01((t - 0.1) / 0.5) * Math.PI / 2) : t < 1.3 ? 4.2 + 0.2 * Math.sin((t - 0.6) * 4) : t < 1.52 ? 4.2 * (1 - Math.pow(c01((t - 1.3) / 0.22), 2)) : 0;
    const fwd = 2.5 * sm(c01((t - 1.25) / 0.27)) * (1 - sm(c01((t - 1.75) / 0.3)));
    return { yaw: 0, y, pitch: 0.25 * sm(c01((t - 1.3) / 0.2)) * (1 - sm(c01((t - 1.6) / 0.2))), fwd };
  } },
  f_ejder: { dur: 1.55, cast: 'fejder', fn: (t) => {
    const c01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), sm = (x) => x * x * (3 - 2 * x);
    const rush = t < 1.1 ? sm(c01((t - 0.6) / 0.5)) * 9 : 0;   // 1.1 sn'de sunucu oyuncuyu 9 m ileri taşır (correct), görsel kayma o anda sıfırlanır
    return { yaw: 0, y: -0.14 * sm(c01(t / 0.4)) * (1 - sm(c01((t - 0.55) / 0.1))) + (t > 0.6 && t < 1.1 ? 0.15 : 0), pitch: 0.25 * sm(c01((t - 0.55) / 0.1)) * (t < 1.1 ? 1 : 0), fwd: rush };
  } },
  f_idam: { dur: 2.85, cast: 'fidam', fn: (t) => {
    const c01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), sm = (x) => x * x * (3 - 2 * x);
    const y = t < 0.2 ? 0 : t < 0.8 ? 3.2 * sm(c01((t - 0.2) / 0.6)) : t < 2.35 ? 3.2 + 0.12 * Math.sin(t * 3) : t < 2.5 ? 3.2 * (1 - Math.pow(c01((t - 2.35) / 0.15), 2)) : 0;
    return { yaw: t > 0.8 && t < 1.6 ? 0.6 * Math.sin((t - 0.8) * Math.PI / 0.8) : 0, y, pitch: 0, fwd: 0 };
  } },
  // Gölge Elfi (fx.js g_* ve sunucu hits ile aynı zamanlama)
  // Nurcan (fx.js r_* ve sunucu hits ile aynı zamanlama)
  // Fırtına Ecesi ve Ay Kılıççısı (fx.js v_* / y_* ve sunucu hits ile aynı zamanlama)
  v_sarmasik: { dur: 1.6, combos: [[0.14, 0], [0.32, 1], [0.56, 2]], fn: (t) => ({ yaw: 0, y: 0.8 * Math.sin(Math.PI * clamp01((t - 0.72) / 0.36)), pitch: 0.18 * Math.sin(Math.PI * clamp01((t - 0.95) / 0.4)), fwd: 0.5 * _sm((t - 0.15) / 0.2) + 0.5 * _sm((t - 0.8) / 0.25) - 1.0 * _sm((t - 1.25) / 0.3) }) },
  v_spor: { dur: 2.15, cast: 'fyagmur', fn: (t) => ({ yaw: 0, y: 0.35 * _sm((t - 0.1) / 0.4) * (1 - _sm((t - 1.5) / 0.12)), pitch: 0, fwd: 0 }) },
  v_nefes: { dur: 2.2, cast: 'fspin', fn: (t) => ({ yaw: Math.PI * 2 * 4 * _sm((t - 0.12) / 1.7), y: 0.7 * _sm((t - 0.2) / 0.5) * (1 - _sm((t - 1.6) / 0.2)), pitch: 0, fwd: 0 }) },
  v_kadim: { dur: 3.2, cast: 'fmeteor', fn: (t) => ({ yaw: 0, y: 0.6 * _sm((t - 0.3) / 0.8) * (1 - Math.pow(clamp01((t - 2.4) / 0.2), 2)) - 0.2 * Math.sin(Math.PI * clamp01((t - 2.6) / 0.4)), pitch: 0.22 * Math.sin(Math.PI * clamp01((t - 2.4) / 0.5)), fwd: 0 }) },
  y_hilal: { dur: 1.55, combos: [[0.17, 0], [0.36, 1], [0.58, 2]], fn: (t) => ({ yaw: Math.PI * 2 * _sm((t - 0.72) / 0.32), y: 0.5 * Math.sin(Math.PI * clamp01((t - 0.7) / 0.4)), pitch: 0, fwd: 0.4 * _sm((t - 0.2) / 0.2) + 0.5 * _sm((t - 0.85) / 0.2) - 0.9 * _sm((t - 1.25) / 0.25) }) },
  y_iksir: { dur: 2.0, cast: 'fspin', fn: (t) => ({ yaw: Math.PI * 2 * (_sm((t - 0.15) / 0.55) + _sm((t - 0.65) / 0.55) + _sm((t - 1.15) / 0.5)), y: 0.12 * Math.sin(Math.PI * clamp01((t - 0.15) / 1.0)) + 0.55 * Math.sin(Math.PI * clamp01((t - 1.05) / 0.45)), pitch: 0, fwd: 0 }) },
  y_yildiz: { dur: 2.0, combos: [[0.1, 0], [0.2, 1], [0.3, 0], [0.4, 1], [0.5, 0], [0.72, 2]], fn: (t) => ({ yaw: 0.5 * Math.sin(t * 15.7) * _sm((t - 0.15) / 0.1) * (1 - _sm((t - 1.1) / 0.1)), y: 1.7 * Math.sin(Math.PI * clamp01((t - 1.12) / 0.5)), pitch: 0.2 * Math.sin(Math.PI * clamp01((t - 1.4) / 0.4)), fwd: 0.5 * _sm((t - 0.15) / 0.9) + 0.5 * _sm((t - 1.2) / 0.4) - 1.0 * _sm((t - 1.75) / 0.25) }) },
  y_tutulma: { dur: 3.2, cast: 'fmeteor', fn: (t) => ({ yaw: 0, y: 0.9 * _sm((t - 0.3) / 0.8) * (1 - Math.pow(clamp01((t - 2.4) / 0.2), 2)) + 0.08 * Math.sin(t * 5) * (1 - _sm((t - 2.4) / 0.2)) - 0.2 * Math.sin(Math.PI * clamp01((t - 2.6) / 0.4)), pitch: 0.2 * Math.sin(Math.PI * clamp01((t - 2.4) / 0.5)), fwd: 0 }) },
  r_diken: { dur: 1.7, cast: 'rdiken', fn: (t) => ({ yaw: 0, y: 0.25 * Math.sin(Math.PI * clamp01(t / 0.3)) + 0.5 * Math.sin(Math.PI * clamp01((t - 0.8) / 0.35)), pitch: 0.18 * Math.sin(Math.PI * clamp01((t - 1.0) / 0.5)), fwd: 0.3 * _sm(t / 0.3) * (1 - _sm((t - 1.35) / 0.3)) }) },
  r_kirbac: { dur: 1.75, combos: [[0.08, 0], [0.32, 1], [0.6, 2]], fn: (t) => ({ yaw: Math.PI * 2 * (_sm((t - 0.1) / 0.5) + _sm((t - 0.6) / 0.6)), y: 0.8 * Math.sin(Math.PI * clamp01((t - 0.9) / 0.4)) - 0.2 * Math.sin(Math.PI * clamp01((t - 1.3) / 0.3)), pitch: 0, fwd: 0 }) },
  r_gul: { dur: 2.2, cast: 'gorkide', fn: (t) => ({ yaw: 0, y: 0.35 * _sm((t - 0.1) / 0.4) * (1 - _sm((t - 1.85) / 0.2)) + 0.04 * Math.sin(t * 6), pitch: 0, fwd: -0.35 * _sm((t - 1.45) / 0.35) * (1 - _sm((t - 1.95) / 0.2)) }) },
  r_bahce: { dur: 3.0, cast: 'ghukum', fn: (t) => ({ yaw: 0, y: 3.2 * _sm((t - 0.4) / 0.8) * (1 - Math.pow(clamp01((t - 2.25) / 0.25), 2)) + 0.08 * Math.sin(t * 5) * _sm((t - 0.8) / 0.3) * (1 - _sm((t - 2.1) / 0.2)) - 0.25 * Math.sin(Math.PI * clamp01((t - 2.5) / 0.4)), pitch: 0, fwd: 0 }) },
  g_girdap: { dur: 1.9, combos: [[0.06, 0], [0.7, 2]], fn: (t) => ({ yaw: Math.PI * 2 * _sm((t - 0.2) / 0.55), y: 0.9 * Math.sin(Math.PI * clamp01((t - 1.05) / 0.45)) - 0.15 * Math.sin(Math.PI * clamp01((t - 1.5) / 0.3)), pitch: 0.25 * Math.sin(Math.PI * clamp01((t - 1.3) / 0.4)), fwd: 0.5 * _sm(t / 0.3) - 0.4 * _sm((t - 0.5) / 0.5) + 0.7 * _sm((t - 1.2) / 0.3) - 0.8 * _sm((t - 1.6) / 0.28) }) },
  g_orkide: { dur: 2.2, cast: 'gorkide', fn: (t) => ({ yaw: 0, y: 0.35 * _sm((t - 0.1) / 0.4) * (1 - _sm((t - 1.85) / 0.2)) + 0.04 * Math.sin(t * 6), pitch: 0, fwd: -0.35 * _sm((t - 1.45) / 0.35) * (1 - _sm((t - 1.95) / 0.2)) }) },
  g_infaz: { dur: 1.95, cast: 'ginfaz', fn: (t) => {   // 0.25-1.28 görünmez; havada belirir, 1.55'te ortaya iner, geri sıçrar
    const on = _sm((t - 1.17) / 0.09), back = clamp01((t - 1.68) / 0.27);
    return { yaw: 0, y: 3.4 * on * (1 - Math.pow(clamp01((t - 1.28) / 0.27), 2)) + 0.6 * Math.sin(Math.PI * back), pitch: 0.45 * _sm((t - 1.3) / 0.2) * (1 - _sm((t - 1.6) / 0.15)), fwd: 3.4 * on * (1 - _sm(back)) };
  } },
  g_hukum: { dur: 3.0, cast: 'ghukum', fn: (t) => ({ yaw: 0, y: 3.0 * _sm((t - 0.2) / 0.6) * (1 - Math.pow(clamp01((t - 2.25) / 0.25), 2)) + 0.08 * Math.sin(t * 5) * _sm((t - 0.6) / 0.3) * (1 - _sm((t - 2.1) / 0.2)) - 0.25 * Math.sin(Math.PI * clamp01((t - 2.5) / 0.4)), pitch: 0, fwd: 0 }) },
  i_kesis: { dur: 1.6, jump: 1.0, jumpAt: [0.05, 1.3], spin: 5, lunge: 0.4, combos: [[0.15, 0], [0.3, 1], [0.45, 2], [0.6, 0], [0.75, 1], [0.9, 2], [1.15, 2]] },
  e_kilic: { dur: 0.85, jump: 0.7, jumpAt: [0.1, 0.75], cast: 'raise', combos: [[0.7, 2]] },
  e_ruh: { dur: 0.8, lean: -0.25, cast: 'push', combos: [[0.3, 1]] },
  e_kure: { dur: 0.75, lean: 0.3, cast: 'push', lunge: 0.4 },
  e_bosluk: { dur: 1.0, jump: 1.4, jumpAt: [0, 0.65], spin: 1, combos: [[0.3, 1], [0.6, 2]] },
  e_hayalet: { dur: 0.95, jump: 0.8, jumpAt: [0.1, 0.8], spin: 2, lunge: 0.6, combos: [[0.2, 0], [0.45, 1], [0.7, 2]] },
  e_zirh: { dur: 0.85, cast: 'raise', jump: 0.5, jumpAt: [0.1, 0.6] },
  e_kiyamet: { dur: 1.5, jump: 2.2, jumpAt: [0.1, 1.2], cast: 'raise', spin: 1, combos: [[0.9, 2]] },
  u_alev: { dur: 0.8, jump: 1.5, jumpAt: [0, 0.62], spin: 1, lunge: 0.5, combos: [[0.25, 1], [0.58, 2]] },
  u_kalkan: { dur: 0.8, cast: 'raise', spin: 1 },
  m_ejdatis: { dur: 0.85, lean: 0.3, lunge: 1.2, cast: 'push', jump: 0.35, jumpAt: [0, 0.4] },
  m_kukreme: { dur: 0.95, jump: 0.8, jumpAt: [0, 0.55], lean: 0.35, lunge: 0.4, cast: 'push' },
  m_simsek: { dur: 0.5, cast: 'push', lean: 0.15 },
  m_cagir: { dur: 1.1, lunge: 0.9, jump: 0.5, jumpAt: [0.1, 0.8], cast: 'raise' },
  m_pence: { dur: 0.8, lean: 0.3, lunge: 1.0, cast: 'push', spin: 0.5 },
  m_enerji: { dur: 0.95, cast: 'raise', jump: 0.4, jumpAt: [0.1, 0.5] },
  m_kutsama: { dur: 1.0, jump: 0.6, jumpAt: [0.1, 0.9], cast: 'raise' },
  m_ejdyar: { dur: 1.0, cast: 'raise', jump: 0.5, jumpAt: [0.1, 0.8] },
  m_yansit: { dur: 0.75, cast: 'raise', spin: 1 },
  m_hiz: { dur: 0.6, lean: 0.2, cast: 'push', spin: 1, jump: 0.4, jumpAt: [0, 0.6] },
  m_sifa: { dur: 0.8, cast: 'raise' },
  m_guc: { dur: 0.85, jump: 0.5, jumpAt: [0.05, 0.5], cast: 'raise', lean: -0.1 },
  w_kesik: { dur: 0.8, jump: 0.35, jumpAt: [0.05, 0.4], lunge: 1.3, combos: [[0.1, 0], [0.28, 1], [0.46, 2]] },   // yakından üç kılıç darbesi (büyü pozu yok: baş düz bakar)
  w_patlama: { dur: 1.0, jump: 1.1, jumpAt: [0.1, 0.55], lunge: 0.2, lean: 0.7, cast: 'raise', combos: [[0.6, 1]] },
  w_meteor: { dur: 1.4, jump: 1.6, jumpAt: [0.1, 0.75], lunge: 0.4, spin: 1, combos: [[0.2, 0], [0.4, 1], [0.8, 2]] },   // havaya sıçrayıp kılıçla yere iner
  w_nefes: { dur: 1.0, lunge: -0.4, lean: -0.3, cast: 'push' },
  w_hayalet: { dur: 0.8, lean: 0.6, lunge: 1.0, jump: 0.4, jumpAt: [0.05, 0.6], cast: 'push', combos: [[0.5, 2]] },
  w_kiyamet: { dur: 2.0, jump: 1.8, jumpAt: [0.15, 0.85], lunge: 0.5, cast: 'raise', combos: [[0.8, 1]] },
  o_coklu: { dur: 0.6, jump: 0.5, jumpAt: [0, 0.5], lunge: -0.9, bow: true },
  o_zehirli: { dur: 0.6, jump: 0.6, jumpAt: [0, 0.7], lunge: -0.6, lean: -0.15, bow: true },
  o_ates: { dur: 0.7, jump: 0.9, jumpAt: [0, 0.75], spin: 1, lunge: -0.4, bow: true },
  o_hafif: { dur: 0.6, jump: 0.8, jumpAt: [0, 0.8], spin: 1 },
};
// animasyonlar daha vurucu: sıçrama ve atılma %30, eğilme artırıldı
for (const m of Object.values(MOVES)) { if (m.jump) m.jump *= 1.3; if (m.lunge && m.lunge > 0) m.lunge *= 1.25; if (m.lean) m.lean *= 1.3; if (m.dur) m.dur *= 1.05; }

Object.assign(MOVES, sanatHareket);   // Savaş Sanatları (client/js/beceri/)
function startMove(p, sk) {
  const spec = (p.isStaff && MOVES[sk.key + '_s']) || MOVES[sk.key] || (sk.target === 'self' || sk.target === 'heal' ? { dur: 0.8, cast: 'raise' } : { dur: 0.5, combos: [[0, sk.combo || 0]] });
  p.move = { spec, t: 0, fired: 0 };
  if (spec.cast) { p.castT = p.castDur = Math.max(0.6, spec.dur); p.castKind = spec.cast; }
  if (spec.bow) { p.swingT = SWING_T; p.combo = 0; }
  if (spec.clip && p.actions && p.actions[spec.clip] && !p.mounted) { p.swingT = 0; playOnce(p, spec.clip); }   // hazır kemik klibi (Öfke)
}
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
function nearMe(p, r) { const me = players[myId]; return !me || p === me || Math.hypot(me.group.position.x - p.group.position.x, me.group.position.z - p.group.position.z) < r; }
function skillPoseUpdate(p, dt) {
  if (!p.model) return;
  const wrap = p.model.parent, mv = p.move;
  p.moveOff = p.moveOff || { x: 0, z: 0 };
  if (!mv) {
    if (p.posed) { wrap.rotation.y = 0; wrap.rotation.x = 0; p.moveOff.x = p.moveOff.z = 0; wrap.position.y = riderBaseY(p); p.posed = false; }
    return;
  }
  mv.t += dt;
  const s = mv.spec, k = clamp01(mv.t / s.dur);
  p.posed = true;
  // zamanı gelen kılıç vuruşları
  for (const c of s.combos || []) if (mv.fired < (s.combos.indexOf(c) + 1) && k >= c[0]) {
    mv.fired++; p.swingT = SWING_T; p.combo = c[1]; p.slashT = 0.3;
    if (mv.fired === s.combos.length) {
      if (nearMe(p, 30)) sfx.shout(p.cls, true, p.group.position);
      if (s.jump && c[0] > (s.jumpAt || [0, 1])[1] - 0.12) fx.groundSlam(p.group.position.x, p.group.position.z, '#d8c8a8', 1.6, 0.4);
    }
  }
  const [ja, jb] = s.jumpAt || [0, 1], u = clamp01((k - ja) / (jb - ja));
  let y = s.jump && u > 0 && u < 1 ? Math.sin(u * Math.PI) * s.jump : 0;
  let yaw = s.spin ? ease(k) * s.spin * Math.PI * 2 : 0;
  let pitch = s.flip ? s.flip * ease(u) * Math.PI * 2 : 0;
  if (s.lean) pitch += s.lean * Math.sin(k * Math.PI);
  let fwd = 0;
  if (s.lunge) fwd = s.wave ? s.lunge * Math.abs(Math.sin(k * Math.PI * s.wave)) * (1 - k * 0.3) : s.lunge * Math.sin(k * Math.PI);
  if (s.fn) { const o = s.fn(mv.t); yaw = o.yaw; y = o.y; pitch = o.pitch; fwd = o.fwd; }   // özel hareket eğrisi (Kızıl Fırtına)
  // takla gövdenin ortası etrafında döner (ayak değil)
  const fz = Math.cos(-FACE_OFFSET), fxs = Math.sin(-FACE_OFFSET), cH = 0.95;   // (fx adı efekt modülüyle çakışmasın)
  wrap.rotation.y = yaw;
  wrap.rotation.x = pitch * fz;
  wrap.position.y = riderBaseY(p) + y + cH * (1 - Math.cos(pitch));
  const off = fwd + cH * Math.sin(pitch);
  p.moveOff.x = fxs * off; p.moveOff.z = fz * off;
  if (mv.t >= s.dur) p.move = null;
}
// balık tutarken elde olta
// ---------- balık tutma (Metin2 gibi): olta elde, misina suya atılır, şamandıra yüzer, balık sudan fırlar ----------
const rodMats = {};
const rmat = (c, m = 0.1, r = 0.6) => rodMats[c + m + r] || (rodMats[c + m + r] = new THREE.MeshStandardMaterial({ color: c, metalness: m, roughness: r }));
function buildRod() {
  const g = new THREE.Group();
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.032, 0.45, 10), rmat('#a5774a', 0, 0.9)); grip.position.y = 0.05;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.024, 2.3, 8), rmat('#3a2a1a', 0.2, 0.4)); pole.position.y = 1.4;
  const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 16), rmat('#c0c4c8', 0.9, 0.25)); reel.rotation.z = Math.PI / 2; reel.position.set(0.06, 0.25, 0);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.07, 0.015), rmat('#222', 0.5, 0.4)); handle.position.set(0.09, 0.22, 0.04);
  g.add(grip, pole, reel, handle);
  for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.018 - i * 0.003, 0.004, 5, 10), rmat('#d8c070', 0.9, 0.3)); r.position.set(0.02, 0.6 + i * 0.5, 0); r.rotation.y = Math.PI / 2; g.add(r); }
  const tip = new THREE.Object3D(); tip.position.y = 2.55; g.add(tip); g.userData.tip = tip;
  return g;
}
function bobberMesh() {
  const g = new THREE.Group();
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#e8352a', emissive: '#5a0a05', roughness: 0.4 }));
  const bot = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#f4f1e8', roughness: 0.4 }));
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.12, 5), new THREE.MeshStandardMaterial({ color: '#e8352a' })); stick.position.y = 0.1;
  g.add(top, bot, stick);
  return g;
}
const ripples = [];
function ripple(x, z, big = false) {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.82, 28), new THREE.MeshBasicMaterial({ color: '#e8f6ff', transparent: true, opacity: 0.7, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, 0.09, z); m.scale.setScalar(big ? 0.3 : 0.15);
  scene.add(m); ripples.push({ m, t: 0, life: big ? 1.1 : 0.9, grow: big ? 2.6 : 1.4 });
}
// şamandıranın düşeceği yer: gölün kıyısından içeriye, karakterin baktığı yöne
function castTarget(p) {
  const L = currentMap && currentMap.lake, pos = p.group.position;
  if (L) {
    const dx = L.x - pos.x, dz = L.z - pos.z, d = Math.hypot(dx, dz) || 1;
    const k = Math.min(4.5, Math.max(2.5, d - L.r + 3.5));
    return new THREE.Vector3(pos.x + dx / d * k, 0.08, pos.z + dz / d * k);
  }
  const a = p.group.rotation.y - FACE_OFFSET;
  return new THREE.Vector3(pos.x + Math.sin(a) * 3.5, 0.08, pos.z + Math.cos(a) * 3.5);
}
function setRod(p, on, ready = false) {
  if (p.rod) { p.rod.parent && p.rod.parent.remove(p.rod); p.rod = null; }
  if (p.fishing) { p.lastBobber = p.fishing.bobber.position.clone(); scene.remove(p.fishing.bobber, p.fishing.line); p.fishing = null; }
  if (p.wMesh) p.wMesh.visible = !on;
  if (p.wMeshL) p.wMeshL.visible = !on;
  const calib = p.calib || calibBase();
  if (!on || !calib || !p.boneMap) return;
  const bone = p.boneMap[calib.sword.bone]; if (!bone) return;
  const g = buildRod();
  g.position.copy(calib.sword.p); g.quaternion.copy(calib.sword.q); g.scale.multiply(calib.sword.s);
  bone.add(g); p.rod = g;
  if (ready) { p.rodReady = true; return; }   // hazır: olta elde, misina/şamandıra yok
  p.rodReady = false;
  // misina ve şamandıra
  const target = castTarget(p);
  if (p.id === myId) { const pos = p.group.position; p.ry = Math.atan2(target.x - pos.x, target.z - pos.z) + FACE_OFFSET; p.group.rotation.y = p.ry; }
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 16 }, () => new THREE.Vector3())), new THREE.LineBasicMaterial({ color: '#e8e8e0', transparent: true, opacity: 0.75 }));
  line.frustumCulled = false;
  const bobber = bobberMesh(); bobber.position.copy(target);
  scene.add(line, bobber);
  p.fishing = { line, bobber, target, t: 0, cast: 0.6, bite: false, landed: false };
  playOnce(p, 'Atk0');       // olta atma savuruşu
  if (sfx.swing) sfx.swing(p.cls, p.group.position);
}
const _tip = new THREE.Vector3(), _bp = new THREE.Vector3();
function updateFishing(dt, t) {
  if (typeof updateRodUi === 'function' && myId != null) updateRodUi(dt);
  for (const p of Object.values(players)) {
    const f = p.fishing; if (!f || !p.rod) continue;
    f.t += dt;
    p.rod.userData.tip.getWorldPosition(_tip);
    if (f.t < f.cast) {
      // atış: şamandıra uçtan suya yay çizerek gider
      const k = f.t / f.cast;
      f.bobber.position.lerpVectors(_tip, f.target, k); f.bobber.position.y += Math.sin(k * Math.PI) * 1.6;
    } else {
      if (!f.landed) { f.landed = true; ripple(f.target.x, f.target.z, true); }
      const dip = f.bite ? -0.09 + Math.sin(t * 22) * 0.05 : Math.sin(t * 2.6 + p.group.position.x) * 0.018;
      f.bobber.position.set(f.target.x + (f.bite ? Math.sin(t * 17) * 0.05 : 0), 0.08 + dip, f.target.z);
      f.bobber.rotation.z = f.bite ? Math.sin(t * 19) * 0.4 : Math.sin(t * 1.7) * 0.08;
      if (f.bite) {
        // balık takıldı: şamandıranın yanında suyun üstünde çırpınır, ara sıra sudan fırlar (Metin2 gibi)
        if (!f.fish) {
          const keys = ['b_hamsi', 'b_sazan', 'b_alabalik', 'b_levrek', 'b_yayin'], k = keys[Math.floor(Math.random() * keys.length)];
          f.fish = icons.fishMesh({ ...ITEMS[k], key: k }); f.fish.scale.setScalar(0.62); f.bobber.add(f.fish); f.fishT = 0;
        }
        f.fishT += dt; const a = f.fishT * 5.5, leap = Math.max(0, Math.sin(f.fishT * 3.1));
        f.fish.position.set(Math.cos(a) * 0.55, 0.02 + leap * leap * 0.75, Math.sin(a) * 0.55);
        f.fish.rotation.set(Math.sin(f.fishT * 14) * 0.5, -a + Math.PI / 2, leap * 0.9 + Math.sin(f.fishT * 20) * 0.25);
        if (leap > 0.97 && !f.splashed) { f.splashed = true; ripple(f.target.x, f.target.z, true); }
        else if (leap < 0.3) f.splashed = false;
      }
      f.rip = (f.rip || 0) + dt;
      if (f.rip > (f.bite ? 0.25 : 1.6)) { f.rip = 0; ripple(f.target.x, f.target.z, f.bite); }
    }
    // misina: uçtan şamandıraya hafif sarkan eğri
    _bp.copy(f.bobber.position); _bp.y += 0.12;
    const arr = f.line.geometry.attributes.position, sag = f.t < f.cast ? 0.05 : 0.35;
    for (let i = 0; i < arr.count; i++) {
      const k = i / (arr.count - 1);
      arr.setXYZ(i, _tip.x + (_bp.x - _tip.x) * k, _tip.y + (_bp.y - _tip.y) * k - Math.sin(k * Math.PI) * sag, _tip.z + (_bp.z - _tip.z) * k);
    }
    arr.needsUpdate = true;
  }
  for (let i = ripples.length - 1; i >= 0; i--) {
    const r = ripples[i]; r.t += dt;
    const k = r.t / r.life; r.m.scale.setScalar(0.15 + k * r.grow); r.m.material.opacity = 0.7 * (1 - k);
    if (k >= 1) { scene.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); ripples.splice(i, 1); }
  }
  updateCatch(dt, t);
}
// yakalanan balık sudan fırlar, karakterin başının üstünde çırpınır (Metin2'deki gibi), sonra çantaya girer
let caught = null;
function showCatch(key) {
  const me = players[myId], def = ITEMS[key]; if (!me || !def) return;
  if (caught) { scene.remove(caught.obj); caught = null; }
  const obj = new THREE.Group();
  const inner = def.slot === 'fish' && key !== 'b_cizme' ? icons.fishMesh({ ...def, key }) : iconBuilder(key, def)();
  inner.scale.setScalar(def.slot === 'fish' && key !== 'b_cizme' ? 1.05 : 0.7);
  obj.add(inner);
  const from = (me.lastBobber || castTarget(me)).clone();
  obj.position.copy(from); scene.add(obj);
  ripple(from.x, from.z, true); ripple(from.x, from.z, false);
  for (let i = 0; i < 14; i++) fx.emit(from.x, 0.15, from.z, { vx: (Math.random() - 0.5) * 2.5, vy: 2 + Math.random() * 2.5, vz: (Math.random() - 0.5) * 2.5, color: '#cfefff', size: 0.12, life: 0.7, gravity: 9 });
  caught = { obj, inner, from, t: 0 };
  const card = document.getElementById('catchCard');
  card.innerHTML = `${itemIcon(key, def, 54)}<div><small>${def.slot === 'fish' && key !== 'b_cizme' ? 'Balık tuttun!' : 'Oltana takıldı!'}</small><b style="color:${RARITY[def.rarity] || '#fff'}">${esc(def.name)}</b></div>`;
  card.classList.remove('show'); void card.offsetWidth; card.classList.add('show');
}
function updateCatch(dt, t) {
  if (!caught) return;
  const me = players[myId]; if (!me) { scene.remove(caught.obj); caught = null; return; }
  caught.t += dt;
  const head = me.group.position.clone(); head.y += 2.7;
  const c = caught;
  if (c.t < 0.7) {
    const k = c.t / 0.7;
    c.obj.position.lerpVectors(c.from, head, k); c.obj.position.y += Math.sin(k * Math.PI) * 1.8;
    c.obj.rotation.y += dt * 9;
  } else if (c.t < 2.6) {
    c.obj.position.copy(head); c.obj.position.y += Math.sin(t * 3) * 0.05;
    c.obj.rotation.y += dt * 1.6;
    c.inner.rotation.z = Math.sin(t * 16) * 0.35 * Math.max(0, 1 - (c.t - 0.7) / 2);   // çırpınma
  } else {
    const k = Math.min(1, (c.t - 2.6) / 0.35);
    c.obj.scale.setScalar(1 - k); c.obj.position.copy(head);
    if (k >= 1) { scene.remove(c.obj); caught = null; }
  }
}

// ---------- kılıç izi (CC0 weapon-trail): vuruş ve beceri sırasında silahın ucunda ışık şeridi bırakır ----------
const _tH = new THREE.Vector3(), _tE = new THREE.Vector3();
function trailEnds(p) {
  const def = ITEMS[p.look && p.look.weapon]; if (!def || !p.wMesh) return null;
  if (def.type === 'bow' || def.type === 'staff' || def.type === 'pickaxe' || p.rod || p.mounted) return null;
  const spec = def.model && ITEM_MODELS[def.model];
  const tip = spec && !spec.armor ? spec.len * (1 - spec.grip) - 0.04 : (def.len || 0.95) * 0.88;
  return [tip * 0.3, tip];
}
function updateWeaponTrail(p, dt) {
  const ends = p.dead ? null : trailEnds(p);
  const active = !!ends && (p.swingT > 0.02 || !!p.move);
  if (!p.trail) {
    if (!active) return;
    const me = players[myId];
    if (me && p.id !== myId && Math.hypot(me.group.position.x - p.group.position.x, me.group.position.z - p.group.position.z) > 40) return;   // uzaktakilere çizilmez
    const pal = WPAL[p.cls] || WPAL_DEF, up = (p.look.up && p.look.up.weapon) || 0;
    p.trail = createTrail(scene, { preset: 'steel', color: pal[0], tail: pal[1], core: '#ffffff', brightness: up >= 8 ? 1.5 : up >= 5 ? 1.2 : 1, life: 0.28 });
  }
  if (active) { if (!p.trail.emitting) p.trail.start(); } else if (p.trail.emitting) p.trail.stop();
  if (!ends || (!p.trail.emitting && p.trail.points === 0)) return;
  const wm = p.wMesh; wm.updateWorldMatrix(true, false);
  wm.localToWorld(_tH.set(0, ends[0], 0)); wm.localToWorld(_tE.set(0, ends[1], 0));
  p.trail.update(dt, _tH, _tE);
}
function removePlayer(id) {
  const p = players[id]; if (!p) return;
  if (p.pet) scene.remove(p.pet.root);
  if (p.trail) { p.trail.dispose(); p.trail = null; }
  scene.remove(p.group); p.label.el.remove(); delete players[id];
}
// kombo vuruşları: kılıç klipinin vuruş anına denk gelen bölümü (saniye) ve oynatma hızı
const ATK_CUTS = [['slash', 0.15, 0.95, 1.6], ['combo', 0.27, 1.2, 1.8], ['heavy', 0, 0.67, 1.3]];
function atkClips(clips) {
  const out = [];
  ATK_CUTS.forEach(([name, a, b, speed], i) => {
    const c = clips.find((x) => x.name === name); if (!c) return;
    const sub = THREE.AnimationUtils.subclip(c, 'Atk' + i, Math.round(a * 30), Math.round(b * 30), 30);
    sub.userData = { speed }; out.push(sub);
  });
  return out;
}
// KinemIQ kılıç klipleri: kılıçla bekleme (Idle yerine, savaş duruşu), 4. vuruş, savunma
// Unreal mannequin kemik adları -> mixamo adları (ölüm/öfke klipleri; yoksa retarget yalnız başı hareket ettirir)
const UE2MX = { pelvis: 'Hips', spine_01: 'Spine', spine_02: 'Spine1', spine_03: 'Spine2', neck_01: 'Neck', Head: 'Head', clavicle_l: 'LeftShoulder', upperarm_l: 'LeftArm', lowerarm_l: 'LeftForeArm', hand_l: 'LeftHand', clavicle_r: 'RightShoulder', upperarm_r: 'RightArm', lowerarm_r: 'RightForeArm', hand_r: 'RightHand', thigh_l: 'LeftUpLeg', calf_l: 'LeftLeg', foot_l: 'LeftFoot', ball_l: 'LeftToeBase', thigh_r: 'RightUpLeg', calf_r: 'RightLeg', foot_r: 'RightFoot', ball_r: 'RightToeBase' };
function ue2mx(g2) {
  if (!g2 || g2._mx) return g2; g2._mx = true;
  g2.scene.traverse((o) => { if (UE2MX[o.name]) o.name = UE2MX[o.name]; });
  for (const c of g2.animations) for (const t of c.tracks) { const i = t.name.indexOf('.'), n = t.name.slice(0, i); if (UE2MX[n]) t.name = UE2MX[n] + t.name.slice(i); }
  return g2;
}
function kqClips(sc, kq) {
  const out = [];
  ue2mx(kq.death); ue2mx(kq.rage);
  const one = (g2, name) => { const c = retargetClips(g2.scene, sc, g2.animations)[0]; if (c) c.name = name; return c; };
  if (kq.idle) {
    const c = one(kq.idle, 'SwordIdle'); if (c) out.push(c);
  }
  if (kq.slash) {
    const c = one(kq.slash, 'kqslash');
    if (c) { const sub = THREE.AnimationUtils.subclip(c, 'Atk3', 3, 40, 30); sub.userData = { speed: 1.5 }; out.push(sub); }
  }
  if (kq.block) {
    const c = one(kq.block, 'kqblock');
    if (c) { const sub = THREE.AnimationUtils.subclip(c, 'Block', 0, 30, 30); sub.userData = { speed: 1.4 }; out.push(sub); }
  }
  if (kq.death) { const c = one(kq.death, 'Death'); if (c) { c.userData = { speed: 1.0 }; out.push(c); } }   // ölüm: geriye savrulup sırtüstü yere düşer (son kare yatışta kalır)
  if (kq.rage) { const c = one(kq.rage, 'Rage'); if (c) { c.userData = { speed: 1.0 }; out.push(c); } }     // Öfke: çömelip güç toplar, kasılır (Şövalye)
  return out;
}
// tek seferlik klip (savunma): bekleme/koşmanın üstüne kısa süre oynar
function playOnce(p, name) {
  const act = p.actions && p.actions[name]; if (!act || p.mounted || p.dead) return;
  const sp = (act.getClip().userData || {}).speed || 1.4, from = p.actions[p.current];
  act.reset(); act.setLoop(THREE.LoopOnce, 1); act.clampWhenFinished = true; act.setEffectiveTimeScale(sp); act.setEffectiveWeight(1); act.play();
  if (from && from !== act) act.crossFadeFrom(from, 0.12, false);
  p.current = name; p.atkT = act.getClip().duration / sp;
}
// yeni vuruş başladıysa kılıç klipini oynat; bitince bekleme/koşmaya yumuşak geçiş
function updateAtkAnim(p, dt) {
  if (p.look && p.look.weapon === 'kazma') { p.prevSwingT = p.swingT; return false; }   // kazma: klip yerine baş üstünden indirme (applySwing)
  const prev = p.prevSwingT || 0; p.prevSwingT = p.swingT;
  // ilk vuruşta eski savurma ile KinemIQ savurması sırayla (her vuruş aynı görünmesin)
  const fresh = p.swingT > prev + 1e-4;
  if (fresh) {
    let an = 'Atk' + (p.combo || 0);
    if (!(p.combo || 0) && p.actions && p.actions.Atk3) { p.altAtk = !p.altAtk; if (p.altAtk) an = 'Atk3'; }
    p.lastAtk = an;
  }
  const act = p.actions && p.actions[p.lastAtk || 'Atk0'];
  if (p.swingT > prev + 1e-4 && act && !p.mounted && !p.dead) {
    const sp = (act.getClip().userData || {}).speed || 1.5;
    const from = p.actions[p.current];
    act.reset(); act.setLoop(THREE.LoopOnce, 1); act.clampWhenFinished = true; act.setEffectiveTimeScale(sp); act.setEffectiveWeight(1); act.play();
    if (from && from !== act) act.crossFadeFrom(from, 0.1, false);
    p.current = p.lastAtk || 'Atk0';
    p.atkT = act.getClip().duration / sp;
  }
  if (p.atkT > 0) {
    p.atkT -= dt;
    if (p.moving && p.swingT <= 0) p.atkT = 0;     // yürümeye başladıysa vuruşu kes
    if (p.atkT > 0.1) return true;
    p.atkT = 0;
  }
  return false;
}
function setAnim(p, name) {
  if (!p.mixer || p.current === name || !p.actions[name]) return;
  const from = p.actions[p.current], to = p.actions[name];
  to.reset().play();
  if (from) to.crossFadeFrom(from, 0.2, false);
  p.current = name;
}
function updateLabelText(p) { p.label.tn.textContent = `${p.name} · Sv. ${p.level}`; }

// ---------- saldırı hareketleri (3'lü kombo) ----------
const SWING_T = 0.45;
const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const seg = (t, a, b) => ease((t - a) / (b - a));
function swingPose(combo, t, cls) {
  const o = { twist: 0, bend: 0, armR: 0, armU: 0, fore: 0, lunge: 0 };
  if (combo === 0) {            // yukarıdan aşağı vuruş
    const a = seg(t, 0, 0.35), b = seg(t, 0.35, 0.6), c = seg(t, 0.6, 1);
    o.armR = 2.6 * a - 2.2 * b - 0.4 * c;
    o.fore = 0.6 * a - 0.6 * b;
    o.bend = 0.15 * a - 0.5 * b + 0.35 * c;
    o.twist = 0.2 * a - 0.5 * b + 0.3 * c;
  } else if (combo === 1) {     // yatay savuruş
    const a = seg(t, 0, 0.3), b = seg(t, 0.3, 0.6), c = seg(t, 0.6, 1);
    o.armR = 1.45 * a - 1.45 * c;
    o.armU = -1.3 * a + 2.5 * b - 1.2 * c;
    o.twist = -0.4 * a + 0.9 * b - 0.5 * c;
    o.bend = -0.1 * b + 0.1 * c;
  } else {                      // ileri saplama
    const a = seg(t, 0, 0.3), b = seg(t, 0.3, 0.5), c = seg(t, 0.55, 1);
    o.armR = 1.1 * a + 0.5 * b - 1.6 * c;
    o.fore = 0.9 * a - 0.9 * b;
    o.twist = 0.5 * a - 0.8 * b + 0.3 * c;
    o.bend = 0.1 * a - 0.4 * b + 0.3 * c;
    o.lunge = 0.6 * b - 0.6 * c;
  }
  return o;
}
const _pq = new THREE.Quaternion(), _rq = new THREE.Quaternion();
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _v4 = new THREE.Vector3(), _v5 = new THREE.Vector3();
// kemiği, çocuk kemiğine giden doğru dünyada verilen yöne bakacak şekilde döndürür
function aimBone(bone, child, dir) {
  bone.updateWorldMatrix(true, true);
  bone.getWorldPosition(_v4); child.getWorldPosition(_v5);
  const cur = _v5.sub(_v4); if (cur.lengthSq() < 1e-8) return; cur.normalize();
  _rq.setFromUnitVectors(cur, dir);
  bone.parent.getWorldQuaternion(_pq);
  bone.quaternion.premultiply(_pq.clone().invert().multiply(_rq).multiply(_pq));
  bone.updateMatrixWorld(true);
}
function rotWorld(bone, axis, angle) {
  if (!bone || !angle) return;
  bone.parent.getWorldQuaternion(_pq);
  _rq.setFromAxisAngle(axis, angle);
  const t = _pq.clone().invert().multiply(_rq).multiply(_pq);
  bone.quaternion.premultiply(t);
  bone.updateMatrixWorld(true);
}
const _f = new V3(), _u = new V3(0, 1, 0), _r = new V3();
// nefes: dururken göğüs kalkar-iner, omuzlar hafif yükselir, baş çok az sallanır
function applyBreath(p, t) {
  if (!p.bones || p.dead || p.swingT > 0) return;
  const still = p.moving ? 0.25 : 1;
  const ph = t * 1.9 + (p.breathPh || (p.breathPh = Math.random() * 6));
  const b = Math.sin(ph), b2 = Math.sin(ph * 0.5);
  const a = p.group.rotation.y - FACE_OFFSET;
  _f.set(Math.sin(a), 0, Math.cos(a));
  _r.crossVectors(_f, _u);
  p.model.updateMatrixWorld(true);
  rotWorld(p.bones.chest || p.bones.spine, _r, -b * 0.045 * still);
  rotWorld(p.bones.arm, _f, b * 0.035 * still);
  rotWorld(p.bones.armL, _f, -b * 0.035 * still);
  rotWorld(p.bones.neck, _r, b * 0.03 * still + (p.cls === 'elf' ? 0.12 : 0.22));   // baş dik: yüz öne/yukarı baksın
  rotWorld(p.bones.spine, _u, b2 * 0.025 * still);
}
// ata binince otur: uyluklar öne ve yana açılır (atın gövdesini sarar), baldırlar aşağı sarkar,
// kollar dizgin tutar gibi öne uzanır; gövde dik
function applyRide(p) {
  if (!p.bones || !p.mounted || isCloud(p.mounted) || !p.bones.upL) return;     // bulutun üstünde ayakta durulur
  const a = p.group.rotation.y - FACE_OFFSET;
  _f.set(Math.sin(a), 0, Math.cos(a));
  _r.crossVectors(_f, _u);
  p.model.updateMatrixWorld(true);
  // uyluk ve baldır yönleri mutlak verilir (animasyon pozundan bağımsız): iki bacak aynı açıyla eyerin iki yanına iner
  const sp = (MOUNTS[p.mounted] && MOUNTS[p.mounted].spread) || 0.5;
  const foot = (side) => p.footBones && p.footBones[side] || (p.footBones = p.footBones || {}, p.footBones[side] = Object.values(p.boneMap).find((x) => x.name.endsWith(side + 'Foot')));
  for (const [up, kn, side, sg] of [[p.bones.upL, p.bones.legL, 'Left', 1], [p.bones.upR, p.bones.legR, 'Right', -1]]) {
    if (!up || !kn) continue;
    const th = _v1.set(0, -Math.cos(1.0), 0).addScaledVector(_f, Math.sin(1.0)).applyAxisAngle(_u, sp * 1.5 * sg).normalize();   // uyluk: öne-aşağı, dışa açık
    aimBone(up, kn, th);
    const ft = foot(side); if (!ft) continue;
    const sh = _v2.set(0, -1, 0).addScaledVector(_f, -0.22).addScaledVector(_v3.copy(th).setY(0), 0.35).normalize();       // baldır: aşağı, hafif geriye, dizin açıklığını izler
    aimBone(kn, ft, sh);
  }
  if (p.bones.spine) rotWorld(p.bones.spine, _r, 0.12);                       // gövde hafif öne eğik
  if (p.swingT <= 0) {
    rotWorld(p.bones.arm, _r, 0.55); rotWorld(p.bones.armL, _r, 0.55);
    rotWorld(p.bones.fore, _r, 0.6); rotWorld(p.bones.foreL, _r, 0.6);
  }
}
// bekleme duruşu: göğüs dik, çene yukarıda, bacaklar hafif açık, silah kolu rahat; nefes ve hafif bakınma
function applyIdlePose(p, dt, t) {
  if (!p.bones || !p.model || p.dead || (p.id === myId && amDead)) return;
  const busy = p.moving || p.swingT > 0 || p.atkT > 0 || p.castT > 0 || p.move || (p.mounted && !isCloud(p.mounted));
  p.idleK = (p.idleK || 0) + ((busy ? 0 : 1) - (p.idleK || 0)) * Math.min(1, dt * 5);
  const k = p.idleK; if (k < 0.02) return;
  const ph = (p.id ? String(p.id).charCodeAt(0) : 0) * 0.37;
  const a = p.group.rotation.y - FACE_OFFSET;
  _f.set(Math.sin(a), 0, Math.cos(a));
  _r.crossVectors(_f, _u);
  p.model.updateMatrixWorld(true);
  const b = p.bones;
  rotWorld(b.spine, _r, (-0.05 + Math.sin(t * 1.7 + ph) * 0.012) * k);          // gövde dik, hafif geriye + nefes
  rotWorld(b.spine, _u, Math.sin(t * 0.45 + ph) * 0.05 * k);                      // yavaşça yana bakınma
  rotWorld(b.neck, _r, -0.05 * k); rotWorld(b.neck, _u, Math.sin(t * 0.45 + ph + 0.6) * 0.08 * k);
  rotWorld(b.upL, _f, -0.06 * k); rotWorld(b.upR, _f, 0.06 * k);                  // bacaklar hafif açık
  rotWorld(b.arm, _r, 0.16 * k); rotWorld(b.fore, _r, 0.3 * k);                   // silah kolu önde, rahat
  rotWorld(b.armL, _f, 0.12 * k); rotWorld(b.armL, _r, -0.05 * k);
}
// pelerinler yürürken arkaya uçuşur
function updateCapes(p, t) {
  if (!p.capes || !p.capes.length) return;
  const m = p.moving ? 1 : 0;
  p.capeM = (p.capeM || 0) + (m - (p.capeM || 0)) * 0.1;
  for (const c of p.capes) c.rotation.x = 0.12 + p.capeM * (0.55 + Math.sin(t * 9) * 0.08) + Math.sin(t * 1.4) * 0.03;
  if (p.robe) p.robe.visible = !p.mounted;
}
function applySwing(p) {
  const mo = p.moveOff || { x: 0, z: 0 };
  if (p.swingT <= 0 || !p.bones || p.atkT > 0) { if (p.model) { p.model.parent.position.x = mo.x; p.model.parent.position.z = mo.z; } return; }
  const t = 1 - p.swingT / SWING_T;
  const a = p.group.rotation.y - FACE_OFFSET;
  _f.set(Math.sin(a), 0, Math.cos(a));
  _r.crossVectors(_f, _u);
  const pk = p.look && p.look.weapon === 'kazma';
  const o = swingPose(pk ? 0 : p.combo, t, p.cls);
  if (pk) { o.armR *= 1.25; o.bend *= 1.7; o.fore *= 1.3; }   // kazma: iki elle baş üstünden, gövdeyle indirilir
  p.model.updateMatrixWorld(true);
  rotWorld(p.bones.spine, _u, o.twist);
  rotWorld(p.bones.spine, _r, -o.bend);
  rotWorld(p.bones.arm, _r, o.armR);
  rotWorld(p.bones.arm, _u, o.armU);
  rotWorld(p.bones.fore, _r, o.fore);
  // ileri hamle: modeli kendi önüne doğru it (grubun yerel ekseninde)
  const wrap = p.model.parent;
  wrap.position.x = Math.sin(-FACE_OFFSET) * o.lunge + mo.x;
  wrap.position.z = Math.cos(-FACE_OFFSET) * o.lunge + mo.z;
}

// büyü pozu: 'raise' iki kol başın üstüne kalkar, 'push' sağ kol öne uzanır, gövde hafif geriye
function applyCast(p, dt) {
  if (!(p.castT > 0) || !p.bones) return;
  p.castT = Math.max(0, p.castT - dt);
  const t = 1 - p.castT / p.castDur;
  const k = seg(t, 0, 0.3) * (1 - seg(t, 0.7, 1));
  const a = p.group.rotation.y - FACE_OFFSET;
  _f.set(Math.sin(a), 0, Math.cos(a));
  _r.crossVectors(_f, _u);
  p.model.updateMatrixWorld(true);
  const TS = t * (p.castDur || 1);   // saniye
  if (p.castKind && p.castKind.startsWith('sanat:')) { const b = SANAT[p.castKind.slice(6)]; if (b) b.poz(TS, (k, e, a2) => rotWorld(p.bones[k], e === 'r' ? _r : e === 'f' ? _f : _u, a2)); return; }
  if (p.castKind === 'gorkide') {   // Kan Orkidesi: sağ el çiçeğe uzanır, her nabızda çekilir, sonunda yumruk olup geri çekilir
    const on = seg(TS, 0.1, 0.4) * (1 - seg(TS, 1.72, 1.9)), pl = seg(TS, 1.72, 1.9) * (1 - seg(TS, 2.0, 2.25)), be = TS > 0.6 && TS < 1.6 ? Math.max(0, Math.sin((TS - 0.6) * Math.PI / 0.4)) : 0;
    rotWorld(p.bones.arm, _r, 1.5 * on + 0.7 * pl); rotWorld(p.bones.fore, _r, 0.25 * be * on + 1.7 * pl); rotWorld(p.bones.armL, _f, 0.7 * on + 0.4 * pl); rotWorld(p.bones.armL, _r, -0.4 * on);
    rotWorld(p.bones.spine, _r, -0.1 * on + 0.15 * be * on + 0.22 * pl);
  } else if (p.castKind === 'rdiken') {   // Diken Yolu: iki el yerden yukarı çekilir (sarmaşıklar çıkar), sonunda göğe kalkar
    const lo = seg(TS, 0.02, 0.18) * (1 - seg(TS, 0.22, 0.42)), up = seg(TS, 0.24, 0.5) * (1 - seg(TS, 0.85, 1.0)), hi = seg(TS, 0.95, 1.15) * (1 - seg(TS, 1.4, 1.75));
    rotWorld(p.bones.arm, _r, 0.5 * lo + 1.55 * up + 2.4 * hi); rotWorld(p.bones.armL, _r, 0.5 * lo + 1.55 * up + 2.4 * hi); rotWorld(p.bones.arm, _f, -0.35 * up - 0.4 * hi); rotWorld(p.bones.armL, _f, 0.35 * up + 0.4 * hi); rotWorld(p.bones.fore, _r, 0.3 * up); rotWorld(p.bones.foreL, _r, 0.3 * up);
    rotWorld(p.bones.spine, _r, -0.35 * lo + 0.08 * up + 0.2 * hi); rotWorld(p.bones.neck, _r, 0.25 * lo);
  } else if (p.castKind === 'ginfaz') {   // Gölge İnfazı: havada iki el başın üstünde, inişte sert darbe
    const up = seg(TS, 1.0, 1.25) * (1 - seg(TS, 1.46, 1.54)), dn = seg(TS, 1.46, 1.56) * (1 - seg(TS, 1.75, 2.0)), cr = seg(TS, 0.02, 0.2) * (1 - seg(TS, 0.8, 1.0));
    rotWorld(p.bones.arm, _r, 2.7 * up + 1.0 * dn + 0.9 * cr); rotWorld(p.bones.armL, _r, 2.5 * up + 0.9 * dn + 0.9 * cr); rotWorld(p.bones.fore, _r, 0.35 * up + 1.2 * cr); rotWorld(p.bones.foreL, _r, 0.35 * up + 1.2 * cr);
    rotWorld(p.bones.spine, _r, 0.2 * up - 0.3 * dn - 0.2 * cr); rotWorld(p.bones.neck, _r, 0.25 * dn);
  } else if (p.castKind === 'ghukum') {   // Altın Hüküm: havada kollar iki yana açılıp göğe kalkar, hükümde aşağı iner
    const op = seg(TS, 0.2, 0.7) * (1 - seg(TS, 2.3, 2.5)), hi = seg(TS, 1.9, 2.25) * (1 - seg(TS, 2.38, 2.5)), dn = seg(TS, 2.4, 2.52) * (1 - seg(TS, 2.8, 3.1));
    rotWorld(p.bones.arm, _f, -(1.5 + 1.0 * hi) * op); rotWorld(p.bones.armL, _f, (1.5 + 1.0 * hi) * op); rotWorld(p.bones.arm, _r, 0.9 * dn); rotWorld(p.bones.armL, _r, 0.9 * dn);
    rotWorld(p.bones.spine, _r, 0.18 * op - 0.3 * dn); rotWorld(p.bones.neck, _r, 0.15 * op + 0.2 * dn);
  } else if (p.castKind === 'fdans') {   // kollar yana açık hızlı dönüş
    const sp = seg(TS, 0.05, 0.2) * (1 - seg(TS, 1.65, 1.85));
    rotWorld(p.bones.arm, _f, -1.4 * sp); rotWorld(p.bones.armL, _f, 1.4 * sp); rotWorld(p.bones.fore, _r, -0.15 * sp); rotWorld(p.bones.spine, _r, 0.08 * sp);
  } else if (p.castKind === 'fay') {   // kılıç başın üstüne kalkar, dalışta sert iner
    const up = seg(TS, 0.25, 0.55) * (1 - seg(TS, 1.28, 1.34)), dn = seg(TS, 1.3, 1.38) * (1 - seg(TS, 1.75, 1.95));
    rotWorld(p.bones.arm, _r, 2.6 * up + 1.1 * dn); rotWorld(p.bones.armL, _r, 1.4 * up + 0.8 * dn);
    rotWorld(p.bones.spine, _r, 0.2 * up - 0.2 * dn); rotWorld(p.bones.neck, _r, 0.2 * up + 0.25 * dn);
  } else if (p.castKind === 'fejder') {   // kılıç geri çekilir, atılırken öne uzanır
    const wd = seg(TS, 0, 0.5) * (1 - seg(TS, 0.55, 0.65)), th = seg(TS, 0.6, 0.72) * (1 - seg(TS, 1.15, 1.45));
    rotWorld(p.bones.arm, _r, -0.5 * wd + 1.5 * th); rotWorld(p.bones.fore, _r, 0.3 * th); rotWorld(p.bones.armL, _f, 0.8 * wd + 0.6 * th);
    rotWorld(p.bones.spine, _r, -0.1 * wd + 0.1 * th); rotWorld(p.bones.neck, _r, 0.1 * th);
  } else if (p.castKind === 'fidam') {   // kollar açılarak yükselir, fırlatışta ileri uzanır, inişte kılıç yere iner
    const op = seg(TS, 0.2, 0.7) * (1 - seg(TS, 1.45, 1.55)), th = seg(TS, 1.5, 1.6) * (1 - seg(TS, 2.3, 2.4)), sl = seg(TS, 2.35, 2.45) * (1 - seg(TS, 2.7, 2.95));
    rotWorld(p.bones.arm, _f, -1.1 * op); rotWorld(p.bones.armL, _f, 1.1 * op); rotWorld(p.bones.arm, _r, 1.2 * op + 1.5 * th + 1.2 * sl); rotWorld(p.bones.armL, _r, 1.0 * op + 1.2 * th + 1.0 * sl);
    rotWorld(p.bones.spine, _r, -0.1 * op - 0.1 * sl); rotWorld(p.bones.neck, _r, 0.1 * op + 0.2 * sl);
  } else if (p.castKind === 'fsmash') {   // Cehennem Yer Darbesi: iki el başın üstünde, sert iniş
    const up = seg(TS, 0.1, 0.62) * (1 - seg(TS, 0.92, 0.99)), dn = seg(TS, 0.92, 1.02) * (1 - seg(TS, 1.45, 1.85));
    rotWorld(p.bones.arm, _r, 2.75 * up + 1.05 * dn); rotWorld(p.bones.armL, _r, 2.5 * up + 0.95 * dn); rotWorld(p.bones.armL, _f, -0.3 * up); rotWorld(p.bones.arm, _f, 0.15 * up);
    rotWorld(p.bones.fore, _r, 0.35 * up); rotWorld(p.bones.foreL, _r, 0.35 * up);
    rotWorld(p.bones.spine, _r, 0.2 * up - 0.28 * dn); rotWorld(p.bones.neck, _r, 0.12 * up + 0.3 * dn);   // kalkarken hafif geriye, inerken öne; baş öne bakar
  } else if (p.castKind === 'ftriple') {   // Kızıl Üçlü İnfaz: kalça-omuz dönüşüyle yatay iki savuruş, havadan çapraz infaz
    const Y = triYaw(TS), Rc = 1 - seg(TS, 1.6, 1.95), W3 = seg(TS, 0.82, 1.15), S3 = seg(TS, 1.28, 1.44);
    const E = Rc * (1.45 * seg(TS, 0, 0.12) + 1.15 * W3 * (1 - S3) - 0.95 * S3);
    rotWorld(p.bones.arm, _r, E); rotWorld(p.bones.arm, _u, Y); rotWorld(p.bones.fore, _r, 0.25 * Rc * seg(TS, 0, 0.12));
    rotWorld(p.bones.spine, _u, 0.4 * Y); if (p.bones.chest) rotWorld(p.bones.chest, _u, 0.25 * Y);
    rotWorld(p.bones.armL, _f, 0.5 * Rc); rotWorld(p.bones.armL, _r, 0.35 * Rc); rotWorld(p.bones.armL, _u, -0.3 * Y);
    const lean = -0.3 * S3 * (1 - seg(TS, 1.5, 1.8)); rotWorld(p.bones.spine, _r, lean); rotWorld(p.bones.neck, _r, -lean * 1.1);   // 3. darbede gövde öne, baş düz
  } else if (p.castKind === 'fspin') {   // Kasırga Kılıç: kollar yana açık kılıç dönüşü, her turda farklı eğim (düz / yukarı / aşağı)
    const sp = seg(TS, 0.1, 0.25) * (1 - seg(TS, 1.65, 1.85));
    const tilt = (seg(TS, 0.7, 0.8) * (1 - seg(TS, 1.15, 1.25)) * 0.5 - seg(TS, 1.2, 1.3) * (1 - seg(TS, 1.65, 1.75)) * 0.5);
    rotWorld(p.bones.arm, _f, -1.5 * sp); rotWorld(p.bones.armL, _f, 1.3 * sp); rotWorld(p.bones.arm, _r, tilt * 1.2);
    rotWorld(p.bones.spine, _f, tilt * 0.5 * sp); rotWorld(p.bones.spine, _r, 0.12 * sp);
  } else if (p.castKind === 'fmoon') {   // Karanlık Ay Kesişi: kılıç geriye, havada başın üstüne, inişte çapraz sert darbe
    const wu = seg(TS, 0.05, 0.5) * (1 - seg(TS, 0.66, 0.78)), up = seg(TS, 0.66, 0.9) * (1 - seg(TS, 0.92, 0.99)), dn = seg(TS, 0.92, 1.0) * (1 - seg(TS, 1.3, 1.7));
    rotWorld(p.bones.arm, _r, -1.2 * wu + 2.6 * up + 0.9 * dn); rotWorld(p.bones.arm, _u, 0.8 * dn - 0.5 * up); rotWorld(p.bones.arm, _f, -0.5 * wu);
    rotWorld(p.bones.armL, _r, -0.7 * wu + 2.3 * up + 0.8 * dn); rotWorld(p.bones.armL, _f, 0.4 * dn);
    rotWorld(p.bones.spine, _r, -0.25 * wu + 0.2 * up - 0.3 * dn); rotWorld(p.bones.spine, _u, 0.35 * wu - 0.4 * dn); rotWorld(p.bones.neck, _r, 0.15 * wu + 0.3 * dn);
  } else if (p.castKind === 'fknee') {   // Ejder Diz Kıran: atılış, kılıç, kavrama, diz, tekme (bacaklar mutlak yönle)
    const sp = seg(TS, 0, 0.2) * (1 - seg(TS, 0.4, 0.5)), sl = seg(TS, 0.34, 0.5) * (1 - seg(TS, 0.62, 0.8)), gr = seg(TS, 0.55, 0.8) * (1 - seg(TS, 1.2, 1.4));
    const K0 = seg(TS, 1.0, 1.14) * (1 - seg(TS, 1.3, 1.45)), K1 = seg(TS, 1.52, 1.62) * (1 - seg(TS, 1.8, 1.95)), pull = seg(TS, 1.05, 1.16) * (1 - seg(TS, 1.3, 1.45));
    rotWorld(p.bones.arm, _r, -0.7 * sp + 1.9 * sl + 0.5 * gr + 0.4 * K1); rotWorld(p.bones.arm, _u, -0.9 * sl * (1 - seg(TS, 0.44, 0.5)) + 1.0 * seg(TS, 0.42, 0.5) * (1 - seg(TS, 0.62, 0.8)));
    rotWorld(p.bones.armL, _r, 1.45 * gr - 0.9 * pull + 0.2 * sp); rotWorld(p.bones.foreL, _r, 0.4 * gr); rotWorld(p.bones.armL, _f, -0.9 * K1);
    const lean = -0.3 * sp - 0.22 * gr - 0.2 * pull + 0.18 * K1; rotWorld(p.bones.spine, _r, lean); rotWorld(p.bones.neck, _r, -lean * 1.1);
    const th = (-85 + 125 * K0 + 95 * K1) * Math.PI / 180, foot = p.footBones && p.footBones.Right || (p.footBones = p.footBones || {}, p.footBones.Right = Object.values(p.boneMap).find((x) => x.name.endsWith('RightFoot')));
    if ((K0 > 0.01 || K1 > 0.01) && p.bones.upR && p.bones.legR && foot) {
      const thigh = _v1.set(0, Math.sin(th), 0).addScaledVector(_f, Math.cos(th)).normalize();
      aimBone(p.bones.upR, p.bones.legR, thigh);
      const down = _v2.set(0, -1, 0).addScaledVector(_f, -0.3).normalize(), fw = _v3.copy(_f).multiplyScalar(0.98).addScaledVector(_u, 0.1).normalize();
      aimBone(p.bones.legR, foot, down.lerp(fw, K1).normalize());
    }
  } else if (p.castKind === 'fmagma') {   // kılıç başın üstüne kalkık bekler, 1.1 sn'de sert iner
    const up = seg(TS, 0.2, 0.6) * (1 - seg(TS, 1.1, 1.18)), dn = seg(TS, 1.15, 1.3) * (1 - seg(TS, 1.6, 1.85));
    rotWorld(p.bones.arm, _r, 2.7 * up + 1.3 * dn); rotWorld(p.bones.armL, _r, 1.5 * up + 0.8 * dn); rotWorld(p.bones.spine, _r, 0.2 * up - 0.1 * dn); rotWorld(p.bones.neck, _r, 0.2 * up + 0.2 * dn);
  } else if (p.castKind === 'fmeteor') {   // kılıç gökyüzüne kalkık bekler, 2.6 sn'de sert iner
    const up = seg(TS, 0.15, 0.55) * (1 - seg(TS, 2.55, 2.62)), dn = seg(TS, 2.6, 2.7) * (1 - seg(TS, 3.0, 3.3));
    rotWorld(p.bones.arm, _r, 2.7 * up + 1.2 * dn); rotWorld(p.bones.armL, _r, 1.2 * up + 0.6 * dn); rotWorld(p.bones.spine, _r, 0.22 * up - 0.12 * dn); rotWorld(p.bones.neck, _r, 0.25 * up + 0.2 * dn);
  } else if (p.castKind === 'fyagmur') {   // Kılıç Yağmuru: kılıç göğe kalkar, 1.6 sn'de aşağı buyurur
    const up = seg(TS, 0.1, 0.4) * (1 - seg(TS, 1.5, 1.6)), dn = seg(TS, 1.52, 1.62) * (1 - seg(TS, 1.85, 2.1)), pu = up * Math.sin(TS * 9) * 0.12;
    rotWorld(p.bones.arm, _r, (2.75 + pu) * up + 1.2 * dn); rotWorld(p.bones.armL, _r, 0.9 * up + 0.5 * dn); rotWorld(p.bones.armL, _f, 0.5 * up); rotWorld(p.bones.spine, _r, 0.18 * up - 0.18 * dn); rotWorld(p.bones.neck, _r, 0.2 * up + 0.2 * dn);
  } else if (p.castKind === 'storm') {   // Kızıl Fırtına: iki kol yana açık dönüş, sıçrarken başın üstüne, çarpmada sert iner
    const sp = seg(t, 0.02, 0.1) * (1 - seg(t, 0.66, 0.72)), up = seg(t, 0.66, 0.77) * (1 - seg(t, 0.79, 0.85)), dn = seg(t, 0.79, 0.85) * (1 - seg(t, 0.94, 1));
    rotWorld(p.bones.arm, _f, -1.45 * sp); rotWorld(p.bones.armL, _f, 1.45 * sp);
    rotWorld(p.bones.fore, _r, -0.15 * sp); rotWorld(p.bones.spine, _r, 0.1 * sp);
    rotWorld(p.bones.arm, _r, 2.7 * up + 1.2 * dn); rotWorld(p.bones.armL, _r, 2.7 * up + 1.2 * dn);
    rotWorld(p.bones.spine, _r, 0.25 * up - 0.25 * dn); rotWorld(p.bones.neck, _r, 0.2 * up + 0.3 * dn);   // baş öne bakmaya devam eder
  } else if (p.castKind === 'slam') {   // asa yere vurma: kollar başın üstüne kalkar, sonra sert iner
    const up = seg(t, 0, 0.4) * (1 - seg(t, 0.45, 0.56)), dn = seg(t, 0.45, 0.56) * (1 - seg(t, 0.8, 1));
    rotWorld(p.bones.arm, _r, 2.6 * up + 1.1 * dn); rotWorld(p.bones.armL, _r, 2.4 * up + 1.0 * dn);
    rotWorld(p.bones.spine, _r, 0.25 * up - 0.25 * dn); rotWorld(p.bones.neck, _r, 0.2 * up + 0.3 * dn);
  } else if (p.castKind === 'raise') {
    rotWorld(p.bones.arm, _r, 2.5 * k); rotWorld(p.bones.armL, _r, 2.5 * k);
    rotWorld(p.bones.arm, _f, -0.35 * k); rotWorld(p.bones.armL, _f, 0.35 * k);
    rotWorld(p.bones.spine, _r, 0.18 * k);
    rotWorld(p.bones.neck, _r, 0.25 * k);
  } else {
    rotWorld(p.bones.arm, _r, 1.5 * k); rotWorld(p.bones.fore, _r, 0.2 * k);
    rotWorld(p.bones.armL, _r, 0.6 * k);
    rotWorld(p.bones.spine, _u, -0.35 * k);
    rotWorld(p.bones.spine, _r, -0.12 * k);
  }
}

// ---------- yaratıklar ----------
const mobs = {};
let MOBS = {};

// insansı yaratıklar (haydut, şövalye, iskelet...) asker modelinin boyanmış kopyasıdır
function humanoidMob(def) {
  const root = new THREE.Group();
  if (!gltf) {
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.4, 1.0, 4, 8), mat(def.color));
    body.position.y = 0.9; body.castShadow = true; root.add(body);
    return { root, update() {} };
  }
  const model = SkeletonUtils.clone(gltf.scene);
  const tint = new THREE.Color(def.shape === 'skeleton' ? '#e8e2d0' : def.color);
  const boneMap = {};
  model.traverse((o) => {
    if (o.isBone) boneMap[o.name] = o;
    if (o.isMesh) {
      o.castShadow = true;
      o.material = [].concat(o.material).map((m) => { const c = m.clone(); c.color.lerp(tint, def.shape === 'skeleton' ? 0.85 : 0.65); return c; });
      if (o.material.length === 1) o.material = o.material[0];
    }
  });
  const wrap = new THREE.Group();
  wrap.add(model);
  if (calib) {
    wrap.scale.setScalar(1 / calib.k); wrap.position.y = -calib.minY / calib.k;
    const bone = boneMap[calib.sword.bone];
    if (bone) {
      const w = swordMesh({ color: (def.style && def.style.weapon) || (def.boss ? '#ffb347' : '#9aa3ad'), len: 0.9, glow: def.boss });
      w.position.copy(calib.sword.p); w.quaternion.copy(calib.sword.q); w.scale.multiply(calib.sword.s);
      bone.add(w);
    }
  }
  const turn = new THREE.Group(); turn.rotation.y = FACE_OFFSET; turn.add(wrap);
  root.add(turn);
  const mixer = new THREE.AnimationMixer(model);
  const actions = {};
  for (const clip of gltf.animations) actions[clip.name] = mixer.clipAction(clip);
  let current = 'Idle';
  if (actions.Idle) actions.Idle.play();
  return {
    root,
    update(t, moving, atk, dt) {
      const want = moving ? 'Run' : 'Idle';
      if (want !== current && actions[want]) {
        actions[want].reset().play();
        if (actions[current]) actions[want].crossFadeFrom(actions[current], 0.2, false);
        current = want;
      }
      mixer.update(dt);
      wrap.rotation.x = atk * 0.35;
    },
  };
}

function createMob(m) {
  if (mobs[m.id]) return;
  const def = MOBS[m.key];
  if (!def) return;
  const v = buildMob(def, humanoidMob);
  v.root.position.set(m.x, 0, m.z);
  v.root.rotation.y = m.ry || 0;
  scene.add(v.root);
  const label = makeLabel(`${def.name} · Sv. ${def.lv}`, def.boss ? '#ff6a3d' : (def.aggro ? '#ffb4a3' : '#f4f1e8'), true);
  if (def.boss) label.el.classList.add('boss');
  label.hp.style.width = (100 * m.hp / m.max) + '%';
  let sword = null;   // style.sword: yaratığın eline kılıç verilir (ör. Hiçlik Yozlaştırıcısı); saldırıda aşağı doğru savrulur
  if (def.style && def.style.sword) {
    sword = new THREE.Group(); const sp0 = def.style.swordPos || [-0.5, 1.22, 0.25]; sword.position.set(sp0[0], sp0[1], sp0[2]);   // v.root zaten def.scale ile büyütüldü: konum ve boyut kök uzayında
    const sm = def.style.swordModel && ITEM_MODELS[def.style.swordModel] ? itemModel(def.style.swordModel, swordMesh({ color: def.style.sword, len: 1.7, glow: true })) : swordMesh({ color: def.style.sword, len: 1.7, glow: true });
    if (def.style.swordModel) sm.scale.setScalar(def.style.swordScale || 1.5);
    sword.userData.keep = true;   // model (glb) sonradan yüklenince kökteki eski parçalar silinir; kılıç silinmesin
    sword.add(sm); sword.rotation.x = 0.7; v.root.add(sword);
  }
  mobs[m.id] = { id: m.id, key: m.key, def, v, label, sword, hp: m.hp, max: m.max, target: new THREE.Vector3(m.x, 0, m.z),
                 ry: m.ry || 0, moving: false, atkT: 0, t: Math.random() * 10, height: v.height ? v.height + 0.25 : (def.shape === 'flyer' ? 3.2 : 2.2) * (def.scale || 1) };
}
function removeMob(id) {
  const m = mobs[id]; if (!m) return;
  scene.remove(m.v.root); m.label.el.remove(); delete mobs[id];
}
// ölen yaratık yan yatar ve bir süre yerde kalır (boss'lar daha uzun), sonra toprağa gömülür
const corpses = [];
function killMobVisual(m, boss) {
  m.label.el.remove(); delete mobs[m.id];
  const root = m.v.root;
  if (m.hava) { root.position.y = hasGround() ? groundH(root.position.x, root.position.z) : 0; root.rotation.x = 0; }
  // yerdeki halka/parıltı gövdeyle birlikte dikilmesin diye kaldırılır
  const flat = []; root.traverse((o) => { if (o.geometry && (o.geometry.type === 'RingGeometry' || o.geometry.type === 'CircleGeometry')) flat.push(o); });
  for (const o of flat) o.parent.remove(o);
  // yere yatınca gövdenin yarı genişliği kadar kaldırılır (yarısı toprağa girmesin)
  const ry = root.rotation.y; root.rotation.y = 0; root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root), size = box.getSize(new THREE.Vector3());
  root.rotation.y = ry; root.rotation.order = 'YXZ';
  const half = Math.max(0.05, Math.min(size.x, size.z) / 2);
  // kendi ölüm animasyonu olan model devrilmez, animasyonunu oynatır
  const anim = m.v.die && m.v.die() ? m.v : null;
  corpses.push({ root, t: 0, side: Math.random() < 0.5 ? 1 : -1, half, lie: boss ? 12 : 3, boss, y0: root.position.y, dust: false, anim });
}
function updateCorpses(dt) {
  for (let i = corpses.length - 1; i >= 0; i--) {
    const c = corpses[i]; c.t += dt;
    const fallT = c.boss ? 1.6 : 0.6, fall = Math.min(1, c.t / fallT), e = c.boss ? fall * fall * (3 - 2 * fall) : fall * fall;     // hızlanarak devrilir (boss: sendeleyip sırtüstü)
    const bounce = fall >= 1 ? Math.sin(Math.min(1, (c.t - fallT) / 0.25) * Math.PI) * 0.06 : 0;
    let y;
    if (c.anim) { c.anim.update(c.t, false, 0, dt); y = c.y0; }
    else {
      if (c.boss) { c.root.rotation.x = -(Math.PI / 2) * e + bounce; c.root.rotation.z = 0; }   // boss: geriye doğru, sırtüstü düşer
      else c.root.rotation.z = c.side * (Math.PI / 2) * e - c.side * bounce;
      y = c.y0 + c.half * Math.sin(e * Math.PI / 2);
    }
    if (fall >= 1 && !c.dust) {
      c.dust = true;
      const p = c.root.position, n = c.boss ? 40 : 14;
      for (let k = 0; k < n; k++) { const a = Math.random() * Math.PI * 2; fx.emit(p.x + Math.cos(a) * c.half * 2, 0.2, p.z + Math.sin(a) * c.half * 2, { vx: Math.cos(a) * 2, vy: 0.8, vz: Math.sin(a) * 2, color: '#b8a888', size: c.boss ? 1.2 : 0.5, life: 1.0, grow: 1.5, drag: 2 }); }
      if (c.boss) sfx.hit('stone', true, p);
    }
    const sinkT = c.t - c.lie;
    if (sinkT > 0) y -= (c.half * 2 + 0.2) * Math.min(1, sinkT / 1.5);
    c.root.position.y = y;
    if (sinkT > 1.5) { scene.remove(c.root); corpses.splice(i, 1); }
  }
}
// havaya savrulan yaratık: hızla yükselir, tepede asılı kalır, sonunda yere çakılır
function havaUpdate(m, dt) {
  const v = m.hava, R = m.v.root; v.t += dt; const u = Math.min(1, v.t / v.d), y0 = hasGround() ? groundH(R.position.x, R.position.z) : 0;
  const y = u < 0.4 ? 1 - Math.pow(1 - u / 0.4, 2.6) : u < 0.78 ? 1 - 0.08 * Math.sin((u - 0.4) / 0.38 * Math.PI) : 1 - Math.pow((u - 0.78) / 0.22, 2);
  R.position.y = y0 + v.h * y; R.rotation.x = -0.9 * Math.sin(Math.min(1, u * 1.15) * Math.PI);
  if (u >= 1) { R.position.y = y0; R.rotation.x = 0; m.hava = null; }
}
function updateMobs(dt) {
  for (const m of Object.values(mobs)) {
    m.t += dt;
    m.v.root.position.lerp(m.target, 1 - Math.exp(-10 * dt));
    if (hasGround()) m.v.root.position.y = groundH(m.v.root.position.x, m.v.root.position.z);
    m.v.root.rotation.y = angleLerp(m.v.root.rotation.y, m.ry, 1 - Math.exp(-10 * dt));
    if (m.hava) havaUpdate(m, dt);
    if (m.atkT > 0) m.atkT = Math.max(0, m.atkT - dt);
    const atk = m.fs ? 0 : m.atkT > 0 ? Math.sin((1 - m.atkT / 0.4) * Math.PI) : 0;
    if (m.sword) {   // vuruş: kılıç geriye kalkar, sertçe aşağı iner, yerine döner (0 → 1 ilerleme)
      const u = m.atkT > 0 ? 1 - m.atkT / 0.4 : -1, sw = m.sword;
      const pz0 = (m.def.style.swordPos || [0, 0, 0.25])[2]; let rx = 0.7 + Math.sin(m.t * 2) * 0.03, pz = pz0;
      if (u >= 0) {
        if (u < 0.3) rx = 0.7 + (-0.7 - 0.7) * (u / 0.3);
        else if (u < 0.6) { const k = (u - 0.3) / 0.3; rx = -0.7 + (2.5 + 0.7) * k * k; pz = pz0 + 0.5 * k; }
        else { const k = (u - 0.6) / 0.4; rx = 2.5 + (0.7 - 2.5) * k; pz = pz0 + 0.5 - 0.5 * k; }
        if (u > 0.4 && u < 0.62 && Math.random() < 0.9) { sw.updateWorldMatrix(true, false); _wv.set(0, 1.5, 0); sw.localToWorld(_wv); fx.emit(_wv.x, _wv.y, _wv.z, { vx: (Math.random() - 0.5) * 2, vy: Math.random() * 1.5, vz: (Math.random() - 0.5) * 2, color: m.def.style.sword || '#b48aff', size: 0.4, life: 0.4, drag: 2 }); }
      }
      sw.rotation.x = rx; sw.position.z = pz;
    }
    if (!(m.frozenUntil > performance.now())) m.v.update(m.t, m.moving, atk, dt);
    if (m.v.treant) treantAnimate(m);
    if (m.claw) clawAnimate(m);
    if (m.slam && !(m.frozenUntil > performance.now())) slamAnimate(m, groundH);
    if (m.fs) {   // golem: iki kolu başının üstüne kaldırır (0-0.6), hızla yere çakar (0.6-0.7), bekler, geri döner
      if (!m.arms) { m.arms = []; m.v.root.traverse((o) => { if (o.isBone && /^upper_arm[LR]$/.test(o.name)) m.arms.push(o); }); }
      const u = m.atkT > 0 ? 1 - m.atkT / 1.0 : -1;
      if (u >= 0 && m.arms.length) {
        const ss = (k) => k * k * (3 - 2 * k), cl = (k) => Math.min(1, Math.max(0, k));
        let a;
        if (u < 0.6) a = 1.7 * ss(cl(u / 0.6));
        else if (u < 0.68) a = 1.7 - 3.7 * ss(cl((u - 0.6) / 0.08));
        else if (u < 0.85) a = -2.0;
        else a = -2.0 * (1 - ss(cl((u - 0.85) / 0.15)));
        m.v.root.rotation.x = 0;
        for (const b of m.arms) b.rotateX(a);
        const dip = u > 0.6 && u < 0.9 ? 0.3 * Math.sin(cl((u - 0.6) / 0.3) * Math.PI) : 0;   // çarpmada gövde çöker
        m.v.root.position.y -= dip;
      }
    }
    placeLabel(m.label, m.v.root.position.x, m.height + 0.4 + m.v.root.position.y, m.v.root.position.z);
    // Gölge Ejder: kanat kemikleri boyunca kırmızı alev yanar
    if (m.def && m.def.style && m.def.style.model === 'golge_ejder') {
      if (!m.wingBones) { m.wingBones = []; m.v.root.traverse((o) => { if (o.isBone && /^Wing_(Fore|Hand|Finger\d?b?)_[LR]$/.test(o.name)) m.wingBones.push(o); }); }
      const me = players[myId];
      if (m.wingBones.length && (!me || Math.hypot(me.group.position.x - m.v.root.position.x, me.group.position.z - m.v.root.position.z) < 70)) {
        m.wf = (m.wf || 0) + dt;
        while (m.wf > 0.05) {
          m.wf -= 0.05;
          m.v.root.updateMatrixWorld(true);
          for (let q = 0; q < 5; q++) {
            const b = m.wingBones[(Math.random() * m.wingBones.length) | 0], w = _wv;
            b.getWorldPosition(w);
            fx.emit(w.x + (Math.random() - 0.5) * 0.3, w.y - groundH(w.x, w.z) + 0.1, w.z + (Math.random() - 0.5) * 0.3,
              { vx: (Math.random() - 0.5) * 0.4, vy: 1.2 + Math.random() * 1.2, vz: (Math.random() - 0.5) * 0.4, color: FIRE[(Math.random() * 3) | 0], size: 0.35 + Math.random() * 0.35, life: 0.5 + Math.random() * 0.4, grow: 0.8 });
          }
        }
      }
    }
  }
}
const _wv = new THREE.Vector3();


// ---------- yerdeki ganimet ----------
const drops = {};
function dropMesh(d) {
  const g = new THREE.Group();
  const def = d.key ? ITEMS[d.key] : null;
  const rarity = def ? def.rarity : 0;
  let shape, relic = null;
  if (def && RELIC_KIND[d.key]) {
    relic = relicMesh(RELIC_KIND[d.key], { tier: RELIC_TIER[RELIC_KIND[d.key]], fx: true, ground: true });
    relic.scale.setScalar(0.42); relic.position.y = relic.userData.h * 0.5 * 0.42 + 0.22; shape = relic.userData.item;
  } else if (!def) {
    shape = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.05, 10),
        new THREE.MeshStandardMaterial({ color: '#f2c94c', metalness: 0.8, roughness: 0.3, emissive: '#7a5a00', emissiveIntensity: 0.4 }));
      c.position.set(i * 0.08 - 0.08, 0.03 + i * 0.05, i % 2 * 0.06);
      shape.add(c);
    }
  } else if (def.slot === 'weapon') {
    shape = weaponMesh(def); shape.rotation.z = Math.PI / 2.4; shape.position.y = 0.35; shape.scale.setScalar(1.2);
  } else if (def.slot === 'armor' && !(def.model && ITEM_MODELS[def.model] && ITEM_MODELS[def.model].fit)) {
    shape = def.plate ? chestMesh(def) : new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.2), mat('#d9cfb8'));
    shape.position.y = 0.3;
  } else if (def.model && ITEM_MODELS[def.model] && ['bracelet', 'earring', 'necklace', 'helmet', 'armor', 'costume', 'mask', 'stone', 'use', 'gem', 'potion', 'shoes', 'tilsim'].includes(def.slot) && ITEM_MODELS[def.model].fit) {
    // takı ve taç: yerde kendi modeliyle görünür
    shape = itemModel(def.model, null); shape.position.y = 0.35;
  } else if (def.slot === 'helmet') {
    shape = helmetMesh(def); shape.position.y = 0.2; shape.scale.setScalar(1.4);
  } else if (def.slot === 'potion') {
    shape = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.3, 8), new THREE.MeshLambertMaterial({ color: def.color, emissive: def.color, emissiveIntensity: 0.4 }));
    shape.position.y = 0.2;
  } else if (def.slot === 'shoes') {
    shape = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.36), mat(def.color)); shape.position.y = 0.15;
  } else {
    shape = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.05, 6, 14), new THREE.MeshStandardMaterial({ color: def.color, metalness: 0.8, roughness: 0.25 }));
    shape.position.y = 0.3;
  }
  g.add(relic || shape);
  if (def && !relic) {
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.3, 4, 10, 1, true),
      new THREE.MeshBasicMaterial({ color: RARITY[rarity], transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.y = 2;
    g.add(beam);
  }
  // malzeme, iksir, taş vb.: yerde envanterdeki kendi resmiyle görünür (resim hazır olunca geçilir)
  let spr = null;
  if (def && !relic && !['weapon', 'armor', 'helmet'].includes(def.slot) && !(def.model && ITEM_MODELS[def.model] && ITEM_MODELS[def.model].fit)) {
    spr = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, opacity: 0 }));
    spr.scale.setScalar(0.9); spr.position.y = 0.62; spr.visible = false;
    g.add(spr);
  }
  g.position.set(d.x, 0, d.z);
  return { group: g, spin: shape, relic, iconSpr: spr };
}
function createDrop(d) {
  if (drops[d.id]) return;
  const m = dropMesh(d);
  scene.add(m.group);
  const def = d.key ? ITEMS[d.key] : null;
  const label = makeLabel(def ? def.name + (d.n > 1 ? ' x' + d.n : '') : `${d.yang} Yang`, def ? RARITY[def.rarity] : '#ffe08a', false);
  label.el.style.fontSize = '10px';
  drops[d.id] = { ...d, ...m, label, lastTry: 0, t: Math.random() * 6, born: performance.now() };
}
function removeDrop(id) {
  const d = drops[id]; if (!d) return;
  scene.remove(d.group); d.label.el.remove(); delete drops[id];
}


// ---------- envanter arayüzü ----------
const inv = { inventory: [], equip: {}, yang: 0, atk: 0, def: 0, maxHp: 0 };
let myLevel = 1;
let myName = '';
let myGm = false;
let selected = null;   // {uid} veya {slot}
const EQUIP = ['weapon', 'armor', 'helmet', 'bracelet', 'earring', 'shield', 'necklace', 'shoes', 'tilsim'];
const BONUS_NAMES = {"maxhp":["Maks. Can",""],"maxmp":["Maks. Mana",""],"atk":["Saldırı Değeri",""],"def":["Savunma",""],"b_str":["Güç",""],"b_dex":["Çeviklik",""],"b_int":["Zekâ",""],"b_vit":["Can (Dayanıklılık)",""],"avgdmg":["Ortalama Hasar","%"],"skill":["Beceri Hasarı","%"],"pierce":["Delici Vuruş","%"],"crit":["Kritik Vuruş Şansı","%"],"atkspeed":["Saldırı Hızı","%"],"cast":["Beceri Kullanma Hızı","%"],"monster":["Canavarlara Karşı Güç","%"],"vs_hayvan":["Hayvanlara Karşı Güç","%"],"vs_seytan":["Şeytanlara Karşı Güç","%"],"vs_mistik":["Mistiklere Karşı Güç","%"],"vs_ork":["Orklara Karşı Güç","%"],"vs_olumsuz":["Ölümsüzlere Karşı Güç","%"],"vs_insan":["Yarı İnsanlara (Oyunculara) Karşı Güç","%"],"poison":["Zehirleme Şansı","%"],"bleed":["Kanatma Şansı","%"],"faint":["Sersemletme Şansı","%"],"slow":["Yavaşlatma Şansı","%"],"hpsteal":["Hasardan Can Çalma","%"],"mpsteal":["Hasardan Mana Çalma","%"],"reflect":["Yakın Dövüş Hasarını Yansıtma","%"],"block":["Yakın Dövüş Vuruşunu Engelleme","%"],"blockpierce":["Engellemeyi Delme","%"],"avgdef":["Ortalama Hasara Dayanıklılık","%"],"dodge":["Okları Savuşturma","%"],"res_ates":["Ateş Direnci","%"],"res_simsek":["Şimşek Direnci","%"],"res_ruzgar":["Rüzgâr Direnci","%"],"res_buyu":["Büyü Direnci","%"],"def_kilic":["Kılıç Savunması","%"],"def_hancer":["Hançer Savunması","%"],"def_asa":["Asa Savunması","%"],"def_agir":["Balta ve Çekiç Savunması","%"],"def_mizrak":["Mızrak Savunması","%"],"hpregen":["Can Yenileme","%"],"movespeed":["Hareket Hızı","%"],"exp":["Tecrübe Bonusu","%"],"yang":["Yang Bonusu","%"],"drop":["Eşya Düşme Şansı","%"],"vs_savasci":["Şövalyelere Karşı Güç","%"],"vs_ninja":["Suikastçılara Karşı Güç","%"],"vs_sura":["Lanetlilere Karşı Güç","%"],"vs_saman":["Büyücülere Karşı Güç","%"],"vs_okcu":["Fatihlere Karşı Güç","%"],"vs_elf":["Solgun Elf Suikastçılarına Karşı Güç","%"]};
const SLOT_NAMES = { mask: 'Maske', costume: 'Kostüm', wings: 'Kanat', pet: 'Evcil hayvan', stone: 'Ruh taşı', material: 'Malzeme', weapon: 'Silah', armor: 'Zırh', helmet: 'Miğfer', shoes: 'Ayakkabı', tilsim: 'Tılsım', bracelet: 'Bilezik', earring: 'Küpe', shield: 'Kalkan', necklace: 'Kolye', potion: 'İksir', use: 'Kullanılır', fish: 'Balık', gem: 'Değerli taş' };
const ICONS = {
  mask: '<path d="M12 3C7 3 4 6 4 10c0 4 2 7 5 8l1-3h4l1 3c3-1 5-4 5-8 0-4-3-7-8-7z"/><path d="M8 10l2 1M16 10l-2 1M10 15h4"/>',
  weapon: '<path d="M14.5 17.5 3 6V3h3l11.5 11.5"/><path d="m13 19 6-6"/><path d="m16 16 4 4"/><path d="m19 21 2-2"/>',
  armor: '<path d="M8 3 4 6v5l3 1v9h10v-9l3-1V6l-4-3-2 2h-4z"/>',
  helmet: '<path d="M4 15a8 8 0 0 1 16 0v3H4z"/><path d="M12 7v-3"/>',
  shield: '<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z"/><path d="M12 3v18"/>',
  shoes: '<path d="M4 4h6v9l9 3v4H4z"/>',
  tilsim: '<path d="M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z"/><circle cx="12" cy="12" r="2.4"/>',
  bracelet: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="4"/>',
  earring: '<path d="M12 3v5"/><circle cx="12" cy="14" r="5"/>',
  necklace: '<path d="M5 4c0 7 3 10 7 11 4-1 7-4 7-11"/><path d="M12 15l-2.5 3 2.5 3 2.5-3z"/>',
  potion: '<path d="M9 3h6"/><path d="M10 3v5L6 15a5 5 0 0 0 4.5 6h3A5 5 0 0 0 18 15l-4-7V3"/>',
  use: '<path d="M12 3l2.5 5.5L20 9l-4 4 1 6-5-3-5 3 1-6-4-4 5.5-.5z"/>',
  fish: '<path d="M3 12c4-6 11-6 15 0-4 6-11 6-15 0z"/><path d="M18 12l3-3v6z"/>',
  gem: '<circle cx="12" cy="12" r="6"/><circle cx="10" cy="10" r="1.5"/>',
  stone: '<path d="M12 3l7 6-3 10H8L5 9z"/>',
  material: '<path d="M12 21c-5-3-7-8-5-14 6 0 9 4 9 9"/><path d="M12 21V9"/>',
  costume: '<path d="M9 3h6l4 4-3 2v12H8V9L5 7z"/><path d="M12 3v4"/>',
  wings: '<path d="M12 8C9 3 3 3 2 9c3-1 5 0 6 2-3 0-5 2-5 5 3-2 6-2 9-1z"/><path d="M12 8c3-5 9-5 10 1-3-1-5 0-6 2 3 0 5 2 5 5-3-2-6-2-9-1z"/>',
  pet: '<circle cx="12" cy="15" r="5"/><circle cx="6" cy="9" r="2"/><circle cx="18" cy="9" r="2"/><circle cx="9" cy="5" r="1.6"/><circle cx="15" cy="5" r="1.6"/>',
};
// ---------- gerçekçi 3D simgeler (icons.js) ----------
function potionColorKey(col) {   // iksirin rengine en yakın şişe: kırmızı / mavi / yeşil / sarı / mor / beyaz (gri-gümüş)
  const c = new THREE.Color(col), hsl = {}; c.getHSL(hsl); const h = hsl.h * 360;
  if (hsl.s < 0.25) return 'beyaz';
  if (h < 25 || h >= 335) return 'kirmizi';
  if (h < 70) return 'sari';
  if (h < 170) return 'yesil';
  if (h < 255) return 'mavi';
  return 'mor';
}
function potionModelOf(def) {   // iksirin kendi şişesi (def.model); yoksa rengine en yakın şişe
  if (def.model && ITEM_MODELS[def.model]) return itemModel(def.model, icons.potionMesh(def));
  if (!def.color) return icons.potionMesh(def);
  return itemModel('iksir_' + ({ kirmizi: 'kalp', mavi: 'mana', yesil: 'yesil_kristal', sari: 'hiz', mor: 'mor', beyaz: 'tasderi' })[potionColorKey(def.color)], icons.potionMesh(def));
}
function iconBuilder(key, def) {
  const s = def.slot;
  if (s === 'weapon' || key === 'kazma') return () => weaponMesh(def);
  if (s === 'armor') return () => {
    if (def.model && ITEM_MODELS[def.model]) return itemModel(def.model, chestMesh(def));
    const g = new THREE.Group(); g.add(chestMesh(def));
    for (const sx of [-1, 1]) { const p = padMesh(def); p.position.set(sx * 0.2, 0.15, 0); g.add(p); }
    return g;
  };
  if (s === 'helmet') return () => (def.model && ITEM_MODELS[def.model] ? itemModel(def.model, helmetMesh(def)) : helmetMesh(def));
  if (s === 'shield' && def.model && ITEM_MODELS[def.model]) return () => itemModel(def.model, null);
  if (s === 'wings' && def.wing && def.wing.model) return () => { const g = buildWings(def.wing); g.children[0].rotation.y = 0; return g; };   // simgede süslü yüz öne
  if (s === 'pet' && def.pet && def.pet.model) return () => {   // evcil hayvan simgesi: oyundaki gerçek modeli
    const g = new THREE.Group();
    g.userData.ready = loadModel(`models/mobs/${def.pet.model}.glb`).then((scene) => { g.add(SkeletonUtils.clone(scene)); }).catch(() => {});
    return g;
  };
  if (s === 'costume' && def.model && ITEM_MODELS[def.model]) return () => itemModel(def.model, null);
  if (s === 'mask' && def.model && ITEM_MODELS[def.model]) return () => itemModel(def.model, null);
  if (s === 'tilsim' && def.model && ITEM_MODELS[def.model]) return () => itemModel(def.model, null);
  if (s === 'shoes') return () => (def.model && ITEM_MODELS[def.model] ? itemModel(def.model, icons.bootsMesh(def)) : icons.bootsMesh(def));
  if (s === 'bracelet') return () => (def.model && ITEM_MODELS[def.model] ? itemModel(def.model, null) : icons.braceletMesh(def));
  if (s === 'earring') return () => (def.model && ITEM_MODELS[def.model] ? itemModel(def.model, null) : icons.earringMesh(def));
  if (s === 'necklace') return () => (def.model && ITEM_MODELS[def.model] ? itemModel(def.model, null) : icons.necklaceMesh(def));
  if (s === 'potion') return () => potionModelOf(def);
  if (s === 'gem') return () => {
    if (!(def.model && ITEM_MODELS[def.model])) return icons.pearlMesh(def.color);
    const g = itemModel(def.model, icons.pearlMesh(def.color), true);
    if (key !== 'inci_beyaz' && !/^mucevher_/.test(def.model)) g.userData.ready.then(() => g.traverse((o) => { if (o.isMesh && o.material) { o.material = o.material.clone(); o.material.color.set(def.color); o.material.emissive && o.material.emissive.set(def.color); o.material.emissiveIntensity = 0.12; } }));
    return g;
  };
  if (s === 'fish') return () => (key === 'b_cizme' ? icons.bootsMesh({ color: '#5a4a3a' }) : icons.fishMesh({ ...def, key }));
  if (s === 'stone') return () => {
    if (!(def.model && ITEM_MODELS[def.model])) return icons.spiritStoneMesh(def.color, def.stone.grade, def.stone.type);
    const g = itemModel(def.model, icons.spiritStoneMesh(def.color, def.stone.grade, def.stone.type), true);
    // seviye yükseldikçe iç ışık güçlenir (+0 sönük, +4 parlak)
    if (KRISTAL_RUH.test(def.model)) { g.userData.ready.then(() => g.traverse((o) => { if (o.isMesh && o.material && o.material.map) { const m = o.material = o.material.clone(); m.emissive = new THREE.Color('#ffffff'); m.emissiveMap = m.map; const kale = /^ruh_(kale|elmas)/.test(def.model); m.emissiveIntensity = kale ? 0.16 + 0.1 * def.stone.grade : 0.05 + 0.2 * def.stone.grade; if (kale) m.metalness = 0.5; } })); return g; }
    g.userData.ready.then(() => g.traverse((o) => { if (o.isMesh && o.material && o.material.emissiveMap) { o.material = o.material.clone(); o.material.emissiveIntensity = 0.5 + 0.3 * def.stone.grade; } }));
    return g;
  };
  if (key === 'tas_cilasi') return () => (def.model && ITEM_MODELS[def.model] ? itemModel(def.model, icons.polishMesh(def.color)) : icons.polishMesh(def.color));   // kullanıcının ResinStone modeli
  if (def.herb) return () => icons.herbMesh(def.herb, def.color);
  if (def.chestKind) return () => icons.treasureChestMesh(def.chestKind);
  if (s === 'material' && /^cevher_/.test(key)) return () => icons.oreMesh(def.color);
  if (s === 'material') return () => icons.leafMesh(def.color);
  if (RELIC_KIND[key]) return () => relicMesh(RELIC_KIND[key], { tier: RELIC_TIER[RELIC_KIND[key]], fx: false });
  const tiltScroll = (m) => { const t = new THREE.Group(); m.rotation.set(1.0, 0, -0.35); t.add(m); return t; };   // parşömen simgede yukarıdan görünsün, taşı belli olsun
  if (key === 'olta') return () => icons.rodMesh();
  if (key === 'yem') return () => icons.wormMesh();
  if (s === 'use' && def.model && ITEM_MODELS[def.model] && !def.chestKind) return () => itemModel(def.model, icons.medalMesh());   // yumurta, efsun nesnesi vb.: kullanıcının kendi modeli
  if (key === 'istiridye') return () => itemModel('istiridye', icons.shellMesh());
  if (key === 'pet_persomen') return () => tiltScroll(icons.scrollMesh());
  if (key === 'pet_sandik') return () => icons.chestBoxMesh('#5a3a6a', '#ffd36b');
  if (def.glove) return () => icons.gloveMesh();
  if (def.timed && def.timed.kind === 'expring') return () => icons.ringMesh('#ffd23f');
  if (def.timed) return () => potionModelOf({ ...def, color: def.color || '#e0453a' });
  if (key === 'at_muhru' || key === 'savas_muhru' || key === 'mamut_muhru' || key === 'raptor_muhru' || key === 'savasati_muhru' || key === 'ejder_muhru' || key === 'anka_muhru' || key === 'leviathan_muhru' || key === 'seething_muhru' || key === 'kor_muhru' || key === 'karkaplan_muhru' || key === 'tuylu_muhru') return () => mountIcon(key === 'karkaplan_muhru' ? 'kar_kaplani' : key === 'tuylu_muhru' ? 'tuylu_kosucu' : key === 'kor_muhru' ? 'kor_savasati' : key === 'ejder_muhru' ? 'ejder_yavru' : key === 'anka_muhru' || key === 'leviathan_muhru' || key === 'seething_muhru' ? 'ejder_yavru' : key === 'savasati_muhru' ? 'tekboynuz' : key === 'at_muhru' ? 'at' : key === 'mamut_muhru' ? 'yunlu_mamut' : key === 'raptor_muhru' ? 'raptor_binek' : 'kaplan_binek');
  if (key === 'bulut_muhru') return () => buildCloudMount().root;
  if (key === 'wskin_buz') return () => icons.crystalMesh('#7fd8ff', true);
  if (key === 'kar_muhru') return () => buildCloudMount(true).root;
  if (key === 'isin_yuzugu') return () => icons.ringMesh();
  return null;
}
// binek mührü simgesi: bineğin kendi 3D modeli (yandan, hafif önden)
function mountIcon(file) {
  const g = new THREE.Group();
  g.userData.ready = loadModel(`models/mobs/${file}.glb`).then((sc) => {
    const m = SkeletonUtils.clone(sc);
    m.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
    g.add(m);
  }).catch(() => g.add(icons.medalMesh()));
  return g;
}
const MOUNT_ICON_POSE = { ry: -1.05, rx: 0.12 };
const ICON_POSE = { pet: { ry: 0.45, rx: 0.06 }, weapon: { rz: -0.8, ry: 0.35 }, armor: { ry: 0.45, rx: 0.08 }, helmet: { ry: 0.65, rx: 0.1 }, shield: { ry: 0.35, rx: 0.05 }, shoes: { ry: 0.55, rx: 0.2 }, tilsim: { ry: 0.3, rx: 0.05, light: 1.8 },
  bracelet: { ry: 0.3 }, earring: { ry: 0.4 }, necklace: { ry: 0.25, rx: 0.1 }, wings: { ry: 0.25, rx: 0.15 }, potion: { ry: 0.3, rx: 0.1, light: 2.6, zoom: 1.15 }, fish: { ry: 0.5 }, gem: { rx: 0.5 }, use: { ry: 0.5, rx: 0.15 }, stone: { rx: 0.4, ry: 0.3 }, material: { rx: 0.3, ry: 0.4 } };
const KRISTAL_RUH = /^ruh_(yasam|cehennem|kale|azur|mavi_prizma|elmas|bosluk|buzul|altin_prizma)/;   // kullanıcının kristal modelleri: kendi dokusuyla ışır
const KOYU_ZIRH = /^zirh_(fang|nobetci|simsek|azur|lav|hacli|buyucu|kizilhac|kanli|alev|samuray|gece|ikiz|obsidyen|karasovalye|dikenli|dikengolge|lanetli|kizilbosluk|ucurum|ucurumkanat|kozmik)$/;   // koyu dokulu zırhlar simgede aydınlatılır
const KOLYE_YENI = /^(kolye_(orkide|kaya|zumrut|kizil_selale|safir_hale|kelebek|jaguar|gece_goz|ejder)|kupe_(bronz|damla|yakut|gunes|avize))$/;   // kullanıcının kolyeleri ve küpeleri: simgede aydınlık ve büyük
const BASLIK_ISIK = { tzolkin: 3.6, geyik: 2.4, karaboynuz: 4.5, oni: 2.4, kor: 3.4, alev: 2.4, kemik: 2, kral: 3.2 };   // 9.422 başlıklarının simge ışığı
const iconPose = (d) => (/^baslik_/.test(d.model || '') ? { ry: 0.35, rx: 0.06, zoom: 1.2, light: BASLIK_ISIK[d.model.slice(7)] || 2.4 } : KOLYE_YENI.test(d.model || '') ? { ry: 0.12, rx: 0.1, zoom: 1.25, light: d.model === 'kolye_gece_goz' ? 7 : d.model === 'kolye_ejder' ? 1.9 : 2.8 } : /^ruh_elmas/.test(d.model || '') ? { ry: 0.3, rx: 0.55, light: 1.3, zoom: 1.5 } : KRISTAL_RUH.test(d.model || '') ? { ry: 0.3, rx: 0.08, light: 1.3, zoom: 1.25 } : d.model === 'iksir_mucevher_kalp' ? { ...ICON_POSE.potion, light: 0.95 } : /^iksir_/.test(d.model || '') ? ICON_POSE.potion : KOYU_ZIRH.test(d.model || '') ? { ...ICON_POSE.armor, light: d.model === 'zirh_hacli' ? 6 : 2.8 } : /^(firtina_|kan_yasi|tutulma_kilic|ikiz_katana|excalibur|zumrut_gece|yilan_dis|zumrut_kiyamet|kizil_cehennem|alev_pala|ruh_bicen|eter_firtina|safir_kilic|altin_ejder|yilan_bicak|buz_hancer|kafatasi_bicak|run_kilic|ay_cekic|volkan_mizrak|yesil_kargi|gok_teber|hiclik_kargi|zincir_kargi|tutulma_kargi|iblis_magma)/.test(d.model || '') ? { ...ICON_POSE.weapon, light: 2.6 } : ICON_POSE[d.slot]);   // siyah metal şişe fazla ışıkta grileşir
function itemIcon(key, def, size = 26, slot) {
  if (def && key) {
    if (def.modelK && kadinMi(mySkin, myClass)) { def = cinsEsya(def, true); key += '~k'; }
    const b = iconBuilder(key, def);
    const url = b && icons.iconURL(key, b, key === 'at_muhru' || key === 'savas_muhru' || key === 'mamut_muhru' || key === 'raptor_muhru' || key === 'savasati_muhru' || key === 'ejder_muhru' || key === 'anka_muhru' || key === 'leviathan_muhru' || key === 'seething_muhru' || key === 'kor_muhru' || key === 'karkaplan_muhru' || key === 'tuylu_muhru' ? MOUNT_ICON_POSE : iconPose(def));
    if (url) return `<img class="ico3d" src="${url}" width="${size + 8}" height="${size + 8}" alt="" draggable="false">`;
  }
  return iconSvg(def, size, slot);
}
// site resimleri için: tarayıcıda window.__itemIcon('anahtar') çağrılırsa eşyanın 3D simgesi (dataURL) döner, çizilene kadar null
window.__itemIcon = (key, kadin) => { const def = cinsEsya(ITEMS[key], kadin); if (!def) return null; if (kadin) key += '~k'; const b = iconBuilder(key, def); return b ? icons.iconURL(key, b, iconPose(def)) : null; };
icons.onIconsReady(() => {
  setPotIcons();
  if (inv && inv.inventory && !mountBtn.querySelector('img')) updateToolButtons();
  if (invEl.classList.contains('open')) renderInv();
  if (document.getElementById('shop').classList.contains('open')) renderShop();
});

function iconSvg(def, size = 26, slot) {
  const c = def ? (def.color === '#ffffff' ? '#d9cfb8' : def.color) : '#5a5e55';
  const s = def ? def.slot : slot || 'weapon';
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[s] || ICONS.weapon}</svg>`;
}
function statText(def) {
  const parts = [];
  if (def.heal) parts.push(`+${def.heal} can`);
  if (def.mana) parts.push(`+${def.mana} mana`);
  if (def.buff) parts.push(def.desc);
  if (def.slot === 'fish' || def.slot === 'gem') parts.push(`Satış: ${Math.floor(def.price * 0.25).toLocaleString('tr-TR')} Yang`);
  if (def.atk) parts.push(`Saldırı +${def.atk}`);
  if (def.def) parts.push(`Savunma +${def.def}`);
  if (def.hp) parts.push(`Can +${def.hp}`);
  return parts.join(' · ');
}
function reqText(def) {
  if (!def.lv || def.slot === 'potion') return '';
  const ok = myLevel >= def.lv;
  return `<span style="color:${ok ? '#8b877c' : '#ff6a5a'}">Sv. ${def.lv}</span>`;
}
// ---------- demirci artısı ve ruh taşları (sunucudaki rules.js ile aynı formüller) ----------
const UP_CHANCE = [95, 90, 85, 75, 65, 55, 45, 35, 25, 20, 15, 12, 9, 6, 4], STONE_UP_CHANCE = [70, 60, 50, 40], STONE_ADD_CHANCE = [95, 85, 75, 65, 55];
const SOCKETS = { weapon: 3, armor: 3 };
let COST_MUL = 1, STONE_UP_ITEMS = [[], [], [], []];
// yönetim panelinden değişen şans/ücretleri sunucudan al
const loadTune = () => fetch('/api/tune', { cache: 'no-store' }).then((r) => r.json()).then((t) => {
  UP_CHANCE.splice(0, UP_CHANCE.length, ...t.upChance); STONE_UP_CHANCE.splice(0, STONE_UP_CHANCE.length, ...t.stoneUpChance); STONE_ADD_CHANCE.splice(0, STONE_ADD_CHANCE.length, ...t.stoneAddChance);
  COST_MUL = t.upgradeCostMul; STONE_UP_ITEMS = t.stoneUpItems;
}).catch(() => {});
loadTune();
const upgradeCost = (def, up) => Math.round((2000 + (def.lv || 1) * 300) * (up + 1) * (1 + up * 0.35) * COST_MUL);
const stoneUpCost = (g) => 5000 * (g + 1) * (g + 1);
const LEAVES = ['yaprak_mor', 'yaprak_mavi', 'yaprak_kirmizi'];
const maxUpOf = (def) => (!def.evolve && (def.lv || 1) >= 70 ? 15 : 9);     // sunucudaki rules.js ile aynı
const leafNeed = (def, up) => (up >= 9 && (def.lv || 1) >= 30 ? 5 : def.leaves ? 3 : (def.lv || 1) >= 30 && up >= 6 ? 3 : 0);   // yapraklar her renkten 3'er
const PEARL_KEYS = ['inci_beyaz', 'inci_mavi', 'inci_kirmizi'];
const countItem = (key) => inv.inventory.reduce((a, i) => a + (i.key === key ? (i.n || 1) : 0), 0);
function upBonus(def, up) {
  if (!up) return { atk: 0, def: 0, hp: 0 };
  const e = up <= 9 ? up : 9 + (up - 9) * 1.5;
  return { atk: def.atk ? Math.round(def.atk * 0.08 * e + e * 2) : 0, def: def.def ? Math.round(def.def * 0.1 * e + e) : 0, hp: def.hp ? Math.round(def.hp * 0.08 * e) : 0 };
}
const itemName = (it, def) => (def ? def.name : '?') + (it && it.up ? ' +' + it.up : '') + (it && it.plv && def && def.slot === 'pet' ? ' Sv.' + it.plv : '');
function statTextIt(it, def) {
  const b = upBonus(def, (it && it.up) || 0), parts = [];
  if (def.atk) parts.push(`Saldırı ${def.atk + b.atk}${b.atk ? ` <span class="upv">(+${b.atk})</span>` : ''}`);
  if (def.def) parts.push(`Savunma ${def.def + b.def}${b.def ? ` <span class="upv">(+${b.def})</span>` : ''}`);
  if (def.hp) parts.push(`Can ${def.hp + b.hp}${b.hp ? ` <span class="upv">(+${b.hp})</span>` : ''}`);
  const BN = { crit: 'Kritik', pierce: 'Delici', dodge: 'Kaçınma', atkspeed: 'Saldırı hızı', movespeed: 'Hareket hızı', mp: 'Mana', monster: 'Canavarlara karşı' };
  for (const [k, v] of Object.entries(def.bonus || {})) if (BN[k]) parts.push(`${BN[k]} +${['mp'].includes(k) ? '' : '%'}${v}`);
  return parts.length ? parts.join(' · ') : statText(def);
}
// silah/zırhın taş yuvaları: dolu yuva taşın renginde
function socketHtml(it, def) {
  const n = SOCKETS[def.slot]; if (!n) return '';
  let h = '<span class="socks">';
  for (let i = 0; i < n; i++) {
    const k = (it.sock || [])[i], sd = k && ITEMS[k];
    h += sd ? `<i class="sock full" style="--c:${sd.color}" title="${esc(sd.name)}">${itemIcon(k, sd, 18)}</i><small style="color:${sd.color}">${esc(sd.name)}</small>` : '<i class="sock"></i>';
  }
  return h + '</span>';
}
const invEl = document.getElementById('inv'), gridEl = document.getElementById('grid'), detailEl = document.getElementById('detail');
let invPage = 0, mainQuests = [];
document.getElementById('invPages').addEventListener('click', (e) => {
  const b = e.target.closest('[data-ip]'); if (!b) return;
  invPage = +b.dataset.ip; sfx.click(); renderInv();
});
const INV_PAGE = 45;          // Metin2 gibi sayfa başına 5×9 yuva (sunucuda rules.INV_SIZE ile aynı)
let tipAnchor = null;        // bilgi kutusunun yanında durduğu yuva
function renderInv() {
  document.getElementById('yang').textContent = `${inv.yang.toLocaleString('tr-TR')} Yang`;
  document.getElementById('invYang').textContent = inv.yang.toLocaleString('tr-TR');
  const eqEl = document.getElementById('equipcol');
  eqEl.querySelectorAll('.eq').forEach((el) => {
    const slot = el.dataset.slot, it = inv.equip[slot], def = it ? ITEMS[it.key] : null;
    el.innerHTML = `${itemIcon(it && it.key, def, el.classList.contains('tall') ? 40 : 30, slot)}${it && it.up ? `<i class="upb">+${it.up}</i>` : ''}`;
    el.classList.toggle('empty', !def);
    el.classList.toggle('p9', !!(it && it.up >= 9));
    el.dataset.label = SLOT_NAMES[slot];
    el.setAttribute('aria-label', def ? `${SLOT_NAMES[slot]}: ${itemName(it, def)}` : `${SLOT_NAMES[slot]}: boş`);
    el.classList.toggle('sel', !!(selected && selected.slot === slot));
  });
  document.getElementById('stats').innerHTML = `Saldırı <b>${inv.atk}</b> · Savunma <b>${inv.def}</b> · Can <b>${inv.maxHp}</b>`;
  let html = '';
  // envanter sayfaları: açık olmayan sayfada görev bilgisi
  const pages = Math.max(1, Math.round((inv.invSize || INV_PAGE) / INV_PAGE));
  document.querySelectorAll('#invPages button').forEach((b) => { b.classList.toggle('on', +b.dataset.ip === invPage); b.classList.toggle('locked', +b.dataset.ip >= pages); });
  if (invPage >= pages && !inv.inventory.slice(invPage * INV_PAGE).length) {
    const q = (mainQuests || []).find((x) => x.id === (invPage === 1 ? 'bag2' : 'bag3'));
    gridEl.innerHTML = `<div class="invlock"><b>Bu sayfa kilitli.</b><br>${q ? `${esc(q.name)} görevini bitir (Sv. ${q.lv}+): ${esc(q.text)}<br><small>${esc(q.parts)}</small><br>Menü › Görevler'den takip edebilirsin.` : 'Görevle açılır.'}</div>`;
    renderDetail(); updatePotionButton(); return;
  }
  for (let i = invPage * INV_PAGE; i < invPage * INV_PAGE + INV_PAGE; i++) {
    const it = inv.inventory[i];
    if (it) {
      const def = ITEMS[it.key] || { name: '?', rarity: 0 };
      const sel = selected && selected.uid === it.uid ? ' sel' : '';
      html += `<button class="slot r${def.rarity || 0}${sel}${dragKind(it) ? ' dg' : ''}${it.up >= 9 ? ' p9' : ''}" data-uid="${it.uid}" aria-label="${esc(itemName(it, def))}">${itemIcon(it.key, def)}${it.n > 1 ? `<i class="cnt">${it.n}</i>` : ''}${it.up ? `<i class="upb">+${it.up}</i>` : ''}</button>`;
    } else html += '<div class="slot" aria-hidden="true"></div>';
  }
  gridEl.innerHTML = html;
  if (selected && selected.uid != null) tipAnchor = gridEl.querySelector(`[data-uid="${selected.uid}"]`) || tipAnchor;
  if (selected && selected.slot) tipAnchor = eqEl.querySelector(`[data-slot="${selected.slot}"]`) || tipAnchor;
  renderDetail();
  updatePotionButton();
}
// Metin2 gibi eşya bilgisi: ad, seviye, değerler, efsunlar, taşlar, kimin kullanabileceği alt alta
function itemTipLines(it, def) {
  const L = [];
  const line = (cls, html) => L.push(`<span class="ln ${cls}">${html}</span>`);
  const gap = () => { if (L.length && !/class="sp"/.test(L[L.length - 1])) L.push('<div class="sp"></div>'); };
  line('t-tn', `<span style="color:${RARITY[def.rarity] || '#f4f1e8'}">${esc(itemName(it, def))}${it.n > 1 ? ' ×' + it.n : ''}</span>`);
  if (def.slot && SLOT_NAMES[def.slot]) line('t-sk', SLOT_NAMES[def.slot] + (def.slot === 'weapon' ? (def.type === 'staff' ? ' · Asa' : ' · Kılıç') : ''));
  if (def.lv && def.slot !== 'potion') line(`t-req${myLevel >= def.lv ? '' : ' bad'}`, `Kuşanma seviyesi: ${def.lv}`);
  gap();
  const b = upBonus(def, it.up || 0);
  const stat = (name, base, add, suf = '') => line('t-st', `${name} ${base + add}${suf}${add ? ` <i>(+${add})</i>` : ''}`);
  if (def.atk) stat('Saldırı Değeri', def.atk, b.atk);
  if (def.def) stat('Savunma', def.def, b.def);
  if (def.hp) stat('Maks. Can', def.hp, b.hp, '');
  if (def.heal) line('t-st', `Can doldurur +${def.heal}`);
  if (def.mana) line('t-st', `Mana doldurur +${def.mana}`);
  const BN = { crit: ['Kritik vuruş', '%'], pierce: ['Delici vuruş', '%'], dodge: ['Kaçınma', '%'], atkspeed: ['Saldırı hızı', '%'], movespeed: ['Hareket hızı', '%'], mp: ['Maks. Mana', ''], hp: ['Maks. Can', ''], atk: ['Saldırı', ''], def: ['Savunma', ''], monster: ['Canavarlara karşı güç', '%'] };
  const bon = Object.entries(def.bonus || {});
  if (bon.length) { gap(); for (const [k, v] of bon) line('t-bn', `${BN[k] ? BN[k][0] : k} +${v}${BN[k] ? BN[k][1] : ''}`); }
  if (it.bon && it.bon.length) {
    gap();
    for (const [t, v] of it.bon) line('t-ef', `${BONUS_NAMES[t] ? BONUS_NAMES[t][0] : t} +${v}${BONUS_NAMES[t] ? BONUS_NAMES[t][1] : ''}`);
  }
  const n = SOCKETS[def.slot];
  if (n) {
    gap();
    for (let i = 0; i < n; i++) {
      const k = (it.sock || [])[i], sd = k && ITEMS[k];
      line('t-sk', sd ? `<span style="color:${sd.color};display:inline-flex;align-items:center;gap:6px">${itemIcon(k, sd, 22)} ${esc(sd.name)}</span>` : '◇ Boş taş yuvası');
    }
  }
  if (def.classes) { gap(); line('t-cl', `[ ${def.classes.map((c) => (CLASSES[c] || {}).name || c).join(' · ')} ]`); }
  if (def.desc) { gap(); line('t-ds', esc(def.desc)); }
  if (def.slot === 'fish' || def.slot === 'gem') line('t-sk', `Satış: ${Math.floor(def.price * 0.25).toLocaleString('tr-TR')} Yang`);
  return L.join('');
}
function placeTip() {
  const tip = detailEl; if (!tip.classList.contains('open')) return;
  const box = document.getElementById('invbox').getBoundingClientRect();
  const a = tipAnchor && tipAnchor.isConnected ? tipAnchor.getBoundingClientRect() : box;
  const w = tip.offsetWidth, h = tip.offsetHeight, W = innerWidth, H = innerHeight;
  let x, y;
  if (box.left - w - 10 > 0) { x = box.left - w - 8; y = a.top + a.height / 2 - h / 2; }     // geniş ekranda envanterin solunda
  else { x = Math.min(W - w - 6, Math.max(6, a.left + a.width / 2 - w / 2)); y = a.top - h - 6; if (y < 6) y = a.bottom + 6; }   // telefonda eşyanın üstünde
  tip.style.left = Math.round(x) + 'px'; tip.style.top = Math.round(Math.max(6, Math.min(H - h - 6, y))) + 'px';
}
function renderDetail() {
  let it = null, equipped = false;
  if (selected && selected.uid != null) it = inv.inventory.find((x) => x.uid === selected.uid);
  if (selected && selected.slot) { it = inv.equip[selected.slot]; equipped = true; }
  if (!it || !ITEMS[it.key]) { detailEl.classList.remove('open'); detailEl.innerHTML = ''; return; }
  const def = ITEMS[it.key];
  let buttons;
  if (equipped) buttons = '<button data-act="unequip">Çıkar</button>';
  else if (def.slot === 'potion' || def.slot === 'use') buttons = '<button data-act="use">Kullan</button><button class="alt" data-act="drop">Yere at</button>';
  else if (def.slot === 'fish' && def.open) buttons = `<button data-act="use">Aç</button>${(it.n || 1) > 1 ? `<button data-act="openall">Hepsini aç (${Math.min(50, it.n)})</button>` : ''}<button class="alt" data-act="drop">Yere at</button>`;
  else if (PEARL_KEYS.includes(it.key)) buttons = (countItem(it.key) >= 5 ? `<button data-act="pearl" style="background:${def.color};color:#111">Dönüştür (5 → ${it.key === 'inci_kirmizi' ? 'Kutsama x3 + Değiştirme x2' : ITEMS[PEARL_KEYS[PEARL_KEYS.indexOf(it.key) + 1]].name})</button>` : `<button disabled>Dönüştürmek için 5 gerekir (${countItem(it.key)}/5)</button>`) + '<button class="alt" data-act="drop">Yere at</button>';
  else if (!def.stone && (def.slot === 'fish' || def.slot === 'gem' || def.slot === 'material')) buttons = '<button class="alt" data-act="drop">Yere at</button>';
  else if (def.stone) buttons = `<button data-act="socket" style="background:${def.color};color:#111">${({ weapon: 'silaha', armor: 'zırha', necklace: 'kolyeye', earring: 'küpeye', bracelet: 'bileziğe', helmet: 'miğfere' })[def.stone.for] ? 'Tak' : 'Tak'} · ${({ weapon: 'silaha', armor: 'zırha', necklace: 'kolyeye', earring: 'küpeye', bracelet: 'bileziğe', helmet: 'miğfere' })[def.stone.for]}</button><button class="alt" data-act="drop">Yere at</button>`;
  else buttons = '<button data-act="equip">Giy</button><button class="alt" data-act="drop">Yere at</button>';
  buttons += (EQUIP.includes(def.slot) && inv.inventory.some((x) => x.key === 'efsun') && (it.bon || []).length < 5 ? '<button class="alt" data-act="enchant" style="color:#c86bff">Efsunla</button>' : '') +
    (EQUIP.includes(def.slot) && inv.inventory.some((x) => x.key === 'efsun_degis') && (it.bon || []).length ? '<button class="alt" data-act="reroll" style="color:#4fd1c5">Efsun Değiştir</button>' : '');
  detailEl.innerHTML = `<div class="ico">${itemIcon(it.key, def, 56)}</div>${itemTipLines(it, def)}<div class="acts">${buttons}</div>`;
  detailEl.classList.add('open');
  placeTip();
}
window.addEventListener('resize', placeTip);
document.getElementById('invbox').addEventListener('scroll', placeTip);
document.getElementById('invbtn').addEventListener('click', () => { selected = null; renderInv(); invEl.classList.add('open'); tutStats.invOpened = true; });
document.getElementById('invclose').addEventListener('click', () => { invEl.classList.remove('open'); selected = null; renderDetail(); });
invEl.addEventListener('click', (e) => {
  if (e.target === invEl) { invEl.classList.remove('open'); selected = null; renderDetail(); return; }
  if (selected && !e.target.closest('#detail, [data-uid], .eq')) { selected = null; renderInv(); }
});
gridEl.addEventListener('click', (e) => {
  if (Date.now() < dragBlock) return;
  const b = e.target.closest('[data-uid]'); if (!b) return;
  const uid = Number(b.dataset.uid);
  selected = selected && selected.uid === uid ? null : { uid }; tipAnchor = b; renderInv();
});
document.getElementById('equipcol').addEventListener('click', (e) => {
  const b = e.target.closest('.eq'); if (!b) return;
  selected = inv.equip[b.dataset.slot] && !(selected && selected.slot === b.dataset.slot) ? { slot: b.dataset.slot } : null; tipAnchor = b; renderInv();
});

// ---------- sürükle-bırak: taş, efsun, değiştirme ve kutsama kâğıdını silaha/zırha sürükleyip bırak ----------
const DRAG_KEYS = ['efsun', 'efsun_degis', 'kutsama'];
let drag = null, dragBlock = 0, dragHot = null;
function dragKind(it) { const d = ITEMS[it.key]; if (!d) return null; if (d.slot === 'stone' || d.stone) return 'stone'; return DRAG_KEYS.includes(it.key) ? it.key : null; }
function dragTarget(x, y) {
  const el = document.elementFromPoint(x, y); if (!el) return null;
  // tam üstüne denk gelmese de silah/zırh yuvasına yakınsa onu say (parmak payı)
  if (!el.closest('.eq[data-slot], #grid [data-uid]')) {
    let best = null, bd = 56;
    for (const q of invEl.querySelectorAll('.eq[data-slot="weapon"], .eq[data-slot="armor"]')) {
      if (!inv.equip[q.dataset.slot]) continue;
      const r = q.getBoundingClientRect(), d = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
      if (d < bd) { bd = d; best = q; }
    }
    if (best) return { el: best, ref: { slot: best.dataset.slot }, def: ITEMS[inv.equip[best.dataset.slot].key] };
  }
  const eq = el.closest('.eq[data-slot]');
  if (eq && inv.equip[eq.dataset.slot] && EQUIP.includes(eq.dataset.slot)) return { el: eq, ref: { slot: eq.dataset.slot }, def: ITEMS[inv.equip[eq.dataset.slot].key] };
  const sl = el.closest('#invgrid [data-uid], [data-uid]');
  if (sl && invEl.contains(sl)) {
    const it = inv.inventory.find((i) => i.uid === Number(sl.dataset.uid));
    const d = it && ITEMS[it.key];
    if (d && EQUIP.includes(d.slot) && it.uid !== drag.it.uid) return { el: sl, ref: { uid: it.uid }, def: d, loose: true };
  }
  return null;
}
function dragEnd() {
  if (drag && drag.ghost) drag.ghost.remove();
  if (dragHot) dragHot.classList.remove('dtgt'); dragHot = null;
  invEl.classList.remove('dragging'); drag = null;
}
gridEl.addEventListener('pointerdown', (e) => {
  if (e.button) return;
  const b = e.target.closest('[data-uid]'); if (!b) return;
  const it = inv.inventory.find((x) => x.uid === Number(b.dataset.uid)); const k = it && dragKind(it); if (!k) return;
  drag = { it, k, sx: e.clientX, sy: e.clientY, on: false, ghost: null };
  try { b.setPointerCapture(e.pointerId); } catch (_) {}
});
window.addEventListener('touchmove', (e) => { if (drag && drag.on) e.preventDefault(); }, { passive: false });
window.addEventListener('pointermove', (e) => {
  if (!drag) return;
  if (!drag.on) {
    if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 10) return;
    drag.on = true; selected = null; renderDetail();
    const g = document.createElement('div'); g.className = 'dragghost';
    g.innerHTML = itemIcon(drag.it.key, ITEMS[drag.it.key], 52); document.body.appendChild(g); drag.ghost = g;
    invEl.classList.add('dragging');
  }
  drag.ghost.style.left = e.clientX + 'px'; drag.ghost.style.top = e.clientY + 'px';
  const t = dragTarget(e.clientX, e.clientY);
  if (dragHot && (!t || t.el !== dragHot)) { dragHot.classList.remove('dtgt'); dragHot = null; }
  if (t && !dragHot) { dragHot = t.el; dragHot.classList.add('dtgt'); }
});
window.addEventListener('pointerup', (e) => {
  if (!drag) return;
  if (!drag.on) { drag = null; return; }
  dragBlock = Date.now() + 350;
  const { it, k } = drag, t = dragTarget(e.clientX, e.clientY);
  dragEnd();
  if (!socket) return;
  if (!t) { toast('Silahın veya zırhın üstüne bırak.'); return; }
  if (k === 'efsun') { socket.emit('enchant', t.ref); sfx.click(); }
  else if (k === 'efsun_degis') { socket.emit('reroll', t.ref); sfx.click(); }
  else if (k === 'kutsama') { socket.emit('upgrade', { ...t.ref, scroll: true }); sfx.click(); }
  else if (k === 'stone') {
    const sd = ITEMS[it.key].stone;
    if (t.def.slot !== sd.for) { toast('Bu taş sadece '+({ weapon: 'silaha', armor: 'zırha', necklace: 'kolyeye', earring: 'küpeye', bracelet: 'bileziğe', helmet: 'miğfere' })[sd.for]+' takılır.'); return; }
    if (t.loose) { toast('Taşı kuşandığın eşyaya sürükle.'); return; }
    socket.emit('socketStone', { stone: it.uid, slot: sd.for }); sfx.click();
  }
});
window.addEventListener('pointercancel', () => { if (drag) dragEnd(); });
detailEl.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]'); if (!b || !selected || !socket) return;
  const it = selected.uid != null ? inv.inventory.find((x) => x.uid === selected.uid) : null;
  if (b.dataset.act === 'equip') socket.emit('equip', selected.uid);
  if (b.dataset.act === 'unequip') socket.emit('unequip', selected.slot);
  if (b.dataset.act === 'drop') socket.emit('dropItem', selected.uid);
  if (b.dataset.act === 'openall' && it) { socket.emit('openAll', it.uid); sfx.click(); return; }
  if (b.dataset.act === 'use' && it) { socket.emit('useItem', it.uid); if (ITEMS[it.key] && ITEMS[it.key].slot === 'potion') sfx.potion(); potionVfx(ITEMS[it.key] && (ITEMS[it.key].slot === 'potion' || ITEMS[it.key].timed) ? ITEMS[it.key].color : null); return; }
  if (b.dataset.act === 'pearl' && it) { socket.emit('pearl', it.uid); return; }
  if (b.dataset.act === 'enchant') { socket.emit('enchant', selected.slot ? { slot: selected.slot } : { uid: selected.uid }); return; }
  if (b.dataset.act === 'reroll') { socket.emit('reroll', selected.slot ? { slot: selected.slot } : { uid: selected.uid }); return; }
  if (b.dataset.act === 'socket' && it) {
    const sd = ITEMS[it.key].stone, slot = sd.for;
    if (!inv.equip[slot]) { toast('Önce takılacağı eşyayı kuşan.'); return; }
    socket.emit('socketStone', { stone: it.uid, slot }); return;
  }
  selected = null;
});
// ---------- demirci (Metin2 gibi +0..+9, ruh taşı +0..+4) ----------
const smithEl = document.getElementById('smith'), smithList = document.getElementById('smithList');
let smithScroll = false;
function openSmith() { smithEl.classList.add('open'); document.getElementById('smithResult').className = ''; renderSmith(); }
function renderSmith() {
  if (!smithEl.classList.contains('open')) return;
  const scrolls = inv.inventory.filter((i) => i.key === 'kutsama').reduce((a, i) => a + (i.n || 1), 0);
  if (!scrolls) smithScroll = false;
  document.getElementById('smithYang').textContent = `${inv.yang.toLocaleString('tr-TR')} Yang`;
  const sc = document.getElementById('smithScroll');
  sc.checked = smithScroll; sc.disabled = !scrolls;
  document.getElementById('smithScrollN').textContent = scrolls ? `(${scrolls} adet)` : '(yok · dükkânda satılır)';
  const rows = [];
  for (const slot of EQUIP) { const it = inv.equip[slot]; if (it) rows.push({ it, ref: { slot }, eq: true }); }
  for (const it of inv.inventory) { const d = ITEMS[it.key]; if (d && (EQUIP.includes(d.slot) || d.slot === 'stone')) rows.push({ it, ref: { uid: it.uid } }); }
  let html = '';
  for (const { it, ref, eq } of rows) {
    const def = ITEMS[it.key];
    let info, can, btn = 'Yükselt';
    if (def.slot === 'stone') {
      const g = def.stone.grade;
      can = g < 4;
      info = can ? `+${g} → +${g + 1} · Şans %${STONE_UP_CHANCE[g]} · ${stoneUpCost(g).toLocaleString('tr-TR')} Yang<br><small class="warn">Başarısız olursa taş kırılır.</small>${(STONE_UP_ITEMS[g] || []).length ? `<br><small>Gerekli: ${STONE_UP_ITEMS[g].map(([k, n]) => `${n}× ${esc(ITEMS[k] ? ITEMS[k].name : k)}`).join(', ')}</small>` : ''}` : 'En yüksek derece (+4)';
    } else {
      const up = it.up || 0;
      const mx = maxUpOf(def);
      can = up < mx;
      const risk = smithScroll ? 'Kağıt korur' : up >= 4 ? 'Başarısızsa −1' : 'Başarısızsa değişmez';
      // Sv. 30+ eşyalarda +6'dan sonra üç renk yaprak istenir
      const need = can ? leafNeed(def, up) : 0;
      let leafHtml = '';
      if (need) {
        leafHtml = '<span class="leaves">' + LEAVES.map((k) => { const have = countItem(k), ok = have >= need;
          if (!ok) can = false;
          return `<span class="leaf${ok ? '' : ' miss'}" style="--c:${ITEMS[k].color}">${itemIcon(k, ITEMS[k], 18)}${have}/${need}</span>`; }).join('') + '</span>';
      }
      info = up < mx ? `+${up} → +${up + 1} · Şans %${UP_CHANCE[up]} · ${upgradeCost(def, up).toLocaleString('tr-TR')} Yang<br><small class="${up >= 4 && !smithScroll ? 'warn' : ''}">${risk}</small>${leafHtml}` : `En yüksek seviye (+${mx}) · son kademe`;
      // +9 eşya Metin2 gibi bir üst kademedeki eşyaya evrimleşir (sunucudaki rules.js ile aynı sayılar)
      const nd = up >= 9 && def.evolve && ITEMS[def.evolve];
      if (nd) {
        can = true; btn = 'Evrimleştir';
        const cost = Math.round((nd.lv || 1) * 12000);
        if (inv.yang < cost) can = false;
        const pearls = PEARL_KEYS.reduce((a, k) => a + countItem(k), 0);
        if (pearls < 5) can = false;
        const lh = '<span class="leaves">' + LEAVES.map((k) => { const have = countItem(k), ok = have >= 3;
          if (!ok) can = false;
          return `<span class="leaf${ok ? '' : ' miss'}" style="--c:${ITEMS[k].color}">${itemIcon(k, ITEMS[k], 18)}${have}/3</span>`; }).join('') +
          `<span class="leaf${pearls >= 5 ? '' : ' miss'}" style="--c:#f4f1e8">${itemIcon('inci_beyaz', ITEMS.inci_beyaz, 18)}${pearls}/5 inci</span></span>`;
        info = `<span class="evo">+9 → ${itemIcon(def.evolve, nd, 16)} <b style="color:${RARITY[nd.rarity]}">${esc(nd.name)}</b> (Sv. ${nd.lv})</span><br>Şans %60 · ${cost.toLocaleString('tr-TR')} Yang<br><small>Başarısızsa +9 kalır, efsun ve taşlar korunur. Yeni eşya başka görünümde.</small>${lh}`;
      }
    }
    html += `<div class="srow">${itemIcon(it.key, def, 26)}<span class="grow"><b style="color:${RARITY[def.rarity]}">${esc(itemName(it, def))}</b>${eq ? ' <small class="eqtag">kuşanılı</small>' : ''}${it.n > 1 ? ' <small>x' + it.n + '</small>' : ''}<br><small>${info}</small></span>` +
      `<button data-up='${JSON.stringify(ref)}' ${can ? '' : 'disabled'}>${btn}</button></div>`;
  }
  smithList.innerHTML = html || '<p style="color:#8b877c">Yükseltilecek eşyan yok.</p>';
}
smithList.addEventListener('click', (e) => {
  const b = e.target.closest('[data-up]'); if (!b || !socket) return;
  const ref = JSON.parse(b.dataset.up);
  socket.emit('upgrade', { ...ref, scroll: smithScroll });
  sfx.click();
});
document.getElementById('smithScroll').addEventListener('change', (e) => { smithScroll = e.target.checked; renderSmith(); });
document.getElementById('smithClose').addEventListener('click', () => smithEl.classList.remove('open'));
// dönüşüm (evrim) başarılı olunca ekranın ortasında animasyonlu yazı
function evoBanner(name) {
  const old = document.getElementById('evoBanner'); if (old) old.remove();
  const el = document.createElement('div'); el.id = 'evoBanner';
  el.innerHTML = '<div class="evo-rays"></div><b>BAŞARILI!</b><span></span>';
  el.querySelector('span').textContent = name;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}
function smithResult(ok, text) {
  const r = document.getElementById('smithResult');
  r.textContent = text; r.className = ''; void r.offsetWidth; r.className = ok ? 'ok' : 'fail';
  const me = players[myId];
  if (me) {
    const p = me.group.position;
    fx.hitSpark({ x: p.x, y: 1.2, z: p.z }, ok, 'stone');
    if (ok) fx.levelUp(me);
  }
  if (ok) sfx.enchant(); else sfx.hit('stone', false, me ? me.group.position : null);
}

const toastEl = document.getElementById('toast');
let toastTimer = null;
function toast(text) {
  toastEl.textContent = text; toastEl.style.opacity = '1';
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { toastEl.style.opacity = '0'; }, 2400);
}

// ---------- dükkân ve ışınlayıcı ----------
const shopEl = document.getElementById('shop'), shopList = document.getElementById('shopList'), shopTitle = document.getElementById('shopTitle');
let shopKind = null;
function openShop(kind, title) {
  shopKind = kind;
  shopTitle.textContent = title;
  renderShop();
  shopEl.classList.add('open');
}
function renderShop() {
  if (!shopKind || !currentMap) return;
  const shop = currentMap.shop;
  let html = '';
  if (shopKind === 'stable') {
    const q = quests;
    const st = q.horse;
    let body;
    if (!st && myLevel < 25) body = '<p class="muted">Ata binmek için önce 25. seviyeye ulaş. Sonra gel, sana bir görevim olacak.</p>';
    else if (st === 'available' || (!st && myLevel >= 25)) body = '<p>Kızılçam Ormanı\'ndaki <b>Vahşi Kurt</b>lar atlarımıza saldırıyor. <b>20</b> tanesini yen, sana kendi atını vereyim.</p><button class="btn" data-quest="accept">Görevi kabul et</button>';
    else if (st === 'active') body = `<p>Vahşi Kurt: <b>${q.horseKills || 0} / 20</b></p><p class="muted">Kızılçam Ormanı'nda (Sv. 15, köyün doğusundaki geçitten) bulabilirsin.</p>`;
    else if (st === 'ready') body = '<p>Harika iş çıkardın! Atın seni bekliyor.</p><button class="btn" data-quest="claim">At Mührü\'nü al</button>';
    else if (q.warhorse === 'done') body = '<p>Savaş kaplanın hazır! Savaş Kaplanı Mührü ile binip inebilirsin. Kaplanın üstündeyken saldırabilirsin; beceri kullanırsan ondan inersin.</p>';
    else body = `<p>Atına iyi bak. Envanterindeki At Mührü ile binip inebilirsin. Atlıyken saldırırsan ya da beceri kullanırsan atından inersin.</p><p class="muted">${myLevel >= 50 ? 'Savaş Kaplanı görevi Menü › Görevler\'de seni bekliyor: Sv. 45+ 100 canavar yen, zırhlı kaplanını kazan.' : '50. seviyede sana bir savaş kaplanı görevim olacak: üstünde savaşabileceksin.'}</p>`;
    html = `<div style="display:flex;flex-direction:column;gap:10px;font-size:14px;line-height:1.5">${body}</div>`;
  } else if (shopKind === 'teleport') {
    for (const m of MAPS) {
      if (m.hidden && !myGm) continue;
      const here = m.id === currentMap.id, ok = myGm || myLevel >= m.minLevel;
      html += `<div class="srow"><span class="grow"><b>${esc(m.name)}</b>${m.village ? ' <small>(köy)</small>' : ''}<br><small style="color:${ok ? '#8b877c' : '#ff6a5a'}">Sv. ${m.minLevel}+</small></span>` +
        (here ? '<small>Buradasın</small>' : `<button data-tp="${m.id}" ${ok ? '' : 'disabled'}>Git</button>`) + '</div>';
    }
  } else if (shopKind === 'sell') {
    if (!inv.inventory.length) html = '<p class="muted">Satacak eşyan yok.</p>';
    for (const it of inv.inventory) {
      const def = ITEMS[it.key]; if (!def) continue;
      const value = (def.price ? Math.floor(def.price * 0.25) : def.tier != null ? 100 * (def.tier + 1) * (def.tier + 1) : 10) * (it.n || 1);
      html += `<div class="srow">${itemIcon(it.key, def, 22)}<span class="grow"><b style="color:${RARITY[def.rarity]}">${esc(def.name)}${it.n > 1 ? ' x' + it.n : ''}</b><br><small>${statText(def)}</small></span>` +
        `<button class="alt" data-sell="${it.uid}">Sat ${value.toLocaleString('tr-TR')}</button></div>`;
    }
  } else {
    const keys = shop ? shop[shopKind] || [] : [];
    for (const key of keys) {
      const def = ITEMS[key]; if (!def) continue;
      if (def.classes && !def.classes.includes(myClass)) continue;   // sadece kendi sınıfının silahları
      const afford = inv.yang >= def.price;
      let cls = '';
      if (def.classes) cls = ' · ' + def.classes.map((c) => (CLASSES[c] || {}).name || c).join(', ');
      html += `<div class="srow">${itemIcon(key, def, 22)}<span class="grow"><b style="color:${RARITY[def.rarity]}">${esc(def.name)}</b> ${reqText(def)}<br><small>${statText(def)}${esc(cls)}</small></span>` +
        `<button data-buy="${key}" ${afford ? '' : 'disabled'}>${def.price.toLocaleString('tr-TR')}</button>` +
        (def.stack ? `<button data-buy="${key}" data-n="10" ${inv.yang >= def.price * 10 ? '' : 'disabled'}>x10</button>` : '') + '</div>';
    }
  }
  shopList.innerHTML = html;
  document.getElementById('shopYang').textContent = `${inv.yang.toLocaleString('tr-TR')} Yang`;
  document.getElementById('shopTabs').style.display = shopKind === 'teleport' || shopKind === 'stable' ? 'none' : 'flex';
  document.querySelectorAll('#shopTabs button').forEach((b) => {
    const list = shop && shop[b.dataset.tab];
    b.style.display = b.dataset.tab === 'sell' || (list && list.length) ? '' : 'none';
  });
  document.querySelectorAll('#shopTabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === shopKind));
}
shopList.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b || !socket) return;
  if (b.dataset.quest) socket.emit('quest', b.dataset.quest);
  if (b.dataset.buy) { socket.emit('buy', { key: b.dataset.buy, n: Number(b.dataset.n || 1) }); sfx.pickup(true); }
  if (b.dataset.sell) socket.emit('sell', Number(b.dataset.sell));
  if (b.dataset.tp) { socket.emit('teleport', Number(b.dataset.tp)); shopEl.classList.remove('open'); }
});
document.getElementById('shopTabs').addEventListener('click', (e) => {
  const b = e.target.closest('[data-tab]'); if (!b) return;
  shopKind = b.dataset.tab; renderShop();
});
document.getElementById('shopClose').addEventListener('click', () => { shopEl.classList.remove('open'); shopKind = null; });

// ---------- can barı, iksir, konuşma, ölüm ----------
const hpBar = document.getElementById('hpbar'), hpText = document.getElementById('hptext');
function setHp(hp, max) {
  myHpFrac = max ? hp / max : 1;
  hpBar.style.width = Math.max(0, Math.min(100, 100 * hp / max)) + '%';
  hpText.textContent = `${hp} / ${max}`;
}
const potBtn = document.getElementById('potBtn');
function setPotIcons() {   // hızlı iksir düğmeleri: envanterdeki gibi 3D iksir şişesi
  for (const [id, key] of [['potBtn', 'p_hp3'], ['mpBtn', 'p_mp3']]) {
    const btn = document.getElementById(id); if (!btn || !ITEMS[key]) continue;
    const html = itemIcon(key, ITEMS[key], 40); if (!html.startsWith('<img')) continue;
    let h = btn.querySelector('.pico'); if (!h) { const sv = btn.querySelector('svg'); if (sv) sv.remove(); h = document.createElement('span'); h.className = 'pico'; btn.prepend(h); }
    if (h.dataset.k !== key) { h.innerHTML = html; h.dataset.k = key; }
  }
}
function updatePotionButton() {
  setPotIcons();
  const n = inv.inventory.filter((i) => i.key && i.key.startsWith('p_hp')).reduce((a, i) => a + (i.n || 1), 0);
  document.getElementById('potCount').textContent = n;
  potBtn.classList.toggle('empty', n === 0);
  const m = inv.inventory.filter((i) => i.key && i.key.startsWith('p_mp')).reduce((a, i) => a + (i.n || 1), 0);
  document.getElementById('mpCount').textContent = m;
  document.getElementById('mpBtn').classList.toggle('empty', m === 0);
  if (typeof updateToolButtons === 'function') updateToolButtons();
}
potBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); if (socket) { socket.emit('usePotion', 'hp'); if (!potBtn.classList.contains('empty')) { sfx.potion(); potionVfx('#ff3b30'); } } });
const mpBtn = document.getElementById('mpBtn');
mpBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); if (socket) { socket.emit('usePotion', 'mp'); if (!mpBtn.classList.contains('empty')) { sfx.potion(); potionVfx('#3d8fe0'); } } });
const mpBarEl = document.getElementById('mpbar'), mpTextEl = document.getElementById('mptext');
function setMp(mp, max) {
  mpBarEl.style.width = Math.max(0, Math.min(100, 100 * mp / max)) + '%';
  mpTextEl.textContent = `${mp} / ${max}`;
  myMp = mp; myMpMax = max || 1;
}
let myMp = 0;
let quests = {};
// güçlendirme göstergesi
const buffsEl = document.getElementById('buffs');
let buffList = {}, buffAt = 0;
const BUFF_NAMES = { atk: 'Saldırı', atk_kilic: 'Alev Kılıcı: saldırı', def: 'Savunma', atkspeed: 'Saldırı hızı', movespeed: 'Hareket hızı', crit: 'Kritik', reflect: 'Yansıtma' };
let timedList = {}, timedAt = 0;
const TIMED_SHORT = { autohp: '❤ Oto iksir', automp: '💧 Oto iksir', expring: '✦ Tecrübe +%25', dropglove: '🧤 Eşya şansı +%30' };
const fmtLong = (s) => (s >= 86400 ? `${Math.floor(s / 86400)}g ${Math.floor((s % 86400) / 3600)}s` : s >= 3600 ? `${Math.floor(s / 3600)}s ${Math.floor((s % 3600) / 60)}dk` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
function renderBuffs() {
  const passed = (performance.now() - buffAt) / 1000, tp = (performance.now() - timedAt) / 1000;
  buffsEl.innerHTML = Object.entries(buffList).map(([stat, b]) => {
    const left = Math.max(0, Math.round(b.left - passed));
    return left > 0 ? `<span>${BUFF_NAMES[stat] || stat} +${b.value}${stat === 'atk' || stat === 'atk_kilic' || stat === 'def' ? '' : '%'} · ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}</span>` : '';
  }).join('') + Object.entries(timedList).map(([k, t]) => {
    const left = Math.max(0, Math.round(t.left - tp));
    return left > 0 ? `<span class="timed" title="${esc(t.name)}">${TIMED_SHORT[k] || esc(t.name)} · ${fmtLong(left)}</span>` : '';
  }).join('');
}
setInterval(renderBuffs, 1000);

// ---------- beceriler ----------
// ---------- karakter penceresi: Metin2 tarzı durum puanları ----------
const charwinEl = document.getElementById('charwin');
let attrs = null;
const STAT_INFO = {
  str: { name: 'GÜÇ', short: 'STR', color: '#ff8a5a', desc: (m) => (m === 'str' ? 'Saldırı gücü (ana özellik)' : 'Biraz saldırı gücü') },
  vit: { name: 'CANLILIK', short: 'VIT', color: '#ff5a6a', desc: () => 'Azami can ve biraz savunma' },
  int: { name: 'ZEKA', short: 'INT', color: '#7fb3ff', desc: (m) => (m === 'int' ? 'Saldırı gücü, mana, beceri hasarı' : 'Azami mana ve beceri hasarı') },
  dex: { name: 'ÇEVİKLİK', short: 'DEX', color: '#7be08f', desc: (m) => (m === 'dex' ? 'Saldırı gücü (ana özellik), kritik' : 'Kritik vuruş şansı, biraz savunma') },
};
function renderChar() {
  const pts = document.getElementById('charPts');
  if (!attrs) return;
  pts.textContent = attrs.free; pts.style.display = attrs.free > 0 ? '' : 'none';
  if (!charwinEl.classList.contains('open')) return;
  document.getElementById('charFree').textContent = attrs.free > 0 ? `Boş puan: ${attrs.free}` : 'Boş puan yok';
  const cls = (CLASSES[mySkin] || CLASSES[myClass] || {}).name || myClass;
  document.getElementById('charHead').innerHTML = `<span><b>${esc(myName || '')}</b> · ${esc(cls)}</span><span>Seviye <b>${myLevel}</b></span>`;
  document.getElementById('charStats').innerHTML = ['str', 'vit', 'int', 'dex'].map((k) => {
    const st = STAT_INFO[k], v = attrs.values[k], can = attrs.free > 0 && v < attrs.max;
    return `<div class="st-row${attrs.main === k ? ' main' : ''}"><span class="st-ico" style="background:linear-gradient(180deg,${st.color},${st.color}aa)">${st.short}</span>` +
      `<span class="st-name"><b>${st.name}</b><small>${st.desc(attrs.main)}</small></span><span class="st-val">${v}</span>` +
      `<button data-st="${k}" data-n="1" ${can ? '' : 'disabled'} aria-label="${st.name} +1">+</button><button class="five" data-st="${k}" data-n="5" ${attrs.free >= 2 && can ? '' : 'disabled'} aria-label="${st.name} +5">+5</button></div>`;
  }).join('');
  const row = (n, v) => `<span>${n}<b>${v}</b></span>`;
  document.getElementById('charDerived').innerHTML = row('Saldırı', attrs.atk) + row('Savunma', attrs.def) + row('Azami can', attrs.maxHp) + row('Azami mana', attrs.maxMp) +
    row('Kritik', attrs.crit + '%') + row('Beceri hasarı', '+' + (attrs.skill || 0) + '%') + row('Saldırı hızı', '+' + (attrs.atkspeed || 0) + '%') + row('Hareket hızı', '+' + (attrs.movespeed || 0) + '%') +
    row('Delici vuruş', (attrs.pierce || 0) + '%') + row('Kaçınma', (attrs.dodge || 0) + '%') + row('Canavarlara karşı', '+' + (attrs.monster || 0) + '%') + row('Can çalma', (attrs.hpsteal || 0) + '%') +
    row('Ortalama hasar', '+' + (attrs.avgdmg || 0) + '%') + row('Hasara dayanıklılık', '+' + (attrs.avgdef || 0) + '%') + row('Can yenileme', (attrs.hpregen || 0) + '%') +
    row('Eşya düşme şansı', '+' + (attrs.drop || 0) + '%') + row('Yang bonusu', '+' + (attrs.yang || 0) + '%') + row('Tecrübe bonusu', '+' + (attrs.exp || 0) + '%') +
    Object.entries(attrs.vs || {}).filter(([, v]) => v > 0).map(([c, v]) => row(((CLASSES[c] || {}).name || c) + 'lara karşı', '+' + v + '%')).join('') +
    (attrs.set ? `<div class="setbox"><b>${esc(attrs.set.name)} Takımı (${attrs.set.n}/8)</b>` + attrs.set.steps.map((x) => `<small class="${x.on ? 'on' : ''}">${x.need} parça: ${esc(x.text)}</small>`).join('') + '</div>' : '<div class="setbox"><small>Aynı kademeden 2+ parça giyersen takım bonusu gelir.</small></div>');
}
document.getElementById('charBtn').addEventListener('click', () => { charwinEl.classList.add('open'); renderChar(); });
document.getElementById('charMall').addEventListener('click', () => { charwinEl.classList.remove('open'); menuHandlers.mall(); });
document.getElementById('charClose').addEventListener('click', () => charwinEl.classList.remove('open'));
document.getElementById('charStats').addEventListener('click', (e) => {
  const b = e.target.closest('[data-st]'); if (!b || !socket) return;
  socket.emit('statUp', { stat: b.dataset.st, n: Number(b.dataset.n) });
  sfx.click();
});
window.addEventListener('keydown', (e) => { if ((e.key === 'k' || e.key === 'K') && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { charwinEl.classList.toggle('open'); renderChar(); } });

const skillbarEl = document.getElementById('skillbar'), skillwinEl = document.getElementById('skillwin');
let skillState = { levels: {}, points: 0, unlock: 5 };
const skillCdUntil = {};
const skLabel = (lv) => (lv > 17 ? 'M' + (lv - 17) : String(lv));
const classSkills = () => SKILLS[mySkin] || SKILLS[myClass] || [];
function mySkills() { return classSkills().concat(SKILLS.sanat || []); }   // sınıf becerileri + Savaş Sanatları
const isSanat = (sk) => (SKILLS.sanat || []).some((x) => x.key === sk.key);
// beceri çubuğu sayfaları: önce sınıf becerileri (6'şar), sonra Savaş Sanatları (5'er)
function skillPages() {
  const out = [], c = classSkills(), s = SKILLS.sanat || [];
  for (let i = 0; i < c.length; i += 6) out.push(c.slice(i, i + 6));
  for (let i = 0; i < s.length; i += 5) out.push(s.slice(i, i + 5));
  return out.length ? out : [[]];
}
// beceri simgeleri (24x24, beyaz çizgi)
const SKILL_ICONS = {
  s_ucluk: '<path d="M4 20 14 4"/><path d="M8 21 18 6"/><path d="M12 22 21 9"/>',
  s_firtina: '<path d="M12 3a9 9 0 1 1-8.5 6"/><path d="M12 7a5 5 0 1 1-4.7 3.3"/><path d="m12 12 7-9"/><path d="m17 3 2 0 0 2"/>',
  s_hamle: '<path d="M3 12h13"/><path d="m12 6 6 6-6 6"/><path d="M3 7h5"/><path d="M3 17h5"/><path d="M21 4v16"/>',
  s_ofke: '<path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-6 1-10z"/><path d="M9 20c0-2 1-3 3-3s3 1 3 3"/>',
  s_demir: '<path d="M12 2 4 5v6c0 5 3.5 9 8 11 4.5-2 8-6 8-11V5z"/><path d="M12 7v10"/><path d="M8 11h8"/>',
  n_golge: '<path d="M14 3a8 8 0 1 0 7 11 6 6 0 0 1-7-11z"/><path d="m3 21 7-7"/><path d="m8 14 2 2"/>',
  n_zehir: '<path d="M12 3s5 6 5 10a5 5 0 0 1-10 0c0-4 5-10 5-10z"/><path d="m4 21 5-5"/><path d="m6 15 3 3"/>',
  n_yagmur: '<path d="M6 3v9"/><path d="m4 10 2 3 2-3"/><path d="M12 5v11"/><path d="m10 14 2 3 2-3"/><path d="M18 3v9"/><path d="m16 10 2 3 2-3"/><path d="M4 21h16"/>',
  n_adim: '<path d="M3 8h10a3 3 0 1 0-3-3"/><path d="M3 12h15a3 3 0 1 1-3 3"/><path d="M3 16h7"/>',
  u_kara: '<path d="M14 3 5 12l2 2 9-9V3z"/><path d="m4 20 3-3"/><path d="M15 21c3 0 5-2 5-5-1 1-2 1-3 0 0-2 1-3 0-5-1 2-3 3-3 5-1-1-1-2-1-3-1 2-2 3-2 5 0 2 2 3 4 3z"/>',
  i_darbe: '<path d="m4 4 16 16"/><path d="M20 4 4 20"/><path d="M12 2v3M12 19v3"/>',
  i_klon: '<circle cx="12" cy="8" r="3"/><path d="M6 21v-5a6 6 0 0 1 12 0v5"/><path d="M3 12v6M21 12v6"/>',
  i_hilal: '<path d="M5 4a10 10 0 0 0 0 16 7 7 0 0 1 0-16z"/><path d="m12 8 8 4-8 4"/>',
  f_dans: '<circle cx="12" cy="5" r="2"/><circle cx="5" cy="16" r="2"/><circle cx="19" cy="16" r="2"/><path d="m8 6 8 12M16 6 8 18"/>',
  f_ay: '<path d="M16 3a9 9 0 1 0 5 13 7 7 0 0 1-5-13z"/><path d="m4 20 4-4"/>',
  f_ejder: '<path d="M4 18c4 1 6-3 8-5s5-1 8-5"/><path d="m16 5 4 3-1 4"/><path d="M4 12c3 0 4-2 6-3"/>',
  f_idam: '<path d="m12 2 2 5-2 4-2-4z"/><path d="m5 9 2 4-3 2z"/><path d="m19 9-2 4 3 2z"/><path d="M12 13v9"/>',
  r_diken: '<path d="M4 21c0-7 4-8 4-13 0-3 2-5 5-5"/><path d="M12 21c0-5 3-7 3-11s2-5 5-5"/><path d="M8 12L4 10M7 15l4 1M15 13l-3-2M14 16l4 1"/>',
  r_kirbac: '<path d="M4 20c9 1 16-4 16-10 0-5-5-7-9-6-4 1-5 6-1 7 3 1 5-1 4-3"/><path d="M8 20l-1-3M14 18l2 2M19 13l3 0M18 6l2-2"/>',
  r_gul: '<path d="M12 13c-4 0-6-3-5-7 2 0 3 1 5 1s3-1 5-1c1 4-1 7-5 7z"/><path d="M12 10c-2 0-2-2 0-3 2 1 2 3 0 3z"/><path d="M12 13v9M12 18c-3 0-4-1-5-3M12 20c3 0 4-1 5-3"/>',
  r_bahce: '<path d="M4 22C2 12 6 4 12 3c6 1 10 9 8 19"/><path d="M8 22c-1-7 1-12 4-14 3 2 5 7 4 14"/><circle cx="12" cy="16" r="2.5"/><path d="M4 12L1 11M20 12l3-1M7 6L5 4M17 6l2-2"/>',
  g_girdap: '<path d="M3 5c6-3 13-2 18 1"/><path d="M5 10c4-2 10-2 14 0"/><path d="M8 14.5c2-1 6-1 8 0"/><path d="M10 18.5c1-.6 3-.6 4 0"/><path d="M12 21v1"/>',
  g_orkide: '<path d="M12 21c-5-3-6-9 0-17 6 8 5 14 0 17z"/><path d="M12 21C6 21 3 16 3 11c3 0 5 1 6 3"/><path d="M12 21c6 0 9-5 9-10-3 0-5 1-6 3"/><path d="M12 10v5"/>',
  g_infaz: '<path d="M4 3c5 5 9 10 12 18"/><path d="M9 3c4 4 7 8 9 14"/><path d="M14 3c3 3 5 6 6 10"/><circle cx="6" cy="18" r="2.5"/>',
  g_hukum: '<path d="M12 2v12"/><path d="M12 14c-2-3-5-3-7-1 2 1 3 3 4 5 1-1 2-2 3-2s2 1 3 2c1-2 2-4 4-5-2-2-5-2-7 1z"/><path d="M4 21h16"/><path d="M7 5l2 2M17 5l-2 2"/>',
  d_yer: '<path d="M12 2v9"/><path d="m9 8 3 3 3-3"/><path d="M3 21h18"/><path d="M7 21l2-4 2 3 2-5 2 4 2-3"/><path d="M5 17c1-2 2-3 4-3M19 17c-1-2-2-3-4-3"/>',
  d_uclu: '<path d="M3 6c5 0 9 2 12 5"/><path d="M21 8c-5 1-9 3-12 6"/><path d="M5 19 19 5"/><path d="M15 5h4v4"/>',
  d_diz: '<path d="M7 21v-6l4-3 3 2v7"/><path d="M11 12 9 6l5-2 3 5-3 3"/><path d="M17 4c2 0 4 1 4 3"/><path d="M4 21h16"/>',
  d_firtina: '<path d="M12 3a9 9 0 1 1-8.5 6"/><path d="M12 7a5 5 0 1 1-4.7 3.3"/><path d="m4 20 16-4"/><path d="m4 4 16 4"/><circle cx="12" cy="12" r="1.6"/>',
  i_kesis: '<circle cx="12" cy="12" r="8"/><path d="m5 5 14 14"/><path d="m19 5-14 14"/><path d="M12 4v16"/>',
  e_golge: '<path d="M3 12h9"/><path d="m9 7 5 5-5 5"/><path d="M15 4l6 16"/><path d="M19 4l-3 8"/>',
  e_kilic: '<path d="M14 3 5 12l2 2 9-9V3z"/><path d="M15 21c3 0 5-2 5-5-1 1-2 1-3 0 0-2 1-3 0-5-1 2-3 3-3 5-1-1-1-2-1-3-1 2-2 3-2 5 0 2 2 3 4 3z"/>',
  e_ruh: '<path d="M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-3 4.5 4.5 0 0 1 8 3c0 6-8 11-8 11z"/><path d="m9 10 3 3 3-3"/>',
  e_kure: '<circle cx="12" cy="12" r="5"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M6 6l2 2M16 16l2 2"/>',
  e_bosluk: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7"/><path d="M12 1v3M12 20v3M1 12h3M20 12h3"/>',
  e_hayalet: '<path d="M5 20V9a4 4 0 0 1 8 0v11l-2-2-2 2-2-2z"/><path d="M15 8a4 4 0 0 1 4 4v8l-2-2"/><path d="M8 10h.01M11 10h.01"/>',
  e_zirh: '<path d="M12 2 4 5v6c0 5 3.5 9 8 11 4.5-2 8-6 8-11V5z"/><path d="M9 9l3 3 3-3"/><path d="M9 14l3 3 3-3"/>',
  e_kiyamet: '<path d="M12 21V9"/><path d="M12 9C9 8 5 5 2 4c1 5 3 9 10 11"/><path d="M12 9c3-1 7-4 10-5-1 5-3 9-10 11"/>',
  u_emme: '<path d="M12 12m-2 0a2 2 0 1 0 4 0 4 4 0 1 0-8 0 6 6 0 1 0 12 0 8 8 0 1 0-16 0"/>',
  u_alev: '<path d="M12 22c4 0 7-3 7-7 0-3-2-5-3-7 0 2-1 3-2 3 0-3-1-6-4-8 0 3-2 5-3 7-1 1-2 3-2 5 0 4 3 7 7 7z"/><path d="M12 22c-2 0-3-1.5-3-3.5 0-2 2-3 3-5 1 2 3 3 3 5S14 22 12 22z"/>',
  u_kalkan: '<path d="M12 2 4 5v6c0 5 3.5 9 8 11 4.5-2 8-6 8-11V5z"/><path d="M15 9a4 4 0 1 0 0 6 3 3 0 1 1 0-6z"/>',
  m_ejdatis: '<path d="M4 18c3-1 3-5 7-5s3-5 9-7c-1 4-2 6-5 8 3 0 4-1 6-2-2 5-6 8-11 8-3 0-5 0-6-2z"/><circle cx="17" cy="8" r="1"/>',
  m_cagir: '<path d="M6 13a4 4 0 0 1 1-8 5 5 0 0 1 10 1 3.5 3.5 0 0 1 0 7z"/><path d="m12 11-3 5h4l-2 5"/>',
  m_pence: '<path d="M5 3l3 9"/><path d="M10 3l3 9"/><path d="M15 3l3 9"/><path d="m14 13-4 4h5l-3 5"/>',
  m_enerji: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
  m_ejdyar: '<path d="M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-6 1-9z"/><path d="M9 21h6"/>',
  m_yansit: '<path d="M12 2 4 5v6c0 5 3.5 9 8 11 4.5-2 8-6 8-11V5z"/><path d="M9 13l3-4 3 4"/>',
  m_hiz: '<path d="m5 6 6 6-6 6"/><path d="m12 6 6 6-6 6"/><path d="M3 12h2"/>',
  m_guc: '<path d="M7 20V9l5-6 5 6v11z"/><path d="M12 9v7"/><path d="M9 12h6"/>',
  m_sifa: '<path d="M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-3 4.5 4.5 0 0 1 8 3c0 6-8 11-8 11z"/><path d="M12 9v6"/><path d="M9 12h6"/>',
  m_simsek: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  m_kutsama: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3"/><path d="M12 19v3"/><path d="M2 12h3"/><path d="M19 12h3"/><path d="m5 5 2 2"/><path d="m17 17 2 2"/><path d="m5 19 2-2"/><path d="m17 7 2-2"/>',
  m_kukreme: '<path d="M4 12c0-4 3-7 7-7l5 3-2 2 4 2-4 2 2 2-5 3c-4 0-7-3-7-7z"/><path d="M19 8c1 1 2 3 2 4s-1 3-2 4"/><circle cx="9" cy="10" r="1"/>',
  w_kesik: '<path d="M4 20 18 6"/><path d="m14 4 6 0 0 6"/><path d="M4 14c3-1 5 0 6 3"/><path d="M8 20c1-3 3-4 6-3"/>',
  w_patlama: '<path d="M12 21v-8"/><path d="m9 13 3-3 3 3"/><path d="M5 21l2-6"/><path d="m19 21-2-6"/><path d="M12 3c-3 2-3 5 0 7 3-2 3-5 0-7z"/>',
  w_meteor: '<circle cx="16" cy="8" r="3.5"/><path d="M13 11 3 21"/><path d="M11 6 4 13"/><path d="M18 13l-7 7"/>',
  w_nefes: '<path d="M3 12h4"/><path d="M8 12 20 5v14z"/><path d="M12 12h5"/>',
  w_hayalet: '<path d="M3 15c3-5 6-5 9 0s6 5 9 0"/><path d="M14 6l4-3 1 4"/><path d="M6 8l2-3 2 3"/>',
  w_kiyamet: '<path d="M12 2c0 4-5 5-5 10a5 5 0 0 0 10 0c0-5-5-6-5-10z"/><path d="M12 14v8"/><path d="M8 22h8"/><path d="m9 17 3 2 3-2"/>',
  o_coklu: '<path d="M3 21 18 6"/><path d="M3 15 15 3"/><path d="M9 21 21 9"/><path d="m15 3h3v3"/><path d="m18 6h3v3"/>',
  o_zehirli: '<path d="M3 21 17 7"/><path d="M14 4h6v6"/><path d="M6 6s3 3 3 5a3 3 0 0 1-6 0c0-2 3-5 3-5z"/>',
  o_ates: '<path d="M3 21 17 7"/><path d="M14 4h6v6"/><path d="M7 3c0 2-3 3-3 6a3 3 0 0 0 6 0c0-2-2-3-1-5-1 0-2 0-2-1z"/>',
  o_hafif: '<path d="M20 4C10 4 4 10 4 20"/><path d="M20 4c0 8-6 13-12 13"/><path d="M14 10 8 16"/>',
};
function lighten(hex, k) {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const f = (c) => Math.round(c + (255 - c) * k).toString(16).padStart(2, '0');
  return '#' + f(r) + f(g) + f(b);
}
// M1/M2/M3'te beceri düğmesi de ustalık rengini alır
const skColor = (sk, lv) => { const m = fx.MASTERY[fx.masteryOf(lv)]; return m ? m.color : sk.color; };
let skPage = 0;
function renderSkillbar() {
  const pg = skillPages(), pages = pg.length;
  if (skPage >= pages) skPage = 0;
  const list = pg[skPage];
  skillbarEl.innerHTML = list.map((sk) => {
    const lv = skillState.levels[sk.key] || 0;
    const mp = sk.mp + sk.mpLv * Math.max(0, lv - 1);
    const icon = SKILL_ICONS[sk.key] || '<circle cx="12" cy="12" r="6"/>';
    const col = skColor(sk, lv);
    const hk = list.indexOf(sk) + 1;
    return `<button class="skb${lv ? ' ready' : ' locked'}${fx.masteryOf(lv) ? ' m' + fx.masteryOf(lv) : ''}" data-sk="${sk.key}" aria-label="${esc(sk.name)}" style="--c:${col};--c2:${lighten(col, 0.45)}">` +
      `<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icon}</svg><img class="ski" src="img/beceri/${sk.key}.webp" alt="" draggable="false" onerror="this.remove()">` +
      `<span class="cd" id="cd_${sk.key}"></span><span class="cdt" id="cdt_${sk.key}"></span>` +
      `<span class="kb">${hk}</span>` + (lv ? `<span class="lv">${skLabel(lv)}</span><span class="mp">${mp}</span>` : '') + '</button>';
  }).join('') + (pages > 1 ? `<button class="skpage" id="skPage" aria-label="Beceri sayfası">${skPage + 1}/${pages}<small class="kb2">Tab</small></button>` : '');
  const pts = document.getElementById('skillPts');
  const topPts = skillState.points + (skillState.sanat || 0);
  pts.textContent = topPts; pts.style.display = topPts > 0 && myLevel >= skillState.unlock ? '' : 'none';
}
function skillRow(sk) {
  const lv = skillState.levels[sk.key] || 0, sn = isSanat(sk), kilit = sn && myLevel < sk.lv;
  const mp = sk.mp + sk.mpLv * Math.max(0, lv - 1), pt = sn ? skillState.sanat || 0 : skillState.points;
  const can = myLevel >= skillState.unlock && !kilit && pt > 0 && lv < 20;
  return `<div class="sk-row${sn ? ' sanat' : ''}${kilit ? ' kilit' : ''}"><img class="skwi" src="img/beceri/${sk.key}.webp" alt="" width="46" height="46" onerror="this.remove()"><span class="badge" style="color:${skColor(sk, lv)}">${lv ? skLabel(lv) : '–'}</span><span class="grow"><b>${esc(sk.name)}</b><br><small>${esc(sk.desc)}</small><br><small>${kilit ? `${sk.lv}. seviyede açılır` : `Mana ${mp} · Bekleme ${sk.cd} sn`}</small></span><button data-up="${sk.key}" ${can ? '' : 'disabled'} aria-label="${esc(sk.name)} seviyesini artır">+</button></div>`;
}
function renderSkillWin() {
  document.getElementById('skillPtsText').textContent = myLevel < skillState.unlock ? `${skillState.unlock}. seviyede açılır` : `Puan: ${skillState.points} · Sanat: ${skillState.sanat || 0}`;
  document.getElementById('skillList').innerHTML = classSkills().map(skillRow).join('') +
    (SKILLS.sanat ? `<div class="sk-head"><b>Savaş Sanatları</b><small>Bütün karakterler öğrenir, kendi puanı vardır. Kalan puan: ${skillState.sanat || 0}</small></div>` + SKILLS.sanat.map(skillRow).join('') : '');
}
skillbarEl.addEventListener('pointerdown', (e) => {
  if (e.target.closest('#skPage')) { e.preventDefault(); skPage++; renderSkillbar(); return; }
  const b = e.target.closest('[data-sk]'); if (!b) return;
  e.preventDefault();
  b.classList.remove('press'); void b.offsetWidth; b.classList.add('press');
  setTimeout(() => b.classList.remove('press'), 360);
  useSkill(b.dataset.sk);
});
// girişte beceri puanı varsa oyuncuyu beceri ekranına yönlendir (her girişte bir kez)
let skillHinted = false;
function btn_hintOff() { document.getElementById('skillBtn').classList.remove('hint'); }
function skillHint() {
  const btn = document.getElementById('skillBtn');
  if (skillHinted || !btn || myLevel < skillState.unlock || skillState.points <= 0) return;
  skillHinted = true;
  btn.classList.add('hint');
  const b = document.createElement('div'); b.id = 'skillHint';
  b.textContent = `${skillState.points} beceri puanın var! Dokunup becerilerini geliştir.`;
  document.body.appendChild(b);
  setTimeout(() => { const x = document.getElementById('skillHint'); if (x) x.remove(); }, 14000);
}
document.getElementById('skillBtn').addEventListener('click', () => { const h = document.getElementById('skillHint'); if (h) h.remove(); btn_hintOff(); renderSkillWin(); skillwinEl.classList.add('open'); });
document.getElementById('skillClose').addEventListener('click', () => skillwinEl.classList.remove('open'));
// girişte boş özellik (STR/VIT...) veya beceri puanı varsa ilgili ekranlar zorla açılır: önce özellik, sonra beceri (her girişte bir kez)
let forceDone = false, forceTries = 0;
function forceStartScreens() {
  if (forceDone) return;
  if (!attrs && forceTries++ < 14) { setTimeout(forceStartScreens, 700); return; }
  forceDone = true;
  const needStat = !!attrs && attrs.free > 0, needSkill = skillState.points > 0 && myLevel >= skillState.unlock;
  if (!needStat && !needSkill) return;
  const openSkill = () => { if (needSkill) { const h = document.getElementById('skillHint'); if (h) h.remove(); btn_hintOff(); renderSkillWin(); skillwinEl.classList.add('open'); } };
  toast(needStat ? 'Boş puanların var: önce özelliklerini (GÜÇ, CAN...) dağıt!' : 'Beceri puanların var: becerilerini geliştir!');
  if (needStat) {
    charwinEl.classList.add('open'); renderChar();
    document.getElementById('charClose').addEventListener('click', () => setTimeout(openSkill, 250), { once: true });
  } else openSkill();
}

document.getElementById('skillList').addEventListener('click', (e) => {
  const b = e.target.closest('[data-up]'); if (b && socket) socket.emit('skillUp', b.dataset.up);
});
function updateSkillCooldowns() {
  const now = performance.now();
  for (const sk of mySkills()) {
    const el = document.getElementById('cd_' + sk.key); if (!el) continue;
    const tEl = document.getElementById('cdt_' + sk.key);
    const c = skillCdUntil[sk.key];
    if (c && c.until > now) {
      // saat gibi kararan bekleme kadranı
      const k = 100 * (c.until - now) / c.total;
      el.style.background = `conic-gradient(rgba(0,0,0,0.72) ${k}%, rgba(0,0,0,0) ${k}%)`;
      const sec = Math.ceil((c.until - now) / 1000);
      if (tEl.textContent !== String(sec)) tEl.textContent = sec;
      el.parentElement.classList.remove('ready');
    } else if (el.style.background) {
      el.style.background = ''; tEl.textContent = '';
      if (skillState.levels[sk.key]) el.parentElement.classList.add('ready');
    }
  }
}

// ---------- at ve balık butonları ----------
const mountBtn = document.getElementById('mountBtn'), fishBtn = document.getElementById('fishBtn');
mountBtn.addEventListener('click', () => {
  const it = inv.inventory.find((i) => i.key === 'karkaplan_muhru') || inv.inventory.find((i) => i.key === 'tuylu_muhru') || inv.inventory.find((i) => i.key === 'kor_muhru') || inv.inventory.find((i) => i.key === 'seething_muhru') || inv.inventory.find((i) => i.key === 'leviathan_muhru') || inv.inventory.find((i) => i.key === 'anka_muhru') || inv.inventory.find((i) => i.key === 'ejder_muhru') || inv.inventory.find((i) => i.key === 'savasati_muhru') || inv.inventory.find((i) => i.key === 'raptor_muhru') || inv.inventory.find((i) => i.key === 'mamut_muhru') || inv.inventory.find((i) => i.key === 'savas_muhru') || inv.inventory.find((i) => i.key === 'at_muhru');
  if (it && socket) socket.emit('useItem', it.uid);
});
let fishState = 'idle';
function rodMode() { return !!(currentMap && currentMap.fishing && inv.inventory.some((i) => i.key === 'olta')); }
function fishAction() {
  if (!socket) return;
  if (fishState === 'idle') socket.emit('fishCast');
  else socket.emit('fishPull');
}
fishBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); fishAction(); });
function setFishState(st) {
  fishState = st;
  fishBtn.classList.toggle('bite', st === 'bite');
  fishBtn.textContent = st === 'wait' ? 'Bekle…' : 'ÇEK!';
  updateToolButtons();
}
// göl haritasında oltan varsa: saldırı düğmesi olta simgesi olur, olta elde durur
let rodTick = 0;
function updateRodUi(dt) {
  const on = rodMode(), me = players[myId];
  document.body.classList.toggle('rodmode', on);
  if (on && atkBtn.dataset.rod !== '1') {
    const html = itemIcon('olta', ITEMS.olta, 54);
    if (html.startsWith('<img')) { let h = atkBtn.querySelector('.rodico'); if (!h) { h = document.createElement('span'); h.className = 'rodico'; atkBtn.prepend(h); } h.innerHTML = html; atkBtn.dataset.rod = '1'; }
  } else if (!on && atkBtn.dataset.rod === '1') { const h = atkBtn.querySelector('.rodico'); if (h) h.remove(); atkBtn.dataset.rod = ''; }
  rodTick -= dt; if (rodTick > 0 || !me) return; rodTick = 0.5;
  if (on && !me.rod && !me.fishing) setRod(me, true, true);
  else if (!on && me.rod && me.rodReady) setRod(me, false);
}
function updateToolButtons() {
  mountBtn.style.display = inv.inventory.some((i) => i.key === 'at_muhru' || i.key === 'savas_muhru' || i.key === 'mamut_muhru' || i.key === 'raptor_muhru' || i.key === 'savasati_muhru' || i.key === 'ejder_muhru' || i.key === 'anka_muhru' || i.key === 'leviathan_muhru' || i.key === 'seething_muhru' || i.key === 'kor_muhru' || i.key === 'karkaplan_muhru' || i.key === 'tuylu_muhru') ? 'flex' : 'none';
  // düğmede bineğin kendi 3D simgesi (at ya da savaş kaplanı)
  const mk = inv.inventory.some((i) => i.key === 'karkaplan_muhru') ? 'karkaplan_muhru' : inv.inventory.some((i) => i.key === 'tuylu_muhru') ? 'tuylu_muhru' : inv.inventory.some((i) => i.key === 'kor_muhru') ? 'kor_muhru' : inv.inventory.some((i) => i.key === 'seething_muhru') ? 'seething_muhru' : inv.inventory.some((i) => i.key === 'leviathan_muhru') ? 'leviathan_muhru' : inv.inventory.some((i) => i.key === 'anka_muhru') ? 'anka_muhru' : inv.inventory.some((i) => i.key === 'ejder_muhru') ? 'ejder_muhru' : inv.inventory.some((i) => i.key === 'savasati_muhru') ? 'savasati_muhru' : inv.inventory.some((i) => i.key === 'raptor_muhru') ? 'raptor_muhru' : inv.inventory.some((i) => i.key === 'mamut_muhru') ? 'mamut_muhru' : inv.inventory.some((i) => i.key === 'savas_muhru') ? 'savas_muhru' : 'at_muhru';
  if (mountBtn.style.display !== 'none' && (mountBtn.dataset.k !== mk || !mountBtn.querySelector('img'))) {
    mountBtn.dataset.k = mk; mountBtn.innerHTML = itemIcon(mk, ITEMS[mk], 34);
  }
  mountBtn.classList.toggle('on', !!inv.mounted);
  fishBtn.style.display = rodMode() && fishState !== 'idle' ? 'block' : 'none';
  // köydeyken pazar tezgâhı düğmesi; at düğmesi görünüyorsa onun yanına kayar
  stallBtn.style.display = currentMap && currentMap.village ? 'flex' : 'none';
  stallBtn.style.left = mountBtn.style.display === 'none' ? '174px' : '226px';
}
const stallBtn = document.getElementById('stallBtn');
stallBtn.addEventListener('click', () => { sfx.click(); social.openMyStall(); });
const talkBtn = document.getElementById('talkBtn');
let nearAction = null;
talkBtn.addEventListener('click', () => { if (nearAction) nearAction.run(); });
const deadEl = document.getElementById('dead');
document.getElementById('respawnBtn').addEventListener('click', () => { if (socket) socket.emit('respawn'); });
// Metin2 gibi: "Burada başla" 5 saniye sonra tıklanabilir
const hereBtn = document.getElementById('respawnHereBtn');
let deadTimer = null;
hereBtn.addEventListener('click', () => { if (socket && !hereBtn.disabled) socket.emit('respawn', { here: true }); });
function startDeadCountdown() {
  let left = 5;
  hereBtn.disabled = true; hereBtn.textContent = `Burada başla (${left})`;
  clearInterval(deadTimer);
  deadTimer = setInterval(() => {
    left--;
    if (left <= 0) { clearInterval(deadTimer); hereBtn.disabled = false; hereBtn.textContent = 'Burada başla'; }
    else hereBtn.textContent = `Burada başla (${left})`;
  }, 1000);
}


// ---------- kontroller ----------
const input = { x: 0, y: 0 };
const keys = {};
// tuşu harf yerine fiziksel yerinden tanı: Shift, Caps Lock ya da klavye dili yüzünden bırakma kaçmasın
const CODE = { KeyW: 'w', KeyA: 'a', KeyS: 's', KeyD: 'd', ArrowUp: 'arrowup', ArrowDown: 'arrowdown', ArrowLeft: 'arrowleft', ArrowRight: 'arrowright' };
const keyOf = (e) => CODE[e.code] || String(e.key || '').toLowerCase();
const typing = (e) => e && e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
window.addEventListener('keydown', (e) => {
  if (typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;   // yazı yazarken ya da Ctrl+S gibi kısayollarda yürünmez
  const k = keyOf(e);
  keys[k] = true;
  if (e.key === ' ') attack();
  // bilgisayar: 1-6 beceriler, Tab beceri sayfasını değiştirir
  const dg = /^(?:Digit|Numpad)([1-6])$/.exec(e.code || '');
  if (dg && !e.repeat && document.body.classList.contains('ingame')) {
    const sk = (skillPages()[skPage] || [])[+dg[1] - 1];
    if (sk) { const b = skillbarEl.querySelector(`[data-sk="${sk.key}"]`); if (b) { b.classList.remove('press'); void b.offsetWidth; b.classList.add('press'); setTimeout(() => b.classList.remove('press'), 360); } useSkill(sk.key); }
  }
  if (e.key === 'Tab' && document.body.classList.contains('ingame')) { e.preventDefault(); if (skillPages().length > 1 && !e.repeat) { skPage++; renderSkillbar(); } }
  if (k === 'i' && !e.repeat) document.getElementById('invbtn').click();
});
window.addEventListener('keyup', (e) => { keys[keyOf(e)] = false; keys[String(e.key || '').toLowerCase()] = false; });
// tuş bırakılışı kaçarsa (başka pencereye geçiş, tarayıcı kısayolu penceresi) karakter kendi kendine yürümesin
function releaseAll() { for (const k in keys) keys[k] = false; if (joyId != null) joyEnd({ pointerId: joyId }); }
window.addEventListener('blur', releaseAll);
document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); });
document.addEventListener('focusin', (e) => { if (typing(e)) releaseAll(); });

const joy = document.getElementById('joy'), knob = document.getElementById('knob');
let joyId = null;
function joyMove(e) {
  const r = joy.getBoundingClientRect();
  let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
  const max = r.width / 2 - 10, len = Math.hypot(dx, dy);
  if (len > max) { dx *= max / len; dy *= max / len; }
  knob.style.transform = `translate(${dx}px, ${dy}px)`;
  input.x = dx / max; input.y = dy / max;
}
joy.addEventListener('pointerdown', (e) => { joyId = e.pointerId; joy.setPointerCapture(e.pointerId); joyMove(e); });
joy.addEventListener('pointermove', (e) => { if (e.pointerId === joyId) joyMove(e); });
const joyEnd = (e) => { if (e.pointerId !== joyId) return; joyId = null; input.x = input.y = 0; knob.style.transform = ''; };
joy.addEventListener('pointerup', joyEnd); joy.addEventListener('pointercancel', joyEnd); joy.addEventListener('lostpointercapture', joyEnd);

// basılı tutunca sürekli saldır
let atkHeld = false;
const atkBtn = document.getElementById('atk');
atkBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); if (rodMode()) { fishAction(); return; } atkHeld = true; attack(); });
const atkUp = () => { atkHeld = false; };
atkBtn.addEventListener('pointerup', atkUp); atkBtn.addEventListener('pointercancel', atkUp); atkBtn.addEventListener('pointerleave', atkUp);

// ---------- otomatik av (Metin2 tarzı) ----------
// Açıkken en yakın yaratığa (ve metin taşına) yürür, vurur, hazır becerileri kullanır, canı azalınca iksir içer.
// Joystick'e dokununca o an sen yönetirsin; bırakınca kaldığı yerden devam eder.
const auto = { on: false, target: null, pick: 0, skill: 0, pot: 0, mpPot: 0, best: Infinity, stuckT: 0, skip: new Map() };
const autoBtn = document.getElementById('autoBtn');
function setAuto(on) {
  auto.on = on; auto.target = null; auto.skip.clear();
  autoBtn.classList.toggle('on', on); autoBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
  toast(on ? 'Otomatik av açık' : 'Otomatik av kapalı');
}
autoBtn.addEventListener('click', () => { sfx.click(); if (!auto.on && currentMap && currentMap.safe && !currentMap.hunt) { toast('Burada av yok.'); return; } setAuto(!auto.on); });
let myHpFrac = 1, myMpMax = 1;
// hedefin konumu ve gövde yarıçapı
function autoTargetPos(t) {
  if (t.kind === 'mob') { const m = mobs[t.id]; return m && m.hp > 0 ? { x: m.v.root.position.x, z: m.v.root.position.z, r: (m.def && (m.def.boss ? Math.min(1.0, m.def.hitR || 1.0) : (m.def.hitR || m.def.scale * 0.6))) || 0.6 } : null; }
  const st = stones[t.id]; return st ? { x: st.x, z: st.z, r: 1.2 } : null;
}
function autoPickTarget(pos, now) {
  let best = null, bestD = 34;
  for (const m of Object.values(mobs)) {
    if (!(m.hp > 0) || (auto.skip.get('m' + m.id) || 0) > now) continue;
    const def = m.def || {};
    if (def.boss && (def.lv || 0) > myLevel + 3) continue;          // kendinden çok güçlü boss'a dalma
    const p = m.v.root.position, d = Math.hypot(p.x - pos.x, p.z - pos.z) - (def.boss ? 4 : 0);
    if (d < bestD) { best = { kind: 'mob', id: m.id }; bestD = d; }
  }
  for (const [id, st] of Object.entries(stones)) {
    if ((auto.skip.get('s' + id) || 0) > now) continue;
    const d = Math.hypot(st.x - pos.x, st.z - pos.z) + 3;              // taşlar biraz geride kalsın
    if (d < bestD) { best = { kind: 'stone', id }; bestD = d; }
  }
  return best;
}
// her karede: yürünecek yönü (dünya ekseninde) döndürür, menzildeyse vurur
function autoStep(me, now, dt) {
  if (!auto.on || amDead || !me) return null;
  const pos = me.group.position;
  // iksirler
  if (myHpFrac < 0.4 && now - auto.pot > 1500 && !potBtn.classList.contains('empty')) { auto.pot = now; socket.emit('usePotion', 'hp'); sfx.potion(); potionVfx('#ff3b30'); }
  if (myMp / myMpMax < 0.15 && now - auto.mpPot > 2500 && !mpBtn.classList.contains('empty')) { auto.mpPot = now; socket.emit('usePotion', 'mp'); }
  let tp = auto.target && autoTargetPos(auto.target);
  if (!tp || now - auto.pick > 2500) {
    const nt = autoPickTarget(pos, now);
    if (!tp || (nt && (nt.kind !== auto.target.kind || nt.id !== auto.target.id) && !(auto.target.kind === 'mob' && mobs[auto.target.id] && mobs[auto.target.id].hp < mobs[auto.target.id].max))) {
      auto.target = nt; auto.best = Infinity; auto.stuckT = 0;
    }
    auto.pick = now; tp = auto.target && autoTargetPos(auto.target);
  }
  if (!tp) return null;
  const d = Math.hypot(tp.x - pos.x, tp.z - pos.z);
  const reach = CLASS_RANGE() + tp.r - 0.4;
  if (d > reach) {
    // takıldıysa (yaklaşamıyorsa) bu hedefi bir süre atla
    if (d < auto.best - 0.3) { auto.best = d; auto.stuckT = 0; } else if ((auto.stuckT += dt) > 2.5) {
      auto.skip.set((auto.target.kind === 'mob' ? 'm' : 's') + auto.target.id, now + 12000); auto.target = null; return null;
    }
    return new V3(tp.x - pos.x, 0, tp.z - pos.z).normalize();
  }
  auto.best = d; auto.stuckT = 0;
  if (me.swingT <= 0) attack();
  // oto avda beceri kullanılmaz: sadece normal vuruş (kullanıcı isteği)
  return null;
}


// ---------- kamera: tek parmakla döndür, iki parmakla yakınlaştır ----------
let camYaw = Math.PI / 4, camZoom = 1;
// daha yatık açı ve karakterin önüne bakış: ileride ne olduğu daha uzaktan görünür
const CAM_H = 5.3, CAM_D = 10.2, CAM_AHEAD = 2.8;   // önceki: 9.6 / 14.2 — karakter daha yakın ve net
const ZMIN = 0.38, ZMAX = 1.8;
const camTouches = new Map();
let pinchStart = null;
renderer.domElement.addEventListener('pointerdown', (e) => {
  camTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  renderer.domElement.setPointerCapture(e.pointerId);
  if (camTouches.size === 2) {
    const [a, b] = [...camTouches.values()];
    pinchStart = { d: Math.hypot(a.x - b.x, a.y - b.y), zoom: camZoom };
  }
});
renderer.domElement.addEventListener('pointermove', (e) => {
  const prev = camTouches.get(e.pointerId); if (!prev) return;
  const cur = { x: e.clientX, y: e.clientY };
  camTouches.set(e.pointerId, cur);
  if (camTouches.size === 1) camYaw -= (cur.x - prev.x) * 0.008;
  else if (camTouches.size === 2 && pinchStart) {
    const [a, b] = [...camTouches.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    camZoom = Math.max(ZMIN, Math.min(ZMAX, pinchStart.zoom * pinchStart.d / Math.max(20, d)));
  }
});
const camEnd = (e) => { camTouches.delete(e.pointerId); if (camTouches.size < 2) pinchStart = null; };
renderer.domElement.addEventListener('pointerup', camEnd);
renderer.domElement.addEventListener('pointercancel', camEnd);
renderer.domElement.addEventListener('wheel', (e) => { camZoom = Math.max(ZMIN, Math.min(ZMAX, camZoom * (e.deltaY > 0 ? 1.1 : 0.9))); }, { passive: true });
const camRight = new THREE.Vector3(), camFwd = new THREE.Vector3(), camOffset = new THREE.Vector3();
function updateCamVectors() {
  camFwd.set(-Math.sin(camYaw), 0, -Math.cos(camYaw));
  camRight.set(Math.cos(camYaw), 0, -Math.sin(camYaw));
  // yaklaştıkça kamera alçalır: yakında karakteri omuz hizasından, uzakta yukarıdan görürsün
  const h = CAM_H * Math.pow(camZoom, 1.45);
  camOffset.set(Math.sin(camYaw) * CAM_D * camZoom, h, Math.cos(camYaw) * CAM_D * camZoom);
}


// ---------- ağ ----------
let socket = null;
let lastSent = 0, lastMoving = false, lastAttackSent = 0;
let myClass = 'savasci', mySkin = null, amDead = false;
const CLASS_RANGE = () => (CLASSES[myClass] && CLASSES[myClass].range) || ATTACK_RANGE;
const CLASS_SPEED = () => inv.speed || (CLASSES[myClass] && CLASSES[myClass].speed) || 1;

let lastRodKey = 0;
function attack() {
  const me = players[myId]; if (!me || !socket || amDead) return;
  if (rodMode()) { if (!lastRodKey || performance.now() - lastRodKey > 400) { lastRodKey = performance.now(); fishAction(); } return; }
  const now = performance.now();
  if (now - lastAttackSent < (inv.atkCd || ((myClass === 'ninja' || myClass === 'elf') ? 400 : 480)) + 20) return;
  lastAttackSent = now;
  // en yakın hedefe dön (yaratık ya da taş)
  let best = null, bestD = CLASS_RANGE() + 1.5;
  const pos = me.group.position;
  for (const m of Object.values(mobs)) {
    const p = m.v.root.position, d = Math.hypot(p.x - pos.x, p.z - pos.z);
    if (d < bestD) { best = p; bestD = d; }
  }
  for (const s of Object.values(stones)) {
    const d = Math.hypot(s.x - pos.x, s.z - pos.z);
    if (d < bestD) { best = { x: s.x, z: s.z }; bestD = d; }
  }
  for (const foe of foesList()) { const fp = foe.group.position, d = Math.hypot(fp.x - pos.x, fp.z - pos.z); if (d < bestD) { best = fp; bestD = d; } }
  if (best) me.ry = Math.atan2(best.x - pos.x, best.z - pos.z) + FACE_OFFSET;
  savasta(players[myId]);   // kılıç, vuruş gelmeden çekilmeye başlar
  socket.emit('attack');
}
// beceri kullan: önce en yakın hedefe dön
function useSkill(key) {
  const me = players[myId]; if (!me || !socket || amDead) return;
  const sk = mySkills().find((x) => x.key === key); if (!sk) return;
  const lv = skillState.levels[key] || 0;
  if (!lv) { toast(myLevel < skillState.unlock ? `Beceriler ${skillState.unlock}. seviyede açılır.` : 'Bu beceriyi önce beceri penceresinden öğren.'); return; }
  const c = skillCdUntil[key];
  if (c && c.until > performance.now()) return;
  if (isSanat(sk) && me.move && me.move.t < me.move.spec.dur * 0.6) return;   // önceki hareket yarım kesilmesin
  const pos = me.group.position;
  if (sk.target !== 'self' && sk.target !== 'heal') {
    let best = null, bestD = (sk.target === 'dash' ? (sk.dist || 0) + (sk.radius || 3) : (sk.range || sk.radius || 6)) + 1.5;
    for (const m of Object.values(mobs)) {
      if (!(m.hp > 0)) continue;
      const p = m.v.root.position, d = Math.hypot(p.x - pos.x, p.z - pos.z) - ((m.def && (m.def.boss ? Math.min(1.0, m.def.hitR || 1.0) : (m.def.hitR || m.def.scale * 0.6))) || 0.6);
      if (d < bestD) { best = p; bestD = d; }
    }
    for (const st of Object.values(stones)) { const d = Math.hypot(st.x - pos.x, st.z - pos.z) - 1.2; if (d < bestD) { best = st; bestD = d; } }
    for (const foe of foesList()) { const fp = foe.group.position, d = Math.hypot(fp.x - pos.x, fp.z - pos.z); if (d < bestD) { best = fp; bestD = d; } }
    if (!best) { toast('Hedef yok.'); return; }   // Metin2 gibi: hedefsiz beceri çıkmaz
    me.ry = Math.atan2(best.x - pos.x, best.z - pos.z) + FACE_OFFSET;
  }
  savasta(me);
  socket.emit('skill', { key, f: me.ry - FACE_OFFSET });
  if (me.mounted && me.horse && me.horse.mountPlay) me.horse.mountPlay(Math.random() < 0.5 ? 'fire' : 'roar');
}

// ---------- dünya boss'u: büyük saldırı uyarısı ----------
// yerde kırmızı daire dolar; dolunca ateş patlar (dairenin dışına kaçan kurtulur)
function teleDisc(x, z, r, delay, onDone, col) {
  const g = new THREE.Group(); g.position.set(x, 0.08, z);
  const edge = new THREE.Mesh(new THREE.RingGeometry(r - 0.18, r, 48), new THREE.MeshBasicMaterial({ color: col || '#ff3a1a', transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }));
  const fill = new THREE.Mesh(new THREE.CircleGeometry(r, 48), new THREE.MeshBasicMaterial({ color: col || '#ff2a0a', transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }));
  edge.rotation.x = fill.rotation.x = -Math.PI / 2;
  g.add(fill, edge); scene.add(g);
  const dur = delay / 1000;
  effects.push({ m: g, t: 0, dur, update(k) { const s = Math.max(0.02, k); fill.scale.set(s, s, s); fill.material.opacity = 0.18 + k * 0.25; edge.material.opacity = 0.6 + 0.4 * Math.sin(k * 30); if (k >= 1 && onDone) { onDone(); onDone = null; } } });
}
let rootedUntil = 0;   // Treant sarmaşığı: bu ana kadar yürüyemezsin (sunucu da hareketi reddeder)
function teleLine(x, z, dx, dz, len, w, delay) {
  const g = new THREE.Group(); g.position.set(x, 0.09, z); g.rotation.y = Math.atan2(dx, dz);
  const fill = new THREE.Mesh(new THREE.PlaneGeometry(w, len), new THREE.MeshBasicMaterial({ color: '#7a3a1a', transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide }));
  fill.rotation.x = -Math.PI / 2; fill.position.z = len / 2;
  const grow = new THREE.Mesh(new THREE.PlaneGeometry(w, len), new THREE.MeshBasicMaterial({ color: '#ff3a1a', transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide }));
  grow.rotation.x = -Math.PI / 2; grow.geometry.translate(0, len / 2, 0); grow.position.z = 0;   // dolgu uzunluğu boyunca büyür
  g.add(fill, grow); scene.add(g);
  effects.push({ m: g, t: 0, dur: delay / 1000, update(k) { grow.scale.y = Math.max(0.02, k); grow.material.opacity = 0.25 + 0.3 * Math.abs(Math.sin(k * 24)); } });
}
function teleRing(x, z, r, delay, color = '#ff8a3a') {
  const m = new THREE.Mesh(new THREE.RingGeometry(r - 0.12, r, 56), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, 0.1, z); scene.add(m);
  effects.push({ m, t: 0, dur: delay / 1000, update(k) { m.material.opacity = 0.25 + 0.4 * Math.abs(Math.sin(k * 20)); } });
}
// toprak/ağaç dikeni: yerden fırlar, kısa süre durur, geri iner
function spikeFx(x, z, h, rad, color, dur, tx = 0, tz = 0, delayS = 0) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 6), new THREE.MeshLambertMaterial({ color }));
  const gy = groundH(x, z); m.position.set(x, gy - h, z); m.rotation.set(tz, 0, -tx); scene.add(m);
  effects.push({ m, t: -delayS, dur: dur + delayS, update(k) { const u = Math.max(0, (k * (dur + delayS) - delayS) / dur); const e = u < 0.18 ? u / 0.18 : u > 0.75 ? 1 - (u - 0.75) / 0.25 : 1; m.position.y = gy - h * 0.5 + h * 0.5 * e - h * 0.05; m.visible = u > 0; } });
}
function treantRoots(x0, z0, dx, dz, len, w) {
  const n = Math.min(14, Math.ceil(len / 1.5));
  for (let i = 1; i <= n; i++) {
    const d = i / n * len, side = (Math.random() - 0.5) * w * 0.5;
    spikeFx(x0 + dx * d - dz * side, z0 + dz * d + dx * side, 2.6 + Math.random() * 1.4, 0.5 + Math.random() * 0.25, '#4e3320', 1.1, (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4, i * 0.045);
  }
  fx.camShake(0.35, 0.4, x0 + dx * len / 2, z0 + dz * len / 2);
}
function treantVines(x, z, r, durMs = 1400) {
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; spikeFx(x + Math.cos(a) * r * 0.7, z + Math.sin(a) * r * 0.7, 2.2 + Math.random(), 0.22, '#3f8a2a', durMs / 1000 + 0.2, -Math.cos(a) * 0.35, -Math.sin(a) * 0.35, i * 0.03); }
}
// Treant yeteneği: yerde uyarı + gövde animasyonu (treantAnimate) + zamanı gelince efekt/ses. Hasarı sunucu verir.
// Treant çift yumruk: iki kol başın üstüne kalkar, aynı anda yere iner. Efektler yumrukların YERE DEĞDİĞİ ölçülen noktada,
// projedeki mevcut efektlerle (CobaltVFX sayfaları, combat_vfx.glb, vuruş sprite'ı) tam darbe anında başlar.
function treantDoublePunch(c, m, pos, fire) {
  for (const n of ['explosionsim', 'shockwave', 'shockrings', 'smoke', 'burst', 'sparkles', 'flames']) fx.sheetReady(n);   // windup sırasında yüklenir
  fx.vfxGeo('SpikeBurst');
  if (!c.noTele) { teleDisc(c.x, c.z, c.r, c.delay, null); teleRing(c.x, c.z, c.r2, c.delay, fire ? '#ff8a3a' : '#b0c060'); }
  setTimeout(() => {
    let pts = m && m.v.treantFists ? m.v.treantFists() : null;
    if (!pts && m) {   // iskeletli modeller (Golem): el kemiklerinin dünya konumu
      const hs = []; m.v.root.updateMatrixWorld(true); m.v.root.traverse((o) => { if (o.isBone && /^hand[LR]$/.test(o.name)) hs.push(o); });
      if (hs.length) pts = hs.map((b) => { b.getWorldPosition(_wv); return { x: _wv.x, z: _wv.z }; });
    }
    if (!pts || !pts.length || !pts.every((q) => isFinite(q.x))) pts = [{ x: c.x - Math.cos(m ? m.v.root.rotation.y : 0) * c.r * 0.35, z: c.z + Math.sin(m ? m.v.root.rotation.y : 0) * c.r * 0.35 }, { x: c.x + Math.cos(m ? m.v.root.rotation.y : 0) * c.r * 0.35, z: c.z - Math.sin(m ? m.v.root.rotation.y : 0) * c.r * 0.35 }];
    const cx = pts.reduce((a, q) => a + q.x, 0) / pts.length, cz = pts.reduce((a, q) => a + q.z, 0) / pts.length;
    for (const q of pts) {
      const gy = groundH(q.x, q.z);
      fx.sheetFx('explosionsim', q.x, gy + 1.2, q.z, fire ? '#ffa850' : '#ffd9a0', 7.5, 0.85, { anim: true, grow: 0.4 });
      if (fire) fx.sheetFx('flames', q.x, gy + 0.9, q.z, '#ff7a2a', 6, 0.8, { rise: 1.4 }); else fx.sheetFx('burst', q.x, gy + 1.0, q.z, '#9dff7a', 6.5, 0.6, { spin: 0.8 });
      fx.sheetFx('smoke', q.x, gy + 0.8, q.z, fire ? '#5a4a40' : '#8a7a5a', 8, 1.2, { rise: 1.6 });
      fx.sheetFx('sparkles', q.x, gy + 1.0, q.z, fire ? '#ffd080' : '#d8ffb0', 5, 0.7, { rise: 1.0 });
      fx.spriteAnim('hit', { x: q.x, z: q.z }, 4, 0.5, { y: gy + 1.0 });
      fx.meshFx('SpikeBurst', q.x, gy + 0.05, q.z, fire ? '#ff6a2a' : '#6a4a2a', 3, 0.6);
    }
    fx.sheetFx('shockrings', cx, groundH(cx, cz) + 0.1, cz, fire ? '#ff9a4a' : '#d8c090', c.r * 2, 0.7, { flat: true, spin: 1.2 });
    fx.sheetFx('shockwave', cx, groundH(cx, cz) + 0.12, cz, fire ? '#ff7a2a' : '#b89a62', c.r2 * 2, 0.85, { flat: true, spin: 1.0 });
    fx.meshFx('ShockwaveRing', cx, groundH(cx, cz) + 0.12, cz, fire ? '#ffb060' : '#d8c090', c.r2, 0.75);
    if (fire) fx.flash(cx, 1.5, cz, '#ffa050', 160, 0.5);
    fx.camShake(1.0, 0.55, cx, cz); sfx.hit('stone', true, { x: cx, z: cz });
  }, c.delay);
}
// yerel oyuncuyu hedef noktaya yumuşakça kaydırır (geri savrulma); hop: sıçrama yüksekliği
function slideMe(x, z, D, hop) {
  const me = players[myId]; if (!me || !isFinite(x)) return;
  const x0 = me.group.position.x, z0 = me.group.position.z, t0 = performance.now();
  const step = () => { const k = Math.min(1, (performance.now() - t0) / D), e = 1 - Math.pow(1 - k, 3); me.group.position.x = x0 + (x - x0) * e; me.group.position.z = z0 + (z - z0) * e; me.group.position.y = Math.sin(k * Math.PI) * hop + (hasGround() ? groundH(me.group.position.x, me.group.position.z) : 0); if (k < 1) requestAnimationFrame(step); };
  step();
}
// boss darbesini hissettir: kırmızı ekran kenarı + sert kamera sarsıntısı + geri sarsılma
let _hurtEl = null;
function hurtFlash(power) {
  if (!_hurtEl) { _hurtEl = document.createElement('div'); _hurtEl.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:40;opacity:0;background:radial-gradient(ellipse at center, rgba(0,0,0,0) 38%, rgba(200,10,10,.75) 100%)'; document.body.appendChild(_hurtEl); }
  _hurtEl.animate([{ opacity: Math.min(1, 0.55 + power * 0.4) }, { opacity: 0 }], { duration: 420 + power * 200, easing: 'ease-out' });
}
function bossHitFeel(m, p, target, noSlide) {
  const mp = m.v.root.position, pp = p.group.position, dx = pp.x - mp.x, dz = pp.z - mp.z, d = Math.hypot(dx, dz) || 1;
  fx.hitSpark({ x: pp.x, y: 1.2, z: pp.z }, true, 'blade');
  fx.shockwave(pp.x, pp.z, 2.6, '#ff9a6a', 0.35);
  if (target === myId) {
    shake.amp = Math.max(shake.t > 0 ? shake.amp : 0, 1.1); shake.t = shake.dur = 0.5;
    hurtFlash(1); if (!noSlide) slideMe(pp.x + dx / d * 1.25, pp.z + dz / d * 1.25, 260, 0.22);
    if (navigator.vibrate) { try { navigator.vibrate(40); } catch (e) { /* yoksay */ } }
  }
}
// gerçek kemik zincirli vuruş: omuz-kol-el IK ile yukarı kalkar, yere iner; efekt elin değdiği anda ve el konumunda çıkar
function slamStrike(c, m, pos) {
  const col = c.th === 'dark' ? '#8a4aff' : c.th === 'wood' ? '#c8782a' : '#ff5a2a';
  teleDisc(c.x, c.z, c.r, c.delay, null); teleRing(c.x, c.z, c.r2, c.delay, c.th === 'dark' ? '#b08aff' : '#ff8a4a');
  const dra = m.def.style && m.def.style.model === 'dragona';   // Dragona: SOL elle sert vurur + ağzından zehir fırlatır
  const rig = makeSlamRig(m.v.root, dra) || makeSlamRig(m.v.root), sc = Math.min(1.7, Math.max(0.8, ((rig.L1 + rig.L2) || 2.5) / 2.6)) * (dra ? 1.3 : 1);
  const mv = c.mv || 'down', pc = dra ? '#6aff3a' : col;
  m.slam = { t0: performance.now(), D: c.delay, gx: c.x, gz: c.z, hit: false, mode: mv, left: dra && !!makeSlamRig(m.v.root, true), hard: dra && mv === 'down', onHit: (x, z) => {
    if (mv === 'sweep') { fx.shockwave(x, z, 3.2, pc, 0.7); fx.shockwave(c.x, c.z, c.r, pc, 0.5); fx.camShake(0.8, 0.4, x, z); sfx.hit('stone', true, { x, z }); }   // gövde dönüşüyle savrulan yumruk: yatay şok
    else if (mv === 'stomp') { fx.groundSlam(x, z, pc, c.r, 1.7); fx.shockwave(c.x, c.z, c.r2, pc, 0.8); fx.camShake(1.2, 0.55, c.x, c.z); sfx.hit('stone', true, { x, z }); }   // ayak basma: boss çevresinden dışa şok dalgası
    else { fx.handSlam(x, z, sc * (mv === 'double' ? 1.25 : 1), pc); if (mv === 'double') fx.handSlam(c.x, c.z, sc * 0.9, pc); fx.camShake(mv === 'double' ? 1.2 : dra ? 1.1 : 0.8, 0.5, x, z); sfx.hit('stone', true, { x, z }); }
    if (dra) poisonCloud(c.x, c.z, c.r);
  } };
  if (dra) setTimeout(() => { if (mobs[m.id]) poisonSpit(m, c.x, c.z, 330); }, Math.max(0, c.delay - 200));
}
function treantCastFx(c) {
  const m = mobs[c.id]; if (m) m.tr = { kind: c.kind, t0: performance.now(), D: c.delay };
  const pos = m ? m.v.root.position : { x: c.x, z: c.z };
  const sm = m && m.def && m.def.style && m.def.style.model;
  if (c.yalniz) {   // Boss Vadisi girişinin beş bossu: yalnız kendi vuruş animasyonu; inişte küçük toz ve ses
    setTimeout(() => { const q = mobs[c.id]; if (q) q.atkT = 1.0; }, Math.max(0, c.delay - ({ kurt_lord: 380, kaya_golem: 590, soytari_orumcek: 520 }[sm] || 560)));
    setTimeout(() => { if (!mobs[c.id]) return; fx.smokePuff(c.x, c.z, '#6a5a4a', 8); fx.camShake(0.3, 0.2, c.x, c.z); sfx.hit('stone', true, { x: c.x, z: c.z }); }, c.delay); return;
  }
  if (c.kind === 'punch' && m && !m.v.treantFists && !(m.def.style && m.def.style.fireSlam) && sm !== 'orumcek' && sm !== 'mantar' && sm !== 'zumrut_orumcek' && sm !== 'kurt_orumcek' && sm !== 'fildisi_tarantula' && sm !== 'ates_akrebi' && sm !== 'dev_domuz' && (makeSlamRig(m.v.root) || makeSlamRig(m.v.root, true))) { slamStrike(c, m, pos); return; }
  if ((sm === 'mantar' || sm === 'zumrut_orumcek' || sm === 'kurt_orumcek' || sm === 'fildisi_tarantula') && c.th === 'poison') { poisonCast(c, m, pos); return; }
  if (sm === 'dragona' && c.kind !== 'punch') { poisonCast(c, m, pos); return; }   // Dragona: yumruk eliyle, diğer yetenekler ağzından zehir
  if (sm === 'orumcek' && c.kind === 'punch') { clawStrike(c, m, pos); return; }
  if (c.kind === 'punch' && (sm === 'ates_akrebi' || sm === 'dev_domuz')) {   // Ateş Akrebi kuyruğuyla/kıskacıyla, Dev Domuz dişiyle/ön ayaklarıyla vurur; darbe klipte yere indiği anda iner
    const ak = sm === 'ates_akrebi';
    setTimeout(() => { if (mobs[c.id]) m.atkT = 1.0; }, Math.max(0, c.delay - 560));
    teleDisc(c.x, c.z, c.r, c.delay, () => { if (ak) fx.golemFireSlam(c.x, c.z, 1.3); else { fx.groundSlam(c.x, c.z, '#8a6a4a', c.r, 1.5); fx.shockwave(c.x, c.z, c.r2, '#d8b48a', 0.7); fx.camShake(0.8, 0.45, c.x, c.z); } sfx.hit('stone', true, { x: c.x, z: c.z }); });
    teleRing(c.x, c.z, c.r2, c.delay, ak ? '#ff8a4a' : '#d8b48a'); return;
  }
  const th = c.th === 'claw' ? 'fire' : (c.th || 'wood');
  const colA = th === 'fire' ? '#ff6a2a' : th === 'dark' ? '#8a4aff' : '#ff8a3a';
  if (c.kind === 'punch') {
    if (th === 'wood') { treantDoublePunch(c, m, pos, false); return; }
    if (th === 'fire') {   // ateşli boss'lar (Golem, Magma...): aynı çift yumruk, ateş renkleriyle
      if (m && m.v.treantFists) { /* kolsuz/kollu Treant tipi model: gövde animasyonu treantAnimate'te */ }
      else if (m && m.def.style && m.def.style.fireSlam) setTimeout(() => { if (mobs[m.id]) { m.atkT = 1.0; m.fs = true; } }, Math.max(0, c.delay - 680));   // golem kolları: 680 ms'de yere iner
      treantDoublePunch(c, m, pos, true); return;
    }
    teleDisc(c.x, c.z, c.r, c.delay, () => { th === 'fire' ? fx.golemFireSlam(c.x, c.z, 1.5) : th === 'dark' ? (fx.groundSlam(c.x, c.z, '#7a3aff', c.r, 1.6), fx.shockwave(c.x, c.z, c.r2, '#b08aff', 0.8), fx.camShake(0.8, 0.5, c.x, c.z)) : fx.treantSlam(c.x, c.z, c.r, c.r2); sfx.hit('stone', true, { x: c.x, z: c.z }); });
    teleRing(c.x, c.z, c.r2, c.delay, '#b0c060');
  } else if (c.kind === 'root' || c.kind === 'dash') {
    teleLine(c.x, c.z, c.dx, c.dz, c.len, c.w, c.delay);
    setTimeout(() => {
      if (c.kind === 'dash') { for (let i = 1; i <= 6; i++) { const d = i / 6 * c.len; fx.shockwave(c.x + c.dx * d, c.z + c.dz * d, 2.6, '#a07aff', 0.5); } fx.camShake(0.5, 0.35, c.x + c.dx * c.len, c.z + c.dz * c.len); }
      else if (th === 'fire') { const n = 8; for (let i = 1; i <= n; i++) { const d = i / n * c.len; fx.later(() => { fx.fireColumn(c.x + c.dx * d, c.z + c.dz * d, 1.1, 0.35, 4.5, 1.1, { grow: 0.2 }); if (i % 2) fx.flash(c.x + c.dx * d, 1.4, c.z + c.dz * d, '#ffa050', 90, 0.4); }, i * 45); } fx.camShake(0.4, 0.4, c.x + c.dx * c.len / 2, c.z + c.dz * c.len / 2); }
      else treantRoots(c.x, c.z, c.dx, c.dz, c.len, c.w);
      sfx.hit('stone', false, pos);
    }, c.kind === 'dash' ? Math.max(0, c.delay - 80) : c.delay);
  } else if (c.kind === 'vine') {
    for (const [x, z] of c.spots) { teleDisc(x, z, c.r, c.delay, () => {
      if (th === 'fire') { fx.fireColumn(x, z, c.r * 0.55, 0.5, 6, 1.4, { grow: 0.2 }); fx.shockwave(x, z, c.r, '#ff8a3a', 0.5); fx.flash(x, 1.6, z, '#ffa050', 130, 0.5); }
      else if (th === 'dark') { fx.fireColumn(x, z, c.r * 0.5, 0.4, 5, 1.2, { grow: 0.2 }); fx.shockwave(x, z, c.r, '#9a6aff', 0.5); fx.flash(x, 1.6, z, '#a070ff', 130, 0.5); }
      else treantVines(x, z, c.r, 1500);
      sfx.hit('stone', false, { x, z }); }); }
  } else {
    teleDisc(c.x, c.z, c.r, c.delay, () => { th === 'wood' ? fx.treantBurst(c.x, c.z, c.r) : (fx.shockwave(c.x, c.z, c.r, colA, 0.8), fx.shockwave(c.x, c.z, c.r * 0.7, '#ffffff', 0.6), fx.blastDome(c.x, c.z, c.r * 0.5, colA), fx.camShake(1.0, 0.7, c.x, c.z), fx.flash(c.x, 3, c.z, colA, 220, 0.6)); sfx.dragonRoar({ x: c.x, z: c.z }); });
    sfx.hit('stone', false, pos);
  }
}
const _easeO = (u) => 1 - (1 - u) * (1 - u);
// ---- Mantar Muhafızı: ağzından yeşil zehir ----
const POISON = ['#7dff3a', '#9aff5a', '#4fe02a'];
function poisonCloud(x, z, r, n = 36) {
  fx.shockwave(x, z, r, '#7dff3a', 0.9); fx.shockwave(x, z, r * 0.6, '#c8ff8a', 0.6); fx.flash(x, 1.2, z, '#7dff3a', 200, 0.6);
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * r;
    fx.emit(x + Math.cos(a) * d, 0.2, z + Math.sin(a) * d, { vx: (Math.random() - 0.5) * 0.6, vy: 0.5 + Math.random() * 1.3, vz: (Math.random() - 0.5) * 0.6, color: POISON[i % 3], size: 0.5 + Math.random() * 0.6, life: 0.9 + Math.random() * 0.9, grow: 1.2 }); }
}
const _mouthV = new THREE.Vector3();
function mouthPos(m) {
  let b = null; m.v.root.traverse((o) => { if (!b && o.isBone && /^(mixamorigHead|Bip001[-_ ]?Head)$/i.test(o.name)) b = o; });
  m.v.root.updateMatrixWorld(true);
  if (!b && m.def && m.def.style && /^((zumrut|kurt)_orumcek|fildisi_tarantula)$/.test(m.def.style.model)) m.v.root.traverse((o) => { if (!b && o.isBone && /^FangL/.test(o.name)) b = o; });   // örümcek: zehir dişlerinden çıkar
  if (b) { b.getWorldPosition(_mouthV); if (/^Bip001/i.test(b.name)) { _mouthV.x += Math.sin(m.v.root.rotation.y) * 0.45; _mouthV.z += Math.cos(m.v.root.rotation.y) * 0.45; } return { x: _mouthV.x, y: _mouthV.y - groundH(_mouthV.x, _mouthV.z), z: _mouthV.z }; }
  return { x: m.v.root.position.x, y: (m.height || 2) * 0.75, z: m.v.root.position.z };
}
function poisonSpit(m, tx, tz, ms) {
  const o = mouthPos(m), N = 16;
  for (let i = 0; i < N; i++) fx.later(() => {
    const k = i / (N - 1), y = o.y * (1 - k) + 0.3 * k + Math.sin(k * Math.PI) * 0.9;
    for (let q = 0; q < 3; q++) fx.emit(o.x + (tx - o.x) * k + (Math.random() - 0.5) * 0.25, y, o.z + (tz - o.z) * k + (Math.random() - 0.5) * 0.25, { vx: (Math.random() - 0.5) * 0.5, vy: Math.random() * 0.4, vz: (Math.random() - 0.5) * 0.5, color: POISON[q % 3], size: 0.3 + Math.random() * 0.3, life: 0.5 + Math.random() * 0.3, grow: 0.8 });
  }, i * (ms / N));
}
function poisonCast(c, m, pos) {
  const G = '#5cff2a', D = c.delay, k = c.kind;
  const spitAt = (x, z) => { setTimeout(() => { if (mobs[m.id]) m.atkT = 0.4; }, Math.max(0, D - 650)); setTimeout(() => { if (mobs[m.id]) poisonSpit(m, x, z, 330); }, Math.max(0, D - 380)); };
  if (k === 'punch') { spitAt(c.x, c.z); teleDisc(c.x, c.z, c.r, D, () => { poisonCloud(c.x, c.z, c.r); fx.camShake(0.4, 0.3, c.x, c.z); sfx.hit('stone', false, { x: c.x, z: c.z }); }, G); teleRing(c.x, c.z, c.r2, D, '#7dff3a'); }
  else if (k === 'vine') { c.spots.forEach(([x, z], i) => { setTimeout(() => { if (mobs[m.id]) { m.atkT = 0.4; poisonSpit(m, x, z, 330); } }, Math.max(0, D - 380 + i * 60)); teleDisc(x, z, c.r, D, () => { poisonCloud(x, z, c.r, 24); sfx.hit('stone', false, { x, z }); }, G); }); }
  else if (k === 'root' || k === 'dash') { teleLine(c.x, c.z, c.dx, c.dz, c.len, c.w, D); spitAt(c.x + c.dx * c.len * 0.6, c.z + c.dz * c.len * 0.6);
    setTimeout(() => { for (let i = 1; i <= 8; i++) fx.later(() => poisonCloud(c.x + c.dx * i / 8 * c.len, c.z + c.dz * i / 8 * c.len, c.w * 0.7, 8), i * 50); sfx.hit('stone', false, pos); }, D); }
  else { setTimeout(() => { if (mobs[m.id]) m.atkT = 0.4; }, Math.max(0, D - 500)); teleDisc(c.x, c.z, c.r, D, () => { poisonCloud(c.x, c.z, c.r, 90); fx.blastDome(c.x, c.z, c.r * 0.5, '#7dff3a'); fx.camShake(0.9, 0.6, c.x, c.z); sfx.dragonRoar({ x: c.x, z: c.z }); }, G); }
}
// ---- Şeytani Örümcek: iki kıskaç başın üstüne kalkar, sertçe iner ----
function clawStrike(c, m, pos) {
  m.claw = { t0: performance.now(), D: c.delay };
  teleDisc(c.x, c.z, c.r, c.delay, () => { fx.groundSlam(c.x, c.z, '#ff4d3d', c.r, 1.6); fx.shockwave(c.x, c.z, c.r2, '#ff9a7a', 0.8); fx.camShake(0.8, 0.5, c.x, c.z); sfx.hit('stone', true, { x: c.x, z: c.z }); });
  teleRing(c.x, c.z, c.r2, c.delay, '#ff6a4a');
}
function clawAnimate(m) {
  const cl = m.claw; if (!cl) return;
  const t = performance.now() - cl.t0;
  if (t > cl.D + 500) { m.claw = null; return; }
  if (!m.clawBones) { m.clawBones = []; m.v.root.traverse((o) => { if (o.isBone && /^arm_[LR]_biped[12]$/.test(o.name)) m.clawBones.push(o); }); }
  const slamAt = cl.D - 130, up = slamAt * 0.65, ease = (u) => 1 - (1 - u) * (1 - u);
  let a1;   // biped1: omuz (X: + kaldırır, - indirir), biped2: dirsek kıvrımı
  if (t < slamAt) a1 = 1.1 * ease(Math.min(1, t / up)); else if (t < cl.D + 150) a1 = -0.55; else a1 = -0.55 * (1 - Math.min(1, (t - cl.D - 150) / 350));
  for (const b of m.clawBones) { if (/biped1$/.test(b.name)) { b.rotateX(a1); b.rotateY((b.name[4] === 'L' ? 1 : -1) * (t < slamAt ? 0.25 : -0.3) * Math.abs(a1)); } }
  m.v.root.position.y -= t > slamAt && t < cl.D + 250 ? 0.18 : 0;   // çarpmada gövde çöker
}
function treantAnimate(m) {
  const c = m.v.treant, tr = m.tr, now = performance.now();
  c.rage += ((m.rage ? 1 : 0) - c.rage) * 0.08;
  let lean = 0, aA = 0, aB = 0, zA = 0, zB = 0, glow = 0, shake = 0, speed = 8;
  if (tr) {
    const u = (now - tr.t0) / tr.D;
    if (u > 1.5 || (tr.kind === 'enrage' && u > 1)) m.tr = null;
    else if (tr.kind === 'punch') {
      // iki kol birlikte: başın üstüne kalkar (yavaş, hafif titreyerek), son 130 ms'de yere çok sert iner; temas anı = tr.D
      const t = now - tr.t0, slamAt = tr.D - 130, up = slamAt * 0.62;
      if (t < slamAt) { const e = _easeO(Math.min(1, t / up)); lean = (c.noArms ? -0.35 : -0.25) * e; aA = aB = -2.85 * e; speed = 7; shake = t > up ? 0.5 : 0; }
      else { lean = c.noArms ? 0.55 : 0.8; aA = aB = -0.2; speed = 38; shake = 0; }
    } else if (tr.kind === 'root') {
      const e = _easeO(Math.min(1, u / 0.8)); lean = 0.28 * e; aA = aB = -0.45 * e; zA = -0.15 * e; zB = 0.15 * e; shake = u > 0.5 ? 0.6 : 0; speed = 7;
    } else if (tr.kind === 'dash') {
      lean = u < 0.8 ? 0.18 * _easeO(u / 0.8) : -0.12; shake = u < 0.8 ? 0.7 : 0; speed = u < 0.8 ? 6 : 24;
    } else if (tr.kind === 'vine') {
      const e = _easeO(Math.min(1, u / 0.7)); aA = aB = -1.5 * e; zA = -0.35 * e; zB = 0.35 * e; lean = -0.1 * e; speed = 7;
    } else if (tr.kind === 'burst') {
      glow = Math.min(1, u * 1.1); shake = 0.5 + u; aA = aB = -0.9 * Math.min(1, u / 0.6); lean = -0.12 * u; speed = 7;
      if (u > 0.97) { glow = 1; zA = -1.0; zB = 1.0; aA = aB = -0.6; speed = 26; }
    } else if (tr.kind === 'enrage') { const e = Math.min(1, u * 3); aA = aB = -2.0 * e; lean = -0.3 * e; shake = 1; zA = -0.5; zB = 0.5; glow = 0; speed = 8; }
  }
  c.lean = lean; c.aA = aA; c.aB = aB; c.zA = zA; c.zB = zB; c.glow = glow; c.shake = shake; c.speed = speed;
}
function wbCastFx(c) {
  if (c.kind === 'slam') {
    teleDisc(c.x, c.z, c.r, c.delay, () => { fx.groundSlam(c.x, c.z, '#ff6a2a', c.r, 1.6); sfx.hit('stone', true, { x: c.x, z: c.z }); });
  } else {
    for (const [x, z] of c.spots) teleDisc(x, z, c.r, c.delay, () => { fx.groundSlam(x, z, '#ff8a3a', c.r, 0.7); });
  }
}
// ---------- görsel efektler ----------
const effects = [];
function ringFx(x, z, r, color, dur = 0.5, y = 0.15) {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.6, 1, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, y + groundH(x, z), z);
  scene.add(m);
  effects.push({ m, t: 0, dur, update(k) { const s = 0.3 + k * r; m.scale.set(s, s, s); m.material.opacity = 0.85 * (1 - k); } });
}
function beamFx(x, z, color, dur = 1.2, h = 6) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.2, h, 16, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }));
  const gy = groundH(x, z);
  m.position.set(x, gy + h / 2, z);
  scene.add(m);
  effects.push({ m, t: 0, dur, update(k) { m.material.opacity = 0.5 * (1 - k); m.scale.set(1 + k * 0.4, 0.3 + k, 1 + k * 0.4); m.position.y = gy + h / 2 * (0.3 + k); } });
}
function boltFx(from, to, color, dur = 0.35) {
  const a = new THREE.Vector3(from.x, 1.5 + groundH(from.x, from.z), from.z), b = new THREE.Vector3(to.x, 1.5 + groundH(to.x, to.z), to.z);
  const len = Math.max(0.1, Math.hypot(b.x - a.x, b.z - a.z));
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, len), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 }));
  m.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  m.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
  scene.add(m);
  effects.push({ m, t: 0, dur, update(k) { m.material.opacity = 0.9 * (1 - k); } });
}
function updateEffects(dt) {
  for (let i = effects.length - 1; i >= 0; i--) {
    const e = effects[i];
    e.t += dt;
    const k = Math.min(1, e.t / e.dur);
    e.update(k);
    if (k >= 1) { scene.remove(e.m); e.m.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); effects.splice(i, 1); }
  }
}
function showLevelBanner(level) {
  const el = document.getElementById('levelBanner');
  document.getElementById('lbLv').textContent = level;
  document.getElementById('lbSub').textContent = '+3 durum puanı · Karakter penceresinden dağıt';
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
}
function levelUpFx(p) {
  fx.levelUp(p);
  p.move = { spec: { dur: 0.6, jump: 0.6 }, t: 0, fired: 0 };   // seviye atlayınca sevinçle zıplar
}
function skillDef(key) {
  for (const list of Object.values(SKILLS)) for (const sk of list) if (sk.key === key) return sk;
  return null;
}
function targetPos(id) {
  if (mobs[id]) return mobs[id].v.root.position;
  if (stones[id]) return stones[id];
  if (players[id]) return players[id].group.position;
  return null;
}
let alertBox = (msg) => toast(msg);

function clearWorld() {
  for (const id of Object.keys(players)) removePlayer(id);
  for (const id of Object.keys(mobs)) removeMob(id);
  for (const c of corpses) scene.remove(c.root);
  corpses.length = 0;
  for (const d of stoneDeaths) d.dispose();
  stoneDeaths.length = 0;
  for (const id of Object.keys(stones)) removeStone(id);
  for (const id of Object.keys(drops)) removeDrop(id);
  for (const p of mapInfo.portals) if (p.label) p.label.el.remove();
  if (kaleLabel) { kaleLabel.el.remove(); kaleLabel = null; }
  for (const id of Object.keys(stallObjs)) removeStall(id);
  pendingPick.clear();
  fx.clearFx();
}
let chickens = null;
function enterMap(data) {
  clearWorld();
  currentMap = MAPS[data.map];
  mapInfo = loadMap(scene, currentMap);
  if (chickens) { chickens.dispose(); chickens = null; }
  if (currentMap.village && currentMap.theme === 'village_winter') chickens = spawnChickens(scene, 3);
  if (ambient) { ambient.dispose(); ambient = null; }
  try { ambient = buildAmbient(scene, currentMap, themeOf(currentMap)); } catch (e) { console.warn('ambiyans', e); }
  // Crimson Dragon arenası: uzak kale için derin görüş, kızıl atmosfer ışığı
  { const arena = currentMap.theme === 'crimson_arena', dng = currentMap.theme === 'dungeon';
    camera.far = arena ? 520 : Math.max(220, horizonFar()); camera.updateProjectionMatrix(); renderer.toneMappingExposure = 1.0;
    hemi.color.set(arena ? '#ff9a7a' : dng ? '#8a7aa0' : '#dfefff'); hemi.groundColor.set(arena ? '#40100c' : dng ? '#1c1612' : '#4a6a35'); hemi.intensity = arena ? 0.85 : dng ? 1.5 : 0.9;
    sun.color.set(arena ? '#ffb48a' : dng ? '#9a8ac8' : '#fff3dc'); sun.intensity = arena ? 2.2 : dng ? 1.3 : 2.0;
    // Kara Taht: karanlık harita, soğuk ay ışığı ve kızıl alt ışık
    if (currentMap.theme === 'dark_throne') { hemi.color.set('#6a6aa8'); hemi.groundColor.set('#2a0c0c'); hemi.intensity = 0.6; sun.color.set('#9fb0ff'); sun.intensity = 0.95; } }
  // dünya havası: tema başına doğal ışık dengesi (zindan/arena/Kara Taht kendi ışığını korur)
  { const mo = moodFor(currentMap); if (mo && currentMap.theme !== 'dungeon' && currentMap.theme !== 'crimson_arena') {
    hemi.color.set(mo.sky); hemi.groundColor.set(mo.gr); hemi.intensity = mo.hi; sun.color.set(mo.sun); sun.intensity = mo.si; renderer.toneMappingExposure = mo.ex; } }
  nightSaved = null; applyNight();
  // açık renkli gökyüzü (kar, çöl): efektler normal karışımla çizilsin ki renkleri seçilsin
  { const c = scene.background; fx.setBright(c && (0.299 * c.r + 0.587 * c.g + 0.114 * c.b) > 0.62); }
  mapWeatherKind = mapInfo.weather || null;
  setWeather(mapInfo.weather);
  if (kardan) kardan.applyWeather();
  sfx.music(sfx.musicForMap(currentMap.theme, currentMap.id));
  for (const p of mapInfo.portals) {
    const target = MAPS[p.to];
    p.label = makeLabel(`${target.name} · Sv. ${target.minLevel}+`, '#9fd8ff', false);
  }
  kaleLabel = currentMap.zindanGiris ? makeLabel('Karanlık Mağara · Zindana giriş', '#d9b0ff', false) : null; kaleArm = true;
  for (const n of mapInfo.npcs) {
    const npc = createPlayer({ id: 'npc:' + n.kind, name: n.name, cls: 'savasci', x: n.x, z: n.z, ry: 0, level: 0, npc: true,
      look: { weapon: null, armor: n.kind === 'armor' || n.kind === 'dungeon' ? 'armor3' : n.kind === 'weapons' ? 'armor1' : null, helmet: null } });
    npc.ry = FACE_OFFSET; npc.group.rotation.y = FACE_OFFSET; npc.npcKind = n.kind;
    if (NPC_MODELS[n.kind]) {
      dressNpc(npc, n.kind);
      // özel modeller düz +Z'ye bakar: köy meydanına dönük başlasın
      npc.ry = npc.group.rotation.y = Math.atan2(25 - n.x, 25 - n.z);
    }
  }
  for (const p of Object.values(data.players)) { const o = createPlayer(p); if (p.mounted) setMount(o, p.mounted); }
  for (const m of data.mobs) createMob(m);
  for (const s of data.stones) createStone(s);
  for (const d of data.drops) createDrop(d);
  const me = players[myId];
  if (me) {
    me.group.position.set(data.you.x, 0, data.you.z);
    updateCamVectors();
    camera.position.copy(me.group.position).add(camOffset);
  }
  document.getElementById('mapName').textContent = currentMap.name.toLocaleUpperCase('tr-TR');
  document.getElementById('mapSub').textContent = currentMap.village ? 'Köy · güvenli bölge' : `Seviye ${currentMap.minLevel}+ bölgesi`;
  shopEl.classList.remove('open');
  log(`<b>Sistem:</b> ${esc(currentMap.name)} haritasına geldin.`);
}

// giriş ekranı oyun yüklenene kadar bekler
export const ready = Promise.all([modelReady, itemsReady]);
export const modelLoaded = () => !!gltf;

// main.js çağırır: sunucuya bağlanmış soketle oyunu başlatır
export function startGame(sock, opts = {}) {
  socket = sock;
  social.bind(sock);
  if (opts.onKicked) alertBox = opts.onKicked;

  socket.on('welcome', (data) => {
    if (/[?&]market=1/.test(location.search)) setTimeout(() => { try { menuHandlers.mall(); } catch (e) {} }, 1200);
    lobbyMode('off');
    myId = data.id; myClass = data.cls; mySkin = data.skin || null; myName = data.name; myGm = !!data.gm;
    document.getElementById('myname').textContent = data.name;
    document.getElementById('myclass').textContent = (CLASSES[mySkin || myClass] || {}).name || '';
    setStats(data.stats.level, data.stats.exp, data.stats.need);
    myEmpire = data.empire || 0;
    if (!myEmpire && !myGm) setTimeout(() => social.askEmpire(), 1500);
    if (data.guide) setTimeout(() => openGuide(0), 900);     // ilk giriş: başlangıç rehberi
    setTimeout(skillHint, 3500);
    forceDone = false; forceTries = 0; setTimeout(forceStartScreens, 2500);   // boş puan varsa özellik ve beceri ekranını zorla göster
    if (opts.onWelcome) opts.onWelcome();
  });
  // büyük (parçalı) haritada ilk parçalar inene kadar indirme ekranı gösterilir, sonra harita kurulur
  socket.on('mapChange', (data) => {
    const md = MAPS[data.map];
    if (md && md.model && md.model.chunks) ensureMapAssets(md, [data.you ? data.you.x : md.spawn[0], data.you ? data.you.z : md.spawn[1]]).catch((e) => console.warn('Harita indirme', e)).then(() => onMapChange(data));
    else onMapChange(data);
  });
  const onMapChange = (data) => { closeAllWindows(); setTimeout(() => social.refreshWb(), 50); if (MAPS[data.map] && MAPS[data.map].worldBoss) camYaw = Math.PI;   // ejder yuvasında kamera boss'a bakar
  amDead = false; auto.target = null; auto.skip.clear(); if (auto.on && data && MAPS[data.map] && ((MAPS[data.map].safe && !MAPS[data.map].hunt) || MAPS[data.map].war)) setAuto(false); deadEl.classList.remove('open'); setFishState('idle'); enterMap(data); updateToolButtons(); renderSkillbar(); refreshFoes(); if (!(currentMap && currentMap.dungeon)) social.clearDungeon(); };
  socket.on('inv', (data) => { Object.assign(inv, data); renderInv(); if (depotWin.classList.contains('open')) renderDepot(); if (shopKind) renderShop(); renderSmith(); if (trade) renderTrade(); social.refreshGuild(); social.refreshStallWins(); });
  socket.on('upgraded', ({ ok, name, up, stone, evolved }) => { if (evolved && ok) evoBanner(name); smithResult(ok, evolved ? `EVRİM · ${name}` : ok ? (stone ? `BAŞARILI · ${name}` : `BAŞARILI · ${name} +${up}`) : (stone ? 'BAŞARISIZ · taş kırıldı' : `BAŞARISIZ · ${name} +${up}`)); });
  socket.on('pearlResult', ({ ok, text }) => { toast(text); if (ok) { sfx.enchant(); const me = players[myId]; if (me) fx.levelUp(me); } else sfx.hit('stone', false, null); });
  socket.on('socketed', ({ ok }) => { if (ok) sfx.enchant(); else sfx.hit('stone', false, null); });
  // ---------- sohbet, fısıltı, arkadaşlar, düello ----------
  socket.on('whisper', ({ from, to, text }) => {
    const mine = from === myName;
    log(`<b class="wsp">[Fısıltı] ${mine ? 'Sen → ' + esc(to) : esc(from)}:</b> <span class="wsp">${esc(text)}</span>`);
    if (!mine) { toast(`${from}: ${text}`); lastWhisperFrom = from; sfx.click(); }
  });
  socket.on('friends', (list) => { friendList = list; renderFriends(); });
  socket.on('friendAsk', ({ id, name, level }) => askBox(`${name} (Sv. ${level}) seni arkadaş olarak eklemek istiyor.`, (ok) => socket.emit('friendAnswer', { id, ok })));
  socket.on('tradeAsk', ({ name, level }) => askBox(`${name} (Sv. ${level}) seninle ticaret yapmak istiyor.`, (ok) => socket.emit('tradeAnswer', { ok })));
  socket.on('tradeOpen', ({ id, name }) => { trade = { id, name, me: null, them: null }; document.getElementById('tradeInfo').innerHTML = ''; tradeEl.classList.add('open'); sfx.click(); });
  socket.on('tradeState', (st) => { if (!trade) return; trade.me = st.me; trade.them = st.them; renderTrade(); });
  socket.on('tradeClose', ({ done, msg }) => { trade = null; tradeEl.classList.remove('open'); if (msg) toast(msg); if (done) sfx.pickup(true); });
  socket.on('duelAsk', ({ id, name, level }) => askBox(`${name} (Sv. ${level}) seni düelloya davet ediyor!`, (ok) => socket.emit('duelAnswer', { id, ok }), 'Kabul et', 'Reddet', true));
  socket.on('duelStart', ({ a, b, in: sec }) => {
    for (const id of [a, b]) { const p = players[id]; if (p) p.duelWith = id === a ? b : a; }
    if (a === myId || b === myId) {
      duelFoe = a === myId ? b : a;
      markFoe(duelFoe, true);
      let n = sec || 3;
      const tick = () => { if (n > 0) { duelBanner(String(n), ''); n--; setTimeout(tick, 1000); } else duelBanner('DÜELLO!', 'fight'); };
      tick();
    }
  });
  socket.on('duelEnd', ({ a, b, winner }) => {
    for (const id of [a, b]) { const p = players[id]; if (p) p.duelWith = null; }
    if (a === myId || b === myId) {
      markFoe(duelFoe, false); duelFoe = null;
      if (winner) duelBanner(winner === myId ? 'KAZANDIN' : 'KAYBETTİN', winner === myId ? 'win' : 'lose');
    }
  });
  socket.on('hp', ({ hp, max }) => setHp(hp, max));
  socket.on('stats', ({ level, exp, need, up }) => {
    if (players[myId]) { players[myId].level = level; renderRage(); }
    setStats(level, exp, need);
    const me = players[myId];
    if (up && me) { me.level = level; updateLabelText(me); log(`<b>Sistem:</b> Seviye atladın! Artık Sv. ${level}.`); showLevelBanner(level); sfx.levelUp(); }
  });
  socket.on('expGain', (n) => { const me = players[myId]; if (me) floatText(`+${n} TP`, me.group.position.x, 2.6, me.group.position.z, false); });
  socket.on('notice', (t) => toast(t));
  socket.on('events', (list) => {
    const on = !!(list.find((e) => e.key === 'yilbasi') || {}).active;
    if (on !== nightOn) { nightOn = on; try { applyNight(); } catch (e) {} }
    try { sfx.setEventTrack(on ? 'yilbasi' : null); if (currentMap) sfx.music(sfx.musicForMap(currentMap.theme, currentMap.id)); } catch (e) {}
  });
  // havai fişekler kameranın baktığı yönde, uzakta patlar (kamera aşağı baktığı için eskiden ekran dışında kalıyordu); bu sırada kamera biraz yukarı kalkar
  function fwBurst(n) {
    const me = players[myId]; if (!me) return;
    fwUntil = performance.now() + 4500 + n * 600;
    for (let i = 0; i < n; i++) setTimeout(() => { try {
      const m2 = players[myId]; if (!m2) return;
      const d = 26 + Math.random() * 16, l = (Math.random() - 0.5) * 34;
      const fxp = m2.group.position.x + camFwd.x * d + camRight.x * l, fzp = m2.group.position.z + camFwd.z * d + camRight.z * l;
      fx.fireworks(fxp, fzp, undefined, 7 + Math.random() * 5); sfx.firework({ x: fxp, z: fzp });
    } catch (e) {} }, i * 450);
  }
  window.__fwBurst = fwBurst;
  socket.on('fireworks', ({ n }) => {
    const me = players[myId]; if (!me || document.hidden) return;
    const gx = me.group.position.x, gz = me.group.position.z;
    fwBurst(n || 2);
  });
  socket.on('announce', (t) => { toast(t); log(`<b style="color:#ffb347">Duyuru:</b> ${esc(t)}`); });
  socket.on('look', ({ id, look }) => { const p = players[id]; if (p) applyLook(p, look); });
  socket.on('mp', ({ mp, max }) => setMp(mp, max));
  socket.on('skills', (data) => { if (!skillState.hazir) setTimeout(sanatHazirla, 3000); skillState = data; skillState.hazir = true; renderSkillbar(); skillHint(); if (skillwinEl.classList.contains('open')) renderSkillWin(); });
  socket.on('attrs', (a) => { attrs = a; renderChar(); });
  socket.on('pet', (i) => { petInfo = i; if (petWin.classList.contains('open')) renderPet(); });
  socket.on('skillCd', ({ key, until }) => { skillCdUntil[key] = { until: performance.now() + until * 1000, total: until * 1000 }; });
  socket.on('buffs', (list) => { buffList = list; buffAt = performance.now(); renderBuffs(); });
  socket.on('timed', (list) => { timedList = list || {}; timedAt = performance.now(); renderBuffs(); });
  socket.on('autoPot', ({ id }) => { const p = players[id]; if (p && p.id === myId) sfx.potion(); if (p) ringFx(p.group.position.x, p.group.position.z, 1.4, '#ff6a7a', 0.5); });
  socket.on('mall', (d) => { mallData = d; renderMall(); });
  socket.on('depot', (d) => { depotData = d; renderDepot(); depotWin.classList.add('open'); });
  socket.on('mainQuests', (l) => { mainQuests = l || []; social.setMainQuests(mainQuests); if (invEl.classList.contains('open')) renderInv(); });
  socket.on('quests', (q) => {
    const first = !quests.__seen; quests = q; quests.__seen = true;
    if (shopKind === 'stable') renderShop();
    // yeni oyuncu: öğretici (bitmediyse kaldığı adımdan)
    if (first && q.tutorial !== 'done' && myLevel < 15 && !myGm) setTimeout(() => social.startTutorial(Math.max(0, (Number(q.tutorial) || 1) - 1)), 2500);
  });
  socket.on('mount', ({ id, on }) => { const p = players[id]; if (p) setMount(p, on); });
  socket.on('prof', (d) => { profInfo = d; if (profWin.classList.contains('open')) renderProf(); });
  socket.on('wing', (w) => { wingInfo = w; if (wingWin.classList.contains('open')) renderWing(); });
  socket.on('playerTitle', ({ id, title }) => { const p = players[id]; if (p) setTitleTag(p, title); });
  socket.on('ach', (d) => { achInfo = d; if (achWin.classList.contains('open')) renderAch(); });
  socket.on('achDone', () => { sfx.click(); });
  socket.on('playerGuild', ({ id, guild }) => { const p = players[id]; if (p) setGuildTag(p, guild); });
  socket.on('playerEmpire', ({ id, empire }) => { const p = players[id]; if (p) setEmpireTag(p, empire); });
  socket.on('stalls', (list) => { for (const id of Object.keys(stallObjs)) removeStall(id); for (const s of list) addStall(s); });
  socket.on('stallAdd', (s) => { if (!s.n) removeStall(s.id); else addStall(s); });
  socket.on('stallRemove', ({ id }) => removeStall(id));
  socket.on('fishing', ({ id, on }) => { const p = players[id]; if (p) { setRod(p, on); if (id === myId) rodTick = 0; } });
  socket.on('fishWait', () => setFishState('wait'));
  socket.on('fishBite', () => { setFishState('bite'); const me = players[myId]; if (me && me.fishing) me.fishing.bite = true; sfx.fishBite(); if (navigator.vibrate) navigator.vibrate(150); });
  socket.on('enchanted', () => sfx.enchant());
  socket.on('fishEnd', ({ ok, msg, key }) => { setFishState('idle'); rodTick = 0; if (ok && key) showCatch(key); else toast(msg); });
  socket.on('playerHp', ({ id, hp, max }) => { const p = players[id]; if (p && p.label.hp) p.label.hp.style.width = Math.max(0, 100 * hp / max) + '%'; });
  socket.on('skillFx', ({ id, key, targets, x, z, lv }) => {
    const sk = skillDef(key); if (!sk) return;
    const p = players[id];
    if (p) { const wd = ITEMS[p.look && p.look.weapon]; p.isStaff = !!(wd && wd.type === 'staff'); startMove(p, sk); }
    const from = p ? p.group.position : { x, z };
    sfx.skill(sk, from);
    if (p) { const spec = MOVES[sk.key]; sfx.shout(p.cls, (spec && spec.cast) || sk.target === 'heal' || sk.target === 'self' ? 'magic' : 'strong', from); }
    // Metin2 tarzı beceri görüntüsü (fx.js) + karakterin dönmesi/sıçraması
    const tl = [];
    for (const t of targets) { const tp = targetPos(t); if (tp) tl.push({ x: tp.x, y: 0, z: tp.z, obj: players[t] || null, canli: tp }); }   // canli: hedefin o anki yeri
    const facing = p ? p.group.rotation.y - FACE_OFFSET : 0;
    try { fx.playSkill(sk, { caster: p || null, from: { x: from.x, z: from.z }, facing, targets: tl, lv: lv || 0 }); } catch (e) { console.warn('Beceri efekti', key, e); }
    if (key === 'd_firtina' && id === myId) cineStart();
    if (key === 'e_kiyamet' && p && p.custom) elfWings(p, 5.5);
    if (key === 'e_kilic' && p) p.elfFire = clock.elapsedTime + 60;
  });
  // sersemleme / donma: yaratık yerinde kalır, üstünde yıldızlar ya da buz kalıbı
  socket.on('mobTp', ({ id, fx: ox, fz: oz, x, z }) => {   // Noel Baba ışınlanması: eski ve yeni yerde kıvılcım, hemen yeni yerde belirir
    const m = mobs[id]; if (!m) return;
    const burst = (px, pz) => { for (let i = 0; i < 26; i++) { const a = Math.random() * 6.283, r = Math.random() * 1.2;
      fx.emit(px + Math.cos(a) * r, 0.3 + Math.random() * 2.4, pz + Math.sin(a) * r, { vx: (Math.random() - 0.5) * 1.2, vy: 0.6 + Math.random() * 1.6, vz: (Math.random() - 0.5) * 1.2, color: XMAS_SPARK[(Math.random() * 4) | 0], size: 0.22 + Math.random() * 0.16, life: 1.1, drag: 0.4 }); } };
    try { burst(ox, oz); burst(x, z); } catch (e) { /* efekt yoksa sorun değil */ }
    m.v.root.position.set(x, m.v.root.position.y, z); m.target.set(x, 0, z); m.moving = false;
  });
  socket.on('mobHava', ({ id, h, sec }) => { const m = mobs[id]; if (m) m.hava = { t: 0, h, d: sec }; });   // Göğe Savuran: yaratık havaya uçar
  socket.on('mobStun', ({ id, sec, kind }) => {
    const m = mobs[id]; if (!m) return;
    m.frozenUntil = performance.now() + sec * 1000;
    const pos = m.v.root.position;
    if (kind === 'freeze') fx.iceBlock(pos, sec, Math.max(0.8, (m.height || 1.6) / 1.7));
    else fx.stunStars(pos, sec, (m.height || 1.6) + 0.35);
  });
  socket.on('playerJoin', (p) => { const o = createPlayer(p); if (p.mounted) setMount(o, p.mounted); log(`<b>${esc(p.name)}</b> haritaya geldi.`); });
  socket.on('playerLeave', ({ id }) => removePlayer(id));
  socket.on('playerLevel', ({ id, level }) => { const p = players[id]; if (p) { p.level = level; updateLabelText(p); levelUpFx(p); } });
  socket.on('playerDied', ({ id }) => { const p = players[id]; if (p) { if (!p.dead && id !== myId) sfx.playerDeath(p.cls, p.group.position); p.dead = true; } });
  socket.on('died', ({ village }) => {
    if (!amDead) sfx.playerDeath(players[myId] && players[myId].cls);   // kendi ölüm sesin
    amDead = true;
    if (auto.on) setAuto(false);   // ölünce otomatik av durur
    document.getElementById('deadText').textContent = `Köyde başlarsan ${village} içinde tam canla, burada başlarsan yarım canla doğarsın.`;
    deadEl.classList.add('open');
    startDeadCountdown();
  });
  socket.on('state', ({ p: list, m: mlist }) => {
    document.getElementById('count').textContent = list.length;
    for (const s of list) {
      if (s.id === myId) continue;
      const p = players[s.id]; if (!p) continue;
      p.target.set(s.x, 0, s.z); p.ry = s.ry; p.moving = s.moving;
      if (p.dead && s.moving) p.dead = false;
    }
    for (const [id, x, z, ry, mv] of mlist) {
      const m = mobs[id]; if (!m) continue;
      m.target.set(x, 0, z); m.ry = ry; m.moving = !!mv;
    }
  });
  socket.on('correct', ({ x, z }) => { const me = players[myId]; if (me) me.group.position.set(x, 0, z); });
  socket.on('swing', ({ id, combo, target }) => {
    const p = players[id]; if (!p) return;
    const tm = target && (mobs[target] ? mobs[target].v.root.position : stones[target] ? stones[target] : players[target] ? players[target].group.position : null);
    if (p.cls === 'okcu' && tm) shootArrow(p, tm);
    sfx.swing(p.cls, p.group.position, combo || 0);
    if (p.mounted && p.horse && p.horse.mountPlay) p.horse.mountPlay('atk');
    // Metin2 gibi bağırış: 3. kombo vuruşunda güçlü, diğerlerinde ara sıra kısa
    if (combo >= 2) sfx.shout(p.cls, true, p.group.position);
    else if (Math.random() < 0.5) sfx.shout(p.cls, false, p.group.position);
    p.swingT = SWING_T; p.combo = combo || 0;
    p.slashT = 0.3;
  });
  socket.on('hit', ({ id, kind, dmg, crit, hp, max, miss, by }) => {
    if (by === myId && !miss && dmg > 0) meterHit(dmg, crit);
    if (kind === 'player') {
      const p = players[id]; if (!p) return;
      savasta(p);
      const pos = p.group.position;
      if (p.label.hp && max) p.label.hp.style.width = Math.max(0, 100 * hp / max) + '%';
      floatText(miss ? 'ISKA' : (crit ? 'KRİTİK ' : '') + '-' + fmtK(dmg), pos.x, 2.6, pos.z, crit);
      if (!miss) { sfx.hit('player', crit, pos); fx.hitSpark({ x: pos.x, y: 1.2, z: pos.z }, crit, 'mob'); }
      // dururken vurulan kılıçlı karakter kılıcıyla savunur (KinemIQ savunma)
      if (!miss && !p.moving && !(p.atkT > 0) && p.actions && p.actions.Block && Math.random() < 0.5) playOnce(p, 'Block');
      if (id === myId && !miss) { document.body.classList.add('hurt'); setTimeout(() => document.body.classList.remove('hurt'), 180); }
      return;
    }
    if (kind === 'mob') {
      const m = mobs[id]; if (!m) return;
      m.hp = hp; m.label.hp.style.width = (100 * hp / m.max) + '%';
      floatText((crit ? 'KRİTİK ' : '') + '-' + fmtK(dmg), m.v.root.position.x, m.height + 0.6, m.v.root.position.z, crit);
      sfx.hit('mob', crit, m.v.root.position);
      fx.hitSpark(m.v.root.position, crit, 'mob', { cls: players[by] && players[by].cls });
      if (m.v.hit && hp > 0) m.v.hit();
      if (m.def.snowman && kardan) kardan.hitChips(m);
    } else {
      const s = stones[id]; if (!s) return;
      s.hp = hp; s.label.hp.style.width = (100 * hp / s.max) + '%'; s.shake = 0.2; s.flash = crit ? 1 : 0.6;
      sfx.hit('stone', crit, s);
      fx.hitSpark({ x: s.x, y: 0.6, z: s.z }, crit, 'stone');
      if (s.kind === 'ates') { const nT = performance.now(); if (!s.blastT || nT - s.blastT > 3500) { s.blastT = nT; spawnBlast(s.x, s.z, s.big ? 7.5 : 6); } }
      const nowT = performance.now();
      floatText((crit ? 'KRİTİK ' : '') + '-' + fmtK(dmg), s.x, s.kind === 'tas' ? 2.0 : 4.4, s.z, crit);
    }
  });
  socket.on('mobSpawn', (m) => createMob(m));
  socket.on('mobDie', ({ id, by, name, mobName, boss }) => {
    const dm = mobs[id];
    sfx.die(boss, dm ? dm.v.root.position : null);
    if (dm && dm.def.snowman && kardan) { const P0 = dm.v.root.position; kardan.deathFx({ x: P0.x, z: P0.z, boss }); }
    else if (dm && boss) {   // boss ölümü: kare kare patlama sayfası + şok dalgası + duman
      const P = dm.v.root.position, sc = Math.max(5, Math.min(14, (dm.v.size || 6) * 1.4));
      fx.sheetFx('explosionsim', P.x, P.y + sc * 0.35, P.z, '#ff7a1a', sc, 1.7, { anim: true, grow: 0.25 });
      setTimeout(() => fx.sheetFx('explosionsim', P.x + 0.6, P.y + sc * 0.3, P.z - 0.4, '#ffb040', sc * 0.7, 1.4, { anim: true, grow: 0.25 }), 280);
      fx.shockwave(P.x, P.z, sc * 0.8, '#ff9a30', 0.8);
      fx.smokePuff(P.x, P.z, '#2a2420', 34);
    }
    if (dm) killMobVisual(dm, boss); else removeMob(id);
    if (by === myId) { log(`<b>Sistem:</b> ${esc(mobName)} yenildi.`); tutStats.kills++; }
    else if (boss) log(`<b>${esc(name)}</b> ${esc(mobName)} adlı boss'u yendi!`);
  });
  socket.on('bossHit', ({ id, slide }) => { const bm = mobs[id], bp = players[myId]; if (bm && bp) bossHitFeel(bm, bp, myId, !slide); });
  socket.on('mobAttack', ({ id, target, dmg, miss }) => {
    const m = mobs[id];
    const fs = !!(m && m.def && m.def.style && m.def.style.fireSlam);   // ateş vuruşlu golem: 1 sn'lik yavaş kaldır-çak hareketi
    if (m) { m.atkT = fs ? 1.0 : 0.4; m.fs = fs; const tp = players[target]; if (tp) { const mp0 = m.v.root.position; m.ry = Math.atan2(tp.group.position.x - mp0.x, tp.group.position.z - mp0.z); } }
    // hasar/ses/kıvılcım, vuruş animasyonunun temas anında (~0.2 sn sonra) gelir: yaratık önce savurur, sonra can gider
    setTimeout(() => mobImpact(m, target, dmg, miss), m ? (fs ? 680 : 200) : 0);
  });
  const mobImpact = (m, target, dmg, miss) => {
    savasta(players[target]);
    if (miss) { const p = players[target]; if (p) floatText('ISKA', p.group.position.x, 2.4, p.group.position.z, false); return; }
    if (target === myId) sfx.hurt(); else if (m) sfx.mobAttack(m.v.root.position);
    const p = players[target];
    // boss'lar karaktere eliyle (yakın dövüş) vurur: hedefe döner, vuruş anında temas kıvılcımı çıkar
    if (m && p && m.def && m.def.boss) {
      const mp = m.v.root.position;
      m.ry = Math.atan2(p.group.position.x - mp.x, p.group.position.z - mp.z);
      bossHitFeel(m, p, target);   // tüm boss'lar: sert temas, ekran kırmızılığı, sarsıntı, geri savrulma
    }
    // ateş vuruşlu golem: eliyle yere çakar, hedefin bulunduğu yerden alev çıkar
    if (m && p && m.def && m.def.style && m.def.style.fireSlam) { fx.golemFireSlam(p.group.position.x, p.group.position.z, m.def.boss ? 1.8 : 1.4); treantDoublePunch({ x: p.group.position.x, z: p.group.position.z, r: m.def.boss ? 5 : 4, r2: m.def.boss ? 10 : 8, delay: 0, noTele: true }, m, null, true); sfx.hit('stone', true, { x: p.group.position.x, z: p.group.position.z }); if (target === myId) { shake.amp = Math.max(shake.t > 0 ? shake.amp : 0, 0.7); shake.t = shake.dur = 0.4; } }
    // ağır vuruşlu yaratıklar (style.heavy): güçlü temas kıvılcımı, kamera sarsıntısı
    if (m && p && m.def && m.def.style && m.def.style.heavy) {
      const mp = m.v.root.position; m.ry = Math.atan2(p.group.position.x - mp.x, p.group.position.z - mp.z);
      fx.hitSpark({ x: p.group.position.x, y: 1.2, z: p.group.position.z }, true, 'blade');
      if (target === myId) { shake.amp = Math.max(shake.t > 0 ? shake.amp : 0, 0.8); shake.t = shake.dur = 0.45; }
      fx.shockwave(p.group.position.x, p.group.position.z, 3.2, m.def.style.sword || '#b48aff', 0.5);
    }
    // ateş püskürten yaratıklar (ör. Ateş Kertenkelesi)
    if (m && p && m.def && m.def.style && m.def.style.breath) {
      const mp = m.v.root.position;
      if (m.def.style.model === 'golge_ejder' || m.def.style.model === 'demon_ejder' || m.def.style.model === 'cadi_ejder' || m.def.style.model === 'sakura_ejder') {
        // Ejder boss'ları: alev 'Jaw'/'Head' kemiğinin dünya konumundan (ağız) hedefe doğru püskürür
        if (m.mouthBone === undefined) { m.mouthBone = null; m.v.root.traverse((o) => { if (o.isBone && /^(mixamorig)?head1?$/i.test(o.name)) m.mouthBone = o; }); }
        const h = m.height || 4, dx = p.group.position.x - mp.x, dz = p.group.position.z - mp.z, dd = Math.max(0.1, Math.hypot(dx, dz));
        const mouth = new THREE.Vector3();
        if (m.mouthBone) { m.v.root.updateMatrixWorld(true); m.mouthBone.getWorldPosition(mouth); mouth.x += dx / dd * 0.4; mouth.z += dz / dd * 0.4; }
        else if (m.def.style.model === 'cadi_ejder') mouth.set(mp.x + dx / dd * h * 0.04, mp.y + h * 0.386, mp.z + dz / dd * h * 0.04);   // dik duran ejder: ağız modelin üst kısmında
        else mouth.set(mp.x + dx / dd * h * 0.6, h * 0.78, mp.z + dz / dd * h * 0.6);
        fx.dragonBreath({ x: mouth.x, y: mouth.y + 0.4 - groundH(mouth.x, mouth.z), z: mouth.z }, p.group.position, m.def.style.breath || '#ff3a10', 12);
        sfx.mobAttack(mp);
      } else if (m.def.style.model === 'kobra') {
        // Kobra: zehir ağızdan (başın önünden) hedefe yeşil olarak püskürür
        const h = m.height || 4, dx = p.group.position.x - mp.x, dz = p.group.position.z - mp.z, dd = Math.max(0.1, Math.hypot(dx, dz));
        const mx = mp.x + dx / dd * h * 0.3, mz = mp.z + dz / dd * h * 0.3, my = h * 0.66;
        const col = m.def.style.breath || '#4bff4b';
        fx.dragonBreath({ x: mx, y: my + 0.2 - groundH(mx, mz), z: mz }, p.group.position, col, 9);
        for (let i = 0; i < 18; i++) setTimeout(() => fx.emit(p.group.position.x + (Math.random() - 0.5) * 1.6, 0.4 + Math.random() * 1.6, p.group.position.z + (Math.random() - 0.5) * 1.6, { vx: (Math.random() - 0.5) * 1.5, vy: 0.8 + Math.random() * 1.6, vz: (Math.random() - 0.5) * 1.5, color: i % 3 ? col : '#c8ff8a', size: 0.5 + Math.random() * 0.5, life: 0.9, drag: 1.5, grow: 1.4 }), 150 + i * 25);
        sfx.mobAttack(mp);
      } else if (m.def.style.inferno) fx.inferno({ x: mp.x, y: (m.height || 2) * 0.45, z: mp.z }, p.group.position, m.def.style.breath);
      else fx.breath({ x: mp.x, y: (m.height || 2) * 0.45, z: mp.z }, p.group.position, m.def.style.breath);
    }
    if (p) floatText('-' + fmtK(dmg), p.group.position.x, 2.4, p.group.position.z, false);
    if (target === myId) document.body.classList.add('hurt'), setTimeout(() => document.body.classList.remove('hurt'), 180);
  };
  socket.on('mobHeal', ({ id, hp, max }) => { const m = mobs[id]; if (m) { m.hp = hp; if (max) m.max = max; m.label.hp.style.width = (100 * hp / (m.max || hp)) + '%'; } });
  socket.on('wbCast', (c) => wbCastFx(c));
  if (!kardan) kardan = initKardan({ socket, fx, scene, mobs, effects, teleDisc, spikeFx, floatText, toast, setWeather, players: () => players, getMyId: () => myId,
    getMapName: () => (currentMap ? currentMap.name : ''), mapWeather: () => mapWeatherKind });
  if (!meteor) meteor = initMeteor({ socket, fx, scene, camera, renderer, mobs, teleDisc, spikeFx, toast, sfx, hemi, sun, groundH, isTouch: matchMedia('(pointer: coarse)').matches,
    getMapName: () => (currentMap ? currentMap.name : ''), getYaw: () => camYaw });
  socket.on('trCast', (c) => treantCastFx(c));
  socket.on('trEnrage', ({ id }) => { const m = mobs[id]; if (!m) return; m.rage = true; m.tr = { kind: 'enrage', t0: performance.now(), D: 1400 }; if (m.def && m.def.style && /^((zumrut|kurt)_orumcek|fildisi_tarantula)$/.test(m.def.style.model) && m.v.roar) m.v.roar(); const p = m.v.root.position; sfx.dragonRoar(p); fx.shockwave(p.x, p.z, 10, '#ff3a2a', 0.9); fx.flash(p.x, 3, p.z, '#ff3a2a', 160, 0.5); log('<b>Sistem:</b> Treant öfkelendi! Gözleri kızardı.'); });
  socket.on('rooted', ({ sec, ice }) => { rootedUntil = performance.now() + sec * 1000; const me = players[myId];
    if (ice) { log('<b>Sistem:</b> Buza yakalandın, kısa süre hareket edemezsin!'); if (me) { const P = me.group.position; fx.shockwave(P.x, P.z, 2.2, '#9fe6ff', 0.6); for (let i = 0; i < 6; i++) spikeFx(P.x + Math.cos(i * 1.047) * 0.9, P.z + Math.sin(i * 1.047) * 0.9, 1.3, 0.2, '#bfeaff', sec * 1000, 0, 0, 0); } return; }
    log('<b>Sistem:</b> Sarmaşıklar seni yakaladı, kısa süre hareket edemezsin!'); if (me) treantVines(me.group.position.x, me.group.position.z, 1.6, sec * 1000); });
  socket.on('stoneSpawn', (s) => createStone(s));
  socket.on('stoneGone', ({ id }) => removeStone(id));
  socket.on('mobGone', ({ id }) => removeMob(id));
  socket.on('stoneDown', ({ id, by, name, stoneName }) => {
    const plainDown = stones[id] && stones[id].kind === 'tas';
    const st = stones[id];
    if (st && !plainDown && st.kind !== 'kabak' && st.kind !== 'yilbasi' && shSrc && !st.dying) {
      // metin taşı yok oldu: önce lav çatlakları, sonra içinden ateşten ejderha çıkar (tek seferlik efekt; taş çatlak evresi sonunda kaldırılır)
      const me = players[myId];
      stoneDeaths.push(startStoneDeath({ scene, groundH, headSrc: shSrc,
        onBreak: () => { sfx.stoneBreak(st); fx.stoneBreak(st, st.glowColor || '#ff4a2f'); removeStone(id); },
        roar: () => sfx.dragonRoar(st) }, st, me ? me.group.position : null));
    } else {
      if (st) { sfx.stoneBreak(st); fx.stoneBreak(st, plainDown ? '#c9c2b0' : (st.glowColor || '#ff4a2f')); }
      removeStone(id);
    }
    if (plainDown) { if (by === myId) log('<b>Sistem:</b> Taşı kırdın! Taş Cilası çıktıysa topla.'); return; }
    log(by === myId ? `<b>Sistem:</b> ${esc(stoneName)}'ni kırdın! Ganimetleri topla.` : `<b>${esc(name)}</b> bir ${esc(stoneName)} kırdı.`);
  });
  socket.on('drop', (d) => createDrop(d));
  socket.on('dropGone', ({ id }) => {
    const pk = pendingPick.get(id);
    if (pk && performance.now() - pk.t < 2500) sfx.pickup(pk.yang);
    pendingPick.delete(id);
    removeDrop(id);
  });
  socket.on('chat', ({ id, name, text, gm, channel }) => { chatBubble(id, text, gm); log(channel === 'party' ? `<b class="chatparty">[Grup] ${esc(name)}:</b> <span class="chatparty">${esc(text)}</span>`
    : channel === 'guild' ? `<b class="chatguild">[Lonca] ${esc(name)}:</b> <span class="chatguild">${esc(text)}</span>` : gm ? `<b class="gmchat">[GM] ${esc(name)}:</b> <span class="gmchat">${esc(text)}</span>` : `<b>${esc(name)}:</b> ${esc(text)}`); });
  socket.on('openTeleport', () => openShop('teleport', 'IŞINLANMA YÜZÜĞÜ'));
  // boss yumruğu: sunucu geri savurur; kısa süre yumuşakça kayar (ease-out) ve hafif sıçrar
  socket.on('knock', ({ x, z, ms }) => slideMe(x, z, ms || 380, 0.35));
  socket.on('revived', ({ x, z }) => {
    amDead = false; deadEl.classList.remove('open'); clearInterval(deadTimer);
    const me = players[myId]; if (me) { me.dead = false; me.group.position.set(x, 0, z); fx.levelUp && fx.hitSpark(me.group.position, true, 'mob'); }
  });
  socket.on('playerRevive', ({ id }) => { const p = players[id]; if (p) p.dead = false; });
  // yönetimin açtığı tecrübe oranı: EXP kutularının yanında rozet
  socket.on('expRate', ({ mul, until }) => {
    let b = document.getElementById('expRate');
    if (!b) { b = document.createElement('span'); b.id = 'expRate'; document.getElementById('expRow').appendChild(b); }
    b.textContent = mul > 1 ? 'x' + mul : '';
    b.style.display = mul > 1 ? '' : 'none';
    b.title = mul > 1 ? `Tecrübe x${mul}` + (until ? ' · ' + new Date(until).toLocaleTimeString('tr-TR', { timeStyle: 'short' }) + "'e kadar" : '') : '';
  });
  socket.on('disconnect', (reason) => { if (reason !== 'io client disconnect') log('<b>Sistem:</b> Sunucu bağlantısı koptu, yeniden bağlanılıyor…'); });
  socket.on('connect', () => { if (myId) location.reload(); });
  socket.on('kicked', (msg) => { alertBox(msg); });
}

function setStats(level, exp, need) {
  myLevel = level;
  document.getElementById('lv').textContent = level;
  // Metin2 gibi 4 kutu: her kutu seviyenin %25'i; dolan kutu parlar
  const k = need > 0 ? Math.max(0, Math.min(1, exp / need)) : 0;
  document.querySelectorAll('#expRow .expBox').forEach((b, i) => {
    const f = Math.max(0, Math.min(1, k * 4 - i));
    b.firstChild.style.width = (f * 100).toFixed(1) + '%';
    b.classList.toggle('full', f >= 1);
  });
  document.getElementById('exptext').textContent = (k * 100).toFixed(k < 0.1 ? 2 : 1) + '%';
  { const ea = document.getElementById('expAmt'); if (ea) ea.textContent = 'EP ' + Math.floor(exp).toLocaleString('tr-TR') + ' / ' + Math.floor(need).toLocaleString('tr-TR'); }
  document.getElementById('expRow').title = `Tecrübe: ${Math.floor(exp).toLocaleString('tr-TR')} / ${Math.floor(need).toLocaleString('tr-TR')}`;
}

// ---------- çarpışma ----------
function collide(pos) {
  for (const c of colliders) {
    if (pos.x > c.x0 && pos.x < c.x1 && pos.z > c.z0 && pos.z < c.z1) {
      const dl = pos.x - c.x0, dr = c.x1 - pos.x, dt = pos.z - c.z0, db = c.z1 - pos.z;
      const m = Math.min(dl, dr, dt, db);
      if (m === dl) pos.x = c.x0; else if (m === dr) pos.x = c.x1; else if (m === dt) pos.z = c.z0; else pos.z = c.z1;
    }
  }
  const all = circles.concat(Object.values(stones).map((s) => ({ x: s.x, z: s.z, r: 1.8 })));
  for (const c of all) {
    const dx = pos.x - c.x, dz = pos.z - c.z, d = Math.hypot(dx, dz), r = c.r + 0.45;
    if (d < r && d > 0.0001) { pos.x = c.x + dx / d * r; pos.z = c.z + dz / d * r; }
  }
  pos.x = Math.max(BOUNDS.min, Math.min(BOUNDS.max, pos.x));
  pos.z = Math.max(BOUNDS.min, Math.min(BOUNDS.max, pos.z));
}

// ---------- oklar ----------
const arrows = [];
// Avcı kılıcını savurunca uzağa parlak bir kılıç dalgası fırlatır (eskiden ok atıyordu)
const arrowGeo = new THREE.TorusGeometry(0.42, 0.045, 6, 18, Math.PI);
arrowGeo.rotateZ(-Math.PI / 2); arrowGeo.rotateY(Math.PI / 2);
const arrowMat = new THREE.MeshBasicMaterial({ color: '#ffe9a8', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
function shootArrow(p, target) {
  const m = new THREE.Mesh(arrowGeo, arrowMat);
  const from = p.group.position.clone(); from.y += 1.4;
  const to = new V3(target.x, 1.6 + groundH(target.x, target.z), target.z);
  m.position.copy(from); m.lookAt(to);
  scene.add(m);
  arrows.push({ m, from, to, t: 0, dur: Math.max(0.12, from.distanceTo(to) / 40) });
}
function updateArrows(dt) {
  for (let i = arrows.length - 1; i >= 0; i--) {
    const a = arrows[i];
    a.t += dt;
    const k = Math.min(1, a.t / a.dur);
    a.m.position.lerpVectors(a.from, a.to, k);
    if (k >= 1) { scene.remove(a.m); arrows.splice(i, 1); }
  }
}


// ---------- yakındaki NPC ve geçitler ----------
function findNearAction(pos) {
  for (const p of Object.values(players)) {
    if (!p.npcKind || Math.hypot(p.group.position.x - pos.x, p.group.position.z - pos.z) > 4) continue;
    if (p.npcKind === 'teleport') return { label: 'Işınlayıcı', run: () => openShop('teleport', 'IŞINLAYICI') };
    if (p.npcKind === 'stable') return { label: 'Silahçı', run: () => openShop('weapons', 'SİLAHÇI') };   // eski Seyis artık ikinci Silahçı
    if (p.npcKind === 'fisher') return { label: 'Balıkçı', run: () => openShop('potions', 'BALIKÇI') };
    if (p.npcKind === 'blacksmith') return { label: 'Demirci', run: () => openSmith() };
    if (p.npcKind === 'depot') return { label: 'Depo', run: () => { if (socket) socket.emit('depotOpen'); } };
    if (p.npcKind === 'dungeon') return { label: 'Zindan Bekçisi', run: () => social.openDungeon() };
    if (p.npcKind === 'alchemist') return { label: 'Simyacı', run: () => { profTab = 'alch'; profWin.classList.add('open'); renderProf(); if (socket) socket.emit('profGet'); } };
    if (p.npcKind === 'santa') return { label: 'Noel Baba', run: () => toast('Noel Baba: Ho ho ho! Yakında burada hediyeler dağıtacağım, meydandan ayrılma!') };
    if (p.npcKind === 'guide') return { label: 'Rehber', run: () => openGuide(0) };
    if (p.npcKind === 'kis') return { label: 'Kış Etkinliği Görevlisi', run: () => { if (kardan) kardan.open(0); } };
    if (p.npcKind === 'oracle') return { label: 'Kâhin', run: () => toast(FORTUNES[(Math.random() * FORTUNES.length) | 0]) };
    return { label: p.name, run: () => openShop(p.npcKind, p.name.toLocaleUpperCase('tr-TR')) };
  }
  if (currentMap.zindanGiris && Math.hypot(currentMap.zindanGiris[0] - pos.x, currentMap.zindanGiris[1] - pos.z) < 5) return { label: 'Zindana gir', run: () => socket.emit('dungeonEnter') };
  for (const pt of mapInfo.portals) {
    if (Math.hypot(pt.x - pos.x, pt.z - pos.z) > 4.5) continue;
    const t = MAPS[pt.to];
    return { label: `Geçit: ${t.name}`, run: () => socket.emit('travel', pt.to) };
  }
  return null;
}

// ---------- hava: kar yağışı ----------
// Kameranın çevresinde dönen bir kar tanesi bulutu; tanecikler düşer, dibe varınca tepeye döner.
const SNOW_N = 1400, SNOW_W = 70, SNOW_H = 26;
let snow = null, mapWeatherKind = null;
let kardan = null;   // Kardan Adam Avı (kardan.js)
let meteor = null;   // Gökyüzünden Gelen Felaket (meteor.js)
function makeSnow() {
  const pos = new Float32Array(SNOW_N * 3), speed = new Float32Array(SNOW_N);
  for (let i = 0; i < SNOW_N; i++) {
    pos[i * 3] = (Math.random() - 0.5) * SNOW_W; pos[i * 3 + 1] = Math.random() * SNOW_H; pos[i * 3 + 2] = (Math.random() - 0.5) * SNOW_W;
    speed[i] = 1.6 + Math.random() * 1.8;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const cv = document.createElement('canvas'); cv.width = cv.height = 32;
  const g = cv.getContext('2d');
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(0.5, 'rgba(255,255,255,0.7)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 32, 32);
  const material = new THREE.PointsMaterial({ size: 0.28, map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, opacity: 0.95 });
  const pts = new THREE.Points(geo, material);
  pts.frustumCulled = false;
  return { pts, pos, speed, t: 0 };
}
function setWeather(kind) {
  if (kind === 'snow') {
    if (!snow) snow = makeSnow();
    if (!snow.pts.parent) scene.add(snow.pts);
  } else if (snow && snow.pts.parent) scene.remove(snow.pts);
}
function updateWeather(dt) {
  if (!snow || !snow.pts.parent) return;
  snow.t += dt;
  const c = players[myId] ? players[myId].group.position : { x: 25, z: 25 };
  snow.pts.position.set(c.x, 0, c.z);
  const p = snow.pos, half = SNOW_W / 2;
  for (let i = 0; i < SNOW_N; i++) {
    const k = i * 3;
    p[k + 1] -= snow.speed[i] * dt;
    p[k] += Math.sin(snow.t * 0.9 + i) * 0.4 * dt;
    if (p[k + 1] < 0) { p[k + 1] = SNOW_H; p[k] = (Math.random() - 0.5) * SNOW_W; p[k + 2] = (Math.random() - 0.5) * SNOW_W; }
    if (p[k] > half) p[k] -= SNOW_W; else if (p[k] < -half) p[k] += SNOW_W;
  }
  snow.pts.geometry.attributes.position.needsUpdate = true;
}

// ---------- ses ----------
const pendingPick = new Map();
const sndBtn = document.getElementById('sndBtn');
function updateSndBtn() { if (sndBtn) { sndBtn.classList.toggle('off', sfx.isMuted()); sndBtn.setAttribute('aria-label', sfx.isMuted() ? 'Sesi aç' : 'Sesi kapat'); } }
if (sndBtn) sndBtn.addEventListener('click', () => { sfx.unlock(); sfx.setMuted(!sfx.isMuted()); updateSndBtn(); sfx.click(); });
updateSndBtn();
const musicBtn = document.getElementById('musicBtn');
function updateMusicBtn() { if (musicBtn) { musicBtn.classList.toggle('off', !sfx.isMusicOn()); musicBtn.setAttribute('aria-label', sfx.isMusicOn() ? 'Müziği kapat' : 'Müziği aç'); } }
if (musicBtn) musicBtn.addEventListener('click', () => { sfx.unlock(); sfx.setMusicOn(!sfx.isMusicOn()); updateMusicBtn(); sfx.click(); });
updateMusicBtn();
// tarayıcılar sesi ancak bir dokunuştan sonra açar
for (const ev of ['pointerdown', 'keydown', 'touchstart']) window.addEventListener(ev, () => sfx.unlock(), { passive: true });

// ---------- sohbet ----------
let lastWhisperFrom = null, whisperTo = null;
const chatBar = document.getElementById('chatBar'), chatInput = document.getElementById('chatInput'), chatTo = document.getElementById('chatTo');
function openChat(to) {
  whisperTo = to || null;
  chatTo.textContent = whisperTo ? `${whisperTo}:` : 'Herkes:';
  chatTo.classList.toggle('w', !!whisperTo);
  chatBar.classList.add('open');
  chatInput.focus();
}
function closeChat() { chatBar.classList.remove('open'); chatInput.blur(); chatInput.value = ''; }
function sendChat() {
  const t = chatInput.value.trim();
  if (t && socket) {
    const m = t.match(/^\/(w|f|fısılda)\s+(\S+)\s+(.+)$/i);
    if (m) socket.emit('whisper', { to: m[2], text: m[3] });
    else if (/^\/r\s+/i.test(t) && lastWhisperFrom) socket.emit('whisper', { to: lastWhisperFrom, text: t.replace(/^\/r\s+/i, '') });
    else if (whisperTo) socket.emit('whisper', { to: whisperTo, text: t });
    else socket.emit('chat', t);
  }
  closeChat();
}
document.getElementById('chatBtn').addEventListener('click', () => (chatBar.classList.contains('open') ? closeChat() : openChat()));
document.getElementById('chatSend').addEventListener('click', sendChat);
chatTo.addEventListener('click', () => { if (whisperTo) { whisperTo = null; chatTo.textContent = 'Herkes:'; chatTo.classList.remove('w'); } });
chatInput.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') sendChat(); if (e.key === 'Escape') closeChat(); });
window.addEventListener('keydown', (e) => { if (e.key === 'Enter' && document.body.classList.contains('ingame') && !chatBar.classList.contains('open')) { e.preventDefault(); openChat(); } });

// ---------- oyuncuya dokununca menü: fısılda, arkadaş ekle, düello ----------
const pmenu = document.getElementById('pmenu');
let pmenuTarget = null;
function openPlayerMenu(p, x, y) {
  pmenuTarget = p.id;
  document.getElementById('pmName').textContent = p.name;
  document.getElementById('pmSub').textContent = `${(CLASSES[p.cls] || {}).name || ''} · Sv. ${p.level}`;
  const isFriend = friendList.some((f) => f.name === p.name);
  pmenu.querySelector('[data-pm="friend"]').style.display = isFriend ? 'none' : '';
  pmenu.classList.add('open');
  // menünün gerçek boyuna göre ekrana sığdır
  const w = pmenu.offsetWidth || 300, h = pmenu.offsetHeight || 260;
  pmenu.style.left = Math.min(window.innerWidth - w - 8, Math.max(8, x - w / 2)) + 'px';
  pmenu.style.top = Math.min(window.innerHeight - h - 8, Math.max(8, y - 40)) + 'px';
}
pmenu.addEventListener('click', (e) => {
  const b = e.target.closest('[data-pm]'); if (!b || !socket) return;
  const p = players[pmenuTarget];
  if (b.dataset.pm === 'whisper' && p) openChat(p.name);
  if (b.dataset.pm === 'friend' && p) socket.emit('friendRequest', p.id);
  if (b.dataset.pm === 'duel' && p) socket.emit('duelRequest', p.id);
  if (b.dataset.pm === 'trade' && p) socket.emit('tradeRequest', p.id);
  if (b.dataset.pm === 'party' && p) socket.emit('partyInvite', p.id);
  if (b.dataset.pm === 'guild' && p) socket.emit('guildInvite', p.id);
  pmenu.classList.remove('open');
});
const _proj = new THREE.Vector3();
function pickPlayerAt(cx, cy) {
  let best = null, bd = 56;
  for (const p of Object.values(players)) {
    if (p.id === myId || p.npc || String(p.id).startsWith('lobby')) continue;
    _proj.set(p.group.position.x, 1.1, p.group.position.z).project(camera);
    if (_proj.z > 1) continue;
    const sx = (_proj.x + 1) / 2 * window.innerWidth, sy = (1 - _proj.y) / 2 * window.innerHeight;
    const d = Math.hypot(sx - cx, sy - cy);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}
let tapStart = null;
renderer.domElement.addEventListener('pointerdown', (e) => { tapStart = { x: e.clientX, y: e.clientY, t: performance.now() }; pmenu.classList.remove('open'); });
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!tapStart || !myId) return;
  const moved = Math.hypot(e.clientX - tapStart.x, e.clientY - tapStart.y), dur = performance.now() - tapStart.t;
  tapStart = null;
  if (moved > 10 || dur > 450) return;
  const p = pickPlayerAt(e.clientX, e.clientY);
  if (p) { openPlayerMenu(p, e.clientX, e.clientY); return; }
  const st = pickStallAt(e.clientX, e.clientY);
  if (st && socket) { socket.emit('stallView', st.id); sfx.click(); }
});

// ---------- onay kutusu (düello / arkadaşlık isteği) ----------
const askEl = document.getElementById('askBox');
let askCb = null, askTimer = null;
function askBox(text, cb, yes = 'Kabul et', no = 'Reddet', danger = false) {
  if (askCb) askCb(false);
  askCb = cb;
  document.getElementById('askText').textContent = text;
  document.getElementById('askYes').textContent = yes; document.getElementById('askNo').textContent = no;
  askEl.classList.toggle('danger', danger);
  askEl.classList.add('open');
  sfx.click();
  clearTimeout(askTimer);
  askTimer = setTimeout(() => answerAsk(false), 20000);
}
function answerAsk(ok) { const cb = askCb; askCb = null; askEl.classList.remove('open'); clearTimeout(askTimer); if (cb) cb(ok); }
document.getElementById('askYes').addEventListener('click', () => answerAsk(true));
document.getElementById('askNo').addEventListener('click', () => answerAsk(false));

// ---------- ticaret ----------
const tradeEl = document.getElementById('tradewin');
let trade = null;   // { id, name, me: {items, yang, ok}, them: {...} }
function tradeSlot(x, used) {
  const def = ITEMS[x.key] || { name: '?', rarity: 0 };
  return `<button class="slot${used ? ' used' : ''}" data-uid="${x.uid}" aria-label="${esc(itemName(x, def))}" style="border-color:${RARITY[def.rarity]}66">${itemIcon(x.key, def)}` +
    `${x.n > 1 ? `<i class="cnt">${x.n}</i>` : ''}${x.up ? `<i class="upb">+${x.up}</i>` : ''}</button>`;
}
function renderTrade() {
  if (!trade || !trade.me) return;
  const { me, them } = trade;
  document.getElementById('tradeWith').textContent = trade.name;
  document.getElementById('tradeThemName').textContent = `${trade.name} teklifi`;
  document.getElementById('tradeThem').innerHTML = them.items.map((x) => tradeSlot(x)).join('') || '<small style="color:#8b877c">Henüz bir şey koymadı</small>';
  document.getElementById('tradeMe').innerHTML = me.items.map((x) => tradeSlot(x)).join('') || '<small style="color:#8b877c">Aşağıdan eşya seç</small>';
  document.getElementById('tradeThemYang').textContent = them.yang.toLocaleString('tr-TR');
  const yi = document.getElementById('tradeYang'); if (document.activeElement !== yi) yi.value = me.yang || '';
  tradeEl.querySelector('.tside.them').classList.toggle('ok', them.ok);
  tradeEl.querySelector('.tside.me').classList.toggle('ok', me.ok);
  document.getElementById('tradeThemOk').textContent = them.ok ? '✔ Onayladı' : 'Bekliyor';
  document.getElementById('tradeMeOk').textContent = me.ok ? '✔ Onayladın' : '';
  const okb = document.getElementById('tradeOk');
  okb.textContent = me.ok ? (them.ok ? 'Takas ediliyor…' : 'Karşı taraf bekleniyor') : 'Onayla'; okb.classList.toggle('done', me.ok); okb.disabled = me.ok;
  const offered = new Set(me.items.map((x) => x.uid));
  document.getElementById('tradeInv').innerHTML = inv.inventory.map((it) => tradeSlot({ ...it, n: it.n || 1 }, offered.has(it.uid))).join('');
}
function tradeInfo(x) {
  const def = ITEMS[x.key]; if (!def) return;
  const st = def.atk || def.def ? statTextIt(x, def) : esc(def.desc || '');
  document.getElementById('tradeInfo').innerHTML = `<b style="color:${RARITY[def.rarity]}">${esc(itemName(x, def))}</b>${x.n > 1 ? ' x' + x.n : ''} · ${st}` +
    ((x.sock || []).length ? ' · Taşlar: ' + x.sock.map((k) => esc((ITEMS[k] || {}).name || k)).join(', ') : '');
}
document.getElementById('tradeThem').addEventListener('click', (e) => {
  const b = e.target.closest('[data-uid]'); if (!b || !trade) return;
  const x = trade.them.items.find((i) => i.uid === Number(b.dataset.uid)); if (x) { tradeInfo(x); sfx.click(); }
});
document.getElementById('tradeMe').addEventListener('click', (e) => {
  const b = e.target.closest('[data-uid]'); if (!b || !socket) return;
  socket.emit('tradeRemove', Number(b.dataset.uid)); sfx.click();
});
document.getElementById('tradeInv').addEventListener('click', (e) => {
  const b = e.target.closest('[data-uid]'); if (!b || !socket || b.classList.contains('used')) return;
  const it = inv.inventory.find((i) => i.uid === Number(b.dataset.uid)); if (it) tradeInfo({ ...it, n: it.n || 1 });
  socket.emit('tradeAdd', Number(b.dataset.uid)); sfx.click();
});
document.getElementById('tradeYangSet').addEventListener('click', () => { if (socket) socket.emit('tradeYang', Number(document.getElementById('tradeYang').value) || 0); });
document.getElementById('tradeYang').addEventListener('keydown', (e) => { if (e.key === 'Enter') document.getElementById('tradeYangSet').click(); });
document.getElementById('tradeOk').addEventListener('click', () => {
  if (!socket || !trade) return;
  const yi = Number(document.getElementById('tradeYang').value) || 0;
  if (yi !== (trade.me.yang || 0)) { socket.emit('tradeYang', yi); toast('Yang miktarı güncellendi, kontrol edip tekrar onayla.'); return; }
  socket.emit('tradeAccept'); sfx.click();
});
for (const id of ['tradeCancel', 'tradeX']) document.getElementById(id).addEventListener('click', () => { if (socket) socket.emit('tradeCancel'); });

// ---------- arkadaş listesi ----------
let friendList = [];
const friendsEl = document.getElementById('friendwin');
function renderFriends() {
  const on = friendList.filter((f) => f.online).length;
  const badge = document.getElementById('friendOn'); badge.textContent = on; badge.style.display = on ? '' : 'none';
  if (!friendsEl.classList.contains('open')) return;
  document.getElementById('friendList').innerHTML = friendList.length ? friendList.map((f) =>
    `<div class="srow"><i class="dot${f.online ? ' on' : ''}"></i><span class="grow"><b>${esc(f.name)}</b><br><small>${f.online ? `${esc((CLASSES[f.cls] || {}).name || '')} · Sv. ${f.level} · ${esc(f.map || '')}` : 'Çevrimdışı'}</small></span>` +
    `<button data-fw="${esc(f.name)}" ${f.online ? '' : 'disabled'}>Fısılda</button><button class="alt" data-fr="${esc(f.name)}">Sil</button></div>`).join('')
    : '<p style="color:#8b877c;font-size:13px">Henüz arkadaşın yok. Bir oyuncuya dokun ve "Arkadaş ekle"ye bas.</p>';
}
document.getElementById('friendBtn').addEventListener('click', () => { friendsEl.classList.add('open'); renderFriends(); if (socket) socket.emit('friendsGet'); });
document.getElementById('friendClose').addEventListener('click', () => friendsEl.classList.remove('open'));
document.getElementById('friendList').addEventListener('click', (e) => {
  const w = e.target.closest('[data-fw]'), r = e.target.closest('[data-fr]');
  if (w) { friendsEl.classList.remove('open'); openChat(w.dataset.fw); }
  if (r && socket) { if (r.dataset.armed) socket.emit('friendRemove', r.dataset.fr); else { r.dataset.armed = '1'; r.textContent = 'Emin misin?'; } }
});

// ---------- düello ----------
let duelFoe = null;
function markFoe(id, on) {
  const p = players[id]; if (!p) return;
  p.label.el.classList.toggle('foe', on);
  for (const ch of p.group.children) if (ch.geometry && ch.geometry.type === 'RingGeometry' && ch.userData.keep) ch.material.color.set(on ? '#ff3b2f' : '#8ec5ff');
}
function duelBanner(text, kind) {
  const el = document.getElementById('duelBanner');
  el.textContent = text; el.className = ''; void el.offsetWidth; el.className = 'show ' + (kind || '');
  if (kind === 'fight' || kind === 'win') sfx.levelUp(); else sfx.click();
}

// ---------- giriş ve karakter seçme sahnesi (Metin2 tarzı) ----------
let ambient = null;
const lobby = { st: null, mode: 'off', char: null, charKey: null, show: [], t: 0, yaw: 0, drag: 0 };
// mode: 'login' (kamera sunağın çevresinde döner), 'select' (seçili karakter sunakta), 'off'
export function lobbyMode(mode) {
  setGroundEnabled(mode === 'off');   // karakter seçme sahnesi düz platformda
  if (mode === lobby.mode) return;
  if (mode !== 'off') sfx.music(mode === 'login' ? 'giris2' : 'koy1');   // giriş: epik parça; karakter seçme: birinci köy müziği
  if (mode === 'off') {
    if (lobby.st) { scene.remove(lobby.st.group); }
    lobbyShowChar(null);
    hemi.intensity = 1.1; sun.intensity = 2.0;
    lobby.mode = 'off';
    return;
  }
  if (!lobby.st) lobby.st = buildStage();
  if (!lobby.st.group.parent) scene.add(lobby.st.group);
  stageKeep(false); lobby.st.group.visible = true;
  scene.background = new THREE.Color('#0a0508');
  fx.setBright(false);
  scene.fog = new THREE.Fog('#0a0508', 22, 95);
  camera.far = 1700; camera.updateProjectionMatrix();
  hemi.intensity = mode === 'select' ? 0.8 : 0.35; sun.intensity = 0.45; if (lobby.st.spot) lobby.st.spot.color.set(mode === 'select' ? '#fff4ea' : '#ffe2b0');   // seçimde renkler doğru görünsün
  sun.position.set(-10, 20, 8); sun.target.position.set(0, 0, 0);
  if (lobby.mode === 'off') lobby.t = 0;
  lobby.mode = mode;
  if (mode === 'login') loginShowcase();
}
// giriş ekranı için karakter görüntüsü: sahnedeki karakter saydam bir hedefe çizilir, kırpılıp 2D giriş arka planına verilir (WebGL arka planı o ekranda görünmez)
export function loginHero() {
  return new Promise((resolve) => {
    const t0 = performance.now(); let seen = 0;
    const tick = () => {
      if (lobby.mode !== 'login' || performance.now() - t0 > 60000) { console.warn('giriş karakteri gelmedi', lobby.mode, loginCls, !!lobby.char, !!(lobby.char && lobby.char.model)); return resolve(null); }
      const o = lobby.char;
      if (o && o.model) { if (!seen) seen = performance.now(); if (performance.now() - seen > (o.equipMeshes && o.equipMeshes.length ? 450 : 2500)) { try { return resolve(snapHero(o)); } catch (e) { console.warn('giriş karakteri', e); return resolve(null); } } }
      setTimeout(tick, 100);
    };
    tick();
  });
}
// sol üstteki kutu için karakterin yüz resmi (ara sıra yenilenir)
function snapFace(o) {
  const W = 128, H = 128;
  const rt = new THREE.WebGLRenderTarget(W, H, { samples: 4 });
  const saved = [], keepOn = new Set(); o.group.traverse((x) => keepOn.add(x)); let up = o.group.parent; while (up) { keepOn.add(up); up = up.parent; }
  scene.traverse((x) => { if (x.isLight || keepOn.has(x) || x === scene) return; saved.push([x, x.visible]); x.visible = false; });
  o.group.traverse((x) => { if (x.isSprite || x.isPoints || (x.isMesh && x.material && x.material.blending === THREE.AdditiveBlending)) { saved.push([x, x.visible]); x.visible = false; } });
  // yüz: kafa kemiğinden hizala (efekt/kanat/kıvılcımlar sınır kutusunu şişirip kamerayı boşluğa kaydırmasın)
  const gp = o.group.position, ry = o.group.rotation.y;
  let head = null; o.group.traverse((x) => { if (!head && x.isBone && /(^|[^a-z])head$/i.test(x.name.replace(/^mixamorig:?/i, ''))) head = x; });
  o.group.updateMatrixWorld(true);
  const hv = new THREE.Vector3(); if (head) head.getWorldPosition(hv); else hv.set(gp.x, gp.y + 1.55, gp.z);
  let htop = null; o.group.traverse((x) => { if (!htop && x.isBone && /headtop/i.test(x.name)) htop = x; });
  const hh = head && htop ? Math.max(0.05, htop.getWorldPosition(new THREE.Vector3()).distanceTo(hv)) : 0.2;
  const fy = hv.y + hh * 0.5, h0 = ry - FACE_OFFSET, d = hh * 4.2;
  const cam = new THREE.PerspectiveCamera(28, 1, 0.02, 30);
  cam.position.set(hv.x + Math.sin(h0) * d, fy + 0.02, hv.z + Math.cos(h0) * d); cam.lookAt(hv.x, fy, hv.z);
  const hy = fy;
  const bg = scene.background, fog = scene.fog, hi = hemi.intensity, si = sun.intensity, cc = new THREE.Color(), ca = renderer.getClearAlpha(); renderer.getClearColor(cc);
  scene.background = null; scene.fog = null; hemi.intensity = 1.3; sun.intensity = 2.4;
  const sp = sun.position.clone(); sun.position.set(hv.x + 4, hy + 6, hv.z + 8);
  renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(null);
  const buf = new Uint8Array(W * H * 4); renderer.readRenderTargetPixels(rt, 0, 0, W, H, buf); rt.dispose();
  scene.background = bg; scene.fog = fog; hemi.intensity = hi; sun.intensity = si; sun.position.copy(sp); renderer.setClearColor(cc, ca);
  for (const [x, v] of saved) x.visible = v;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const ctx = c.getContext('2d'), im = ctx.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const sI = ((H - 1 - y) * W + x) * 4, d = (y * W + x) * 4, al = buf[sI + 3];
    if (al) for (let k = 0; k < 3; k++) { const v = Math.min(1, buf[sI + k] / al); im.data[d + k] = Math.round(255 * Math.pow(v, 1 / 2.2)); }
    im.data[d + 3] = al;
  }
  ctx.putImageData(im, 0, 0);
  return c.toDataURL('image/png');
}
function updateFace() {
  try {
    const me = players[myId]; if (!me || !me.group || me.horse || me.dead) return;
    const u = snapFace(me); if (u) { const el = document.getElementById('lv'); el.style.backgroundImage = 'url(' + u + ')'; el.classList.add('face'); }
  } catch (e) { console.warn('portre', e); }
}
setTimeout(updateFace, 2500); setInterval(updateFace, 8000);
function snapHero(o) {
  const W = 512, H = 832;
  const rt = new THREE.WebGLRenderTarget(W, H, { samples: 4 });
  const cam = new THREE.PerspectiveCamera(28, W / H, 0.1, 60); cam.position.set(1.1, 2.0, 6.2); cam.lookAt(0, 1.8, 0);
  const saved = [], keepOn = new Set(); o.group.traverse((x) => keepOn.add(x)); let up = o.group.parent; while (up) { keepOn.add(up); up = up.parent; }
  scene.traverse((x) => { if (x.isLight || keepOn.has(x) || x === scene) return; saved.push([x, x.visible]); x.visible = false; });
  const bg = scene.background, fog = scene.fog, hi = hemi.intensity, si = sun.intensity, cc = new THREE.Color(), ca = renderer.getClearAlpha(); renderer.getClearColor(cc);
  scene.background = null; scene.fog = null; hemi.intensity = 1.3; sun.intensity = 2.6;
  const sp = sun.position.clone(); sun.position.set(6, 10, 8);
  renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(null);
  const buf = new Uint8Array(W * H * 4); renderer.readRenderTargetPixels(rt, 0, 0, W, H, buf); rt.dispose();
  scene.background = bg; scene.fog = fog; hemi.intensity = hi; sun.intensity = si; sun.position.copy(sp); renderer.setClearColor(cc, ca);
  for (const [x, v] of saved) x.visible = v;
  // doğrusal -> sRGB, ön çarpımı aç, y'yi çevir, sınırlayıcı kutuya kırp
  const c = document.createElement('canvas'); c.width = W; c.height = H; const ctx = c.getContext('2d'), im = ctx.createImageData(W, H);
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const s = ((H - 1 - y) * W + x) * 4, d = (y * W + x) * 4, a = buf[s + 3];
    if (a > 8) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (a) for (let k = 0; k < 3; k++) { const v = Math.min(1, buf[s + k] / a); im.data[d + k] = Math.round(255 * Math.pow(v, 1 / 2.2)); }
    im.data[d + 3] = a;
  }
  ctx.putImageData(im, 0, 0);
  if (x1 <= x0 || y1 <= y0) { console.warn('giriş karakteri boş çıktı', loginCls); return null; }
  const out = document.createElement('canvas'); out.width = x1 - x0 + 1; out.height = y1 - y0 + 1; out.getContext('2d').drawImage(c, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}
// giriş ekranında sınıflardan biri en iyi ekipmanıyla durur ve beceri gösterisi yapar (her açılışta rastgele sınıf)
let loginCls = null;
function loginShowcase() {
  const keys = Object.keys(CLASSES || {});
  if (!keys.length) { lobbyShowChar(null); itemsReady.then(() => { if (lobby.mode === 'login' && !lobby.char) loginShowcase(); }); return; }
  if (!loginCls || !CLASSES[loginCls]) loginCls = (window.__heroCls && CLASSES[window.__heroCls] && window.__heroCls) || keys[Math.floor(Math.random() * keys.length)];
  const wt = String((CLASSES[loginCls] || {}).startWeapon || 'sword0').replace(/\d+$/, '');
  const top = (b) => (ITEMS[b + '15_L'] ? b + '15_L' : ITEMS[b + '15'] ? b + '15' : null);
  const eq = {}; for (const [slot, base] of [['weapon', wt], ['armor', 'armor'], ['helmet', 'helmet'], ['shield', 'shield']]) { const k = top(base); if (k) eq[slot] = { key: k }; }
  lobbyShowChar({ id: 'login', name: '', class: loginCls, level: 1, equip: eq });
}
const lookFromEquip = (e) => ({ weapon: e && e.weapon ? e.weapon.key : null, armor: e && e.armor ? e.armor.key : null, helmet: e && e.helmet ? e.helmet.key : null, shield: e && e.shield ? e.shield.key : null, mask: e && e.mask ? e.mask.key : null, costume: e && e.costume ? e.costume.key : null });
// c: { id, name, class, level, equip } — sunakta gösterilecek karakter (null: kimse)
export async function lobbyShowChar(c) {
  if (lobby.lineOn) clearLine();
  const key = c ? `${c.id}|${c.class}|${JSON.stringify(lookFromEquip(c.equip))}` : null;
  if (key === lobby.charKey) { if (c) lobbyFlourish(); return; }
  lobby.charKey = key;
  if (lobby.char) { removePlayer(lobby.char.id); lobby.char = null; }
  lobby.show = [];
  if (!c) return;
  await modelReady;
  if (lobby.charKey !== key || lobby.mode === 'off') return;
  const o = createPlayer({ id: 'lobby:' + (c.id || c.class), name: c.name || '', cls: c.class, x: 0, z: 0, ry: FACE_OFFSET, level: c.level || 1, look: { ...lookFromEquip(c.equip), skin: c.skin || null } });
  o.target.set(0, 0.9, 0); o.group.position.set(0, 0.9, 0);
  o.ry = FACE_OFFSET; o.group.rotation.y = FACE_OFFSET;
  for (const ch of o.group.children) if (ch.geometry && ch.geometry.type === 'RingGeometry') ch.visible = false;
  lobby.char = o; lobby.yaw = 0;
  lobbyFlourish(true);
}
// seçilen karakter gösteri yapar (Metin2 gibi): ışık sütununda belirir, selam, vuruşlar, sınıfına özel beceriler; durunca kendi kendine devam eder
const LOBBY_SKILLS = { gok_muhafizi: [3, 1, 0, 2], alev_lordu: [0, 1, 2, 3], ak_ejder: [3, 1, 2, 0], orman_ecesi: [3, 0, 1, 2], ay_buyucusu: [3, 0, 2, 1], nurcan: [3, 0, 2, 1], elf_golge: [3, 0, 1, 2], paladin: [0, 1, 2, 3], daelithra: [3, 0, 1, 2], savasci: [1, 0, 3], ninja: [2, 0, 1], sura: [2, 0, 3], saman: [2, 1, 3], okcu: [2, 0, 3], elf: [0, 1, 2, 3], imparatorice: [0, 2, 1, 3] };
function lobbyFlourish(appear) {
  const o = lobby.char; if (!o) return;
  const lk = (o.look && o.look.skin) || o.cls, list = SKILLS[lk] || SKILLS[o.cls] || [], order = LOBBY_SKILLS[lk] || LOBBY_SKILLS[o.cls] || [1, 0];
  const fsk = lobby.forceSk != null ? list[lobby.forceSk] : null; lobby.forceSk = null;
  const sk = fsk || (lobby.lineOn ? (list[0] || list[1]) : (list[order[(lobby.skIdx = ((lobby.skIdx || 0) + (appear ? 0 : 1))) % order.length]] || list[1] || list[0]));
  const now = lobby.t;
  lobby.show = [];
  lobby.nextShow = now + 99;
  const at = (dt, f) => lobby.show.push([now + dt, f]);
  if (appear) at(0, () => { fx.levelUp(o); sfx.levelUp(); });
  const hits = fsk ? 0 : o.cls === 'saman' || o.cls === 'okcu' ? 1 : 3;     // şaman ve okçu önce tek hamle yapar
  for (let k = 0; k < hits; k++) at((appear ? 0.8 : 0.3) + k * 0.42, () => {
    o.swingT = SWING_T; o.combo = k; o.slashT = 0.3;
    sfx.swing(o.cls, o.group.position, k); if (k === hits - 1) sfx.shout(o.cls, true);
  });
  const tSkill = fsk ? 0.05 : (appear ? 0.8 : 0.3) + hits * 0.42 + 0.35;
  if (sk) at(tSkill, () => {
    const lsk = !(sk.radius > 3.2) ? sk : { ...sk, radius: 2.8, ahead: -1.4 };   // kamera yakın: dev efektler küçülür ve karakterin arkasında açılır
    const fa = o.ry - FACE_OFFSET, self = sk.target === 'self' || sk.target === 'heal', px = o.group.position.x, pz = o.group.position.z;
    const tg = self ? [{ x: px, y: 0.9, z: pz, obj: o }] : [{ x: px + Math.sin(fa) * (lsk === sk ? 3 : -1.8), y: 0.9, z: pz + Math.cos(fa) * (lsk === sk ? 3 : -1.8) }];
    try { fx.playSkill(lsk, { caster: o, from: { x: px, z: pz }, facing: fa, targets: tg, lv: 18 + (lobby.skIdx % 3) * 0.01 }); } catch (e) { console.warn(e); }
    startMove(o, sk);
    sfx.skill(sk, o.group.position);
    lobby.nextShow = lobby.t + 5.5;       // gösteri bitince birkaç saniye bekleyip sıradaki beceriyle tekrar
  });
}

// ---------- karakter seçme: dörde kadar karakter yan yana, seçilen öne çıkar ----------
const LINE_FLARE = { savasci: ['#ffd36b'], ninja: ['#bfe6ff', '#ffb0b0'], saman: ['#9dffb0'], sura: ['#ff7a5a'], okcu: ['#ff6a4a'], elf: ['#ff5a4a'] };
let flareTex = null;
function flareTexture() {
  if (flareTex) return flareTex;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); x.fillStyle = 'rgba(255,255,255,.9)'; x.fillRect(31, 2, 2, 60); x.fillRect(2, 31, 60, 2);
  flareTex = new THREE.CanvasTexture(c); return flareTex;
}
function clearLine() {
  stageKeep(false);
  if (lobby.st) { lobby.st.group.visible = true; scene.background = new THREE.Color('#0a0508'); scene.fog = new THREE.Fog('#0a0508', 22, 95); }
  if (lobby.st) { setPlaza(lobby.st, false); if (scene.fog) { scene.fog.near = 22; scene.fog.far = 95; } for (const m of lobby.st.altar) m.visible = true; for (const m of lobby.st.lamps) m.visible = true; lobby.st.ground.material.color.set('#ffffff'); }
  for (const e of lobby.line || []) removePlayer(e.o.id);
  if (lobby.fxg) { scene.remove(lobby.fxg); lobby.fxg.traverse((m) => { if (m.geometry) m.geometry.dispose(); }); }
  lobby.line = []; lobby.fxg = null; lobby.lineOn = false; lobby.lineKey = ''; lobby.sel = null; lobby.char = null; lobby.charKey = null; lobby.show = [];
  if (lobby.onLayout) lobby.onLayout([]);
}
export function lobbyOnLayout(fn) { lobby.onLayout = fn; }
function lineXs(n) { const portrait = camera.aspect < 1, sp = portrait ? 1.1 : 2.1; return Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * sp); }
function pedFade() {   // ışık sütunu yukarı doğru silinir
  if (pedFade.t) return pedFade.t;
  const cv = document.createElement('canvas'); cv.width = 4; cv.height = 64; const cx = cv.getContext('2d'), g = cx.createLinearGradient(0, 64, 0, 0); g.addColorStop(0, '#fff'); g.addColorStop(1, '#000'); cx.fillStyle = g; cx.fillRect(0, 0, 4, 64);
  return (pedFade.t = new THREE.CanvasTexture(cv));
}
const PED_COL = { gok_muhafizi: '#6cc4ff', alev_lordu: '#ff4a22', ak_ejder: '#bce6ff', orman_ecesi: '#a05cff', ay_buyucusu: '#8fb8ff', nurcan: '#ff1f3a', diken_kralice: '#ff2a55', elf_golge: '#e0c890', savasci: '#ff9a2a', ninja: '#ff3030', imparatorice: '#ffe08a', daelithra: '#ff3a6a', paladin: '#ffd25a', saman: '#4aff6a', sura: '#b46bff', okcu: '#ff7a2a', elf: '#9a5cff' };
function runeTex() {
  if (runeTex.t) return runeTex.t;
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d'), c = 128;
  x.strokeStyle = '#fff'; x.fillStyle = '#fff'; x.lineCap = 'round';
  for (const [r, w] of [[120, 3], [104, 1.5], [60, 2]]) { x.lineWidth = w; x.beginPath(); x.arc(c, c, r, 0, 6.283); x.stroke(); }
  x.font = '17px serif'; x.textAlign = 'center';
  for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; x.save(); x.translate(c + Math.cos(a) * 112, c + Math.sin(a) * 112); x.rotate(a + 1.571); x.fillText('ᛟᚨᚱᛏᛉᚦ'[i % 6], 0, 6); x.restore(); }
  x.lineWidth = 2; x.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 - 1.571; x[i ? 'lineTo' : 'moveTo'](c + Math.cos(a) * 60, c + Math.sin(a) * 60); } x.closePath(); x.stroke();
  x.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + 1.571 - 3.1416 / 6 * 0; x[i ? 'lineTo' : 'moveTo'](c + Math.cos(a) * 60, c + Math.sin(a) * 60); } x.closePath(); x.stroke();
  x.beginPath(); x.arc(c, c, 18, 0, 6.283); x.stroke();
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; x.beginPath(); x.moveTo(c + Math.cos(a) * 64, c + Math.sin(a) * 64); x.lineTo(c + Math.cos(a) * 100, c + Math.sin(a) * 100); x.stroke(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return (runeTex.t = t);
}
function stoneMat() {
  if (stoneMat.m) return stoneMat.m;
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d');
  x.fillStyle = '#2b2624'; x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 1400; i++) { const v = Math.random() - 0.5; x.fillStyle = v > 0 ? `rgba(255,235,210,${v * 0.12})` : `rgba(0,0,0,${-v * 0.3})`; x.fillRect(Math.random() * 128, Math.random() * 128, 1 + Math.random() * 4, 1 + Math.random() * 4); }
  x.strokeStyle = 'rgba(0,0,0,.45)'; x.lineWidth = 2; for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(0, i * 32 + 4); x.lineTo(128, i * 32 + 4); x.stroke(); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 1); t.colorSpace = THREE.SRGBColorSpace;
  return (stoneMat.m = new THREE.MeshStandardMaterial({ map: t, color: '#ffffff', roughness: 0.62, metalness: 0.18 }));
}
// karakter platformu: iki kat taş kaide, üstünde büyülü rün çemberi; seçilince parlar ve altın/kırmızı halka döner
function makePed(col = '#ff3a1a') {
  const g = new THREE.Group(), sm = stoneMat();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.32, 1.42, 0.3, 28), sm); base.position.y = 0.15; g.add(base);
  const stone = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.26, 0.62, 28), sm); stone.position.y = 0.61; g.add(stone);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.045, 8, 48), new THREE.MeshStandardMaterial({ color: '#c9a04a', metalness: 0.85, roughness: 0.32 })); lip.rotation.x = Math.PI / 2; lip.position.y = 0.92; g.add(lip);
  const rune = new THREE.Mesh(new THREE.CircleGeometry(1.06, 40), new THREE.MeshBasicMaterial({ map: runeTex(), color: col, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }));
  rune.rotation.x = -Math.PI / 2; rune.position.y = 0.93; g.add(rune);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.05, 8, 40), new THREE.MeshBasicMaterial({ color: col }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.9; g.add(ring);
  // seçilince dönen enerji halkası (kesikli): altın dış, kırmızı iç
  const orb = new THREE.Group(); orb.position.y = 1.0; orb.visible = false; g.add(orb);
  const o1 = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.3, 48, 1, 0, Math.PI * 1.55), new THREE.MeshBasicMaterial({ color: '#ffd36b', transparent: true, opacity: 0.95, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })); o1.rotation.x = -Math.PI / 2; orb.add(o1);
  const o2 = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.06, 48, 1, 0, Math.PI * 1.2), new THREE.MeshBasicMaterial({ color: '#ff3a2a', transparent: true, opacity: 0.9, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })); o2.rotation.x = -Math.PI / 2; orb.add(o2);
  const glowd = new THREE.Mesh(new THREE.CircleGeometry(1.7, 28), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false }));
  glowd.rotation.x = -Math.PI / 2; glowd.position.y = 0.04; g.add(glowd);
  const col2 = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 3.6, 24, 1, true), new THREE.MeshBasicMaterial({ color: col, alphaMap: pedFade(), transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));   // podyumdan yükselen renkli ışık sütunu
  col2.position.y = 2.5; g.add(col2);
  g.scale.setScalar(0.82); g.userData = { ring, glowd, col, col2, rune, orb, o1, o2 };
  return g;
}
// list: [{id,name,class,level,equip}], selId: seçili karakter (yoksa null)
export async function lobbyLineup(list, selId) {
  const key = list.map((c) => `${c.id}|${c.class}|${JSON.stringify(lookFromEquip(c.equip))}`).join(';');
  if (!lobby.lineOn || key !== lobby.lineKey) {
    clearLine();
    if (lobby.char) { removePlayer(lobby.char.id); lobby.char = null; lobby.charKey = null; }
    lobby.lineOn = true; lobby.lineKey = key; lobby.show = [];
    lobby.fxg = new THREE.Group(); scene.add(lobby.fxg);
    const ftex = floorTexture(), floor = new THREE.Mesh(new THREE.CircleGeometry(15, 64), new THREE.MeshStandardMaterial({ color: '#ffffff', map: ftex, roughness: 0.42, metalness: 0.3, emissive: '#2a1208', emissiveMap: ftex }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = 0.02; floor.receiveShadow = true; floor.visible = false; lobby.fxg.add(floor);
    for (const [r, w, col] of [[14.8, 0.08, '#8a6a2a']]) { const rg = new THREE.Mesh(new THREE.RingGeometry(r - w, r, 64), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide })); rg.rotation.x = -Math.PI / 2; rg.position.y = 0.04; rg.visible = false; lobby.fxg.add(rg); }
    const total = list.length + (list.length < 4 ? 1 : 0), xs = lineXs(total);
    lobby.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.1, 9, 24, 1, true), new THREE.MeshBasicMaterial({ color: '#ffd36b', transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    lobby.beam.position.y = 4.5; lobby.fxg.add(lobby.beam);
    lobby.selLight = new THREE.PointLight('#ffcf70', 0, 11, 1.6); lobby.fxg.add(lobby.selLight);
    lobby.neu = { ped: makePed(), x: 0, z: -0.6 };
    for (let i = 0; i < total; i++) {
      const cc = i < list.length ? list[i] : null, ped = makePed(cc ? PED_COL[cc.skin || cc.class] || '#ff5a2a' : '#4a3a1c'); ped.position.set(xs[i], 0, -0.6); lobby.fxg.add(ped);
      if (i < list.length) lobby.line.push({ c: list[i], ped, x: xs[i], z: -0.6, o: null });
      else { lobby.neu = { ped, x: xs[i], z: -0.6, plus: true }; ped.userData.ring.material.color.set('#4a3a1c'); }
    }
    if (lobby.neu.plus) { const plus = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.05, 6, 24), new THREE.MeshBasicMaterial({ color: '#e8b54a' })); plus.position.y = 1.7; lobby.neu.ped.add(plus); lobby.neu.mark = plus; }
    await modelReady;
    if (lobby.lineKey !== key || lobby.mode === 'off') return;
    lobby.line.forEach((e) => {
      const c = e.c, o = createPlayer({ id: 'lobby:' + c.id, name: '', cls: c.class, x: e.x, z: e.z, ry: FACE_OFFSET, level: c.level || 1, look: { ...lookFromEquip(c.equip), skin: c.skin || null } });
      o.target.set(e.x, 0.9, e.z); o.group.position.set(e.x, 0.9, e.z);
      for (const ch of o.group.children) if (ch.geometry && ch.geometry.type === 'RingGeometry') ch.visible = false;
      e.o = o; e.ph = Math.random() * 6; e.flares = [];
    });
    lobby.lineReady = true;
  }
  lobbySelect(selId);
}
export function lobbySelect(id) {
  const e = lobby.line.find((x) => x.c.id === id) || null;
  const was = lobby.sel;
  lobby.sel = e;
  lobby.char = e ? e.o : null; lobby.charKey = e ? 'line' : null;
  if (e && e !== was && e.o) { lobby.yaw = 0; lobby.punch = 1; lobby.swish = was ? Math.sign((e.x - was.x) || 1) : 0; lobbyFlourish(true); sfx.click(); }
}
let lobbyBgTex = null;
function lobbyBackdrop() {   // referans görsel: ekranı kaplayacak şekilde (cover) arka plana serilir
  if (!lobbyBgTex) { lobbyBgTex = new THREE.TextureLoader().load('img/lobby_bg.jpg'); lobbyBgTex.colorSpace = THREE.SRGBColorSpace; lobbyBgTex.generateMipmaps = false; lobbyBgTex.minFilter = THREE.LinearFilter; }
  const ia = 1672 / 941, a = camera.aspect, t = lobbyBgTex;
  if (a < ia) { t.repeat.set(a / ia, 1); t.offset.set((1 - a / ia) / 2, 0); } else { t.repeat.set(1, ia / a); t.offset.set(0, (1 - ia / a) / 2); }
  scene.background = t; scene.fog = null;
  if (lobby.st) lobby.st.group.visible = false;
}
// yeni karakter ekranı: arka plan görsel, sahnede yalnız sunak/rün/ışıklar kalır (karakter sunakta durur)
function stageKeep(on) {
  const st = lobby.st; if (!st) return;
  if (on) {
    lobbyBackdrop(); st.group.visible = true;
    if (!lobby.keepSaved) { lobby.keepSaved = new Map(); const keep = new Set([...st.altar, st.rune, st.rune2, st.pillar, st.spot, st.spot.target, ...st.braziers.map((b) => b.light)]);
      for (const c of st.group.children) { lobby.keepSaved.set(c, c.visible); if (!keep.has(c) && !c.isLight) c.visible = false; else if (st.altar.includes(c)) c.visible = true; } }
  } else if (lobby.keepSaved) { for (const [c, v] of lobby.keepSaved) c.visible = v; lobby.keepSaved = null; }
}

function lineUpdate(dt) {
  lobbyBackdrop();
  for (const m of lobby.st.altar) m.visible = false; for (const m of lobby.st.lamps) m.visible = false; lobby.st.ground.material.color.set('#3a2e2a');
  setPlaza(lobby.st, true); if (scene.fog) { scene.fog.near = 34; scene.fog.far = 170; }
  const t = lobby.t, portrait = camera.aspect < 1, far = portrait ? 1.35 : 1, sel = lobby.sel;
  // karakterler: seçilen öne çıkar ve büyür; diğerleri yavaşça sağa-sola döner
  lobby.line.forEach((e, i) => {
    const on = e === sel, o = e.o; if (!o) return;
    const tz = on ? 0.25 : -0.7;
    e.z += (tz - e.z) * Math.min(1, dt * 5); e.ped.position.z = e.z; o.target.set(e.x, 0.9, e.z);
    const k = on ? 1.1 : 1, s = o.group.scale.x + (k - o.group.scale.x) * Math.min(1, dt * 6); o.group.scale.setScalar(s);
    const busy = on && (lobby.show.length || t < (lobby.nextShow || 0) - 3.8);
    const sway = on ? (busy ? 0 : Math.sin(t * 0.6) * 0.5) : Math.sin(t * 0.35 + e.ph) * 0.55;
    o.ry = FACE_OFFSET + (on ? lobby.yaw : 0) + sway + (on ? 0 : (e.x > 0 ? -0.18 : 0.18));
    const { ring, glowd } = e.ped.userData, pulse = 0.5 + 0.5 * Math.sin(t * 3);
    const pc = e.ped.userData.col;
    ring.material.color.set(on ? '#ffd36b' : pc); ring.scale.setScalar(on ? 1 + pulse * 0.04 : 1);
    glowd.material.color.set(on ? '#ffc04a' : pc); glowd.material.opacity = on ? 0.35 + pulse * 0.2 : 0.16;
    { const u = e.ped.userData; e.act = (e.act || 0) + ((on ? 1 : 0) - (e.act || 0)) * Math.min(1, dt * 5); u.rune.material.opacity = 0.3 + e.act * 0.7 + (on ? pulse * 0.15 : 0); u.rune.material.color.set(on ? '#ffd36b' : pc); u.rune.rotation.z += dt * (0.15 + e.act * 0.9); u.orb.visible = e.act > 0.03; u.orb.scale.setScalar(0.85 + e.act * 0.15); u.orb.rotation.y += dt * 1.6; u.o2.rotation.z -= dt * 3.2; u.o1.material.opacity = e.act * 0.95; u.o2.material.opacity = e.act * 0.9; }
    e.ped.userData.col2.material.color.set(on ? '#ffd36b' : pc); e.ped.userData.col2.material.opacity = on ? 0.2 + pulse * 0.06 : 0.11;
    for (const f of e.flares) { const tw = Math.pow(Math.max(0, Math.sin(t * 1.9 + f.ph)), 8); f.sp.scale.setScalar((on ? 0.35 : 0.2) + tw * (on ? 1.4 : 0.8)); f.sp.material.opacity = 0.35 + tw * 0.65; }
    if (on && Math.random() < 0.5) { const a = Math.random() * 6.283, rr = 0.9 + Math.random() * 0.5; fx.emit(e.x + Math.cos(a) * rr, 0.95, e.z + Math.sin(a) * rr - 0.2, { vy: 1.6 + Math.random() * 1.6, vx: 0, vz: 0, color: Math.random() < 0.6 ? '#ffd36b' : '#ff4a2a', size: 0.12, life: 1.6, drag: 0.2, grow: -0.06 }); }
    if (Math.random() < (on ? 0.5 : 0.12)) fx.emit(e.x + (Math.random() - 0.5) * 1.6, 1, e.z + (Math.random() - 0.5) * 1.2, { vy: 0.8 + Math.random(), vx: (Math.random() - 0.5) * 0.3, vz: 0, color: on ? '#ffd36b' : '#ff5a1f', size: on ? 0.2 : 0.14, life: 1.4, drag: 0.4, grow: -0.1 });
  });
  const n = lobby.neu; if (n && n.plus) { n.ped.userData.glowd.material.opacity = 0.1 + 0.06 * Math.sin(t * 2); n.mark.rotation.y = t; n.mark.position.y = 1.7 + Math.sin(t * 2) * 0.08; }
  // seçili karakterin altın ışığı ve sütunu
  const bx = sel ? sel.x : 0, bz = sel ? sel.z : 0;
  lobby.beam.position.x += (bx - lobby.beam.position.x) * Math.min(1, dt * 8); lobby.beam.position.z += (bz - lobby.beam.position.z) * Math.min(1, dt * 8);
  lobby.beam.material.opacity = sel ? 0.06 + 0.03 * Math.sin(t * 2.4) : 0;
  lobby.selLight.position.set(lobby.beam.position.x, 3.4, lobby.beam.position.z + 2); lobby.selLight.intensity = sel ? 9 + Math.sin(t * 5) * 2 + (lobby.punch || 0) * 14 : 0;
  // sinematik kamera: seçilene yaklaşır, seçim anında kısa itiş
  lobby.punch = Math.max(0, (lobby.punch || 0) - dt * 1.3);
  const total = lobby.line.length + (lobby.neu && lobby.neu.plus ? 1 : 0);
  // kamera mesafesi: tüm karakterler (landscape'te bilgi panelinin solunda kalan alana) sığacak kadar uzak
  const sp = portrait ? 1.1 : 2.1, need = Math.max(1, total - 1) * sp / 2 + (portrait ? 0.9 : 1.6);
  const W0 = innerWidth, pf = portrait ? 0 : Math.min(0.36, (Math.min(240, W0 * 0.24) + 30) / W0);
  const tanH = Math.tan(camera.fov * Math.PI / 360) * camera.aspect;
  const fitZ = Math.max(portrait ? 8 : 6.5, need / (tanH * (1 - pf))), baseZ = fitZ, selZ = fitZ - (portrait ? 0.6 : 0.5);
  const tz = sel ? selZ - lobby.punch * 0.9 : baseZ, fx0 = sel ? sel.x * (portrait ? 0 : 0.08) : 0, shift = pf * tanH * tz;
  const cam = lobby.cam || (lobby.cam = { x: 0, y: 2.4, z: 9, lx: 0 });
  const k = Math.min(1, dt * 2.6);
  lobby.swish = (lobby.swish || 0) * Math.max(0, 1 - dt * 2.2);
  cam.x += (fx0 + shift + Math.sin(t * 0.22) * 0.35 - lobby.swish * 1.1 - cam.x) * k; cam.z += (tz + Math.sin(t * 0.17) * 0.25 - cam.z) * k; cam.y += ((portrait ? 2.1 : 2.2) + Math.sin(t * 0.3) * 0.12 - cam.y) * k;
  cam.lx += (fx0 + shift * 0.9 - cam.lx) * k;
  camera.position.set(cam.x, cam.y, cam.z); camera.lookAt(cam.lx, portrait ? 0.7 : 1.55, 0);
  // ekran konumları: isim levhaları için
  if (lobby.onLayout) {
    camera.updateMatrixWorld();
    const W = innerWidth, H = innerHeight, v = new V3(), out = [];
    const proj = (x, y, z) => { v.set(x, y, z).project(camera); return [(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H]; };
    for (const e of lobby.line) { const [x, yb] = proj(e.x, 0.9, e.z), [, yt] = proj(e.x, 3.2, e.z); out.push({ id: e.c.id, x, top: yt, bottom: yb }); }
    if (lobby.neu && lobby.neu.plus) { const [x, yb] = proj(lobby.neu.x, 0.9, lobby.neu.z), [, yt] = proj(lobby.neu.x, 3.2, lobby.neu.z); out.push({ id: 'new', x, top: yt, bottom: yb }); }
    lobby.onLayout(out);
  }
}
export function lobbyRotate(dx) { lobby.yaw += dx * 0.01; }
export function lobbySkill(i) { lobby.forceSk = i; lobbyFlourish(false); }   // karakter ekranında dokunulan beceriyi gösterir
export function lobbyReplay() { lobbyFlourish(false); }
function lobbyUpdate(dt) {
  lobby.t += dt;
  updateStage(lobby.st, dt, camera);
  for (let i = lobby.show.length - 1; i >= 0; i--) if (lobby.t >= lobby.show[i][0]) { const f = lobby.show[i][1]; lobby.show.splice(i, 1); f(); }
  if (lobby.char && !lobby.lineOn) { lobby.char.ry = FACE_OFFSET + lobby.yaw; if ((lobby.mode === 'select' || lobby.mode === 'login') && !lobby.show.length && lobby.t > (lobby.nextShow || 1e9)) lobbyFlourish(false); }
  if (lobby.lineOn && lobby.mode === 'select') {
    if (!lobby.show.length && lobby.sel && lobby.t > (lobby.nextShow || 1e9)) lobbyFlourish(false);
    lineUpdate(dt);
  } else if (lobby.mode === 'login' && lobby.char) {
    stageKeep(false);
    // karakter formun yanında: yatayda solda, dikeyde ekranın üst yarısında
    const portrait = camera.aspect < 1, far = portrait ? 1.5 : 1;
    camera.position.set(Math.sin(lobby.t * 0.2) * 0.6 + (portrait ? 0 : 0.6), 2.2 * far, 6.4 * far);
    camera.lookAt(portrait ? 0 : 2.5, portrait ? 0.2 : 1.55, 0);
  } else if (lobby.mode === 'login') {
    stageKeep(false);
    const a = lobby.t * 0.08;
    camera.position.set(Math.sin(a) * 13, 4.6 + Math.sin(lobby.t * 0.3) * 0.5, Math.cos(a) * 13);
    camera.lookAt(0, 2.2, 0);
  } else {
    stageKeep(true);
    // karakter ekranın ortasında; telefon dikeyse biraz daha uzaktan
    const portrait = camera.aspect < 1, far = portrait ? 1.5 : 1;
    camera.position.set(Math.sin(lobby.t * 0.25) * 0.4, 2.1 * far, 5.3 * far);
    camera.lookAt(0, portrait ? 0.1 : 1.42, 0);   // dikeyde karakter üst yarıda, liste altta
  }
}

// ---------- ana döngü ----------
const clock = new THREE.Clock();
const camPos = new V3();
function angleLerp(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
let actionCheck = 0;
function loop() {
  requestAnimationFrame(loop);
  const rawDt = clock.getDelta(); adaptRes(rawDt);
  const dt = Math.min(rawDt, 0.05);
  const now = performance.now();
  if (chickens) chickens.update(clock.elapsedTime, dt);
  const me = players[myId];
  updateCamVectors();

  if (me && currentMap) {
    if (atkHeld) attack();
    let ix = input.x, iy = input.y;
    if (keys.w || keys.arrowup) iy = -1; if (keys.s || keys.arrowdown) iy = 1;
    if (keys.a || keys.arrowleft) ix = -1; if (keys.d || keys.arrowright) ix = 1;
    let mag = Math.min(1, Math.hypot(ix, iy));
    // otomatik av: elle yönetmiyorsan hedefe kendisi yürür
    const autoDir = mag > 0.15 ? null : autoStep(me, now, dt);
    if (autoDir) mag = 1;
    const moving = !amDead && mag > 0.15 && me.swingT <= 0 && now >= rootedUntil;   // saldırırken yürünmez; Treant sarmaşığı kökleyince de yürünmez
    if (moving) {
      const dir = autoDir || new V3().addScaledVector(camRight, ix).addScaledVector(camFwd, -iy).normalize();
      const prevX = me.group.position.x, prevZ = me.group.position.z;
      me.group.position.addScaledVector(dir, SPEED * CLASS_SPEED() * mag * dt);
      collide(me.group.position);
      // model haritasında ev/ağaç/uçurum: önce yalnız x ya da z ile kaymayı dene, olmazsa dur
      const P = me.group.position;
      if (blockedAt(P.x, P.z) && !blockedAt(prevX, prevZ)) {
        if (!blockedAt(P.x, prevZ)) P.z = prevZ;
        else if (!blockedAt(prevX, P.z)) P.x = prevX;
        else { P.x = prevX; P.z = prevZ; }
      }
      me.ry = Math.atan2(dir.x, dir.z) + FACE_OFFSET;
    }
    me.moving = moving;
    if (now - lastSent > 100 && (moving || lastMoving || now - lastSent > 1000)) {
      socket.emit('move', { x: me.group.position.x, z: me.group.position.z, ry: me.ry, f: me.ry - FACE_OFFSET, moving });
      if (tutLast) tutStats.moved += Math.hypot(me.group.position.x - tutLast.x, me.group.position.z - tutLast.z);
      tutLast = { x: me.group.position.x, z: me.group.position.z };
      lastSent = now; lastMoving = moving;
    }
    // yakındaki ganimeti otomatik topla
    for (const d of Object.values(drops)) {
      if (now - d.lastTry < 1500) continue;
      if (d.owner !== myId && now - d.born < 15500) continue;
      if (Math.hypot(d.x - me.group.position.x, d.z - me.group.position.z) < 1.8) { d.lastTry = now; pendingPick.set(d.id, { t: now, yang: !d.key }); socket.emit('pickup', d.id); }
    }
    // NPC / geçit butonu
    if (now - actionCheck > 200) {
      actionCheck = now;
      nearAction = amDead ? null : findNearAction(me.group.position);
      talkBtn.style.display = nearAction ? 'flex' : 'none';
      if (nearAction) talkBtn.textContent = nearAction.label;
    }
    camPos.copy(me.group.position).add(camOffset);
    if (currentMap && currentMap.camClamp) {   // kamera harita kenarının ötesine geçmez ve kum tepesinin içine girmez
      camPos.x = Math.max(BOUNDS.min - 10, Math.min(BOUNDS.max + 10, camPos.x)); camPos.z = Math.max(BOUNDS.min - 10, Math.min(BOUNDS.max + 10, camPos.z));
      if (hasGround()) camPos.y = Math.max(camPos.y, groundH(camPos.x, camPos.z) + 1.6);
    }
    camera.position.lerp(camPos, 1 - Math.exp(-8 * dt));
    camLift += ((performance.now() < fwUntil ? 2.6 : 0) - camLift) * Math.min(1, dt * 2.5);
    camera.lookAt(camera.position.x - camOffset.x + camFwd.x * CAM_AHEAD * camZoom, me.group.position.y + 1.2 + camLift + Math.max(0, 1 - camZoom) * 0.9, camera.position.z - camOffset.z + camFwd.z * CAM_AHEAD * camZoom);
    if (shake.t > 0) { shake.t = Math.max(0, shake.t - dt); const a = shake.amp * (shake.t / shake.dur); camera.position.x += (Math.random() - 0.5) * a; camera.position.y += (Math.random() - 0.5) * a; }
    if (cine.t >= 0) {   // sinematik kamera (Kızıl Fırtına): hazırlıkta yaklaşır, dönüşte genişler, çarpmada vurur
      cine.t += dt;
      let d = 0; const K = CINE_KF;
      for (let i = 0; i < K.length - 1; i++) if (cine.t >= K[i][0] && cine.t < K[i + 1][0]) { const u = (cine.t - K[i][0]) / (K[i + 1][0] - K[i][0]); d = K[i][1] + (K[i + 1][1] - K[i][1]) * u * u * (3 - 2 * u); break; }
      if (cine.t >= K[K.length - 1][0]) { cine.t = -1; d = 0; }
      camera.fov = 45 + d; camera.updateProjectionMatrix();
    }
    sun.position.set(me.group.position.x + 12, 25, me.group.position.z + 6);
    sun.target.position.copy(me.group.position);
    faceLight.position.set(camera.position.x, me.group.position.y + 4, camera.position.z);
    faceLight.target.position.set(me.group.position.x, me.group.position.y + 1.4, me.group.position.z);
    sfx.setListener(me.group.position.x, me.group.position.z);
  } else if (lobby.mode !== 'off') {
    lobbyUpdate(dt);
  } else {
    camera.position.set(25 + 14, 16, 25 + 14);
    camera.lookAt(25, 0, 25);
  }

  for (const p of Object.values(players)) {
    if (p.id !== myId && !p.npc) p.group.position.lerp(p.target, 1 - Math.exp(-10 * dt));
    // adalı/arenalı haritada zemine bas; karakter seçme sahnesindeki (platformdaki) karaktere dokunma
    if (hasGround() && !String(p.id).startsWith('lobby')) p.group.position.y = groundH(p.group.position.x, p.group.position.z);
    p.group.rotation.y = angleLerp(p.group.rotation.y, p.ry, 1 - Math.exp(-14 * dt));
    // kılıç tutan karakter dururken KinemIQ kılıçla bekleme duruşunda
    const idleName = p.actions.SwordIdle && p.look && false && p.look.weapon && !p.mounted ? 'SwordIdle' : 'Idle';
    const deadNow = p.id === myId ? amDead : p.dead;
    if (deadNow && p.actions.Death && !p.mounted) {   // ölüm klibi: bir kez oynar, son karede yatar
      if (p.current !== 'Death') { const a = p.actions.Death, from = p.actions[p.current]; a.reset(); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.setEffectiveTimeScale(1); a.setEffectiveWeight(1); a.play(); if (from && from !== a) a.crossFadeFrom(from, 0.1, false); p.current = 'Death'; p.atkT = 0; }
    } else if (!updateAtkAnim(p, dt)) setAnim(p, p.moving && p.swingT <= 0 && !p.mounted ? 'Run' : idleName);
    if (p.mixer) p.mixer.update(dt);
    if (p.mounted && p.horse) p.horse.update(clock.elapsedTime, p.moving, 0, dt);
    if (p.mounted && !isCloud(p.mounted) && p.horse && p.horse.holder && p.horse.modelLoaded && p.model) {   // binek yürürken/koşarken sekince biniciyi sırtında taşır
      p.horse.seatY = p.horse.holder.position.y;
      if (!p.move && !deadNow && !(p.flyH > 0.02)) p.model.parent.position.y = riderBaseY(p);
    } else if (p.horse) p.horse.seatY = 0;
    if (p.mounted === 'korat' && p.moving && p.horse && p.horse.modelLoaded && Math.random() < dt * 14) {   // Kor Savaş Atı: koşarken toynaklarından ve kuyruğundan kor saçılır
      const gp = p.group.position, a = p.group.rotation.y - FACE_OFFSET, b = -0.4 - Math.random() * 0.9, sd = (Math.random() - 0.5) * 0.6;
      fx.emit(gp.x + Math.sin(a) * b + Math.cos(a) * sd, gp.y + 0.1 + Math.random() * 0.35, gp.z + Math.cos(a) * b - Math.sin(a) * sd, { vy: 0.7, color: Math.random() < 0.5 ? '#ff6a1a' : '#ffb347', life: 0.7, size: 0.2 });
    }
    if (p.mounted === 'at' || p.mounted === 'savasati' || p.mounted === 'korat') {   // atlar dakikada bir kişner (bindikten ~2 sn sonra ilk ses)
      if (p.neighT === undefined) p.neighT = 2;
      p.neighT -= dt; if (p.neighT <= 0) { p.neighT = 60; sfx.horseNeigh(p.group.position); }
    } else p.neighT = undefined;
    { const ft = p.mounted && p.horse && p.horse.modelLoaded && MOUNTS[p.mounted] && MOUNTS[p.mounted].fly || 0; p.flyH = (p.flyH || 0) + (ft - (p.flyH || 0)) * Math.min(1, dt * 2.5);   // Sakura Ejderi: yerden yükselip havada süzülür
      if (p.flyH > 0.02 && p.horse && p.model) { const bob = Math.sin(clock.elapsedTime * 1.9) * 0.12 * (p.flyH / Math.max(0.1, ft || p.flyH)); p.horse.root.position.y = p.flyH + bob; p.model.parent.position.y = riderBaseY(p) + p.flyH + bob; if (p.moving && Math.random() < dt * 8) { const gp = p.group.position; fx.emit(gp.x + (Math.random() - 0.5) * 1.6, gp.y + p.flyH - 0.4, gp.z + (Math.random() - 0.5) * 1.6, { vy: -0.3, color: '#ffc4e0', life: 0.9, size: 0.3 }); } }
      else if (p.horse && p.horse.root.position.y) p.horse.root.position.y = 0; }
    if (isCloud(p.mounted) && p.horse && p.model) {       // bulutla birlikte hafifçe süzülür; giderken arkada bulut izi
      p.model.parent.position.y = riderBaseY(p) + Math.sin(clock.elapsedTime * 1.7) * 0.05;
      if (p.moving && Math.random() < dt * 14) { const gp = p.group.position; fx.emit(gp.x + (Math.random() - 0.5) * 0.8, gp.y + 0.15, gp.z + (Math.random() - 0.5) * 0.8, { vy: 0.2, color: '#e8f4ff', life: 0.9, size: 0.45 }); }
    }
    skillPoseUpdate(p, dt);
    if (p.swingT > 0) p.swingT = Math.max(0, p.swingT - dt);
    applyBreath(p, clock.elapsedTime);
    updateCosmetics(p, dt, clock.elapsedTime);
    applyRide(p);
    applySwing(p);
    applyCast(p, dt);
    applyIdlePose(p, dt, clock.elapsedTime);
    const silahElde = sirtOnce(p);
    if (silahElde && p.ikiel && p.wMesh && nearMe(p, 45)) ikiElle(p, dt, clock.elapsedTime, FACE_OFFSET, p.ikiel);   // kargı ve teber: iki elle, başı yerde
    if (!p.npc && !String(p.id).startsWith('lobby')) { const wd = ITEMS[p.look && p.look.weapon]; sirtGuncelle(p, dt, FACE_OFFSET, wd, wd && ITEM_MODELS[wd.model], nearMe(p, 40)); }   // savaş yokken silah sırtta; karakter seçme ekranında elde kalır
    updateCapes(p, clock.elapsedTime);
    updateAuras(p, dt, clock.elapsedTime);
    if (kardan && p.look && p.look.iceW) kardan.iceWeapon(p, dt, clock.elapsedTime);
    updateHolo(p, clock.elapsedTime);
    updateP9Fx(p, clock.elapsedTime, dt);
    if (p.staffSpec && p.wMesh && !p.dead && nearMe(p, 45)) fx.staffMagic(p.wMesh, p.staffSpec, clock.elapsedTime, dt);
    if (p.plusSpec && p.wMesh && !p.dead && nearMe(p, 30)) { if (p.weaponAura && p.weaponAura.color) p.plusSpec.col = p.weaponAura.color; fx.staffMagic(p.wMesh, p.plusSpec, clock.elapsedTime, dt); if (p.wMeshL) { p.plusSpecL = p.plusSpecL || { ...p.plusSpec }; fx.staffMagic(p.wMeshL, p.plusSpecL, clock.elapsedTime, dt); } }
    fx.beamTick(clock.elapsedTime);
    try { updateWeaponTrail(p, dt); } catch (e) { p.trail = null; }
    if (p.model) { if (p.id === myId ? amDead : p.dead) {
      if (p.actions && p.actions.Death && !p.mounted) {   // Death02 sendeleme klibi bitince karakter sırtüstü yere yıkılır
        if (!p.deadSince) p.deadSince = performance.now();
        const k = Math.min(1, Math.max(0, ((performance.now() - p.deadSince) / 1000 - 0.7) / 0.7));
        p.model.parent.rotation.x = -(Math.PI / 2) * k * k * (3 - 2 * k);
      } else p.model.parent.rotation.x = -Math.PI / 2;
    } else { p.deadSince = 0; if (!p.move) p.model.parent.rotation.x = 0; } }
    if (p.spirit) {
      // ruh: havada süzülür, hafifçe sallanır, yakına gelen oyuncuya döner
      const sp = p.spirit, t = clock.elapsedTime + sp.phase;
      sp.holder.position.y = sp.hover + (sp.still ? 0 : Math.sin(t * 1.6) * 0.12);
      if (!sp.still) sp.holder.rotation.z = Math.sin(t * 0.9) * 0.04;
      if (sp.glow) sp.glow.material.opacity = 0.28 + Math.sin(t * 1.6) * 0.08;
      if (p.npcMixer) p.npcMixer.update(dt);
      const me = players[myId];
      if (me && Math.hypot(me.group.position.x - p.group.position.x, me.group.position.z - p.group.position.z) < 9) {
        p.ry = Math.atan2(me.group.position.x - p.group.position.x, me.group.position.z - p.group.position.z);
      }
      if (p.wander) {
        // Noel Baba: meydanda rastgele noktalara yürür, oyuncu yaklaşınca durup ona döner
        const w = p.wander, pos = p.group.position;
        const near = false;   // Noel Baba oyuncu yaklaşsa da durmaz, sürekli yürür
        const free = (x, z) => !blockedAt(x, z) && !circles.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + 0.6);
        let moving = false;
        if (!near) {
          if (w.wait > 0) w.wait -= dt;
          else {
            const dx = w.tx - pos.x, dz = w.tz - pos.z, d = Math.hypot(dx, dz);
            if (d < 0.3) {
              for (let i = 0; i < 8; i++) { const a = Math.random() * 6.283, r = 1.5 + Math.random() * (w.r - 1.5), x = w.cx + Math.cos(a) * r, z = w.cz + Math.sin(a) * r; if (free(x, z)) { w.tx = x; w.tz = z; break; } }
              w.wait = 0.05;
            } else {
              const st = Math.min(d, 2.1 * dt), nx = pos.x + dx / d * st, nz = pos.z + dz / d * st;
              if (free(nx, nz)) { pos.x = nx; pos.z = nz; pos.y = groundH(nx, nz) || 0; moving = true; p.ry = Math.atan2(dx, dz); }
              else { w.tx = pos.x; w.tz = pos.z; w.wait = 0.05; }
            }
          }
        }
        if (p.npcMixer) p.npcMixer.timeScale = moving ? 1.15 : 0;
        w.hoT = (w.hoT === undefined ? 2 : w.hoT) - dt;   // "Ho ho ho!" yazısı başında belirir
        if (w.hoT <= 0) { w.hoT = 4.5 + Math.random() * 3; if (me && Math.hypot(me.group.position.x - pos.x, me.group.position.z - pos.z) < 40) floatText(['Ho ho ho!', 'Ho ho ho! 🎅', 'Mutlu yıllar!'][(Math.random() * 3) | 0], pos.x, (pos.y || 0) + 2.6, pos.z, true); }
      }
    }
    if (p.slashT > 0) {
      p.slashT -= dt;
      p.slash.material.opacity = Math.max(0, p.slashT / 0.3) * 0.7;
    } else p.slash.material.opacity = 0;
    placeLabel(p.label, p.group.position.x, (p.labelY || 2.4) + p.group.position.y, p.group.position.z);
  }
  updateMobs(dt);
  updateCorpses(dt);
  updateStones(dt, clock.elapsedTime);
  updateBlasts(dt);
  for (let i = stoneDeaths.length - 1; i >= 0; i--) if (!stoneDeaths[i].update(dt)) stoneDeaths.splice(i, 1);
  updateFishing(dt, clock.elapsedTime);
  for (const s of Object.values(stones)) { if (s.dying) { s.label.el.style.display = 'none'; continue; } placeLabel(s.label, s.x, (s.kind === 'tas' ? 2.2 : s.kind === 'kabak' ? (s.big ? 6.4 : 5.2) : 4.6) + s.group.position.y, s.z); }
  if (hasGround()) for (const s of Object.values(stallObjs)) s.group.position.y = groundH(s.x, s.z);
  for (const d of Object.values(drops)) {
    d.t += dt;
    if (d.iconSpr && !d.iconSpr.userData.done) {
      const kd = ITEMS[d.key] && ITEMS[d.key].modelK && kadinMi(mySkin, myClass), df = cinsEsya(ITEMS[d.key], kd), bl = df && iconBuilder(d.key, df);
      const url = bl && icons.iconURL(kd ? d.key + '~k' : d.key, bl, d.key === 'at_muhru' || d.key === 'savas_muhru' || d.key === 'mamut_muhru' || d.key === 'raptor_muhru' || d.key === 'savasati_muhru' || d.key === 'ejder_muhru' || d.key === 'anka_muhru' || d.key === 'leviathan_muhru' || d.key === 'seething_muhru' || d.key === 'kor_muhru' || d.key === 'karkaplan_muhru' || d.key === 'tuylu_muhru' ? MOUNT_ICON_POSE : iconPose(df));
      if (url) {
        d.iconSpr.userData.done = true;
        new THREE.TextureLoader().load(url, (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          d.iconSpr.material.map = tex; d.iconSpr.material.opacity = 1; d.iconSpr.material.needsUpdate = true;
          d.iconSpr.visible = true; d.spin.visible = false;
        });
      }
    }
    d.spin.rotation.y += dt * (d.relic ? 0.9 : 1.5);
    if (d.relic) d.relic.userData.update(clock.elapsedTime);
    d.group.position.y = (d.relic ? 0 : Math.sin(d.t * 3) * 0.08) + groundH(d.group.position.x, d.group.position.z);
    placeLabel(d.label, d.x, 1.3, d.z);
  }
  if (players[myId] && !players[myId].dead) kaleDaire(players[myId].group.position.x, players[myId].group.position.z);
  if (kaleLabel && currentMap.zindanGiris) placeLabel(kaleLabel, currentMap.zindanGiris[0], 9.5 + groundH(currentMap.zindanGiris[0], currentMap.zindanGiris[1]), currentMap.zindanGiris[1] - 2);
  for (const pt of mapInfo.portals) {
    if (pt.label) placeLabel(pt.label, pt.x, 6.2 + (pt.gizli ? 2.6 : 0) + groundH(pt.x, pt.z), pt.z);
  for (const st of Object.values(stallObjs)) placeLabel(st.label, st.x, 3.1 + st.group.position.y, st.z);
    if (pt.field) pt.field.material.opacity = 0.35 + Math.sin(now / 300) * 0.12;
  }
  updateArrows(dt);
  updateEffects(dt);
  if (meteor) { try { meteor.update(dt); } catch (e) { if (!meteor.err) { meteor.err = 1; console.warn('meteor', e); } } }
  icons.pumpIcons();
  fx.updateFx(dt, (o) => players[o.id] === o);
  updateWeather(dt);
  updateMap(performance.now() / 1000);
  { const me = players[myId]; if (me) streamFocus(me.group.position.x, me.group.position.z, dt); }
  if (ambient) { const me = players[myId]; ambient.update(performance.now() / 1000, me ? me.group.position.x : 25, me ? me.group.position.z : 25, camera.position); }
  updateSkillCooldowns();
  renderer.render(scene, camera);
}
loop();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  uiScale();
});
window.addEventListener('orientationchange', () => setTimeout(() => window.dispatchEvent(new Event('resize')), 250));
// tablet / büyük ekran: arayüz biraz büyür (dokunmatik hedefler rahat olsun)
function uiScale() {
  const s = Math.min(window.innerWidth, window.innerHeight);
  document.documentElement.style.setProperty('--ui', s >= 720 ? '1.18' : s >= 560 ? '1.08' : '1');
}
uiScale();
// fare + klavye (bilgisayar): beceri çubuğu altta ortada, tuş numaraları görünür
const deskMQ = window.matchMedia ? window.matchMedia('(hover: hover) and (pointer: fine)') : null;
const setDesk = () => document.body.classList.toggle('desk', !!(deskMQ && deskMQ.matches));
setDesk(); if (deskMQ && deskMQ.addEventListener) deskMQ.addEventListener('change', setDesk);

// ---------- topluluk: menü, grup, görevler ----------
const MENU_SOON = {};
// öğretici için küçük sayaçlar
const tutStats = { moved: 0, invOpened: false, kills: 0 };
let tutLast = null;
// ---------- evcil hayvan paneli ----------
let petInfo = null;
const petWin = document.getElementById('petwin');
function renderPet() {
  const box = document.getElementById('petBody'), i = petInfo;
  if (!i) { box.innerHTML = '<p class="petnone">Kuşanılı evcil hayvanın yok.<br><small>Çantandan bir evcil hayvanı kuşan. Pet Yumurtası boss, metin taşı ve balık tutarken düşer; Nesne Market\'te de satılır.</small></p>'; return; }
  const def = ITEMS[i.key], pct = i.need ? Math.min(100, Math.round(i.exp / i.need * 100)) : 100;
  const BN = { crit: 'Kritik', pierce: 'Delici vuruş', dodge: 'Kaçınma', atkspeed: 'Saldırı hızı', movespeed: 'Hareket hızı', mp: 'Mana', hp: 'Can', atk: 'Saldırı', def: 'Savunma', monster: 'Canavarlara karşı', drop: 'Eşya düşme', exp: 'Tecrübe', yang: 'Yang', skill: 'Beceri hasarı', avgdmg: 'Ort. hasar', avgdef: 'Ort. savunma', hpregen: 'Can yenileme' };
  const bon = Object.entries(i.bonus).map(([k, v]) => `<span>${BN[k] || k}<b>+${v}</b></span>`).join('');
  const sk = i.skill ? `<div class="petskill${i.skill.on ? ' on' : ''}"><b>${esc(i.skill.name)}</b> · ${esc(i.skill.text)} <b>+${i.skill.on ? i.skill.vals[Math.min(2, i.evo - 1)] : '?'}</b><br><small>${i.skill.on ? '' : 'Genç kademede açılır · '}Genç +${i.skill.vals[0]}, Olgun +${i.skill.vals[1]}, Efsanevi +${i.skill.vals[2]}</small></div>` : '';
  let evo = '';
  if (i.next) {
    const ok = i.lv >= i.next.lv && myYangNow() >= i.next.cost;
    evo = `<div class="petevo"><b>Evrim: ${esc(i.next.stage)}</b><small>Sv. ${i.next.lv} · ${i.next.cost.toLocaleString('tr-TR')} Yang</small><button id="petEvoBtn" ${ok ? '' : 'disabled'}>Evrimleştir</button></div>`;
  } else evo = '<div class="petevo"><b>Son kademe: Efsanevi</b></div>';
  box.innerHTML = `<div class="pethead">${itemIcon(i.key, def, 44)}<div><b style="color:${RARITY[def.rarity]}">${esc(def.name)}</b><small>${esc(i.stage)} · ${esc(i.quality)} · Çarpan x${i.mul}</small></div></div>
    <div class="petbar"><i style="width:${pct}%"></i><span>Sv. ${i.lv}/${i.max}${i.need ? ` · ${i.exp}/${i.need}` : ' · SON'}</span></div>
    <div class="petbon">${bon}</div>${sk}${evo}<p class="pethint">Evcil hayvan kuşanılıyken yaratık ve boss keserek tecrübe kazanır; boss çok verir.</p>`;
}
// ---------- dönüşüm düğmesi ve kanat evrimi ----------
let rageInfo = null, wingInfo = null;
const tfBtn = document.getElementById('tfBtn'), wingWin = document.getElementById('wingwin');
function renderRage() {
  tfBtn.style.display = 'none'; return;   // Öfke sistemi kaldırıldı
  const r = rageInfo; if (!r || myLevelNow() < r.lv) { tfBtn.style.display = 'none'; return; }
  tfBtn.style.display = 'block';
  tfBtn.classList.toggle('ready', !r.on && r.v >= r.max); tfBtn.classList.toggle('on', r.on);
  tfBtn.textContent = r.on ? `${r.form} · ${r.left}sn` : r.v >= r.max ? `DÖNÜŞ: ${r.form}` : `Öfke ${r.v}/${r.max}`;
}
const myLevelNow = () => { const m = players[myId]; return (m && m.level) || 0; };
tfBtn.addEventListener('click', () => { if (socket && rageInfo && !rageInfo.on) { sfx.click(); socket.emit('transform'); } });
setInterval(() => { if (rageInfo && rageInfo.on && rageInfo.left > 0) { rageInfo.left--; renderRage(); } }, 1000);
function renderWing() {
  const box = document.getElementById('wingBody'), w = wingInfo;
  if (!w) { box.innerHTML = '<p class="petnone">Kuşanılı kanadın yok.<br><small>Kanat Tüyü boss ve metin taşlarından düşer. Evrim kanadın gücünü ve dönüşüm süresini artırır.</small></p>'; return; }
  const def = ITEMS[w.key];
  let evo;
  if (w.next) { const ok = w.have >= w.next.feather && myYangNow() >= w.next.cost; evo = `<div class="petevo"><b>Evrim: ${esc(w.next.stage)} (x${w.next.mul})</b><small>${w.next.feather} Kanat Tüyü (${w.have}) · ${w.next.cost.toLocaleString('tr-TR')} Yang</small><button id="wingEvoBtn" ${ok ? '' : 'disabled'}>Evrimleştir</button></div>`; }
  else evo = '<div class="petevo"><b>Son kademe: Ölümsüz</b></div>';
  box.innerHTML = `<div class="pethead">${itemIcon(w.key, def, 44)}<div><b style="color:${RARITY[def.rarity]}">${esc(def.name)}</b><small>${esc(w.stage)} · Çarpan x${w.mul}</small></div></div>${evo}<p class="pethint">Öfken dolunca (Sv. 30+) Dönüşüm düğmesi çıkar: kısa süre güçlü forma girersin. Her kanat kademesi +5 sn ekler.</p>`;
}
wingWin.addEventListener('click', (e) => {
  if (e.target.id === 'wingwin' || e.target.closest('#wingX')) { wingWin.classList.remove('open'); return; }
  if (e.target.closest('#wingEvoBtn') && socket) { sfx.click(); socket.emit('wingEvolve'); }
});
// ---------- meslekler paneli ----------
let profInfo = null, profTab = 'alch';
const profWin = document.getElementById('profwin');
function renderProf() {
  const box = document.getElementById('profBody'), d = profInfo;
  profWin.querySelectorAll('.achtabs button').forEach((b) => b.classList.toggle('on', b.dataset.pt === profTab));
  if (!d) { box.innerHTML = '<p class="petnone">Yükleniyor…</p>'; return; }
  const pr = d.profs.find((x) => x.key === profTab);
  const pct = pr.need ? Math.round(pr.xp / pr.need * 100) : 100;
  let h = `<div class="petbar"><i style="width:${pct}%"></i><span>${esc(pr.name)} Sv. ${pr.lv}/${pr.max}${pr.need ? ` · ${pr.xp}/${pr.need}` : ' · SON'}</span></div>`;
  {
    h += `<p class="pethint">${profTab === 'alch' ? 'Yaratıklardan düşen otlarla iksir yap. (Sv. 10+ yaratıklar)' : 'Yaratıklardan düşen cevherlerden değerli eşya üret. (Sv. 10+ yaratıklar)'}</p>`;
    if (profTab === 'alch' && d.herbs) h += `<p class="pethint">Simyacı: her ot %20 şansla 20 iksir olur. Başarısız olursa ot yanar.</p>` + d.herbs.map((x) => `<div class="ach${x.have ? ' ready' : ''}"><div class="achrow"><b>${esc(x.name)} → ${esc(x.pot)} x20</b><small>${x.have} adet</small></div><button data-hb="${x.key}"${x.have ? '' : ' disabled'}>1 ot ver</button> <button data-hb="${x.key}" data-all="1"${x.have ? '' : ' disabled'}>Hepsini ver (20'ye kadar)</button></div>`).join('');
    h += d.recipes.filter((r) => r.prof === profTab).map((r) => {
      const ok = pr.lv >= r.lv && r.in.every((i) => i.have >= i.n);
      return `<div class="ach${ok ? ' ready' : ''}"><div class="achrow"><b>${esc(r.name)}</b><small>Sv. ${r.lv}</small></div><small>${r.in.map((i) => `${esc(i.name)} ${i.have}/${i.n}`).join(' · ')} · ${r.cost.toLocaleString('tr-TR')} Yang</small><button data-cm="${r.key}" ${ok ? '' : 'disabled'}>Üret</button></div>`;
    }).join('');
  }
  box.innerHTML = h;
}
profWin.addEventListener('click', (e) => {
  if (e.target.id === 'profwin' || e.target.closest('#profX')) { profWin.classList.remove('open'); return; }
  const tb = e.target.closest('[data-pt]'); if (tb) { profTab = tb.dataset.pt; renderProf(); return; }
  const hb = e.target.closest('[data-hb]'); if (hb && socket && !hb.disabled) { sfx.click(); socket.emit('alchHerb', hb.dataset.hb, !!hb.dataset.all); return; }
  const c = e.target.closest('[data-cm]'); if (c && socket) { sfx.click(); socket.emit('craftMake', c.dataset.cm); }
});
// ---------- başarım paneli ----------
let achInfo = null, achTab = 'list';
const achWin = document.getElementById('achwin');
function renderAch() {
  const box = document.getElementById('achBody'), d = achInfo;
  achWin.querySelectorAll('.achtabs button').forEach((b) => b.classList.toggle('on', b.dataset.at === achTab));
  if (!d) { box.innerHTML = '<p class="petnone">Yükleniyor…</p>'; return; }
  let h = '';
  if (achTab === 'list') {
    h = d.list.map((a) => {
      const next = a.goals[Math.min(a.done, a.goals.length - 1)], full = a.done >= a.goals.length, pct = Math.min(100, Math.round(a.have / next * 100));
      const can = a.got < a.done;
      return `<div class="ach${can ? ' ready' : ''}"><div class="achrow"><b>${esc(a.name)}</b><small>${a.got}/${a.goals.length}</small></div><small>${esc(a.text)}${full ? ' ✓' : ''}</small><div class="petbar"><i style="width:${full ? 100 : pct}%"></i><span>${Math.min(a.have, next).toLocaleString('tr-TR')}/${next.toLocaleString('tr-TR')}</span></div>${can ? `<button data-ac="${a.key}">Ödülü al · «${esc(a.titles[a.got])}»</button>` : ''}</div>`;
    }).join('');
  } else if (d.weekly) {
    h = `<p class="pethint">Haftalık görevler pazartesi yenilenir.</p>` + d.weekly.list.map((q, i) => {
      const pct = Math.round(q.have / q.need * 100), ok = q.have >= q.need && !q.claimed;
      return `<div class="ach${ok ? ' ready' : ''}"><div class="achrow"><b>${esc(q.name)}</b><small>${q.claimed ? 'Alındı ✓' : ''}</small></div><small>${esc(q.text)}</small><div class="petbar"><i style="width:${pct}%"></i><span>${q.have}/${q.need}</span></div><small>Ödül: ${q.exp.toLocaleString('tr-TR')} tecrübe, ${q.yang.toLocaleString('tr-TR')} yang, Efsun Değiştirme, Pet Yumurtası, Kutsama</small>${ok ? `<button data-wc="${i}">Ödülü al</button>` : ''}</div>`;
    }).join('');
  }
  if (achTab === 'coll') {
    const row = (t, arr) => `<div class="ach"><b>${t} ${arr.filter((x) => x.have).length}/${arr.length}</b><div class="collgrid">${arr.map((x) => `<span class="${x.have ? 'on' : ''}">${esc(x.name)}</span>`).join('')}</div></div>`;
    h = row('Evcil hayvanlar', d.coll.pets) + row('Balıklar', d.coll.fish);
  } else if (achTab === 'titles') {
    h = `<p class="pethint">Seçtiğin unvan adının yanında görünür.</p><div class="collgrid titles"><span class="${d.title ? '' : 'on'}" data-tt="">Unvansız</span>${d.titles.map((t) => `<span class="${d.title === t ? 'on' : ''}" data-tt="${esc(t)}">«${esc(t)}»</span>`).join('')}</div>` + (d.titles.length ? '' : '<p class="petnone">Başarım ödülü alarak unvan kazan.</p>');
  }
  box.innerHTML = h;
}
achWin.addEventListener('click', (e) => {
  if (e.target.id === 'achwin' || e.target.closest('#achX')) { achWin.classList.remove('open'); return; }
  const tb = e.target.closest('[data-at]'); if (tb) { achTab = tb.dataset.at; renderAch(); return; }
  if (!socket) return;
  const c = e.target.closest('[data-ac]'); if (c) { sfx.click(); socket.emit('achClaim', c.dataset.ac); return; }
  const w = e.target.closest('[data-wc]'); if (w) { sfx.click(); socket.emit('weeklyClaim', Number(w.dataset.wc)); return; }
  const t = e.target.closest('[data-tt]'); if (t) { sfx.click(); socket.emit('titleSet', t.dataset.tt || null); }
});
const myYangNow = () => (inv && inv.yang) || 0;
petWin.addEventListener('click', (e) => {
  if (e.target.id === 'petwin' || e.target.closest('#petX')) { petWin.classList.remove('open'); return; }
  if (e.target.closest('#petEvoBtn') && socket) { sfx.click(); socket.emit('petEvolve'); }
});
const menuHandlers = {
  prof: () => { profWin.classList.add('open'); renderProf(); if (socket) socket.emit('profGet'); },
  wing: () => { wingWin.classList.add('open'); renderWing(); if (socket) socket.emit('wingGet'); },
  ach: () => { achWin.classList.add('open'); renderAch(); if (socket) socket.emit('achGet'); },
  pet: () => { petWin.classList.add('open'); renderPet(); if (socket) socket.emit('petGet'); },
  friends: () => document.getElementById('friendBtn').click(),
  char: () => document.getElementById('charBtn').click(),
  skills: () => document.getElementById('skillBtn').click(),
  guild: () => social.openGuild(),
  events: () => social.openEvents(),
  stall: () => social.openMyStall(),
  dungeon: () => social.openDungeon(),
  rank: () => social.openRank(),
  help: () => social.openHelp(),
  guide: () => openGuide(0),
  settings: () => document.getElementById('setBtn').click(),
  depot: () => { if (!currentMap || !currentMap.village) { toast('Depo sadece köylerde açılır.'); return; } if (socket) socket.emit('depotOpen'); },
  mall: () => { if (socket) socket.emit('mallGet'); mallWin.classList.add('open'); renderMall(); },
};
// ---------- başlangıç rehberi: ilk girişte açılır, sonra Menü › Başlangıç Rehberi ----------
const guideEl = document.getElementById('guidewin');
const GUIDE_TABS = ['Sınıfın', 'Beceriler', 'Statü', 'Neredesin', 'Görevler', 'Geliştirme', 'Işınlanma'];
let guideTab = 0;
function openGuide(tab = 0) { guideTab = tab; renderGuide(); guideEl.classList.add('open'); }
function closeGuide() { guideEl.classList.remove('open'); if (socket) socket.emit('guideSeen'); }
function renderGuide() {
  document.getElementById('guideTabs').innerHTML = GUIDE_TABS.map((t, i) => `<button role="tab" data-gt="${i}" class="${i === guideTab ? 'on' : ''}">${i + 1}. ${t}</button>`).join('');
  const c = CLASSES[myClass] || {}, main = { savasci: 'str', sura: 'str', ninja: 'dex', okcu: 'dex', saman: 'int', elf: 'dex' }[myClass] || 'str';
  const route = [0, 9, 12, 10, 13, 11].filter((id) => MAPS[id]);
  let h = '';
  if (guideTab === 0) {
    h = `<h3><span style="width:14px;height:14px;border-radius:50%;background:${c.color}"></span>${esc(c.name || '')}</h3><p>${esc(c.desc || '')}</p>
      <div class="gstats"><span>Temel can<b>${c.hp}</b></span><span>Temel mana<b>${c.mp}</b></span><span>Saldırı katsayısı<b>×${c.atk}</b></span><span>Savunma<b>${c.def}</b></span>
      ${c.crit ? `<span>Kritik<b>%${Math.round(c.crit * 100)}</b></span>` : ''}${c.speed ? `<span>Hız<b>×${c.speed}</b></span>` : ''}<span>Ana özellik<b style="color:${STAT_INFO[main].color}">${STAT_INFO[main].name}</b></span></div>
      <p>Sunucu <b>Sv. 70-99</b> arasıdır: 70. seviyede başlarsın, son seviye 99. Başlangıçta <b>+9 silah, zırh, kolye, küpe ve ayakkabı</b>, ayrıca at, Işınlanma Yüzüğü ve iksirler aldın.</p>`;
  } else if (guideTab === 1) {
    h = `<h3>⚡ Becerilerin</h3><p>Her seviyede 1 beceri puanı kazanırsın. <b>Menü › Beceriler</b> penceresinden puan ver; beceri 17'den sonra M1-M3 olur. Becerileri sağ alttaki kılıcın çevresindeki düğmelerden kullanırsın.</p>` +
      mySkills().map((sk) => `<div class="gskill"><i style="background:${sk.color || '#e8b54a'}">${esc((sk.name || '?')[0])}</i><span><b>${esc(sk.name)}</b> <small>· Mana ${sk.mp} · ${Math.round((sk.cd || 0) / 1000)} sn</small><br><small>${esc(sk.desc || '')}</small></span></div>`).join('');
  } else if (guideTab === 2) {
    h = `<h3>🧍 Statü puanları</h3><p>Her seviyede <b>3 durum puanı</b> kazanırsın. Karakter penceresini (👤 ya da <b>K</b>) açıp + düğmelerine bas. Bir özellik en fazla 90 olur.</p><ul>` +
      ['str', 'vit', 'int', 'dex'].map((k) => `<li><b style="color:${STAT_INFO[k].color}">${STAT_INFO[k].name}</b>: ${STAT_INFO[k].desc(main)}${k === main ? ' <b>← senin ana özelliğin</b>' : ''}</li>`).join('') +
      `</ul><h4>Öneri</h4><p>Puanların çoğunu <b style="color:${STAT_INFO[main].color}">${STAT_INFO[main].name}</b>'e ver (saldırı), kalanını <b style="color:${STAT_INFO.vit.color}">CANLILIK</b>'a (can). ${main !== 'int' ? 'Zekâ sadece mana içindir, az yeter.' : 'Biraz Çeviklik kritik şansını artırır.'}</p>`;
  } else if (guideTab === 3) {
    const here = currentMap ? currentMap.id : 0;
    h = `<h3>📍 Neredesin?</h3><p>Şu an <b>${esc(currentMap ? currentMap.name : '')}</b> haritasındasın${currentMap && currentMap.minLevel > 1 ? ` (Sv. ${currentMap.minLevel}+)` : ''}.</p>
      <div class="gmap">${route.map((id) => `<span class="${id === here ? 'here' : ''}">${esc(MAPS[id].name)}${MAPS[id].minLevel > 1 ? ' · ' + MAPS[id].minLevel : ''}</span>`).join('<em>→</em>')}</div>
      <ul><li><b>Atabis Köyü</b>: demirci, dükkân (kırmızı/mavi iksir), depo, kostümcü, ışınlayıcı.</li>
      <li><b>Metin haritaları</b> (Volkan, Kale, Lanetli Harabe): sadece metin taşları. Taş kır → tecrübe, efsun nesnesi, yeşil iksir, yaprak, iksir.</li>
      <li><b>Boss vadileri</b>: oyunun en güçlü boss'ları, çok sayıda; en hızlı level buradan gelir. Grupla gir!</li></ul>
      <p>Haritanın kenarındaki mavi geçitlerden bir sonraki haritaya geçersin. Sağ üstteki küçük harita yönünü gösterir.</p>`;
  } else if (guideTab === 4) {
    h = `<h3>📜 Görevler</h3><p><b>Menü › Görevler</b> penceresinde iki tür görev var:</p><ul>
      <li><b>Günlük görevler</b>: canavar kes, metin kır, boss yen… Bitince ödülü aynı pencereden al. Her gün yenilenir.</li>
      <li><b>Ana görevler</b>: seviyen gelince kendiliğinden başlar (çanta sayfaları, Savaş Kaplanı). İlerleme canavar, metin ve boss ile artar; bitince <b>Ödülü al</b>.</li>
      <li>Köydeki NPC'lere dokununca (adının üstünde ünlem) konuşur ve görev verir.</li></ul><p>Menü düğmesindeki kırmızı sayı, alınmayı bekleyen ödül olduğunu gösterir.</p>`;
  } else if (guideTab === 5) {
    h = `<h3>⚒️ Ekipman ve geliştirme</h3><h4>Demirci (köyde)</h4><ul>
      <li>Eşyanı <b>+0'dan +9'a</b> yükselt. +4'ten sonra başarısız olursa artı düşer; <b>Kutsama Kağıdı</b> bunu önler.</li>
      <li>+6'dan sonra her basamak <b>3'er Kırmızı, Yeşil ve Mor Yaprak</b> ister (metin taşlarından düşer).</li></ul>
      <h4>+10 ile +15</h4><ul><li>Evrimi olmayan <b>Sv. 70+ son kademe</b> eşyalar +15'e kadar çıkar. +10'dan sonra şans düşer, her yükseltmede 5'er renk yaprak gerekir. +5'ten itibaren her seviyenin kendi aurası vardır; +15 gökkuşağı gibi parlar.</li><li><b>Takım bonusu:</b> aynı kademeden 2, 4, 6, 8 parça giyince ek can, saldırı, savunma ve beceri hasarı gelir (Karakter penceresi).</li></ul>
      <h4>+9 sonrası: Evrim</h4><ul><li>+9 olan silah, zırh, kolye, küpe, ayakkabı, miğfer, kalkan ve bilezik <b>Evrimleştir</b> ile bir üst eşyaya dönüşür: daha güçlü ve <b>tamamen farklı görünümlü</b>.</li>
      <li>Zırh: Gök Paladin → Altın Pullu → Kızıl Pullu → Yıldızdökme → Altın Paladin → Ejder Plaka. Kılıç: Kanatlı → Ayaz → Ayaz Büyük → Magma → Magma Büyük → Ejderarması Çekici.</li>
      <li>Gerekenler: 3'er yaprak, <b>5 inci</b> ve Yang. Şans %60; başarısız olursa +9 kalır, efsun ve taşlar korunur.</li></ul>
      <h4>İnci dönüştürme</h4><p>Balıkları aç (her balıkta %25 inci). Envanterde inciye dokun → <b>Dönüştür</b>: 5 Beyaz → 1 Mavi, 5 Mavi → 1 Kırmızı, 5 Kırmızı → 3 Kutsama Kağıdı + 2 Efsun Değiştirme.</p>
      <h4>Efsun ve ruh taşları</h4><p>Efsun Nesnesi eşyaya rastgele güç ekler (en fazla 5), Efsun Değiştirme yeniden belirler. Ruh taşları silaha ya da zırha takılır.</p>`;
  } else {
    h = `<h3>🌀 Işınlanma ve haritalar</h3><ul><li><b>Işınlanma Yüzüğü</b> (çantanda): dokun → Kullan. Her yerden ışınlanma penceresi açılır, istediğin haritaya git. Yüzük bitmez.</li>
      <li>Köydeki <b>ışınlayıcı taşa</b> dokunarak da ışınlanırsın.</li><li>Işınlanınca açık pencereler kendiliğinden kapanır.</li>
      <li>Her haritanın seviye sınırı var; seviyen yetmezse giremezsin.</li><li>Ölürsen köyde ya da 5 saniye sonra olduğun yerde yarım canla doğarsın.</li>
      <li><b>At</b>: sol üstteki at düğmesi ya da At Mührü ile bin; %60 daha hızlısın.</li></ul>
      <div class="gmap">${route.map((id) => `<span>${esc(MAPS[id].name)}${MAPS[id].minLevel > 1 ? ' · Sv. ' + MAPS[id].minLevel : ''}</span>`).join('')}</div>`;
  }
  document.getElementById('guideBody').innerHTML = h;
  document.getElementById('guidePrev').disabled = guideTab === 0;
  document.getElementById('guideNext').textContent = guideTab === GUIDE_TABS.length - 1 ? 'Oyuna başla' : 'İleri ›';
}
document.getElementById('guideTabs').addEventListener('click', (e) => { const b = e.target.closest('[data-gt]'); if (b) { guideTab = Number(b.dataset.gt); renderGuide(); } });
document.getElementById('guidePrev').addEventListener('click', () => { if (guideTab > 0) { guideTab--; renderGuide(); } });
document.getElementById('guideNext').addEventListener('click', () => { if (guideTab < GUIDE_TABS.length - 1) { guideTab++; renderGuide(); } else closeGuide(); });
document.getElementById('guideX').addEventListener('click', closeGuide);
// ışınlanınca / harita değişince açık pencereler kapanır (ölüm, giriş ödülü, krallık seçimi ve rehber hariç)
const KEEP_OPEN = new Set(['dead', 'rewardwin', 'empirewin', 'guidewin', 'installHelp']);
function closeAllWindows() {
  document.querySelectorAll('.modal.open').forEach((el) => { if (!KEEP_OPEN.has(el.id)) el.classList.remove('open'); });
  invEl.classList.remove('open'); selected = null; detailEl.classList.remove('open');
  shopKind = null;
  document.querySelectorAll('#pmenu.open').forEach((el) => el.classList.remove('open'));
}
// ---------- nesne market (Ejder Parası) ----------
let mallData = null, mallCat = 'Güçlendirme';
const mallWin = document.getElementById('mallwin');
function renderMall() {
  if (!mallWin.classList.contains('open')) return;
  const d = mallData;
  document.getElementById('mallEp').textContent = d ? d.ep.toLocaleString('tr-TR') : '…';
  if (!d) return;
  const cats = [...new Set(d.items.map((x) => x.cat))];
  if (!cats.includes(mallCat)) mallCat = cats[0];
  document.getElementById('mallTabs').innerHTML = cats.map((c) => `<button data-mcat="${esc(c)}" class="${c === mallCat ? 'on' : ''}">${esc(c)}</button>`).join('');
  document.getElementById('mallList').innerHTML = d.items.filter((x) => x.cat === mallCat).map((x) => {
    const def = ITEMS[x.key]; if (!def) return '';
    return `<div class="srow">${itemIcon(x.key, def, 22)}<span class="grow"><b style="color:${RARITY[def.rarity]}">${esc(def.name)}</b><br><small>${esc(def.desc || statText(def))}</small></span>` +
      `<button data-mbuy="${x.key}" ${d.ep >= x.price ? '' : 'disabled'}>${x.price} EP</button></div>`;
  }).join('');
}
mallWin.addEventListener('click', (e) => {
  if (e.target.id === 'mallwin' || e.target.closest('#mallX')) { mallWin.classList.remove('open'); return; }
  const c = e.target.closest('[data-mcat]'); if (c) { mallCat = c.dataset.mcat; sfx.click(); renderMall(); return; }
  const b = e.target.closest('[data-mbuy]'); if (b && socket) { const def = ITEMS[b.dataset.mbuy]; askBox(`${def.name} satın alınsın mı?`, (ok) => { if (ok) socket.emit('mallBuy', { key: b.dataset.mbuy }); }, 'Satın al', 'Vazgeç'); }
});
// ---------- depo ----------
let depotData = null;
const depotWin = document.getElementById('depotwin');
function slotHtml(it, attr) {
  const def = ITEMS[it.key] || { name: '?', rarity: 0 };
  return `<button class="slot" ${attr} aria-label="${esc(itemName(it, def))}" style="border-color:${RARITY[def.rarity]}66">${itemIcon(it.key, def)}${it.n > 1 ? `<i class="cnt">${it.n}</i>` : ''}${it.up ? `<i class="upb">+${it.up}</i>` : ''}</button>`;
}
function renderDepot() {
  if (!depotData) return;
  const d = depotData;
  let h = d.items.map((it, i) => slotHtml(it, `data-dtake="${i}"`)).join('');
  for (let i = d.items.length; i < d.size; i++) h += '<div class="slot" aria-hidden="true"></div>';
  document.getElementById('depotGrid').innerHTML = h;
  document.getElementById('depotCount').textContent = `(${d.items.length}/${d.size})`;
  document.getElementById('depotInv').innerHTML = inv.inventory.map((it) => slotHtml(it, `data-dput="${it.uid}"`)).join('') || '<small class="muted">Çantan boş.</small>';
  document.getElementById('depotYang').textContent = d.yang.toLocaleString('tr-TR');
}
depotWin.addEventListener('click', (e) => {
  if (e.target.id === 'depotwin' || e.target.closest('#depotX')) { depotWin.classList.remove('open'); return; }
  const t = e.target.closest('[data-dtake]'); if (t && socket) { socket.emit('depotTake', +t.dataset.dtake); sfx.click(); return; }
  const pt = e.target.closest('[data-dput]'); if (pt && socket) { socket.emit('depotPut', +pt.dataset.dput); sfx.click(); return; }
  const n = Math.floor(Number(document.getElementById('depotYangN').value) || 0);
  if (e.target.closest('#depotYangPut') && n > 0 && socket) socket.emit('depotYang', { dir: 'put', n });
  if (e.target.closest('#depotYangTake') && n > 0 && socket) socket.emit('depotYang', { dir: 'take', n });
});
export function onMenu(key, fn) { menuHandlers[key] = fn; }
function partyLabels(pt) {
  const ids = new Set(pt ? pt.members.map((m) => m.id) : []);
  for (const p of Object.values(players)) if (p.label && !p.npc && p.id !== myId) p.label.el.classList.toggle('party', ids.has(p.id));
}
settings.setup({
  sfx, toast, askBox,
  setCamZoom: (z) => { camZoom = Math.max(ZMIN, Math.min(ZMAX, z)); },
  // grafik: 0 düşük (telefonlar için hızlı), 1 normal, 2 yüksek
  setQuality: (q) => {
    // bilgisayarda ekran çözünürlüğünün üstünde çizilir (kenarlar ve dokular daha keskin), gölgeler daha net
    const r = HQ_CHARS ? Math.max(window.devicePixelRatio, [1, 1.5, 2][q] || 1.5) : Math.min(window.devicePixelRatio, [0.85, 1.5, 2.25][q] || 1.5);
    baseRatio = Math.min(r, 2.5); resScale = 1; applyRatio(); setMapQuality(q);
    const sm = HQ_CHARS && q >= 1 ? 2048 : 1024;
    if (sun.shadow.mapSize.x !== sm) { sun.shadow.mapSize.set(sm, sm); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
  },
  leave: () => { try { if (socket) socket.disconnect(); } catch (e) { /* yok say */ } },
});
social.setup({
  myId: () => myId, esc, toast, askBox, itemIcon, sfx, get ITEMS() { return ITEMS; }, inventory: () => inv.inventory, yang: () => inv.yang, myName: () => myName, tutStats: () => tutStats,
  onParty: partyLabels,
  inWarMap: () => !!(currentMap && currentMap.war),
  inWbMap: () => !!(currentMap && currentMap.worldBoss),
  myLevel: () => myLevel,
  onWar: () => refreshFoes(),
  onEmpire: (n) => { myEmpire = n; const me = players[myId]; if (me) setEmpireTag(me, n); refreshFoes(); },
  menuAction: (k) => { if (menuHandlers[k]) menuHandlers[k](); else toast(`${MENU_SOON[k] || k} çok yakında!`); },
});
