// Gerçekçi envanter simgeleri: her eşya, küçük bir ikinci çizicide ışıklandırılmış 3D modeliyle
// çizilip resme dönüştürülür (bir kez; sonra önbellekten gelir). Çizilene kadar eski SVG simge görünür.
import * as THREE from 'three';

const SIZE = (typeof window !== 'undefined' && window.__ICON_SIZE) || 112;
let renderer = null, scene = null, camera = null, failed = false;
const cache = {};        // anahtar -> dataURL
const pending = new Set();
const queue = [];
let onReady = null, readyTimer = null;

export function onIconsReady(cb) { onReady = cb; }

function setup() {
  if (renderer || failed) return !!renderer;
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1);
    renderer.setSize(SIZE, SIZE, false);
    renderer.setClearColor(0x000000, 0);
    if (THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;
    scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight('#fff6e8', '#3a3328', 1.4));
    const key = new THREE.DirectionalLight('#fff1d6', 2.6); key.position.set(2, 3, 4); scene.add(key);
    const rim = new THREE.DirectionalLight('#9fc8ff', 1.6); rim.position.set(-3, 1.5, -3); scene.add(rim);
    const fill = new THREE.DirectionalLight('#ffffff', 0.6); fill.position.set(-2, -1, 3); scene.add(fill);
    camera = new THREE.PerspectiveCamera(28, 1, 0.01, 100);
    return true;
  } catch (e) {
    console.warn('Simge çizici açılamadı, düz simgeler kullanılacak', e);
    failed = true; renderer = null;
    return false;
  }
}

// key: eşya anahtarı; build(): THREE.Object3D döndürür (userData.ready varsa model yüklenince çizilir)
export function iconURL(key, build, pose) {
  if (cache[key]) return cache[key];
  if (failed) return null;
  if (!pending.has(key)) { pending.add(key); queue.push({ key, build, pose }); }
  return null;
}

const _box = new THREE.Box3(), _c = new THREE.Vector3(), _s = new THREE.Vector3();
async function draw(job) {
  let obj;
  try { obj = job.build(); } catch (e) { console.warn('Simge modeli kurulamadı', job.key, e); pending.delete(job.key); return; }
  if (!obj) { pending.delete(job.key); return; }
  // içindeki model(ler) yüklensin
  const waits = [];
  obj.traverse((o) => { if (o.userData && o.userData.ready) waits.push(o.userData.ready); });
  if (waits.length) await Promise.all(waits);
  const holder = new THREE.Group();
  const pose = job.pose || {};
  holder.rotation.set(pose.rx || 0, pose.ry || 0, pose.rz || 0);
  holder.add(obj);
  scene.add(holder);
  holder.updateMatrixWorld(true);
  _box.setFromObject(holder);
  _box.getCenter(_c); _box.getSize(_s);
  holder.position.sub(_c);
  const r = Math.max(_s.x, _s.y, _s.z) * 0.62 / (pose.zoom || 1);
  const dist = r / Math.tan((camera.fov || 28) * Math.PI / 360) * 1.05;
  camera.position.set(dist * 0.18, dist * 0.22, dist);
  camera.lookAt(0, 0, 0);
  // koyu camlı modeller (iksir şişeleri) için simgeye özel ışık; çizimden sonra eski haline döner
  const lit = pose.light ? scene.children.filter((o) => o.isLight) : [];
  for (const l of lit) l.intensity *= pose.light;
  renderer.render(scene, camera);
  for (const l of lit) l.intensity /= pose.light;
  try { cache[job.key] = renderer.domElement.toDataURL('image/png'); } catch (e) { /* yok say */ }
  scene.remove(holder);
  pending.delete(job.key);
  // ekrandaki pencereleri toplu yenile
  if (onReady && !readyTimer) readyTimer = setTimeout(() => { readyTimer = null; onReady(); }, 120);
}

// her karede en fazla iki simge çiz (oyun takılmasın)
let busy = 0;
export function pumpIcons() {
  if (!queue.length || busy >= 2) return;
  if (!setup()) { queue.length = 0; return; }
  while (queue.length && busy < 2) {
    const job = queue.shift();
    busy++;
    draw(job).finally(() => { busy--; });
  }
}

// ---------- kodla kurulan eşya modelleri (dosyası olmayanlar) ----------
const std = (color, metal = 0.6, rough = 0.35, extra = {}) => new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rough, ...extra });
const glow = (color, k = 1) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.3 });

export function bootsMesh(def) {
  const g = new THREE.Group();
  const leather = std('#5a3d24', 0.05, 0.75), metal = std(def.color, 0.8, 0.28), trim = std(def.trim || '#e8b54a', 0.9, 0.25);
  for (const s of [-1, 1]) {
    const b = new THREE.Group(); b.position.x = s * 0.16; b.rotation.y = s * 0.12;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.3, 14), leather); shaft.position.y = 0.2;
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.088, 0.06, 14), metal); cuff.position.y = 0.34;
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.08, 0.28), leather); foot.position.set(0, 0.04, 0.07);
    const toe = new THREE.Mesh(new THREE.SphereGeometry(0.078, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), metal); toe.scale.set(1, 0.7, 1.2); toe.position.set(0, 0.04, 0.19);
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.03), metal); shin.position.set(0, 0.22, 0.085);
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.083, 0.008, 6, 18), trim); strap.rotation.x = Math.PI / 2; strap.position.y = 0.14;
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.3), std('#2a2018', 0, 0.9)); sole.position.set(0, 0.0, 0.07);
    b.add(shaft, cuff, foot, toe, shin, strap, sole);
    // üst kademeler (evrim zinciri): zırhlı dizlik, kanatçık ve parlayan taş — her basamak daha gösterişli
    const t = def.tier || 0;
    if (t >= 9) { const knee = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), metal); knee.rotation.x = Math.PI / 2; knee.position.set(0, 0.36, 0.07); b.add(knee); }
    if (t >= 11) for (const k of [0, 1]) { const wing = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.18, 4), trim); wing.position.set(s * 0.09, 0.3 - k * 0.07, -0.02); wing.rotation.z = -s * 1.2; b.add(wing); }
    if (t >= 12) { const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.035, 0), glow(t >= 14 ? '#ff4a2a' : t >= 13 ? '#b06bff' : '#7fd0ff', 0.9)); gem.position.set(0, 0.25, 0.105); b.add(gem); }
    g.add(b);
  }
  return g;
}
export function braceletMesh(def) {
  const g = new THREE.Group();
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.06, 16, 40), std(def.color, 0.9, 0.22));
  band.scale.z = 1.6;
  const inner = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.025, 8, 40), std(def.trim || '#e8b54a', 1, 0.2)); inner.position.z = 0.07;
  const inner2 = inner.clone(); inner2.position.z = -0.07;
  g.add(band, inner, inner2);
  const gemColor = def.rarity >= 3 ? '#ff3b5c' : def.rarity >= 2 ? '#7fb3ff' : '#7be08f';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(i === 0 ? 0.07 : 0.04, 0), glow(gemColor, i === 0 ? 0.8 : 0.4));
    gem.position.set(Math.cos(a) * 0.36, Math.sin(a) * 0.36, 0);
    g.add(gem);
  }
  g.rotation.x = 0.9;
  return g;
}
export function earringMesh(def) {
  const g = new THREE.Group();
  const gold = std(def.trim || '#e8b54a', 1, 0.2);
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.014, 8, 24, Math.PI * 1.4), gold); hook.position.y = 0.38; hook.rotation.z = -0.4;
  const link = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 6), gold); link.position.y = 0.22;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.06, 8), std(def.color, 0.9, 0.25)); cap.position.y = 0.13;
  const gemColor = def.rarity >= 3 ? '#ff3b5c' : def.rarity >= 2 ? '#8a7dff' : '#4fd1c5';
  const drop = new THREE.Mesh(new THREE.SphereGeometry(0.1, 20, 14), glow(gemColor, 0.5)); drop.scale.y = 1.5; drop.position.y = -0.02;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.12, 12), glow(gemColor, 0.5)); tip.rotation.x = Math.PI; tip.position.y = -0.18;
  g.add(hook, link, cap, drop, tip);
  return g;
}
// kolye: altın zincir, ortada taşlı madalyon
export function necklaceMesh(def) {
  const g = new THREE.Group();
  const gold = std(def.trim || '#e8b54a', 1, 0.2);
  const chain = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.016, 8, 48, Math.PI * 1.25), gold);
  chain.rotation.z = -Math.PI * 1.125;   // yay aşağı sarkar chain.position.y = 0.18;
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI / 2 - Math.PI * 0.55 + (i / 8) * Math.PI * 1.1;
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), std(def.color, 0.7, 0.3));
    b.position.set(Math.cos(a) * 0.34, 0.18 + Math.sin(a) * 0.34, 0.01); g.add(b);
  }
  const gemColor = def.rarity >= 3 ? '#ff3b5c' : def.rarity >= 2 ? '#8a7dff' : '#4fd1c5';
  const frame = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 10, 28), gold); frame.position.y = -0.24;
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 1), glow(gemColor, 0.6)); gem.position.y = -0.24; gem.scale.set(1, 1.2, 0.6);
  const bail = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.012, 6, 14), gold); bail.position.y = -0.1;
  g.add(chain, frame, gem, bail);
  // evrim zinciri: her basamakta yan sarkaçlar, kanatlar ve büyüyen taş
  const t = def.tier || 0, tc = t >= 14 ? '#ff4a2a' : t >= 13 ? '#b06bff' : t >= 12 ? '#ff7a3a' : t >= 11 ? '#7fd0ff' : gemColor;
  gem.material = glow(tc, 0.7);
  if (t >= 10) for (const sx of [-1, 1]) {
    const pd = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), glow(tc, 0.5)); pd.position.set(sx * 0.17, -0.12, 0); pd.scale.y = 1.6; g.add(pd);
  }
  if (t >= 12) for (const sx of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.22, 4), gold); w.position.set(sx * 0.15, -0.26, -0.01); w.rotation.z = sx * 1.9; g.add(w);
  }
  if (t >= 13) { const halo = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.01, 6, 32), glow(tc, 0.8)); halo.position.y = -0.24; g.add(halo); }
  if (t >= 14) gem.scale.multiplyScalar(1.35);
  return g;
}
export function potionMesh(def) {
  const g = new THREE.Group();
  const liquid = def.color || '#ff3b2f';
  const glass = new THREE.MeshStandardMaterial({ color: '#e8f4ff', metalness: 0.1, roughness: 0.05, transparent: true, opacity: 0.35 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.26, 24, 18), glass); body.position.y = 0.26;
  const fluid = new THREE.Mesh(new THREE.SphereGeometry(0.23, 24, 18, 0, Math.PI * 2, Math.PI * 0.25, Math.PI * 0.75), glow(liquid, 0.55)); fluid.position.y = 0.26;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.18, 14), glass); neck.position.y = 0.56;
  const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.09, 12), std('#8a5a32', 0, 0.85)); cork.position.y = 0.69;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.015, 6, 18), std('#e8b54a', 1, 0.25)); ring.rotation.x = Math.PI / 2; ring.position.y = 0.48;
  const shine = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff' })); shine.position.set(-0.12, 0.36, 0.17);
  g.add(fluid, body, neck, cork, ring, shine);
  return g;
}
export function crystalMesh(color, big = false) {
  const g = new THREE.Group();
  const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), glow(color, 0.7)); c.scale.y = 1.6;
  g.add(c);
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), glow(color, 0.5)); s.scale.y = 1.6;
    const a = i / 4 * Math.PI * 2; s.position.set(Math.cos(a) * 0.3, -0.25, Math.sin(a) * 0.3); s.rotation.z = Math.cos(a) * 0.5;
    g.add(s);
  }
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, 0.08, 8), std('#3a3328', 0.3, 0.7)); base.position.y = -0.36;
  if (big) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.02, 6, 30), std('#e8b54a', 1, 0.2)); ring.rotation.x = Math.PI / 2; ring.position.y = -0.05; g.add(ring); }
  g.add(base);
  return g;
}
// balıklar: her türün kendi biçimi ve deseni (Metin2 gibi tanınır)
const FISH_LOOK = {
  hamsi: { L: 0.5, H: 0.14, W: 0.09, back: '#2f6f9a', belly: '#e8f0f4', fin: '#7fa8c0', fork: 0.9 },
  sazan: { L: 0.5, H: 0.25, W: 0.15, back: '#7a5a1e', belly: '#f0d27a', fin: '#b0602a', scales: '#5a3e10', barbel: true },
  alabalik: { L: 0.52, H: 0.2, W: 0.12, back: '#4a5e3a', belly: '#f4ece0', fin: '#9a8a6a', stripe: '#e8708a', spots: '#1a1a14' },
  levrek: { L: 0.55, H: 0.22, W: 0.12, back: '#3c4a56', belly: '#e4e8ea', fin: '#6a7884', bars: '#26303a', spiny: true },
  yayin: { L: 0.62, H: 0.17, W: 0.17, back: '#2e3228', belly: '#a8a490', fin: '#3a3e34', whiskers: true, flatHead: true },
};
const FISH_BY_KEY = { b_hamsi: 'hamsi', b_sazan: 'sazan', b_alabalik: 'alabalik', b_levrek: 'levrek', b_yayin: 'yayin' };
export function fishMesh(def) {
  const color = typeof def === 'string' ? def : def && def.color;
  const kind = (def && typeof def === 'object' && (def.fish || FISH_BY_KEY[def.key])) || 'hamsi';
  const F = FISH_LOOK[kind] || { ...FISH_LOOK.hamsi, back: color || '#5a7a8a' };
  const g = new THREE.Group();
  // gövde: uzatılmış küre, kuyruğa doğru incelir; renkler köşe başına (sırt koyu, karın açık, desenler)
  const geo = new THREE.SphereGeometry(1, 32, 18);
  const pos = geo.attributes.position, cols = [];
  const cB = new THREE.Color(F.back), cY = new THREE.Color(F.belly), tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const t = (x + 1) / 2;                                    // 0 kuyruk, 1 baş
    const taper = Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.95)), 0.75);
    let yy = y * F.H * taper, zz = z * F.W * taper;
    if (F.flatHead && t > 0.7) { yy *= 1 - (t - 0.7) * 0.9; zz *= 1 + (t - 0.7) * 0.6; }
    pos.setXYZ(i, x * F.L, yy + (kind === 'sazan' ? Math.max(0, y) * 0.06 * taper : 0), zz);
    const k = THREE.MathUtils.smoothstep(y, -0.35, 0.45);
    tmp.copy(cY).lerp(cB, k);
    if (F.stripe && Math.abs(y + 0.02) < 0.16 && t > 0.15 && t < 0.85) tmp.lerp(new THREE.Color(F.stripe), 0.75);
    if (F.spots && y > -0.1 && Math.sin(x * 37) * Math.sin(y * 29 + z * 11) > 0.72) tmp.set(F.spots);
    if (F.bars && y > -0.15 && t > 0.2 && t < 0.8 && Math.sin(t * 40) > 0.55) tmp.lerp(new THREE.Color(F.bars), 0.7);
    if (F.scales && (Math.sin(x * 46 + y * 18) * Math.sin(z * 30 + y * 26) > 0.6)) tmp.lerp(new THREE.Color(F.scales), 0.35);
    if (t > 0.86 && y > -0.2) tmp.multiplyScalar(0.85);    // kafa biraz koyu
    cols.push(tmp.r, tmp.g, tmp.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  const body = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.45, roughness: 0.32 }));
  body.castShadow = true; g.add(body);
  const finMat = new THREE.MeshStandardMaterial({ color: F.fin, metalness: 0.2, roughness: 0.5, side: THREE.DoubleSide, transparent: true, opacity: 0.92 });
  // kuyruk: çatal
  const tail = new THREE.Shape(); const fk = F.fork || 0.5;
  tail.moveTo(0, 0); tail.lineTo(-F.L * 0.42, F.H * 1.25); tail.lineTo(-F.L * (0.42 - fk * 0.22), 0); tail.lineTo(-F.L * 0.42, -F.H * 1.25); tail.lineTo(0, 0);
  const tm = new THREE.Mesh(new THREE.ShapeGeometry(tail), finMat); tm.position.x = -F.L * 0.86; g.add(tm);
  // sırt yüzgeci (levrekte dikenli)
  const dor = new THREE.Shape(); dor.moveTo(-F.L * 0.35, 0);
  if (F.spiny) { for (let i = 0; i <= 6; i++) dor.lineTo(-F.L * 0.35 + i * F.L * 0.09, (i % 2 ? 0.45 : 1) * F.H * 0.9); dor.lineTo(F.L * 0.25, 0); }
  else { dor.quadraticCurveTo(-F.L * 0.1, F.H * 1.1, F.L * 0.2, 0); }
  const dm = new THREE.Mesh(new THREE.ShapeGeometry(dor), finMat); dm.position.y = F.H * 0.85; g.add(dm);
  // göğüs ve karın yüzgeçleri
  for (const sz of [-1, 1]) {
    const pf = new THREE.Mesh(new THREE.ConeGeometry(F.H * 0.35, F.L * 0.3, 3), finMat);
    pf.rotation.set(sz * 0.5, 0, 2.3); pf.scale.z = 0.25; pf.position.set(F.L * 0.42, -F.H * 0.35, sz * F.W * 0.8); g.add(pf);
  }
  // göz
  for (const sz of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(F.H * 0.12, 10, 8), new THREE.MeshStandardMaterial({ color: '#e8d890', metalness: 0.3, roughness: 0.2 }));
    eye.position.set(F.L * 0.74, F.H * 0.25, sz * F.W * 0.62);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(F.H * 0.09, 8, 6), new THREE.MeshBasicMaterial({ color: '#0a0a0a' }));
    pupil.position.set(F.H * 0.04, 0, sz * F.H * 0.08); eye.add(pupil); g.add(eye);
  }
  // bıyıklar: yayın balığında uzun, sazanda kısa
  if (F.whiskers || F.barbel) {
    const wm = new THREE.MeshStandardMaterial({ color: F.fin, roughness: 0.6 });
    const n = F.whiskers ? 2 : 1, len = F.whiskers ? F.L * 0.55 : F.L * 0.12;
    for (const sz of [-1, 1]) for (let i = 0; i < n; i++) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.012, len, 5), wm);
      w.geometry.translate(0, -len / 2, 0);
      w.position.set(F.L * 0.95, -F.H * 0.1 - i * F.H * 0.15, sz * F.W * 0.5);
      w.rotation.set(sz * (0.5 + i * 0.4), 0, -0.9 - i * 0.3); g.add(w);
    }
  }
  g.rotation.z = 0.2;
  return g;
}
export function pearlMesh(color) {
  const g = new THREE.Group();
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), std('#c9b8a0', 0.2, 0.6, { side: THREE.DoubleSide }));
  shell.scale.y = 0.35; shell.rotation.x = Math.PI;
  const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.17, 24, 18), std(color || '#f4f1e8', 0.3, 0.12)); pearl.position.y = 0.05;
  g.add(shell, pearl);
  return g;
}
export function shellMesh() {
  const g = new THREE.Group();
  const m = std('#8a7a68', 0.15, 0.7, { side: THREE.DoubleSide });
  const a = new THREE.Mesh(new THREE.SphereGeometry(0.4, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), m); a.scale.y = 0.3;
  const b = a.clone(); b.rotation.x = Math.PI - 0.5; b.position.set(0, 0.05, -0.15);
  g.add(a, b);
  return g;
}
export function rodMesh() {
  const g = new THREE.Group();
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.03, 1.4, 8), std('#8a5a32', 0, 0.6)); rod.rotation.z = -0.7;
  const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 14), std('#c9d1d9', 0.9, 0.25)); reel.rotation.x = Math.PI / 2; reel.position.set(-0.32, -0.25, 0.04);
  g.add(rod, reel);
  return g;
}
export function wormMesh() {
  const g = new THREE.Group();
  const m = std('#d97a7a', 0.05, 0.6);
  for (let i = 0; i < 8; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), m); s.position.set(Math.cos(i * 0.7) * 0.25, i * 0.03, Math.sin(i * 0.7) * 0.25); g.add(s); }
  return g;
}
export function medalMesh() {
  const g = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.06, 32), std('#c9a35a', 1, 0.25)); disc.rotation.x = Math.PI / 2;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.03, 8, 32), std('#8a6a3a', 1, 0.3));
  const horse = new THREE.Mesh(new THREE.TorusKnotGeometry(0.12, 0.03, 40, 6), std('#6b4a2e', 0.6, 0.4)); horse.position.z = 0.05;
  g.add(disc, rim, horse);
  return g;
}

export function ringMesh(color = '#4fd1c5') {
  const g = new THREE.Group();
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.06, 16, 40), std('#e8b54a', 1, 0.18));
  const setting = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.08, 8), std('#e8b54a', 1, 0.2)); setting.position.y = 0.3;
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), glow(color, 0.9)); gem.position.y = 0.4; gem.scale.y = 0.8;
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.012, 6, 30), glow(color, 1.2)); halo.position.y = 0.4; halo.rotation.x = Math.PI / 2;
  g.add(band, setting, gem, halo);
  g.rotation.x = 0.35;
  return g;
}
// ruh taşı: parlak yüzeyli yuvarlak taş, içinde ışıyan çekirdek, dereceye göre altın halka
export function spiritStoneMesh(color, grade = 0, type) {
  const g = new THREE.Group();
  const rings = () => { for (let i = 0; i < grade; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.4 + i * 0.045, 0.012, 6, 36), std('#e8b54a', 1, 0.2)); r.rotation.x = Math.PI / 2 + 0.35; r.rotation.y = i * 0.5; g.add(r); } };
  if (type === 'delme') {          // delme taşı: altın burgulu matkap ucu, parlayan çekirdek
    const drill = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.75, 8, 1), std('#ffd23f', 0.95, 0.2, { emissive: '#ff9d00', emissiveIntensity: 0.35 })); drill.position.y = 0.05; g.add(drill);
    for (let i = 0; i < 3; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.17 - i * 0.045, 0.026, 6, 20), std('#fff1a8', 1, 0.15)); t.rotation.x = Math.PI / 2; t.position.y = -0.12 + i * 0.2; g.add(t); }
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.1, 8), std('#4a4a56', 0.8, 0.35)); base.position.y = -0.34; g.add(base);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.08), glow('#fff3b0', 1.2)); core.position.y = -0.2; g.add(core);
    g.rotation.z = -0.4; rings(); return g;
  }
  if (type === 'kirma') {          // kırma taşı: çatlak kızıl kristal, içinden alev gibi ışık sızar
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), std('#9c1d1d', 0.4, 0.2, { flatShading: true, emissive: '#ff2a1a', emissiveIntensity: 0.35 })); gem.scale.set(1, 1.35, 1); g.add(gem);
    for (const [x, z, h, a] of [[0.24, 0.1, 0.4, 0.5], [-0.24, 0.0, 0.34, -0.5], [0.04, -0.26, 0.3, 0.2]]) { const s = new THREE.Mesh(new THREE.ConeGeometry(0.07, h, 5), std('#ff6a4a', 0.3, 0.25, { flatShading: true, emissive: '#ff4a2a', emissiveIntensity: 0.5 })); s.position.set(x, -0.12, z); s.rotation.z = -a; g.add(s); }
    const crack = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.6, 0.03), glow('#ffd070', 1.4)); crack.position.z = 0.17; crack.rotation.z = 0.35; g.add(crack);
    rings(); return g;
  }
  if (type === 'savunma') {        // savunma taşı: altın kenarlı çelik mavisi kalkan kristali
    const sh = new THREE.Shape(); sh.moveTo(0, 0.42); sh.lineTo(0.3, 0.3); sh.lineTo(0.3, -0.05); sh.quadraticCurveTo(0.26, -0.28, 0, -0.44); sh.quadraticCurveTo(-0.26, -0.28, -0.3, -0.05); sh.lineTo(-0.3, 0.3); sh.lineTo(0, 0.42);
    const body = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 2 }), std('#5a7a9a', 0.85, 0.22, { emissive: '#2a4a7a', emissiveIntensity: 0.25 })); body.position.z = -0.06; g.add(body);
    const rim = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.02, bevelEnabled: false }), std('#ffd36b', 1, 0.2)); rim.scale.set(1.12, 1.1, 1); rim.position.z = -0.075; g.add(rim);
    const gemc = new THREE.Mesh(new THREE.OctahedronGeometry(0.11), glow('#9fd8ff', 1.0)); gemc.position.z = 0.16; gemc.scale.y = 1.4; g.add(gemc);
    g.rotation.y = -0.4; rings(); return g;
  }
  const geo = new THREE.IcosahedronGeometry(0.34, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) { const k = 1 + Math.sin(i * 12.9898) * 0.06; pos.setXYZ(i, pos.getX(i) * k, pos.getY(i) * k * 0.82, pos.getZ(i) * k); }
  geo.computeVertexNormals();
  const shell = new THREE.Mesh(geo, std(color, 0.35, 0.18, { flatShading: true, transparent: true, opacity: 0.88 }));
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), glow(color, 0.95));
  g.add(core, shell);
  for (let i = 0; i < grade; i++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.38 + i * 0.045, 0.012, 6, 36), std('#e8b54a', 1, 0.2));
    r.rotation.x = Math.PI / 2 + 0.35; r.rotation.y = i * 0.5; g.add(r);
  }
  return g;
}
// cevher: kayanın içinde parlayan damarlar ve kristal parçalar
export function oreMesh(color = '#c97b4a') {
  const g = new THREE.Group();
  const geo = new THREE.IcosahedronGeometry(0.32, 1), pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) { const k = 1 + Math.sin(i * 7.31) * 0.14 + Math.cos(i * 3.7) * 0.06; pos.setXYZ(i, pos.getX(i) * k, pos.getY(i) * k * 0.8, pos.getZ(i) * k); }
  geo.computeVertexNormals();
  const rock = new THREE.Mesh(geo, std('#6b655d', 0.1, 0.85, { flatShading: true }));
  g.add(rock);
  const spots = [[0.2, 0.2, 0.2, 0.2], [-0.22, 0.1, 0.22, 0.16], [0.05, 0.32, -0.12, 0.17], [-0.18, -0.06, -0.26, 0.13], [0.28, -0.08, -0.06, 0.13]];
  for (const [x, y, z, r] of spots) {
    const c = new THREE.Mesh(new THREE.OctahedronGeometry(r, 0), std(color, 0.4, 0.25, { emissive: color, emissiveIntensity: 0.7, flatShading: true }));
    c.position.set(x, y, z); c.scale.y = 1.5; c.rotation.set(x * 3, y * 4, z * 2); g.add(c);
  }
  return g;
}
// taş cilası: cam kavanoz, içinde ışıldayan mavi cila, altın kapak ve parıltılar
export function polishMesh(color = '#7fe3ff') {
  const g = new THREE.Group();
  const glass = new THREE.MeshStandardMaterial({ color: '#e8f6ff', metalness: 0.1, roughness: 0.05, transparent: true, opacity: 0.32 });
  const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.3, 0.46, 24), glass); jar.position.y = 0.23;
  const fluid = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.265, 0.34, 24), glow(color, 0.7)); fluid.position.y = 0.19;
  const swirl = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.028, 8, 28), glow('#ffffff', 0.9)); swirl.rotation.x = Math.PI / 2 + 0.25; swirl.position.y = 0.24;
  const shoulder = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.27, 0.08, 24), glass); shoulder.position.y = 0.5;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.08, 20), glass); neck.position.y = 0.58;
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.1, 20), std('#e8b54a', 0.3, 0.35, { emissive: '#8a5a10', emissiveIntensity: 0.6 })); lid.position.y = 0.67;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 10), std('#e8b54a', 0.3, 0.35, { emissive: '#8a5a10', emissiveIntensity: 0.6 })); knob.position.y = 0.76;
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.285, 0.016, 6, 28), std('#e8b54a', 0.3, 0.35, { emissive: '#8a5a10', emissiveIntensity: 0.6 })); band.rotation.x = Math.PI / 2; band.position.y = 0.34;
  const shine = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff' })); shine.position.set(-0.16, 0.33, 0.2);
  g.add(fluid, swirl, jar, shoulder, neck, lid, knob, band, shine);
  for (const [x, y, z, r] of [[0.38, 0.72, 0.05, 0.07], [-0.36, 0.55, 0.12, 0.055], [0.3, 0.92, -0.1, 0.05]]) {
    const st = new THREE.Mesh(new THREE.OctahedronGeometry(r, 0), new THREE.MeshBasicMaterial({ color: '#ffffff' })); st.position.set(x, y, z); st.scale.y = 1.8; g.add(st);
  }
  g.position.y = -0.38;
  return g;
}
// kutsama kağıdı: dürülmüş parşömen ve kırmızı kurdele
export function scrollMesh() {
  const g = new THREE.Group();
  const paper = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.78, 20), std('#efe0b0', 0, 0.8)); paper.rotation.z = Math.PI / 2;
  for (const sx of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.1, 12), std('#8a5a32', 0.2, 0.5)); c.rotation.z = Math.PI / 2; c.position.x = sx * 0.44; g.add(c); }
  const rib = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.025, 8, 20), std('#b0281f', 0.1, 0.5)); rib.rotation.y = Math.PI / 2;
  const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 14), std('#c9a14a', 0.9, 0.25)); seal.position.set(0, -0.06, 0.15); seal.rotation.x = Math.PI / 2;
  g.add(paper, rib, seal);
  return g;
}
// demirci yaprağı: damarlı, hafif kıvrık yaprak
export function leafMesh(color) {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.45); shape.quadraticCurveTo(0.34, -0.1, 0, 0.5); shape.quadraticCurveTo(-0.34, -0.1, 0, -0.45);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2, curveSegments: 16 });
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i); pos.setZ(i, pos.getZ(i) + x * x * 0.9); }
  geo.computeVertexNormals();
  const leaf = new THREE.Mesh(geo, std(color, 0.15, 0.45, { emissive: color, emissiveIntensity: 0.25 }));
  const vein = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.9, 6), std('#f4f1e8', 0, 0.6)); vein.position.z = 0.05;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.22, 6), std('#5a3d24', 0, 0.7)); stem.position.set(0, -0.55, 0.02);
  g.add(leaf, vein, stem); g.rotation.z = -0.5;
  return g;
}
// sandık (pet sandığı vb.): ahşap gövde, metal kuşak, altın kilit
export function chestBoxMesh(color = '#7a4a26', band = '#e8b54a') {
  const g = new THREE.Group();
  const wood = std(color, 0.05, 0.7), metal = std(band, 0.9, 0.3);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.45, 0.5), wood); body.position.y = -0.1;
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.8, 18, 1, false, 0, Math.PI), wood); lid.rotation.z = Math.PI / 2; lid.position.y = 0.12;
  const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.47, 0.52), metal); b1.position.set(-0.25, -0.1, 0);
  const b2 = b1.clone(); b2.position.x = 0.25;
  const lock = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.06), metal); lock.position.set(0, 0.06, 0.27);
  g.add(body, lid, b1, b2, lock);
  return g;
}

// ---------- simya otları: her ot ayrı bir şekil ----------
export function herbMesh(kind, color = '#6fe06f') {
  const g = new THREE.Group(), C = new THREE.Color(color);
  const dark = '#' + C.clone().multiplyScalar(0.45).getHexString(), light = '#' + C.clone().lerp(new THREE.Color('#ffffff'), 0.45).getHexString();
  const green = std('#3f7d33', 0.05, 0.7), glow = (c, i = 0.45) => std(c, 0.1, 0.4, { emissive: c, emissiveIntensity: i });
  const stem = (h, r = 0.025, x = 0, z = 0) => { const s = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.7, r, h, 8), green); s.position.set(x, -0.5 + h / 2, z); return s; };
  if (kind === 'zumrut') {          // dikenli zümrüt: yıldız gibi dikenler, ortada kristal tomurcuk
    g.add(stem(0.5));
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, 0), glow(color, 0.5)); core.position.y = 0.05; g.add(core);
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2, sp = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.4, 6), glow(i % 2 ? light : color, 0.3));
      sp.position.set(Math.cos(a) * 0.2, 0.05 + (i % 3) * 0.06, Math.sin(a) * 0.2); sp.rotation.z = -Math.cos(a) * 1.2; sp.rotation.x = Math.sin(a) * 1.2; g.add(sp);
    }
  } else if (kind === 'altin') {    // altın çiçek: sekiz yapraklı, ortası koyu
    g.add(stem(0.65, 0.03));
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2, p = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8), glow(color, 0.3)); p.scale.set(1.5, 0.25, 0.7);
      p.position.set(Math.cos(a) * 0.2, 0.2, Math.sin(a) * 0.2); p.rotation.y = -a; p.rotation.z = 0.15; g.add(p);
    }
    const c = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), std('#7a4a1a', 0, 0.8)); c.position.y = 0.24; g.add(c);
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), green); l.scale.set(2.2, 0.2, 1); l.position.set(0.18, -0.25, 0); l.rotation.z = 0.5; g.add(l);
  } else if (kind === 'alev') {     // alev kökü: kıvrık kök ve üstünde alev
    const k = new THREE.Mesh(new THREE.TorusKnotGeometry(0.2, 0.06, 64, 8, 2, 3), glow(dark, 0.4)); k.position.y = -0.12; g.add(k);
    for (let i = 0; i < 3; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.1 - i * 0.02, 0.42 + i * 0.1, 8), glow(i ? '#ffd23f' : color, 0.7)); f.position.set((i - 1) * 0.1, 0.35 + i * 0.03, 0); g.add(f); }
  } else if (kind === 'kaya') {     // kaya mantarı: gri kep, benekli
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.15, 0.4, 12), std('#d8d2c0', 0, 0.8)); s.position.y = -0.25; g.add(s);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.4, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), std(color, 0.15, 0.7)); cap.position.y = -0.05; cap.scale.y = 0.8; g.add(cap);
    for (let i = 0; i < 6; i++) { const a = i * 1.1, d = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), std('#e8e2d0', 0, 0.8)); d.position.set(Math.cos(a) * 0.22, 0.12 + (i % 2) * 0.06, Math.sin(a) * 0.22); g.add(d); }
  } else if (kind === 'kan') {      // kan gülü: katmanlı gül, dikenli sap
    g.add(stem(0.6, 0.03));
    for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(new THREE.SphereGeometry(0.34 - i * 0.07, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), std(i % 2 ? color : dark, 0.1, 0.5, { emissive: color, emissiveIntensity: 0.15 })); r.position.y = 0.12 + i * 0.03; r.rotation.y = i * 0.8; r.material.side = THREE.DoubleSide; g.add(r); }
    for (let i = 0; i < 3; i++) { const t = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.09, 5), std('#2b1a14', 0, 0.8)); t.position.set(0.04, -0.4 + i * 0.12, 0.04); t.rotation.z = -1.3; g.add(t); }
  } else {                           // bulut otu: kabarık bulut yumağı
    g.add(stem(0.45, 0.025));
    for (const [x, y, z, r] of [[0, 0.1, 0, 0.24], [-0.2, 0, 0.05, 0.18], [0.2, 0.02, -0.03, 0.19], [0.08, 0.26, 0.05, 0.17], [-0.1, 0.22, -0.08, 0.15]]) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), std(r > 0.2 ? light : '#ffffff', 0, 0.9, { emissive: color, emissiveIntensity: 0.25 })); b.position.set(x, y, z); g.add(b);
    }
    const sw = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.014, 6, 16, Math.PI * 1.5), glow(color, 0.5)); sw.position.set(0.25, -0.25, 0); g.add(sw);
  }
  g.rotation.set(0.15, 0.4, 0);
  return g;
}
// ---------- üç sandık ----------
export function treasureChestMesh(kind) {
  const g = new THREE.Group();
  const cfg = { orman: ['#6b4423', '#4d6a3a', '#9aa0a8'], ay: ['#cfd8e6', '#7fa8e8', '#e8eefc'], ejder: ['#241214', '#b0281f', '#ffcc4a'], kanat: ['#f4efe2', '#ffd36b', '#ffcf5a'], kis: ['#dcecf8', '#5fc4ff', '#bfeaff'], yaprak: ['#8a5a2b', '#5fcf6a', '#c9ffcf'], meteor: ['#2a1814', '#ff4a1a', '#ffd08a'] }[kind];
  const body = std(cfg[0], kind === 'ay' ? 0.6 : 0.05, kind === 'ay' ? 0.3 : 0.6), accent = std(cfg[1], 0.3, 0.5, { emissive: cfg[1], emissiveIntensity: kind === 'orman' ? 0 : 0.3 }), metal = std(cfg[2], 0.9, 0.3);
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.46, 0.56), body); b.position.y = -0.12;
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.9, 20, 1, false, 0, Math.PI), body); lid.rotation.z = Math.PI / 2; lid.position.y = 0.11;
  g.add(b, lid);
  for (const x of [-0.3, 0.3]) { const band = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.48, 0.58), metal); band.position.set(x, -0.12, 0); g.add(band); const arc = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.07, 20, 1, false, 0, Math.PI), metal); arc.rotation.z = Math.PI / 2; arc.position.set(x, 0.11, 0); g.add(arc); }
  const lock = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.07), metal); lock.position.set(0, 0.05, 0.3); g.add(lock);
  if (kind === 'orman') {             // yosun ve yapraklar
    for (let i = 0; i < 4; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), accent); l.scale.set(1.8, 0.3, 1); l.position.set(-0.3 + i * 0.2, 0.37 + (i % 2) * 0.02, -0.05 + (i % 2) * 0.12); l.rotation.y = i; g.add(l); }
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.06), std('#6fe06f', 0.2, 0.3, { emissive: '#6fe06f', emissiveIntensity: 0.6 })); gem.position.set(0, 0.07, 0.35); g.add(gem);
  } else if (kind === 'ay') {          // ay hilali ve mavi taş
    const cr = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.03, 8, 24, Math.PI * 1.35), std('#fff3b0', 0.8, 0.3, { emissive: '#fff3b0', emissiveIntensity: 0.5 })); cr.position.set(0, 0.17, 0.27); cr.rotation.z = Math.PI * 0.82; g.add(cr);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.07), accent); gem.position.set(0, 0.04, 0.35); g.add(gem);
    for (const x of [-0.4, 0.4]) { const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.05), accent); s.position.set(x, 0.12, 0.25); g.add(s); }
  } else if (kind === 'kis') {         // kış sandığı: buzlu kapak, üstte kar yığını ve buz kristalleri
    for (let i = 0; i < 3; i++) { const sn = new THREE.Mesh(new THREE.SphereGeometry(0.16 - i * 0.03, 12, 8), std('#ffffff', 0, 0.9)); sn.scale.y = 0.55; sn.position.set(-0.22 + i * 0.22, 0.4 - (i === 1 ? 0 : 0.03), -0.02); g.add(sn); }
    for (const x of [-0.3, 0.3]) { const cr = new THREE.Mesh(new THREE.OctahedronGeometry(0.09), accent); cr.scale.y = 1.9; cr.position.set(x, 0.5, 0.1); g.add(cr); }
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.07), accent); gem.position.set(0, 0.05, 0.35); g.add(gem);
  } else if (kind === 'kanat') {       // kanat sandığı: iki yanında tüylü kanat, üstünde ışıklı tüy
    for (const sd of [-1, 1]) for (let i = 0; i < 5; i++) {
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), std(i % 2 ? '#ffffff' : '#e8f0ff', 0, 0.7, { emissive: '#bfe3ff', emissiveIntensity: 0.2 }));
      f.scale.set(2.6 - i * 0.2, 0.18, 0.7); f.position.set(sd * (0.55 + i * 0.1), 0.02 + i * 0.1, -0.05); f.rotation.z = sd * (0.35 + i * 0.12); g.add(f);
    }
    const ft = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), std('#fff2b0', 0, 0.4, { emissive: '#ffd36b', emissiveIntensity: 0.9 })); ft.scale.set(0.5, 2.4, 0.3); ft.position.set(0, 0.5, 0); ft.rotation.z = 0.4; g.add(ft);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.07), accent); gem.position.set(0, 0.05, 0.35); g.add(gem);
  } else {                             // ejder: boynuzlar, kızıl göz, altın dişler
    for (const x of [-0.42, 0.42]) { const h = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.34, 8), metal); h.position.set(x, 0.3, -0.18); h.rotation.z = x > 0 ? -0.5 : 0.5; g.add(h); const h2 = h.clone(); h2.position.z = 0.18; g.add(h2); }
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), std('#ff3b2f', 0.1, 0.3, { emissive: '#ff3b2f', emissiveIntensity: 1.0 })); eye.position.set(0, 0.07, 0.34); g.add(eye);
    for (let i = -2; i <= 2; i++) { const t = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.08, 5), metal); t.position.set(i * 0.07, -0.22, 0.3); t.rotation.x = Math.PI; g.add(t); }
  }
  g.rotation.set(0.3, -0.55, 0);
  return g;
}

// şans eldiveni: altın tırtıklı deri eldiven, bileğinde yonca rozeti
export function gloveMesh() {
  const g = new THREE.Group();
  const leather = std('#7a4a22', 0.1, 0.6), gold = std('#ffcf5a', 0.9, 0.25, { emissive: '#ffb000', emissiveIntensity: 0.25 });
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.5, 0.18), leather); palm.position.y = -0.02; g.add(palm);
  for (let i = 0; i < 4; i++) {
    const h = 0.34 - Math.abs(i - 1.3) * 0.05, f = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, h, 4, 8), leather);
    f.position.set(-0.16 + i * 0.107, 0.25 + h / 2, 0); g.add(f);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.056, 8, 6), gold); tip.position.set(-0.16 + i * 0.107, 0.27 + h + 0.03, 0); g.add(tip);
  }
  const th = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.24, 4, 8), leather); th.position.set(-0.3, 0.06, 0.02); th.rotation.z = 0.9; g.add(th);
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.3, 0.2, 16), std('#3a2412', 0.05, 0.7)); cuff.position.y = -0.37; g.add(cuff);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.025, 8, 24), gold); rim.rotation.x = Math.PI / 2; rim.position.y = -0.28; g.add(rim);
  for (let i = 0; i < 4; i++) { const lf = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), std('#4fd86a', 0.2, 0.4, { emissive: '#2fb84a', emissiveIntensity: 0.5 })); lf.scale.set(1, 1.5, 0.4); lf.position.set(Math.cos(i * 1.57) * 0.07, 0.02 + Math.sin(i * 1.57) * 0.07, 0.11); lf.rotation.z = i * 1.57; g.add(lf); }
  g.rotation.set(0.1, -0.5, 0.15);
  return g;
}
