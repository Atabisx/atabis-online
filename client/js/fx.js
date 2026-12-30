// Beceri ve vuruş efektleri (Metin2 tarzı): parlak parçacıklar, kılıç izi yayları, büyü çemberleri,
// şimşek, alev sütunları, mermi izleri ve buff süresince karakterde kalan auralar.
// Bütün parçacıklar tek bir çizim çağrısında çizilir; telefonda da akıcı kalsın diye.
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

let scene = null, camera = null, renderer = null;
const FACE = { value: 0 };   // game.js'deki FACE_OFFSET

// ---------- parçacık sistemi ----------
const MAXP = 2400;
// telefon/zayıf cihaz: parçacık sınırı düşük (GPU yükü)
const LIMP = (/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || (navigator.hardwareConcurrency || 8) <= 4) ? 1100 : MAXP;
export const LOW = LIMP < MAXP;   // telefon / zayıf cihaz: ağır efektler hafifletilir
const P = {
  n: 0,
  pos: new Float32Array(MAXP * 3), col: new Float32Array(MAXP * 3), size: new Float32Array(MAXP), alpha: new Float32Array(MAXP),
  vel: new Float32Array(MAXP * 3), life: new Float32Array(MAXP), max: new Float32Array(MAXP), s0: new Float32Array(MAXP),
  grow: new Float32Array(MAXP), grav: new Float32Array(MAXP), drag: new Float32Array(MAXP), a0: new Float32Array(MAXP),
};
let points = null, pmat = null;
const tmpC = new THREE.Color();

// ---------- ustalık renkleri: M1 mavi, M2 mor, M3 kızıl ----------
// Beceri M seviyesindeyken o becerinin bütün parçacık ve ışıkları bu renge boyanır.
export const MASTERY = [null, { color: '#2fa8ff', k: 1.15 }, { color: '#b44dff', k: 1.3 }, { color: '#ff1f1f', k: 1.45 }];
export const masteryOf = (lv) => (lv > 17 ? Math.min(3, lv - 17) : 0);
let TINT = null;   // { h, s } ya da null
const _hsl = {}, _tc = new THREE.Color();
const tintCache = new Map();
function tc(col) {
  if (!TINT || col == null) return col;
  if (Array.isArray(col)) return col.map(tc);
  const key = TINT.key + col;
  const hit = tintCache.get(key); if (hit) return hit;
  _tc.set(col); _tc.getHSL(_hsl);
  if (_hsl.s < 0.14 && _hsl.l > 0.82) _tc.setHSL(TINT.h, 0.55, 0.86);          // beyaz çekirdekler açık tonda kalır
  else _tc.setHSL(TINT.h, Math.max(0.8, TINT.s), Math.min(0.68, Math.max(0.3, _hsl.l)));
  const out = '#' + _tc.getHexString(); tintCache.set(key, out); return out;
}
function setTint(color) {
  if (!color) { TINT = null; return; }
  _tc.set(color); _tc.getHSL(_hsl); TINT = { h: _hsl.h, s: _hsl.s, key: color };
}
// ertelenen işler (setTimeout) o anki rengi korur
function later(fn, ms) {
  const t = TINT;
  setTimeout(() => { const o = TINT; TINT = t; try { fn(); } finally { TINT = o; } }, ms);
}

function makePoints() {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(P.pos, 3));
  geo.setAttribute('pcolor', new THREE.BufferAttribute(P.col, 3));
  geo.setAttribute('psize', new THREE.BufferAttribute(P.size, 1));
  geo.setAttribute('palpha', new THREE.BufferAttribute(P.alpha, 1));
  pmat = new THREE.ShaderMaterial({
    uniforms: { uScale: { value: 600 }, uBright: { value: 0 } },
    vertexShader: `
      attribute vec3 pcolor; attribute float psize; attribute float palpha;
      uniform float uScale; varying vec3 vC; varying float vA;
      void main() {
        vC = pcolor; vA = palpha;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = min(256.0, psize * uScale / max(0.1, -mv.z));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying vec3 vC; varying float vA; uniform float uBright;
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        float a = clamp(1.0 - r, 0.0, 1.0); a *= a;
        float core = pow(a, 4.0);
        if (uBright > 0.5) gl_FragColor = vec4(vC * (0.8 + core * 0.6), min(1.0, sqrt(a) * vA * 1.2));
        else gl_FragColor = vec4(vC * (a + core * 1.5), a * vA);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  points = new THREE.Points(geo, pmat);
  points.frustumCulled = false;
  points.renderOrder = 10;
  return points;
}

// tek parçacık
export function emit(x, y, z, o = {}) {
  if (P.n >= LIMP) return;
  const i = P.n++;
  P.pos[i * 3] = x; P.pos[i * 3 + 1] = y + groundFn(x, z); P.pos[i * 3 + 2] = z;
  P.vel[i * 3] = o.vx || 0; P.vel[i * 3 + 1] = o.vy || 0; P.vel[i * 3 + 2] = o.vz || 0;
  tmpC.set(tc(o.color) || '#ffffff');
  P.col[i * 3] = tmpC.r; P.col[i * 3 + 1] = tmpC.g; P.col[i * 3 + 2] = tmpC.b;
  P.s0[i] = o.size || 0.3; P.size[i] = P.s0[i];
  P.life[i] = 0; P.max[i] = o.life || 0.6;
  P.grow[i] = o.grow || 0; P.grav[i] = o.gravity || 0; P.drag[i] = o.drag || 0;
  P.a0[i] = o.alpha == null ? 1 : o.alpha; P.alpha[i] = P.a0[i];
}
function killP(i) {
  const j = --P.n;
  if (i === j) return;
  for (const arr of [P.pos, P.col, P.vel]) { arr[i * 3] = arr[j * 3]; arr[i * 3 + 1] = arr[j * 3 + 1]; arr[i * 3 + 2] = arr[j * 3 + 2]; }
  for (const arr of [P.size, P.alpha, P.life, P.max, P.s0, P.grow, P.grav, P.drag, P.a0]) arr[i] = arr[j];
}
function updateParticles(dt) {
  for (let i = P.n - 1; i >= 0; i--) {
    P.life[i] += dt;
    const k = P.life[i] / P.max[i];
    if (k >= 1) { killP(i); continue; }
    const d = Math.max(0, 1 - P.drag[i] * dt);
    P.vel[i * 3] *= d; P.vel[i * 3 + 1] = P.vel[i * 3 + 1] * d - P.grav[i] * dt; P.vel[i * 3 + 2] *= d;
    P.pos[i * 3] += P.vel[i * 3] * dt; P.pos[i * 3 + 1] += P.vel[i * 3 + 1] * dt; P.pos[i * 3 + 2] += P.vel[i * 3 + 2] * dt;
    if (P.pos[i * 3 + 1] < 0.03) { P.pos[i * 3 + 1] = 0.03; P.vel[i * 3 + 1] *= -0.3; }
    P.size[i] = P.s0[i] * (1 + P.grow[i] * k);
    // hızlı belirip yavaş sönme
    P.alpha[i] = P.a0[i] * Math.min(1, k * 12) * (1 - k) * (1 - k * 0.3);
  }
  const g = points.geometry;
  g.setDrawRange(0, P.n);
  for (const name of ['position', 'pcolor', 'psize', 'palpha']) g.attributes[name].needsUpdate = true;
}

// ---------- kalıcı olmayan mesh efektleri ----------
const effects = [];
// zemin yüksekliği (adalı/arenalı haritalarda yer düz değil): efektler zemine oturur
let groundFn = () => 0;
export function setGround(fn) { groundFn = fn || (() => 0); }
function addFx(obj, dur, update, opts = {}) {
  // efekt kendi x/z'sini her karede değiştirebilir; yükseklik, sarmalayan grupla ayrıca verilir
  let lift = null;
  if (obj) { lift = new THREE.Group(); lift.add(obj); lift.position.y = groundFn(obj.position.x, obj.position.z); scene.add(lift); }
  const e = { obj, lift, t: 0, dur, update, follow: opts.follow, onEnd: opts.onEnd, tint: TINT };
  effects.push(e);
  return e;
}
function disposeObj(o) {
  o.traverse((c) => {
    if (c.geometry && !(c.geometry.userData && c.geometry.userData.shared)) c.geometry.dispose();
    if (c.material && !(c.material.userData && c.material.userData.shared)) c.material.dispose();
  });
}
// karlı/çöl gibi açık renkli haritalarda toplamalı (additive) ışık beyaza döner ve renkler kaybolur:
// orada normal karışım kullanılır, böylece mavi, mor, kızıl efektler zeminde seçilir.
let BRIGHT = false;
const add = () => ({ transparent: true, depthWrite: false, blending: BRIGHT ? THREE.NormalBlending : THREE.AdditiveBlending, side: THREE.DoubleSide });
export function setBright(on) {
  BRIGHT = !!on;
  if (pmat) { pmat.blending = BRIGHT ? THREE.NormalBlending : THREE.AdditiveBlending; pmat.uniforms.uBright.value = BRIGHT ? 1 : 0; pmat.needsUpdate = true; }
}

// paylaşılan dokular
const texCache = {};
function radialTex() {
  if (texCache.radial) return texCache.radial;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return (texCache.radial = new THREE.CanvasTexture(c));
}
// büyü çemberi: iç içe halkalar, rün çentikleri ve yıldız
function circleTex() {
  if (texCache.circle) return texCache.circle;
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'); g.translate(S / 2, S / 2); g.strokeStyle = '#fff'; g.fillStyle = '#fff';
  g.lineWidth = 6; g.beginPath(); g.arc(0, 0, 120, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 104, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.arc(0, 0, 60, 0, Math.PI * 2); g.stroke();
  for (let i = 0; i < 24; i++) { g.save(); g.rotate(i / 24 * Math.PI * 2); g.fillRect(-2, -118, 4, i % 2 ? 10 : 16); g.restore(); }
  for (let i = 0; i < 8; i++) { g.save(); g.rotate(i / 8 * Math.PI * 2); g.beginPath(); g.arc(0, -82, 9, 0, Math.PI * 2); g.stroke(); g.restore(); }
  g.lineWidth = 3; g.beginPath();
  for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI * 2 * 2 - Math.PI / 2; const px = Math.cos(a) * 100, py = Math.sin(a) * 100; i ? g.lineTo(px, py) : g.moveTo(px, py); }
  g.stroke();
  return (texCache.circle = new THREE.CanvasTexture(c));
}
// dikey solma: sütunlar için
function columnTex() {
  if (texCache.col) return texCache.col;
  const c = document.createElement('canvas'); c.width = 4; c.height = 64;
  const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 64, 0, 0);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 4, 64);
  return (texCache.col = new THREE.CanvasTexture(c));
}

// ---------- yapı taşları ----------
const rnd = (a, b) => a + Math.random() * (b - a);
function burst(x, y, z, color, n, speed, o = {}) {
  for (let i = 0; i < n; i++) {
    const th = Math.random() * Math.PI * 2, ph = o.flat ? rnd(-0.2, 0.25) : Math.acos(rnd(-1, 1));
    const s = speed * rnd(0.4, 1);
    emit(x, y, z, { vx: Math.cos(th) * Math.sin(ph) * s, vy: Math.cos(ph) * s * (o.flat ? 0.3 : 1) + (o.up || 0), vz: Math.sin(th) * Math.sin(ph) * s,
      color: Array.isArray(color) ? color[i % color.length] : color, size: (o.size || 0.3) * rnd(0.6, 1.3), life: (o.life || 0.6) * rnd(0.6, 1.2),
      gravity: o.gravity || 0, drag: o.drag == null ? 2 : o.drag, grow: o.grow || 0 });
  }
}
// yere yayılan şok dalgası (iki halka + parlama)
export function shockwave(x, z, r, color, dur = 0.55, o = {}) {
  color = tc(color);
  const g = new THREE.Group(); g.position.set(x, o.y || 0.12, z);
  const m1 = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 48), new THREE.MeshBasicMaterial({ color, ...add() }));
  const m2 = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.7, 48), new THREE.MeshBasicMaterial({ color: '#ffffff', ...add() }));
  const flash = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshBasicMaterial({ color, map: radialTex(), ...add() }));
  for (const m of [m1, m2, flash]) { m.rotation.x = -Math.PI / 2; g.add(m); }
  addFx(g, dur, (k) => {
    const e = 1 - Math.pow(1 - k, 3);
    const s = 0.2 + e * r; m1.scale.setScalar(s); m2.scale.setScalar(s * 0.92);
    flash.scale.setScalar(r * (0.4 + e * 0.6));
    m1.material.opacity = 0.95 * (1 - k); m2.material.opacity = 0.7 * (1 - k); flash.material.opacity = 0.6 * (1 - k) * (1 - k);
  });
}
// dönen büyü çemberi (zeminde); follow verilirse karakterin altında kalır
function magicCircle(x, z, r, color, dur, o = {}) {
  color = tc(color);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ color, map: circleTex(), ...add() }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, o.y || 0.08, z);
  return addFx(m, dur, (k, dt, e) => {
    if (e.follow) m.position.set(e.follow.x, o.y || 0.08, e.follow.z);
    m.rotation.z += dt * (o.spin || 1.6);
    // süreye göre (kalıcı auralarda dur çok uzun olduğu için oran değil saniye kullanılır)
    const inK = Math.min(1, e.t * 5), outK = Math.min(1, Math.max(0, e.dur - e.t) * 3);
    m.scale.setScalar(r * (0.6 + 0.4 * inK));
    m.material.opacity = (o.alpha || 0.9) * inK * outK;
  }, { follow: o.follow });
}
// ışık sütunu
function pillar(x, z, color, h, dur, o = {}) {
  color = tc(color);
  const g = new THREE.Group(); g.position.set(x, 0, z);
  const outer = new THREE.Mesh(new THREE.CylinderGeometry(o.r || 0.9, (o.r || 0.9) * 1.25, h, 20, 1, true), new THREE.MeshBasicMaterial({ color, map: columnTex(), ...add() }));
  const inner = new THREE.Mesh(new THREE.CylinderGeometry((o.r || 0.9) * 0.4, (o.r || 0.9) * 0.55, h * 1.1, 12, 1, true), new THREE.MeshBasicMaterial({ color: '#ffffff', map: columnTex(), ...add() }));
  outer.position.y = h / 2; inner.position.y = h * 0.55;
  g.add(outer, inner);
  addFx(g, dur, (k, dt, e) => {
    if (e.follow) g.position.set(e.follow.x, 0, e.follow.z);
    const up = Math.min(1, k * 5);
    g.scale.set(1 + k * 0.35, up, 1 + k * 0.35);
    outer.material.opacity = 0.8 * (1 - k); inner.material.opacity = 0.9 * (1 - k) * (1 - k);
    outer.rotation.y += dt * 2;
  }, { follow: o.follow });
}
// ---------- yere çakılma: çatlaklar, toz halkası, uçuşan taşlar, ekran sarsıntısı ----------
let shakeFn = null;
export function onShake(fn) { shakeFn = fn; }
const shakeCam = (a, d, x, z) => { if (shakeFn) shakeFn(a, d, x, z); };
export function groundSlam(x, z, color, r = 3, power = 1) {
  color = tc(color);
  // yarıklar: merkezden dışa koyu çizgiler
  const g = new THREE.Group(); g.position.set(x, 0.05, z);
  const crackMat = new THREE.MeshBasicMaterial({ color: '#1a120c', transparent: true, opacity: 0.85, depthWrite: false });
  const glowMat = new THREE.MeshBasicMaterial({ color, ...add() });
  const n = 7 + Math.round(power * 3);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd(-0.2, 0.2), len = r * rnd(0.55, 1.0);
    for (const [m, w, y] of [[crackMat, 0.14, 0], [glowMat, 0.06, 0.01]]) {
      const c = new THREE.Mesh(new THREE.PlaneGeometry(w, len), m);
      c.rotation.x = -Math.PI / 2; c.rotation.z = -a; c.position.set(Math.sin(a) * len / 2, y, Math.cos(a) * len / 2);
      g.add(c);
    }
  }
  addFx(g, 1.4, (k) => { crackMat.opacity = 0.85 * (1 - k * k); glowMat.opacity = 0.9 * Math.max(0, 1 - k * 2.2); g.scale.setScalar(Math.min(1, k * 8)); });
  shockwave(x, z, r * 1.3, color, 0.5); shockwave(x, z, r * 0.8, '#ffffff', 0.3);
  burst(x, 0.3, z, ['#8a7a66', '#6b5a44', '#b8a98e'], Math.round(26 * power), 7, { up: 5, size: 0.35, life: 0.9, gravity: 16 });
  for (let i = 0; i < 18; i++) { const a = Math.random() * Math.PI * 2; emit(x + Math.cos(a) * r * 0.5, 0.25, z + Math.sin(a) * r * 0.5, { vx: Math.cos(a) * 5, vy: 0.4, vz: Math.sin(a) * 5, color: '#c9b48a', size: 0.9, life: 0.8, drag: 3, grow: 1.6, alpha: 0.5 }); }
  flash(x, 0.6, z, color, 40 * power, 0.35);
  if (shakeFn) shakeFn(0.35 * power, 0.35, x, z);
}
// buz kalıbı: hedefi saran kristaller; süre bitince kırılır
export function iceBlock(follow, sec, scale = 1) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: '#bfeaff', emissive: '#4fb8ff', emissiveIntensity: 0.35, transparent: true, opacity: 0.55, roughness: 0.1, metalness: 0.2, depthWrite: false });
  for (let i = 0; i < 9; i++) {
    const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.35, 0), mat);
    const a = (i / 9) * Math.PI * 2, rr = 0.45 + (i % 3) * 0.12;
    c.scale.set(0.9, 2.2 + (i % 4) * 0.4, 0.9);
    c.position.set(Math.cos(a) * rr, 0.7 + (i % 3) * 0.25, Math.sin(a) * rr);
    c.rotation.set(rnd(-0.3, 0.3), a, rnd(-0.3, 0.3));
    g.add(c);
  }
  g.scale.setScalar(scale);
  const e = addFx(g, sec, (k, dt, ee) => {
    if (ee.follow) g.position.set(ee.follow.x, 0, ee.follow.z);
    g.scale.setScalar(scale * Math.min(1, ee.t * 6));
  }, { follow, onEnd: () => {
    const p = follow || g.position;
    burst(p.x, 1.0, p.z, ['#bfeaff', '#ffffff', '#4fb8ff'], 34, 6, { size: 0.28, life: 0.6, gravity: 10 });
  } });
  burst((follow || g.position).x, 1, (follow || g.position).z, ['#ffffff', '#bfeaff'], 20, 4, { size: 0.2, life: 0.4 });
  return e;
}
// sersemleme: başın üstünde dönen yıldızlar
export function stunStars(follow, sec, h = 2.2) {
  const g = new THREE.Group();
  const m = new THREE.MeshBasicMaterial({ color: '#ffe066', ...add() });
  for (let i = 0; i < 4; i++) { const st = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), m); st.position.set(Math.cos(i * Math.PI / 2) * 0.45, 0, Math.sin(i * Math.PI / 2) * 0.45); g.add(st); }
  addFx(g, sec, (k, dt, e) => { if (e.follow) g.position.set(e.follow.x, h + Math.sin(e.t * 6) * 0.05, e.follow.z); g.rotation.y += dt * 6; m.opacity = Math.min(1, (e.dur - e.t) * 4); }, { follow });
}
// duman bulutu (ninja ışınlanması, kaçış)
export function smokePuff(x, z, color = '#3a2f4a', n = 26) {
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2; emit(x + Math.cos(a) * 0.3, rnd(0.2, 1.6), z + Math.sin(a) * 0.3, { vx: Math.cos(a) * rnd(1, 3), vy: rnd(0.2, 1), vz: Math.sin(a) * rnd(1, 3), color: Math.random() < 0.3 ? '#8a7dff' : color, size: rnd(0.6, 1.0), life: 0.8, drag: 3, grow: 1.8, alpha: 0.7 }); }
}
// kılıç izi yayı: önde parlak, arkaya doğru sönen hilal
function arcGeo(r0, r1, len, seg = 28) {
  const pos = [], col = [], idx = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, a = t * len, w = Math.sin(t * Math.PI);   // ortası kalın, uçları ince
    const ri = r1 - (r1 - r0) * w;
    pos.push(Math.sin(a) * ri, 0, Math.cos(a) * ri, Math.sin(a) * r1, 0, Math.cos(a) * r1);
    const b = Math.pow(t, 1.6);
    // toplamalı karışımda koyu = görünmez; normal karışımda (açık zemin) sönme saydamlıkla yapılır
    if (BRIGHT) col.push(1, 1, 1, b, 1, 1, 1, b); else col.push(b, b, b, b, b, b);
    if (i < seg) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, BRIGHT ? 4 : 3));
  g.setIndex(idx);
  return g;
}
function slashArc(x, y, z, facing, r, color, dur, o = {}) {
  color = tc(color);
  const g = new THREE.Group(); g.position.set(x, y, z);
  const tilt = new THREE.Group(); tilt.rotation.z = o.tilt || 0; g.add(tilt);
  const spin = new THREE.Group(); tilt.add(spin);
  const len = o.len || 2.4;
  const mat = new THREE.MeshBasicMaterial({ color, vertexColors: true, ...add() });
  const m = new THREE.Mesh(arcGeo(r * 0.55, r, len), mat);
  const core = new THREE.Mesh(arcGeo(r * 0.85, r * 0.97, len), new THREE.MeshBasicMaterial({ color: '#ffffff', vertexColors: true, ...add() }));
  spin.add(m, core);
  const start = facing - len / 2 - (o.sweep || 1.4) / 2;
  addFx(g, dur, (k, dt, e) => {
    if (e.follow) g.position.set(e.follow.x, y, e.follow.z);
    spin.rotation.y = start + (o.sweep || 1.4) * (1 - Math.pow(1 - k, 2)) + (o.spinRate || 0) * k;
    g.scale.setScalar(0.85 + k * 0.3);
    mat.opacity = 1 - k; core.material.opacity = (1 - k) * 0.9;
  }, { follow: o.follow });
}
// dallanan şimşek: orta nokta bölmesiyle kıvrımlı ana hat, ince dallar, üç katman (geniş parıltı, renk, beyaz çekirdek), titreyen yeniden çizim
function fractalPath(a, b, jitter, depth) {
  let pts = [a.clone(), b.clone()];
  for (let d = 0; d < depth; d++) {
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i], p1 = pts[i + 1], m = p0.clone().lerp(p1, 0.5);
      const dir = p1.clone().sub(p0), l = dir.length() || 1;
      const n1 = new THREE.Vector3(-dir.z, 0, dir.x).normalize(), n2 = new THREE.Vector3().crossVectors(dir, n1).normalize();
      const k = jitter * l * 0.55 * (Math.random() - 0.5) * 2, k2 = jitter * l * 0.45 * (Math.random() - 0.5) * 2;
      m.addScaledVector(n1, k).addScaledVector(n2, k2);
      out.push(p0, m);
    }
    out.push(pts[pts.length - 1]); pts = out; jitter *= 0.78;
  }
  return pts;
}
function lightning(from, to, color, dur = 0.4) {
  color = tc(color);
  const g = new THREE.Group();
  const mats = [new THREE.MeshBasicMaterial({ color, ...add() }), new THREE.MeshBasicMaterial({ color, ...add() }), new THREE.MeshBasicMaterial({ color: '#ffffff', ...add() })];
  const base = [0.13, 0.055, 0.022], alpha = [0.22, 0.7, 0.95];
  const A = new THREE.Vector3(from.x, from.y, from.z), B = new THREE.Vector3(to.x, to.y, to.z), len = A.distanceTo(B);
  function build() {
    while (g.children.length) { const c = g.children.pop(); c.geometry.dispose(); }
    const main = fractalPath(A, B, 0.28, len > 5 ? 5 : 4);
    const paths = [[main, 1]];
    const nb = 3 + Math.floor(Math.random() * 2);
    for (let i = 0; i < nb; i++) {
      const si = 2 + Math.floor(Math.random() * Math.max(1, main.length - 4)), s0 = main[si];
      const dir = B.clone().sub(A).normalize();
      const end = s0.clone().addScaledVector(dir, len * rnd(0.12, 0.28)).add(new THREE.Vector3(rnd(-1.4, 1.4), rnd(-1.1, 0.2), rnd(-1.4, 1.4)));
      const br = fractalPath(s0, end, 0.3, 3);
      paths.push([br, 0.5]);
      if (Math.random() < 0.6) { const s1 = br[Math.floor(br.length / 2)]; paths.push([fractalPath(s1, s1.clone().add(new THREE.Vector3(rnd(-0.9, 0.9), rnd(-0.8, 0.1), rnd(-0.9, 0.9))), 0.3, 2), 0.28]); }
    }
    for (const [pts, w] of paths) {
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[i], p1 = pts[i + 1], l = p0.distanceTo(p1) + 0.02;
        const taper = w === 1 ? 1 - 0.55 * (i / pts.length) : 1;   // ana hat uca doğru incelir
        for (let L = 0; L < 3; L++) {
          const th = base[L] * w * taper;
          const seg = new THREE.Mesh(new THREE.BoxGeometry(th, th, l), mats[L]);
          seg.position.copy(p0).lerp(p1, 0.5); seg.lookAt(p1); g.add(seg);
        }
      }
    }
  }
  build();
  let flick = 0;
  addFx(g, dur, (k) => {
    // titreme: süre boyunca iki kez yeni kıvrım çiz
    if (flick < 2 && k > 0.28 + flick * 0.26) { flick++; build(); }
    const f = k < 0.5 ? 1 : 1 - (k - 0.5) * 2;
    const blink = Math.random() < 0.18 ? 0.45 : 1;
    for (let L = 0; L < 3; L++) mats[L].opacity = alpha[L] * f * blink;
  }, { onEnd: () => { mats.forEach((m) => m.dispose()); } });
  // çarpma: parlak yer lekesi, kıvılcımlar, ince halka
  burst(to.x, to.y, to.z, [color, '#ffffff'], 18, 6, { size: 0.25, life: 0.4 });
  if (to.y < 1.5) { flash(to.x, to.y + 0.3, to.z, color, 28, Math.min(0.35, dur)); shockwave(to.x, to.z, 1.2 + Math.min(1.4, len * 0.08), color, 0.3); }
}
// şaman fırtına gösterisi: tepede kara bulut, çevrede art arda inen yıldırımlar, merkezde çatırdayan halka (seçim ekranı ve şimşek becerisi)
export function stormShow(x, z, color, r = 2.8, n = 7) {
  thunderCloud(x, z, color, 1.9, []);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd(-0.25, 0.25), rr = r * rnd(0.8, 1.15);
    later(() => skyBolt(x + Math.cos(a) * rr, z + Math.sin(a) * rr, i % 2 ? '#ffffff' : color), 200 + i * 120);
  }
  for (let i = 0; i < 5; i++) later(() => { const a = Math.random() * 6.28, b = a + rnd(1.4, 2.8); lightning({ x: x + Math.cos(a) * 1.6, y: rnd(0.4, 2.2), z: z + Math.sin(a) * 1.6 }, { x: x + Math.cos(b) * 1.6, y: rnd(0.4, 2.2), z: z + Math.sin(b) * 1.6 }, color, 0.2); }, 300 + i * 180);
  later(() => skyBolt(x, z, '#ffffff'), 1000);
}
// mermi: parlak baş + iz; varınca onHit
function projectile(from, to, color, o = {}) {
  color = tc(color);
  const head = new THREE.Mesh(new THREE.SphereGeometry(o.r || 0.18, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffffff', ...add() }));
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color, map: radialTex(), ...add() }));
  glow.scale.setScalar((o.r || 0.18) * 7);
  const g = new THREE.Group(); g.add(head, glow);
  const a = new THREE.Vector3(from.x, from.y, from.z), b = new THREE.Vector3(to.x, to.y, to.z);
  const dist = a.distanceTo(b), dur = Math.max(0.08, dist / (o.speed || 28));
  g.position.copy(a);
  addFx(g, dur, (k) => {
    const p = a.clone().lerp(b, k);
    if (o.arc) p.y += Math.sin(k * Math.PI) * o.arc;
    g.position.copy(p);
    if (camera) glow.quaternion.copy(camera.quaternion);
    for (let i = 0; i < (o.trail || 3); i++) emit(p.x + rnd(-0.05, 0.05), p.y + rnd(-0.05, 0.05), p.z + rnd(-0.05, 0.05), { color, size: (o.r || 0.18) * 2.2, life: o.trailLife || 0.35, drag: 3 });
  }, { onEnd: () => o.onHit && o.onHit(b) });
}
// yerden yükselen alevler
function flames(x, z, color, n, o = {}) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, r = (o.r || 0.6) * Math.sqrt(Math.random());
    emit(x + Math.cos(a) * r, 0.1 + Math.random() * 0.3, z + Math.sin(a) * r, { vx: rnd(-0.4, 0.4), vy: rnd(2.5, 5) * (o.power || 1), vz: rnd(-0.4, 0.4),
      color: Array.isArray(color) ? color[i % color.length] : color, size: rnd(0.35, 0.7) * (o.size || 1), life: rnd(0.45, 0.85), drag: 1.5, grow: -0.6 });
  }
}
// zamanla tekrar eden iş (alev sütunu, hançer yağmuru…)
function repeat(times, every, fn) {
  let i = 0;
  addFx(null, times * every, (k, dt, e) => { while (i < times && e.t >= i * every) fn(i++); });
}
// karakteri saran dönen yaylar ve yükselen girdap
function whirl(follow, color, dur, r) {
  for (let i = 0; i < 3; i++) slashArc(follow.x, 0.6 + i * 0.45, follow.z, i * 2.1, r * (1 - i * 0.12), color, dur, { len: 2.6, sweep: 0, spinRate: 18 + i * 4, follow });
  repeat(Math.round(dur / 0.04), 0.04, () => {
    const a = Math.random() * Math.PI * 2, rr = r * rnd(0.5, 1);
    emit(follow.x + Math.cos(a) * rr, rnd(0.2, 1.8), follow.z + Math.sin(a) * rr, { vx: -Math.sin(a) * 6, vy: 1.5, vz: Math.cos(a) * 6, color, size: 0.25, life: 0.4, drag: 4 });
  });
}
// buff kalkanı: karakteri saran saydam küre
function bubble(follow, color, dur) {
  color = tc(color);
  const m = new THREE.Mesh(new THREE.SphereGeometry(1.25, 24, 16), new THREE.MeshBasicMaterial({ color, ...add(), side: THREE.FrontSide }));
  addFx(m, dur, (k, dt, e) => {
    m.position.set(e.follow.x, 1.0, e.follow.z);
    const s = k < 0.15 ? k / 0.15 : 1; m.scale.set(s, s * 1.15, s);
    m.material.opacity = 0.35 * (1 - k) + Math.sin(e.t * 12) * 0.05;
  }, { follow });
}

// ---------- kalıcı auralar (buff süresince) ----------
const auras = [];
export function addAura(obj, color, seconds, kind) {
  for (const a of auras) if (a.obj === obj && a.kind === kind) { a.until = performance.now() + seconds * 1000; return; }
  const circle = magicCircle(obj.group.position.x, obj.group.position.z, 1.1, color, 1e9, { follow: obj.group.position, alpha: 0.45, spin: 0.8, y: 0.06 });
  auras.push({ obj, color, kind, until: performance.now() + seconds * 1000, circle, acc: 0 });
}
function updateAuras(dt, alive) {
  const now = performance.now();
  for (let i = auras.length - 1; i >= 0; i--) {
    const a = auras[i];
    if (now > a.until || !alive(a.obj)) { a.circle.dur = a.circle.t + 0.3; auras.splice(i, 1); continue; }
    a.acc += dt;
    while (a.acc > 0.09) {
      a.acc -= 0.09;
      const p = a.obj.group.position, ang = Math.random() * Math.PI * 2;
      emit(p.x + Math.cos(ang) * 0.55, rnd(0.1, 0.6), p.z + Math.sin(ang) * 0.55, { vy: rnd(1, 2), color: a.color, size: 0.18, life: 0.9, drag: 0.5 });
    }
  }
}

// ---------- dışa açık ----------
export function initFx(sc, cam, rend, faceOffset) {
  scene = sc; camera = cam; renderer = rend; FACE.value = faceOffset || 0;
  vfxGeo('SlashArc');   // combat VFX mesh setini arka planda yükle
  fxTex('qi'); fxTex('flash'); fxTex('streak'); ['explosionsim','shockrings','sparkles','halos'].forEach(sheetTex);
  scene.add(makePoints());
  // beceri parlamaları için iki nokta ışık (sayı sabit kalsın diye baştan eklenir; sönükken ışık vermez)
  for (let i = 0; i < 2; i++) { const L = new THREE.PointLight('#ffffff', 0, 18, 1.4); L.userData.fxLight = true; scene.add(L); lights.push(L); }
}
export function updateFx(dt, alive = () => true) {
  if (!points) return;
  if (renderer && camera) {
    const h = renderer.domElement ? renderer.domElement.height : 800;
    pmat.uniforms.uScale.value = h / (2 * Math.tan((camera.fov || 50) * Math.PI / 360));
  }
  for (let i = effects.length - 1; i >= 0; i--) {
    const e = effects[i];
    e.t += dt;
    const k = Math.min(1, e.t / e.dur);
    TINT = e.tint;
    try {
      e.update(k, dt, e);
      if (e.lift) e.lift.position.y = groundFn(e.obj.position.x, e.obj.position.z);
      if (k >= 1) {
        if (e.obj) { scene.remove(e.lift || e.obj); disposeObj(e.obj); }
        if (e.onEnd) e.onEnd();
        effects.splice(i, 1);
      }
    } catch (err) { effects.splice(i, 1); console.warn('efekt', err); }
  }
  TINT = null;
  adaptQuality(dt);
  updateAuras(dt, alive);
  updateParticles(dt);
}
export function clearFx() {
  for (const e of effects) if (e.obj) { scene.remove(e.lift || e.obj); disposeObj(e.obj); }
  effects.length = 0; auras.length = 0; P.n = 0;
}

// normal vuruş kıvılcımı
export function hitSpark(pos, crit, kind, o = {}) {
  const y = (pos.y || 0) + 1.1, C = CLS_FX[o.cls];
  try { hitPack(pos, y, crit, kind, C); } catch (e) { /* süs */ }
  if (kind === 'stone') { burst(pos.x, y, pos.z, ['#d9d4c7', '#ffd23f'], crit ? 18 : 9, 5, { size: 0.16, life: 0.45, gravity: 9 }); if (crit) shockwave(pos.x, pos.z, 1.6, '#ffb347', 0.35, { y: 0.9 }); return; }
  if (C && crit) { critBlast(pos, C.cols, 1); return; }                         // kritik: sınıfın renginde büyük patlama
  if (C) { burst(pos.x, y, pos.z, [C.cols[0], C.cols[1], '#ffffff'], qn(10), 5, { size: 0.18, life: 0.35 }); flash(pos.x, y, pos.z, C.cols[0], 22, 0.15); return; }
  burst(pos.x, y, pos.z, crit ? ['#ffd23f', '#ff6a3d', '#ffffff'] : ['#ffffff', '#ffd9a0'], crit ? 22 : 8, crit ? 7 : 4.5, { size: crit ? 0.24 : 0.16, life: 0.35 });
  if (crit) shockwave(pos.x, pos.z, 1.6, '#ffb347', 0.35, { y: 0.9 });
}
// vuruşta ortak paket: Qi hilali (kritikte büyük) + yıldız parlaması; kritikte dikey çizgi
let _hitN = 0;
function hitPack(pos, y, crit, kind, C) {
  if (FXQ < 0.45) return;
  const col = C ? C.cols[0] : (crit ? '#ffd23f' : '#7fc8ff');
  starFlash(pos.x, y, pos.z, col, crit ? 1.7 : 1.0, crit ? 0.28 : 0.2);
  if (kind === 'stone') return;
  if (crit || (++_hitN % 2 === 0)) qiSlash(pos.x, y, pos.z, col, crit ? 2.5 : 1.5, { dur: crit ? 0.6 : 0.45 });
  if (crit) streakFx(pos.x, y, pos.z, '#ffffff', 2.0);
}
// seviye atlama (Metin2 tarzı): yükselen iki altın sarmal, ışınlar, ışık sütunu ve yıldız patlaması
function rays(follow, color, dur, n = 10) {
  color = tc(color);
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color, map: columnTex(), ...add() });
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 6), mat);
    const a = i / n * Math.PI * 2;
    m.position.set(Math.cos(a) * 0.9, 3, Math.sin(a) * 0.9); m.rotation.y = -a; m.rotation.z = Math.cos(a * 3) * 0.12;
    g.add(m);
  }
  addFx(g, dur, (k, dt, e) => {
    g.position.set(follow.x, 0, follow.z);
    g.rotation.y += dt * 1.2;
    const s = Math.min(1, k * 4); g.scale.set(1 + k * 0.6, s * (1 + k * 0.3), 1 + k * 0.6);
    mat.opacity = 0.75 * (1 - k);
  }, { onEnd: () => mat.dispose() });
}
export function levelUp(obj) {
  const p = obj.group.position;
  pillar(p.x, p.z, '#ffd23f', 11, 2.2, { follow: p, r: 1.2 });
  rays(p, '#fff1b8', 2.0);
  magicCircle(p.x, p.z, 3, '#ffd23f', 2.6, { follow: p, spin: 2.5 });
  magicCircle(p.x, p.z, 1.8, '#fff1b8', 2.6, { follow: p, spin: -3.5, y: 0.1 });
  shockwave(p.x, p.z, 6, '#fff1b8', 0.9);
  setTimeout(() => shockwave(p.x, p.z, 4, '#ffd23f', 0.7), 300);
  // iki sarmal: altın ve beyaz, karakteri sararak yükselir
  repeat(60, 0.025, (i) => {
    for (const side of [0, Math.PI]) {
      const a = i * 0.42 + side, r = 1.1 - i * 0.008;
      emit(p.x + Math.cos(a) * r, 0.1 + i * 0.07, p.z + Math.sin(a) * r, { vx: -Math.sin(a) * 0.8, vy: 0.9, vz: Math.cos(a) * 0.8,
        color: side ? '#fff1b8' : '#ffd23f', size: 0.34, life: 1.0, drag: 1 });
    }
  });
  // tepede yıldız patlaması
  setTimeout(() => {
    burst(p.x, 4.6, p.z, ['#ffd23f', '#fff1b8', '#ffffff', '#ffb347'], 70, 7, { size: 0.3, life: 1.2, gravity: 2.5, drag: 1.2 });
    shockwave(p.x, p.z, 2.5, '#ffffff', 0.5, { y: 4.6 });
  }, 1500);
  repeat(24, 0.07, () => burst(p.x, rnd(0.4, 3.5), p.z, ['#ffd23f', '#fff1b8'], 4, 3, { up: 2.5, size: 0.2, life: 1.0, drag: 1.2 }));
}
// metin taşı kırılması: taş parçaları saçılır, renkli patlama
export function stoneBreak(pos, color) {
  burst(pos.x, 1.8, pos.z, ['#3a3f4b', '#5a5e6a', '#2a2d36'], 46, 9, { size: 0.42, life: 1.1, gravity: 14, drag: 0.6 });
  burst(pos.x, 1.8, pos.z, [color, '#ffffff'], 50, 7, { size: 0.32, life: 0.8, drag: 1.5 });
  shockwave(pos.x, pos.z, 6, color, 0.8);
  pillar(pos.x, pos.z, color, 8, 0.8, { r: 1.4 });
}
// metin taşına vurunca içinden ejder kafası yükselir, kükrer ve alev püskürtür (parçacıktan, ek mesh yok)
export function stoneDragon(pos, color, toward) {
  const c = color || '#ff6a2a', dir = toward ? Math.atan2(toward.x - pos.x, toward.z - pos.z) : 0;
  const fx_ = Math.sin(dir), fz_ = Math.cos(dir);
  shockwave(pos.x, pos.z, 3.2, c, 0.6);
  shakeCam(0.25, 0.5, pos.x, pos.z);
  // boyun: taşın ortasından yükselip öne eğilir
  const n = 16;
  for (let i = 0; i <= n; i++) later(() => {
    const u = i / n, h = 1.2 + Math.sin(u * 1.5) * 2.6, f = u * u * 1.4;
    const x = pos.x + fx_ * f, z = pos.z + fz_ * f;
    for (let j = 0; j < 4; j++) emit(x + rnd(-0.18, 0.18), h + rnd(-0.15, 0.15), z + rnd(-0.18, 0.18), { color: j % 2 ? c : '#2a1008', size: 0.5 - u * 0.12, life: 0.55, drag: 2.5, grow: 0.5 });
    emit(x, h, z, { color: '#ffffff', size: 0.3, life: 0.2, drag: 3 });
  }, i * 28);
  // kafa, çene ve gözler
  later(() => {
    const hx = pos.x + fx_ * 1.4, hz = pos.z + fz_ * 1.4, hy = 3.7;
    flash(hx, hy, hz, c, 40, 0.5);
    for (let k = 0; k < 14; k++) emit(hx + rnd(-0.3, 0.3), hy + rnd(-0.25, 0.25), hz + rnd(-0.3, 0.3), { color: k % 3 ? '#1a0a06' : c, size: 0.7, life: 0.7, drag: 2, grow: 0.3 });
    emit(hx - fz_ * 0.3, hy + 0.25, hz + fx_ * 0.3, { color: '#ffee66', size: 0.35, life: 0.8, drag: 0.5 });
    emit(hx + fz_ * 0.3, hy + 0.25, hz - fx_ * 0.3, { color: '#ffee66', size: 0.35, life: 0.8, drag: 0.5 });
    for (let k = 0; k < 40; k++) { const s = rnd(5, 10); emit(hx + fx_ * 0.6, hy - 0.1, hz + fz_ * 0.6, { vx: fx_ * s + rnd(-1.4, 1.4), vy: rnd(-1.2, 0.8), vz: fz_ * s + rnd(-1.4, 1.4), color: k % 3 ? c : '#ffd23f', size: rnd(0.3, 0.6), life: rnd(0.4, 0.7), drag: 2, grow: 1.2 }); }
  }, 430);
}
// metin taşı çevresinde yükselen ışık zerresi
export function stoneWisp(pos, color) {
  const a = Math.random() * Math.PI * 2, r = 1.2 + Math.random() * 0.8;
  emit(pos.x + Math.cos(a) * r, 0.2, pos.z + Math.sin(a) * r, { vx: -Math.cos(a) * 0.3, vy: rnd(0.8, 1.6), vz: -Math.sin(a) * 0.3, color, size: 0.22, life: 1.8, drag: 0.3 });
}
// yaratık ateş püskürtmesi (ör. Ateş Kertenkelesi)
export function breath(from, to, color) {
  vtFlameJet(from, to, color, 8, 0.1);
  const dx = to.x - from.x, dz = to.z - from.z, d = Math.max(0.1, Math.hypot(dx, dz));
  for (let i = 0; i < 40; i++) {
    const s = rnd(6, 11);
    emit(from.x + dx / d * 0.8, from.y, from.z + dz / d * 0.8, { vx: dx / d * s + rnd(-1.5, 1.5), vy: rnd(-0.5, 1.2), vz: dz / d * s + rnd(-1.5, 1.5),
      color: i % 3 ? color : '#ffd23f', size: rnd(0.3, 0.6), life: rnd(0.3, 0.55), drag: 2, grow: 1.2 });
  }
}

// yüksek alev: hedefin üstünde yükselen alev sütunu + hedefi saran yanma (≈3 sn)
export function inferno(from, to, color) {
  color = tc(color);
  vtFlameJet({ x: from.x, y: from.y + 0.3, z: from.z }, to, color, 9, 0.8);
  for (let i = 0; i < 10; i++) later(() => vtQuad('flameband', i % 3 ? '#ff8a2a' : '#ffd23f', 1.9, to.x + rnd(-0.4, 0.4), 0.4, to.z + rnd(-0.4, 0.4), 0.9, { rise: 2.4, g0: 0.5, swell: 0.8 }), 250 + i * 260);   // hedefi saran yanma
  const dx = to.x - from.x, dz = to.z - from.z, d = Math.max(0.1, Math.hypot(dx, dz)), nx = dx / d, nz = dz / d;
  flash(to.x, 2.2, to.z, color, 55, 1.2);
  addFx(null, 0.8, (k) => {
    for (let i = 0; i < 26; i++) {
      const t = Math.random();
      emit(from.x + nx * (0.8 + t * (d - 0.8)) + rnd(-0.4, 0.4), from.y + 0.2, from.z + nz * (0.8 + t * (d - 0.8)) + rnd(-0.4, 0.4), { vx: nx * 2 + rnd(-0.6, 0.6), vy: rnd(5, 9), vz: nz * 2 + rnd(-0.6, 0.6), color: i % 4 === 0 ? '#ffd23f' : i % 3 === 0 ? '#ff8a1a' : color, size: rnd(0.35, 0.8), life: rnd(0.5, 0.9), drag: 1.2, grow: 1.4 });
    }
  });
  addFx(null, 3, (k) => {
    for (let i = 0; i < 6; i++) emit(to.x + rnd(-0.5, 0.5), 0.2 + rnd(0, 1.2), to.z + rnd(-0.5, 0.5), { vx: rnd(-0.4, 0.4), vy: rnd(2.5, 4.5), vz: rnd(-0.4, 0.4), color: i % 3 ? '#ff6a1a' : '#ffd23f', size: rnd(0.25, 0.5), life: rnd(0.4, 0.7), drag: 0.8, grow: 0.8 });
  });
  shockwave(to.x, to.z, 3, color, 0.5);
}
// ejderin ağzından uzayan alev: ~0.9 sn süren koni; çekirdek parlak, uç koyu renkli, duman ve ışık
export function dragonBreath(from, to, color, len = 9) {
  color = tc(color);
  vtFlameJet(from, to, color, len, 0.15);
  const dx = to.x - from.x, dz = to.z - from.z, d = Math.max(0.1, Math.hypot(dx, dz)), nx = dx / d, nz = dz / d;
  const ty = 1.1, ny = (ty - from.y) / Math.max(d, 4);
  flash(from.x + nx * 1.5, from.y, from.z + nz * 1.5, color, 35, 0.9);
  addFx(null, 0.9, (k, dt) => {
    const n = Math.round(30 * Math.min(1, k * 6) * (1 - k * 0.4));
    for (let i = 0; i < n; i++) {
      const sp = rnd(len * 0.8, len * 1.7), spread = 0.13;
      const c = i % 4 === 0 ? '#ffd23f' : i % 3 === 0 ? '#ff8a1a' : i % 7 === 0 ? '#fff2b0' : color;
      emit(from.x + rnd(-0.12, 0.12), from.y + rnd(-0.12, 0.12), from.z + rnd(-0.12, 0.12), {
        vx: (nx + rnd(-spread, spread)) * sp, vy: (ny + rnd(-0.05, 0.08)) * sp, vz: (nz + rnd(-spread, spread)) * sp,
        color: c, size: rnd(0.22, 0.5), life: rnd(0.35, 0.65), drag: 1.6, grow: 1.6 });
    }
    if (Math.random() < 0.5) emit(from.x + nx * len * 0.7 + rnd(-1, 1), from.y + rnd(0, 0.8), from.z + nz * len * 0.7 + rnd(-1, 1), { vx: nx * 2, vy: rnd(0.6, 1.4), vz: nz * 2, color: '#3a1810', size: 0.9, life: 0.9, drag: 0.5, grow: 1.5 });
  });
}

// metin taşından çıkan ejderha kafasının ağzından yukarı-öne doğru alev: dir = birim yön (y bileşeni dahil), ~1 sn
export function stoneBreath(from, dir, color, dur = 1.0, pow = 1) {
  color = tc(color);
  const q = LOW ? 0.6 : 1;
  flash(from.x + dir.x * 1.5, from.y + dir.y * 1.5, from.z + dir.z * 1.5, color, 45 * Math.min(pow, 1.6), dur);
  addFx(null, dur, (k, dt) => {
    const n = Math.round(26 * pow * q * Math.min(1, k * 8) * (1 - k * 0.5));
    for (let i = 0; i < n; i++) {
      const sp = rnd(5.5, 10.5) * (0.8 + pow * 0.35), spread = 0.16 + 0.04 * pow;
      const c = i % 4 === 0 ? '#ffd23f' : i % 3 === 0 ? '#ff8a1a' : i % 7 === 0 ? '#fff2b0' : color;
      emit(from.x + rnd(-0.1, 0.1), from.y + rnd(-0.1, 0.1), from.z + rnd(-0.1, 0.1), {
        vx: (dir.x + rnd(-spread, spread)) * sp, vy: (dir.y + rnd(-spread, spread)) * sp + 0.6, vz: (dir.z + rnd(-spread, spread)) * sp,
        color: c, size: rnd(0.24, 0.55) * (0.8 + pow * 0.35), life: rnd(0.4, 0.75) * (0.9 + pow * 0.2), drag: 1.7, grow: 1.7 });
    }
    if (Math.random() < 0.45 * q) emit(from.x + dir.x * 5 + rnd(-1, 1), from.y + dir.y * 5 + rnd(0, 0.8), from.z + dir.z * 5 + rnd(-1, 1), { vx: dir.x * 2, vy: rnd(0.8, 1.8), vz: dir.z * 2, color: '#3a1810', size: 0.6 * pow, life: 0.9, drag: 1, grow: 1.2 });
    if (pow > 1 && Math.random() < 0.6 * q) emit(from.x + dir.x * rnd(3, 9), from.y + dir.y * rnd(3, 9) + rnd(0, 1), from.z + dir.z * rnd(3, 9), { vx: rnd(-1, 1), vy: rnd(2, 4), vz: rnd(-1, 1), color: '#ffcf6a', size: 0.14, life: rnd(0.8, 1.5), drag: 0.4 });   // kıvılcım / köz
  });
}
// metin ejderi kaybolurken zeminde kızıl ateş patlaması ve büyülü enerji halkası
export function stoneDeathBurst(pos) {
  const q = LOW ? 0.55 : 1;
  shockwave(pos.x, pos.z, 8, '#ff4a1a', 0.8);
  shockwave(pos.x, pos.z, 5, '#ffd23f', 0.55);
  burst(pos.x, 0.5, pos.z, ['#ff4a10', '#ff9a20', '#ffd860', '#fff2b0'], Math.round(70 * q), 9, { size: 0.4, life: 0.9, gravity: -1, drag: 1.4, grow: 0.8 });
  burst(pos.x, 0.3, pos.z, ['#ffb040', '#ff6a1a'], Math.round(40 * q), 6, { flat: true, size: 0.3, life: 0.8, drag: 1.2 });
  pillar(pos.x, pos.z, '#ff6a1a', 9, 0.9, { r: 1.8 });
  smokePuff(pos.x, pos.z, '#3a2018', Math.round(20 * q));
  shakeFn && shakeFn(0.3, 0.45, pos.x, pos.z);
  flash(pos.x, 2.5, pos.z, '#ff7a30', 70, 0.7);
}

// ---------- imza efektleri: her beceriyi birbirinden ayıran şekiller ----------
const lights = []; let lightIdx = 0;
// çevreyi bir anlığına beceri renginde aydınlatır
function flash(x, y, z, color, power = 40, dur = 0.45) {
  if (!lights.length) return;
  const L = lights[lightIdx++ % lights.length];
  if (!L.parent && scene) scene.add(L);
  L.color.set(tc(color)); L.position.set(x, y, z);
  addFx(null, dur, (k) => { L.intensity = power * (1 - k) * (1 - k); }, { onEnd: () => { L.intensity = 0; } });
}
// ileri uçan hilal kılıç dalgası
function crescentWave(x, z, dir, color, o = {}) {
  color = tc(color);
  const r = o.r || 1.6, len = 2.2, g = new THREE.Group(); g.position.set(x, o.y || 1.0, z); g.rotation.y = dir;
  const tilt = new THREE.Group(); tilt.rotation.z = o.tilt || 0; g.add(tilt);
  const mat = new THREE.MeshBasicMaterial({ color, vertexColors: true, ...add() });
  const m = new THREE.Mesh(arcGeo(r * 0.55, r, len), mat); m.rotation.y = -len / 2;
  const core = new THREE.Mesh(arcGeo(r * 0.86, r * 0.98, len), new THREE.MeshBasicMaterial({ color: '#ffffff', vertexColors: true, ...add() })); core.rotation.y = -len / 2;
  tilt.add(m, core);
  const dx = Math.sin(dir), dz = Math.cos(dir), speed = o.speed || 16, dist = o.dist || 8;
  addFx(g, dist / speed, (k, dt) => {
    g.position.x += dx * speed * dt; g.position.z += dz * speed * dt;
    g.scale.setScalar(0.7 + k * 0.8);
    mat.opacity = 1 - k * k; core.material.opacity = (1 - k) * 0.9;
    if (Math.random() < 0.8) emit(g.position.x + rnd(-0.6, 0.6), g.position.y + rnd(-0.3, 0.3), g.position.z + rnd(-0.6, 0.6), { vx: dx * 2, vz: dz * 2, vy: rnd(-0.5, 0.5), color, size: 0.28, life: 0.35, drag: 3 });
  });
}
// dönen hortum: iç içe üç saydam koni ve yükselen sarmal
function tornado(follow, color, dur, r = 1.6, h = 4.5) {
  color = tc(color);
  const g = new THREE.Group(), cones = [];
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r * (1 - i * 0.2), r * 0.25, h * (1 - i * 0.12), 20, 1, true),
      new THREE.MeshBasicMaterial({ color: i === 2 ? '#ffffff' : color, map: columnTex(), ...add() }));
    m.position.y = h * (1 - i * 0.12) / 2; g.add(m); cones.push(m);
  }
  addFx(g, dur, (k, dt, e) => {
    g.position.set(e.follow.x, 0, e.follow.z);
    cones.forEach((m, i) => { m.rotation.y += dt * (9 + i * 5) * (i % 2 ? -1 : 1); m.material.opacity = (i === 2 ? 0.35 : 0.6) * Math.min(1, k * 6) * (1 - k); });
    g.scale.set(1 + Math.sin(e.t * 20) * 0.04, Math.min(1, k * 4), 1 + Math.sin(e.t * 20) * 0.04);
    for (let j = 0; j < 3; j++) { const a = e.t * 14 + j * 2.1, y = (e.t * 3 + j * 0.7) % h, rr = r * (0.3 + 0.7 * y / h); emit(e.follow.x + Math.cos(a) * rr, y, e.follow.z + Math.sin(a) * rr, { vx: -Math.sin(a) * 4, vy: 2, vz: Math.cos(a) * 4, color, size: 0.22, life: 0.35, drag: 2 }); }
  }, { follow });
}
// yerden fışkıran taş/kristal dikenler
function spikes(x, z, color, n, r, o = {}) {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  const rock = new THREE.MeshStandardMaterial({ color: o.rock || '#5d564c', roughness: 0.8, emissive: tc(color), emissiveIntensity: o.glow || 0.25, flatShading: true });
  const list = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2 + rnd(-0.2, 0.2), d = r * rnd(0.55, 1), hh = rnd(0.9, 1.7) * (o.h || 1);
    const m = new THREE.Mesh(new THREE.ConeGeometry(rnd(0.18, 0.32), hh, 5), rock);
    m.position.set(Math.cos(a) * d, -hh, Math.sin(a) * d); m.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35);
    m.userData.h = hh; m.userData.delay = d / r * 0.25; g.add(m); list.push(m);
  }
  addFx(g, o.dur || 1.1, (k, dt, e) => {
    for (const m of list) {
      const t = Math.max(0, e.t - m.userData.delay), up = Math.min(1, t * 9), down = Math.max(0, (e.t - (e.dur - 0.35)) / 0.35);
      m.position.y = -m.userData.h * 0.5 + m.userData.h * 0.9 * up - m.userData.h * down;
    }
  }, { onEnd: () => rock.dispose() });
  burst(x, 0.3, z, ['#6b5a44', tc(color)], n * 3, 6, { up: 3, size: 0.3, life: 0.7, gravity: 12 });
}
// altıgen örgülü kalkan kubbesi
function dome(follow, color, dur, r = 1.5) {
  color = tc(color);
  const g = new THREE.Group();
  const wire = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), new THREE.MeshBasicMaterial({ color, wireframe: true, ...add() }));
  const skin = new THREE.Mesh(new THREE.IcosahedronGeometry(r * 0.98, 2), new THREE.MeshBasicMaterial({ color, ...add(), side: THREE.FrontSide }));
  g.add(wire, skin);
  addFx(g, dur, (k, dt, e) => {
    g.position.set(e.follow.x, 1.0, e.follow.z);
    const s = Math.min(1, e.t * 5); g.scale.set(s, s * 1.1, s);
    wire.rotation.y += dt * 0.8; skin.rotation.y -= dt * 0.4;
    wire.material.opacity = 0.85 * (1 - k * k) * (0.75 + Math.sin(e.t * 16) * 0.25); skin.material.opacity = 0.22 * (1 - k);
  }, { follow });
}
// açılan nilüfer: iki kat yaprak, ortadan yükselen ışık
function petalTex() {
  if (texCache.petal) return texCache.petal;
  const c = document.createElement('canvas'); c.width = 64; c.height = 128;
  const x = c.getContext('2d');
  if (x && x.createRadialGradient) {
    const gr = x.createRadialGradient(32, 80, 4, 32, 70, 60); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.beginPath(); x.ellipse(32, 66, 24, 60, 0, 0, Math.PI * 2); x.fill();
  }
  texCache.petal = new THREE.CanvasTexture(c); texCache.petal.userData = { shared: true };
  return texCache.petal;
}
function lotus(x, z, color, dur = 1.4, follow = null) {
  color = tc(color);
  const g = new THREE.Group(); g.position.set(x, 0.1, z);
  const petals = [];
  for (const [n, len, rise, col] of [[8, 1.3, 0.9, color], [5, 0.9, 1.25, '#ffffff']]) {
    for (let i = 0; i < n; i++) {
      const piv = new THREE.Group(); piv.rotation.y = i / n * Math.PI * 2 + (len < 1 ? 0.3 : 0);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.55, len), new THREE.MeshBasicMaterial({ color: col, map: petalTex(), ...add() }));
      m.position.z = len / 2; m.rotation.x = -Math.PI / 2;
      const hinge = new THREE.Group(); hinge.add(m); piv.add(hinge); g.add(piv);
      petals.push({ hinge, m, rise });
    }
  }
  addFx(g, dur, (k, dt, e) => {
    if (e.follow) g.position.set(e.follow.x, 0.1, e.follow.z);
    const open = Math.min(1, e.t * 2.2);
    g.rotation.y += dt * 0.6;
    for (const p of petals) { p.hinge.rotation.x = -p.rise * (1 - open) - 0.25 * open + 0.15; p.m.material.opacity = 0.9 * Math.min(1, e.t * 6) * (1 - k); }
    g.scale.setScalar(0.6 + open * 0.6);
  }, { follow });
}
// karanlık bulut ve içinden çakan şimşekler
function thunderCloud(x, z, color, dur = 1.2, strikes = []) {
  color = tc(color);
  const g = new THREE.Group(); g.position.set(x, 7.5, z);
  const dark = new THREE.Mesh(new THREE.CircleGeometry(3, 32), new THREE.MeshBasicMaterial({ color: '#1c2236', map: radialTex(), transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  const glowM = new THREE.Mesh(new THREE.CircleGeometry(2.2, 32), new THREE.MeshBasicMaterial({ color, map: radialTex(), ...add() }));
  dark.rotation.x = glowM.rotation.x = Math.PI / 2; glowM.position.y = -0.05; g.add(dark, glowM);
  let next = 0.15;
  addFx(g, dur, (k, dt, e) => {
    g.rotation.y += dt * 0.5;
    dark.material.opacity = 0.85 * Math.min(1, e.t * 5) * (1 - k * k);
    glowM.material.opacity = Math.random() < 0.15 ? 0.9 : 0.2 * (1 - k);
    if (e.t > next && k < 0.85) {
      next = e.t + rnd(0.12, 0.3);
      const t = strikes.length ? strikes[Math.floor(Math.random() * strikes.length)] : { x: x + rnd(-2, 2), z: z + rnd(-2, 2) };
      lightning({ x: x + rnd(-1.5, 1.5), y: 7.3, z: z + rnd(-1.5, 1.5) }, { x: t.x, y: 0.2, z: t.z }, color, 0.25);
      flash(t.x, 3, t.z, color, 35, 0.25);
    }
  });
}
// ileri püsküren alev konisi
function fireCone(x, z, dir, color, len = 7, spread = 0.45, dur = 0.7) {
  const dx = Math.sin(dir), dz = Math.cos(dir), cols = Array.isArray(color) ? color : [color];
  repeat(Math.round(dur / 0.035), 0.035, () => {
    for (let i = 0; i < 7; i++) {
      const a = dir + rnd(-spread, spread), sp = rnd(len * 1.1, len * 1.7);
      emit(x + dx * 0.8, rnd(0.9, 1.5), z + dz * 0.8, { vx: Math.sin(a) * sp, vy: rnd(-0.3, 1.2), vz: Math.cos(a) * sp, color: cols[i % cols.length], size: rnd(0.4, 0.8), life: rnd(0.45, 0.65), drag: 1.6, grow: 1.6 });
    }
  });
}
// sırtta açılan ışık kanatları
function wingTex() {
  if (texCache.wing) return texCache.wing;
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const x = c.getContext('2d');
  if (x && x.createLinearGradient) {
    for (let i = 0; i < 9; i++) {
      const a = -0.2 - i * 0.16, l = 230 - i * 14;
      const gr = x.createLinearGradient(0, 120, Math.cos(a) * l, 120 + Math.sin(a) * l);
      gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      x.strokeStyle = gr; x.lineWidth = 16 - i; x.lineCap = 'round';
      x.beginPath(); x.moveTo(6, 120); x.lineTo(Math.cos(a) * l, 120 + Math.sin(a) * l); x.stroke();
    }
  }
  texCache.wing = new THREE.CanvasTexture(c); texCache.wing.userData = { shared: true };
  return texCache.wing;
}
function wings(follow, color, dur = 1.6) {
  color = tc(color);
  const g = new THREE.Group(), sides = [];
  for (const sx of [-1, 1]) {
    const piv = new THREE.Group();
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), new THREE.MeshBasicMaterial({ color, map: wingTex(), ...add() }));
    m.position.set(1.2, 0.45, 0); if (sx < 0) { m.scale.x = -1; m.position.x = -1.2; }
    piv.add(m); g.add(piv); sides.push({ piv, m, sx });
  }
  addFx(g, dur, (k, dt, e) => {
    g.position.set(e.follow.x, 1.45, e.follow.z);
    if (camera) g.rotation.y = Math.atan2(camera.position.x - e.follow.x, camera.position.z - e.follow.z);
    const open = Math.min(1, e.t * 3), flap = Math.sin(e.t * 7) * 0.15;
    for (const s of sides) { s.piv.rotation.z = s.sx * (-0.6 + open * 0.75 + flap); s.m.material.opacity = 0.9 * Math.min(1, e.t * 5) * (1 - k * k); }
  }, { follow });
}

// ---------- beceri yardımcıları ----------
// büyü toplama: parçacıklar karakterin göğsüne/eline doğru akar, ayağının altında küçük çember
function charge(follow, at, color, dur = 0.35, n = 26) {
  const p0 = follow || at;
  magicCircle(p0.x, p0.z, 1.3, color, dur + 0.35, { follow, spin: 5, alpha: 0.8 });
  repeat(Math.round(n / 2), dur / (n / 2), () => {
    for (let j = 0; j < 2; j++) {
      const a = Math.random() * Math.PI * 2, r = rnd(1.3, 2.2), y = rnd(0.2, 2.2);
      const c = follow || at, tx = at ? at.x : c.x, ty = at && at.y ? at.y : 1.2, tz = at ? at.z : c.z;
      const sx = c.x + Math.cos(a) * r, sz = c.z + Math.sin(a) * r, k = 1 / 0.28;
      emit(sx, y, sz, { vx: (tx - sx) * k, vy: (ty - y) * k, vz: (tz - sz) * k, color, size: 0.2, life: 0.28, drag: 0 });
    }
  });
}
// karakterin çevresinde farklı yüksekliklerde dönen rün halkaları (buff)
function runeRings(follow, color, dur, r = 1.4) {
  [0.15, 1.0, 1.9].forEach((y, i) => later(() => magicCircle(follow.x, follow.z, r * (1 - i * 0.18), color, dur - i * 0.12, { follow, y, spin: i % 2 ? -3.2 : 3.2, alpha: 0.75 }), i * 120));
}
// karakterin çevresinde dönen parlak küreler/kıymıklar
function orbit(follow, color, dur, n = 6, r = 1.1, h = 1.2) {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: tc(color), map: radialTex(), ...add() });
  const core = new THREE.MeshBasicMaterial({ color: '#ffffff', ...add() });
  const orbs = [];
  for (let i = 0; i < n; i++) {
    const o = new THREE.Group();
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), mat);
    const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.09), core);
    o.add(gl, c); g.add(o); orbs.push({ o, gl, a: i / n * Math.PI * 2 });
  }
  addFx(g, dur, (k, dt, e) => {
    g.position.set(follow.x, 0, follow.z);
    const s = Math.min(1, k * 6) * Math.min(1, (1 - k) * 5);
    for (const b of orbs) {
      b.a += dt * 4.5;
      b.o.position.set(Math.cos(b.a) * r, h + Math.sin(b.a * 2 + e.t * 3) * 0.35, Math.sin(b.a) * r);
      b.o.scale.setScalar(Math.max(0.001, s));
      if (camera) b.gl.quaternion.copy(camera.quaternion);
      if (Math.random() < 0.35) { const wp = b.o.position; emit(g.position.x + wp.x, wp.y, g.position.z + wp.z, { color, size: 0.16, life: 0.35, drag: 2 }); }
    }
    mat.opacity = 0.9 * s;
  }, { onEnd: () => { mat.dispose(); core.dispose(); } });
}
// hedefe çarpma ışığı
function impact(t, color, big = 1) {
  vtStar(t.x, 1.2, t.z, color, 2.4 * big);
  burst(t.x, 1.1, t.z, [color, '#ffffff'], Math.round(16 * big), 5 * big, { size: 0.26, life: 0.4 });
  shockwave(t.x, t.z, 1.6 * big, color, 0.35, { y: 0.9 });
  shockwave(t.x, t.z, 2.2 * big, color, 0.45);
}
// gökten inen yıldırım (M3 süsü ve şaman)
function skyBolt(x, z, color) {
  lightning({ x: x + rnd(-0.6, 0.6), y: 10, z: z + rnd(-0.6, 0.6) }, { x, y: 0.1, z }, color, 0.3);
  shockwave(x, z, 1.8, color, 0.35);
}
// toz/rüzgâr izi (hamle)
function trail(a, b, color, n = 30) {
  for (let i = 0; i < n; i++) {
    const t = i / n, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
    emit(x + rnd(-0.3, 0.3), rnd(0.2, 1.6), z + rnd(-0.3, 0.3), { vx: (a.x - b.x) * 0.4, vy: rnd(0, 0.6), vz: (a.z - b.z) * 0.4, color, size: rnd(0.25, 0.45), life: rnd(0.3, 0.6), drag: 2, grow: 1 });
  }
}
// ustalık süsü: M1 çift çember ve sarmal, M2 ışık sütunu ve küreler, M3 kızıl yıldırımlar ve alev halkası
// usta / büyük usta / kutsal: becerinin rengi değişir; ayakta hafif bir mühür ve yerde ateş/kıvılcım (yukarı fışkıran sütun yok)
function masteryFx(tier, f, follow, color, r) {
  if (!tier) return;
  const c = follow || f;
  magicCircle(c.x, c.z, 1.4 + tier * 0.3, color, 0.9, { follow, spin: 2.2, alpha: 0.7 });
  if (tier >= 2) orbit(follow || c, color, 0.9, 3 + tier, 1.2, 0.9);
  if (tier >= 3) {
    repeat(10, 0.05, (i) => { const a = i / 10 * Math.PI * 2, d = Math.max(2, (r || 3) * 0.75); flames(c.x + Math.cos(a) * d, c.z + Math.sin(a) * d, [color, '#ff8a3d'], 5, { r: 0.35, power: 0.8 }); });
  }
}

// Bir becerinin görüntüsü. ctx: { caster: oyuncu nesnesi | null, from: {x,z}, facing, targets: [{x,y,z,obj}], lv }
// =====================================================================================
// 9.100 · Sınıf imza efektleri: her beceri üç aşamalı (hazırlık → vuruş → dağılma)
// Şövalye: kızıl-turuncu ateş, yer çatlakları · Lanetli/Elf: kara-mor büyü, elektrik mavisi · Suikastçı: mavi-yeşil iz, seri kesik
// Büyücü: altın-mavi-beyaz yıldırım ve yükselen halkalar. Efekt yoğunluğu cihaza ve anlık FPS'e göre ayarlanır.
// =====================================================================================
let FXQ = (/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || (navigator.hardwareConcurrency || 8) <= 4) ? 0.6 : 1;
const FXQ_MAX = FXQ;
let _ema = 1 / 60, _qT = 0;
export const fxQuality = () => FXQ;
const qn = (n) => Math.max(1, Math.round(n * FXQ));
function adaptQuality(dt) {         // FPS düşerse efekt sayısı azalır, toparlanınca geri artar
  _ema += (Math.min(dt, 0.1) - _ema) * 0.05; _qT += dt;
  if (_qT < 1.5) return; _qT = 0;
  if (_ema > 1 / 38 && FXQ > 0.4) FXQ = Math.max(0.4, FXQ - 0.1);
  else if (_ema < 1 / 54 && FXQ < FXQ_MAX) FXQ = Math.min(FXQ_MAX, FXQ + 0.05);
}
const CLS_FX = {
  savasci: { cols: ['#ff3a10', '#ffb02e', '#ffe9a8'], dark: '#7a1608', shake: 1.0 },
  ninja: { cols: ['#3fe0ff', '#3cff9a', '#e8fff8'], dark: '#0a3a4a', shake: 0.55 },
  sura: { cols: ['#7a2cff', '#2a8cff', '#d9a8ff'], dark: '#1a0a2e', shake: 0.8 },
  saman: { cols: ['#ffd23f', '#4fa8ff', '#ffffff'], dark: '#1a2a5a', shake: 0.9 },
  okcu: { cols: ['#ff5a3c', '#ffd23f', '#ffffff'], dark: '#5a1008', shake: 1.0 },
  elf: { cols: ['#ff3b2f', '#b06bff', '#ffd9d0'], dark: '#2a0a1a', shake: 0.9 },
};
const UNIT = new THREE.PlaneGeometry(1, 1); UNIT.userData = { shared: true };
// parlayan yer çatlakları: kıvrımlı, dallı, kor sıçratır
function fissure(x, z, dir, len, color, o = {}) {
  color = tc(color);
  const g = new THREE.Group(); g.position.set(x, 0.06, z);
  const dark = new THREE.MeshBasicMaterial({ color: '#120a06', transparent: true, opacity: 0.9, depthWrite: false });
  const glowM = new THREE.MeshBasicMaterial({ color, ...add() }), hot = new THREE.MeshBasicMaterial({ color: '#ffffff', ...add() });
  const nb = qn(o.n || 5), spread = o.spread == null ? 0.55 : o.spread, steps = 6, segs = [];
  for (let b = 0; b < nb; b++) {
    let a = dir + (nb > 1 ? (b / (nb - 1) - 0.5) * 2 * spread : 0) + rnd(-0.08, 0.08), px = 0, pz = 0;
    const L = len * rnd(0.6, 1), sl = L / steps;
    for (let s = 0; s < steps; s++) {
      a += rnd(-0.35, 0.35);
      const nx = px + Math.sin(a) * sl, nz = pz + Math.cos(a) * sl;
      const grp = new THREE.Group(); grp.position.set((px + nx) / 2, 0, (pz + nz) / 2); grp.rotation.y = a;
      const w = (o.w || 0.24) * (1 - s / steps * 0.7);
      for (const [m, k, y] of [[dark, 1.7, 0], [glowM, 0.85, 0.012], [hot, 0.32, 0.024]]) {
        const p = new THREE.Mesh(UNIT, m); p.scale.set(w * k, sl * 1.2, 1); p.rotation.x = -Math.PI / 2; p.position.y = y; p.renderOrder = 2 + Math.round(y * 100); grp.add(p);
      }
      grp.visible = false; g.add(grp); segs.push({ grp, at: 0.04 + (s / steps) * 0.2 + b * 0.008, x: (px + nx) / 2, z: (pz + nz) / 2 });
      px = nx; pz = nz;
    }
  }
  addFx(g, o.dur || 1.7, (k, dt, e) => {
    for (const s of segs) {
      if (!s.grp.visible && k >= s.at) { s.grp.visible = true; if (Math.random() < 0.7) emit(x + s.x, 0.15, z + s.z, { vx: rnd(-0.6, 0.6), vy: rnd(1.5, 3.4), vz: rnd(-0.6, 0.6), color: Math.random() < 0.5 ? color : '#ffd9a0', size: 0.2, life: 0.7, drag: 0.8, gravity: -0.5 }); }
    }
    glowM.opacity = 0.95 * Math.max(0, 1 - Math.max(0, k - 0.15) * 1.6); hot.opacity = 0.9 * Math.max(0, 1 - Math.max(0, k - 0.1) * 2.6);
    dark.opacity = 0.9 * (k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4);
    if (k < 0.55 && Math.random() < 0.3 * FXQ && segs.length) { const s = segs[Math.floor(Math.random() * segs.length)]; emit(x + s.x, 0.1, z + s.z, { vy: rnd(1, 2.2), color, size: 0.16, life: 0.6, drag: 0.5 }); }
  });
}
// yere yayılan geniş enerji dalgası (hilal ya da tam halka)
function floorArc(x, z, dir, r, color, dur, o = {}) {
  color = tc(color);
  const len = o.len || Math.PI * 2, g = new THREE.Group(); g.position.set(x, o.y || 0.11, z);
  const mat = new THREE.MeshBasicMaterial({ color, vertexColors: true, ...add() });
  const m = new THREE.Mesh(arcGeo(0.62, 1, len, len > 4 ? 48 : 28), mat), core = new THREE.Mesh(arcGeo(0.86, 0.98, len, len > 4 ? 48 : 28), new THREE.MeshBasicMaterial({ color: '#ffffff', vertexColors: true, ...add() }));
  m.rotation.y = core.rotation.y = dir - len / 2; g.add(m, core);
  addFx(g, dur, (k) => {
    const e = 1 - Math.pow(1 - k, 3); g.scale.setScalar(Math.max(0.05, (o.from || 0.25) + e * r));
    mat.opacity = 1 - k * k; core.material.opacity = (1 - k) * 0.85;
    if (o.sparks && Math.random() < 0.7 * FXQ) { const a = dir + (Math.random() - 0.5) * (len > 4 ? 6.28 : len), rr = g.scale.x; emit(x + Math.sin(a) * rr, 0.2, z + Math.cos(a) * rr, { vy: rnd(0.8, 2.4), color: Math.random() < 0.5 ? color : '#ffffff', size: 0.2, life: 0.5, drag: 1 }); }
  });
}
// yerden yükselip sönen enerji halkaları (kutsal/büyü)
function risingRings(x, z, color, n, r, h, o = {}) {
  n = qn(n);
  for (let i = 0; i < n; i++) later(() => {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 40), new THREE.MeshBasicMaterial({ color: tc(color), ...add() }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.1, z);
    addFx(m, o.dur || 0.9, (k, dt, e) => {
      if (o.follow) m.position.x = o.follow.x, m.position.z = o.follow.z;
      m.position.y = 0.1 + h * (1 - Math.pow(1 - k, 2)); m.scale.setScalar(r * (1 - k * 0.35)); m.material.opacity = 0.9 * (1 - k) * Math.min(1, k * 10);
      if (Math.random() < 0.5 * FXQ) { const a = Math.random() * 6.28; emit(m.position.x + Math.cos(a) * m.scale.x, m.position.y, m.position.z + Math.sin(a) * m.scale.x, { vy: rnd(0.4, 1.2), color: Math.random() < 0.4 ? '#ffffff' : color, size: 0.14, life: 0.5, drag: 1 }); }
    });
  }, i * (o.gap || 100));
}
// silahın etrafında spiral dönen alevler (kara alev / ateş)
function weaponOrbit(caster, cols, dur, o = {}) {
  const w = caster && caster.wMesh; if (!w || !w.parent) return;
  const tmp = new THREE.Vector3(); let ph = 0;
  repeat(Math.round(dur / 0.03), 0.03, (i) => {
    ph += 0.9;
    for (let j = 0; j < qn(o.n || 3); j++) {
      const u = Math.random(), a = ph + j * 2.1 + u * 4, rad = o.r || 0.2;
      tmp.set(Math.cos(a) * rad, 0.05 + u * 1.0, Math.sin(a) * rad); w.localToWorld(tmp);
      emit(tmp.x, tmp.y, tmp.z, { vx: Math.cos(a + 1.6) * 0.8, vy: rnd(0.6, 1.8), vz: Math.sin(a + 1.6) * 0.8, color: cols[(i + j) % cols.length], size: rnd(0.22, 0.4), life: 0.5, drag: 1.4, grow: -0.5 });
    }
  });
}
// hazırlık aşaması: ışık topluluğu elde/silahta toplanır
function gather(caster, follow, cols, dur = 0.28, n = 22) {
  const w = caster && caster.wMesh, tmp = new THREE.Vector3();
  repeat(Math.max(2, qn(n / 2)), dur / Math.max(2, qn(n / 2)), (i) => {
    for (let j = 0; j < 2; j++) {
      const a = Math.random() * 6.283, rr = rnd(1.2, 2.2), cx = follow ? follow.x : 0, cz = follow ? follow.z : 0;
      let tx = cx, ty = 1.3, tz = cz;
      if (w && w.parent) { tmp.set(0, 0.2 + Math.random() * 0.8, 0); w.localToWorld(tmp); tx = tmp.x; ty = tmp.y; tz = tmp.z; }
      const sx = cx + Math.cos(a) * rr, sz = cz + Math.sin(a) * rr, sy = rnd(0.3, 2.2), k = 1 / 0.26;
      emit(sx, sy, sz, { vx: (tx - sx) * k, vy: (ty - sy) * k, vz: (tz - sz) * k, color: cols[(i + j) % cols.length], size: 0.2, life: 0.26 });
    }
  });
  if (follow) magicCircle(follow.x, follow.z, 1.5, cols[0], dur + 0.4, { follow, spin: 5, alpha: 0.7 });
}
// dağılma aşaması: kor, duman, silinen halka
function dissipate(x, z, cols, o = {}) {
  const n = qn(o.n || 22), R = o.r || 2.4;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * R;
    emit(x + Math.cos(a) * r, rnd(0.1, 0.6), z + Math.sin(a) * r, { vx: rnd(-0.3, 0.3), vy: rnd(0.7, 2.0) * (o.rise || 1), vz: rnd(-0.3, 0.3), color: cols[i % cols.length], size: rnd(0.14, 0.3), life: rnd(0.9, 1.6), drag: 0.6, alpha: 0.85 });
  }
  if (o.smoke) for (let i = 0; i < qn(6); i++) emit(x + rnd(-R, R) * 0.5, 0.3, z + rnd(-R, R) * 0.5, { vy: rnd(0.4, 1), color: o.smoke, size: rnd(0.7, 1.2), life: 1.4, drag: 0.8, grow: 1.2, alpha: 0.35 });
}
// seri hançer kesikleri: ince, hızlı, mavi-yeşil izler
function flurry(t, cols, n, o = {}) {
  n = qn(n);
  for (let i = 0; i < n; i++) later(() => {
    const a = Math.random() * 6.283, d = rnd(0.5, 1.1);
    const A = { x: t.x + Math.cos(a) * d, y: rnd(0.7, 1.6), z: t.z + Math.sin(a) * d }, B = { x: t.x - Math.cos(a) * d, y: rnd(0.7, 1.6), z: t.z - Math.sin(a) * d };
    for (let s = 0; s <= 9; s++) { const u = s / 9; emit(A.x + (B.x - A.x) * u, A.y + (B.y - A.y) * u, A.z + (B.z - A.z) * u, { vx: (B.x - A.x) * 0.5, color: s % 3 ? cols[i % 2] : '#ffffff', size: 0.2 - u * 0.08, life: 0.22, drag: 3 }); }
    burst(t.x, 1.1, t.z, [cols[i % 2], '#ffffff'], 6, 4, { size: 0.14, life: 0.25 });
    if (o.shake) shakeCam(o.shake, 0.12, t.x, t.z);
  }, i * (o.gap || 55));
}
// darbe hissi: hedeften savrulan kıvılcımlar, beyaz çakma, kısa sarsıntı
function hitFeel(t, f, cols, power = 1) {
  const a = Math.atan2(t.x - f.x, t.z - f.z), dx = Math.sin(a), dz = Math.cos(a);
  flash(t.x, 1.3, t.z, cols[0], 45 * power, 0.22);
  for (let i = 0; i < qn(12 * power); i++) { const s = rnd(4, 9) * power, sp = rnd(-0.7, 0.7); emit(t.x, rnd(0.6, 1.6), t.z, { vx: Math.sin(a + sp) * s, vy: rnd(0.5, 2.5), vz: Math.cos(a + sp) * s, color: i % 3 ? cols[i % 2] : '#ffffff', size: rnd(0.12, 0.24), life: rnd(0.25, 0.5), drag: 2.2, gravity: 4 }); }
  for (let i = 0; i < qn(5); i++) emit(t.x - dx * 0.1, 1.2 + rnd(-0.4, 0.4), t.z - dz * 0.1, { vx: dx * rnd(8, 12), vz: dz * rnd(8, 12), color: '#ffffff', size: 0.2, life: 0.18, drag: 4 });   // çarpma çizgisi
}
// kritik vuruşta büyük patlama
function critBlast(pos, cols, big = 1) {
  const y = (pos.y || 0) + 1.1;
  flash(pos.x, y + 0.3, pos.z, cols[0], 110 * big, 0.5);
  shockwave(pos.x, pos.z, 3.6 * big, cols[0], 0.55); shockwave(pos.x, pos.z, 2.2 * big, '#ffffff', 0.35, { y: 0.9 });
  const n = qn(46 * big);
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, e = Math.random() * 2 - 1, s = rnd(5, 11) * big; emit(pos.x, y, pos.z, { vx: Math.cos(a) * s * Math.sqrt(1 - e * e), vy: e * s + 1.5, vz: Math.sin(a) * s * Math.sqrt(1 - e * e), color: cols[i % cols.length], size: rnd(0.22, 0.5), life: rnd(0.4, 0.8), drag: 1.8, grow: -0.3 }); }
  for (let i = 0; i < qn(14); i++) { const a = i / 14 * 6.283; emit(pos.x, 0.4, pos.z, { vx: Math.cos(a) * 9, vz: Math.sin(a) * 9, color: '#ffffff', size: 0.3, life: 0.35, drag: 3 }); }
  shakeCam(0.5 * big, 0.3, pos.x, pos.z);
}
// gökten inen kalın yıldırım sütunu (altın/beyaz/mavi)
function holyBolt(x, z, cols, o = {}) {
  const w = o.w || 1;
  for (let i = 0; i < (o.n || 3); i++) lightning({ x: x + rnd(-0.3, 0.3) * i, y: 12, z: z + rnd(-0.3, 0.3) * i }, { x, y: 0.1, z }, cols[i % cols.length], 0.35 + i * 0.05);
  lightning({ x, y: 12, z }, { x, y: 0.1, z }, '#ffffff', 0.3);
  pillar(x, z, cols[0], 11, 0.55, { r: 0.55 * w }); pillar(x, z, '#ffffff', 11, 0.35, { r: 0.25 * w });
  flash(x, 3, z, cols[0], 140 * w, 0.5); shockwave(x, z, 3.2 * w, cols[0], 0.5); shockwave(x, z, 2 * w, '#ffffff', 0.35);
  shakeCam(0.55 * w, 0.4, x, z);
  for (let i = 0; i < qn(30); i++) { const a = Math.random() * 6.283, s = rnd(3, 9) * w; emit(x, 0.3, z, { vx: Math.cos(a) * s, vy: rnd(2, 6), vz: Math.sin(a) * s, color: cols[i % cols.length], size: rnd(0.15, 0.32), life: rnd(0.4, 0.8), drag: 1.6, gravity: 5 }); }
}
// zincir/örümcek ağı yıldırımı: noktalar arası ince dallı şimşekler
function arcWeb(cx, cz, r, color, n) {
  n = qn(n);
  for (let i = 0; i < n; i++) later(() => {
    const a1 = Math.random() * 6.283, a2 = a1 + rnd(0.8, 2.2), r1 = r * rnd(0.3, 1), r2 = r * rnd(0.3, 1);
    lightning({ x: cx + Math.cos(a1) * r1, y: 0.25, z: cz + Math.sin(a1) * r1 }, { x: cx + Math.cos(a2) * r2, y: 0.25, z: cz + Math.sin(a2) * r2 }, i % 2 ? color : '#ffffff', 0.22);
  }, i * 45);
}
// ---------- her becerinin kendi imzası: 1) hazırlık (0-250 ms) 2) vuruş (250-600 ms) 3) dağılma (600 ms+) ----------
function signature(sk, ctx, K, tier) {
  const cls = { s: 'savasci', n: 'ninja', u: 'sura', m: 'saman', w: 'okcu', e: 'elf', o: 'ninja', i: 'elf' }[sk.key[0]];
  const C = CLS_FX[cls]; if (!C) return;
  const cols = C.cols, f = ctx.from, face = ctx.facing || 0, T = ctx.targets || [], caster = ctx.caster;
  const follow = caster ? caster.group.position : null;
  const fwd = (d) => ({ x: f.x + Math.sin(face) * d, z: f.z + Math.cos(face) * d });
  const t0 = T[0] || fwd(5), R = (sk.radius || 4) * K, S = C.shake * Math.min(1.4, K);
  const hits = (cb, ms = 280) => later(() => { for (const t of T) { hitFeel(t, f, cols, 1); cb && cb(t); } }, ms);
  const end = (ms, x = f.x, z = f.z, o = {}) => later(() => dissipate(x, z, cols, o), ms);
  // --- 1. hazırlık: elde/silahta toplanan ışık ---
  gather(caster, follow, cols, sk.target === 'self' ? 0.3 : 0.24, 18);
  switch (sk.key) {
    // ===== Şövalye: ateş, kılıç dalgaları, çatlayan zemin =====
    case 's_ucluk': {
      swordFire(caster, 0.7, cols[0], 1.2);
      later(() => {
        fissure(f.x, f.z, face, R * 1.5, cols[0], { n: 5, spread: 0.5 });
        floorArc(f.x, f.z, face, R * 1.5, cols[1], 0.7, { len: 2.4, sparks: true }); floorArc(f.x, f.z, face, R * 1.1, cols[0], 0.55, { len: 2.0 });
        for (let i = 1; i <= 4; i++) later(() => { const p = fwd(i * R / 3); flames(p.x, p.z, cols, qn(10), { r: 0.8, power: 1.3 }); }, i * 50);
        shakeCam(0.5 * S, 0.35, f.x, f.z);
        { const q = fwd(R * 1.6); vtFireball({ x: f.x, y: 1.3, z: f.z }, q, cols[0]); }
      }, 260);
      hits((t) => { if (Math.random() < 0.35) critBlast(t, cols, 0.7); }, 300);
      end(750, fwd(R * 0.6).x, fwd(R * 0.6).z, { r: R * 0.6, smoke: '#3a2018' });
      break;
    }
    case 's_firtina': {
      later(() => {
        for (let i = 0; i < 8; i++) fissure(f.x, f.z, i * 0.785, R * 1.1, i % 2 ? cols[0] : cols[1], { n: 1, spread: 0 });
        floorArc(f.x, f.z, 0, R * 1.3, cols[0], 0.8, { sparks: true }); later(() => floorArc(f.x, f.z, 0, R * 1.6, cols[1], 0.7), 160);
        for (let i = 0; i < 8; i++) { const a = i * 0.785; flames(f.x + Math.sin(a) * R * 0.8, f.z + Math.cos(a) * R * 0.8, cols, qn(8), { r: 0.6, power: 1.6, size: 1.2 }); }
        flash(f.x, 2, f.z, cols[0], 110, 0.6); shakeCam(0.65 * S, 0.45, f.x, f.z);
        vtGroundFlame(f.x, f.z, R * 1.1, 2.4);
      }, 780);
      repeat(3, 0.18, (i) => { const e = follow || f; emit(e.x, 1.2, e.z, { color: cols[i], size: 0.6, life: 0.3 }); floorArc(e.x, e.z, 0, R * (0.5 + i * 0.3), cols[i % 2], 0.5); });
      hits(null, 800); end(1250, f.x, f.z, { r: R, smoke: '#3a2018', n: 30 });
      break;
    }
    case 's_hamle': {
      const e = T[0] || fwd(sk.dist || 5);
      later(() => {
        const n = qn(14);
        for (let i = 0; i <= n; i++) later(() => { const u = i / n, x = f.x + (e.x - f.x) * u, z = f.z + (e.z - f.z) * u; flames(x, z, cols, 3, { r: 0.5, power: 1.1 }); emit(x, 1, z, { color: '#ffffff', size: 0.5, life: 0.2 }); }, i * 14);
        later(() => { fissure(e.x, e.z, Math.atan2(e.x - f.x, e.z - f.z), R * 0.9, cols[0], { n: 6, spread: 1.2 }); floorArc(e.x, e.z, 0, R * 1.2, cols[1], 0.6, { sparks: true }); critBlast({ x: e.x, y: 0, z: e.z }, cols, 0.9); }, 240);
      }, 120);
      hits(null, 360); end(800, e.x, e.z, { r: 2, smoke: '#3a2018' });
      break;
    }
    case 's_ofke': {   // Öfke: yerden kızıl halkalar yükselir, kükreme anında şok dalgası ve ekran sarsıntısı
      risingRings(f.x, f.z, '#ff3a1a', 5, 1.8, 3.4, { follow });
      later(() => { flash(f.x, 1.6, f.z, '#ff5a2a', 120, 0.9); shockwave(f.x, f.z, 6.5, '#ff4a2a', 0.8); groundSlam(f.x, f.z, '#ff3a1a', 3.4, 1.1); shakeCam(0.7, 0.5, f.x, f.z); }, 1000);
      end(2200, f.x, f.z, { r: 3, smoke: '#3a1008' });
      break;
    }
    case 's_demir': {
      risingRings(f.x, f.z, cols[1], 4, 1.5, 2.6, { follow });
      later(() => { flash(f.x, 1.6, f.z, cols[1], 80, 0.5); shockwave(f.x, f.z, 3, cols[0], 0.5); shakeCam(0.2, 0.2, f.x, f.z); }, 260);
      end(800, f.x, f.z, { r: 1.3 });
      break;
    }
    // ===== Suikastçı: çok hızlı hançer, mavi-yeşil iz, gölge =====
    case 'n_golge': {
      later(() => { trail(f, t0, cols[0], 22); for (let i = 0; i < 3; i++) emit(f.x, 1 + i * 0.3, f.z, { color: '#0a1a24', size: 0.9, life: 0.5, alpha: 0.4, grow: 1 }); }, 40);
      later(() => { flurry(t0, cols, 9, { shake: 0.1 * S, gap: 45 }); flash(t0.x, 1.4, t0.z, cols[0], 90, 0.4); fissure(t0.x, t0.z, face, 2.4, cols[0], { n: 4, spread: 1.4, dur: 1 }); }, 220);
      hits(null, 260); end(750, t0.x, t0.z, { r: 1.4, smoke: '#0a2a30' });
      break;
    }
    case 'n_zehir': {
      later(() => {
        flurry(t0, [cols[1], '#9cff7a'], 5, { gap: 60 });
        for (let i = 0; i < qn(18); i++) emit(t0.x + rnd(-0.6, 0.6), rnd(1.4, 2.2), t0.z + rnd(-0.6, 0.6), { vy: rnd(-0.5, -2), color: i % 2 ? '#6fd36f' : '#b6ff8a', size: 0.2, life: 0.8, gravity: 4 });
        shockwave(t0.x, t0.z, 2.6, '#6fd36f', 0.7); floorArc(t0.x, t0.z, 0, 2.2, '#3cff9a', 0.9, { sparks: true });
      }, 240);
      hits(null, 260); end(800, t0.x, t0.z, { r: 1.6, smoke: '#1a5a2a' });
      break;
    }
    case 'n_yagmur': {
      repeat(qn(16), 0.035, () => {
        const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * R, x = f.x + Math.cos(a) * r, z = f.z + Math.sin(a) * r;
        for (let j = 0; j < 7; j++) emit(x, 7 - j * 0.9, z, { vy: -22, color: j ? cols[j % 2] : '#ffffff', size: 0.2 - j * 0.015, life: 0.22 });
        later(() => { burst(x, 0.3, z, [cols[0], cols[1], '#ffffff'], 6, 4, { size: 0.16, life: 0.35, up: 2 }); }, 200);
      });
      later(() => { floorArc(f.x, f.z, 0, R * 1.2, cols[0], 0.7, { sparks: true }); fissure(f.x, f.z, 0, R * 0.9, cols[1], { n: 7, spread: 3.1, dur: 1.2 }); shakeCam(0.3 * S, 0.3, f.x, f.z); }, 420);
      hits(null, 500); end(950, f.x, f.z, { r: R, smoke: '#0a2a30', n: 28 });
      break;
    }
    case 'n_adim': {
      risingRings(f.x, f.z, cols[1], 3, 1.2, 1.6, { follow, gap: 70, dur: 0.6 });
      repeat(qn(10), 0.04, (i) => { const a = i * 0.9; const e = follow || f; emit(e.x + Math.cos(a) * 0.9, 0.2 + i * 0.1, e.z + Math.sin(a) * 0.9, { vx: Math.cos(a + 1.6) * 5, vy: 1, vz: Math.sin(a + 1.6) * 5, color: cols[i % 2], size: 0.2, life: 0.3, drag: 1.5 }); });
      end(700, f.x, f.z, { r: 1.2 });
      break;
    }
    // ===== Lanetli: kara-mor büyü, elektrik mavisi, kılıçta dönen karanlık alev =====
    case 'u_kara': {
      weaponOrbit(caster, [cols[0], '#2a0a4a', cols[2], cols[1]], 1.1, { n: 4, r: 0.22 });
      risingRings(f.x, f.z, cols[0], 3, 1.6, 2.4, { follow });
      later(() => { for (let i = 0; i < 3; i++) lightning({ x: f.x, y: 1.4, z: f.z }, { x: f.x + rnd(-1.4, 1.4), y: rnd(0.4, 2.2), z: f.z + rnd(-1.4, 1.4) }, cols[1], 0.25); flash(f.x, 1.5, f.z, cols[0], 90, 0.5); shakeCam(0.2, 0.25, f.x, f.z); }, 300);
      end(900, f.x, f.z, { r: 1.5, smoke: '#1a0a2e' });
      break;
    }
    case 'u_emme': {
      weaponOrbit(caster, [cols[0], cols[1], '#2a0a4a'], 0.6, { n: 3 });
      later(() => {
        const a = { x: t0.x, y: 1.2, z: t0.z }, b = { x: f.x, y: 1.4, z: f.z };
        lightning(a, b, cols[1], 0.4); lightning({ ...a, y: 0.6 }, { ...b, y: 1.0 }, cols[0], 0.5);
        floorArc(t0.x, t0.z, 0, 2.4, cols[0], 0.8, { sparks: true });
        for (let i = 0; i < qn(16); i++) { const k = 1 / 0.5; emit(t0.x + rnd(-0.5, 0.5), rnd(0.6, 1.8), t0.z + rnd(-0.5, 0.5), { vx: (f.x - t0.x) * k * 0.9, vy: rnd(-0.2, 1.2), vz: (f.z - t0.z) * k * 0.9, color: i % 2 ? cols[0] : cols[2], size: 0.3, life: 0.5 }); }
      }, 250);
      hits(null, 280); end(800, t0.x, t0.z, { r: 1.5, smoke: '#1a0a2e' });
      break;
    }
    case 'u_alev': {
      later(() => {
        for (let i = 0; i < 3; i++) later(() => floorArc(f.x, f.z, 0, R * (1 + i * 0.28), [cols[0], cols[1], cols[2]][i], 0.7, { sparks: true }), i * 130);
        for (let i = 0; i < 10; i++) { const a = i * 0.628 + rnd(-0.2, 0.2), rr = R * rnd(0.4, 0.95); const x = f.x + Math.sin(a) * rr, z = f.z + Math.cos(a) * rr; later(() => { flames(x, z, [cols[0], '#2a0a4a', cols[1]], qn(10), { r: 0.7, power: 1.8, size: 1.3 }); flash(x, 1, z, cols[0], 30, 0.3); }, i * 40); }
        fissure(f.x, f.z, 0, R * 1.0, cols[0], { n: 8, spread: 3.1, dur: 1.6 }); arcWeb(f.x, f.z, R, cols[1], 6); shakeCam(0.55 * S, 0.4, f.x, f.z);
      }, 250);
      hits(null, 340); end(1000, f.x, f.z, { r: R, smoke: '#1a0a2e', n: 30 });
      break;
    }
    case 'u_kalkan': {
      weaponOrbit(caster, [cols[0], cols[1], '#2a0a4a'], 0.8, { n: 2 });
      risingRings(f.x, f.z, cols[1], 4, 1.7, 2.8, { follow, gap: 90 });
      later(() => { arcWeb(f.x, f.z, 1.8, cols[1], 4); flash(f.x, 1.5, f.z, cols[0], 70, 0.5); }, 260);
      end(900, f.x, f.z, { r: 1.5, smoke: '#1a0a2e' });
      break;
    }
    // ===== Büyücü: altın, mavi, beyaz yıldırım ve yükselen halkalar =====
    case 'm_ejdatis': {
      later(() => {
        holyBolt(t0.x, t0.z, cols, { n: 3, w: 1.1 });
        risingRings(t0.x, t0.z, cols[0], 4, 2.6, 4, { gap: 80 }); fissure(t0.x, t0.z, 0, 3, cols[0], { n: 7, spread: 3.1, dur: 1.4 });
        floorArc(t0.x, t0.z, 0, 4, cols[1], 0.8, { sparks: true });
        lightning({ x: hand0(f, face).x, y: 1.4, z: hand0(f, face).z }, { x: t0.x, y: 1.2, z: t0.z }, cols[1], 0.35);
      }, 300);
      hits((t) => critBlast(t, cols, 0.6), 360); end(900, t0.x, t0.z, { r: 2.4 });
      break;
    }
    case 'm_kukreme': {
      later(() => {
        thunderCloud(f.x, f.z, cols[1], 1.4, T.length ? T : [{ x: f.x + 3, z: f.z }, { x: f.x - 3, z: f.z }]);
        for (let i = 0; i < 3; i++) later(() => floorArc(f.x, f.z, 0, R * (0.9 + i * 0.3), [cols[1], cols[0], cols[2]][i], 0.75, { sparks: true }), i * 150);
        risingRings(f.x, f.z, cols[1], 5, R * 0.5, 4.5, { gap: 90 }); arcWeb(f.x, f.z, R, cols[1], 12);
        for (let i = 0; i < 5; i++) later(() => { const a = Math.random() * 6.28, r = R * rnd(0.3, 0.95); holyBolt(f.x + Math.cos(a) * r, f.z + Math.sin(a) * r, cols, { n: 1, w: 0.7 }); }, 120 + i * 140);
      }, 220);
      hits(null, 500); end(1100, f.x, f.z, { r: R, n: 34 });
      break;
    }
    case 'm_cagir': {
      later(() => {
        // gökte altın halka, ardından kalın beyaz-altın yıldırım sütunu
        magicCircle(t0.x, t0.z, 4.2, cols[0], 0.9, { spin: 3 }); risingRings(t0.x, t0.z, '#ffffff', 5, 3, 6, { gap: 60 });
        later(() => { holyBolt(t0.x, t0.z, [cols[0], '#ffffff', cols[1]], { n: 4, w: 1.6 }); critBlast(t0, cols, 1.2); fissure(t0.x, t0.z, 0, 4, cols[0], { n: 9, spread: 3.1, dur: 1.5 }); screenDimGold(); }, 330);
      }, 150);
      hits(null, 520); end(1100, t0.x, t0.z, { r: 3, n: 30 });
      break;
    }
    case 'm_pence': {
      const chain = [{ x: f.x, z: f.z }, ...T];
      for (let i = 1; i < chain.length; i++) later(() => {
        const a = { x: chain[i - 1].x, y: 1.4, z: chain[i - 1].z }, b = { x: chain[i].x, y: 1.2, z: chain[i].z };
        lightning(a, b, cols[1], 0.4); lightning(a, b, '#ffffff', 0.25);
        holyBolt(chain[i].x, chain[i].z, [cols[1], '#ffffff'], { n: 2, w: 0.8 }); floorArc(chain[i].x, chain[i].z, 0, 2.4, cols[1], 0.55, { sparks: true });
      }, 240 + i * 150);
      hits(null, 300); end(1000, f.x, f.z, { r: 2 });
      break;
    }
    // ===== Ejder Fatihi ve Solgun Elf: mevcut büyük efektlerin üstüne sert ayak darbesi ve dağılma =====
    case 'w_kesik': later(() => { fissure(f.x, f.z, face, R * 1.1, cols[0], { n: 6, spread: 0.7 }); floorArc(f.x, f.z, face, R, cols[1], 0.6, { len: 2.2 }); shakeCam(0.4 * S, 0.3, f.x, f.z); }, 300); hits(null, 320); end(800, f.x, f.z, { r: R * 0.5 }); break;
    case 'w_patlama': later(() => { floorArc(f.x, f.z, 0, R * 1.3, cols[0], 0.7, { sparks: true }); fissure(f.x, f.z, 0, R, cols[0], { n: 8, spread: 3.1 }); shakeCam(0.6 * S, 0.4, f.x, f.z); }, 450); hits(null, 500); end(1000, f.x, f.z, { r: R * 0.7, smoke: '#3a1810' }); break;
    case 'w_meteor': later(() => shakeCam(0.45 * S, 0.5, f.x, f.z), 900); hits(null, 700); end(1300, f.x, f.z, { r: R * 0.6, smoke: '#3a1810' }); break;
    case 'w_nefes': later(() => { floorArc(f.x, f.z, face, R * 0.9, cols[0], 0.6, { len: 1.6, sparks: true }); shakeCam(0.35 * S, 0.4, f.x, f.z); }, 250); hits(null, 300); end(800, fwd(R * 0.4).x, fwd(R * 0.4).z, { r: 2, smoke: '#3a1810' }); break;
    case 'e_golge': later(() => { flurry(t0, [cols[1], cols[0]], 6, { gap: 50 }); fissure(t0.x, t0.z, face, 2.4, cols[1], { n: 4, spread: 1.4, dur: 1 }); }, 230); hits(null, 260); end(750, t0.x, t0.z, { r: 1.4, smoke: '#1a0a2e' }); break;
    case 'e_kilic': weaponOrbit(caster, [cols[0], cols[1], '#2a0a4a'], 1.1, { n: 4 }); risingRings(f.x, f.z, cols[0], 3, 1.6, 2.4, { follow }); end(900, f.x, f.z, { r: 1.5, smoke: '#2a0a1a' }); break;
    case 'e_hayalet': later(() => { for (const t of T) flurry(t, [cols[1], cols[0]], 4, { gap: 60 }); }, 250); hits(null, 280); end(800, t0.x, t0.z, { r: 2, smoke: '#1a0a2e' }); break;
    case 'e_kiyamet': later(() => { floorArc(f.x, f.z, 0, R * 1.1, cols[0], 0.9, { sparks: true }); later(() => floorArc(f.x, f.z, 0, R * 1.5, cols[1], 0.8), 200); fissure(f.x, f.z, 0, R * 0.9, cols[0], { n: 10, spread: 3.1, dur: 2 }); }, 800); hits(null, 850); end(1500, f.x, f.z, { r: R * 0.7, smoke: '#2a0a1a', n: 36 }); break;
    // ===== yay becerileri (Ejder Fatihi/Suikastçı ok serisi) =====
    case 'o_coklu': case 'o_zehirli': case 'o_ates': {
      const col2 = sk.key === 'o_ates' ? [cols[0], '#ffb02e'] : sk.key === 'o_zehirli' ? ['#7fd8ff', '#ffffff'] : cols;
      for (const t of (T.length ? T : [t0])) later(() => {
        const a = { x: f.x + Math.sin(face) * 0.6, y: 1.3, z: f.z + Math.cos(face) * 0.6 }, n = qn(12);
        for (let i = 0; i <= n; i++) { const u = i / n; emit(a.x + (t.x - a.x) * u, a.y + (1.1 - a.y) * u, a.z + (t.z - a.z) * u, { color: col2[i % 2], size: 0.18, life: 0.3, drag: 2 }); }
        burst(t.x, 1.1, t.z, [col2[0], col2[1], '#ffffff'], 12, 5, { size: 0.2, life: 0.35 });
      }, 200);
      hits(null, 260); end(650, t0.x, t0.z, { r: 1.2 });
      break;
    }
    default: end(700);
  }
}
const hand0 = (f, face) => ({ x: f.x + Math.sin(face) * 0.6, z: f.z + Math.cos(face) * 0.6 });
// ekranı altın-beyaz kısa parlatır (Kutsal Yıldırım)
function screenDimGold() {
  try {
    const par = renderer && renderer.domElement && renderer.domElement.parentNode; if (!par) return;
    const d = document.createElement('div');
    d.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:6;background:radial-gradient(ellipse at center,rgba(255,240,180,.55) 0%,rgba(255,255,255,.0) 80%);opacity:1;transition:opacity .5s';
    par.appendChild(d); requestAnimationFrame(() => { d.style.opacity = '0'; }); setTimeout(() => d.remove(), 700);
  } catch (e) { /* süs */ }
}
// =====================================================================================
// 9.149 · Efekt paketi: Qi hilali (sprite kareleri), vuruş parlaması, dikey çizgi ve combat VFX meshleri
// (SlashArc, ShockwaveRing, SpikeBurst, EnergySpiral). Her beceriye ve vuruşa ortak katman olarak eklenir.
// =====================================================================================
const fxTexs = {};
function fxTex(name) {
  if (fxTexs[name]) return fxTexs[name].t;
  const e = fxTexs[name] = { ok: false };
  e.t = new THREE.TextureLoader().load(`fx/${name}.png`, () => { e.ok = true; }); e.t.colorSpace = THREE.SRGBColorSpace;
  return e.t;
}
const fxReady = (name) => { fxTex(name); return fxTexs[name].ok; };
const qiGeo = new THREE.PlaneGeometry(1, 1); qiGeo.userData.shared = true;
const qiMats = {};
// 12 karelik Qi hilali: her kare için paylaşılan malzeme (renk başına bir kez)
function qiFrames(color) {
  const key = String(color) + (BRIGHT ? 'b' : 'a');
  if (qiMats[key]) return qiMats[key];
  const base = fxTex('qi'), col = new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.35), arr = [];
  for (let i = 0; i < 12; i++) {
    const t = base.clone(); t.repeat.set(1 / 12, 1); t.offset.set(i / 12, 0); t.needsUpdate = true;
    const m = new THREE.MeshBasicMaterial({ map: t, color: col, ...add() }); m.userData.shared = true; arr.push(m);
  }
  return (qiMats[key] = arr);
}
function qiSlash(x, y, z, color, size = 1.8, o = {}) {
  if (!scene || !camera || !fxReady('qi')) return;
  const mats = qiFrames(color), m = new THREE.Mesh(qiGeo, mats[0]);
  const roll = o.roll != null ? o.roll : rnd(-0.9, 0.9);
  m.position.set(x, y, z);
  addFx(m, o.dur || 0.5, (k) => {
    m.quaternion.copy(camera.quaternion); m.rotateZ(roll);
    m.material = mats[Math.min(11, Math.floor(k * 12))];
    m.scale.setScalar(size * (0.75 + k * 0.4));
  });
}
function starFlash(x, y, z, color, size = 1.2, dur = 0.22) {
  if (!scene || !camera || !fxReady('flash')) return;
  const mat = new THREE.MeshBasicMaterial({ map: fxTex('flash'), color, ...add() });
  const m = new THREE.Mesh(qiGeo, mat), roll = rnd(0, 3);
  m.position.set(x, y, z);
  addFx(m, dur, (k) => {
    m.quaternion.copy(camera.quaternion); m.rotateZ(roll + k * 1.2);
    m.scale.setScalar(size * (0.5 + k * 0.9)); mat.opacity = (1 - k) * (1 - k) * 0.95;
  });
}
function streakFx(x, y, z, color, size = 1.6, dur = 0.3) {
  if (!scene || !camera || !fxReady('streak')) return;
  const mat = new THREE.MeshBasicMaterial({ map: fxTex('streak'), color, ...add() });
  const m = new THREE.Mesh(qiGeo, mat), roll = rnd(-0.7, 0.7);
  m.position.set(x, y, z);
  addFx(m, dur, (k) => {
    m.quaternion.copy(camera.quaternion); m.rotateZ(roll);
    m.scale.set(size * 0.42 * (1 + k * 0.5), size * (0.5 + k * 1.2), 1); mat.opacity = (1 - k) * 0.95;
  });
}
// combat VFX mesh seti (tek GLB, 4 geometri); ilk kullanımdan önce arka planda yüklenir
let vfxGeos = null, vfxLoading = false;
function vfxGeo(name) {
  if (vfxGeos) return vfxGeos[name] || null;
  if (!vfxLoading) {
    vfxLoading = true;
    new GLTFLoader().load('models/fx/combat_vfx.glb', (g) => {
      vfxGeos = {};
      g.scene.traverse((o) => { if (o.isMesh) { o.geometry.userData.shared = true; vfxGeos[(o.name || o.userData.name || '').replace(/^VFX_/, '')] = o.geometry; } });
    }, undefined, () => { vfxGeos = {}; });
  }
  return null;
}
function meshFx(kind, x, y, z, color, size, dur, o = {}) {
  const geo = vfxGeo(kind); if (!geo || !scene) return;
  color = tc(color);
  const mat = new THREE.MeshBasicMaterial({ color, ...add() });
  const g = new THREE.Group(), tilt = new THREE.Group(), m = new THREE.Mesh(geo, mat);
  g.position.set(x, y, z); g.rotation.y = o.ry || 0; tilt.rotation.z = o.tilt || 0; tilt.add(m); g.add(tilt);
  const R = { SlashArc: 4.8, ShockwaveRing: 5, SpikeBurst: 3.8, EnergySpiral: 2.5 }[kind] || 4;
  const s0 = size / R * (kind === 'SlashArc' ? 0.55 : 1);
  addFx(g, dur, (k, dt, e) => {
    if (e.follow) g.position.set(e.follow.x, y, e.follow.z);
    if (kind === 'SlashArc') {         // ileri fırlayan dikey kılıç dalgası
      const sc = s0 * (0.5 + k * 0.7); m.scale.set(sc, sc * 0.8, sc * 0.6);
      g.position.set(x + Math.sin(o.ry || 0) * (o.dist || 4) * k, y, z + Math.cos(o.ry || 0) * (o.dist || 4) * k);
      mat.opacity = Math.min(1, (1 - k) * 1.6) * 0.9;
    } else if (kind === 'ShockwaveRing') {
      const ee = 1 - Math.pow(1 - k, 3); m.scale.set(s0 * (0.15 + ee), s0 * (1 + k), s0 * (0.15 + ee)); mat.opacity = (1 - k) * (1 - k) * 0.9;
    } else if (kind === 'SpikeBurst') {
      const up = Math.min(1, k * 4); m.scale.set(s0 * (0.5 + 0.5 * up), s0 * up * 0.9, s0 * (0.5 + 0.5 * up)); m.rotation.y = k * 0.6; mat.opacity = Math.min(1, (1 - k) * 2) * 0.5;
    } else {                            // EnergySpiral: dönerek yükselen sarmal
      m.rotation.y = k * 9; const sc = s0 * (0.7 + k * 0.4); m.scale.set(sc, sc * (0.5 + 0.5 * Math.min(1, k * 3)), sc); mat.opacity = Math.sin(Math.PI * Math.min(1, k * 1.05)) * 0.85;
    }
  }, { follow: o.follow });
}
// her beceriye eklenen paket katmanı: hedeflerde Qi hilali + parlama, ileri kılıç dalgası, halka, sivri patlama
function packLayer(sk, c, f, face, follow, T, K) {
  if (FXQ < 0.45) return;
  const tg = sk.target, hitQi = () => { for (const t of T.slice(0, 5)) { qiSlash(t.x, 1.2, t.z, c, 2.0 * K); starFlash(t.x, 1.25, t.z, c, 1.3 * K); } };
  if (tg === 'front') {
    later(() => meshFx('SlashArc', f.x + Math.sin(face) * 0.8, 0.25, f.z + Math.cos(face) * 0.8, c, 3.4 * K, 0.5, { ry: face, dist: (sk.radius || 4) * 1.3, tilt: rnd(-0.5, 0.5) }), 60);
    later(hitQi, 200);
  } else if (tg === 'aoe') {
    later(() => meshFx('ShockwaveRing', f.x, 0.12, f.z, c, (sk.radius || 4) * 0.9, 0.6), 80);
    if (K > 1 || (sk.mult || 0) >= 2) later(() => meshFx('SpikeBurst', f.x, 0.05, f.z, c, (sk.radius || 4) * 0.55, 0.7), 150);
    later(hitQi, 220);
  } else if (tg === 'self') {
    if (follow && sk.buff) meshFx('EnergySpiral', f.x, 0.05, f.z, c, 1.4, 1.0, { follow });
  } else if (tg === 'heal') {
    // şifada kılıç efekti yok
  } else {
    later(hitQi, 170);
    if (T[0] && (sk.mult || 0) >= 2.2) later(() => meshFx('SpikeBurst', T[0].x, 0.05, T[0].z, c, 1.7 * K, 0.5), 220);
  }
}

// =====================================================================================
// 9.179 · CobaltVFX sprite sayfaları: her beceriye animasyonlu (kare kare) patlama, alev, halka, kıvılcım katmanı
// Sayfalar gri tonlu; alfa olarak kullanılır, renk beceri renginden gelir (kar haritasında da görünür).
// =====================================================================================
const CVSHEETS = { explosionsim: 8, flames: 4, burst: 2, shockwave: 2, shockrings: 2, starburst: 2, sunburst: 2, sparkles: 4, arcs: 4, healglyphs: 4, levelburst: 2, firewisps: 4, halos: 2, smoke: 4 };
const cvTexs = {}, cvCells = {};
function sheetTex(name) {
  if (cvTexs[name]) return cvTexs[name].t;
  const e = cvTexs[name] = { ok: false };
  e.t = new THREE.TextureLoader().load(`fx/cv_${name}${name === 'explosionsim' ? '_8x8' : name === 'flames' || name === 'sparkles' || name === 'arcs' || name === 'healglyphs' || name === 'firewisps' || name === 'smoke' ? '_4x4' : '_2x2'}.webp`, () => { e.ok = true; });
  return e.t;
}
function cellTex(name, i) {
  const n = CVSHEETS[name], k = name + i;
  if (cvCells[k]) return cvCells[k];
  const t = sheetTex(name).clone(); t.repeat.set(1 / n, 1 / n);
  t.offset.set((i % n) / n, 1 - (Math.floor(i / n) + 1) / n); t.needsUpdate = true;
  return (cvCells[k] = t);
}
export const sheetReady = (name) => { sheetTex(name); return cvTexs[name].ok; };
// tek bir sprite: cell verilirse o kare, anim:true ise sayfa baştan sona oynar
export function sheetFx(name, x, y, z, color, size, dur, o = {}) {
  if (!scene || !camera || !sheetReady(name)) return;
  const n = CVSHEETS[name], cells = n * n;
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(BRIGHT ? 1 : 1.7), alphaMap: cellTex(name, o.anim ? 0 : (o.cell != null ? o.cell : Math.floor(Math.random() * cells))), ...add() });
  const m = new THREE.Mesh(qiGeo, mat), roll = o.roll != null ? o.roll : rnd(0, 6.28);
  m.position.set(x, y, z);
  addFx(m, dur, (k) => {
    if (o.flat) { m.rotation.set(-Math.PI / 2, 0, 0); m.rotateZ(roll + (o.spin || 0) * k); }
    else { m.quaternion.copy(camera.quaternion); m.rotateZ(roll + (o.spin || 0) * k); }
    if (o.anim) mat.alphaMap = cellTex(name, Math.min(cells - 1, Math.floor(k * cells)));
    const g = o.grow == null ? 0.6 : o.grow;
    m.scale.setScalar(size * (1 - g + g * Math.sqrt(k)) );
    if (o.rise) m.position.y = y + o.rise * k;
    mat.opacity = o.anim ? (k > 0.8 ? (1 - k) / 0.2 : 1) : (k < 0.15 ? k / 0.15 : (1 - k) * 1.15 > 1 ? 1 : Math.max(0, (1 - k) * 1.15)) * (o.alpha || 1);
  }, { follow: o.follow });
}
// beceri rengine göre sayfa seçimi: kızıl/turuncu = alev, mavi/camgöbeği = yıldırım yayları, yeşil/altın = ışık
function sheetFlavor(color) {
  const h = new THREE.Color(color).getHSL({}).h * 360;
  if (h < 45 || h > 330) return 'fire';
  if (h > 170 && h < 270) return 'bolt';
  if (h >= 270) return 'arcane';
  return 'holy';
}
export function sheetLayer(sk, c, f, face, follow, T, K) {
  if (FXQ < 0.45) return;
  const fl = sheetFlavor(c), tg = sk.target, col = new THREE.Color(c), hot = col.clone().lerp(new THREE.Color('#ffffff'), 0.1);
  const r = (sk.radius || 3) * K * 1.7;
  const hit = (t, big = 1) => {
    sheetFx('explosionsim', t.x, 1.1, t.z, hot, 5.6 * K * big, 0.75, { anim: true, grow: 0.4 });
    if (fl === 'fire') sheetFx('flames', t.x, 0.9, t.z, col, 3.6 * K * big, 0.7, { rise: 0.9 });
    else if (fl === 'bolt') sheetFx('arcs', t.x, 1.2, t.z, hot, 4.4 * K * big, 0.45, { grow: 0.3 });
    else if (fl === 'arcane') sheetFx('starburst', t.x, 1.2, t.z, hot, 4.6 * K * big, 0.55, { spin: 1.2 });
    else sheetFx('sunburst', t.x, 1.2, t.z, hot, 4.6 * K * big, 0.55, { spin: -1.0 });
    sheetFx('sparkles', t.x, 1.0, t.z, '#ffffff', 3.6 * K * big, 0.6, { rise: 0.8 });
  };
  // karakterin ayağında: halka + parıltı (her beceride)
  sheetFx('shockrings', f.x, 0.1, f.z, col, 4.6 * K, 0.7, { flat: true, spin: 1.5, follow });
  sheetFx('halos', f.x, 1.1, f.z, hot, 3.6 * K, 0.55, { follow });
  if (tg === 'heal' || (tg === 'self' && !sk.mult)) {
    sheetFx('healglyphs', f.x, 0.4, f.z, hot, 3.8 * K, 1.0, { rise: 1.4, follow });
    sheetFx('levelburst', f.x, 1.0, f.z, hot, 5.4 * K, 0.8, { follow, spin: 0.8 });
    return;
  }
  if (tg === 'aoe') {
    later(() => {
      sheetFx('shockwave', f.x, 0.12, f.z, col, r * 1.9, 0.7, { flat: true, spin: 1.0 });
      sheetFx('explosionsim', f.x, 1.2, f.z, hot, r * 1.5, 0.9, { anim: true, grow: 0.5 });
      if (fl === 'fire') sheetFx('firewisps', f.x, 1.0, f.z, col, r * 1.3, 0.8, { rise: 1.2 });
      else sheetFx('burst', f.x, 1.0, f.z, hot, r * 1.4, 0.7, { spin: 0.8 });
    }, 90);
    for (const t of T.slice(0, 6)) later(() => hit(t, 0.8), 220);
    return;
  }
  if (tg === 'front') {
    const p = { x: f.x + Math.sin(face) * r * 0.5, z: f.z + Math.cos(face) * r * 0.5 };
    later(() => sheetFx('burst', p.x, 1.1, p.z, hot, r * 1.1, 0.55, { spin: 0.6 }), 60);
  }
  for (const t of T.slice(0, 5)) later(() => hit(t), 190);
}
export function playSkill(sk, ctx) {
  const tier = masteryOf(ctx.lv || 0);
  setTint(tier ? MASTERY[tier].color : null);
  try { skillBody(sk, ctx, tier); } finally { TINT = null; }
}
// her beceriye eklenen ortak "şekil" katmanı: zeminde dönen rün halkaları, yükselen kıvılcım sarmalı, hedeflerde parıltı, yükselen kıvılcımlar ve gecikmeli halka
function styleLayer(sk, c, f, follow, T, K) {
  const col = tc(c);
  magicCircle(f.x, f.z, 1.7 * K, col, 0.75, { follow, spin: 2.6, alpha: 0.55 });
  magicCircle(f.x, f.z, 1.05 * K, '#ffffff', 0.55, { follow, spin: -4.2, alpha: 0.3 });
  repeat(16, 0.028, (i) => {
    const a = i * 0.85, r = 0.9 * K;
    emit(f.x + Math.cos(a) * r, 0.08, f.z + Math.sin(a) * r, { vx: -Math.sin(a) * 2.2, vy: 2.2 + Math.random() * 1.2, vz: Math.cos(a) * 2.2, color: i % 3 ? col : '#ffffff', size: 0.2, life: 0.75, drag: 1.1 });
  });
  for (const t of T) {
    later(() => {
      flash(t.x, 1.2, t.z, col, 30, 0.35);
      burst(t.x, 0.5, t.z, [col, '#ffffff'], 14, 3, { up: 4.5, size: 0.17, life: 0.75, gravity: -1 });
      shockwave(t.x, t.z, 2.3 * K, col, 0.6);
      for (let i = 0; i < 8; i++) { const a = i * 0.785; emit(t.x, 1.1, t.z, { vx: Math.cos(a) * 5, vy: 0.4, vz: Math.sin(a) * 5, color: '#ffffff', size: 0.16, life: 0.3, drag: 3 }); }
    }, 170);
  }
}
// ejderha gibi dalgalanarak giden ateş şeridi (başta parlak "çene", gövde renkli parçacık)
function serpent(from, to, cols, o = {}) {
  const n = o.n || 18, amp = o.amp || 0.6, size = (o.size || 0.5), ph = o.phase || 0;
  const dx = to.x - from.x, dz = to.z - from.z, len = Math.hypot(dx, dz) || 1, px = -dz / len, pz = dx / len;
  for (let k = 0; k <= n; k++) later(() => {
    const u = k / n, off = Math.sin(u * Math.PI * 3 + ph) * amp * (1 - u * 0.25);
    const x = from.x + dx * u + px * off, z = from.z + dz * u + pz * off, y = from.y + (to.y - from.y) * u + Math.sin(u * Math.PI) * 0.7;
    for (let j = 0; j < 4; j++) emit(x + rnd(-0.14, 0.14), y + rnd(-0.14, 0.14), z + rnd(-0.14, 0.14), { color: cols[j % cols.length], size: size * (0.55 + 0.9 * u), life: 0.5, drag: 2 });
    emit(x, y + 0.2, z, { color: '#ffffff', size: size * 0.8, life: 0.2, drag: 3 });                  // çene/göz parıltısı
    emit(x + px * 0.28, y + 0.35, z + pz * 0.28, { color: cols[1] || '#ffd23f', size: size * 0.35, life: 0.3, drag: 2 });   // boynuz
    emit(x - px * 0.28, y + 0.35, z - pz * 0.28, { color: cols[1] || '#ffd23f', size: size * 0.35, life: 0.3, drag: 2 });
  }, k * (o.delay || 22));
  later(() => o.onHit && o.onHit(), n * (o.delay || 22));
}
// iki elini göğe kaldırma ışığı (yıldırım çağırırken)
function raiseHands(follow, color) {
  if (!follow) return;
  repeat(14, 0.03, (i) => emit(follow.x + Math.cos(i) * 0.5, 1.6 + i * 0.12, follow.z + Math.sin(i) * 0.5, { vy: 2.5, color: i % 2 ? color : '#ffffff', size: 0.22, life: 0.5, drag: 1 }));
}
// ---------- Kızıl Ejder Savaş Lordu yardımcıları ----------
// ekranı kısa süre karartır (mobilde ucuz: tek CSS katmanı)
function screenDim(alpha, holdMs, color = '#12000a') {
  try {
    const par = renderer && renderer.domElement && renderer.domElement.parentNode; if (!par) return;
    const d = document.createElement('div');
    d.style.cssText = `position:fixed;inset:0;pointer-events:none;z-index:6;background:radial-gradient(ellipse at center,rgba(0,0,0,0) 0%,${color} 95%);opacity:0;transition:opacity .35s`;
    par.appendChild(d);
    requestAnimationFrame(() => { d.style.opacity = String(alpha); });
    setTimeout(() => { d.style.transition = 'opacity .6s'; d.style.opacity = '0'; }, holdMs);
    setTimeout(() => d.remove(), holdMs + 800);
  } catch (e) { /* karartma süs, beceri yine de çalışır */ }
}
// saydam dev ejder: gövde halkaları yoldan akar, kanat çırpar, arkasında alev izi bırakır
// pathFn(u): u 0..1 arası baş konumu (THREE.Vector3)
function dragonSpirit(pathFn, color, dur, o = {}) {
  color = tc(color);
  const S = o.scale || 1, N = o.n || 13, sp = o.sp || 0.04, base = pathFn(0).clone();
  const g = new THREE.Group(); g.position.set(base.x, 0, base.z);
  const bodyM = new THREE.MeshBasicMaterial({ color, ...add() }), coreM = new THREE.MeshBasicMaterial({ color: '#ffd9a0', ...add() });
  const segs = [];
  for (let i = 0; i < N; i++) {
    const r = S * (0.62 - 0.4 * i / N);
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), i % 2 ? bodyM : coreM);
    segs.push(m); g.add(m);
  }
  const head = new THREE.Group();
  const skull = new THREE.Mesh(new THREE.ConeGeometry(0.55 * S, 1.5 * S, 8), bodyM); skull.rotation.x = Math.PI / 2; head.add(skull);
  for (const sx of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.12 * S, 0.9 * S, 5), coreM);
    horn.position.set(sx * 0.3 * S, 0.45 * S, -0.3 * S); horn.rotation.x = -1.1; horn.rotation.z = -sx * 0.35; head.add(horn);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.09 * S, 6, 5), new THREE.MeshBasicMaterial({ color: '#ffffff', ...add() }));
    eye.position.set(sx * 0.25 * S, 0.2 * S, 0.25 * S); head.add(eye);
  }
  g.add(head);
  const wg = new THREE.BufferGeometry();
  wg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1.2, 1.4, -0.5, 2.8, 0.7, -1.6, 2.2, -0.2, -2.4, 0.8, -0.1, -1.8]), 3));
  wg.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4]);
  const wings = [-1, 1].map((sx) => { const w = new THREE.Mesh(wg, bodyM); w.scale.set(sx * S, S, S); g.add(w); return w; });
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  addFx(g, dur, (k, dt, e) => {
    for (let i = 0; i < N; i++) {
      const u = Math.max(0, k - i * sp);
      a.copy(pathFn(u)); b.copy(pathFn(Math.min(1, u + 0.015))).sub(a);
      const hl = Math.hypot(b.x, b.z) || 0.001, lx = -b.z / hl, lz = b.x / hl;
      const off = Math.sin(e.t * 9 - i * 0.7) * 0.45 * S * (0.3 + i / N);
      segs[i].position.set(a.x - base.x + lx * off, a.y, a.z - base.z + lz * off);
      if (i === 0) {
        head.position.copy(segs[0].position);
        head.rotation.set(-Math.atan2(b.y, hl), Math.atan2(b.x, b.z), 0, 'YXZ');
      }
      if (i === 2) for (const w of wings) { w.position.copy(segs[2].position); w.position.y += 0.2 * S; w.rotation.set(0, head.rotation.y, Math.sin(e.t * 8) * 0.55 * Math.sign(w.scale.x), 'YXZ'); }
      if (i % 3 === 0 && Math.random() < 0.7) emit(a.x + rnd(-0.3, 0.3), a.y + rnd(-0.2, 0.2), a.z + rnd(-0.3, 0.3), { vy: rnd(0.4, 1.4), color: Math.random() < 0.5 ? color : '#ffb02e', size: 0.34 * S, life: 0.5, gravity: -1 });
    }
    const fade = Math.min(1, k * 8) * Math.min(1, (1 - k) * 4);
    bodyM.opacity = 0.5 * fade; coreM.opacity = 0.42 * fade;
  });
}
// ---------- kılıç beceri animasyonu: hazır sprite sayfaları (img/vfx) kare kare oynatılır ----------
const SHEETS = { slash: { url: 'img/vfx/slash.png', cols: 4, rows: 2, frames: 8 }, crescent: { url: 'img/vfx/crescent.png', cols: 9, rows: 9, frames: 54 }, hit: { url: 'img/vfx/hit.png', cols: 8, rows: 8, frames: 40 },
  star: { url: 'img/vfx/star.png', cols: 9, rows: 9, frames: 30 }, magic: { url: 'img/vfx/magic.png', cols: 18, rows: 18, frames: 200 } };
const sheetImg = {};
function sheet(name) {
  const d = SHEETS[name];
  if (!sheetImg[name]) { const im = new Image(); im.src = d.url; sheetImg[name] = im; }
  const im = sheetImg[name], tex = new THREE.Texture(im); tex.colorSpace = THREE.SRGBColorSpace;
  if (im.complete && im.naturalWidth) tex.needsUpdate = true; else im.addEventListener('load', () => { tex.needsUpdate = true; }, { once: true });
  return { d, tex };
}
// pos: dünya konumu; size: dünya birimi; rot: ekran düzleminde dönüş; flip: yatay çevir; tint: renk çarpanı
function spriteAnim(name, pos, size, dur, o = {}) {
  if (typeof Image === 'undefined') return;   // tarayıcı dışı (test) ortamı
  const { d, tex } = sheet(name); tex.repeat.set(1 / d.cols, 1 / d.rows);
  const mat = new THREE.MeshBasicMaterial({ map: tex, color: o.tint || '#ffffff', ...add(), opacity: 1 });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size * (o.flip ? -1 : 1), size), mat); m.userData.shared = false;
  const g = new THREE.Group(); g.position.set(pos.x, o.y ?? 1.2, pos.z); g.add(m);
  let last = -1;
  addFx(g, dur, (k, dt, e) => {
    if (o.follow) { g.position.x = o.follow.x + (o.dx || 0); g.position.z = o.follow.z + (o.dz || 0); }
    if (camera) { m.quaternion.copy(camera.quaternion); if (o.rot) m.rotateZ(o.rot); }
    if (o.track) { const v = o.track(); if (v) g.position.set(v.x, v.y - (e.lift ? e.lift.position.y : 0), v.z); }
    const kk = o.loops ? (k * o.loops) % 1 : k, fr = Math.min(d.frames - 1, Math.floor(kk * d.frames));
    if (fr !== last) { last = fr; const cx = fr % d.cols, cy = Math.floor(fr / d.cols); tex.offset.set(cx / d.cols, 1 - (cy + 1) / d.rows); }
  }, { onEnd: () => tex.dispose() });
}
// kılıç/hançer becerileri: karakterin önünde hilal kesik animasyonu, hedeflerde vuruş patlaması
function bladeAnim(sk, c, f, face, follow, T, K, caster) {
  const cls = sk.key[0];
  if (!/^[sunmw]_/.test(sk.key)) return;
  const R = Math.max(2.2, Math.min(5.5, (sk.radius || 3) * 0.9)) * (K > 1 ? 1.15 : 1);
  // silahın kendisi: kılıç/hançer/asa/yay boyunca parlayan yıldız animasyonu + iz parçacıkları
  const wm = caster && caster.wMesh;
  if (wm) {
    const box = new THREE.Box3(), v = new THREE.Vector3();
    const track = () => { box.setFromObject(wm); box.getCenter(v); return v; };
    const dur = 0.8;
    spriteAnim('star', f, 1.7 * Math.min(1.3, K), dur, { tint: c, loops: 3, track, y: 1.3 });
    spriteAnim('star', f, 0.9, dur, { tint: '#ffffff', loops: 5, track, y: 1.3 });
    repeat(14, 0.05, () => { const p = track(); emit(p.x, p.y, p.z, { vx: rnd(-0.6, 0.6), vy: rnd(0.2, 1), vz: rnd(-0.6, 0.6), color: Math.random() < 0.5 ? c : '#ffffff', size: 0.2, life: 0.4, drag: 2 }); });
  }
  if (cls === 'm') {   // şaman: önde mavi büyü patlaması, hedeflerde büyü + vuruş
    const p0 = { x: f.x + Math.sin(face) * 1.4, z: f.z + Math.cos(face) * 1.4 };
    spriteAnim('magic', p0, R * 1.1, 0.7, { y: 1.2, tint: c });
    for (const t of T) later(() => { spriteAnim('magic', t, 3.2, 0.7, { y: 1.1, tint: c }); spriteAnim('hit', t, 2.2, 0.5, { y: 1.1 }); }, 220);
    return;
  }
  const n = sk.key === 's_ucluk' ? 3 : sk.key === 's_firtina' ? 4 : 2;
  for (let i = 0; i < n; i++) later(() => {
    const a = face + (n > 1 ? (i - (n - 1) / 2) * 0.35 : 0), d = 1.3 + i * 0.25;
    const pos = { x: f.x + Math.sin(a) * d, z: f.z + Math.cos(a) * d };
    spriteAnim(i % 2 ? 'crescent' : 'slash', pos, R, i % 2 ? 0.42 : 0.3, { y: 1.15 + i * 0.12, rot: [0.5, -2.6, 0.2, 2.2][i % 4], flip: i % 2 === 1, tint: i === n - 1 ? '#ffe9a8' : '#ffffff', follow: sk.key === 's_firtina' && follow ? follow : null, dx: Math.sin(a) * d, dz: Math.cos(a) * d });
  }, i * 110);
  for (const t of T) later(() => spriteAnim('hit', t, 2.4 * Math.min(1.4, K), 0.5, { y: 1.1, tint: c }), 200);
}
// yılbaşı havai fişeği: yükselen iz, sonra küre/halka/söğüt biçiminde patlama
export function fireworks(x, z, kind, hOver) {
  const pal = [['#ff4d4d', '#ffd23f'], ['#4dd2ff', '#ffffff'], ['#b44dff', '#ff7ad9'], ['#5dff7a', '#ffe94d'], ['#ffd23f', '#ff8a1a'], ['#ffffff', '#ff4d4d']];
  const cols = pal[(Math.random() * pal.length) | 0], H = hOver || rnd(11, 17), style = kind || ['peony', 'ring', 'willow'][(Math.random() * 3) | 0];
  repeat(14, 0.055, (i) => emit(x + rnd(-0.1, 0.1), 0.5 + (H - 1) * (i / 14), z + rnd(-0.1, 0.1), { color: '#ffd9a0', size: 0.26, life: 0.45, drag: 2 }));
  later(() => {
    flash(x, H, z, cols[0], 80, 0.5);
    const n = LIMP < 2000 ? 46 : 80;
    for (let i = 0; i < n; i++) {
      let vx, vy, vz;
      if (style === 'ring') { const a = (i / n) * Math.PI * 2; vx = Math.cos(a) * 8; vy = Math.sin(a * 3) * 0.6; vz = Math.sin(a) * 8; }
      else { const u = Math.random() * 2 - 1, a = Math.random() * 6.283, r = Math.sqrt(1 - u * u), sp = rnd(5, 9.5); vx = Math.cos(a) * r * sp; vy = u * sp; vz = Math.sin(a) * r * sp; }
      emit(x, H, z, { vx, vy, vz, color: cols[i % 2], size: 0.34, life: style === 'willow' ? 2.2 : 1.5, drag: style === 'willow' ? 1.6 : 1.1, gravity: style === 'willow' ? 3 : 5 });
    }
    for (let i = 0; i < 14; i++) emit(x, H, z, { vx: rnd(-2, 2), vy: rnd(-2, 2), vz: rnd(-2, 2), color: '#ffffff', size: 0.5, life: 0.35, drag: 3 });
  }, 1000 * 0.8);
}
// kılıçtan çıkan mor-beyaz alev: karakterin elindeki silah boyunca yükselen alev dilleri
const _sf = new THREE.Vector3();
function swordFire(caster, dur, c, k = 1) {
  const w = caster && caster.wMesh;
  if (!w || !w.parent) return;
  repeat(Math.round(dur / 0.025), 0.025, () => {
    for (let j = 0; j < 3; j++) {
      _sf.set((Math.random() - 0.5) * 0.05, 0.05 + Math.random() * 1.0, 0); w.localToWorld(_sf);
      emit(_sf.x, _sf.y, _sf.z, { vx: (Math.random() - 0.5) * 0.8, vy: 0.9 + Math.random() * 1.6, vz: (Math.random() - 0.5) * 0.8, color: j === 0 ? '#ffffff' : j === 1 ? c : '#b84dff', size: (0.22 + Math.random() * 0.2) * k, life: 0.55, drag: 1.2, gravity: -1.5 });
    }
  });
}
const HOLY = new Set(['m_ejdatis', 'm_kukreme', 'm_cagir', 'm_pence']);
// İmparatoriçe becerileri: hedeflerde vuruş tepkisi ve dağılma
function iHits(T, f, cb, ms = 280) { later(() => { for (const t of T) { hitFeel(t, f, ['#d81e2e', '#8a3cff', '#e8ecf5'], 1); cb && cb(t); } }, ms); }
function iEnd(ms, x, z, o = {}) { later(() => dissipate(x, z, ['#d81e2e', '#8a3cff', '#e8ecf5'], o), ms); }
// ======================================================================================
// KIZIL FIRTINA (Daelithra): iki silah yana açık hızla dönüş -> her dönüşte kızıl enerji dalgası -> sıçrayıp yere çakılma.
// Zamanlama (saniye, beceri başlangıcından): 0-0.3 hazırlık, 0.3-2.05 dönüş (dalgalar 0.75/1.15/1.55/1.95),
// 2.0-2.55 sıçrama, 2.55 çarpma. Karakter hareketi game.js MOVES.d_firtina ile, hasar sunucuda sk.hits ile aynı anlarda.
// ======================================================================================
const _kv = new THREE.Vector3(), _kv2 = new THREE.Vector3(), _kv3 = new THREE.Vector3(), _km = new THREE.Matrix4();
let _rockGeo = null, _rockMat = null, _blastGeo = null;
// bıçak/kılıç izi: iki ucu (kök, uç) her karede örneklenen, soluklaşan parlak şerit (motion blur etkisi)
function makeRibbon(color, hot, maxN = 30, life = 0.3) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(maxN * 6), col = new Float32Array(maxN * 6);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const idx = []; for (let i = 0; i < maxN - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  geo.setIndex(idx);
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, ...add() });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 6; scene.add(mesh);
  const cA = new THREE.Color(tc(color)), cB = new THREE.Color(tc(hot));
  const S = [];   // en yeni başta: [ax,ay,az,bx,by,bz,yaş]
  return {
    push(a, b, center) {
      const prev = S[0];
      if (prev && center) {   // aradaki dönüşü ara örneklerle doldur: yay pürüzsüz çıksın
        const t0 = Math.atan2(prev[3] - center.x, prev[5] - center.z), t1 = Math.atan2(b.x - center.x, b.z - center.z);
        let d = t1 - t0; while (d > Math.PI) d -= 6.2832; while (d < -Math.PI) d += 6.2832;
        const m = Math.min(5, Math.floor(Math.abs(d) / 0.2));
        for (let j = 1; j <= m; j++) {
          const th = d * j / (m + 1), cs = Math.cos(th), sn = Math.sin(th), rot = (x, z) => [center.x + (x - center.x) * cs + (z - center.z) * sn, center.z - (x - center.x) * sn + (z - center.z) * cs];
          const pa = rot(prev[0], prev[2]), pb = rot(prev[3], prev[5]);
          S.unshift([pa[0], prev[1] + (a.y - prev[1]) * j / (m + 1), pa[1], pb[0], prev[4] + (b.y - prev[4]) * j / (m + 1), pb[1], 0]);
        }
      }
      S.unshift([a.x, a.y, a.z, b.x, b.y, b.z, 0]);
      if (S.length > maxN) S.length = maxN;
    },
    update(dt) {
      for (const s of S) s[6] += dt;
      while (S.length && S[S.length - 1][6] > life) S.pop();
      for (let i = 0; i < maxN; i++) {
        const s = S[Math.min(i, S.length - 1)];
        if (!s) { pos.fill(0, i * 6, i * 6 + 6); col.fill(0, i * 6, i * 6 + 6); continue; }
        const f = i < S.length ? Math.max(0, 1 - s[6] / life) : 0, f2 = f * f;
        pos[i * 6] = s[0]; pos[i * 6 + 1] = s[1]; pos[i * 6 + 2] = s[2]; pos[i * 6 + 3] = s[3]; pos[i * 6 + 4] = s[4]; pos[i * 6 + 5] = s[5];
        col[i * 6] = cA.r * f2 * 0.55; col[i * 6 + 1] = cA.g * f2 * 0.55; col[i * 6 + 2] = cA.b * f2 * 0.55;
        col[i * 6 + 3] = (cB.r * 0.35 + cA.r * 0.65) * f; col[i * 6 + 4] = (cB.g * 0.35 + cA.g * 0.65) * f; col[i * 6 + 5] = (cB.b * 0.35 + cA.b * 0.65) * f;
      }
      geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
    },
    dispose() { scene.remove(mesh); geo.dispose(); mat.dispose(); },
  };
}
// yere çarpmada saçılan taş parçaları (gerçek balistik hareket, yere düşünce kalır ve söner)
function flyRocks(x, z, R, color, n) {
  if (!_rockGeo) { _rockGeo = new THREE.DodecahedronGeometry(1, 0); _rockGeo.userData = { shared: true }; _rockMat = new THREE.MeshStandardMaterial({ color: '#2b1b1d', roughness: 0.9, flatShading: true, emissive: new THREE.Color('#ff1a2a'), emissiveIntensity: 0.55 }); _rockMat.userData = { shared: true }; }
  const g = new THREE.Group(); g.position.set(x, 0, z);
  const rocks = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(_rockGeo, _rockMat), a = Math.random() * 6.283, sp = rnd(3, R * 1.0), s = rnd(0.12, 0.42);
    m.scale.set(s * rnd(0.7, 1.3), s * rnd(0.7, 1.3), s * rnd(0.7, 1.3)); m.position.set(Math.cos(a) * 0.6, 0.2, Math.sin(a) * 0.6);
    m.userData = { vx: Math.cos(a) * sp, vy: rnd(6, 12), vz: Math.sin(a) * sp, rx: rnd(-9, 9), rz: rnd(-9, 9), rest: false };
    g.add(m); rocks.push(m);
  }
  addFx(g, 2.6, (k, dt) => {
    for (const m of rocks) {
      const u = m.userData; if (u.rest) continue;
      u.vy -= 24 * dt; m.position.x += u.vx * dt; m.position.y += u.vy * dt; m.position.z += u.vz * dt; m.rotation.x += u.rx * dt; m.rotation.z += u.rz * dt;
      if (Math.random() < 0.35) emit(x + m.position.x, m.position.y, z + m.position.z, { color: Math.random() < 0.5 ? color : '#ff7a5a', size: 0.16, life: 0.4, vy: 0.3, drag: 2 });
      if (m.position.y < m.scale.y * 0.5) { m.position.y = m.scale.y * 0.5; if (Math.abs(u.vy) > 3) { u.vy *= -0.32; u.vx *= 0.6; u.vz *= 0.6; } else u.rest = true; }
    }
    if (k > 0.78) { const s = 1 - (k - 0.78) / 0.22; for (const m of rocks) m.scale.setScalar(Math.max(0.001, m.scale.x * (0.7 + 0.3 * s))); }
  });
}
// çarpma anında büyüyen kızıl enerji küresi
function blastDome(x, z, R, color) {
  if (!_blastGeo) { _blastGeo = new THREE.SphereGeometry(1, 28, 16); _blastGeo.userData = { shared: true }; }
  const g = new THREE.Group(); g.position.set(x, 0, z);
  const m1 = new THREE.Mesh(_blastGeo, new THREE.MeshBasicMaterial({ color: tc(color), ...add() })), m2 = new THREE.Mesh(_blastGeo, new THREE.MeshBasicMaterial({ color: '#ffd8d0', ...add() }));
  g.add(m1, m2);
  addFx(g, 0.7, (k) => {
    const e = 1 - Math.pow(1 - k, 3);
    m1.scale.set(R * (0.1 + 0.9 * e), R * (0.08 + 0.4 * e), R * (0.1 + 0.9 * e)); m1.material.opacity = 0.4 * Math.pow(1 - k, 3);
    const e2 = 1 - Math.pow(1 - Math.min(1, k * 1.8), 3); m2.scale.setScalar(R * 0.5 * (0.1 + 0.9 * e2)); m2.material.opacity = 0.6 * Math.max(0, 1 - k * 2.6);
  });
}
function kizilFirtina(sk, ctx, f, face, follow, T) {
  const RED = '#ff1a2a', CR = '#c40d22', DK = '#14060a', HOT = '#ff7a5a', WH = '#ffe2dc';
  const R = sk.radius, caster = ctx.caster, cp = follow || f;
  const fwd = (d) => ({ x: cp.x + Math.sin(face) * d, z: cp.z + Math.cos(face) * d });
  const S = fwd(0.95);    // çarpma noktası (karakter sıçrarken önüne düşer)
  const near = T.slice(0, 6);
  // --- 1. hazırlık: ayak altında kızıl-siyah halkalar, toplanan enerji ---
  magicCircle(cp.x, cp.z, 2.9, RED, 2.7, { follow, spin: 6, alpha: 0.9 });
  magicCircle(cp.x, cp.z, 2.1, DK, 2.7, { follow, spin: -8, alpha: 1.0 });
  magicCircle(cp.x, cp.z, 1.3, HOT, 2.4, { follow, spin: 12, alpha: 0.7 });
  charge(follow, null, RED, 0.3, qn(26));
  flash(cp.x, 1.2, cp.z, RED, 70, 0.6);
  shockwave(cp.x, cp.z, 3.2, RED, 0.5); shockwave(cp.x, cp.z, 2.2, '#ffffff', 0.3);
  // --- 2. çift silah ---
  const wR = caster && caster.wMesh;
  let wL = caster && caster.wMeshL, mirror = null;
  const bn = caster && caster.bones;
  if (!wL && wR && bn && bn.arm && bn.armL) { mirror = wR.clone(true); mirror.matrixAutoUpdate = false; scene.add(mirror); wL = mirror; }
  const rib = [wR, wL].map((w) => (w ? makeRibbon(RED, HOT, qn(30) + 6, 0.3) : null));
  const rib2 = [wR, wL].map((w) => (w && FXQ > 0.9 ? makeRibbon(CR, RED, qn(22) + 6, 0.5) : null));   // geniş, sönük ikinci iz: motion blur
  const tip = (w, y, out) => { _kv.set(0, y, 0); w.localToWorld(_kv); return out.copy(_kv); };
  const gy = (x, z) => groundFn(x, z);
  const waves = [0.75, 1.15, 1.55, 1.95], fired = [false, false, false, false];
  const ev = [];
  const at = (t, fn) => ev.push({ t, fn, done: false });
  let lightT = 0, spiral = 0;
  const nrm = new THREE.Vector3(), mid = new THREE.Vector3();
  addFx(null, 3.4, (k, dt, e) => {
    const t = e.t, c = follow || f;
    // ikinci (ayna) silah: karakterin gövde düzlemine göre sağ silahın yansıması
    if (mirror && wR.parent) {
      bn.arm.getWorldPosition(_kv2); bn.armL.getWorldPosition(_kv3);
      nrm.copy(_kv3).sub(_kv2).normalize(); mid.copy(_kv2).add(_kv3).multiplyScalar(0.5);
      const d2 = 2 * nrm.dot(mid), nx = nrm.x, ny = nrm.y, nz = nrm.z;
      _km.set(1 - 2 * nx * nx, -2 * nx * ny, -2 * nx * nz, d2 * nx, -2 * nx * ny, 1 - 2 * ny * ny, -2 * ny * nz, d2 * ny, -2 * nx * nz, -2 * ny * nz, 1 - 2 * nz * nz, d2 * nz, 0, 0, 0, 1);
      wR.updateWorldMatrix(true, false);
      mirror.matrix.multiplyMatrices(_km, wR.matrixWorld); mirror.matrixWorldNeedsUpdate = true; mirror.updateMatrixWorld(true);
    }
    const spinning = t > 0.25 && t < 2.6;
    const blades = [wR, wL];
    for (let b = 0; b < 2; b++) {
      const w = blades[b]; if (!w || !w.parent) continue;
      tip(w, 0.0, _kv2); const A = { x: _kv2.x, y: _kv2.y, z: _kv2.z };
      tip(w, 1.45, _kv2); const B = { x: _kv2.x, y: _kv2.y, z: _kv2.z };
      if (t > 0.15 && t < 2.75) { rib[b].push(A, B, t < 2.0 ? c : null); if (rib2[b]) rib2[b].push({ x: A.x, y: A.y - 0.12, z: A.z }, { x: B.x, y: B.y + 0.25, z: B.z }, t < 2.0 ? c : null); }
      if (spinning) {   // bıçak boyunca kıvılcım ve kızıl duman
        const n = Math.max(1, Math.round(3 * FXQ));
        for (let j = 0; j < n; j++) {
          const u = Math.random(), x = A.x + (B.x - A.x) * u, y = A.y + (B.y - A.y) * u, z = A.z + (B.z - A.z) * u, gg = gy(x, z);
          emit(x, y - gg, z, { vx: rnd(-1, 1), vy: rnd(-0.3, 1.2), vz: rnd(-1, 1), color: j % 3 === 0 ? WH : j % 3 === 1 ? HOT : RED, size: rnd(0.16, 0.32), life: rnd(0.25, 0.5), drag: 2 });
        }
        if (Math.random() < 0.3 * FXQ) emit(B.x, B.y - gy(B.x, B.z), B.z, { color: DK, size: 0.9, life: 0.5, alpha: 0.4, grow: 1.4, vy: 0.3 });
      }
    }
    for (const r of rib) if (r) r.update(dt);
    for (const r of rib2) if (r) r.update(dt);
    // dönerken zemindeki halkadan yükselen kıvılcım sarmalı + nabız gibi atan ışık
    if (t > 0.1 && t < 2.1) {
      const n = Math.max(1, Math.round(3 * FXQ));
      for (let j = 0; j < n; j++) { spiral += 0.9; const a = spiral + j * 2.1, r = rnd(1.6, 3.1); emit(c.x + Math.cos(a) * r, 0.1, c.z + Math.sin(a) * r, { vx: -Math.sin(a) * 4.5, vy: rnd(2, 5), vz: Math.cos(a) * 4.5, color: j % 2 ? RED : HOT, size: rnd(0.16, 0.3), life: rnd(0.5, 0.9), drag: 1.2 }); }
      lightT -= dt; if (lightT <= 0) { lightT = 0.22; flash(c.x, 1.7, c.z, RED, 50, 0.35); }
    }
    // her dönüşte büyük kızıl enerji dalgaları (iki silahın bakış yönlerine, hızlandıkça dört yöne)
    for (let i = 0; i < 4; i++) if (!fired[i] && t >= waves[i]) {
      fired[i] = true;
      const dirs = [];
      for (const w of blades) if (w && w.parent) { tip(w, 1.0, _kv2); dirs.push(Math.atan2(_kv2.x - c.x, _kv2.z - c.z)); }
      if (!dirs.length) dirs.push(face + i * 1.6, face + i * 1.6 + Math.PI);
      const extra = FXQ > 0.9 ? dirs.map((d) => d + Math.PI / 2) : [];
      for (const d of dirs.concat(extra)) {
        crescentWave(c.x, c.z, d, RED, { r: 2.4 + i * 0.25, dist: R * 1.25, speed: 21, tilt: rnd(-0.25, 0.25), y: 1.0 });
        if (FXQ > 0.9) crescentWave(c.x, c.z, d + 0.1, DK, { r: 2.0 + i * 0.2, dist: R * 1.1, speed: 19, tilt: rnd(-0.3, 0.3), y: 0.95 });
      }
      shockwave(c.x, c.z, R * (0.55 + i * 0.1), RED, 0.65); shockwave(c.x, c.z, R * 0.35, '#ffffff', 0.35, { y: 0.9 });
      flash(c.x, 1.6, c.z, RED, 110, 0.5);
      burst(c.x, 1.0, c.z, [RED, HOT, WH], qn(30), 11, { flat: true, size: 0.28, life: 0.5 });
      shakeCam(0.22 + i * 0.07, 0.26, c.x, c.z);
      for (const q of near) { hitFeel(q, c, [RED, HOT, WH], 0.7); burst(q.x, 1.2, q.z, [RED, HOT], qn(10), 6, { size: 0.22, life: 0.4 }); }
    }
    for (const x of ev) if (!x.done && t >= x.t) { x.done = true; x.fn(c); }
  }, { onEnd: () => { for (const r of rib.concat(rib2)) if (r) r.dispose(); if (mirror) scene.remove(mirror); } });
  // --- 3. sıçrama: toz halkası ve silahlara toplanan enerji ---
  at(2.0, (c) => { shockwave(c.x, c.z, 3.0, HOT, 0.45); burst(c.x, 0.3, c.z, ['#6a3030', RED], qn(26), 6, { flat: true, up: 2, size: 0.4, life: 0.6, gravity: 4 }); flash(c.x, 1, c.z, WH, 80, 0.3); shakeCam(0.25, 0.25, c.x, c.z); });
  at(2.28, (c) => { flash(c.x, 3.4, c.z, '#ffffff', 90, 0.35); charge(follow, null, RED, 0.25, qn(30)); });
  // --- 4. çarpma: devasa kızıl patlama, çatlaklar, taşlar, kıvılcımlar ---
  at(2.55, () => {
    blastDome(S.x, S.z, R * 0.95, RED);
    groundSlam(S.x, S.z, RED, R * 0.8, 1.8);
    [0.4, 0.8].forEach((m, i) => later(() => shockwave(S.x, S.z, R * m, i % 2 ? HOT : RED, 0.7 + i * 0.08), i * 70));
    fissure(S.x, S.z, 0, R * 1.05, RED, { n: 8, spread: 3.14, dur: 2.4, w: 0.34 });
    fissure(S.x, S.z, 0.3, R * 0.7, HOT, { n: 4, spread: 3.14, dur: 1.8, w: 0.2 });
    flash(S.x, 2.5, S.z, '#ffffff', 190, 0.7); flash(S.x, 1.2, S.z, RED, 150, 1.1);
    pillar(S.x, S.z, RED, 6, 0.8, { r: 1.1 });
    burst(S.x, 0.8, S.z, [RED, HOT, WH, '#ffb04a'], qn(60), 17, { size: 0.34, life: 1.1, up: 4, gravity: 6 });
    burst(S.x, 0.5, S.z, [RED, DK], qn(24), 12, { flat: true, size: 0.5, life: 0.8, gravity: 2 });
    smokePuff(S.x, S.z, '#3a1414', qn(10));   // (kırmızı uçan taşlar ve yerde kalan kızıl dikenler kaldırıldı)
    for (let i = 0; i < qn(4); i++) { const a = Math.random() * 6.283, r = rnd(1.5, R * 0.7); lightning({ x: S.x, y: 0.4, z: S.z }, { x: S.x + Math.cos(a) * r, y: rnd(0.2, 1.4), z: S.z + Math.sin(a) * r }, i % 2 ? RED : HOT, 0.3); }
    shakeCam(1.5, 1.1, S.x, S.z);
    for (const q of near) { critBlast(q, [RED, HOT, WH], 1.1); impact(q, RED, 1.5); }
    later(() => shockwave(S.x, S.z, R * 0.7, CR, 0.8), 300);
  });
  at(2.95, () => dissipate(S.x, S.z, [RED, DK, HOT], { r: R * 0.55, smoke: DK, n: 30 }));
}

// ======================================================================================
// PALADIN ortak yardımcıları (ışık sütunu vb.) ve f_* becerileri
// ======================================================================================
const HG = '#ffd25a', HW = '#fff6dc', HA = '#ffb02e', HL = '#ffeaa0';
const _hv = new THREE.Vector3(), _hv2 = new THREE.Vector3();
const c01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), sm3 = (x) => x * x * (3 - 2 * x);
const handPos = (caster, f, out) => {   // silahın/elin dünya konumu
  const w = caster && caster.wMesh;
  if (w && w.parent) { _hv.set(0, 0.2, 0); w.localToWorld(_hv); return out.copy(_hv); }
  const gp = caster ? caster.group.position : f; return out.set(gp.x, groundFn(gp.x, gp.z) + 1.3, gp.z);
};
// gökten inen ışık sütunu: tepeden hızla düşer, yere çarpınca genişleyip söner
function holyPillar(x, z, r, h, dur, color = HG, onLand) {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  const mk = (rad, col, ht) => new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.85, rad, ht, 18, 1, true), new THREE.MeshBasicMaterial({ color: tc(col), map: columnTex(), ...add() }));
  const o = mk(r, color, h), i = mk(r * 0.42, '#ffffff', h * 1.05); o.position.y = h / 2; i.position.y = h / 2; g.add(o, i);
  let landed = false;
  addFx(g, dur, (k, dt, e) => {
    const t = e.t, fall = 0.14, u = c01(t / fall);
    g.children.forEach((c) => (c.position.y = h / 2 + (1 - u) * (1 - u) * h));
    if (u >= 1 && !landed) { landed = true; if (onLand) onLand(); }
    const post = c01((t - fall) / (dur - fall)), w = 1 + post * 0.5 + (landed ? 0.0 : 0);
    g.scale.set(w, 1, w); o.material.opacity = (u < 1 ? 0.7 : 0.9 * (1 - post * post)); i.material.opacity = u < 1 ? 0.8 : 1 * (1 - post);
    o.rotation.y += dt * 3;
  });
}
// ======================================================================================
// PALADIN SAVAŞÇI BECERİLERİ: f_dans (Hayalet Dansı), f_ay (Kızıl Ay), f_ejder (Ejder Ruhu Hücumu), f_idam (Göksel İnfaz)
// Zamanlama game.js MOVES.f_* ve sunucu sk.hits değerleriyle aynıdır (saniye).
// ======================================================================================
const moonY = (t) => (t < 0.1 ? -0.15 * c01(t / 0.1) : t < 0.6 ? -0.15 + 4.35 * Math.sin(c01((t - 0.1) / 0.5) * Math.PI / 2) : t < 1.3 ? 4.2 + 0.2 * Math.sin((t - 0.6) * 4) : t < 1.52 ? 4.2 * (1 - Math.pow(c01((t - 1.3) / 0.22), 2)) : 0);
const exY = (t) => (t < 0.2 ? 0 : t < 0.8 ? 3.2 * sm3(c01((t - 0.2) / 0.6)) : t < 2.35 ? 3.2 + 0.12 * Math.sin(t * 3) : t < 2.5 ? 3.2 * (1 - Math.pow(c01((t - 2.35) / 0.15), 2)) : 0);
// karakterin anlık duruşunun yarı saydam, parlayan kopyası (hayalet / art görüntü)
function afterimage(caster, color, dur, x, z, yaw, op = 0.55, y = null) {
  if (!caster || !caster.group) return;
  let g; try { g = SkeletonUtils.clone(caster.group); } catch (e) { return; }
  g.position.set(x, y == null ? caster.group.position.y : y, z); g.rotation.y = yaw;
  const mats = [];
  g.traverse((o) => {
    if (o.isMesh || o.isSkinnedMesh) { if (o.geometry) o.geometry.userData.shared = true; const m = new THREE.MeshBasicMaterial({ color: tc(color), ...add(), opacity: op }); o.material = m; mats.push(m); o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; o.visible = true; }
    else if (o.isSprite || o.isLight || o.isPoints || o.isLine) o.visible = false;
  });
  g.traverse((o) => { if (o.userData.golgeGizli) o.visible = true; });   // Gölge İnfazı: karakter gizliyken de gölgesi görünür
  scene.add(g);
  addFx(null, dur, (k, dt, e) => { const f = 1 - e.t / dur; for (const m of mats) m.opacity = op * f * f; g.position.y += dt * 0.25; }, { onEnd: () => { scene.remove(g); for (const m of mats) m.dispose(); } });
}
const tipPos = (w, y, out) => { _hv.set(0, y, 0); w.localToWorld(_hv); return out.copy(_hv); };
// ---------------------------------------------------------------- 1. HAYALET DANSI
function hayaletDansi(sk, ctx, f, face, follow, T) {
  const PK = '#ff5fb8', VI = '#9b5cff', WH = '#ffe6ff', R = sk.radius, caster = ctx.caster, cp = follow || f, near = T.slice(0, 6);
  magicCircle(cp.x, cp.z, R * 0.55, PK, 2.2, { follow, spin: 4, alpha: 0.8 }); magicCircle(cp.x, cp.z, R * 0.35, VI, 2.2, { follow, spin: -7, alpha: 0.9 }); magicCircle(cp.x, cp.z, R * 0.18, WH, 1.9, { follow, spin: 11, alpha: 0.8 });
  charge(follow, null, PK, 0.3, qn(24)); flash(cp.x, 1.2, cp.z, PK, 70, 0.5); shockwave(cp.x, cp.z, 3, VI, 0.45);
  const wR = caster && caster.wMesh, rib = wR ? makeRibbon(PK, WH, qn(28) + 6, 0.32) : null, rib2 = wR ? makeRibbon(VI, PK, qn(18) + 6, 0.5) : null;
  const A = new THREE.Vector3(), B = new THREE.Vector3();
  const slashes = [[0.35, -1.3, 0.0, PK], [0.7, 1.4, 0.9, VI], [1.05, 3.0, -0.9, WH]], did = [0, 0, 0, 0];
  let lastGhost = 0;
  addFx(null, 2.4, (k, dt, e) => {
    const t = e.t, c = follow || f;
    if (rib && wR.parent) {
      tipPos(wR, 0, A); tipPos(wR, 1.4, B);
      if (t > 0.1 && t < 1.75) { rib.push(A.clone(), B.clone(), c); rib2.push({ x: A.x, y: A.y - 0.15, z: A.z }, { x: B.x, y: B.y + 0.25, z: B.z }, c); }
      rib.update(dt); rib2.update(dt);
    }
    if (t > 0.15 && t < 1.7 && t - lastGhost > (FXQ > 0.55 ? 0.09 : 0.18)) { lastGhost = t; afterimage(caster, Math.random() < 0.5 ? PK : VI, 0.4, c.x, c.z, caster.group.rotation.y, 0.32); }
    if (t > 0.15 && t < 1.7) { const n = Math.max(1, Math.round(2 * FXQ)); for (let j = 0; j < n; j++) { const a = Math.random() * 6.283, r = rnd(1, 3); emit(c.x + Math.cos(a) * r, rnd(0.2, 1.8), c.z + Math.sin(a) * r, { vx: -Math.sin(a) * 3, vz: Math.cos(a) * 3, vy: rnd(0, 1.5), color: j % 2 ? PK : VI, size: rnd(0.15, 0.28), life: rnd(0.4, 0.8), drag: 1.5 }); } }
    slashes.forEach(([ts, ang0, tilt, col], i) => {   // her hayalet kopya farklı bir kılıç darbesi vurur
      if (did[i] || t < ts) return; did[i] = 1;
      const a = face + ang0, gx = c.x + Math.sin(a) * 2.6, gz = c.z + Math.cos(a) * 2.6;
      afterimage(caster, col, 0.75, gx, gz, a + Math.PI, 0.6);
      crescentWave(gx, gz, a + Math.PI, col, { r: 2.6, dist: 5, speed: 18, tilt, y: 1.1 + i * 0.15 }); crescentWave(gx, gz, a + Math.PI + 0.5, WH, { r: 1.8, dist: 4, speed: 16, tilt: -tilt, y: 1.0 });
      shockwave(gx, gz, 1.8, col, 0.4); flash(gx, 1.3, gz, col, 70, 0.3); burst(gx, 1.2, gz, [col, WH], qn(18), 7, { size: 0.24, life: 0.45 }); lightning({ x: gx, y: 1.2, z: gz }, { x: c.x, y: 1.2, z: c.z }, col, 0.25);
      shakeCam(0.25, 0.2, c.x, c.z);
      for (const q of near) { hitFeel(q, { x: gx, z: gz }, [PK, VI, WH], 0.8); burst(q.x, 1.2, q.z, [col, WH], qn(10), 6, { size: 0.2, life: 0.4 }); }
    });
    if (!did[3] && t >= 1.7) {   // son: dev dairesel enerji şok dalgası
      did[3] = 1;
      shockwave(c.x, c.z, R, PK, 0.8); shockwave(c.x, c.z, R * 0.7, WH, 0.55); shockwave(c.x, c.z, R * 1.2, VI, 1.0);
      blastDome(c.x, c.z, R * 0.9, PK); groundSlam(c.x, c.z, VI, R * 0.8, 1.2); magicCircle(c.x, c.z, R * 1.0, WH, 0.9, { spin: 0, alpha: 1 });
      flash(c.x, 1.6, c.z, '#ffffff', 140, 0.6); flash(c.x, 1, c.z, PK, 120, 0.9);
      burst(c.x, 0.8, c.z, [PK, VI, WH], qn(80), 14, { flat: true, size: 0.3, life: 0.9 }); burst(c.x, 1.2, c.z, [PK, WH], qn(40), 9, { size: 0.26, life: 0.8, up: 3 });
      for (let j = 0; j < 3; j++) later(() => afterimage(caster, [PK, VI, WH][j], 0.5, c.x + Math.sin(j * 2.1) * 2, c.z + Math.cos(j * 2.1) * 2, caster.group.rotation.y + j, 0.5), j * 60);
      shakeCam(0.9, 0.6, c.x, c.z);
      for (const q of near) { critBlast(q, [PK, VI, WH], 1.0); impact(q, PK, 1.2); }
      dissipate(c.x, c.z, [PK, VI, WH], { r: R * 0.5, n: 26 });
    }
  }, { onEnd: () => { if (rib) { rib.dispose(); rib2.dispose(); } } });
}
// ---------------------------------------------------------------- 2. KIZIL AY
let _moonMat = null;
function crimsonMoonMesh() {
  if (!_moonMat) _moonMat = new THREE.ShaderMaterial({
    uniforms: { uA: { value: 0 }, uT: { value: 0 }, uR: { value: new THREE.Color('#ff2a55') }, uV: { value: new THREE.Color('#8a2bff') } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'uniform float uA; uniform float uT; uniform vec3 uR; uniform vec3 uV; varying vec2 vUv;' +
      'void main(){ vec2 p=(vUv-0.5)*2.0; float d=length(p); float disk=smoothstep(1.0,0.92,d)*step(d,1.0);' +
      ' float cut=smoothstep(0.86,0.78,length(p-vec2(0.34,0.1))); float moon=disk*(1.0-cut);' +
      ' float rim=smoothstep(0.55,1.0,d)*disk; float halo=pow(max(1.0-d,0.0),2.0)*0.55; float pulse=0.85+0.15*sin(uT*6.0);' +
      ' float swirl=0.5+0.5*sin(atan(p.y,p.x)*5.0+uT*2.0+d*8.0);' +
      ' vec3 col=mix(uV,uR,clamp(rim*1.4+swirl*0.3,0.0,1.0)); col=mix(col,vec3(1.0,0.78,0.85),moon*rim*0.45);' +
      ' float a=(moon*(0.75+0.25*swirl)+halo)*uA*pulse; gl_FragColor=vec4(col*a,a); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), _moonMat); m.geometry.userData = { shared: true }; return m;
}
function kizilAy(sk, ctx, f, face, follow, T) {
  const RD = '#ff2a55', VI = '#8a2bff', PK = '#ff8fb8', WH = '#ffe0ea', R = sk.radius, caster = ctx.caster, cp = follow || f, near = T.slice(0, 7);
  const dx = Math.sin(face), dz = Math.cos(face), S = { x: cp.x + dx * (sk.ahead || 4), z: cp.z + dz * (sk.ahead || 4) };
  magicCircle(cp.x, cp.z, 2.6, RD, 2.0, { follow, spin: 3, alpha: 0.85 }); magicCircle(cp.x, cp.z, 1.7, VI, 1.6, { follow, spin: -6, alpha: 0.9 });
  charge(follow, null, RD, 0.25, qn(22)); later(() => { shockwave(cp.x, cp.z, 3.5, RD, 0.5); burst(cp.x, 0.3, cp.z, [RD, VI, WH], qn(30), 8, { flat: true, size: 0.26, life: 0.6 }); flash(cp.x, 0.8, cp.z, RD, 80, 0.4); groundSlam(cp.x, cp.z, '#d8b0c8', 2, 0.5); }, 100);
  const moon = crimsonMoonMesh(), mm = new THREE.Mesh(moon.geometry, _moonMat.clone()); mm.visible = false; scene.add(mm);
  const rib = (caster && caster.wMesh) ? makeRibbon(RD, WH, qn(26) + 6, 0.35) : null, rib2 = rib ? makeRibbon(VI, RD, qn(18) + 6, 0.55) : null;
  let hit = false; const A = new THREE.Vector3(), B = new THREE.Vector3();
  addFx(null, 2.8, (k, dt, e) => {
    const t = e.t, gy = groundFn(cp.x, cp.z);
    const hy = gy + moonY(t) + 0.0, appear = c01((t - 0.45) / 0.55), collapse = c01((t - 1.3) / 0.2);
    if (appear > 0 && t < 1.7) {   // karakterin arkasında dev kızıl-mor ay
      mm.visible = true; const sc = (1.2 + 3.0 * sm3(appear)) * (1 - 0.75 * collapse * collapse) * (1 + 0.04 * Math.sin(t * 7));
      mm.position.set(cp.x - dx * (2.4 - 1.4 * collapse), hy + 2.8 - collapse * 1.4, cp.z - dz * (2.4 - 1.4 * collapse)); mm.scale.setScalar(sc); mm.quaternion.copy(camera.quaternion);
      mm.material.uniforms.uA.value = sm3(appear) * (1 - c01((t - 1.5) / 0.2)); mm.material.uniforms.uT.value = t;
      if (Math.random() < 0.8 * FXQ) { const a = Math.random() * 6.283, r = sc * rnd(0.8, 1.2); emit(mm.position.x + Math.cos(a) * r * 0.9, mm.position.y + Math.sin(a) * r * 0.9, mm.position.z, { vy: rnd(-0.5, 0.5), color: Math.random() < 0.5 ? RD : VI, size: rnd(0.18, 0.34), life: rnd(0.5, 1), drag: 1.5 }); }
      if (t < 1.3 && Math.random() < 0.15 * FXQ) flash(mm.position.x, mm.position.y, mm.position.z, RD, 60, 0.25);
    } else mm.visible = false;
    if (rib && caster.wMesh.parent) {
      tipPos(caster.wMesh, 0, A); tipPos(caster.wMesh, 1.4, B);
      if (t > 1.2 && t < 1.8) { rib.push(A.clone(), B.clone(), null); rib2.push({ x: A.x, y: A.y - 0.2, z: A.z }, { x: B.x, y: B.y + 0.3, z: B.z }, null); }
      rib.update(dt); rib2.update(dt);
    }
    if (t > 1.2 && t < 1.55 && Math.random() < 0.9 * FXQ) { const a = Math.random() * 6.283; emit(cp.x + dx * 2.5 * sm3(c01((t - 1.25) / 0.27)) + Math.cos(a) * 0.4, hy + 1 + Math.random(), cp.z + dz * 2.5 * sm3(c01((t - 1.25) / 0.27)) + Math.sin(a) * 0.4, { vy: rnd(1, 3), color: Math.random() < 0.5 ? RD : WH, size: rnd(0.2, 0.34), life: 0.5, drag: 2 }); }
    if (!hit && t >= 1.52) {   // inişte hilal biçimli dev patlama
      hit = true;
      flash(S.x, 2, S.z, '#ffffff', 190, 0.5); flash(S.x, 1.2, S.z, RD, 150, 1.0); flash(S.x, 3, S.z, VI, 90, 0.9);
      blastDome(S.x, S.z, R * 0.9, RD); groundSlam(S.x, S.z, RD, R * 0.8, 1.5);
      // zeminde dev hilal (iç/dış kenarlı) genişleyerek söner
      const crG = arcGeo(R * 0.35, R * 0.62, 2.5), crM = new THREE.Mesh(crG, new THREE.MeshBasicMaterial({ color: tc(RD), ...add(), opacity: 0.95 })), crM2 = new THREE.Mesh(crG, new THREE.MeshBasicMaterial({ color: tc(WH), ...add(), opacity: 0.8 }));
      for (const m of [crM, crM2]) { m.rotation.x = -Math.PI / 2; m.geometry.userData = { shared: true }; }
      const cg = new THREE.Group(); cg.position.set(S.x, 0.12, S.z); cg.rotation.y = face + Math.PI / 2 + 1.25; cg.add(crM, crM2);
      addFx(cg, 1.1, (kk) => { const s2 = 0.4 + 1.3 * (1 - Math.pow(1 - kk, 2)); cg.scale.set(s2, 1, s2); crM.material.opacity = 0.95 * (1 - kk); crM2.material.opacity = 0.8 * (1 - kk) * (1 - kk); crM2.scale.setScalar(0.7); });
      for (let i = 0; i < 3; i++) later(() => crescentWave(S.x, S.z, face + (i - 1) * 0.55, i === 1 ? WH : RD, { r: 3.4 - i * 0.3, dist: R * 1.3, speed: 22, tilt: 0, y: 1.0 }), i * 60);
      crescentWave(S.x, S.z, face + Math.PI, VI, { r: 2.6, dist: R, speed: 18, tilt: 0.4, y: 1.0 });
      [0.45, 0.8, 1.1].forEach((m2, i) => later(() => shockwave(S.x, S.z, R * m2, i % 2 ? VI : RD, 0.8), i * 90));
      fissure(S.x, S.z, face, R * 1.1, RD, { n: 8, spread: 2.6, dur: 2.0, w: 0.3 });
      spikes(S.x, S.z, VI, qn(9), R * 0.7, { rock: '#3a1a4a', glow: 1.0, h: 1.3, dur: 1.0 });
      burst(S.x, 0.8, S.z, [RD, VI, WH, PK], qn(100), 15, { size: 0.34, life: 1.0, up: 4, gravity: 5 });
      for (let i = 0; i < qn(7); i++) { const a = Math.random() * 6.283; lightning({ x: S.x, y: 0.4, z: S.z }, { x: S.x + Math.cos(a) * R * 0.9, y: rnd(0.3, 1.5), z: S.z + Math.sin(a) * R * 0.9 }, i % 2 ? VI : RD, 0.3); }
      shakeCam(1.4, 0.9, S.x, S.z); smokePuff(S.x, S.z, '#3a1030', qn(12));
      for (const q of near) { critBlast(q, [RD, VI, WH], 1.2); impact(q, RD, 1.4); }
      later(() => dissipate(S.x, S.z, [RD, VI, PK], { r: R * 0.5, n: 26 }), 500);
    }
  }, { onEnd: () => { scene.remove(mm); mm.material.dispose(); if (rib) { rib.dispose(); rib2.dispose(); } } });
}
// ---------------------------------------------------------------- 3. EJDER RUHU HÜCUMU
const DRG = [new THREE.Color('#ff5fb8'), new THREE.Color('#9b5cff'), new THREE.Color('#e4eaff')];
function ejderRuhu(sk, ctx, f, face, follow, T) {
  const PK = '#ff5fb8', VI = '#9b5cff', SV = '#e4eaff', caster = ctx.caster, cp0 = follow || f, st = { x: cp0.x, z: cp0.z };
  const dx = Math.sin(face), dz = Math.cos(face), DIST = sk.dist || 9, S = { x: st.x + dx * DIST, z: st.z + dz * DIST }, near = T.slice(0, 7), R = sk.radius || 4.5;
  magicCircle(st.x, st.z, 3.2, PK, 1.6, { follow, spin: 4, alpha: 0.9 }); magicCircle(st.x, st.z, 2.2, VI, 1.4, { follow, spin: -7, alpha: 0.9 }); magicCircle(st.x - dx * 2, st.z - dz * 2, 3.4, SV, 1.0, { spin: 3, alpha: 0.6 });
  charge(follow, null, PK, 0.5, qn(30)); flash(st.x, 1.3, st.z, PK, 80, 0.7);
  // Ejder: eklemli yarı saydam gövde, kafa, boynuz, kanat. Yol H(t) analitik; gövde parçaları zaman gecikmesiyle aynı yolu izler.
  const NS = FXQ > 0.55 ? 16 : 10, lag = 0.058, SC = 1.9;
  const head = (t) => {   // kafa konumu
    const tt = Math.min(t, 1.1);
    if (tt < 0.6) { const u = Math.max(0, tt) / 0.6, a = (1 - u) * 5.2; return { x: st.x - dx * (1.8 - 2.2 * u) + Math.cos(a) * 1.8 * (1 - u) * -dz * 0 + (-dz) * Math.sin(a) * 1.6 * (1 - u), y: 0.8 + 3.6 * Math.sin(u * Math.PI / 2) + 0.8 * Math.sin(a), z: st.z - dz * (1.8 - 2.2 * u) + dx * Math.sin(a) * 1.6 * (1 - u) }; }
    const u = (tt - 0.6) / 0.5, e = u * u * (3 - 2 * u), dive = u * u;
    return { x: st.x + dx * (0.4 + (DIST - 0.4) * e), y: 4.4 * (1 - dive) + 1.3 * dive + 0.4 * Math.sin(u * 9) * (1 - u), z: st.z + dz * (0.4 + (DIST - 0.4) * e) };
  };
  const root = new THREE.Group(); scene.add(root);
  const mats = DRG.map((c) => new THREE.MeshBasicMaterial({ color: c, ...add(), opacity: 0.1 })), core = new THREE.MeshBasicMaterial({ color: '#ffffff', ...add(), opacity: 0.07 });
  const sGeo = new THREE.SphereGeometry(1, 12, 9), spGeo = new THREE.ConeGeometry(0.22, 0.9, 5), hGeo = new THREE.ConeGeometry(0.55, 1.6, 8), eyeGeo = new THREE.SphereGeometry(0.14, 6, 6);
  for (const g of [sGeo, spGeo, hGeo, eyeGeo]) g.userData = { shared: true };
  const segs = [];
  for (let i = 0; i < NS; i++) {
    const g = new THREE.Group(), u = i / (NS - 1), r = (0.62 - 0.46 * u) * SC, mat = mats[u < 0.4 ? 0 : u < 0.75 ? 1 : 2];
    const b = new THREE.Mesh(sGeo, mat); b.scale.set(r, r * 0.9, r * 1.35); const c = new THREE.Mesh(sGeo, core); c.scale.set(r * 0.5, r * 0.45, r * 0.9);
    const sp = new THREE.Mesh(spGeo, mats[2]); sp.position.y = r * 0.85; sp.scale.setScalar(r * 1.2); g.add(b, c, sp); root.add(g); segs.push({ g, r });
  }
  const H = new THREE.Group(); {
    const skull = new THREE.Mesh(sGeo, mats[0]); skull.scale.set(0.75 * SC, 0.6 * SC, 0.9 * SC);
    const snout = new THREE.Mesh(hGeo, mats[1]); snout.rotation.x = Math.PI / 2; snout.position.z = 1.15 * SC; snout.scale.set(SC * 0.9, SC, SC * 0.9);
    const jaw = new THREE.Mesh(hGeo, mats[0]); jaw.rotation.x = Math.PI / 2 + 0.28; jaw.position.set(0, -0.35 * SC, 0.95 * SC); jaw.scale.set(SC * 0.7, SC * 0.8, SC * 0.6);
    H.add(skull, snout, jaw);
    for (const s of [1, -1]) { const hn = new THREE.Mesh(hGeo, mats[2]); hn.scale.set(0.3 * SC, 1.0 * SC, 0.3 * SC); hn.position.set(s * 0.5 * SC, 0.6 * SC, -0.4 * SC); hn.rotation.set(-0.9, 0, -s * 0.5); const ey = new THREE.Mesh(eyeGeo, core); ey.position.set(s * 0.42 * SC, 0.2 * SC, 0.62 * SC); ey.scale.setScalar(SC * 1.3); H.add(hn, ey); }
    root.add(H);
  }
  const wGeo = (() => { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(3.6, 1.6); sh.lineTo(3.0, 0.2); sh.lineTo(3.8, -0.8); sh.lineTo(2.2, -0.9); sh.lineTo(1.6, -2.0); sh.lineTo(0.6, -0.8); sh.closePath(); const g = new THREE.ShapeGeometry(sh); g.userData = { shared: true }; return g; })();
  const wings = [1, -1].map((s) => { const w = new THREE.Mesh(wGeo, mats[1]); w.scale.set(s * SC, SC, SC); root.add(w); return { w, s }; });
  const rib = makeRibbon(PK, SV, qn(24) + 6, 0.4), rib2 = makeRibbon(VI, PK, qn(18) + 6, 0.6);
  const hp = new THREE.Vector3(), hq = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), m4 = new THREE.Matrix4(), gy0 = groundFn(st.x, st.z);
  let crashed = false, fade = 1;
  addFx(null, 2.6, (k, dt, e) => {
    const t = e.t, gy = gy0;
    const grow = c01((t + 0.05) / 0.3), diss = crashed ? c01((t - 1.1) / 0.5) : 0;
    root.visible = diss < 1;
    const P = (tt) => { const p = head(tt); return hp.set(p.x, gy + p.y, p.z); };
    P(Math.min(t, 1.1)); const h0 = hp.clone(); P(Math.min(t, 1.1) - 0.03); const dir = h0.clone().sub(hp); if (dir.lengthSq() < 1e-6) dir.set(dx, 0, dz); dir.normalize();
    H.position.copy(h0); m4.lookAt(new THREE.Vector3(0, 0, 0), dir, up); H.quaternion.setFromRotationMatrix(m4); H.scale.setScalar(grow * (1 + diss * 1.2));
    for (let i = 0; i < NS; i++) {
      const tt = Math.min(t, 1.1) - (i + 1) * lag, p = P(tt).clone(), q = P(tt - 0.03), d2 = p.clone().sub(q);
      const w = Math.sin(t * 8 - i * 0.7) * 0.35 * (i / NS); p.x += -dz * w; p.z += dx * w; if (d2.lengthSq() < 1e-6) d2.copy(dir);
      const s = segs[i]; s.g.position.copy(p); m4.lookAt(new THREE.Vector3(0, 0, 0), d2.normalize(), up); s.g.quaternion.setFromRotationMatrix(m4); s.g.scale.setScalar(grow * (1 + diss * 1.4));
    }
    const sg = segs[3].g;
    wings.forEach(({ w, s }) => { w.position.copy(sg.position).y += 0.5; w.rotation.set(0, Math.atan2(dx, dz) + (s > 0 ? -Math.PI / 2 : Math.PI / 2) * 1, 0); w.rotation.z = s * (0.5 + 0.5 * Math.sin(t * 9)); w.scale.set(s * SC * grow, SC * grow, SC * grow); });
    const fo = (1 - diss), oc = fo * (0.1 + 0.03 * Math.sin(t * 20));
    mats.forEach((m) => (m.opacity = oc)); core.opacity = 0.07 * fo;
    if (t > 0.3 && t < 1.15) { rib.push({ x: h0.x, y: h0.y - 0.6, z: h0.z }, { x: h0.x, y: h0.y + 0.6, z: h0.z }, null); rib2.push({ x: h0.x - dz * 1.2, y: h0.y, z: h0.z + dx * 1.2 }, { x: h0.x + dz * 1.2, y: h0.y, z: h0.z - dx * 1.2 }, null); }
    rib.update(dt); rib2.update(dt);
    if (t < 1.2 && Math.random() < 0.9 * FXQ) for (let j = 0; j < 2; j++) { const sgm = segs[(Math.random() * NS) | 0].g.position; emit(sgm.x + rnd(-0.5, 0.5), sgm.y - gy + rnd(-0.4, 0.6), sgm.z + rnd(-0.5, 0.5), { vy: rnd(0, 1.2), color: [PK, VI, SV][j % 3], size: rnd(0.16, 0.32), life: rnd(0.5, 0.9), drag: 1.5 }); }
    if (t > 0.6 && t < 1.1) { const cx = h0.x, cz = h0.z; if (Math.random() < 0.7 * FXQ) shockwave(cx, cz, 1.4, PK, 0.3); }
    if (!crashed && t >= 1.1) {   // çarpma: devasa patlama
      crashed = true;
      blastDome(S.x, S.z, R * 1.3, PK); groundSlam(S.x, S.z, VI, R * 1.1, 1.6);
      [0.5, 0.85, 1.2].forEach((m2, i) => later(() => shockwave(S.x, S.z, R * m2 * 1.4, [PK, SV, VI][i], 0.8), i * 80));
      magicCircle(S.x, S.z, R * 1.2, SV, 1.1, { spin: 3, alpha: 0.9 }); magicCircle(S.x, S.z, R * 0.8, PK, 1.0, { spin: -5, alpha: 0.9 });
      flash(S.x, 2, S.z, '#ffffff', 200, 0.6); flash(S.x, 1.2, S.z, PK, 160, 1.0); flash(S.x, 2.5, S.z, VI, 100, 0.9);
      burst(S.x, 1, S.z, [PK, VI, SV, '#ffffff'], qn(110), 16, { size: 0.34, life: 1.0, up: 4, gravity: 5 });
      fissure(S.x, S.z, face, R * 1.2, VI, { n: 9, spread: 3.14, dur: 2.0, w: 0.28 }); spikes(S.x, S.z, PK, qn(10), R * 0.8, { rock: '#d8d0ee', glow: 0.9, h: 1.4, dur: 1.0 });
      for (let i = 0; i < qn(8); i++) { const a = Math.random() * 6.283; lightning({ x: S.x, y: 0.4, z: S.z }, { x: S.x + Math.cos(a) * R, y: rnd(0.3, 2), z: S.z + Math.sin(a) * R }, [PK, VI, SV][i % 3], 0.3); }
      pillar(S.x, S.z, PK, 9, 0.9, { r: 1.4 }); shakeCam(1.3, 0.8, S.x, S.z); smokePuff(S.x, S.z, '#503060', qn(10));
      for (const q of near) { critBlast(q, [PK, VI, SV], 1.2); impact(q, PK, 1.4); }
      later(() => dissipate(S.x, S.z, [PK, VI, SV], { r: R * 0.6, n: 30 }), 350);
    }
  }, { onEnd: () => { scene.remove(root); mats.forEach((m) => m.dispose()); core.dispose(); rib.dispose(); rib2.dispose(); } });
}
// ---------------------------------------------------------------- 4. GÖKSEL İNFAZ
let _blade = null;
function celestialBlade() {
  if (_blade) return _blade;
  const sh = new THREE.Shape(); sh.moveTo(-0.09, 0); sh.lineTo(0.09, 0); sh.lineTo(0.11, 1.15); sh.lineTo(0, 1.7); sh.lineTo(-0.11, 1.15); sh.closePath();
  const g = new THREE.ShapeGeometry(sh); const gd = new THREE.Shape(); gd.moveTo(-0.3, -0.02); gd.lineTo(0.3, -0.02); gd.lineTo(0.2, 0.1); gd.lineTo(-0.2, 0.1); gd.closePath();
  const g2 = new THREE.ShapeGeometry(gd), pa = g.attributes.position.array, pb = g2.attributes.position.array;
  const geo = new THREE.BufferGeometry(); const pos = new Float32Array(pa.length + pb.length); pos.set(pa); pos.set(pb, pa.length);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const ia = g.index.array, ib = g2.index.array, n = pa.length / 3, idx = new Uint16Array(ia.length + ib.length);
  idx.set(ia); for (let i = 0; i < ib.length; i++) idx[ia.length + i] = ib[i] + n; geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.userData = { shared: true };
  return (_blade = geo);
}
function goksellInfaz(sk, ctx, f, face, follow, T) {
  const CY = '#7fd8ff', WH = '#ffffff', GD = '#ffe9a0', VI = '#b890ff', R = sk.radius, caster = ctx.caster, cp = follow || f, near = T.slice(0, 7);
  const dx = Math.sin(face), dz = Math.cos(face), S = { x: cp.x + dx * (sk.ahead || 5), z: cp.z + dz * (sk.ahead || 5) };
  magicCircle(cp.x, cp.z, 3.6, CY, 2.6, { follow, spin: 2, alpha: 0.8 }); magicCircle(cp.x, cp.z, 2.5, WH, 2.6, { follow, spin: -5, alpha: 0.9 }); magicCircle(cp.x, cp.z, 1.5, GD, 2.4, { follow, spin: 9, alpha: 0.8 });
  charge(follow, null, CY, 0.5, qn(28)); flash(cp.x, 1.3, cp.z, CY, 80, 0.8); shockwave(cp.x, cp.z, 3.6, CY, 0.6);
  const N = FXQ > 0.55 ? 120 : 48, geo = celestialBlade(), mat = new THREE.MeshBasicMaterial({ color: '#ffffff', ...add(), opacity: 0.95 });
  const im = new THREE.InstancedMesh(geo, mat, N); im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(im);
  const cols = [CY, WH, GD, VI].map((c) => new THREE.Color(tc(c))), sw = [];
  for (let i = 0; i < N; i++) {
    const a = Math.random() * 6.283, ring = 1.8 + Math.random() * 3.2, h = 1.2 + Math.random() * 5.0;
    const ta = Math.random() * 6.283, tr = Math.sqrt(Math.random()) * R * 0.8;
    sw.push({ a, ring, h, appear: 0.3 + Math.random() * 1.0, launch: 1.55 + (i / N) * 0.75 + Math.random() * 0.1, tx: S.x + Math.cos(ta) * tr, tz: S.z + Math.sin(ta) * tr, state: 0, px: 0, py: 0, pz: 0, vx: 0, vy: 0, vz: 0, hitT: 0 });
    im.setColorAt(i, cols[i % 4]);
  }
  im.instanceColor.needsUpdate = true;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), sc = new THREE.Vector3(), dirv = new THREE.Vector3(), pv = new THREE.Vector3(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const rib = (caster && caster.wMesh) ? makeRibbon(CY, WH, qn(20) + 6, 0.35) : null;
  const A = new THREE.Vector3(), B = new THREE.Vector3(); let boom = false, impacts = 0;
  addFx(null, 3.3, (k, dt, e) => {
    const t = e.t, c = follow || f, gy = groundFn(c.x, c.z), hy = gy + exY(t);
    for (let i = 0; i < N; i++) {
      const s = sw[i];
      if (s.state === 0) {   // karakterin çevresinde süzülen yörünge
        if (t < s.appear) { im.setMatrixAt(i, zero); continue; }
        const u = c01((t - s.appear) / 0.35), th = s.a + t * 0.9 + s.ring * 0.1;
        s.px = c.x + Math.cos(th) * s.ring; s.pz = c.z + Math.sin(th) * s.ring; s.py = hy + s.h * 0.55 + Math.sin(t * 2 + s.a) * 0.3 + 0.8;
        dirv.set(Math.cos(th), 0.5, Math.sin(th)).normalize(); sc.setScalar(u * 1.1);
        if (t >= s.launch) { s.state = 1; v.set(s.tx - s.px, gy + 0.2 - s.py, s.tz - s.pz); const L = v.length(); v.normalize().multiplyScalar(44); s.vx = v.x; s.vy = v.y; s.vz = v.z; s.t0 = L / 44; s.age = 0; }
      } else if (s.state === 1) {   // hedefe fırlama
        s.px += s.vx * dt; s.py += s.vy * dt; s.pz += s.vz * dt; s.age += dt; dirv.set(s.vx, s.vy, s.vz).normalize(); sc.set(1, 1.6, 1);
        if (Math.random() < 0.25 * FXQ) emit(s.px, s.py - gy, s.pz, { color: i % 2 ? CY : WH, size: rnd(0.18, 0.3), life: 0.35, drag: 3 });
        if (s.age >= s.t0) { s.state = 2; s.hitT = 0; impacts++; if (impacts % (FXQ > 0.55 ? 3 : 2) === 0) { burst(s.px, 0.4, s.pz, [CY, WH, GD], qn(8), 6, { size: 0.22, life: 0.4 }); shockwave(s.px, s.pz, 1.2, CY, 0.3); } }
      } else if (s.state === 2) {   // zemine saplanır, söner
        s.hitT += dt; dirv.set(0, -1, 0); sc.setScalar(Math.max(0, 1 - Math.max(0, s.hitT - 0.5) / 0.35)); if (s.hitT > 0.85) { s.state = 3; }
      } else { im.setMatrixAt(i, zero); continue; }
      q.setFromUnitVectors(up, dirv); m4.compose(pv.set(s.px, s.py, s.pz), q, sc); im.setMatrixAt(i, m4);
    }
    im.instanceMatrix.needsUpdate = true;
    if (rib && caster.wMesh.parent) { tipPos(caster.wMesh, 0, A); tipPos(caster.wMesh, 1.4, B); if (t > 1.45 && t < 2.1) rib.push(A.clone(), B.clone(), null); rib.update(dt); }
    if (t > 0.2 && t < 2.3 && Math.random() < 0.9 * FXQ) { const a = Math.random() * 6.283, r = rnd(1, 2.6); emit(c.x + Math.cos(a) * r, 0.1, c.z + Math.sin(a) * r, { vy: rnd(2, 5), color: Math.random() < 0.5 ? CY : WH, size: rnd(0.16, 0.3), life: rnd(0.7, 1.2), drag: 1 }); }
    if (t > 1.45 && t < 1.6 && Math.random() < 0.6) { flash(c.x + dx, hy + 1.5, c.z + dz, WH, 60, 0.3); }
    if (!boom && t >= 2.5) {   // dev dikey enerji patlaması + zemin şok dalgası
      boom = true;
      holyPillar(S.x, S.z, 2.6, 46, 1.5, CY, null); pillar(S.x, S.z, WH, 22, 1.2, { r: 1.6 }); pillar(S.x, S.z, GD, 14, 1.0, { r: 2.4 });
      blastDome(S.x, S.z, R, CY); groundSlam(S.x, S.z, CY, R * 0.9, 1.6);
      [0.4, 0.7, 1.0].forEach((m2, i) => later(() => shockwave(S.x, S.z, R * m2 * 1.3, [WH, CY, GD][i], 0.9), i * 90));
      magicCircle(S.x, S.z, R * 1.1, WH, 1.2, { spin: 2, alpha: 1 }); magicCircle(S.x, S.z, R * 0.7, GD, 1.2, { spin: -4, alpha: 0.9 });
      flash(S.x, 3, S.z, '#ffffff', 230, 0.8); flash(S.x, 1.2, S.z, CY, 160, 1.1);
      burst(S.x, 0.8, S.z, [CY, WH, GD, VI], qn(120), 17, { size: 0.34, life: 1.1, up: 5, gravity: 5 });
      fissure(S.x, S.z, face, R * 1.1, CY, { n: 10, spread: 3.14, dur: 2.0, w: 0.28 }); spikes(S.x, S.z, CY, qn(10), R * 0.8, { rock: '#d8eefc', glow: 1.0, h: 1.5, dur: 1.0 });
      for (let i = 0; i < qn(9); i++) { const a = Math.random() * 6.283; lightning({ x: S.x, y: 0.4, z: S.z }, { x: S.x + Math.cos(a) * R, y: rnd(0.3, 2), z: S.z + Math.sin(a) * R }, i % 2 ? CY : WH, 0.3); }
      shakeCam(1.6, 1.1, S.x, S.z);
      for (const q2 of near) { critBlast(q2, [CY, WH, GD], 1.3); impact(q2, CY, 1.5); }
      later(() => dissipate(S.x, S.z, [CY, WH, GD], { r: R * 0.6, n: 30 }), 400);
    }
  }, { onEnd: () => { scene.remove(im); mat.dispose(); im.dispose(); if (rib) rib.dispose(); } });
}
function skillBody(sk0, ctx, tier) {
  const K = tier ? MASTERY[tier].k : 1;
  const sk = { ...sk0, radius: (sk0.radius || 3) * K };
  const c = tc(sk.color || '#ffffff');
  const f = ctx.from, face = ctx.facing || 0, T = ctx.targets || [];
  const follow = ctx.caster ? ctx.caster.group.position : null;
  const fwd = (d) => ({ x: f.x + Math.sin(face) * d, z: f.z + Math.cos(face) * d });
  const hand = { x: f.x + Math.sin(face) * 0.6, y: 1.3, z: f.z + Math.cos(face) * 0.6 };
  const Q = 1 + Math.min(20, ctx.lv || 1) / 20;      // seviye arttıkça efekt büyür
  masteryFx(tier, f, follow, c, sk.radius);
  try { bladeAnim(sk, c, f, face, follow, T, K, ctx.caster); } catch (e) { /* animasyon hata verirse beceri yine de çalışır */ }
  if (!/^(d_firtina|f_(dans|ay|ejder|idam)|d_(yer|uclu|diz)|g_(girdap|orkide|infaz|hukum)|r_(diken|kirbac|gul|bahce))$/.test(sk.key)) try { styleLayer(sk, c, f, follow, T, K); } catch (e) { /* süs katmanı hata verirse beceri yine de çalışır */ }
  if (!/^(d_firtina|f_(dans|ay|ejder|idam)|d_(yer|uclu|diz)|g_(girdap|orkide|infaz|hukum)|r_(diken|kirbac|gul|bahce))$/.test(sk.key)) try { packLayer(sk, c, f, face, follow, T, K); } catch (e) { console.warn('paket efekti', sk.key, e); }
  if (!/^(d_firtina|f_(dans|ay|ejder|idam)|d_(yer|uclu|diz)|g_(girdap|orkide|infaz|hukum)|r_(diken|kirbac|gul|bahce))$/.test(sk.key)) try { sheetLayer(sk, c, f, face, follow, T, K); } catch (e) { console.warn('sprite efekti', sk.key, e); }
  try { signature(sk, ctx, K, tier); } catch (e) { console.warn('imza efekti', sk.key, e); }
  switch (HOLY.has(sk.key) ? '_holy' : sk.key) {
    case '_holy': break;      // Büyücü: eski kara büyü yerine signature() altın-mavi-beyaz yıldırım çizer
    // ----- savaşçı -----
    case 's_ucluk': {  // üç hilal kesik arka arkaya, sonda önde yer yarığı
      // imza: ileri uçan üç hilal dalga
      [0, 1, 2].forEach((i) => later(() => { crescentWave(f.x, f.z, face + (i - 1) * 0.18, i === 2 ? '#ffd23f' : c, { tilt: [0.5, -0.5, 0][i], r: 1.5 + i * 0.25, dist: sk.radius * 2.2 }); flash(f.x, 1.5, f.z, c, 30, 0.3); }, 120 + i * 110));
      charge(follow, hand, c, 0.2, 14);
      for (let i = 0; i < 3; i++) later(() => {
        const p = fwd(1.2 + i * 0.6);
        slashArc(f.x, 1.0 + i * 0.2, f.z, face, sk.radius * (0.75 + i * 0.1), i === 2 ? tc('#ffd23f') : c, 0.34, { tilt: [0.6, -0.6, 0][i], sweep: 2.2, len: 2.3 });
        burst(p.x, 1.1, p.z, [c, '#ffffff'], 14, 6, { size: 0.24, life: 0.35 });
      }, i * 110);
      later(() => {
        for (let i = 1; i <= 5; i++) { const p = fwd(i * sk.radius / 5); later(() => { burst(p.x, 0.2, p.z, ['#8a7a66', c], 8, 4, { up: 3, size: 0.3, life: 0.5, gravity: 10 }); shockwave(p.x, p.z, 1.2, c, 0.3); }, i * 30); }
        for (const t of T) impact(t, c);
      }, 330);
      break;
    }
    case 's_firtina':  // kılıç fırtınası: karakteri saran dönen altın yaylar
      // imza: karakteri saran altın hortum
      if (follow) tornado(follow, c, 1.0, sk.radius * 0.55, 4.5);
      flash(f.x, 2, f.z, c, 45, 0.8);
      if (follow) { whirl(follow, c, 1.0, sk.radius * 0.8); magicCircle(f.x, f.z, sk.radius, c, 1.1, { follow, spin: 6 }); }
      shockwave(f.x, f.z, sk.radius, c, 0.6);
      later(() => shockwave(f.x, f.z, sk.radius * 1.15, '#fff1b8', 0.5), 350);
      later(() => { for (const t of T) impact(t, c, 0.8); }, 250);
      later(() => { const e = follow || f; burst(e.x, 1, e.z, [c, '#ffd23f', '#ffffff'], 40, 9, { flat: true, size: 0.3, life: 0.5 }); }, 900);
      later(() => { const e = follow || f; groundSlam(e.x, e.z, c, sk.radius * 0.9, 1.2); }, 820);
      break;
    case 's_hamle': {  // hamle: hız izi, art arda iz yayları, varışta yer sarsıntısı ve taş parçaları
      // imza: varışta yerden fışkıran kaya dikenleri
      later(() => { const e = follow || f; spikes(e.x, e.z, c, 10, sk.radius * 0.9); flash(e.x, 1.5, e.z, c, 45, 0.4); }, 150);
      const s = { x: f.x, z: f.z };
      charge(null, { x: s.x, y: 1.0, z: s.z }, c, 0.15, 10);
      for (let i = 0; i < 18; i++) emit(s.x + rnd(-0.4, 0.4), rnd(0.2, 1.2), s.z + rnd(-0.4, 0.4), { vx: rnd(-1, 1), vy: rnd(0, 1), vz: rnd(-1, 1), color: '#c9b48a', size: 0.5, life: 0.7, drag: 2, grow: 1.5, alpha: 0.6 });
      repeat(5, 0.03, () => { if (follow) { trail(s, follow, c, 10); slashArc(follow.x, 1.0, follow.z, face, 1.3, c, 0.25, { sweep: 0, len: 1.6, tilt: Math.PI / 2 }); } });
      later(() => {
        const e = follow || s;
        trail(s, e, '#c9b48a', 30);
        shockwave(e.x, e.z, sk.radius * 1.4, c, 0.55); shockwave(e.x, e.z, sk.radius * 0.8, '#ffffff', 0.35);
        burst(e.x, 0.4, e.z, [c, '#ffd23f'], 30, 8, { flat: true, size: 0.32, life: 0.5 });
        burst(e.x, 0.3, e.z, ['#6b5a44', '#8a7a66'], 24, 7, { up: 4, size: 0.35, life: 0.8, gravity: 14 });
        slashArc(e.x, 1.2, e.z, face, 2.2, c, 0.35, { tilt: 1.3, sweep: 2.4, len: 2.0 });
        for (const t of T) impact(t, c);
      }, 140);
      break;
    }
    case 's_ofke':    // Öfke: kan kırmızısı kubbe, yerden yükselen kor, toplanan enerji
      if (follow) dome(follow, '#ff3a1a', 2.2, 1.9);
      charge(follow, null, '#ff3a1a', 1.0);
      if (follow) { later(() => burst(follow.x, 1.1, follow.z, ['#ff3a1a', '#ffb02e'], 40, 7, { size: 0.26, life: 0.6 }), 1000); orbit(follow, '#ff5a2a', 1.7, 6, 1.0, 1.6); }
      magicCircle(f.x, f.z, 2.6, '#ff3a1a', 2.0, { follow });
      break;
    case 's_demir':    // demir beden: rün halkaları, dönen çelik kıymıklar, kalkan küresi
      // imza: çelik altıgen kalkan kubbesi
      if (follow) dome(follow, '#dfe6ee', 1.6, 1.45);
      flash(f.x, 2, f.z, '#dfe6ee', 35, 0.6);
      charge(follow, null, c, 0.3);
      if (follow) {
        bubble(follow, c, 1.6);
        later(() => groundSlam(follow.x, follow.z, '#dfe6ee', 2.2, 0.7), 380);
        runeRings(follow, c, 1.5); orbit(follow, c, 1.6, 6, 1.05, 1.1);
        later(() => burst(follow.x, 1.2, follow.z, [c, '#ffffff'], 36, 6, { size: 0.24, life: 0.5 }), 300);
      }
      magicCircle(f.x, f.z, 2.2, c, 1.6, { follow });
      break;
    // ----- ninja -----
    case 'n_golge':    // gölge darbesi: arkasında duman, hedefte mor çarpı kesik
      // imza: hedefin dört yanından aynı anda kesen gölge yayları
      for (const t of T) {
        for (let i = 0; i < 4; i++) later(() => { const a = face + i * Math.PI / 2; slashArc(t.x, 1.2, t.z, a, 1.9, i % 2 ? c : '#3a2a5a', 0.28, { tilt: (i % 2 ? 1 : -1) * 1.1, sweep: 1.9, len: 2.0 }); }, 60 + i * 55);
        later(() => { shockwave(t.x, t.z, 2.4, '#2a1f40', 0.45); flash(t.x, 1.5, t.z, c, 40, 0.35); }, 260);
      }
      burst(f.x, 1, f.z, ['#2a1f40', c], 22, 2.5, { size: 0.7, life: 0.7, grow: 1.5, drag: 3 });
      smokePuff(f.x, f.z);
      for (const t of T) {
        later(() => smokePuff(t.x, t.z, '#2a1f40', 16), 120);
        trail(f, t, c, 16);
        slashArc(t.x, 1.1, t.z, face + 0.8, 1.5, c, 0.3, { tilt: 0.9, sweep: 1.6, len: 1.8 });
        later(() => slashArc(t.x, 1.1, t.z, face - 0.8, 1.5, c, 0.3, { tilt: -0.9, sweep: -1.6, len: 1.8 }), 90);
        later(() => { impact(t, c, 1.1); burst(t.x, 1, t.z, ['#3a2a5a', c], 24, 3, { size: 0.6, life: 0.7, grow: 1.5, drag: 3 }); }, 180);
      }
      break;
    case 'n_zehir':    // zehirli hançer: dönen yeşil hançer, zehir bulutu, damlayan zehir
      // imza: hedefte kabaran zehir kabarcıkları
      for (const t of T) later(() => { repeat(14, 0.06, () => emit(t.x + rnd(-0.9, 0.9), rnd(0.1, 0.5), t.z + rnd(-0.9, 0.9), { vy: rnd(0.6, 1.4), color: Math.random() < 0.5 ? c : '#2e8b3a', size: rnd(0.25, 0.45), life: 0.9, grow: 1.2, drag: 0.5 })); flash(t.x, 1.2, t.z, c, 30, 0.4); }, 320);
      charge(follow, hand, c, 0.2, 12);
      for (const t of T) projectile(hand, { x: t.x, y: 1.1, z: t.z }, c, { speed: 26, r: 0.13, arc: 0.6, trail: 5, onHit: (p) => {
        impact(t, c);
        burst(p.x, p.y, p.z, [c, '#2e8b3a'], 26, 2.5, { size: 0.55, life: 1.1, grow: 1.6, drag: 2.5 });
        repeat(14, 0.08, () => emit(p.x + rnd(-0.5, 0.5), 2.2, p.z + rnd(-0.5, 0.5), { vy: -3, color: c, size: 0.16, life: 0.6, gravity: 4 }));
        magicCircle(p.x, p.z, 1.4, c, 1.0, { spin: 2, alpha: 0.6 });
      } });
      break;
    case 'n_yagmur':   // hançer yağmuru: gökten inen gümüş hançerler
      flash(f.x, 4, f.z, c, 35, 0.9);
      magicCircle(f.x, f.z, sk.radius * 0.6, '#ffffff', 1.0, { y: 6, spin: 4, alpha: 0.7 });
      if (follow) { slashArc(f.x, 1.2, f.z, face, 1.8, c, 0.35, { sweep: 0, spinRate: 14, len: 2.6, follow }); }
      shockwave(f.x, f.z, sk.radius, c, 0.4);
      magicCircle(f.x, f.z, sk.radius, c, 1.1, { spin: -2.5, alpha: 0.6 });
      repeat(22, 0.04, () => {
        const a = Math.random() * Math.PI * 2, r = sk.radius * Math.sqrt(Math.random());
        const tx = f.x + Math.cos(a) * r, tz = f.z + Math.sin(a) * r;
        projectile({ x: tx + 1.5, y: 9, z: tz - 1 }, { x: tx, y: 0.2, z: tz }, c, { speed: 40, r: 0.09, trail: 2, trailLife: 0.2, onHit: (p) => { burst(p.x, 0.25, p.z, ['#ffffff', c], 6, 4, { size: 0.15, life: 0.3, gravity: 8 }); shockwave(p.x, p.z, 0.8, c, 0.25); } });
      });
      break;
    case 'n_adim':     // kaçış adımı / hafif adım: rüzgâr sarmalı, ayakta dönen rüzgâr yayları, uçuşan yapraklar
      smokePuff(f.x, f.z, '#2a2f3a', 18);
      // fallthrough
    case 'o_hafif':
      // imza: ayakta dönen yeşil rüzgâr hortumu
      if (follow) tornado(follow, c, 0.9, 1.1, 2.6);
      flash(f.x, 1.5, f.z, c, 25, 0.5);
      if (follow) {
        magicCircle(f.x, f.z, 1.8, c, 1.2, { follow, spin: 5 });
        runeRings(follow, c, 1.1, 1.2);
        for (let i = 0; i < 2; i++) slashArc(follow.x, 0.3 + i * 0.5, follow.z, i * 3, 1.1, c, 0.9, { sweep: 0, spinRate: 16 + i * 6, len: 2.4, follow });
        repeat(30, 0.03, (i) => { const a = i * 0.7; emit(follow.x + Math.cos(a) * 0.8, 0.1 + i * 0.07, follow.z + Math.sin(a) * 0.8, { vx: -Math.sin(a) * 2, vy: 1.5, vz: Math.cos(a) * 2, color: c, size: 0.28, life: 0.7, drag: 1 }); });
        later(() => burst(follow.x, 1.0, follow.z, [c, '#c8f7c8', '#ffffff'], 30, 5, { up: 1.5, size: 0.22, life: 0.9, gravity: -0.5, drag: 1.2 }), 250);
      }
      break;
    // ----- sura -----
    case 'u_kara':     // karanlık kılıç: kara-mor alevler, dönen kara küreler
      // imza: karakterin çevresinde çatırdayan mor şimşekler
      if (follow) repeat(9, 0.11, () => { const a = Math.random() * Math.PI * 2, b = a + rnd(0.8, 2.2); lightning({ x: follow.x + Math.cos(a) * 1.2, y: rnd(0.6, 2.2), z: follow.z + Math.sin(a) * 1.2 }, { x: follow.x + Math.cos(b) * 1.2, y: rnd(0.6, 2.2), z: follow.z + Math.sin(b) * 1.2 }, '#d07bff', 0.18); });
      flash(f.x, 1.8, f.z, c, 40, 1.0);
      charge(follow, null, c, 0.3);
      if (follow) {
        magicCircle(f.x, f.z, 2.6, '#2a0f3a', 1.5, { follow, spin: -2, alpha: 0.9 });
        later(() => spikes(follow.x, follow.z, c, 8, 1.6, { rock: '#1e1626', glow: 0.9, h: 0.9, dur: 1.1 }), 200);
        runeRings(follow, c, 1.4);
        orbit(follow, '#d07bff', 1.5, 5, 1.0, 1.3);
        repeat(24, 0.04, () => flames(follow.x, follow.z, [c, '#2a0f3a', '#d07bff'], 4, { r: 0.6, power: 0.9 }));
      }
      break;
    case 'u_emme':     // ruh emme: hedefte kara girdap, ruh küreleri sana akar, sende yutma ışığı
      for (const t of T) { tornado({ x: t.x, z: t.z }, '#3a1a5a', 0.8, 1.2, 2.4); flash(t.x, 1.4, t.z, c, 35, 0.6); }
      for (const t of T) {
        impact(t, c);
        magicCircle(t.x, t.z, 1.6, c, 1.0, { spin: -6, alpha: 0.8 });
        repeat(14, 0.04, () => { const a = Math.random() * Math.PI * 2, r = rnd(1, 1.6); emit(t.x + Math.cos(a) * r, rnd(0.4, 1.8), t.z + Math.sin(a) * r, { vx: -Math.cos(a) * 3 - Math.sin(a) * 3, vy: 0, vz: -Math.sin(a) * 3 + Math.cos(a) * 3, color: c, size: 0.24, life: 0.35, drag: 1 }); });
        for (let i = 0; i < 5; i++) later(() => projectile({ x: t.x, y: 1.2, z: t.z }, { x: (follow || f).x, y: 1.2, z: (follow || f).z }, c, { speed: 13, r: 0.15, arc: 1.4, onHit: (p) => burst(p.x, p.y, p.z, [c, '#ffffff'], 6, 2, { size: 0.2, life: 0.3 }) }), i * 90);
      }
      later(() => { const e = follow || f; burst(e.x, 1.2, e.z, [c, '#ffffff', '#d07bff'], 30, 4, { size: 0.25, life: 0.5 }); shockwave(e.x, e.z, 1.8, c, 0.4); }, 520);
      break;
    case 'u_alev':     // kara alev: halka halinde yerden fışkıran alevler
      // imza: halka halinde yerden çıkan kara kristaller
      later(() => { spikes(f.x, f.z, c, 14, sk.radius * 0.75, { rock: '#1e1626', glow: 0.9, h: 1.3, dur: 1.3 }); flash(f.x, 1.5, f.z, c, 50, 0.7); }, 520);
      later(() => groundSlam(f.x, f.z, c, sk.radius * 0.8, 1.0), 480);
      charge(follow, null, c, 0.25);
      shockwave(f.x, f.z, sk.radius, c, 0.7);
      magicCircle(f.x, f.z, sk.radius, c, 1.2, { spin: 3 });
      repeat(14, 0.05, (i) => {
        const a = i / 14 * Math.PI * 2, r = sk.radius * 0.65;
        flames(f.x + Math.cos(a) * r, f.z + Math.sin(a) * r, [c, '#d07bff', '#1a0a24'], 14, { r: 0.5, power: 1.3, size: 1.2 });
      });
      later(() => { for (const t of T) { impact(t, c); flames(t.x, t.z, [c, '#d07bff'], 12, { r: 0.4 }); } }, 300);
      break;
    case 'u_kalkan': { // gölge kalkanı: küre, rün halkaları, dönen kara kalkan parçaları
      if (follow) dome(follow, '#8a7dff', 1.7, 1.5);
      flash(f.x, 1.8, f.z, '#8a7dff', 35, 0.7);
      const sc = tc('#8a7dff');
      charge(follow, null, sc, 0.3);
      if (follow) { bubble(follow, sc, 1.7); runeRings(follow, sc, 1.5); orbit(follow, sc, 1.6, 6, 1.15, 1.0); }
      magicCircle(f.x, f.z, 2.2, sc, 1.6, { follow });
      break;
    }
    // ----- şaman -----
    // ===== ŞAMAN: saldırı =====
    case 'm_ejdatis': { // Boşluk Mızrağı: gökten kara-mor mızrak yağar, gölge yılanı hedefe sürünür, yer yarılır
      const t = T[0] || { x: f.x + Math.sin(face) * 8, z: f.z + Math.cos(face) * 8 };
      const cols = [c, '#d9a8ff', '#5b21b6', '#ffffff'], n = 1 + (Q > 1.5 ? 1 : 0) + (tier >= 2 ? 1 : 0);
      charge(follow, { x: hand.x, y: 1.4, z: hand.z }, c, 0.3, 26);
      magicCircle(f.x, f.z, 1.7 * K, c, 0.9, { follow, spin: 3 });
      later(() => flash(hand.x, 1.4, hand.z, c, 60, 0.5), 200);
      for (let i = 0; i < n; i++) later(() => serpent({ x: hand.x, y: 1.4, z: hand.z }, { x: t.x, y: 1.1, z: t.z }, cols, { amp: 0.55 + i * 0.25, size: 0.6 * Math.min(1.5, Q), phase: i * 2, onHit: () => {} }), 260 + i * 120);
      later(() => {
        magicCircle(t.x, t.z, 2.6 * K, c, 1.0, { spin: -3 });
        for (let i = 0; i < 4 + n * 2; i++) later(() => { const ox = rnd(-1.1, 1.1) * K, oz = rnd(-1.1, 1.1) * K; skyBolt(t.x + ox, t.z + oz, i % 2 ? c : '#d9a8ff'); burst(t.x + ox, 0.5, t.z + oz, cols, 14, 6, { flat: true, size: 0.4, life: 0.5, drag: 2.5 }); }, i * 55);
        flash(t.x, 1.4, t.z, c, 90, 0.7); shockwave(t.x, t.z, 4 * K, c, 0.8); shockwave(t.x, t.z, 2.4 * K, '#ffffff', 0.5);
        burst(t.x, 1, t.z, cols, 80, 9 * K, { size: 0.5, life: 0.9, grow: 1.1, drag: 2 }); impact(t, c, 1.3);
        shakeCam(0.55, 0.45, t.x, t.z);
      }, 560);
      break;
    }
    case 'm_kukreme': { // Kara Delik: çevredeki ışık içe çekilir, sonra dört halkalı kara patlama
      const R = sk.radius;
      charge(follow, null, c, 0.35, 36);
      magicCircle(f.x, f.z, R * 0.95, c, 1.3, { follow, spin: 1.2 });
      magicCircle(f.x, f.z, R * 0.55, '#d9a8ff', 1.1, { follow, spin: -2.4, alpha: 0.9 });
      // girdap: dışarıdan içeri sarmal parçacıklar
      for (let k = 0; k < 40; k++) later(() => { const u = k / 40, a = u * 14, r0 = R * (0.9 - u * 0.75);
        emit(f.x + Math.cos(a) * r0, 0.3 + u * 2.2, f.z + Math.sin(a) * r0, { color: k % 3 ? c : '#d9a8ff', size: 0.45, life: 0.5, drag: 1.5 }); }, k * 14);
      later(() => flash(f.x, 2.2, f.z, '#1a0b33', 100, 0.8), 300);
      [0, 150, 300, 450].forEach((ms, k) => later(() => {
        shockwave(f.x, f.z, R * (0.4 + 0.2 * k), k % 2 ? '#d9a8ff' : c, 0.6);
        burst(f.x, 0.5, f.z, [c, '#d9a8ff', '#2e1065'], 40 + k * 25, 10 + k * 2, { flat: true, size: 0.6, life: 0.7, grow: 1.2, drag: 2.5 });
        const nn = Math.round((8 + k * 4) * Math.min(1.4, Q));
        for (let j = 0; j < nn; j++) { const a = (j / nn) * Math.PI * 2, rr = R * (0.4 + 0.15 * k); flames(f.x + Math.cos(a) * rr, f.z + Math.sin(a) * rr, [c, '#d9a8ff'], 4, { r: 0.55, power: 1.5 }); }
        shakeCam(0.4 + k * 0.15, 0.4, f.x, f.z);
      }, 520 + ms));
      later(() => { for (const t of T) impact(t, c, 1.2); }, 650);
      break;
    }
    case 'm_simsek': { // Şimşek Atma: elde toplanan kıvılcım, ince hızlı yıldırım; seviyede çift dal
      const t = T[0] || { x: f.x + Math.sin(face) * 7, z: f.z + Math.cos(face) * 7 };
      const from = { x: hand.x, y: 1.45, z: hand.z }, to = { x: t.x, y: 1.1, z: t.z };
      charge(follow, from, c, 0.16, 12);
      flash(from.x, 1.45, from.z, c, 40, 0.3);
      later(() => {
        lightning(from, to, '#ffffff', 0.22);
        for (let i = 0; i < 1 + Math.round(Q * 1.5) + tier; i++) lightning(from, { x: to.x + rnd(-0.5, 0.5), y: 1.1 + rnd(-0.3, 0.3), z: to.z + rnd(-0.5, 0.5) }, c, 0.3);
        burst(t.x, 1.1, t.z, [c, '#ffffff'], 24, 7, { size: 0.2, life: 0.4, drag: 2 }); shockwave(t.x, t.z, 1.8 * K, c, 0.4); impact(t, c, 0.8);
      }, 110);
      break;
    }
    case 'm_cagir': { // Portal Çöküşü: hedefin üstünde devasa boşluk portalı açılır, kara-mor yıldırımlar ve kristal enkaz düşer
      const t = T[0] || { x: f.x + Math.sin(face) * 7, z: f.z + Math.cos(face) * 7 };
      const rr = 2.6 * K, strikes = T.length ? T : [t];
      charge(follow, null, c, 0.3);
      raiseHands(follow, c);
      for (const q of strikes) { magicCircle(q.x, q.z, rr, c, 0.9, { spin: 3, alpha: 0.8 }); magicCircle(q.x, q.z, rr * 0.55, '#ffffff', 0.9, { spin: -4, alpha: 0.7 }); }
      thunderCloud(t.x, t.z, c, 1.3 + Q * 0.3, strikes);
      later(() => {
        for (const q of strikes) {
          skyBolt(q.x, q.z, '#ffffff'); for (let i = 0; i < 2 + tier; i++) skyBolt(q.x + rnd(-1.2, 1.2), q.z + rnd(-1.2, 1.2), c);
          flash(q.x, 2, q.z, c, 90, 0.6); shockwave(q.x, q.z, rr * 1.25, c, 0.7); shockwave(q.x, q.z, rr * 0.7, '#ffffff', 0.5);
          burst(q.x, 0.6, q.z, [c, '#ffffff'], 70, 10 * K, { flat: true, size: 0.35, life: 0.6, drag: 2.5 }); impact(q, c, 1.3);
        }
        for (let k = 0; k < 3; k++) later(() => shakeCam(0.7 - k * 0.15, 0.4, t.x, t.z), k * 180);
      }, 650);
      break;
    }
    case 'm_pence': { // Ruh Zincirleri: mor ruh zincirleri hedefler arasında atlar, her hedefte üç pençe izi ve sarsıntı
      const sc = c;
      charge(follow, { x: hand.x, y: 1.5, z: hand.z }, sc, 0.22, 16);
      let prev = { x: hand.x, y: 1.5, z: hand.z };
      T.forEach((t, i) => {
        const to = { x: t.x, y: 1.1, z: t.z }, fp = prev, d0 = 150 + i * 120;
        later(() => { lightning(fp, to, '#ffffff', 0.25); lightning(fp, to, sc, 0.4); lightning(fp, { x: to.x + rnd(-0.6, 0.6), y: 1.2, z: to.z + rnd(-0.6, 0.6) }, sc, 0.3); }, d0);
        later(() => {
          for (let s2 = 0; s2 < 3; s2++) for (let k = 0; k < 9; k++) later(() => {
            const u = k / 8, ox = (s2 - 1) * 0.42;
            emit(t.x + ox + (u - 0.5) * 1.1, 1.9 - u * 1.5, t.z + (u - 0.5) * 0.3, { color: k % 2 ? sc : '#ffffff', size: 0.3, life: 0.35, drag: 2.5 });
          }, k * 14 + s2 * 30);
          flash(t.x, 1.2, t.z, sc, 50, 0.4); shockwave(t.x, t.z, 2.1 * K, sc, 0.5); impact(t, sc, 1);
          if (tier) skyBolt(t.x, t.z, sc); shakeCam(0.3, 0.25, t.x, t.z);
        }, d0 + 90);
        prev = to;
      });
      break;
    }
    case 'm_enerji': { // Enerji Topu: büyüyen yoğun küre, yayla gider; çarpınca küre içe çöküp patlar
      const t = T[0] || { x: f.x + Math.sin(face) * 8, z: f.z + Math.cos(face) * 8 };
      const big = 0.32 + Q * 0.12, from = { x: hand.x, y: 1.6, z: hand.z };
      magicCircle(f.x, f.z, 1.5 * K, c, 0.9, { follow, spin: 2.5 });
      repeat(18, 0.022, (i) => { const a = i * 1.1; emit(from.x + Math.cos(a) * (1 - i / 18) * 1.2, 1.6 + Math.sin(a) * (1 - i / 18) * 1.2, from.z + Math.sin(a * 0.7) * 0.5, { color: i % 2 ? c : '#ffffff', size: 0.2 + i * 0.012, life: 0.3, drag: 2 }); });
      later(() => {
        flash(from.x, 1.6, from.z, c, 60, 0.4);
        projectile(from, { x: t.x, y: 1.1, z: t.z }, c, { speed: 22, r: big, trail: 7, arc: 0.7, trailLife: 0.5, onHit: () => {
          flash(t.x, 1.2, t.z, c, 90, 0.7); shockwave(t.x, t.z, 3.6 * K, c, 0.7); shockwave(t.x, t.z, 1.8 * K, '#ffffff', 0.4);
          burst(t.x, 1.1, t.z, [c, '#ffffff', '#d6c8ff'], 70, 9 * K, { size: 0.35, life: 0.8, drag: 1.6 });
          magicCircle(t.x, t.z, 2.4 * K, c, 1.1, { spin: 3 }); impact(t, c, 1.3);
          for (let i = 0; i < 8; i++) { const a = i * 0.785; later(() => lightning({ x: t.x, y: 1.1, z: t.z }, { x: t.x + Math.cos(a) * 2.6, y: 0.4, z: t.z + Math.sin(a) * 2.6 }, c, 0.3), i * 20); }
        } });
      }, 380);
      break;
    }
    // ===== ŞAMAN: destek =====
    case 'm_kutsama': { // Kutsama: altın ışık kanatları, başın üstünde halka, yağan altın ışık
      if (follow) wings(follow, c, 1.7);
      flash(f.x, 2.5, f.z, c, 45, 1.0);
      charge(follow, null, c, 0.3);
      if (follow) {
        rays(follow, c, 1.4, 8 + Math.round(Q * 4));
        magicCircle(f.x, f.z, 2.6 * K, c, 1.5, { follow, spin: 2.5 });
        magicCircle(f.x, f.z, 1.2 * K, '#fff6c8', 1.5, { follow, spin: -3.5, y: 2.5, alpha: 0.9 });
        repeat(26, 0.05, () => emit(follow.x + rnd(-1.6, 1.6), 4 + rnd(0, 1), follow.z + rnd(-1.6, 1.6), { vy: -2, color: Math.random() < 0.5 ? c : '#fff6c8', size: 0.28, life: 1.5, drag: 0.5 }));
      }
      shockwave(f.x, f.z, sk.radius * 0.6, c, 0.9); later(() => shockwave(f.x, f.z, sk.radius, '#fff6c8', 0.8), 200);
      for (const t of T) { const tp = t.obj ? t.obj.group.position : t; magicCircle(t.x, t.z, 1.5, c, 1.4, { follow: tp, spin: 2 }); repeat(12, 0.05, () => emit(tp.x + rnd(-0.6, 0.6), 3, tp.z + rnd(-0.6, 0.6), { vy: -2.5, color: c, size: 0.22, life: 1, drag: 0.3 })); }
      break;
    }
    case 'm_ejdyar': { // Ejderha Yardımı: ruh ejderhası karakterin etrafında spiral çizip yukarı kükrer, kırmızı aura
      const cols = [c, '#ffd23f', '#ffffff'];
      charge(follow, null, c, 0.3, 24);
      flash(f.x, 1.5, f.z, c, 50, 0.9);
      if (follow) {
        magicCircle(f.x, f.z, 2.2 * K, c, 1.6, { follow, spin: 2 });
        repeat(Math.round(50 * Math.min(1.5, Q)), 0.025, (i) => { const a = i * 0.34, y = 0.1 + i * 0.07; const r = 1.5 - i * 0.012;
          emit(follow.x + Math.cos(a) * r, y, follow.z + Math.sin(a) * r, { color: cols[i % 3], size: 0.5 - i * 0.004, life: 0.5, drag: 2 });
          if (i % 2) emit(follow.x + Math.cos(a + Math.PI) * r, y, follow.z + Math.sin(a + Math.PI) * r, { color: c, size: 0.3, life: 0.4, drag: 2 }); });
        later(() => { flash(follow.x, 3.8, follow.z, c, 90, 0.8); burst(follow.x, 3.6, follow.z, cols, 50, 6, { size: 0.45, life: 0.8, drag: 1.4 }); shockwave(follow.x, follow.z, sk.radius * 0.8, c, 0.8); }, 1000);
        repeat(20, 0.06, () => flames(follow.x, follow.z, [c, '#ffd23f'], 5, { r: 1.1, power: 1.2 }));
      }
      for (const t of T) { const tp = t.obj ? t.obj.group.position : t; later(() => { magicCircle(t.x, t.z, 1.3, c, 1.2, { follow: tp, spin: 3 }); burst(tp.x, 1, tp.z, cols, 20, 3, { up: 3, size: 0.25, life: 0.8, drag: 0.8 }); }, 300); }
      break;
    }
    case 'm_yansit': { // Yansıtma: dönen aynalı kalkan paneller, çevreye yansıyan ışın çizgileri
      charge(follow, null, c, 0.22, 16);
      if (follow) {
        orbit(follow, c, 1.6 + Q * 0.4, 6 + (tier ? 2 : 0), 1.5, 1.1);
        magicCircle(f.x, f.z, 1.9 * K, c, 1.4, { follow, spin: 3 });
        magicCircle(f.x, f.z, 1.2 * K, '#ffffff', 1.4, { follow, spin: -5, alpha: 0.9 });
      }
      for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; later(() => { for (let j = 0; j < 7; j++) emit(f.x + Math.cos(a) * (1.2 + j * 0.28), 1.1, f.z + Math.sin(a) * (1.2 + j * 0.28), { color: j % 2 ? c : '#ffffff', size: 0.2, life: 0.3, drag: 2 }); }, k * 25); }
      shockwave(f.x, f.z, 3 * K, c, 0.7); flash(f.x, 1.2, f.z, c, 45, 0.6);
      break;
    }
    case 'm_hiz': { // Hız: rüzgâr çizgileri, ayaklarda yıldırım halkaları, art arda artçı görüntüler
      charge(follow, null, c, 0.2, 14);
      flash(f.x, 1, f.z, c, 40, 0.5);
      if (follow) {
        magicCircle(f.x, f.z, 1.6 * K, c, 1.0, { follow, spin: 6 });
        repeat(Math.round(36 * Math.min(1.4, Q)), 0.03, (i) => { const a = i * 0.9, h = (i * 0.17) % 2.2;
          emit(follow.x + Math.cos(a) * 1.1, h, follow.z + Math.sin(a) * 1.1, { vx: -Math.sin(a) * 5, vz: Math.cos(a) * 5, vy: 0.6, color: i % 2 ? c : '#ffffff', size: 0.16, life: 0.4, drag: 1.2 }); });
        for (let k = 0; k < 4; k++) later(() => { shockwave(follow.x, follow.z, 1.4 + k * 0.35, k % 2 ? '#ffffff' : c, 0.45); lightning({ x: follow.x, y: 0.15, z: follow.z }, { x: follow.x + rnd(-1.4, 1.4), y: 0.2, z: follow.z + rnd(-1.4, 1.4) }, c, 0.25); }, k * 110);
      }
      for (const t of T) { const tp = t.obj ? t.obj.group.position : t; if (tp !== follow) later(() => { magicCircle(t.x, t.z, 1.1, c, 0.8, { follow: tp, spin: 6 }); burst(tp.x, 0.4, tp.z, [c, '#ffffff'], 16, 4, { size: 0.18, life: 0.5, drag: 1.5 }); }, 250); }
      break;
    }
    case 'm_sifa': { // İyileştirme: yerden fışkıran şifa pınarı, yükselen ruh ışıkları, yağan damlalar
      for (const t of T) {
        const tp = t.obj ? t.obj.group.position : t;
        magicCircle(t.x, t.z, 1.6, c, 1.6, { follow: tp, spin: 1.2 });
        magicCircle(t.x, t.z, 0.8, '#ffffff', 1.4, { follow: tp, spin: -2.5, alpha: 0.9 });
        repeat(36, 0.03, (i) => { const a = i * 2.4; emit(tp.x, 0.2, tp.z, { vx: Math.cos(a) * 0.9, vy: 4.2 + (i % 4) * 0.4, vz: Math.sin(a) * 0.9, color: i % 3 ? '#7be8d0' : '#ffffff', size: 0.17, life: 1.1, g: 7, drag: 0.1 }); });
        for (let k = 0; k < 3; k++) repeat(28, 0.04, (i) => { const a = i * 0.45 + k * 2.09; emit(tp.x + Math.cos(a) * 0.9, 0.2 + i * 0.09, tp.z + Math.sin(a) * 0.9, { vy: 0.5, color: '#ffffff', size: 0.26, life: 0.55, drag: 0.5 }); });
        later(() => { shockwave(t.x, t.z, 2.2, c, 0.7); burst(tp.x, 1.2, tp.z, [c, '#7be8d0', '#ffffff'], 30, 3.5, { up: 2, size: 0.22, life: 0.9, drag: 0.6 }); }, 500);
      }
      flash(f.x, 1.5, f.z, c, 35, 0.7); shockwave(f.x, f.z, sk.radius, c, 0.9);
      break;
    }
    case 'm_guc': { // Saldırı Gücü: ayaktan kızıl alev sütunu, silaha akan güç, kızıl şok dalgası
      charge(follow, { x: hand.x, y: 1.4, z: hand.z }, c, 0.35, 30);
      flash(f.x, 1.5, f.z, c, 55, 0.9);
      if (follow) {
        magicCircle(f.x, f.z, 2 * K, c, 1.5, { follow, spin: 2.2 });
        magicCircle(f.x, f.z, 1.1 * K, '#ffd23f', 1.5, { follow, spin: -3, alpha: 0.9 });
        repeat(Math.round(26 * Math.min(1.5, Q)), 0.04, () => flames(follow.x, follow.z, [c, '#ffd23f', '#ffffff'], 5, { r: 0.9, power: 1.8 }));
        rays(follow, c, 1.3, 8);
        later(() => { for (let k = 0; k < 14; k++) { const a = k * 0.45; emit(follow.x + Math.cos(a) * 0.7, 0.2 + k * 0.2, follow.z + Math.sin(a) * 0.7, { color: '#fff1a8', size: 0.34, life: 0.5, drag: 1.5, vy: 1 }); } }, 150);
      }
      later(() => { shockwave(f.x, f.z, sk.radius * 0.7, c, 0.8); shockwave(f.x, f.z, sk.radius, '#ffd23f', 0.7); shakeCam(0.2, 0.25, f.x, f.z); }, 250);
      for (const t of T) { const tp = t.obj ? t.obj.group.position : t; if (tp !== follow) later(() => { magicCircle(t.x, t.z, 1.2, c, 1.0, { follow: tp, spin: 3 }); burst(tp.x, 1, tp.z, [c, '#ffd23f'], 18, 3, { up: 3, size: 0.25, life: 0.8, drag: 1 }); }, 300); }
      break;
    }
    // ----- okçu -----
    case 'o_coklu':    // çoklu ok: yayda toplanan ışık, her hedefe parlayan ok
      later(() => { flash(hand.x, hand.y, hand.z, c, 30, 0.3); for (const t of T) later(() => shockwave(t.x, t.z, 1.4, c, 0.3, { y: 1.0 }), 300); }, 200);
      charge(follow, hand, c, 0.22, 14);
      T.forEach((t, i) => later(() => projectile(hand, { x: t.x, y: 1.1, z: t.z }, c, { speed: 45, r: 0.09, trail: 4, onHit: () => impact(t, c, 0.7) }), 200 + i * 50));
      later(() => burst(hand.x, hand.y, hand.z, [c, '#ffffff'], 16, 4, { size: 0.2, life: 0.3 }), 200);
      break;
    case 'o_zehirli':  // buz oku: buz mavisi izli ok, varınca don patlaması (dondurma sunucudan gelir)
      charge(follow, hand, c, 0.22, 14);
      later(() => { for (const t of T) projectile(hand, { x: t.x, y: 1.1, z: t.z }, c, { speed: 42, r: 0.13, trail: 6, trailLife: 0.4, onHit: (p) => {
        impact(t, c, 0.9);
        burst(p.x, p.y, p.z, ['#ffffff', '#bfeaff', c], 34, 5, { size: 0.24, life: 0.6, gravity: 6 });
        magicCircle(p.x, p.z, 1.8, c, 1.4, { spin: 1.2, alpha: 0.8 });
        spikes(p.x, p.z, '#bfeaff', 7, 1.1, { rock: '#bfeaff', glow: 1.2, h: 0.8, dur: 1.6 });
        repeat(10, 0.08, () => emit(p.x + rnd(-1, 1), rnd(1.5, 2.5), p.z + rnd(-1, 1), { vy: -1, color: '#ffffff', size: 0.12, life: 1.0, drag: 0.5 }));
      } }); }, 200);
      break;
    case 'o_ates':     // ateşli ok: alev izli ok, varınca patlama
      for (const t of T) later(() => { groundSlam(t.x, t.z, c, 2.2, 0.8); flash(t.x, 1.5, t.z, c, 60, 0.6); }, 480);
      charge(follow, hand, c, 0.25, 16);
      later(() => { for (const t of T) projectile(hand, { x: t.x, y: 1.1, z: t.z }, c, { speed: 36, r: 0.17, trail: 7, trailLife: 0.45, onHit: (p) => {
        shockwave(p.x, p.z, 3.2, c, 0.5); burst(p.x, p.y, p.z, [c, '#ffd23f', '#b0362b'], 44, 8, { size: 0.45, life: 0.6, grow: 1.2 });
        flames(p.x, p.z, [c, '#ffd23f'], 24, { r: 0.9 });
        burst(p.x, 0.3, p.z, ['#3a2a20', '#6b5a44'], 14, 6, { up: 3, size: 0.25, life: 0.7, gravity: 12 });
      } }); }, 220);
      break;
    // ----- Kızıl Ejder Savaş Lordu (Ejder Fatihi) -----
    case 'w_kesik': {  // Ejder Kesiği: yakından üç hızlı kılıç darbesi, son darbede alevli ejder hilali
      swordFire(ctx.caster, 0.8, c, 1.3);
      const sw = [[0.8, 1.2, '#ffd23f', 0.9], [-0.8, 1.2, c, -0.9], [0.0, 1.7, '#ff3b2f', 0.2]];
      sw.forEach(([da, y, col, tl], i) => later(() => {
        slashArc(f.x, y, f.z, face + da, 2.1 + i * 0.3, col, 0.26, { tilt: tl, sweep: 2.5, len: 2.9 });
        const p = fwd(1.6 + i * 0.4); burst(p.x, 1.2, p.z, [c, '#ffb02e', '#ffffff'], 14, 7, { size: 0.28, life: 0.45 });
        flash(p.x, 1.3, p.z, c, 40, 0.3); shakeCam(0.15 + i * 0.1, 0.18, f.x, f.z);
      }, 80 + i * 150));
      later(() => {
        for (let i = 1; i <= 6; i++) later(() => { const p = fwd(i * sk.radius / 6); flames(p.x, p.z, [c, '#ffd23f'], 8, { r: 0.7 }); shockwave(p.x, p.z, 1.4, c, 0.35); }, i * 45);
        crescentWave(f.x, f.z, face, '#ff3b2f', { r: 2.4, y: 1.0, tilt: 0.6, dist: sk.radius * 1.6, speed: 22 });
        flash(f.x, 1.5, f.z, c, 50, 0.4); shakeCam(0.35, 0.3, f.x, f.z);
      }, 480);
      later(() => { for (const t of T) { impact(t, c, 1.4); burst(t.x, 1.0, t.z, [c, '#ffd23f'], 16, 6, { size: 0.3, life: 0.5 }); } }, 420);
      break;
    }
    case 'w_patlama': {  // silah yere saplanır: kızıl-siyah sütunlar, yükselen dev alev ejder başı
      charge(follow, hand, c, 0.25, 20);
      later(() => {
        magicCircle(f.x, f.z, sk.radius, c, 1.6, { follow, spin: 3 });
        for (let i = 0; i < 7; i++) {
          const a = i / 7 * Math.PI * 2, r = sk.radius * 0.7;
          later(() => { const px = f.x + Math.cos(a) * r, pz = f.z + Math.sin(a) * r; pillar(px, pz, i % 2 ? '#2a0a10' : c, 7, 0.9, { r: 0.7 }); burst(px, 0.3, pz, [c, '#ffb02e'], 10, 6, { up: 4, size: 0.3, life: 0.6 }); }, i * 55);
        }
      }, 150);
      later(() => {
        dragonSpirit((u) => new THREE.Vector3(f.x, -1 + 7.5 * Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.85), f.z + 1.5 - u * 3), c, 1.3, { scale: 1.5, n: 10, sp: 0.05 });
        shockwave(f.x, f.z, sk.radius, c, 0.7); shockwave(f.x, f.z, sk.radius * 0.6, '#ffd23f', 0.5);
        flames(f.x, f.z, [c, '#ffd23f', '#ff7a1a'], 40, { r: sk.radius * 0.6 });
        flash(f.x, 2, f.z, c, 90, 0.7);
        shakeCam(0.6, 0.5, f.x, f.z);
        for (const t of T) impact(t, c, 1.4);
      }, 450);
      break;
    }
    case 'w_meteor': {  // Ejder Meteoru: yükselip yere inen kılıç darbesi; çevreye yakın alev meteorları yağar
      screenDim(0.4, 1800);
      swordFire(ctx.caster, 1.2, c, 1.5);
      magicCircle(f.x, f.z, sk.radius * 0.7, c, 1.6, { follow, spin: -3 });
      for (let i = 0; i < 4; i++) later(() => slashArc(f.x, 1.1 + i * 0.3, f.z, face + i * 1.57, 2.0, i % 2 ? '#ffd23f' : c, 0.3, { tilt: 0.6 - i * 0.4, sweep: 2.6, len: 2.8 }), 120 + i * 130);
      for (let i = 0; i < 10; i++) {
        later(() => {
          const a = Math.random() * Math.PI * 2, r = 2 + (sk.radius - 2) * Math.sqrt(Math.random());
          const tx = f.x + Math.cos(a) * r, tz = f.z + Math.sin(a) * r;
          projectile({ x: tx - 3, y: 16, z: tz - 2 }, { x: tx, y: 0.3, z: tz }, i % 2 ? '#ffb02e' : c, { speed: 26, r: 0.38, trail: 9, trailLife: 0.5, onHit: (p) => {
            shockwave(p.x, p.z, 2.6, c, 0.45); burst(p.x, 0.5, p.z, [c, '#ffd23f', '#3a1008'], 20, 8, { up: 4, size: 0.4, life: 0.6, gravity: 8 });
            flames(p.x, p.z, [c, '#ffd23f'], 8, { r: 0.9 });
            if (i % 3 === 0) shakeCam(0.3, 0.25, p.x, p.z);
          } });
        }, 500 + i * 90);
      }
      later(() => {   // inişte kılıç yere iner: büyük patlama
        for (let i = 0; i < 3; i++) later(() => shockwave(f.x, f.z, sk.radius * (0.4 + i * 0.3), i % 2 ? '#ffd23f' : c, 0.6), i * 90);
        flash(f.x, 1.6, f.z, c, 100, 0.8); flames(f.x, f.z, [c, '#ffd23f', '#ff7a1a'], 36, { r: sk.radius * 0.5 });
        burst(f.x, 1.0, f.z, [c, '#ffd23f', '#3a1008'], 50, 10, { size: 0.36, life: 0.8, up: 3, gravity: 5 }); shakeCam(0.6, 0.5, f.x, f.z);
      }, 1050);
      later(() => { for (const t of T) impact(t, c, 1.3); }, 1100);
      break;
    }
    case 'w_nefes': {  // elle öne: dev kızıl ejder ateş konisi
      charge(follow, hand, c, 0.2, 14);
      const dx = Math.sin(face), dz = Math.cos(face);
      later(() => {
        flash(hand.x, 1.4, hand.z, c, 70, 0.9);
        repeat(30, 0.03, (i) => {
          for (let j = 0; j < 3; j++) {
            const sp = rnd(-0.42, 0.42), ang = face + sp, v = rnd(9, 15);
            emit(hand.x, 1.2, hand.z, { vx: Math.sin(ang) * v, vz: Math.cos(ang) * v, vy: rnd(-0.3, 1.2), color: ['#ff3b2f', '#ff7a1a', '#ffd23f', '#fff1b8'][(Math.random() * 4) | 0], size: rnd(0.4, 0.9), life: rnd(0.45, 0.8), grow: 0.9, drag: 0.6 });
          }
          const p = fwd(2 + i * sk.radius / 32); if (i % 4 === 0) flames(p.x, p.z, [c, '#ffd23f'], 6, { r: 1.1 });
        });
        shockwave(f.x + dx * 3, f.z + dz * 3, sk.radius * 0.5, c, 0.6);
        shakeCam(0.28, 0.9, f.x, f.z);
      }, 180);
      later(() => { for (const t of T) { impact(t, c, 1.3); burst(t.x, 1, t.z, [c, '#ffd23f'], 18, 9, { size: 0.35, life: 0.5, flat: true }); } }, 420);
      break;
    }
    case 'w_hayalet': {  // arkada dev saydam kızıl ejder doğar, ileri uçar, alev izi bırakır
      const dist = sk.dist || 10, y0 = 2.2, sx = f.x - Math.sin(face) * dist * 0.4, sz = f.z - Math.cos(face) * dist * 0.4, L = dist * 1.3;
      flash(f.x, 1.5, f.z, c, 60, 0.5);
      dragonSpirit((u) => new THREE.Vector3(sx + Math.sin(face) * L * u, y0 + Math.sin(u * Math.PI) * 1.2, sz + Math.cos(face) * L * u), c, 0.85, { scale: 1.8, n: 14, sp: 0.035 });
      for (let i = 0; i <= 8; i++) later(() => { const p = { x: sx + Math.sin(face) * L * i / 8, z: sz + Math.cos(face) * L * i / 8 }; flames(p.x, p.z, [c, '#ffb02e'], 6, { r: 0.8 }); shockwave(p.x, p.z, 1.6, c, 0.35); }, i * 70);
      later(() => { for (const t of T) { impact(t, c, 1.4); burst(t.x, 1, t.z, [c, '#ffd23f'], 16, 8, { size: 0.35, life: 0.5 }); } }, 300);
      break;
    }
    case 'w_kiyamet': {  // KIZIL KIYAMET: ekran kararır, gökte dev ejder, dalış, dev patlama, yerde ejder mührü
      screenDim(0.7, 3200);
      charge(follow, hand, c, 0.5, 30);
      magicCircle(f.x, f.z, sk.radius, c, 3.4, { follow: null, spin: 1.5 });
      later(() => magicCircle(f.x, f.z, sk.radius * 0.7, '#ffd23f', 2.8, { spin: -2 }), 300);
      later(() => magicCircle(f.x, f.z, sk.radius * 0.4, '#ffffff', 2.4, { spin: 3 }), 600);
      repeat(10, 0.08, () => { const a = Math.random() * Math.PI * 2, r = rnd(2, sk.radius); lightning({ x: f.x + Math.cos(a) * r, y: 22, z: f.z + Math.sin(a) * r }, { x: f.x + Math.cos(a) * r * 0.8, y: 0.3, z: f.z + Math.sin(a) * r * 0.8 }, '#ff3b2f'); });
      later(() => dragonSpirit((u) => new THREE.Vector3(f.x - 10 + 10 * Math.min(1, u * 1.15), 26 * Math.pow(1 - Math.min(1, u * 1.15), 1.5) + 0.5, f.z - 10 + 10 * Math.min(1, u * 1.15)), c, 1.5, { scale: 3, n: 16, sp: 0.04 }), 500);
      later(() => {
        for (let i = 0; i < 4; i++) later(() => shockwave(f.x, f.z, sk.radius * (0.5 + i * 0.28), i % 2 ? '#ffd23f' : c, 0.7), i * 110);
        burst(f.x, 1.2, f.z, [c, '#ffd23f', '#ffffff', '#3a1008'], 90, 14, { up: 6, size: 0.7, life: 1.0, gravity: 6 });
        flames(f.x, f.z, [c, '#ffd23f', '#ff7a1a'], 60, { r: sk.radius * 0.7 });
        for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; pillar(f.x + Math.cos(a) * 4, f.z + Math.sin(a) * 4, c, 12, 1.1, { r: 1.0 }); }
        flash(f.x, 3, f.z, '#ffffff', 140, 0.9);
        shakeCam(1.1, 0.9, f.x, f.z);
        for (const t of T) impact(t, c, 1.8);
      }, 1650);
      break;
    }
    case 'd_firtina': kizilFirtina(sk, ctx, f, face, follow, T); break;
    case 'f_dans': hayaletDansi(sk, ctx, f, face, follow, T); break;
    case 'f_ay': kizilAy(sk, ctx, f, face, follow, T); break;
    case 'f_ejder': ejderRuhu(sk, ctx, f, face, follow, T); break;
    case 'f_idam': goksellInfaz(sk, ctx, f, face, follow, T); break;
    case 'v_sarmasik': ormanSarmasik(sk, ctx, f, face, follow, T); break;
    case 'v_spor': ormanSpor(sk, ctx, f, face, follow, T); break;
    case 'v_nefes': ormanNefes(sk, ctx, f, face, follow, T); break;
    case 'v_kadim': ormanKadim(sk, ctx, f, face, follow, T); break;
    case 'y_hilal': ayHilal(sk, ctx, f, face, follow, T); break;
    case 'y_iksir': ayDans(sk, ctx, f, face, follow, T); break;
    case 'y_yildiz': ayYildiz(sk, ctx, f, face, follow, T); break;
    case 'y_tutulma': ayTutulma(sk, ctx, f, face, follow, T); break;
    case 'r_diken': nurcanDiken(sk, ctx, f, face, follow, T); break;
    case 'r_kirbac': nurcanKirbac(sk, ctx, f, face, follow, T); break;
    case 'r_gul': nurcanGul(sk, ctx, f, face, follow, T); break;
    case 'r_bahce': nurcanBahce(sk, ctx, f, face, follow, T); break;
    case 'g_girdap': golgeGirdap(sk, ctx, f, face, follow, T); break;
    case 'g_orkide': golgeOrkide(sk, ctx, f, face, follow, T); break;
    case 'g_infaz': golgeInfaz(sk, ctx, f, face, follow, T); break;
    case 'g_hukum': golgeHukum(sk, ctx, f, face, follow, T); break;
    case 'd_yer': cehennemYer(sk, ctx, f, face, follow, T); break;
    case 'd_uclu': kizilUclu(sk, ctx, f, face, follow, T); break;
    case 'd_diz': ejderDiz(sk, ctx, f, face, follow, T); break;   // Daelithra: Kızıl Fırtına
    // ----- Uçurum İmparatoriçesi: karanlık, keskin çift bıçak; kızıl-siyah-mor-gümüş -----
    case 'i_darbe': {   // suikastçı darbe: kızıl-siyah gölge izi, hedefte çift çapraz kesik (X)
      if (ctx.caster && ctx.caster.isStaff) staffFlourish(ctx, '#c58bff', f, follow, T, 1);
      const t0 = T[0] || fwd(5);
      const RED = '#d81e2e', DK = '#14060a', PU = '#8a3cff', SI = '#e8ecf5';
      swordFire(ctx.caster, 0.9, RED, 1.0);
      later(() => { trail(f, t0, RED, 26); trail({ x: f.x, z: f.z }, { x: t0.x + 0.3, z: t0.z }, PU, 12); for (let i = 0; i < 4; i++) emit(f.x + rnd(-0.3, 0.3), 0.6 + i * 0.35, f.z + rnd(-0.3, 0.3), { color: DK, size: 1.0, life: 0.6, alpha: 0.5, grow: 1.2 }); burst(f.x, 1, f.z, [RED, DK], 22, 5, { size: 0.3, life: 0.55 }); }, 30);
      later(() => {
        const a = face;
        slashArc(t0.x, 1.15, t0.z, a + 0.9, 2.1, tc(SI), 0.22, { tilt: 0.85, sweep: 2.5, len: 2.8 });
        later(() => { slashArc(t0.x, 1.15, t0.z, a - 0.9, 2.1, tc(RED), 0.3, { tilt: -0.85, sweep: 2.5, len: 2.8 }); flash(t0.x, 1.2, t0.z, RED, 70, 0.5); }, 90);
        later(() => {   // X enerji izi: iki çapraz çizgi yerde ve havada
          for (const s of [1, -1]) for (let j = -6; j <= 6; j++) emit(t0.x + j * 0.2 * Math.cos(a) * s, 1.15 + j * 0.2 * s, t0.z - j * 0.2 * Math.sin(a), { color: j % 2 ? RED : SI, size: 0.34, life: 0.7, drag: 2 });
          shockwave(t0.x, t0.z, 2.2, RED, 0.5); burst(t0.x, 1.1, t0.z, [RED, SI, DK, PU], 36, 8, { size: 0.28, life: 0.55 }); shakeCam(0.3, 0.3, t0.x, t0.z);
        }, 150);
      }, 190);
      iHits(T, f, (t) => critBlast(t, [RED, PU, SI], 0.8), 330); iEnd(850, t0.x, t0.z, { r: 1.5, smoke: '#14060a' });
      break;
    }
    case 'i_klon': {    // gölge klonu: iki karanlık kopya, üç açıdan aynı anda saldırı, sonda dağılma
      if (ctx.caster && ctx.caster.isStaff) staffFlourish(ctx, '#a56bff', f, follow, T, 1.1);
      const RED = '#d81e2e', DK = '#14060a', PU = '#8a3cff', SI = '#e8ecf5';
      swordFire(ctx.caster, 1.1, PU, 1.1); charge(follow, null, PU, 0.25, 20);
      const base = T[0] || { x: f.x + Math.sin(face) * 3, z: f.z + Math.cos(face) * 3 };
      const clones = [-1, 1].map((s) => ({ x: f.x - Math.sin(face) * 1.0 + Math.cos(face) * 1.3 * s, z: f.z - Math.cos(face) * 1.0 - Math.sin(face) * 1.3 * s }));
      clones.forEach((q) => {   // kopya belirir: karanlık siluet sütunu
        smokePuff(q.x, q.z, DK, 18); flash(q.x, 1.2, q.z, PU, 40, 0.5);
        for (let j = 0; j < 14; j++) later(() => emit(q.x + rnd(-0.25, 0.25), 0.1 + j * 0.14, q.z + rnd(-0.25, 0.25), { vy: 0.3, color: j % 3 ? DK : PU, size: 0.42, life: 0.7, drag: 2 }), j * 12);
        magicCircle(q.x, q.z, 1.1, PU, 0.9, { spin: 4, alpha: 0.7 });
      });
      const att = [{ x: f.x, z: f.z }, clones[0], clones[1]];
      att.forEach((q, i) => later(() => {
        const dir = Math.atan2(base.x - q.x, base.z - q.z);
        trail({ x: q.x, z: q.z }, { x: base.x, z: base.z }, i ? PU : RED, 14);
        slashArc(base.x, 1.1, base.z, dir + 0.7, 1.9, tc(i ? PU : SI), 0.24, { tilt: 0.8 - i * 0.8, sweep: 2.4, len: 2.5 });
        slashArc(base.x, 1.1, base.z, dir - 0.7, 1.9, tc(RED), 0.28, { tilt: -0.6 + i * 0.6, sweep: 2.4, len: 2.5 });
        burst(base.x, 1.1, base.z, [RED, PU, SI], 20, 7, { size: 0.26, life: 0.5 }); flash(base.x, 1.2, base.z, RED, 40, 0.4);
        for (const t of T) if (t !== base) { slashArc(t.x, 1.1, t.z, dir, 1.7, tc(RED), 0.26, { tilt: 0.5 * (i - 1), sweep: 2.4, len: 2.2 }); burst(t.x, 1.1, t.z, [RED, SI], 12, 5, { size: 0.22, life: 0.4 }); }
        shakeCam(0.15, 0.2, base.x, base.z);
      }, 350 + i * 170));
      later(() => {   // son vuruş: kopyalar kül olup kaybolur
        clones.forEach((q) => { smokePuff(q.x, q.z, DK, 24); burst(q.x, 1.1, q.z, [PU, DK, RED], 40, 6, { size: 0.32, life: 0.8, up: 2 }); flash(q.x, 1.2, q.z, PU, 50, 0.6); });
        shockwave(base.x, base.z, 3.2, PU, 0.6); critBlast(base, [RED, PU, SI], 1.0); shakeCam(0.35, 0.35, base.x, base.z);
      }, 950);
      iHits(T, f, null, 400); iEnd(1500, base.x, base.z, { r: 2, smoke: '#14060a', n: 24 });
      break;
    }
    case 'i_hilal': {   // kanlı hilal: çapraz savuruş, büyük kızıl hilal dalgası ileri uçar
      if (ctx.caster && ctx.caster.isStaff) { staffSlam(sk, ctx, f, face, T, fwd, follow); break; }   // asa: yere sert vuruş + alev
      const RED = '#ff2a3a', DK = '#14060a', SI = '#e8ecf5';
      swordFire(ctx.caster, 0.8, RED, 1.2);
      slashArc(f.x, 1.2, f.z, face + 0.8, 2.3, tc(SI), 0.22, { tilt: 0.9, sweep: 2.6, len: 3.0 });
      later(() => slashArc(f.x, 1.2, f.z, face - 0.8, 2.3, tc(RED), 0.3, { tilt: -0.9, sweep: 2.6, len: 3.0 }), 90);
      later(() => {
        const d = sk.radius * 1.3;
        crescentWave(f.x, f.z, face, RED, { r: 2.3, dist: d, speed: 20, tilt: 0.5 });
        crescentWave(f.x, f.z, face + 0.12, '#14060a', { r: 2.0, dist: d * 0.9, speed: 18, tilt: -0.5 });
        crescentWave(f.x, f.z, face - 0.12, SI, { r: 1.4, dist: d * 0.8, speed: 22, tilt: 0.2 });
        for (let i = 1; i <= 6; i++) { const p = fwd(i * d / 6.5); later(() => { burst(p.x, 0.4, p.z, [RED, DK], 10, 5, { size: 0.28, life: 0.5, flat: true }); shockwave(p.x, p.z, 1.3, RED, 0.3); }, i * 40); }
        flash(f.x, 1.3, f.z, RED, 60, 0.5); shakeCam(0.3, 0.3, f.x, f.z);
      }, 170);
      iHits(T, f, (t) => { burst(t.x, 1.1, t.z, [RED, SI, DK], 28, 8, { size: 0.28, life: 0.55 }); critBlast(t, [RED, SI], 0.6); }, 420);
      iEnd(900, fwd(sk.radius * 0.6).x, fwd(sk.radius * 0.6).z, { r: 2, smoke: '#14060a' });
      break;
    }
    case 'i_kesis': {   // sonsuz kesiş: hedefin çevresinde hızla dönüp art arda kesme, sonda büyük kızıl patlama
      if (ctx.caster && ctx.caster.isStaff) staffFlourish(ctx, '#ff6a3d', f, follow, T, 1.4);
      const RED = '#ff1a2a', DK = '#14060a', PU = '#8a3cff', SI = '#e8ecf5';
      swordFire(ctx.caster, 1.6, RED, 1.5);
      const t = T[0] || { x: f.x + Math.sin(face) * 3, z: f.z + Math.cos(face) * 3 };
      magicCircle(t.x, t.z, 3.2, RED, 1.5, { spin: 6, alpha: 0.7 }); magicCircle(t.x, t.z, 2.0, DK, 1.5, { spin: -8, alpha: 0.9 });
      const N = qn(12);
      for (let i = 0; i < N; i++) later(() => {
        const a = i * 2.4, r = 2.4, x = t.x + Math.sin(a) * r, z = t.z + Math.cos(a) * r;
        trail({ x: t.x + Math.sin(a - 2.4) * r, z: t.z + Math.cos(a - 2.4) * r }, { x, z }, i % 2 ? PU : RED, 10);
        emit(x, 1.0, z, { color: DK, size: 0.9, life: 0.45, alpha: 0.45, grow: 1 });
        const dir = Math.atan2(t.x - x, t.z - z);
        slashArc(t.x, 1.1 + (i % 3) * 0.12, t.z, dir + (i % 2 ? 0.8 : -0.8), 2.0, tc(i % 3 ? RED : SI), 0.2, { tilt: (i % 2 ? 1 : -1) * 0.9, sweep: 2.4, len: 2.6 });
        burst(t.x, 1.1, t.z, [RED, SI], 8, 6, { size: 0.2, life: 0.35 });
        if (i % 3 === 0) shakeCam(0.12, 0.15, t.x, t.z);
      }, 120 + i * 90);
      later(() => {   // son darbe: büyük kızıl enerji patlaması
        for (let i = 0; i < 4; i++) later(() => shockwave(t.x, t.z, sk.radius * (0.4 + i * 0.28), i % 2 ? SI : RED, 0.65), i * 100);
        flash(t.x, 1.6, t.z, RED, 110, 0.9); groundSlam(t.x, t.z, RED, sk.radius * 0.7, 1.1);
        burst(t.x, 1.2, t.z, [RED, SI, DK, PU], 80, 11, { size: 0.36, life: 0.85, up: 3, gravity: 5 });
        pillar(t.x, t.z, RED, 9, 0.9, { r: 0.9 }); spikes(t.x, t.z, RED, 12, sk.radius * 0.6, { rock: '#14060a', glow: 0.9, h: 1.4, dur: 1.0 });
        shakeCam(0.7, 0.6, t.x, t.z);
        for (const q of T) impact(q, RED, 1.6);
      }, 120 + N * 90 + 80);
      iHits(T, f, null, 600); iEnd(120 + N * 90 + 800, t.x, t.z, { r: sk.radius * 0.6, smoke: '#14060a', n: 36 });
      break;
    }
    // ----- solgun elf (mor-siyah gölge büyüsü) -----
    case 'e_golge': {   // gölge atılışı: başlangıçta duman patlaması, hedefin arkasında çift mor çapraz kesik
      later(() => swordFire(ctx.caster, 1.2, c, 1.3), 120);
      smokePuff(f.x, f.z, '#2a0808', 30); burst(f.x, 1, f.z, ['#d81e1e', '#2a0808'], 24, 5, { size: 0.3, life: 0.6 });
      for (const t of T) {
        later(() => {
          smokePuff(f.x, f.z, '#5a1010', 20); flash(f.x, 1.3, f.z, c, 45, 0.5);
          slashArc(t.x, 1.1, t.z, face + 0.6, 2.0, tc('#ffd0c0'), 0.28, { tilt: 0.7, sweep: 2.4, len: 2.6 });
          slashArc(t.x, 1.1, t.z, face - 0.6, 2.0, c, 0.34, { tilt: -0.7, sweep: 2.4, len: 2.6 });
          burst(t.x, 1.1, t.z, [c, '#ffffff', '#2a0808'], 30, 7, { size: 0.26, life: 0.5 });
          impact(t, c, 1.2); shakeCam(0.2, 0.25, t.x, t.z);
        }, 120);
      }
      break;
    }
    case 'e_kilic':    // şeytan kılıcı: karakteri ve kılıcı saran mor alevler, yükselen kara-mor halkalar
      swordFire(ctx.caster, 2.4, c, 1.6);
      flash(f.x, 1.5, f.z, c, 45, 0.9);
      charge(follow, null, c, 0.3, 30);
      if (follow) {
        magicCircle(f.x, f.z, 2.4, '#2a0808', 1.4, { follow, spin: -2.5, alpha: 0.9 });
        magicCircle(f.x, f.z, 1.6, c, 1.2, { follow, spin: 4 });
        runeRings(follow, c, 1.4);
        orbit(follow, '#ffb09a', 1.6, 6, 1.1, 1.3);
        repeat(34, 0.035, (i) => { flames(follow.x + Math.sin(i) * 0.5, follow.z + Math.cos(i) * 0.5, ['#d81e1e', '#ff7a5a', '#2a0808'], 3, { r: 0.5, power: 1.1 }); });
        later(() => pillar(follow.x, follow.z, c, 5, 0.9), 150);
      }
      break;
    case 'e_ruh':      // ruh emişi: hedefte mor girdap, ruh küreleri akıp sana dolar
      for (const t of T) {
        tornado({ x: t.x, z: t.z }, '#7a1a1a', 0.8, 1.0, 2.6); impact(t, c);
        magicCircle(t.x, t.z, 1.7, c, 1.0, { spin: -6, alpha: 0.85 });
        for (let i = 0; i < 7; i++) later(() => projectile({ x: t.x + rnd(-0.4, 0.4), y: 1.3, z: t.z + rnd(-0.4, 0.4) }, { x: (follow || f).x, y: 1.2, z: (follow || f).z }, i % 2 ? '#ffd0c0' : c, { speed: 12, r: 0.17, arc: 1.5 }), i * 70);
      }
      later(() => { const e = follow || f; flash(e.x, 1.2, e.z, '#ffd0c0', 40, 0.5); burst(e.x, 1.2, e.z, [c, '#ffffff', '#ffb09a'], 34, 4, { size: 0.24, life: 0.55 }); shockwave(e.x, e.z, 1.8, c, 0.45); }, 640);
      break;
    case 'e_kure': {   // karanlık küre: mor-siyah dev küre fırlar, çarpınca küçük kara delik gibi patlar
      const to0 = T[0] || { x: f.x + Math.sin(face) * 7, z: f.z + Math.cos(face) * 7 };
      charge(follow, hand, c, 0.25, 22);
      flash(hand.x, hand.y, hand.z, c, 40, 0.5);
      later(() => projectile(hand, { x: to0.x, y: 1.1, z: to0.z }, '#e02a2a', { speed: 15, r: 0.55, arc: 0.5, onHit: () => {
        for (const t of (T.length ? T : [to0])) {
          flash(t.x, 1.1, t.z, c, 60, 0.7); shockwave(t.x, t.z, sk.radius * 0.7, c, 0.6);
          burst(t.x, 1.0, t.z, [c, '#ffffff', '#2a0808', '#ff7a5a'], 40, 8, { size: 0.3, life: 0.65 });
          magicCircle(t.x, t.z, 2.2, c, 0.9, { spin: 5 });
          spikes(t.x, t.z, c, 8, 1.8, { rock: '#1e1626', glow: 0.9, h: 1.1, dur: 0.9 });
          impact(t, c, 1.3);
        }
        shakeCam(0.25, 0.3, to0.x, to0.z);
      } }), 220);
      break;
    }
    case 'e_bosluk':   // boşluk patlaması: önce içe çeken girdap, sonra halka halka mor patlama
      magicCircle(f.x, f.z, sk.radius, '#2a0808', 1.2, { spin: -4, alpha: 0.9 });
      for (let i = 0; i < 40; i++) later(() => { const a = Math.random() * 6.28, r = sk.radius * 0.9; emit(f.x + Math.cos(a) * r, rnd(0.3, 2), f.z + Math.sin(a) * r, { vx: -Math.cos(a) * 9, vy: 0.5, vz: -Math.sin(a) * 9, color: i % 2 ? c : '#ff7a5a', size: 0.24, life: 0.45, drag: 1 }); }, i * 8);
      later(() => {
        for (let i = 0; i < 4; i++) later(() => shockwave(f.x, f.z, sk.radius * (0.5 + i * 0.28), i % 2 ? '#ffb09a' : c, 0.6), i * 110);
        flash(f.x, 1.5, f.z, c, 90, 0.9); groundSlam(f.x, f.z, c, sk.radius * 0.8, 1.3);
        burst(f.x, 1.2, f.z, [c, '#ffffff', '#2a0808', '#ff7a5a'], 60, 10, { size: 0.34, life: 0.8, up: 2 });
        spikes(f.x, f.z, c, 16, sk.radius * 0.8, { rock: '#1e1626', glow: 0.9, h: 1.5, dur: 1.2 });
        shakeCam(0.45, 0.5, f.x, f.z);
        for (const t of T) impact(t, c, 1.3);
      }, 420);
      break;
    case 'e_hayalet': { // hayalet kesik: hedeflerin etrafında gölge klonlar belirir, art arda kesip kaybolur
      swordFire(ctx.caster, 1.6, c, 1.3);
      charge(follow, null, c, 0.25, 20);
      const list = T.length ? T : [{ x: f.x + Math.sin(face) * 3, z: f.z + Math.cos(face) * 3 }];
      list.forEach((t, ti) => {
        for (let k = 0; k < 3; k++) later(() => {
          const a = face + (k - 1) * 2.1 + ti, cx = t.x + Math.sin(a) * 1.8, cz = t.z + Math.cos(a) * 1.8;
          smokePuff(cx, cz, '#5a1010', 14); flash(cx, 1.2, cz, c, 35, 0.4);
          burst(cx, 1.1, cz, [c, '#2a0808'], 14, 4, { size: 0.28, life: 0.5, up: 1.5 });
          for (let j = 0; j < 8; j++) emit(cx + rnd(-0.25, 0.25), 0.2 + j * 0.24, cz + rnd(-0.25, 0.25), { vy: 0.4, color: j % 2 ? '#2a0808' : '#ff3b2f', size: 0.34, life: 0.45, drag: 2 });   // klon silueti
          later(() => {
            slashArc(t.x, 1.1, t.z, a + Math.PI, 1.9, k === 1 ? tc('#ffd0c0') : c, 0.28, { tilt: (k - 1) * 0.8, sweep: 2.4, len: 2.4 });
            burst(t.x, 1.1, t.z, [c, '#ffffff'], 18, 6, { size: 0.24, life: 0.4 });
            if (k === 2) impact(t, c, 1.2);
          }, 120);
        }, 90 + k * 150 + ti * 60);
      });
      break;
    }
    case 'e_zirh':     // şeytan zırhı: karakteri saran mor kalkan küresi, dönen rün halkaları
      flash(f.x, 1.4, f.z, c, 50, 0.9); charge(follow, null, c, 0.3, 28);
      if (follow) {
        magicCircle(f.x, f.z, 2.6, c, 1.5, { follow, spin: 3 });
        magicCircle(f.x, f.z, 1.7, '#2a0808', 1.3, { follow, spin: -5, alpha: 0.9 });
        runeRings(follow, c, 1.6, 1.3); runeRings(follow, '#ffb09a', 1.2, 1.0);
        orbit(follow, '#ff5a4a', 1.8, 8, 1.2, 1.1);
        for (let i = 0; i < 16; i++) later(() => { const a = i * 0.8, y = 0.2 + (i % 8) * 0.22; emit(follow.x + Math.cos(a) * 0.85, y, follow.z + Math.sin(a) * 0.85, { vx: -Math.sin(a) * 2.5, vy: 0.3, vz: Math.cos(a) * 2.5, color: i % 2 ? c : '#ffd0c0', size: 0.26, life: 0.7, drag: 1.5 }); }, i * 30);
      }
      break;
    case 'e_kiyamet': { // kıyamet: gök kararır, dev kanatlar açılır (oyunda), ardından devasa mor enerji patlaması
      swordFire(ctx.caster, 3.2, c, 2.0);
      charge(follow, null, c, 0.7, 60);
      magicCircle(f.x, f.z, sk.radius, '#2a0808', 2.2, { spin: 2, alpha: 0.95 });
      magicCircle(f.x, f.z, sk.radius * 0.65, c, 2.0, { spin: -3 });
      if (follow) { runeRings(follow, c, 1.8, 1.6); orbit(follow, '#ffd0c0', 1.8, 10, 1.5, 1.5); }
      for (let i = 0; i < 6; i++) later(() => lightning({ x: f.x + rnd(-sk.radius, sk.radius) * 0.8, y: 14, z: f.z + rnd(-sk.radius, sk.radius) * 0.8 }, { x: f.x + rnd(-2, 2), y: 0.2, z: f.z + rnd(-2, 2) }, i % 2 ? '#ffd0c0' : c, 0.45), 200 + i * 120);
      later(() => {
        flash(f.x, 2, f.z, '#ffffff', 140, 0.5); pillar(f.x, f.z, c, 16, 1.4); pillar(f.x, f.z, '#ffd0c0', 12, 1.0);
        for (let i = 0; i < 5; i++) later(() => shockwave(f.x, f.z, sk.radius * (0.35 + i * 0.22), i % 2 ? '#ffd0c0' : c, 0.8), i * 120);
        groundSlam(f.x, f.z, c, sk.radius, 1.8);
        burst(f.x, 1.5, f.z, [c, '#ffffff', '#2a0808', '#ff7a5a'], 110, 13, { size: 0.42, life: 1.0, up: 3 });
        spikes(f.x, f.z, c, 22, sk.radius * 0.85, { rock: '#1e1626', glow: 1, h: 2.2, dur: 1.6 });
        for (let i = 0; i < 24; i++) later(() => { const a = Math.random() * 6.28, r = Math.random() * sk.radius; flames(f.x + Math.cos(a) * r, f.z + Math.sin(a) * r, [c, '#ff7a5a', '#2a0808'], 4, { r: 0.7, power: 1.2 }); }, i * 45);
        shakeCam(0.8, 0.9, f.x, f.z);
        for (const t of T) { impact(t, c, 1.6); flash(t.x, 1.4, t.z, c, 60, 0.6); }
      }, 900);
      break;
    }
    default:
      // bilinmeyen beceri: türüne göre genel görünüm
      charge(follow, null, c, 0.25);
      if (sk.target === 'aoe' || sk.target === 'front' || sk.target === 'dash') { shockwave(f.x, f.z, sk.radius || 3, c, 0.6); burst(f.x, 1, f.z, c, 30, 6, { flat: true }); }
      else if (sk.target === 'self' || sk.target === 'heal') { for (const t of T) magicCircle(t.x, t.z, 2, c, 1.0); }
      else for (const t of T) projectile(hand, { x: t.x, y: 1.1, z: t.z }, c, { onHit: () => impact(t, c) });
  }
  // yer sallanması: alan/atılış/öne vuruş becerilerinde zemin çatlar ve kamera sarsılır (becerinin kendi sarsıntısına ek)
  if (sk.target === 'aoe' || sk.target === 'front' || sk.target === 'dash') {
    const amp = (sk.target === 'aoe' ? 0.32 : 0.22) * Math.min(1.5, K);
    later(() => { shakeCam(amp, 0.35, f.x, f.z); burst(f.x, 0.2, f.z, ['#3a2a20', '#6b5a44', '#8a7a62'], 18, 5, { up: 3, size: 0.28, life: 0.7, gravity: 12 }); }, 260);
  }
  // buff becerilerinde etki süresince karakterde aura kalır
  if (sk.buff && sk.buff.dur) for (const t of T) if (t.obj) addAura(t.obj, c, sk.buff.dur, sk.key);
}
// beceri sırasında karakter hareketi: dönme, sıçrama, öne atılma, büyü pozu
// cast: 'raise' iki kol havaya, 'push' sağ kol öne (büyü/şifa), 'bow' yay germe
export function skillPose(sk) {
  if (sk.key === 's_firtina' || sk.key === 'n_yagmur' || sk.key === 'm_kukreme' || sk.key === 'u_alev') return { spin: sk.key === 's_firtina' ? 0.9 : 0.5 };
  if (sk.key === 'e_kiyamet') return { jump: 0.7, cast: 'raise' };
  if (sk.key === 'e_bosluk') return { spin: 0.6 };
  if (sk.key.startsWith('w_')) return {};
  if (sk.target === 'dash') return { lunge: 0.35 };
  if (sk.key.startsWith('o_') && sk.target !== 'self') return { bow: true };
  if (sk.target === 'self') return { jump: 0.5, cast: 'raise' };
  if (sk.target === 'heal') return { cast: 'raise' };
  if (sk.combo == null) return { cast: 'push' };
  return {};
}

// ---------- boss saldırıları: türüne göre görünür vuruş ----------
// from: boss gövdesinin ortası, to: hedefin ayak noktası, shape: yaratığın şekli
export function bossStrike(from, to, color, shape, scale = 1, hasBreath = false) {
  if (!scene) return;
  color = tc(color || '#ff6a3d');
  const dx = to.x - from.x, dz = to.z - from.z, d = Math.max(0.5, Math.hypot(dx, dz)), dir = Math.atan2(dx, dz);
  const s = Math.min(1.6, Math.max(0.8, scale));
  if (shape === 'golem' || shape === 'bear' || shape === 'frog' || shape === 'boar') {
    // ağır gövdeli: hedefin üstüne yumruk/gövde vuruşu, yer çatlar
    groundSlam(to.x, to.z, color, 2.2 * s, 0.6);
    pillar(to.x, to.z, color, 2.4, 0.35, { r: 0.6 });
  } else if (shape === 'ghost' || shape === 'skeleton') {
    // büyücü: hedefe yıldırım, altında büyü çemberi patlar
    lightning({ x: from.x, y: from.y + 0.8, z: from.z }, { x: to.x, y: 1.0, z: to.z }, color, 0.35);
    magicCircle(to.x, to.z, 1.6 * s, color, 0.7);
    shockwave(to.x, to.z, 2.4 * s, color, 0.5);
    burst(to.x, 1.0, to.z, [color, '#ffffff'], 26, 6, { size: 0.3, life: 0.5 });
    flash(to.x, 1.2, to.z, color, 30, 0.3);
  } else if (shape === 'dragon') {
    // ejder: (alev nefesi ayrıca) pençe dalgası ve hedefte patlama
    if (!hasBreath) for (let i = 0; i < 30; i++) emit(from.x + dx / d, from.y, from.z + dz / d, { vx: dx / d * rnd(7, 11) + rnd(-1.4, 1.4), vy: rnd(-0.4, 1), vz: dz / d * rnd(7, 11) + rnd(-1.4, 1.4), color: i % 3 ? color : '#ffd23f', size: rnd(0.35, 0.65), life: rnd(0.3, 0.5), drag: 2, grow: 1.2 });
    shockwave(to.x, to.z, 2.6 * s, color, 0.55);
    burst(to.x, 0.6, to.z, [color, '#ffd23f', '#ffffff'], 34, 7, { up: 2, size: 0.35, life: 0.6, gravity: 6 });
    flash(to.x, 1.0, to.z, color, 45, 0.35);
  } else {
    // savaşçı/yırtıcı: hedefe uçan kılıç/pençe dalgası, çarpınca kıvılcım ve halka
    shockwave(to.x, to.z, 1.8 * s, color, 0.45);
    burst(to.x, 1.0, to.z, [color, '#ffffff'], 22, 6, { size: 0.28, life: 0.45 });
    flash(to.x, 1.0, to.z, color, 30, 0.3);
  }
}

// ======================================================================
// Unity "Free Game VFX" dokularıyla yapılan efektler (dokular fx/vt_*.webp)
// ======================================================================
const VT = {};
function vt(name) {
  if (VT[name]) return VT[name];
  const t = new THREE.TextureLoader().load(`fx/vt_${name}.webp`);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return (VT[name] = t);
}
// dokulu tek kare: kameraya dönük (ya da yere yatık), büyür ve söner
function vtQuad(name, color, size, x, y, z, dur, o = {}) {
  if (!scene || !camera) return;
  const mat = new THREE.MeshBasicMaterial({ map: vt(name), color, ...add(), opacity: 1 });
  const m = new THREE.Mesh(qiGeo, mat), roll = o.roll != null ? o.roll : 0, g0 = o.g0 == null ? 0.6 : o.g0, bright = o.bright || 1;
  m.position.set(x, y, z);
  addFx(m, dur, (k) => {
    if (o.flat) { m.rotation.set(-Math.PI / 2, 0, 0); m.rotateZ(roll + (o.spin || 0) * k); }
    else { m.quaternion.copy(camera.quaternion); m.rotateZ(roll + (o.spin || 0) * k); }
    m.scale.setScalar(size * (g0 + (1 - g0) * Math.min(1, k * 3.5)) * (o.swell ? 1 + o.swell * k : 1));
    if (o.rise) m.position.y = y + o.rise * k;
    if (o.vx || o.vz) { m.position.x = x + (o.vx || 0) * k * dur; m.position.z = z + (o.vz || 0) * k * dur; }
    mat.opacity = Math.min(1, k * 8) * Math.pow(1 - k, o.fade || 1.3) * bright;
  });
}
// yıldız parıltısı (tüm becerilerin vuruş noktasında)
export function vtStar(x, y, z, color, size = 2, dur = 0.38) {
  vtQuad('star', color, size, x, y, z, dur, { roll: Math.random() * 6, spin: 1.2, g0: 0.5, fade: 1.6 });
}
// dikey ışık sütunu (kılıç +9'da mavi, iksirde pembe): iki çapraz düzlem, yukarı akan çizgiler
const BEAM_U = { value: 0 }, beamCache = {};
export const beamTick = (t) => { BEAM_U.value = t; };
export function makeBeam(color, h = 2.6, w = 0.7) {
  const key = color + (BRIGHT ? 'b' : 'a');
  const mat = beamCache[key] || (beamCache[key] = new THREE.ShaderMaterial({
    uniforms: { uT: BEAM_U, uC: { value: new THREE.Color(color) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: BRIGHT ? THREE.NormalBlending : THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vUv; uniform float uT; uniform vec3 uC;
      void main(){
        float x = abs(vUv.x - 0.5) * 2.0;
        float core = pow(1.0 - x, 2.4);
        float streak = 0.55 + 0.45 * sin(vUv.x * 46.0 + vUv.y * 9.0 - uT * 7.0) * sin(vUv.x * 21.0 - uT * 2.3);
        float up = pow(1.0 - vUv.y, 1.25) * smoothstep(0.0, 0.05, vUv.y);
        float a = core * up * streak;
        gl_FragColor = vec4(mix(uC, vec3(1.0), core * 0.55), a);
      }` }));
  mat.userData.shared = true;
  const geo = new THREE.PlaneGeometry(w, h); geo.translate(0, h / 2, 0); geo.userData.shared = true;
  const g = new THREE.Group(), a = new THREE.Mesh(geo, mat), b = new THREE.Mesh(geo, mat);
  b.rotation.y = Math.PI / 2; a.renderOrder = b.renderOrder = 7;
  g.add(a, b); return g;
}
// yere vurunca açılan alev: çatlak alev izi + dönen lav + kenarda yükselen alev dilleri
export function vtGroundFlame(x, z, size = 5, dur = 2.2) {
  if (!scene) return;
  vtQuad('decal', '#ffffff', size * 1.5, x, 0.07, z, dur, { flat: true, roll: Math.random() * 6, g0: 0.35, fade: 1.8, bright: 1.1 });
  vtQuad('lava', '#ff8a3a', size * 1.1, x, 0.1, z, dur * 0.8, { flat: true, spin: 1.4, g0: 0.3, fade: 1.5, bright: 0.7 });
  vtQuad('glow', '#ff7a2a', size * 1.6, x, 0.5, z, dur * 0.6, { g0: 0.4, fade: 1.2, bright: 0.9 });
  for (let i = 0; i < 9; i++) later(() => {
    const a = (i / 9) * 6.283 + Math.random() * 0.4, r = size * (0.35 + Math.random() * 0.25);
    vtQuad('flameband', i % 2 ? '#ff8a2a' : '#ffb347', size * 0.55, x + Math.sin(a) * r, 0.9, z + Math.cos(a) * r, 1.0 + Math.random() * 0.5, { rise: 0.7, g0: 0.4, roll: Math.random() * 0.3 - 0.15 });
  }, i * 70);
}
// ateş topu: dönen lav küresi, parlama ve kuyruk; hedefte yer alevi
export function vtFireball(from, to, color = '#ff7a2a', onHit) {
  if (!scene || !camera) return;
  const dx = to.x - from.x, dz = to.z - from.z, d = Math.max(0.5, Math.hypot(dx, dz)), dur = Math.max(0.3, d / 17);
  const g = new THREE.Group();
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 10), new THREE.MeshBasicMaterial({ map: vt('lava'), color: '#ffb060', ...add() }));
  const gl = new THREE.Mesh(qiGeo, new THREE.MeshBasicMaterial({ map: vt('glow'), color, ...add(), opacity: 0.9 }));
  gl.scale.setScalar(2.4); g.add(ball, gl);
  g.position.set(from.x, from.y || 1.3, from.z);
  const y0 = from.y || 1.3;
  addFx(g, dur, (k, dt) => {
    g.position.x = from.x + dx * k; g.position.z = from.z + dz * k; g.position.y = y0 + Math.sin(k * Math.PI) * 0.4 - k * (y0 - 1.0);
    ball.rotation.x += dt * 7; ball.rotation.y += dt * 4; gl.quaternion.copy(camera.quaternion); gl.scale.setScalar(2.2 + Math.sin(k * 40) * 0.25);
    for (let i = 0; i < 3; i++) emit(g.position.x - dx / d * i * 0.2, g.position.y - 0.05, g.position.z - dz / d * i * 0.2, { vx: rnd(-0.6, 0.6) - dx / d * 2, vy: rnd(0.2, 1.2), vz: rnd(-0.6, 0.6) - dz / d * 2, color: i % 2 ? color : '#ffd23f', size: rnd(0.3, 0.6), life: rnd(0.3, 0.5), drag: 2, grow: 0.8 });
  }, { onEnd: () => {
    vtGroundFlame(to.x, to.z, 3.6, 1.8);
    burst(to.x, 1.0, to.z, [color, '#ffd23f', '#ffffff'], 30, 8, { size: 0.34, life: 0.6, gravity: 5 });
    shockwave(to.x, to.z, 3.2, color, 0.5); flash(to.x, 1.2, to.z, color, 70, 0.4);
    shakeFn && shakeFn(0.3, 0.3, to.x, to.z);
    onHit && onHit();
  } });
}
// ağızdan uzanan alev dilleri (ejder/kurbağa nefesi): dokulu alev şeritleri ileri akar
export function vtFlameJet(from, to, color = '#ff7a2a', len = 8, rise = 0.3) {
  if (!scene || !camera) return;
  const dx = to.x - from.x, dz = to.z - from.z, d = Math.max(0.1, Math.hypot(dx, dz)), nx = dx / d, nz = dz / d;
  let acc = 0;
  addFx(null, 0.8, (k, dt) => {
    acc += dt;
    while (acc > 0.045) {
      acc -= 0.045;
      const L = len * (0.5 + Math.random() * 0.6);
      vtQuad('flameband', Math.random() < 0.35 ? '#ffd23f' : color, 1.4 + Math.random() * 0.8, from.x + nx * 0.8, from.y, from.z + nz * 0.8, 0.55,
        { rise: rise * 6 + 1.2, vx: nx * L / 0.55, vz: nz * L / 0.55, swell: 2.4, g0: 0.4, roll: Math.random() * 0.5 - 0.25, fade: 1.1 });
    }
  });
}
// iksir içince: pembe ışık sütunu, yükselen yıldızlar ve halka
export function vtPotion(pos, color = '#ff6ad8') {
  if (!scene) return;
  const b = makeBeam(color, 3.4, 1.7); b.position.set(pos.x, 0, pos.z);
  addFx(b, 1.1, (k) => { b.scale.set(1 - k * 0.35, 1, 1 - k * 0.35); b.position.x = pos.x; b.position.z = pos.z; });
  vtQuad('ring', color, 2.6, pos.x, 0.08, pos.z, 0.9, { flat: true, g0: 0.2, fade: 1.2 });
  vtQuad('glow', color, 2.2, pos.x, 0.9, pos.z, 0.7, { g0: 0.5 });
  for (let i = 0; i < 6; i++) later(() => vtQuad('star', i % 2 ? '#ffffff' : color, 0.7 + Math.random() * 0.5, pos.x + rnd(-0.5, 0.5), 0.3, pos.z + rnd(-0.5, 0.5), 0.8, { rise: 2.2 + Math.random(), g0: 0.6, spin: 2, roll: Math.random() * 6 }), i * 90);
}

// ======================= ASA (İmparatoriçe): sürekli büyü parıltısı + skill varyantları =======================
const _st = new THREE.Vector3();
// asanın ucunda yüzen sihir: kıvılcımlar, dönen ışık noktaları, ara sıra yıldız parlaması (her karede çağrılır)
export function staffMagic(wMesh, spec, t, dt) {
  if (!wMesh || !wMesh.parent || !spec || !scene) return;
  spec.acc = (spec.acc || 0) + dt;
  const step = spec.big ? 0.04 : 0.07;
  if (spec.acc < step) return;
  spec.acc = 0;
  const col = spec.col || '#c58bff', cols = [col, '#ffffff', spec.big ? '#ffd86b' : col];
  _st.set(0, spec.tip, 0); wMesh.localToWorld(_st);
  const ox = _st.x, oy = _st.y, oz = _st.z;
  if (Math.random() < FXQ) emit(ox + rnd(-0.06, 0.06), oy + rnd(-0.05, 0.1), oz + rnd(-0.06, 0.06), { vx: rnd(-0.4, 0.4), vy: rnd(0.4, 1.3), vz: rnd(-0.4, 0.4), color: cols[(Math.random() * 3) | 0], size: rnd(0.12, 0.24), life: 0.7, drag: 1.2, grow: -0.1 });
  if (spec.big) {
    // iki yörüngede dönen ışık noktası + gövde boyunca akan kıvılcım
    for (let j = 0; j < 2; j++) {
      const a = t * 5 + j * Math.PI, r = 0.2 + 0.05 * Math.sin(t * 3 + j);
      emit(ox + Math.cos(a) * r, oy + Math.sin(t * 4 + j) * 0.1, oz + Math.sin(a) * r, { color: j ? '#ffd86b' : col, size: 0.16, life: 0.35, drag: 2 });
    }
    spec.gl = (spec.gl || 0) + 1;
    if (spec.gl % 3 === 0) vtQuad('glow', col, 0.75 + 0.15 * Math.sin(t * 6), ox, oy, oz, 0.14, { g0: 0.5, bright: 0.9 });
    if (spec.gl % 22 === 0) vtStar(ox, oy, oz, '#ffffff', 1.4, 0.45);
    if (Math.random() < 0.5 * FXQ) { _st.set(0, spec.tip * Math.random(), 0); wMesh.localToWorld(_st); emit(_st.x, _st.y, _st.z, { vy: rnd(0.2, 0.7), color: cols[(Math.random() * 3) | 0], size: 0.1, life: 0.5, drag: 1.5 }); }
  }
}
const _sg = new THREE.Vector3();
function staffTipWorld(caster, fallback) {
  const w = caster && caster.wMesh, sp = caster && caster.staffSpec;
  if (!w || !w.parent || !sp) return fallback;
  _sg.set(0, sp.tip, 0); w.localToWorld(_sg);
  return { x: _sg.x, y: _sg.y, z: _sg.z };
}
// asa yere vurulur: yukarı toplanan ışık → sert vuruş → halka halka alev, yer çatlağı, alev sütunları, ileri alev dili
function staffSlam(sk, ctx, f, face, T, fwd, follow) {
  const FIRE = '#ff7a2a', GOLD = '#ffd23f', RED = '#ff3b1f', VI = '#c58bff';
  const R = sk.radius || 9;
  // 1) toplanma: asanın ucuna ışık akar, ayakta rün halkası
  const tip0 = staffTipWorld(ctx.caster, { x: f.x, y: 2.2, z: f.z });
  magicCircle(f.x, f.z, 2.6, VI, 0.6, { follow, spin: 5, alpha: 0.7 });
  gather(ctx.caster, follow, [VI, GOLD, '#ffffff'], 0.4, 30);
  repeat(qn(14), 0.03, (i) => { const a = i * 0.9; emit(f.x + Math.cos(a) * 1.1, 0.1, f.z + Math.sin(a) * 1.1, { vx: -Math.sin(a) * 2, vy: 3 + Math.random() * 2, vz: Math.cos(a) * 2, color: i % 2 ? VI : GOLD, size: 0.24, life: 0.8, drag: 1.5 }); });
  later(() => { const p = staffTipWorld(ctx.caster, tip0); vtStar(p.x, p.y, p.z, '#ffffff', 2.4, 0.5); flash(p.x, p.y, p.z, FIRE, 60, 0.45); const b = makeBeam(FIRE, 2.2, 0.5); b.position.set(f.x, 0, f.z); addFx(b, 0.5, (k) => { b.position.x = (follow || f).x; b.position.z = (follow || f).z; b.scale.set(1 + k, 1 + k * 0.5, 1 + k); }); }, 260);
  // 2) darbe anı (karakter yere iniyor)
  later(() => {
    const p = staffTipWorld(ctx.caster, { x: fwd(1.2).x, y: 0.3, z: fwd(1.2).z });
    const hx = fwd(1.3).x, hz = fwd(1.3).z;
    flash(hx, 0.6, hz, FIRE, 140, 0.7); vtStar(hx, 0.7, hz, '#ffffff', 4.2, 0.5);
    shakeCam(0.9, 0.55, f.x, f.z);
    groundSlam(f.x, f.z, FIRE, R * 0.55, 1.0);
    // halka halka büyüyen alev şok dalgaları
    for (let i = 0; i < 4; i++) later(() => { shockwave(f.x, f.z, R * (0.35 + i * 0.28), i % 2 ? GOLD : FIRE, 0.65); vtQuad('ring', i % 2 ? GOLD : FIRE, R * (0.5 + i * 0.4), f.x, 0.09, f.z, 0.7, { flat: true, g0: 0.2, fade: 1.4, bright: 1.1 }); }, i * 90);
    vtGroundFlame(f.x, f.z, R * 0.55, 2.8);
    // her yöne yer çatlağı, içinden alev
    for (let i = 0; i < 8; i++) { const a = face + (i / 8) * 6.283; fissure(f.x, f.z, a, R * 0.55, i % 2 ? RED : FIRE, { n: 5, spread: 0.5, dur: 1.6 }); }
    // ileri dev alev dalgası: üç alev dili + alev ateş topları
    const tgt = fwd(R * 1.05);
    for (let i = -1; i <= 1; i++) { const q = { x: tgt.x + Math.cos(face) * i * 2.2, z: tgt.z - Math.sin(face) * i * 2.2 }; vtFlameJet({ x: f.x, y: 0.3, z: f.z }, q, i ? FIRE : GOLD, R * 0.95, 0.3); }
    for (let i = 1; i <= 6; i++) { const q = fwd(i * R / 6.2); later(() => { vtGroundFlame(q.x, q.z, 2.6 + i * 0.25, 1.6); pillar(q.x, q.z, FIRE, 3.4 + (i % 2) * 1.3, 0.8, { r: 0.55 }); burst(q.x, 0.4, q.z, [FIRE, GOLD, RED], 12, 6, { size: 0.3, life: 0.6, gravity: 4, up: 4 }); shockwave(q.x, q.z, 1.8, FIRE, 0.35); }, i * 55); }
    burst(f.x, 0.5, f.z, [FIRE, GOLD, '#ffffff', RED], 70, 12, { size: 0.36, life: 0.9, up: 3, gravity: 4 });
    spikes(f.x, f.z, FIRE, 8, R * 0.5, { rock: '#2a0e08', glow: 0.8, h: 1.0, dur: 1.0 });
  }, 520);
  // 3) ateş topu yağmuru: gökten hedeflere
  const hitT = T.length ? T : [fwd(R * 0.6)];
  hitT.slice(0, 5).forEach((t, i) => later(() => { vtFireball({ x: t.x + rnd(-2, 2), y: 9, z: t.z + rnd(-2, 2) }, t, i % 2 ? FIRE : GOLD); }, 820 + i * 110));
  later(() => { for (const t of T) { impact(t, FIRE, 1.5); burst(t.x, 1.1, t.z, [FIRE, GOLD, '#ffffff'], 26, 8, { size: 0.3, life: 0.6, gravity: 4 }); flames(t.x, t.z, [FIRE, GOLD], 14, { r: 0.6 }); } }, 600);
  iHits(T, f, null, 620);
  iEnd(1700, fwd(R * 0.5).x, fwd(R * 0.5).z, { r: R * 0.4, smoke: '#2a0e08', n: 30 });
}
// asa varsa her skilin üstüne binen büyü katmanı: asa ucunda ışık patlaması, dönen büyü halkaları, yükselen kıvılcım ve yıldızlar
function staffFlourish(ctx, color, f, follow, T, big = 1) {
  const col = tc(color), GOLD = '#ffd86b';
  const p = staffTipWorld(ctx.caster, null);
  if (p) { vtStar(p.x, p.y, p.z, '#ffffff', 2.2 * big, 0.5); flash(p.x, p.y, p.z, col, 40 * big, 0.45); burst(p.x, p.y, p.z, [col, GOLD, '#ffffff'], qn(18), 4, { size: 0.2, life: 0.6 }); }
  magicCircle(f.x, f.z, 2.4 * big, col, 1.0, { follow, spin: -3, alpha: 0.55 });
  vtQuad('ring', col, 3.6 * big, f.x, 0.09, f.z, 0.9, { flat: true, g0: 0.2, fade: 1.2, bright: 1 });
  repeat(qn(18), 0.04, (i) => { const a = i * 1.1 + Math.random(); emit(f.x + Math.cos(a) * 1.3, 0.1, f.z + Math.sin(a) * 1.3, { vx: -Math.sin(a) * 2.4, vy: 2.5 + Math.random() * 2.5, vz: Math.cos(a) * 2.4, color: i % 3 === 0 ? GOLD : i % 3 === 1 ? col : '#ffffff', size: 0.2, life: 0.9, drag: 1.2 }); });
  for (const t of T) later(() => { vtStar(t.x, 1.2, t.z, col, 2.4 * big, 0.45); vtQuad('ring', col, 2.6 * big, t.x, 0.1, t.z, 0.6, { flat: true, g0: 0.2, fade: 1.2 }); burst(t.x, 1.1, t.z, [col, GOLD, '#ffffff'], qn(20), 6, { size: 0.24, life: 0.6, up: 2 }); }, 380);
}

// ======================================================================================
// DAELITHRA ATEŞ BECERİLERİ: d_yer (Cehennem Yer Darbesi), d_uclu (Kızıl Üçlü İnfaz), d_diz (Ejder Diz Kıran)
// Ortak alev gölgelendiricisi: gürültüyle (fbm) yukarı akan alev; siyah-kızıl-turuncu-sarı rampa. Mobilde 2 oktav.
// ======================================================================================
const FIRE_VS = 'varying vec2 vUv; varying vec3 vP; void main(){ vUv = uv; vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }';
const FIRE_FS = 'uniform float uT; uniform float uA; uniform float uSpd; uniform float uTaper; uniform float uBias; uniform vec2 uSc; uniform float uCyl; uniform float uOct; uniform float uHot; uniform float uRed; varying vec2 vUv; varying vec3 vP;' +
  'float h3(vec3 p){ p=fract(p*0.3183099+0.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }' +
  'float n3(vec3 x){ vec3 i=floor(x); vec3 f=fract(x); f=f*f*(3.0-2.0*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }' +
  'void main(){ float h=vUv.y; vec3 p; if(uCyl>0.5){ float a=vUv.x*6.2831853; p=vec3(cos(a)*uSc.x, sin(a)*uSc.x, h*uSc.y - uT*uSpd); } else { p=vec3(vUv.x*uSc.x, 0.0, h*uSc.y - uT*uSpd); }' +
  ' float n=n3(p)*0.6+n3(p*2.1+7.3)*0.4; if(uOct>2.5) n=n*0.85+n3(p*4.3+3.1)*0.15;' +
  ' float body=n*1.25 - h*uTaper + uBias; float a=smoothstep(0.05,0.45,body); a*=smoothstep(0.0,0.06,h)*smoothstep(1.0,0.82,h);' +
  ' vec3 c=mix(vec3(0.35,0.0,0.02),vec3(0.95,0.18,0.02),smoothstep(0.1,0.45,body)); c=mix(c,vec3(1.0,0.55,0.08),smoothstep(0.4,0.8,body)); c=mix(c,vec3(1.0,0.92,0.55),smoothstep(0.75,1.2,body)*uHot);' +
  ' if(uRed>0.5){ c=mix(vec3(0.25,0.0,0.02),vec3(0.9,0.03,0.06),smoothstep(0.1,0.5,body)); c=mix(c,vec3(1.0,0.2,0.18),smoothstep(0.45,0.9,body)); c=mix(c,vec3(1.0,0.72,0.7),smoothstep(0.8,1.3,body)*uHot); }' +
  ' gl_FragColor=vec4(c*a*uA*1.6, a*uA); }';
const _fireMats = [];
function fireMat(o = {}) {
  const m = new THREE.ShaderMaterial({
    uniforms: { uT: { value: Math.random() * 10 }, uA: { value: 1 }, uSpd: { value: o.spd || 2.2 }, uTaper: { value: o.taper == null ? 0.9 : o.taper }, uBias: { value: o.bias == null ? 0.18 : o.bias }, uSc: { value: new THREE.Vector2(o.sx || 1.6, o.sy || 2.2) }, uCyl: { value: o.cyl === false ? 0 : 1 }, uOct: { value: FXQ > 0.55 ? 3 : 2 }, uHot: { value: o.hot == null ? 0.55 : o.hot }, uRed: { value: o.red ? 1 : 0 } },
    vertexShader: FIRE_VS, fragmentShader: FIRE_FS, transparent: true, depthWrite: false, blending: BRIGHT ? THREE.NormalBlending : THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  _fireMats.push(m); return m;
}
const FIREC = ['#ff2a08', '#ff7a12', '#ffc03a', '#d01808'], SMOKE = '#140806';
// alev sütunu / kasırga: üstte genişleyen (rTop), açık silindir
function fireColumn(x, z, rBot, rTop, h, dur, o = {}) {
  const geo = new THREE.CylinderGeometry(rTop, rBot, h, FXQ > 0.55 ? 28 : 16, 1, true), mat = fireMat({ spd: o.spd || 2.6, taper: o.taper == null ? 0.8 : o.taper, bias: o.bias == null ? 0.25 : o.bias, sx: o.sx || 1.8, sy: o.sy || 2.4, red: o.red });
  const m = new THREE.Mesh(geo, mat); m.position.y = h / 2; const g = new THREE.Group(); g.position.set(x, 0, z); g.add(m);
  const e = addFx(g, dur, (k, dt, ee) => {
    const t = ee.t; mat.uniforms.uT.value += dt;
    if (ee.follow) g.position.set(ee.follow.x, 0, ee.follow.z);
    const grow = o.grow == null ? 0.5 : o.grow, up = sm3(c01(t / grow)), out = o.fade == null ? 0.4 : o.fade, fo = c01((dur - t) / out);
    g.scale.set(1 + (o.swell || 0) * k, up, 1 + (o.swell || 0) * k); mat.uniforms.uA.value = fo * (o.alpha || 1);
    m.rotation.y += dt * (o.rot || 3);
  }, { follow: o.follow, onEnd: () => { geo.dispose(); mat.dispose(); } });
  return { g, mat };
}
// düz alev yaprağı (kanat tüyü / alev sayfası): tabanı geniş, ucu sivri
function flameBlade(L, W, mat, bend = 0) {
  const geo = new THREE.PlaneGeometry(W, L, 2, 7), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const v = Math.max(0, (p.getY(i) + L / 2) / L); p.setX(i, p.getX(i) * (1 - Math.pow(v, 1.4) * 0.92)); p.setY(i, p.getY(i) + L / 2); p.setZ(i, bend * v * v * L); }
  geo.computeBoundingSphere(); const m = new THREE.Mesh(geo, mat); return m;
}
const fireBurst = (x, y, z, n, sp = 8, o = {}) => burst(x, y, z, FIREC, qn(n), sp, { size: 0.3, life: 0.9, up: 2, gravity: 2, ...o });
const embers = (x, y, z, n, r = 1.5, up = 4) => { for (let i = 0; i < qn(n); i++) emit(x + rnd(-r, r), y + rnd(0, 1), z + rnd(-r, r), { vx: rnd(-1, 1), vy: rnd(up * 0.5, up), vz: rnd(-1, 1), color: i % 3 ? '#ff9a1a' : '#ffd060', size: rnd(0.1, 0.22), life: rnd(0.9, 1.8), drag: 0.6 }); };
const groundGlow = (x, z, r, dur, col = '#ff3a0a') => { magicCircle(x, z, r, col, dur, { spin: 0.5, alpha: 0.55 }); flash(x, 1.5, z, '#ff5a1a', 120, dur * 0.8); };
const kasirgaSwordGeo = () => celestialBlade();
function scorch(x, z, r, dur) { magicCircle(x, z, r, '#7a1004', dur + 0.8, { spin: 0.1, alpha: 0.6 }); }
// kılıcın üstünde yanan alev sayfaları (karakterin elindeki kılıca bağlanır, bitince sökülür)
function swordFlame(caster, red = true) {
  const wR = caster && caster.wMesh; if (!wR) return null;
  const fm = fireMat({ cyl: false, sx: 2.0, sy: 1.6, spd: 4.5, taper: 0.45, bias: 0.4, red }), fl = flameBlade(1.6, 0.55, fm, 0.1); fl.position.y = 0.1;
  const f2 = fl.clone(); f2.rotation.y = Math.PI / 2; wR.add(fl, f2);
  return { wR, fm, dispose() { wR.remove(fl, f2); fl.geometry.dispose(); f2.geometry.dispose(); fm.dispose(); } };
}
const HOTC = ['#ff5a10', '#ffb030', '#ffe0a0'];
// ---- Daelithra kırmızı teması: yalnız kırmızı/koyu kırmızı/beyaz-pembe; sarı yok, taş parçası yok.
// Projedeki mevcut efektler kullanılır: CobaltVFX sayfaları (güneş/yıldız patlaması, şok dalgası, halkalar, alev, kıvılcım, duman), combat_vfx.glb, ışık sütunu.
const RDC = { core: '#ff2030', hot: '#ff5a5a', deep: '#a8000c', dark: '#3a0206', pale: '#ffc0c0' };
const RDH = [RDC.core, RDC.hot, RDC.pale];
const redEmbers = (x, y, z, n, r = 1.5, up = 4) => { for (let i = 0; i < qn(n); i++) emit(x + rnd(-r, r), y + rnd(0, 1), z + rnd(-r, r), { vx: rnd(-1, 1), vy: rnd(up * 0.5, up), vz: rnd(-1, 1), color: i % 3 ? RDC.core : RDC.hot, size: rnd(0.1, 0.22), life: rnd(0.9, 1.8), drag: 0.6 }); };
const redBurst = (x, y, z, n, sp = 12, o = {}) => burst(x, y, z, [RDC.core, RDC.hot, RDC.deep, RDC.pale], qn(n), sp, { size: 0.22, life: 0.8, up: 3, gravity: 4, ...o });
// havadan inen kılıç darbesi: yere çakılma anında kırmızı patlama (R yarıçap, power 0.6-1.6)
function redImpact(x, z, R, power = 1, face = 0) {
  for (const n of ['sunburst', 'starburst', 'shockwave', 'shockrings', 'flames', 'sparkles', 'smoke', 'explosionsim']) sheetReady(n);
  vfxGeo('SpikeBurst'); vfxGeo('ShockwaveRing');
  const gy = 0;
  sheetFx('sunburst', x, 1.4 * power, z, RDC.core, R * 1.5, 0.45, { spin: 0.6 });
  sheetFx('starburst', x, 1.1, z, RDC.hot, R * 1.1, 0.5, { spin: -0.9 });
  sheetFx('explosionsim', x, 1.3 * power, z, RDC.deep, R * 1.2, 0.8, { anim: true, grow: 0.4 });
  sheetFx('shockwave', x, 0.12, z, RDC.core, R * 2.3, 0.8, { flat: true, spin: 0.8 });
  sheetFx('shockrings', x, 0.14, z, RDC.hot, R * 1.7, 0.65, { flat: true, spin: -1.2 });
  meshFx('ShockwaveRing', x, 0.12, z, RDC.core, R * 1.1, 0.75); later(() => meshFx('ShockwaveRing', x, 0.12, z, RDC.hot, R * 0.8, 0.6), 110);
  meshFx('SpikeBurst', x, 0.05, z, RDC.deep, R * 0.55, 0.65);
  sheetFx('smoke', x, 0.8, z, '#2a0a0c', R * 1.2, 1.3, { rise: 1.8 });
  const n = FXQ > 0.55 ? 8 : 5;
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + 0.3, rr = R * 0.55; later(() => fireColumn(x + Math.cos(a) * rr, z + Math.sin(a) * rr, 0.55, 0.8, 3.6 * power, 0.7, { red: true, grow: 0.15, fade: 0.4, rot: 4, taper: 0.7 }), 60 + i * 25); }
  fireColumn(x, z, 1.2, 0.9, 7 * power, 0.75, { red: true, grow: 0.12, fade: 0.5, rot: 3, taper: 0.5, swell: 0.8 });
  pillar(x, z, RDC.core, 16 * power, 0.9, { r: 1.0 });
  flash(x, 1.2, z, '#ffffff', 170, 0.3); flash(x, 1.6, z, RDC.core, 170, 1.0);
  redBurst(x, 0.5, z, 60 * power, 13, { up: 5, gravity: 5 }); redEmbers(x, 0.3, z, 36, R * 0.5, 8);
  magicCircle(x, z, R * 0.9, RDC.deep, 1.8, { spin: 0.6, alpha: 0.7 }); scorch(x, z, R * 0.6, 2.2);
  shakeCam(1.3 * power, 0.8, x, z);
}
// ---------------------------------------------------------------- 1. CEHENNEM YER DARBESİ: havaya sıçrar, kılıç başın üstünde, çok sert yere çakar
// sunucu vuruşları 1.0 ve 1.3 sn: 0.2-0.65 yükseliş (kırmızı iz), 0.65-0.85 havada bekleyiş (kılıç alevlenir), 0.85-1.0 dalış, 1.0 çarpma
function cehennemYer(sk, ctx, f, face, follow, T) {   // ALEVLİ KILIÇ: kılıç iki elle kalkar (0.1-0.6), 1.0'de iner; çarpmada ileri yayılan alev dalgası
  const R = sk.radius, caster = ctx.caster, cp = follow || f, near = T.slice(0, 7), dx = Math.sin(face), dz = Math.cos(face), S = { x: cp.x + dx * 2.2, z: cp.z + dz * 2.2 };
  const sf = swordFlame(caster), wR = sf && sf.wR, rib = wR ? makeRibbon(RDC.core, RDC.pale, qn(30) + 6, 0.45) : null, A = new THREE.Vector3(), B = new THREE.Vector3();
  magicCircle(cp.x, cp.z, 2.2, RDC.deep, 1.0, { follow, spin: 3, alpha: 0.8 }); charge(follow, null, RDC.core, 0.6, qn(24));
  let did = 0, rows = 0;
  addFx(null, 2.2, (k, dt, e) => {
    const t = e.t, c = follow || f;
    if (sf) { sf.fm.uniforms.uT.value += dt; sf.fm.uniforms.uA.value = c01((t - 0.1) / 0.4) * c01((1.6 - t) / 0.4); }
    if (rib && wR.parent && t > 0.88 && t < 1.12) { tipPos(wR, 0, A); tipPos(wR, 1.5, B); rib.push(A.clone(), B.clone(), null); }
    if (t > 0.2 && t < 0.9 && Math.random() < 0.5) emit(c.x + rnd(-0.4, 0.4), rnd(1.5, 3.2), c.z + rnd(-0.4, 0.4), { vy: rnd(0.3, 1.2), color: Math.random() < 0.5 ? RDC.core : RDC.hot, size: rnd(0.12, 0.26), life: 0.5, drag: 1 });
    if (!did && t >= 1.0) {
      did = 1;
      redImpact(S.x, S.z, 3.2, 0.9, face);
      for (const q of near) hitFeel(q, c, RDH, 1.0);
    }
    if (did && rows < 8 && t >= 1.0 + rows * 0.045) {   // ileri koşan alev dalgası: yelpaze şeklinde sütun sıraları
      const d = 2.4 + rows * (R / 8) * 1.0, w = 0.7 + rows * 0.55; rows++;
      const n = Math.min(7, 1 + rows);
      for (let i = 0; i < n; i++) { const off = n === 1 ? 0 : (i / (n - 1) - 0.5) * 2 * w; fireColumn(c.x + dx * d - dz * off, c.z + dz * d + dx * off, 0.5, 0.7, 3.4, 0.6, { red: true, grow: 0.15, fade: 0.35, rot: 4, taper: 0.7 }); }
      sheetFx('flames', c.x + dx * d, 1.1, c.z + dz * d, RDC.core, 3 + rows * 0.3, 0.6, { anim: true });
      if (rows % 3 === 0) { shockwave(c.x + dx * d, c.z + dz * d, 2.2, RDC.hot, 0.4); shakeCam(0.4, 0.2, c.x, c.z); }
    }
  }, { onEnd: () => { if (sf) sf.dispose(); if (rib) rib.dispose(); } });
}
// ---------------------------------------------------------------- 2. KIZIL ÜÇLÜ İNFAZ (3 farklı kılıç darbesi)
// 0.38 sağdan sola yatay, 0.76 hızlı ters yatay, 1.42 havadan çapraz aşağı infaz
function kizilUclu(sk, ctx, f, face, follow, T) {   // KASIRGA KILIÇ: 3 tam dönüş; vuruşlar 0.45 / 0.95 / 1.45, her turda farklı kesik açısı
  const R = sk.radius, caster = ctx.caster, cp = follow || f, near = T.slice(0, 7);
  const sf = swordFlame(caster), wR = sf && sf.wR, rib = wR ? makeRibbon(RDC.core, RDC.pale, qn(60) + 10, 0.4) : null, A = new THREE.Vector3(), B = new THREE.Vector3();
  const tm = [0.45, 0.95, 1.45], tilt = [0, 0.8, -0.8], did = [0, 0, 0]; let ai = 0;
  magicCircle(cp.x, cp.z, 2.4, RDC.deep, 2.0, { follow, spin: 5, alpha: 0.85 }); charge(follow, null, RDC.core, 0.25, qn(14));
  addFx(null, 2.1, (k, dt, e) => {
    const t = e.t, c = follow || f, yw = caster && caster.group ? caster.group.rotation.y : face;
    if (sf) { sf.fm.uniforms.uT.value += dt; sf.fm.uniforms.uA.value = c01(t / 0.12) * c01((1.9 - t) / 0.3); }
    if (rib && wR.parent && t > 0.22 && t < 1.7) { tipPos(wR, 0, A); tipPos(wR, 1.5, B); rib.push(A.clone(), B.clone(), null); }
    if (t > 0.25 && t < 1.7 && t > 0.25 + ai * 0.12) { ai++; afterimage(caster, RDC.core, 0.3, c.x, c.z, yw, 0.35); }
    for (let i = 0; i < 3; i++) if (!did[i] && t >= tm[i]) {
      did[i] = 1;
      crescentWave(c.x, c.z, yw + Math.PI / 2, i === 1 ? RDC.hot : RDC.core, { r: 2.6 + i * 0.5, dist: 7, speed: 24, tilt: tilt[i], y: 1.1 + tilt[i] * 0.4 });
      crescentWave(c.x, c.z, yw - Math.PI / 2, RDC.pale, { r: 2.0 + i * 0.4, dist: 6, speed: 24, tilt: -tilt[i], y: 1.1 });
      shockwave(c.x, c.z, R * (0.5 + i * 0.2), RDC.core, 0.5); sheetFx('shockrings', c.x, 0.14, c.z, RDC.hot, R * 1.3, 0.55, { flat: true, spin: -2 });
      flash(c.x, 1.3, c.z, RDC.core, 100, 0.3); redBurst(c.x, 1.1, c.z, 30 + i * 14, 11, { up: 1.5 }); shakeCam(0.4 + i * 0.25, 0.25, c.x, c.z);
      if (i === 2) { sheetFx('sunburst', c.x, 1.4, c.z, RDC.core, R * 1.3, 0.45); meshFx('ShockwaveRing', c.x, 0.12, c.z, RDC.core, R * 0.9, 0.7); redEmbers(c.x, 0.3, c.z, 28, R * 0.4, 7); }
      for (const q of near) { hitFeel(q, c, RDH, 0.8 + i * 0.3); redBurst(q.x, 1.2, q.z, 10 + i * 5, 6); if (i === 2) { critBlast(q, RDH, 1.1); impact(q, RDC.core, 1.3); } }
    }
  }, { onEnd: () => { if (sf) sf.dispose(); if (rib) rib.dispose(); } });
}
// ---------------------------------------------------------------- 3. EJDER DİZ KIRAN
// 0-0.4 atılış, 0.42 kılıç darbesi, 0.6-0.95 kavrama, 1.18 diz darbesi + ejder patlaması, 1.7 savuran tekme
function fireDragon(x, z, dir, scale = 1) {
  const mat = fireMat({ spd: 4, taper: 0.1, bias: 0.02, sx: 2.6, sy: 1.8, hot: 0 }), dx = Math.sin(dir), dz = Math.cos(dir), px = dz, pz = -dx;
  const N = FXQ > 0.55 ? 14 : 9, segs = [], g = new THREE.Group();
  for (let i = 0; i < N; i++) { const r = Math.max(0.16, 0.62 - i * 0.03) * scale; const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.82, r, 1, 10, 1, true), mat); m.frustumCulled = false; g.add(m); segs.push(m); }
  const head = new THREE.Group(), snout = new THREE.Mesh(new THREE.ConeGeometry(0.55 * scale, 1.5 * scale, 10, 1, true), mat), jaw = new THREE.Mesh(new THREE.ConeGeometry(0.38 * scale, 1.2 * scale, 8, 1, true), mat);
  snout.rotation.x = -Math.PI / 2; snout.position.z = 0.75 * scale; jaw.rotation.x = -Math.PI / 2; jaw.position.set(0, -0.28 * scale, 0.55 * scale);
  head.add(snout, jaw);
  for (const sg of [-1, 1]) { const hn = new THREE.Mesh(new THREE.ConeGeometry(0.09 * scale, 0.9 * scale, 6, 1, true), mat); hn.position.set(0.3 * scale * sg, 0.45 * scale, -0.15 * scale); hn.rotation.set(-0.9, 0, -0.4 * sg); head.add(hn);
    const ey = new THREE.Mesh(new THREE.SphereGeometry(0.1 * scale, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff4b0', ...add() })); ey.position.set(0.28 * scale * sg, 0.18 * scale, 0.35 * scale); head.add(ey); }
  g.add(head); scene.add(g);
  const L = 7 * scale, P = (u, o) => {
    const lat = Math.sin(u * 7) * 1.0 * scale * (0.4 + u);
    o.set(x + dx * u * L + px * lat, groundFn(x, z) + Math.sin(Math.min(1, u) * Math.PI * 0.9) * 2.6 * scale + u * 1.6 * scale + 0.3, z + dz * u * L + pz * lat); return o;
  };
  const a = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3(), q = new THREE.Quaternion();
  addFx(null, 1.7, (k, dt, e) => {
    const t = e.t, h = sm3(c01(t / 0.85)), gs = 0.35 + 0.65 * sm3(c01(t / 0.25));
    mat.uniforms.uT.value += dt; mat.uniforms.uA.value = 0.6 * c01((1.6 - t) / 0.4);
    for (let i = 0; i < N; i++) {
      const u0 = Math.max(0, h - i * 0.055), u1 = Math.max(0, h - (i + 1) * 0.055 - 0.0001);
      P(u0, a); P(u1, b); d.subVectors(a, b); const len = Math.max(0.05, d.length()); d.normalize();
      const m = segs[i]; m.position.copy(a).add(b).multiplyScalar(0.5); m.scale.set(gs, len * 1.7, gs); m.quaternion.setFromUnitVectors(up, d);
    }
    P(h, a); P(Math.min(1, h + 0.04), b); d.subVectors(b, a).normalize(); head.position.copy(a); head.scale.setScalar(gs);
    q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d); head.quaternion.copy(q); jaw.rotation.x = -Math.PI / 2 + 0.55 * Math.sin(c01((t - 0.3) / 0.5) * Math.PI);   // kükreme: çene açılır
    if (t < 1.0 && Math.random() < 0.9 * FXQ) emit(a.x + rnd(-0.4, 0.4), a.y + rnd(-0.3, 0.3), a.z + rnd(-0.4, 0.4), { vy: rnd(0.3, 1.6), color: Math.random() < 0.5 ? '#ff7a12' : '#ffd060', size: rnd(0.12, 0.28), life: rnd(0.5, 1.1), drag: 0.8 });
  }, { onEnd: () => { scene.remove(g); g.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.isMesh && o.material !== mat && o.material.dispose) o.material.dispose(); }); mat.dispose(); } });
}
// ---------------------------------------------------------------- 3. KIZIL DÜŞÜŞ (eski Ejder Diz Kıran): üst üste 3 sıçrayıp yere çakma — küçük, orta, dev
// sunucu vuruşları 0.42 / 1.18 / 1.70 sn = üç iniş anı
function ejderDiz(sk, ctx, f, face, follow, T) {   // KARANLIK AY KESİŞİ: geri çekiş 0-0.6, sıçrayış+180° 0.7-1.0, çapraz darbe 1.0, hilal 1.0->1.3 uçar, patlama 1.3
  const R = sk.radius, caster = ctx.caster, cp = follow || f, near = T.slice(0, 7), dx = Math.sin(face), dz = Math.cos(face);
  const sf = swordFlame(caster), wR = sf && sf.wR, rib = wR ? makeRibbon(RDC.deep, RDC.core, qn(40) + 8, 0.5) : null, A = new THREE.Vector3(), B = new THREE.Vector3();
  const tgt = near[0] ? { x: near[0].x, z: near[0].z } : { x: cp.x + dx * 8, z: cp.z + dz * 8 };
  magicCircle(cp.x, cp.z, 2.4, RDC.deep, 1.0, { follow, spin: -3, alpha: 0.85 }); charge(follow, null, RDC.deep, 0.5, qn(20));
  let a = 0, b = 0, ai = 0;
  addFx(null, 2.2, (k, dt, e) => {
    const t = e.t, c = follow || f, yw = caster && caster.group ? caster.group.rotation.y : face;
    if (sf) { sf.fm.uniforms.uT.value += dt; sf.fm.uniforms.uA.value = c01((t - 0.3) / 0.3) * c01((1.5 - t) / 0.3); }
    if (rib && wR.parent && t > 0.68 && t < 1.12) { tipPos(wR, 0, A); tipPos(wR, 1.5, B); rib.push(A.clone(), B.clone(), null); }
    if (t > 0.7 && t < 1.0 && t > 0.7 + ai * 0.07) { ai++; afterimage(caster, RDC.deep, 0.35, c.x, c.z, yw, 0.45); }
    if (t > 0.1 && t < 0.65 && Math.random() < 0.4) emit(c.x + rnd(-0.5, 0.5), rnd(0.3, 1.8), c.z + rnd(-0.5, 0.5), { vy: rnd(0.5, 1.5), color: RDC.deep, size: rnd(0.15, 0.3), life: 0.5, drag: 1 });
    if (!a && t >= 1.0) {   // çapraz darbe: devasa kırmızı-siyah hilal ileri fırlar
      a = 1;
      crescentWave(c.x, c.z, face, RDC.core, { r: 6.5, dist: 11, speed: 34, tilt: 0.7, y: 1.5 });
      crescentWave(c.x, c.z, face, RDC.deep, { r: 8.0, dist: 11, speed: 32, tilt: 0.7, y: 1.5 });
      crescentWave(c.x, c.z, face, RDC.pale, { r: 3.6, dist: 10, speed: 36, tilt: 0.7, y: 1.5 });
      sheetFx('sunburst', c.x + dx * 1.5, 1.4, c.z + dz * 1.5, RDC.core, 5, 0.4); sheetFx('smoke', c.x + dx * 1.5, 0.9, c.z + dz * 1.5, '#1a0306', 5, 1.1, { rise: 1.2 });
      shockwave(c.x + dx * 1.5, c.z + dz * 1.5, 4, RDC.core, 0.5); flash(c.x + dx * 1.5, 1.4, c.z + dz * 1.5, '#ffffff', 140, 0.25);
      redBurst(c.x + dx * 2, 1.2, c.z + dz * 2, 50, 14, { up: 2 }); shakeCam(1.0, 0.4, c.x, c.z);
      for (const q of near) { hitFeel(q, c, RDH, 1.0); }
    }
    if (!b && t >= 1.3) {   // hilal hedefe ulaşır: büyük patlama
      b = 1;
      redImpact(tgt.x, tgt.z, R * 1.3, 1.2, face);
      for (const q of near) { critBlast(q, RDH, 1.4); impact(q, RDC.core, 1.6); redBurst(q.x, 1.2, q.z, 20, 9); }
      shakeCam(1.6, 0.8, tgt.x, tgt.z);
    }
  }, { onEnd: () => { if (sf) sf.dispose(); if (rib) rib.dispose(); } });
}

// ateş vuruşlu taş golem: eliyle yere çakar; kubbe patlaması, uçuşan kayalar, çatlaklar ve halka halinde alev sütunları (s: boyut çarpanı)
export function golemFireSlam(x, z, s = 1) {
  groundSlam(x, z, '#ff6a2a', 4.4 * s, 1.8); flash(x, 1.0, z, '#ffb04a', 140, 0.35);
  shockwave(x, z, 5.5 * s, '#ff8a3a', 0.7); later(() => shockwave(x, z, 8.5 * s, '#ffcf6a', 0.9), 120);
  blastDome(x, z, 3.4 * s, '#ff7a2a'); flyRocks(x, z, 3.4 * s, '#6a5a50', 12);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; fissure(x, z, a, 4.8 * s, i % 2 ? '#ff7a2a' : '#ffc060', { n: 1, spread: 0 }); }
  fireColumn(x, z, 1.3 * s, 0.4 * s, 7 * s, 1.5, { grow: 0.2 });
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + 0.2; later(() => fireColumn(x + Math.cos(a) * 2.8 * s, z + Math.sin(a) * 2.8 * s, 0.8 * s, 0.25 * s, 4.8 * s, 1.2, { grow: 0.18 }), 60 + i * 45); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; later(() => fireColumn(x + Math.cos(a) * 5.2 * s, z + Math.sin(a) * 5.2 * s, 0.6 * s, 0.2 * s, 3.2 * s, 1.0, { grow: 0.15 }), 360 + i * 40); }
  fireBurst(x, 0.5, z, 80, 14, { up: 6, gravity: 5 }); embers(x, 0.3, z, 40, 4 * s, 8); scorch(x, z, 3.6 * s, 3.5); shakeCam(0.6, 0.45, x, z);
}

// boss elle yere vurma: toz bulutu, kırmızı-turuncu halka, havaya uçan taşlar, şok dalgası, ışık patlaması, kamera sarsıntısı
export function handSlam(x, z, s = 1, color = '#ff5a2a') {
  groundSlam(x, z, color, 4.2 * s, 1.8);
  flash(x, 0.9, z, '#ffd09a', 170, 0.45); flash(x, 0.4, z, '#ff6a2a', 90, 0.7);
  shockwave(x, z, 5.0 * s, '#ff7a3a', 0.55); later(() => shockwave(x, z, 9 * s, '#ffb070', 0.9), 110);
  blastDome(x, z, 2.8 * s, '#ff6a2a'); flyRocks(x, z, 3.8 * s, '#6a5a50', 18);
  for (let i = 0; i < 7; i++) fissure(x, z, i / 7 * Math.PI * 2 + 0.3, 4.4 * s, i % 2 ? '#ff7a2a' : '#ffc060', { n: 1, spread: 0 });
  burst(x, 0.5, z, ['#9a8a74', '#7a6a54', '#c0b296'], 44, 6, { up: 4.5, size: 0.9, life: 1.5, gravity: 4 });   // yükselen toz bulutu
  later(() => burst(x, 0.8, z, ['#8a7a64', '#a89a82'], 24, 4, { up: 3, size: 1.2, life: 1.8, gravity: 2 }), 140);
  embers(x, 0.3, z, 22, 3.5 * s, 6); shakeCam(1.2, 0.6, x, z);
}
// ---- Treant boss ----
// yumruk: toprak parçaları + yayılan şok dalgası (mobil için ölçülü parçacık sayısı)
export function treantSlam(x, z, R1 = 4.2, R2 = 8.5) {
  groundSlam(x, z, '#8a6a3a', R1, 1.7); flash(x, 0.8, z, '#d8c090', 110, 0.3);
  shockwave(x, z, R1 * 1.3, '#b89a62', 0.5); later(() => shockwave(x, z, R2, '#8fd06a', 0.9), 110);
  flyRocks(x, z, R1, '#5a4228', 16);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; fissure(x, z, a, R1 * 1.2, '#6a4a2a', { n: 1, spread: 0 }); }
  embers(x, 0.3, z, 14, R1, 4); shakeCam(0.85, 0.5, x, z);
}
// özel saldırı: göğüsten yeşil enerji patlaması
export function treantBurst(x, z, R = 11) {
  flash(x, 3.2, z, '#9dff7a', 220, 0.6);
  shockwave(x, z, R, '#8dff6a', 0.8); later(() => shockwave(x, z, R * 0.7, '#d6ffb0', 0.7), 140);
  blastDome(x, z, R * 0.55, '#6dff5a'); embers(x, 1.5, z, 30, R * 0.5, 7); shakeCam(1.0, 0.7, x, z);
}
export const camShake = (a, d, x, z) => shakeCam(a, d, x, z);
export { flash, later, fireColumn, blastDome, meshFx, spriteAnim, vfxGeo };

// ======================================================================================
// GÖLGE ELFİ BECERİLERİ: g_girdap (Vakum Girdabı), g_orkide (Kan Orkidesi), g_infaz (Gölge İnfazı), g_hukum (Altın Hüküm)
// İlk üçü kullanıcının Meshy modellerini kullanır (client/models/fx/, tools/meshypet.py --efekt). Zamanlar game.js MOVES.g_* ve sunucu sk.hits ile aynı.
// ======================================================================================
const _fxModels = {};
function fxModel(name, cb) {   // { geo, map }; bir kez iner, sonraki kullanımlar anında
  const M = _fxModels[name] || (_fxModels[name] = { q: [] });
  if (M.geo) return cb(M);
  if (cb) M.q.push(cb);
  if (M.load) return; M.load = true;
  new GLTFLoader().load(`models/fx/${name}.glb`, (g) => {
    g.scene.updateMatrixWorld(true);
    g.scene.traverse((o) => { if (o.isMesh && !M.geo) { M.geo = o.geometry; M.geo.userData.shared = true; M.map = o.material.map; } });
    for (const f of M.q.splice(0)) f(M);
  }, undefined, () => { M.load = false; M.q.length = 0; });
}
export function preloadSkin(sk) { for (const n of { elf_golge: ['cehennem_pence', 'neon_cicek', 'ejder_balta', 'ruzgar_kesik', 'simsek_patlama', 'altin_muhur'], orman_ecesi: ['menekse_agac', 'simsek_patlama'], ay_buyucusu: ['ruzgar_kesik', 'simsek_patlama'] }[sk] || []) fxModel(n, () => {}); }
export function preloadElf() { for (const n of ['cehennem_pence', 'neon_cicek', 'ejder_balta', 'ruzgar_kesik', 'simsek_patlama', 'altin_muhur']) fxModel(n, () => {}); }
// uBend: taç yapraklarını kendi köklerinden açar (-) / kapatır (+); uWipe: 0-1 yukarıdan aşağı belirme; uErase: gürültüyle yanarak silinme
const GHOST_VS = 'uniform float uBend; uniform float uRoot; varying vec2 vUv; varying vec3 vP; varying vec3 vN; varying vec3 vV;' +
  'void main(){ vUv=uv; vP=position; vec3 p=position; vec3 n=normal; if(uBend!=0.0){ float r=length(p.xz)+1e-5; vec2 d=p.xz/r; float c=cos(uBend), s=sin(uBend); float k=smoothstep(uRoot*0.55,uRoot*0.8,r); float q=r-uRoot;' +
  ' float r2=uRoot+q*c-p.y*s, y2=q*s+p.y*c; r=mix(r,r2,k); p=vec3(d.x*r, max(0.0,mix(p.y,y2,k)), d.y*r); }' +
  ' vec4 mv=modelViewMatrix*vec4(p,1.0); vN=normalize(normalMatrix*n); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }';
const GHOST_FS = 'uniform sampler2D uMap; uniform float uTop; uniform float uShade; uniform vec4 uTint; uniform float uA; uniform float uGain; uniform float uWipe; uniform float uErase; uniform float uH; uniform float uT; uniform vec3 uRim; varying vec2 vUv; varying vec3 vP; varying vec3 vN; varying vec3 vV;' +
  'float h3(vec3 p){ p=fract(p*0.3183099+0.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }' +
  'float n3(vec3 x){ vec3 i=floor(x); vec3 f=fract(x); f=f*f*(3.0-2.0*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }' +
  'void main(){ if(vP.y>uTop) discard; float n=n3(vP*7.0+vec3(0.0,-uT*1.5,0.0)); float w=uWipe*1.25-(1.0-vP.y/uH)-n*0.12; if(w<0.0) discard; float e=n*0.85+0.1-uErase; if(e<0.0) discard;' +
  ' vec3 c=texture2D(uMap,vUv).rgb; c=mix(c,uTint.rgb*pow(dot(c,vec3(0.3,0.5,0.2)),0.7),uTint.a); c*=mix(1.0,0.35+0.65*abs(vN.y*0.6+vN.x*0.5+vN.z*0.6),uShade); float fr=pow(1.0-abs(dot(normalize(vN),normalize(vV))),2.0);' +
  ' c=c*uGain+c*c*uGain*0.8+uRim*fr*0.9; c+=uRim*(1.0-smoothstep(0.0,0.1,w))*2.2*step(uWipe,0.99); c+=uRim*(1.0-smoothstep(0.0,0.12,e))*2.6*step(0.001,uErase);' +
  ' gl_FragColor=vec4(c,uA);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';
function ghostMat(M, rim, o = {}) {
  return new THREE.ShaderMaterial({ uniforms: { uMap: { value: M.map }, uTop: { value: 99 }, uShade: { value: o.shade || 0 }, uTint: { value: o.tint ? new THREE.Vector4(...new THREE.Color(o.tint).toArray(), o.tintK || 0.8) : new THREE.Vector4(1, 1, 1, 0) }, uA: { value: 1 }, uGain: { value: o.gain || 1.4 }, uWipe: { value: o.wipe == null ? 1 : o.wipe }, uErase: { value: 0 }, uH: { value: o.h || 1.9 }, uT: { value: 0 }, uBend: { value: 0 }, uRoot: { value: 0.88 }, uRim: { value: new THREE.Color(tc(rim)) } },
    vertexShader: GHOST_VS, fragmentShader: GHOST_FS, transparent: true, side: THREE.DoubleSide });
}
const FIREH = ['#ff4a10', '#ffb030', '#ff2a08'], NEON = ['#ff2f92', '#ff9ad0', '#c21cff'], EJD = ['#27e6d2', '#bffcf4', '#0f8f9a'];
function clawFx(x, z, dir, o) {   // dikey pençe izi: yırtılarak belirir, ileri uçar, yanarak silinir
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = dir;
  const tilt = new THREE.Group(); tilt.position.y = o.y; tilt.rotation.z = o.roll || 0; tilt.rotation.x = o.flat ? Math.PI / 2 : -0.12; g.add(tilt); let mat = null;
  fxModel('cehennem_pence', (M) => { mat = ghostMat(M, o.rim || '#ff8a20', { gain: o.tint ? 3 : 2.1, wipe: 0, tint: o.tint, tintK: 0.9 }); const m = new THREE.Mesh(M.geo, mat); m.position.y = -0.95; m.renderOrder = 5; tilt.add(m); });
  const dx = Math.sin(dir), dz = Math.cos(dir), s = o.size / 1.9, dur = o.dur || 0.62;
  addFx(g, dur, (k, dt, e) => {
    const t = e.t, go = sm3(c01((t - 0.1) / (dur - 0.1)));
    tilt.scale.set(s * (o.mirror ? -1 : 1) * (0.8 + 0.2 * c01(t / 0.12)), s * (0.8 + 0.2 * c01(t / 0.12)), s * 1.5);
    g.position.x = x + dx * o.dist * go; g.position.z = z + dz * o.dist * go;
    if (mat) { const u = mat.uniforms; u.uT.value = t; u.uWipe.value = c01(t / 0.13); u.uErase.value = c01((t - dur * 0.5) / (dur * 0.5)); }
    for (let j = 0; j < qn(3); j++) { const a = rnd(-0.5, 0.5) * o.size, b = o.flat ? 0.15 : o.y + rnd(-0.4, 0.4) * o.size, w = o.flat ? rnd(-0.5, 0.5) * o.size : 0;
      emit(g.position.x + dz * a + dx * w, Math.max(0.1, b), g.position.z - dx * a + dz * w, { vx: dx * rnd(-3, 1), vz: dz * rnd(-3, 1), vy: rnd(0.8, 3), color: (o.cols || FIREH)[j % 3], size: rnd(0.18, 0.42), life: rnd(0.3, 0.6), drag: 2 }); }
  });
}
// rüzgâr kesiği: yatay hilal, dışbükey yüzü ileri; dönerek büyür, uçar, yanarak silinir (modelde hilal -x'e bakar)
function windSlash(x, z, dir, o) {
  const g = new THREE.Group(), t0 = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = dir; t0.position.y = o.y || 1.1; t0.rotation.z = o.roll || 0; g.add(t0); let mat = null;
  fxModel('ruzgar_kesik', (M) => { mat = ghostMat(M, o.rim || '#7fd0ff', { gain: o.gain || 1.9, tint: o.tint, tintK: o.tintK }); const h = new THREE.Group(), m = new THREE.Mesh(M.geo, mat); m.position.y = -0.92; m.renderOrder = 6; h.rotateY(Math.PI / 2); h.rotateX(-Math.PI / 2); h.add(m); t0.add(h); });
  const dx = Math.sin(dir), dz = Math.cos(dir), s = o.size / 1.84, dur = o.dur || 0.55;
  addFx(g, dur, (k, dt, e) => { const t = e.t, go = 1 - Math.pow(1 - k, 1.8), a = c01(t / 0.1); t0.scale.set(s * (0.55 + 0.45 * a + 0.25 * k), s * 1.6, s * (0.55 + 0.45 * a)); g.position.x = x + dx * o.dist * go; g.position.z = z + dz * o.dist * go;
    if (mat) { mat.uniforms.uT.value = t; mat.uniforms.uErase.value = c01((k - 0.5) / 0.5); mat.uniforms.uA.value = 0.95; }
    for (let j = 0; j < qn(2); j++) { const b = rnd(-0.45, 0.45) * o.size; emit(g.position.x + dz * b, (o.y || 1.1) + rnd(-0.2, 0.2), g.position.z - dx * b, { vx: -dx * rnd(0, 3), vz: -dz * rnd(0, 3), vy: rnd(0, 1.2), color: o.tint || (j % 2 ? '#e8f6ff' : '#5fb0ff'), size: rnd(0.12, 0.28), life: rnd(0.25, 0.5), drag: 2 }); }
  }, { onEnd: () => { if (mat) mat.dispose(); } });
}
// şimşek patlaması: yere serilen (ya da havada dikilen) dallı yıldız; bir anda açılır, titrer, uçlardan yanarak söner
function burstStar(x, z, size, o = {}) {
  const g = new THREE.Group(), t0 = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = o.dir || 0; t0.position.y = o.y || 0.16; t0.rotation.x = o.stand ? -0.25 : -Math.PI / 2; g.add(t0); let mat = null;
  fxModel('simsek_patlama', (M) => { mat = ghostMat(M, o.rim || '#6a5cff', { gain: 2.2, tint: o.tint, tintK: o.tintK }); const m = new THREE.Mesh(M.geo, mat); m.position.y = -0.92; m.renderOrder = o.stand ? 6 : 3; t0.add(m); });
  const s = size * 2 / 1.9, dur = o.dur || 1.1;
  addFx(g, dur, (k, dt, e) => { const t = e.t, a = 1 - Math.pow(1 - c01(t / 0.16), 3), f = 1 + 0.03 * Math.sin(t * 60) * (1 - k); t0.scale.set(s * a * f, s * a * f, s * (o.stand ? 1 : 2.2)); t0.rotation.z = (o.spin || 0.5) * t;
    if (mat) { const u = mat.uniforms; u.uT.value = t * 2; u.uGain.value = 2.2 + 2.2 * Math.exp(-t * 7) + 0.4 * Math.sin(t * 45) * (1 - k); u.uErase.value = c01((k - 0.35) / 0.65); }
  }, { onEnd: () => { if (mat) mat.dispose(); } });
}
// altın mühür: önce yalnız yerdeki çark döner, 'rise' anında ışık sütunu ve üst taç göğe fışkırır
function goldenSigil(follow, f, size, height, o) {
  const g = new THREE.Group(), c0 = follow || f; g.position.set(c0.x, 0, c0.z); let mat = null;
  fxModel('altin_muhur', (M) => { mat = ghostMat(M, '#ff8a10', { gain: 0.6, tint: '#ff9a08', tintK: 0.96, shade: 1 }); const m = new THREE.Mesh(M.geo, mat); m.renderOrder = 4; g.add(m); });
  addFx(g, o.dur, (k, dt, e) => { const t = e.t, c = follow || f, on = sm3(c01(t / 0.35)), up = sm3(c01((t - o.rise) / 0.28)), s = size / 0.86;
    if (t < o.rise + 0.05) { g.position.x = c.x; g.position.z = c.z; g.position.y = groundFn(c.x, c.z) + 0.05; }
    g.scale.set(s * on, height / 1.9 * (0.35 + 0.65 * up), s * on); g.rotation.y += dt * (1.2 + 3 * on - 2.5 * up);
    if (mat) { const u = mat.uniforms; u.uT.value = t; u.uTop.value = 0.17 + 1.8 * up; u.uGain.value = 0.6 + 0.9 * up * Math.exp(-4 * Math.max(0, t - o.rise)) + 0.08 * Math.sin(t * 14); u.uErase.value = c01((t - (o.dur - 0.6)) / 0.6); }
    if (Math.random() < FXQ) { const a = Math.random() * 6.283, r = size * rnd(0.7, 1); emit(g.position.x + Math.cos(a) * r, g.position.y + 0.1, g.position.z + Math.sin(a) * r, { vy: rnd(1.5, 4), color: Math.random() < 0.5 ? '#ffc84a' : '#fff0b8', size: rnd(0.12, 0.26), life: rnd(0.5, 1), drag: 0.8 }); }
  }, { onEnd: () => { if (mat) mat.dispose(); } });
}
let _petalGeo = null;
function petalRain(x, z, R, n0, cols = NEON) {   // savrulup süzülerek inen neon yapraklar
  if (!_petalGeo) { const s = new THREE.Shape(); s.moveTo(0, -0.5); s.quadraticCurveTo(0.34, -0.05, 0.06, 0.5); s.quadraticCurveTo(-0.3, 0.05, 0, -0.5); _petalGeo = new THREE.ShapeGeometry(s, 5); _petalGeo.userData = { shared: true }; }
  const n = qn(n0), mat = new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false }), im = new THREE.InstancedMesh(_petalGeo, mat, n), L = [], d = new THREE.Object3D(); im.frustumCulled = false;
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = rnd(0.5, 1.15) * R * 1.6; L.push({ x: 0, y: 1.2, z: 0, vx: Math.cos(a) * v, vy: rnd(4, 8.5), vz: Math.sin(a) * v, s: rnd(0.35, 0.8), r: rnd(0, 6), w: rnd(3, 8) }); im.setColorAt(i, new THREE.Color(tc(cols[i % 3])).multiplyScalar(1.3)); }
  const g = new THREE.Group(); g.position.set(x, 0, z); g.add(im);
  addFx(g, 2.0, (k, dt, e) => { L.forEach((p, i) => { const dr = Math.exp(-2.2 * dt); p.vx *= dr; p.vz *= dr; p.vy = Math.max(-1.5, p.vy - 13 * dt); p.x += p.vx * dt + Math.sin(e.t * 4 + p.r) * dt * 0.6; p.y = Math.max(0.06, p.y + p.vy * dt); p.z += p.vz * dt; const sp = p.y > 0.07 ? 1 : 0; p.r += p.w * dt * sp;
    d.position.set(p.x, p.y, p.z); d.rotation.set(p.r, p.r * 0.7, p.r * 0.4); d.scale.setScalar(p.s); d.updateMatrix(); im.setMatrixAt(i, d.matrix); }); im.instanceMatrix.needsUpdate = true; mat.opacity = c01((1 - k) / 0.35); }, { onEnd: () => im.dispose() });
}
// ---------------------------------------------------------------- 1. VAKUM GİRDABI: rüzgâr hilalleri düşmanları ortaya çeker, dev çapraz kesikle içe patlar
const WIND = ['#7fd0ff', '#e8f8ff', '#3f8dff'];
function golgeGirdap(sk, ctx, f, face, follow, T) {
  const cp = follow || f, caster = ctx.caster, R = sk.radius, A = sk.ahead || 5, dx = Math.sin(face), dz = Math.cos(face), C = { x: cp.x + dx * A, z: cp.z + dz * A }, near = T.slice(0, 8);
  swordFire(caster, 1.6, WIND[0], 1); magicCircle(C.x, C.z, R, WIND[0], 1.6, { spin: -5, alpha: 0.7 }); charge(follow, null, WIND[0], 0.3, qn(16));
  windSlash(cp.x, cp.z, face, { size: 3.4, y: 1.1, dist: A, dur: 0.4, roll: 0.3 });   // girdabı açan ilk kesik
  // üst üste dönen hilaller: aşağıda dar, yukarıda geniş; zamanla ortaya sıkışır
  const g = new THREE.Group(); g.position.set(C.x, 0, C.z); let mats = []; const L = [], N = FXQ > 0.55 ? 9 : 6;
  fxModel('ruzgar_kesik', (M) => { for (let i = 0; i < N; i++) { const mat = ghostMat(M, WIND[0], { gain: 2.0 }), piv = new THREE.Group(), h = new THREE.Group(), m = new THREE.Mesh(M.geo, mat); m.position.y = -0.92; m.renderOrder = 5; h.rotateX(-Math.PI / 2); h.add(m); piv.add(h); g.add(piv); mats.push(mat); L.push({ piv, h, u: i / (N - 1), a: i * 2.4 }); } });
  let did = 0;
  addFx(g, 1.72, (k, dt, e) => { const t = e.t, on = sm3(c01((t - 0.2) / 0.35)), sq = sm3(c01((t - 0.9) / 0.55)), end = c01((t - 1.46) / 0.24);
    for (let i = 0; i < L.length; i++) { const q = L[i], rad = R * (0.32 + 0.5 * q.u) * (1.15 - 0.72 * sq) * on, s = rad * 1.12 / 0.92; q.piv.rotation.y = -(t * (7 + 7 * sq) + q.a); q.piv.position.y = 0.3 + q.u * (3.4 + 2.2 * sq); q.h.scale.set(s, s, s * 1.4 + 0.01); q.piv.rotation.z = 0.16 * Math.sin(t * 6 + i);
      const u = mats[i].uniforms; u.uT.value = t; u.uErase.value = Math.max(1 - c01((t - 0.15 - q.u * 0.2) / 0.25), end); }
    if (t > 0.25 && t < 1.45) for (let j = 0; j < qn(5); j++) { const a = Math.random() * 6.283, d = R * rnd(0.7, 1.15); emit(C.x + Math.cos(a) * d, rnd(0.1, 1.6), C.z + Math.sin(a) * d, { vx: -Math.cos(a) * 9 - Math.sin(a) * 6, vz: -Math.sin(a) * 9 + Math.cos(a) * 6, vy: rnd(0.5, 2.5), color: WIND[j % 3], size: rnd(0.12, 0.3), life: rnd(0.35, 0.6), drag: 0.6 }); }
    if (did < 3 && t >= [0.4, 0.75, 1.1][did]) { did++; shockwave(C.x, C.z, R * (1.1 - did * 0.2), WIND[0], 0.35); shakeCam(0.18, 0.18, C.x, C.z); for (const q of near) hitFeel(q, C, WIND, 0.8); }
    if (did === 3 && t >= 1.5) { did = 4;
      for (const rl of [0.85, -0.85]) windSlash(C.x - dx * 1.5, C.z - dz * 1.5, face, { size: R * 1.25, y: 1.9, dist: 3.4, dur: 0.75, roll: rl, gain: 2.6 });
      for (let i = 0; i < 6; i++) windSlash(C.x, C.z, face + i / 6 * 6.283 + 0.5, { size: 2.8, y: 0.9, dist: R * 1.1, dur: 0.6 });
      burstStar(C.x, C.z, Math.min(R, 7) * 1.05, { tint: '#8fd4ff', tintK: 0.5, rim: '#7fd0ff', dur: 1.0 }); blastDome(C.x, C.z, R * 0.8, WIND[0]); shockwave(C.x, C.z, R * 1.3, '#ffffff', 0.55); flash(C.x, 1.6, C.z, '#dff4ff', 160, 0.45); burst(C.x, 1.2, C.z, WIND, qn(50), 13, { size: 0.26, life: 0.7, up: 2 }); shakeCam(0.75, 0.45, C.x, C.z);
      for (const q of near) { critBlast(q, WIND, 1); impact(q, WIND[0], 1.2); } }
  }, { onEnd: () => mats.forEach((m) => m.dispose()) });
}
// ---------------------------------------------------------------- 2. KAN ORKİDESİ: düşmanların altında açar, kapanıp hapseder, canlarını elfe akıtır, tomurcuk olup ezer
const BLOOD = ['#ff1f5a', '#ff8ab0', '#b0103a'];
function soulThread(from, to, delay) {   // düşmandan elfe kıvrılarak akan can küresi
  const P0 = { x: from.x + rnd(-0.4, 0.4), y: rnd(0.8, 1.6), z: from.z + rnd(-0.4, 0.4) }, side = rnd(-2, 2), hi = rnd(1, 2.4); let arrived = false;
  addFx(null, delay + 0.5, (k, dt, e) => { const u = c01((e.t - delay) / 0.45); if (e.t < delay) return; const w = u * u, c = Math.sin(Math.PI * u), lx = to.x - P0.x, lz = to.z - P0.z, d = Math.hypot(lx, lz) || 1;
    for (let j = 0; j < 2; j++) emit(P0.x + lx * w - lz / d * side * c + rnd(-0.06, 0.06), P0.y + (1.1 - P0.y) * w + hi * c, P0.z + lz * w + lx / d * side * c + rnd(-0.06, 0.06), { color: j ? '#ffd0dc' : BLOOD[0], size: j ? 0.2 : 0.42, life: 0.28, drag: 1 });
    if (u >= 1 && !arrived) { arrived = true; flash(to.x, 1.2, to.z, BLOOD[0], 30, 0.2); burst(to.x, 1.2, to.z, ['#ff7a9a', '#ffd0dc'], qn(5), 2.5, { size: 0.18, life: 0.4, up: 1 }); } });
}
function golgeOrkide(sk, ctx, f, face, follow, T) {
  const cp = follow || f, R = sk.radius, A = sk.ahead || 4.5, C = { x: cp.x + Math.sin(face) * A, z: cp.z + Math.cos(face) * A }, near = T.slice(0, 8), S = Math.min(R, 6.4) * 1.05 / 0.95;
  magicCircle(C.x, C.z, R, BLOOD[0], 2.1, { spin: 1.4, alpha: 0.9 }); magicCircle(cp.x, cp.z, 1.7, BLOOD[0], 2.0, { follow, spin: -3, alpha: 0.8 }); charge(follow, null, BLOOD[0], 0.35, qn(18)); flash(C.x, 1, C.z, BLOOD[0], 80, 0.6);
  const g = new THREE.Group(); g.position.set(C.x, 0, C.z); let mat = null, did = 0;
  fxModel('neon_cicek', (M) => { mat = ghostMat(M, BLOOD[0], { gain: 1.8, h: 0.81 }); const m = new THREE.Mesh(M.geo, mat); m.renderOrder = 4; g.add(m); });
  addFx(g, 2.45, (k, dt, e) => {
    const t = e.t, up = sm3(c01((t - 0.08) / 0.35)), shut = sm3(c01((t - 0.46) / 0.16)), bud = sm3(c01((t - 1.5) / 0.38)), pop = sm3(c01((t - 1.9) / 0.16)), beat = Math.max(0, Math.sin((t - 0.6) * Math.PI / 0.4)) * shut * (1 - bud), w = S * (0.6 + 0.4 * up) * (1 - 0.05 * beat - 0.42 * bud * (1 - pop) + 0.25 * pop);
    g.scale.set(w, S * Math.max(0.01, up) * (0.95 + 0.12 * beat + 0.3 * bud * (1 - pop)), w); g.rotation.y = face + 0.6 * up + 0.8 * shut + 5 * bud;
    if (mat) { const u = mat.uniforms; u.uT.value = t; u.uBend.value = -0.45 * up * (1 - shut) + (0.45 + 0.3 * bud) * shut * (1 - pop) - 0.8 * pop; u.uGain.value = 1.7 + 1.1 * beat + 1.8 * bud * (1 - pop); u.uErase.value = c01((t - 1.93) / 0.5); }
    if (t > 0.5 && t < 1.9) for (let j = 0; j < qn(3); j++) { const a = Math.random() * 6.283, d = R * 0.55 * Math.random(); emit(C.x + Math.cos(a) * d, rnd(0.1, 0.6), C.z + Math.sin(a) * d, { vy: rnd(1.5, 4), color: BLOOD[j % 3], size: rnd(0.12, 0.28), life: rnd(0.4, 0.8), drag: 1 }); }
    if (did < 3 && t >= [0.6, 1.0, 1.4][did]) {
      if (!did) { shakeCam(0.4, 0.28, C.x, C.z); shockwave(C.x, C.z, R, BLOOD[0], 0.4); } did++;
      flash(C.x, 1.6, C.z, BLOOD[0], 90, 0.3); shockwave(C.x, C.z, R * 0.55, BLOOD[1], 0.35);
      const src = near.length ? near.slice(0, 5) : [C]; src.forEach((q, i) => { if (near.length) { hitFeel(q, C, BLOOD, 0.9); } soulThread(q, cp, i * 0.04); soulThread(q, cp, 0.1 + i * 0.04); });
    }
    if (did === 3 && t >= 1.9) { did = 4;
      burstStar(C.x, C.z, Math.min(R, 7) * 1.1, { tint: '#ff2a66', tintK: 0.7, rim: '#ff3a70', dur: 1.2 }); blastDome(C.x, C.z, R, BLOOD[0]); shockwave(C.x, C.z, R * 1.25, BLOOD[0], 0.7); shockwave(C.x, C.z, R * 0.7, '#ffffff', 0.4); flash(C.x, 2, C.z, '#ffffff', 140, 0.35); flash(C.x, 1.5, C.z, BLOOD[0], 140, 0.9);
      burst(C.x, 1.6, C.z, BLOOD, qn(64), 13, { size: 0.3, life: 0.9, up: 2 }); petalRain(C.x, C.z, R, 28); groundSlam(C.x, C.z, BLOOD[0], R * 0.55, 1); shakeCam(0.8, 0.5, C.x, C.z);
      for (const q of near) { critBlast(q, BLOOD, 1.1); impact(q, BLOOD[0], 1.3); soulThread(q, cp, 0.05); } }
  }, { onEnd: () => { if (mat) mat.dispose(); } });
}
// ---------------------------------------------------------------- 3. GÖLGE İNFAZI: elf kaybolur, altı gölgesi hedefi sarıp pençeler; kendisi gökten inip bitirir
const SHADE = ['#8a4bff', '#d0b0ff', '#4a1fb0'];
function golgeInfaz(sk, ctx, f, face, follow, T) {
  const cp = follow || f, caster = ctx.caster, R = sk.radius, A = sk.ahead || 4, C = { x: cp.x + Math.sin(face) * A, z: cp.z + Math.cos(face) * A }, near = T.slice(0, 8), yaw0 = caster && caster.group ? caster.group.rotation.y : face, body = caster && caster.model, beats = [0.4, 0.55, 0.7, 0.85, 1.0, 1.15];
  charge(follow, null, SHADE[0], 0.22, qn(18)); magicCircle(C.x, C.z, R, SHADE[0], 1.6, { spin: 3, alpha: 0.85 }); afterimage(caster, SHADE[0], 0.7, cp.x, cp.z, yaw0, 0.5);
  const smoke = (x, z, n) => { for (let j = 0; j < qn(n); j++) { const a = Math.random() * 6.283; emit(x + Math.cos(a) * 0.3, rnd(0.2, 1.8), z + Math.sin(a) * 0.3, { vx: Math.cos(a) * rnd(1, 3.5), vz: Math.sin(a) * rnd(1, 3.5), vy: rnd(0.2, 2), color: SHADE[j % 3], size: rnd(0.25, 0.55), life: rnd(0.35, 0.7), drag: 3 }); } };
  const show = (v) => { if (body) { body.visible = v; body.userData.golgeGizli = !v; } };
  let did = 0, gone = false, back = false;
  addFx(null, 1.75, (k, dt, e) => { const t = e.t;
    if (!gone && t >= 0.25) { gone = true; show(false); smoke(cp.x, cp.z, 22); }
    if (did < 6 && t >= beats[did]) { const i = did++, a = face + Math.PI + [0, 2, 4, 1, 3, 5][i] * 1.0472, rr = Math.min(R, 6) * 0.72, x = C.x + Math.sin(a) * rr, z = C.z + Math.cos(a) * rr, dir = a + Math.PI;
      afterimage(caster, i % 2 ? '#6a28e8' : '#3f14b8', 0.8, x, z, yaw0 + (dir - face), 0.75); smoke(x, z, 8);
      clawFx(x + Math.sin(dir) * 1.0, z + Math.cos(dir) * 1.0, dir, { size: 3.1, y: 1.6, dist: rr * 1.1, mirror: i % 2 === 1, dur: 0.5, tint: '#9a5cff', rim: '#b98aff', cols: SHADE });
      flash(C.x, 1.4, C.z, SHADE[0], 70, 0.2); shakeCam(0.2, 0.14, C.x, C.z); for (const q of near) hitFeel(q, { x, z }, SHADE, 0.8); }
    if (!back && t >= 1.28) { back = true; show(true); smoke(cp.x, cp.z, 10); }
    if (did === 6 && t >= 1.55) { did = 7;
      burstStar(C.x, C.z, Math.min(R, 7) * 1.25, { dur: 1.35 }); burstStar(C.x, C.z, Math.min(R, 7) * 0.7, { dir: face, stand: true, y: 1.9, dur: 0.6, spin: 1.6 });
      clawFx(C.x, C.z, face, { size: R * 1.2, y: 0.24, dist: 0, flat: true, dur: 1.4, tint: '#a060ff', rim: '#c8a0ff', cols: SHADE });
      for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; lightning({ x: C.x, y: 0.4, z: C.z }, { x: C.x + Math.cos(a) * R, y: 0.15, z: C.z + Math.sin(a) * R }, SHADE[i % 2], 0.45); }
      lightning({ x: C.x, y: 11, z: C.z }, { x: C.x, y: 0.1, z: C.z }, '#e8dcff', 0.4); blastDome(C.x, C.z, R, SHADE[0]); shockwave(C.x, C.z, R * 1.3, SHADE[0], 0.7); shockwave(C.x, C.z, R * 0.7, '#ffffff', 0.4); groundSlam(C.x, C.z, SHADE[0], R * 0.65, 1.4); flash(C.x, 1.8, C.z, '#ffffff', 160, 0.35); flash(C.x, 1.4, C.z, SHADE[0], 150, 0.9); burst(C.x, 0.8, C.z, SHADE, qn(56), 13, { size: 0.3, life: 0.8, up: 3 }); shakeCam(1.0, 0.6, C.x, C.z);
      for (const q of near) { critBlast(q, SHADE, 1.2); impact(q, SHADE[0], 1.4); } }
  }, { onEnd: () => show(true) });
}
// ---------------------------------------------------------------- 4. ALTIN HÜKÜM: yerde altın mühür, gökte altı ejder baltası; sırayla düşer, sonunda ışık sütunu
function golgeHukum(sk, ctx, f, face, follow, T) {
  const cp = follow || f, C = { x: cp.x, z: cp.z }, R = sk.radius, near = T.slice(0, 9), GOLD = ['#ffb42a', '#fff0b8', '#ff7a10'], falls = [0.9, 1.1, 1.3, 1.5, 1.7, 1.9], END = 2.5, s = 5.2 / 1.9, RR = Math.min(R, 9) * 0.62;
  magicCircle(C.x, C.z, R, GOLD[0], 3.0, { spin: 0.8, alpha: 0.7 }); charge(follow, null, GOLD[0], 0.5, qn(30)); flash(C.x, 2, C.z, GOLD[0], 110, 0.8);
  goldenSigil(null, C, Math.min(R, 9) * 0.8, 9.5, { rise: END - 0.02, dur: 3.7 });
  const g = new THREE.Group(); g.position.set(C.x, 0, C.z); const mats = [], L = [];
  fxModel('ejder_balta', (M) => { for (let i = 0; i < 6; i++) { const mat = ghostMat(M, EJD[0], { gain: 1.9 }), piv = new THREE.Group(), m = new THREE.Mesh(M.geo, mat); m.rotation.z = Math.PI; m.position.y = 1.9; m.renderOrder = 5; piv.add(m); piv.scale.set(s, s, s * 1.4); g.add(piv); mats.push(mat); L.push(piv); } });   // baş aşağı: ağzı yere bakar
  const did = [0, 0, 0, 0, 0, 0, 0];
  addFx(g, 3.2, (k, dt, e) => { const t = e.t;
    for (let i = 0; i < 6; i++) { const u0 = c01((t - 0.15 - i * 0.06) / 0.4), fl = c01((t - falls[i] + 0.2) / 0.2), a0 = face + i * 1.0472 + 0.52, a = a0 + (1 - fl) * 0 + Math.max(0, falls[i] - 0.2 - t) * -1.1, x = Math.sin(a) * RR, z = Math.cos(a) * RR, hit = t >= falls[i], P = L[i];
      if (P) { P.position.set(x, 4.6 + 0.25 * Math.sin(t * 5 + i) * (1 - fl) + 1.2 * Math.sin(Math.PI * Math.min(1, fl * 1.4)) * (1 - fl) - (4.6 + 1.0) * fl * fl * fl, z); P.rotation.y = a; const u = mats[i].uniforms; u.uT.value = t; u.uWipe.value = u0; u.uGain.value = 1.7 + (hit ? 2.4 * Math.exp(-6 * (t - falls[i])) : 0.8 * fl) + (t > 2.2 ? 1.6 * c01((t - 2.2) / 0.3) : 0); u.uErase.value = c01((t - END - 0.02) / 0.45); }
      if (!hit && t > 0.3) { if (Math.random() < FXQ * 0.8) emit(C.x + x + rnd(-0.4, 0.4), 4.8 + rnd(-0.3, 1), C.z + z + rnd(-0.4, 0.4), { vy: rnd(-1.5, 0), color: i % 2 ? GOLD[0] : EJD[0], size: rnd(0.14, 0.3), life: rnd(0.4, 0.8), drag: 1 }); }
      if (hit && !did[i]) { did[i] = 1; const X = C.x + x, Z = C.z + z; shockwave(X, Z, R * 0.42, EJD[0], 0.45); groundSlam(X, Z, EJD[0], 1.8, 0.9); flash(X, 1.2, Z, EJD[0], 90, 0.35); burst(X, 0.4, Z, EJD, qn(16), 8, { size: 0.24, life: 0.55, up: 3, gravity: 6 }); shakeCam(0.4, 0.22, X, Z);
        const j = (i + 5) % 6, b = face + j * 1.0472 + 0.52; if (i) lightning({ x: X, y: 1.6, z: Z }, { x: C.x + Math.sin(b) * RR, y: 1.6, z: C.z + Math.cos(b) * RR }, i % 2 ? GOLD[0] : EJD[0], 0.5);   // baltalar şimşekle birbirine bağlanır
        for (const q of near) hitFeel(q, { x: X, z: Z }, EJD, 0.8); } }
    if (!did[6] && t >= END) { did[6] = 1;
      for (let i = 0; i < 6; i++) { const a = face + i * 1.0472 + 0.52; lightning({ x: C.x + Math.sin(a) * RR, y: 2.4, z: C.z + Math.cos(a) * RR }, { x: C.x, y: 3, z: C.z }, i % 2 ? GOLD[0] : '#ffffff', 0.45); windSlash(C.x, C.z, a, { size: 4, y: 1.1, dist: R * 1.05, dur: 0.8, roll: i % 2 ? 0.4 : -0.4, tint: '#ff9a18', tintK: 0.92, gain: 2.8, rim: '#ffc050' }); }
      burstStar(C.x, C.z, Math.min(R, 9) * 1.15, { tint: '#ff8a08', tintK: 0.96, rim: '#ffb42a', dur: 1.5 }); blastDome(C.x, C.z, R, GOLD[0]); shockwave(C.x, C.z, R * 1.3, GOLD[0], 0.85); shockwave(C.x, C.z, R * 0.8, '#ffffff', 0.5); groundSlam(C.x, C.z, GOLD[0], R * 0.7, 1.6); flash(C.x, 3, C.z, '#ffffff', 190, 0.4); flash(C.x, 2, C.z, GOLD[0], 170, 1.2); groundGlow(C.x, C.z, R * 0.85, 1.5); fireBurst(C.x, 1, C.z, 70, 14); embers(C.x, 0.3, C.z, 40, R * 0.7, 6); shakeCam(1.25, 0.75, C.x, C.z);
      for (const q of near) { critBlast(q, GOLD, 1.2); impact(q, GOLD[0], 1.5); } }
  }, { onEnd: () => mats.forEach((m) => m.dispose()) });
}

// ======================================================================================
// NURCAN BECERİLERİ: r_diken (Diken Yolu), r_kirbac (Dikenli Kırbaç), r_gul (Kanlı Gül), r_bahce (Kraliçenin Bahçesi)
// Dikenli sarmaşıklar ve güller modelsizdir, kodla kurulur (vineGeo, roseGeo). Zamanlar game.js MOVES.r_* ve sunucu sk.hits ile aynı.
// ======================================================================================
const ROSE = ['#ff1f3a', '#ff8a98', '#a00020'], PETALS = ['#d00828', '#ff4058', '#7a0014'];
// sarmaşık: gövde + dikenler; aC gövde ekseni, aL kökten uca 0-1, aT diken mi. uGrow ile kökten uca uzar, uç hep ince kalır
const VINE_PTS = {
  kavis: [[0, -0.3, 0], [0.12, 0.7, -0.05], [-0.1, 1.5, 0.2], [0.1, 2.1, 0.75], [0, 2.25, 1.4], [0, 1.8, 1.95]],
  duz: [[0, -0.3, 0], [0.18, 0.6, 0.1], [-0.16, 1.3, 0.05], [0.14, 2.0, -0.1], [-0.05, 2.7, 0.08], [0, 3.3, 0]],
  kafes: [[0, -0.4, 0], [0.25, 0.9, -0.35], [-0.2, 2.1, -0.35], [0.2, 3.3, 0.1], [-0.1, 4.2, 0.95], [0.05, 4.6, 2.0], [0, 4.3, 2.7]],
  kirbac: Array.from({ length: 13 }, (_, i) => { const a = i / 12 * 5.0, r = 0.12 + 0.88 * Math.pow(i / 12, 0.8); return [Math.cos(a) * r, 0.05 * Math.sin(i * 1.7), Math.sin(a) * r]; }),
};
const _vineGeo = {};
function vineGeo(kind) {
  if (_vineGeo[kind]) return _vineGeo[kind];
  const flat = kind === 'kirbac', c = new THREE.CatmullRomCurve3(VINE_PTS[kind].map((p) => new THREE.Vector3(...p))), N = flat ? 60 : 30, SD = 6, r0 = flat ? 0.028 : 0.15, fr = c.computeFrenetFrames(N, false), pos = [], nor = [], ce = [], al = [], at = [], ix = [], v = new THREE.Vector3();
  const rad = (u) => r0 * (1 - 0.75 * u);
  for (let i = 0; i <= N; i++) { const u = i / N, o = c.getPointAt(u); for (let j = 0; j < SD; j++) { const a = j / SD * 6.283 + u * 9; v.copy(fr.normals[i]).multiplyScalar(Math.cos(a)).addScaledVector(fr.binormals[i], Math.sin(a)); const k = rad(u) * (j % 2 ? 1.15 : 0.85); pos.push(o.x + v.x * k, o.y + v.y * k, o.z + v.z * k); nor.push(v.x, v.y, v.z); ce.push(o.x, o.y, o.z); al.push(u); at.push(0); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < SD; j++) { const a = i * SD + j, b = i * SD + (j + 1) % SD; ix.push(a, b, a + SD, b, b + SD, a + SD); }
  const M = flat ? 46 : 24, tg = new THREE.Vector3(), s1 = new THREE.Vector3(), s2 = new THREE.Vector3();
  for (let i = 0; i < M; i++) {   // kökü geniş, ucu geriye kıvrık dikenler
    const u = 0.06 + 0.9 * i / M, o = c.getPointAt(u), fi = Math.round(u * N), a = i * 2.4; c.getTangentAt(u, tg); v.copy(fr.normals[fi]).multiplyScalar(Math.cos(a)).addScaledVector(fr.binormals[fi], Math.sin(a)); s1.copy(tg); s2.crossVectors(tg, v);
    const R = rad(u), h = R * (2.6 + (i % 3) * 0.7), w = R * 0.75, b0 = pos.length / 3;
    for (const [x, y] of [[1, 0], [0, 1], [-1.4, 0], [0, -1]]) { pos.push(o.x + v.x * R * 0.7 + s1.x * x * w + s2.x * y * w * 0.6, o.y + v.y * R * 0.7 + s1.y * x * w + s2.y * y * w * 0.6, o.z + v.z * R * 0.7 + s1.z * x * w + s2.z * y * w * 0.6); nor.push(v.x * 0.3 + s1.x * x + s2.x * y, v.y * 0.3 + s1.y * x + s2.y * y, v.z * 0.3 + s1.z * x + s2.z * y); ce.push(o.x, o.y, o.z); al.push(u); at.push(0.15); }
    pos.push(o.x + v.x * h + tg.x * w * 1.6, o.y + v.y * h + tg.y * w * 1.6, o.z + v.z * h + tg.z * w * 1.6); nor.push(v.x, v.y, v.z); ce.push(o.x, o.y, o.z); al.push(u); at.push(1);
    for (let j = 0; j < 4; j++) ix.push(b0 + j, b0 + (j + 1) % 4, b0 + 4);
  }
  const g = new THREE.BufferGeometry(); for (const [n, a, k] of [['position', pos, 3], ['normal', nor, 3], ['aC', ce, 3], ['aL', al, 1], ['aT', at, 1]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); g.setIndex(ix); g.userData.shared = true;
  return (_vineGeo[kind] = g);
}
function vineMat() {
  return new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uGrow: { value: 0 }, uErase: { value: 0 }, uHeat: { value: 0 }, uC: { value: new THREE.Vector3(1, 0.05, 0.08) }, uB: { value: new THREE.Vector3(1, 1, 1) } }, transparent: true, side: THREE.DoubleSide,
    vertexShader: 'attribute vec3 aC; attribute float aL; attribute float aT; uniform float uGrow; uniform float uT; varying float vL; varying float vT; varying vec3 vN; varying vec3 vV; varying vec3 vP;' +
      'void main(){ float g=clamp((uGrow-aL)*5.0,0.0,1.0); vL=aL; vT=aT; vP=position; vec3 p=aC+(position-aC)*g; p+=vec3(sin(uT*3.0+aL*7.0),0.0,cos(uT*2.6+aL*6.0))*0.05*aL; vec4 mv=modelViewMatrix*vec4(p,1.0); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }',
    fragmentShader: 'uniform float uT; uniform float uErase; uniform float uHeat; uniform float uGrow; uniform vec3 uC; uniform vec3 uB; varying float vL; varying float vT; varying vec3 vN; varying vec3 vV; varying vec3 vP;' +
      'float h3(vec3 p){ return fract(sin(dot(floor(p),vec3(12.9,78.2,37.7)))*43758.5); }' +
      'void main(){ if(vL>uGrow) discard; float e=h3(vP*9.0)*0.7+0.2-uErase+0.1*vL; if(e<0.0) discard; vec3 n=normalize(vN); float l=0.35+0.65*max(0.0,n.y*0.7+0.3+n.x*0.25); float fr=pow(1.0-abs(dot(n,normalize(vV))),2.5);' +
      ' vec3 c=mix(vec3(0.045,0.018,0.022),vec3(0.13,0.03,0.035),h3(vP*vec3(14.0,30.0,14.0)))*uB*l*1.6; float p=pow(0.5+0.5*sin(vL*26.0-uT*9.0),6.0); c+=uC*p*(0.35+uHeat)*(1.0-vT); c=mix(c,uC*0.85*(0.6+0.6*l),vT*vT); c+=uC*fr*(0.35+uHeat); c+=vec3(1.0,0.2,0.1)*(1.0-smoothstep(0.0,0.08,e))*step(0.001,uErase);' +
      ' gl_FragColor=vec4(c,1.0);\n#include <colorspace_fragment>\n}' });
}
// tek sarmaşık: t0'da topraktan fırlar, 'hold' sn kalır, geri çekilir
function vine(kind, x, z, rot, s, t0, hold, o = {}) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; const mat = vineMat(), t1 = new THREE.Group(), m = new THREE.Mesh(vineGeo(kind), mat), vc = o.cols || ROSE; if (o.vc) { mat.uniforms.uC.value.set(...o.vc); mat.uniforms.uB.value.set(...(o.vb || [1, 1, 1])); } t1.add(m); g.add(t1); m.frustumCulled = false; m.scale.set(s * (o.mirror ? -1 : 1), s * (o.sy || 1), s); let up = false; const gr = o.grow || 0.2;
  addFx(g, t0 + hold + 0.4, (k, dt, e) => { const t = e.t - t0; g.visible = t > 0; if (t <= 0) return; const a = 1 - Math.pow(1 - c01(t / gr), 2), b = c01((t - hold) / 0.4), u = mat.uniforms; u.uT.value = e.t; u.uGrow.value = a * 1.25; u.uErase.value = b; u.uHeat.value = Math.exp(-t * 5) + (o.heat ? o.heat(e.t) : 0); t1.rotation.x = (o.tilt || 0) * a; if (o.update) o.update(g, t1, e.t);
    if (!up) { up = true; if (!o.quiet) { shockwave(x, z, 1.1 * s, vc[2], 0.35); burst(x, 0.3, z, ['#3a1a14', vc[0]], qn(6), 5, { size: 0.2, life: 0.5, up: 3, gravity: 8 }); } } }, { onEnd: () => mat.dispose() });
  return g;
}
// gül: 5 kat taç yaprağı; uOpen 0 tomurcuk, 1 tam açık
let _roseGeo = null;
function roseGeo() {
  if (_roseGeo) return _roseGeo; const uv = [], dl = [], ix = [], NU = 4, NV = 6; let n = 0;
  [3, 4, 5, 6, 8].forEach((c, L) => { for (let i = 0; i < c; i++) { const d = i / c * 6.283 + L * 1.1; for (let v = 0; v <= NV; v++) for (let u = 0; u <= NU; u++) { uv.push(u / NU * 2 - 1, v / NV); dl.push(d, L / 4); }
    for (let v = 0; v < NV; v++) for (let u = 0; u < NU; u++) { const a = n + v * (NU + 1) + u; ix.push(a, a + 1, a + NU + 1, a + 1, a + NU + 2, a + NU + 1); } n += (NU + 1) * (NV + 1); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aUV', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aDL', new THREE.Float32BufferAttribute(dl, 2)); g.setIndex(ix); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.4, 0), 1.5); g.userData.shared = true; return (_roseGeo = g);
}
function roseMesh() {
  const mat = new THREE.ShaderMaterial({ uniforms: { uOpen: { value: 0 }, uT: { value: 0 }, uErase: { value: 0 }, uGlow: { value: 0 } }, transparent: true, side: THREE.DoubleSide,
    vertexShader: 'attribute vec2 aUV; attribute vec2 aDL; uniform float uOpen; uniform float uT; varying vec2 vU; varying float vLay; varying vec3 vW;' +
      'void main(){ float u=aUV.x, v=aUV.y, L=aDL.y; float o=clamp(uOpen*1.35-(1.0-L)*0.35,0.0,1.25); float len=0.42+0.62*L; float t=mix(0.02+0.10*L,0.12+0.92*L,o), cu=mix(-0.22,0.10+0.55*L,o); float a=t+v*cu+0.03*sin(uT*4.0+aDL.x*3.0)*L; float w=len*(0.62-0.12*o)*pow(max(0.0,sin(3.1416*(0.10+0.78*v))),0.7);' +
      ' float r=0.02+0.07*L+len*v*sin(a)-u*u*w*mix(0.55,0.28,o); float y=len*v*cos(a)+u*u*w*0.18*o+0.03*L*sin(u*7.0+aDL.x*5.0)*v*v; float c=cos(aDL.x), s=sin(aDL.x); vec3 p=vec3(s*r+c*u*w,y,c*r-s*u*w); vU=vec2(u,v); vLay=L; vec4 mv=modelViewMatrix*vec4(p,1.0); vW=mv.xyz; gl_Position=projectionMatrix*mv; }',
    fragmentShader: 'uniform float uErase; uniform float uGlow; varying vec2 vU; varying float vLay; varying vec3 vW; float h2(vec2 p){ return fract(sin(dot(floor(p),vec2(41.3,289.1)))*43758.5); }' +
      'void main(){ float e=1.05-vU.y*0.5-uErase*1.5+h2(vU*7.0+vLay*9.0)*0.35; if(e<0.0||(uErase>0.99)) discard; vec3 n=normalize(cross(dFdx(vW),dFdy(vW))); float l=0.45+0.55*abs(n.y*0.6+n.z*0.6+n.x*0.2); float ed=smoothstep(0.72,1.0,max(vU.y,abs(vU.x)*0.9));' +
      ' vec3 c=mix(vec3(0.10,0.0,0.008),vec3(0.46,0.004,0.02),smoothstep(0.05,0.9,vU.y)); c=c*l*l*1.6+vec3(0.8,0.05,0.07)*ed*0.3; c*=1.0+uGlow*0.5; c+=vec3(1.0,0.05,0.05)*uGlow*l*0.28*pow(1.0-vU.y,1.5); c+=vec3(1.0,0.35,0.15)*(1.0-smoothstep(0.0,0.12,e))*step(0.001,uErase); gl_FragColor=vec4(c,1.0);\n#include <colorspace_fragment>\n}' });
  const m = new THREE.Mesh(roseGeo(), mat); m.frustumCulled = false; return { m, mat };
}
function petalStorm(c, R, n, up = 3) { for (let j = 0; j < qn(n); j++) { const a = Math.random() * 6.283, r = R * rnd(0.35, 1); emit(c.x + Math.cos(a) * r, rnd(0.2, 2.4), c.z + Math.sin(a) * r, { vx: -Math.sin(a) * 7, vz: Math.cos(a) * 7, vy: rnd(0.4, up), color: ROSE[j % 3], size: rnd(0.14, 0.32), life: rnd(0.45, 0.85), drag: 0.8 }); } }
// ---------------------------------------------------------------- 1. DİKEN YOLU: yeri yararak ilerleyen dikenli sarmaşıklar, sonunda diken patlaması
function nurcanDiken(sk, ctx, f, face, follow, T) {
  const cp = follow || f, P = { x: cp.x, z: cp.z }, R = sk.radius, A = sk.ahead || 5, dx = Math.sin(face), dz = Math.cos(face), C = { x: P.x + dx * A, z: P.z + dz * A }, near = T.slice(0, 8), N = FXQ > 0.55 ? 10 : 7, far = A + R * 0.8;
  magicCircle(P.x, P.z, 1.8, ROSE[0], 1.0, { spin: 4, alpha: 0.9 }); charge(follow, null, ROSE[0], 0.28, qn(18)); magicCircle(C.x, C.z, R, ROSE[2], 1.6, { spin: 1.5, alpha: 0.7 });
  for (let i = 0; i < N; i++) { const u = i / (N - 1), d = 1.3 + (far - 1.3) * u, sd = i % 2 ? 1 : -1, w = sd * (0.6 + 0.9 * u); vine('kavis', P.x + dx * d + dz * w, P.z + dz * d - dx * w, face - sd * (0.9 + 0.5 * Math.random()), 0.8 + 0.5 * u, 0.24 + u * 0.55, 1.35 - u * 0.4, { mirror: sd < 0 }); }
  later(() => { shakeCam(0.3, 0.6, P.x, P.z); flash(P.x + dx * 2, 1, P.z + dz * 2, ROSE[0], 90, 0.4); }, 250);
  [450, 750].forEach((ms) => later(() => { for (const q of near) { hitFeel(q, P, BLOOD, 0.9); burst(q.x, 1, q.z, BLOOD, qn(8), 5, { size: 0.2, life: 0.5, up: 1 }); } shockwave(C.x, C.z, R * 0.7, ROSE[0], 0.35); }, ms));
  later(() => {
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; vine('duz', C.x + Math.sin(a) * R * 0.22, C.z + Math.cos(a) * R * 0.22, a, 1.0 + (i % 3) * 0.2, 0, 0.55, { tilt: 0.75, grow: 0.12, quiet: true }); }
    burstStar(C.x, C.z, Math.min(R, 7) * 1.05, { tint: '#ff1030', tintK: 0.92, rim: '#ff3048', dur: 1.0 }); blastDome(C.x, C.z, R * 0.85, ROSE[0]); shockwave(C.x, C.z, R * 1.2, ROSE[0], 0.6); groundSlam(C.x, C.z, ROSE[0], R * 0.55, 1.3); flash(C.x, 1.6, C.z, '#ffd0d0', 140, 0.35); flash(C.x, 1.3, C.z, ROSE[0], 130, 0.8); burst(C.x, 0.7, C.z, ROSE, qn(46), 12, { size: 0.28, life: 0.7, up: 3 }); petalRain(C.x, C.z, R * 0.8, 14, PETALS); shakeCam(0.75, 0.45, C.x, C.z);
    for (const q of near) { critBlast(q, BLOOD, 1); impact(q, ROSE[0], 1.2); }
  }, 1150);
}
// ---------------------------------------------------------------- 2. DİKENLİ KIRBAÇ: iki dev sarmaşık çevrede döner, düşmanları kendine çeker, dikenler dışa fışkırır
function nurcanKirbac(sk, ctx, f, face, follow, T) {
  const cp = follow || f, caster = ctx.caster, R = sk.radius, near = T.slice(0, 9); let did = 0;
  swordFire(caster, 1.5, ROSE[0], 1); magicCircle(cp.x, cp.z, R, ROSE[0], 1.6, { follow, spin: -4, alpha: 0.8 }); charge(follow, null, ROSE[0], 0.25, qn(18));
  const g = new THREE.Group(), L = [0, 1, 2].slice(0, FXQ > 0.55 ? 3 : 2).map((i) => { const mat = vineMat(), m = new THREE.Mesh(vineGeo('kirbac'), mat); m.frustumCulled = false; g.add(m); return { m, mat, i }; });
  addFx(g, 1.6, (k, dt, e) => { const t = e.t, c = follow || f, gr = 1 - Math.pow(1 - c01((t - 0.1) / 0.3), 2), pull = sm3(c01((t - 0.95) / 0.33)); g.position.set(c.x, groundFn(c.x, c.z), c.z);
    L.forEach((q) => { const s = R * (1 - 0.72 * pull) * (q.i === 2 ? 0.7 : 1); q.m.rotation.set(0.12 * Math.sin(t * 7 + q.i * 2), t * (q.i === 2 ? -10 : 8.5) + q.i * Math.PI + face, 0.12 * Math.cos(t * 6 + q.i)); q.m.position.y = 0.8 + q.i * 0.45; q.m.scale.set(s, s, s); const u = q.mat.uniforms; u.uT.value = t; u.uGrow.value = gr * 1.25; u.uHeat.value = 0.4 + pull; u.uErase.value = c01((t - 1.28) / 0.3); });
    petalStorm(c, R * (1 - 0.6 * pull), 5);
    if (did < 2 && t >= [0.4, 0.8][did]) { did++; shockwave(c.x, c.z, R, ROSE[0], 0.4); shakeCam(0.28, 0.2, c.x, c.z); flash(c.x, 1.3, c.z, ROSE[0], 80, 0.3); for (let i = 0; i < 3; i++) crescentWave(c.x, c.z, face + i * 2.094 + did, i % 2 ? ROSE[1] : ROSE[0], { r: 2, dist: R * 0.7, speed: 14, y: 1 }); for (const q of near) { hitFeel(q, c, BLOOD, 0.9); soulThread(q, c, 0); } }
    if (did === 2 && t >= 1.3) { did = 3;
      for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + 0.2; vine('duz', c.x + Math.sin(a) * 1.5, c.z + Math.cos(a) * 1.5, a, R * 0.2 + (i % 2) * 0.25, 0, 0.6, { tilt: 0.95, grow: 0.14, quiet: true }); }
      blastDome(c.x, c.z, R, ROSE[0]); shockwave(c.x, c.z, R * 1.25, ROSE[0], 0.65); shockwave(c.x, c.z, R * 0.7, '#ffffff', 0.4); groundSlam(c.x, c.z, ROSE[0], R * 0.6, 1.3); flash(c.x, 1.6, c.z, '#ffd8d8', 150, 0.35); flash(c.x, 1.4, c.z, ROSE[0], 140, 0.8); burst(c.x, 0.8, c.z, ROSE, qn(54), 14, { size: 0.28, life: 0.75, up: 2 }); petalRain(c.x, c.z, R * 0.9, 22, PETALS); shakeCam(0.85, 0.5, c.x, c.z);
      for (const q of near) { critBlast(q, BLOOD, 1.1); impact(q, ROSE[0], 1.3); } }
  }, { onEnd: () => L.forEach((q) => q.mat.dispose()) });
}
// ---------------------------------------------------------------- 3. KANLI GÜL: düşmanların altında dev gül açar, sarmaşıklar bağlar, can emer, yaprak yağmuruyla patlar
function nurcanGul(sk, ctx, f, face, follow, T) {
  const cp = follow || f, R = sk.radius, A = sk.ahead || 4.5, C = { x: cp.x + Math.sin(face) * A, z: cp.z + Math.cos(face) * A }, near = T.slice(0, 8), S = Math.min(R, 7) * 0.72, { m, mat } = roseMesh(), g = new THREE.Group(); g.position.set(C.x, 0, C.z); g.add(m); let did = 0;
  magicCircle(C.x, C.z, R, ROSE[0], 2.2, { spin: 1.2, alpha: 0.85 }); magicCircle(cp.x, cp.z, 1.7, ROSE[0], 2.0, { follow, spin: -3, alpha: 0.8 }); charge(follow, null, ROSE[0], 0.35, qn(18)); flash(C.x, 1, C.z, ROSE[0], 80, 0.6);
  for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + 0.3; vine('kafes', C.x + Math.sin(a) * R * 0.86, C.z + Math.cos(a) * R * 0.86, a + Math.PI, R * 0.13, 0.22 + i * 0.05, 1.6, { mirror: i % 2, quiet: i % 2 }); }
  addFx(g, 2.5, (k, dt, e) => { const t = e.t, up = sm3(c01((t - 0.1) / 0.35)), op = sm3(c01((t - 0.35) / 0.45)), beat = t > 0.6 && t < 1.7 ? Math.max(0, Math.sin((t - 0.6) * Math.PI / 0.4)) : 0, sq = sm3(c01((t - 1.55) / 0.3)), pop = sm3(c01((t - 1.88) / 0.14)), s = S * (0.15 + 0.85 * up) * (1 + 0.07 * beat - 0.16 * sq * (1 - pop) + 0.45 * pop);
    m.scale.set(s, s * (0.9 + 0.25 * sq * (1 - pop)), s); m.position.y = 0.05 - S * 0.5 * (1 - up); m.rotation.y = face + 0.7 * op + 2.6 * sq; const u = mat.uniforms; u.uT.value = t; u.uOpen.value = op * (1 - 0.8 * sq) + pop * 1.0; u.uGlow.value = 0.15 + 0.5 * beat + 1.3 * sq * (1 - pop) + 0.6 * pop; u.uErase.value = c01((t - 1.95) / 0.45);
    if (t > 0.5 && t < 1.9) petalStorm(C, R * 0.9, 4);
    if (did < 3 && t >= [0.6, 1.0, 1.4][did]) { if (!did) shakeCam(0.4, 0.28, C.x, C.z); did++; flash(C.x, 1.6, C.z, ROSE[0], 90, 0.3); shockwave(C.x, C.z, R * 0.8, ROSE[1], 0.35); (near.length ? near.slice(0, 5) : [C]).forEach((q, i) => { if (near.length) hitFeel(q, C, BLOOD, 0.9); soulThread(q, cp, i * 0.04); soulThread(q, cp, 0.1 + i * 0.04); }); }
    if (did === 3 && t >= 1.9) { did = 4; blastDome(C.x, C.z, R, ROSE[0]); burstStar(C.x, C.z, Math.min(R, 7) * 1.1, { tint: '#ff1838', tintK: 0.9, rim: '#ff4058', dur: 1.2 }); shockwave(C.x, C.z, R * 1.3, ROSE[0], 0.7); shockwave(C.x, C.z, R * 0.7, '#ffffff', 0.4); groundSlam(C.x, C.z, ROSE[0], R * 0.6, 1.2); flash(C.x, 2, C.z, '#ffffff', 140, 0.35); flash(C.x, 1.5, C.z, ROSE[0], 150, 0.9); burst(C.x, 1.6, C.z, ROSE, qn(60), 13, { size: 0.3, life: 0.9, up: 3 }); petalRain(C.x, C.z, R, 40, PETALS); shakeCam(0.85, 0.5, C.x, C.z); for (const q of near) { critBlast(q, BLOOD, 1.1); impact(q, ROSE[0], 1.3); soulThread(q, cp, 0.05); } }
  }, { onEnd: () => mat.dispose() });
}
// ---------------------------------------------------------------- 4. KRALİÇENİN BAHÇESİ: dikenli kafes yükselir, güller açar, Nurcan dev gülün üstünde yükselir; bahçe çöker
function nurcanBahce(sk, ctx, f, face, follow, T) {
  const cp = follow || f, C = { x: cp.x, z: cp.z }, R = sk.radius, near = T.slice(0, 9), RR = Math.min(R, 10), N = FXQ > 0.55 ? 12 : 8, ticks = [0.9, 1.3, 1.7, 2.1], END = 2.5; let did = 0;
  magicCircle(C.x, C.z, R, ROSE[0], 3.0, { spin: 0.9, alpha: 0.9 }); magicCircle(C.x, C.z, R * 0.55, ROSE[1], 2.8, { spin: -2, alpha: 0.7 }); charge(follow, null, ROSE[0], 0.5, qn(30)); flash(C.x, 2, C.z, ROSE[0], 110, 0.8);
  for (let i = 0; i < N; i++) { const a = i / N * 6.283 + face, x = C.x + Math.sin(a) * RR * 0.95, z = C.z + Math.cos(a) * RR * 0.95;   // kafes: içe kıvrılır, hükümde ortaya kapanır
    vine('kafes', x, z, a + Math.PI, RR * 0.17, 0.2 + i * 0.05, 2.65 - i * 0.05, { mirror: i % 2, grow: 0.5, quiet: i % 3, heat: (t) => c01((t - 2.1) / 0.4) * 0.9, update: (g, t1, t) => { t1.rotation.x = 0.55 * sm3(c01((t - 2.3) / 0.2)) - 0.12 * sm3(c01((t - 1.9) / 0.4)); } }); }
  const small = []; for (let i = 0; i < 6; i++) { const a = face + i / 6 * 6.283 + 0.5, r = roseMesh(), g = new THREE.Group(); g.position.set(C.x + Math.sin(a) * RR * 0.6, 0, C.z + Math.cos(a) * RR * 0.6); g.add(r.m); const t0 = 0.55 + i * 0.22;
    addFx(g, 3.0, (k, dt, e) => { const t = e.t - t0, up = sm3(c01(t / 0.3)), op = sm3(c01((t - 0.12) / 0.4)), s = RR * 0.2 * up; r.m.visible = t > 0; r.m.scale.setScalar(Math.max(0.001, s)); r.m.rotation.y = op * 1.2 + i; const u = r.mat.uniforms; u.uT.value = e.t; u.uOpen.value = op; u.uGlow.value = 0.2 + 0.9 * Math.exp(-Math.max(0, t) * 4) + c01((e.t - 2.2) / 0.3) * 0.8; u.uErase.value = c01((e.t - END) / 0.45); }, { onEnd: () => r.mat.dispose() }); }
  const big = roseMesh(), g = new THREE.Group(); g.position.set(C.x, 0, C.z); g.add(big.m);
  addFx(g, 3.5, (k, dt, e) => { const t = e.t, up = sm3(c01((t - 0.4) / 0.6)), op = sm3(c01((t - 0.8) / 1.0)), pop = sm3(c01((t - END + 0.04) / 0.22)), s = RR * (0.36 * up + 0.5 * pop); big.m.scale.set(s, s * (1 - 0.35 * pop), s); big.m.rotation.y = face + 1.2 * op + 1.5 * pop; const u = big.mat.uniforms; u.uT.value = t; u.uOpen.value = op * 0.9 + 0.1 * pop; u.uGlow.value = 0.15 + 0.12 * Math.sin(t * 9) + 1.4 * c01((t - 2.1) / 0.4) * (1 - 0.6 * pop); u.uErase.value = c01((t - 2.85) / 0.6);
    if (t > 0.5 && t < 2.5) petalStorm(C, RR, 7, 5);
    if (did < 4 && t >= ticks[did]) { did++; shockwave(C.x, C.z, R * (0.6 + did * 0.1), ROSE[0], 0.45); flash(C.x, 1.6, C.z, ROSE[0], 100, 0.35); shakeCam(0.32, 0.25, C.x, C.z); near.forEach((q, i) => { hitFeel(q, C, BLOOD, 0.9); if (i < 5) { vine('duz', q.x, q.z, i * 1.7, 0.7, 0, 0.3, { quiet: true, grow: 0.12 }); if (did % 2) soulThread(q, cp, 0); } }); }
    if (did === 4 && t >= END) { did = 5;
      for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; vine('duz', C.x + Math.sin(a) * RR * 0.3, C.z + Math.cos(a) * RR * 0.3, a, RR * 0.2, 0, 0.65, { tilt: 0.85, grow: 0.15, quiet: true }); }
      burstStar(C.x, C.z, RR * 1.2, { tint: '#ff1030', tintK: 0.92, rim: '#ff5060', dur: 1.4 }); blastDome(C.x, C.z, R, ROSE[0]); pillar(C.x, C.z, ROSE[0], 12, 0.9, { r: 1.8 }); shockwave(C.x, C.z, R * 1.35, ROSE[0], 0.85); shockwave(C.x, C.z, R * 0.85, '#ffffff', 0.5); groundSlam(C.x, C.z, ROSE[0], R * 0.7, 1.6); flash(C.x, 3, C.z, '#ffffff', 190, 0.4); flash(C.x, 2, C.z, ROSE[0], 180, 1.2); burst(C.x, 1.4, C.z, ROSE, qn(80), 16, { size: 0.32, life: 1, up: 4 }); petalRain(C.x, C.z, R * 0.7, 40, PETALS); petalRain(C.x, C.z, R * 1.1, 30, PETALS); shakeCam(1.25, 0.75, C.x, C.z);
      for (const q of near) { critBlast(q, BLOOD, 1.2); impact(q, ROSE[0], 1.5); } }
  }, { onEnd: () => big.mat.dispose() });
}

// ======================================================================================
// ORMAN ECESİ: v_sarmasik (Menekşe Sarmaşığı), v_spor (Zehirli Sporlar), v_nefes (Ormanın Nefesi), v_kadim (Kadim Menekşe Ağacı)
// AY KILIÇÇISI: y_hilal (Ay Hilali), y_iksir (Ay Işığı Dansı), y_yildiz (Yıldız Kesiği), y_tutulma (Ay Tutulması)
// Zamanlar game.js MOVES.v_*/y_* ve sunucu sk.hits ile aynı.
// ======================================================================================
const MENEKSE = ['#a05cff', '#e0c0ff', '#5a1fb0'], ZEHIR = ['#7dff3a', '#d8ff9a', '#2f9a1a'], YAPRAK = ['#5fe07a', '#d8ffc0', '#a05cff'], AYC = ['#8fb8ff', '#f0f4ff', '#7a4dff'];
const VM = { vc: [0.5, 0.16, 1.0], vb: [0.8, 1.7, 0.9], cols: MENEKSE }, VY = { vc: [0.2, 0.9, 0.25], vb: [0.7, 1.9, 0.7], cols: YAPRAK };
const storm = (c, R, n, cols, up = 3, sp = 7) => { for (let j = 0; j < qn(n); j++) { const a = Math.random() * 6.283, r = R * rnd(0.3, 1); emit(c.x + Math.cos(a) * r, rnd(0.2, 2.6), c.z + Math.sin(a) * r, { vx: -Math.sin(a) * sp, vz: Math.cos(a) * sp, vy: rnd(0.4, up), color: cols[j % 3], size: rnd(0.14, 0.34), life: rnd(0.45, 0.9), drag: 0.8 }); } };
const bigBlast = (C, R, cols, tint, near, pow = 1) => {   // ortak bitiş patlaması
  burstStar(C.x, C.z, Math.min(R, 8) * 1.1, { tint, tintK: 0.9, rim: cols[0], dur: 1.1 }); blastDome(C.x, C.z, R * 0.95, cols[0]); shockwave(C.x, C.z, R * 1.3, cols[0], 0.7); shockwave(C.x, C.z, R * 0.7, '#ffffff', 0.4); groundSlam(C.x, C.z, cols[0], R * 0.6, 1.1 + 0.4 * pow);
  flash(C.x, 1.8, C.z, '#ffffff', 140, 0.35); flash(C.x, 1.4, C.z, cols[0], 130 + 40 * pow, 0.9); burst(C.x, 1, C.z, cols, qn(50 + 24 * pow), 13, { size: 0.3, life: 0.85, up: 3 }); shakeCam(0.6 + 0.4 * pow, 0.4 + 0.2 * pow, C.x, C.z); for (const q of near) { critBlast(q, cols, 1 + 0.2 * pow); impact(q, cols[0], 1.2 + 0.2 * pow); } };
const at2 = (cp, face, A) => ({ x: cp.x + Math.sin(face) * A, z: cp.z + Math.cos(face) * A });
// parlayan mantar: beyaz sap, benekli şapka; köşe renkleriyle boyanır
let _mushGeo = null;
function mushGeo() {
  if (_mushGeo) return _mushGeo;
  const pts = [[0.001, 0], [0.13, 0], [0.09, 0.25], [0.08, 0.6], [0.1, 0.72], [0.42, 0.66], [0.5, 0.72], [0.46, 0.88], [0.32, 1.02], [0.14, 1.1], [0.001, 1.12]].map((p) => new THREE.Vector2(...p)), g = new THREE.LatheGeometry(pts, 28), P = g.attributes.position, N = g.attributes.normal, col = [];
  const spots = Array.from({ length: 11 }, (_, i) => { const a = i * 2.4, r = 0.08 + 0.36 * ((i * 0.37) % 1); return [Math.cos(a) * r, Math.sin(a) * r, 0.045 + 0.03 * ((i * 0.61) % 1)]; });
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), cap = y > 0.67, l = 0.45 + 0.55 * Math.max(0, N.getY(i) * 0.7 + 0.3 + N.getX(i) * 0.25); let c = cap ? (y < 0.73 ? [0.75, 1, 0.4] : [0.22, 0.62, 0.08]) : [0.85, 0.95, 0.7]; if (cap && y > 0.74 && spots.some((s) => Math.hypot(x - s[0], z - s[1]) < s[2] * 1.5)) c = [1, 1, 0.75]; col.push(c[0] * l, c[1] * l, c[2] * l); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.userData.shared = true; return (_mushGeo = g);
}
function mushroom(x, z, s, t0, pop, R) {   // topraktan çıkar, şişer, spor bulutuyla patlar
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide }), m = new THREE.Mesh(mushGeo(), mat), g = new THREE.Group(); g.position.set(x, 0, z); g.add(m); m.rotation.z = rnd(-0.15, 0.15); m.rotation.y = rnd(0, 6); let b = false;
  addFx(g, pop + 0.25, (k, dt, e) => { const t = e.t - t0; g.visible = t > 0; if (t <= 0) return; const u = c01(t / 0.28), up = 1 + 2.2 * Math.pow(u - 1, 3) + 1.2 * Math.pow(u - 1, 2), sw = sm3(c01((e.t - pop + 0.3) / 0.3)), w = 0.04 * Math.sin(e.t * 26) * sw; m.scale.set(s * up * (1 + 0.4 * sw + w), s * up * (1 + 0.12 * sw - w), s * up * (1 + 0.4 * sw + w)); mat.color.setScalar(1 + 1.6 * sw);
    if (Math.random() < 0.5 * FXQ) emit(x + rnd(-0.4, 0.4) * s, s * rnd(0.6, 1.1), z + rnd(-0.4, 0.4) * s, { vy: rnd(0.5, 1.6), color: ZEHIR[(Math.random() * 3) | 0], size: rnd(0.12, 0.24), life: rnd(0.5, 1), drag: 1 });
    if (e.t >= pop) { mat.opacity = 0; if (!b) { b = true; burst(x, s * 0.8, z, ZEHIR, qn(18), 6, { size: 0.32, life: 0.8, up: 2 }); shockwave(x, z, R, ZEHIR[0], 0.45); flash(x, 1, z, ZEHIR[0], 70, 0.35); for (let j = 0; j < qn(16); j++) { const a = Math.random() * 6.283, v = rnd(1, 3.2); emit(x, s * 0.7, z, { vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: rnd(0.2, 1.4), color: ZEHIR[j % 3], size: rnd(0.6, 1.2), life: rnd(0.8, 1.6), drag: 2.4, grow: 0.7 }); } shakeCam(0.25, 0.2, x, z); } } }, { onEnd: () => mat.dispose() });
}
function violet(x, z, s, t0, dur) {   // beş yapraklı menekşe (gül geometrisi, mor)
  const r = roseMesh(), g = new THREE.Group(); g.position.set(x, 0, z); r.m.material.fragmentShader = r.m.material.fragmentShader.replace('vec3(0.10,0.0,0.008),vec3(0.46,0.004,0.02)', 'vec3(0.10,0.02,0.22),vec3(0.36,0.10,0.95)').replace('vec3(0.8,0.05,0.07)', 'vec3(0.75,0.5,1.0)').replace('vec3(1.0,0.05,0.05)', 'vec3(0.6,0.25,1.0)').replace('vec3(1.0,0.35,0.15)', 'vec3(0.7,0.4,1.0)'); g.add(r.m);
  addFx(g, t0 + dur, (k, dt, e) => { const t = e.t - t0; r.m.visible = t > 0; const up = sm3(c01(t / 0.3)); r.m.scale.setScalar(Math.max(0.001, s * up)); r.m.rotation.y = x + up * 1.5; const u = r.mat.uniforms; u.uT.value = e.t; u.uOpen.value = sm3(c01((t - 0.1) / 0.4)); u.uGlow.value = 0.3 + 0.8 * Math.exp(-Math.max(0, t) * 4); u.uErase.value = c01((t - dur + 0.45) / 0.4); }, { onEnd: () => r.mat.dispose() });
}
// ---------------------------------------------------------------- 1. MENEKŞE SARMAŞIĞI
function ormanSarmasik(sk, ctx, f, face, follow, T) {
  const cp = follow || f, P = { x: cp.x, z: cp.z }, R = sk.radius, A = sk.ahead || 5, C = at2(P, face, A), near = T.slice(0, 8), dx = Math.sin(face), dz = Math.cos(face), N = FXQ > 0.55 ? 9 : 6, far = A + R * 0.75;
  magicCircle(P.x, P.z, 1.8, MENEKSE[0], 1.0, { spin: 4, alpha: 0.9 }); charge(follow, null, MENEKSE[0], 0.28, qn(18)); magicCircle(C.x, C.z, R, YAPRAK[0], 1.7, { spin: 1.5, alpha: 0.75 });
  for (let i = 0; i < N; i++) { const u = i / (N - 1), d = 1.3 + (far - 1.3) * u, sd = i % 2 ? 1 : -1, w = sd * (0.6 + 1.1 * u), x = P.x + dx * d + dz * w, z = P.z + dz * d - dx * w; vine('kavis', x, z, face - sd * (0.9 + 0.5 * Math.random()), 0.8 + 0.5 * u, 0.24 + u * 0.5, 1.4 - u * 0.35, { ...(i % 3 ? VM : VY), mirror: sd < 0 }); violet(x + rnd(-0.5, 0.5), z + rnd(-0.5, 0.5), 0.55 + 0.4 * u, 0.4 + u * 0.5, 1.3 - u * 0.3); }
  near.slice(0, 4).forEach((q, i) => { for (let j = 0; j < 3; j++) vine('duz', q.x + Math.sin(j * 2.09) * 0.6, q.z + Math.cos(j * 2.09) * 0.6, j * 2.09 + Math.PI, 0.7, 0.5 + i * 0.05, 0.75, { ...VM, tilt: 0.3, quiet: true }); });
  [450, 800].forEach((ms) => later(() => { for (const q of near) { hitFeel(q, P, MENEKSE, 0.9); burst(q.x, 1, q.z, MENEKSE, qn(8), 5, { size: 0.2, life: 0.5, up: 1 }); } shockwave(C.x, C.z, R * 0.7, MENEKSE[0], 0.35); shakeCam(0.25, 0.2, C.x, C.z); }, ms));
  later(() => { for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; vine('duz', C.x + Math.sin(a) * R * 0.22, C.z + Math.cos(a) * R * 0.22, a, 1.0 + (i % 3) * 0.2, 0, 0.55, { ...VM, tilt: 0.75, grow: 0.12, quiet: true }); } bigBlast(C, R, MENEKSE, '#8a3cff', near, 0.6); petalRain(C.x, C.z, R * 0.9, 26, MENEKSE); }, 1200);
}
// ---------------------------------------------------------------- 2. ZEHİRLİ SPORLAR
function ormanSpor(sk, ctx, f, face, follow, T) {
  const cp = follow || f, R = sk.radius, C = at2(cp, face, sk.ahead || 5), near = T.slice(0, 9), pops = [0.5, 0.85, 1.2, 1.6];
  magicCircle(C.x, C.z, R, ZEHIR[0], 1.9, { spin: 1.2, alpha: 0.85 }); magicCircle(cp.x, cp.z, 1.7, ZEHIR[0], 1.4, { follow, spin: -3, alpha: 0.8 }); charge(follow, null, ZEHIR[0], 0.3, qn(18));
  for (let i = 0; i < 9; i++) { const g3 = (i / 3) | 0, a = i * 2.4 + face, r = R * (0.35 + 0.5 * ((i * 0.37) % 1)); mushroom(C.x + Math.sin(a) * r, C.z + Math.cos(a) * r, 0.9 + 0.5 * ((i * 0.53) % 1), 0.08 + i * 0.04, pops[g3], R * 0.4); }
  mushroom(C.x, C.z, R * 0.42, 0.35, pops[3], R);
  const g = {}; let did = 0; addFx(null, 2.4, (k, dt, e) => { const t = e.t; if (t > 0.5) storm(C, R, 3, ZEHIR, 1.6, 2.5);
    if (did < 3 && t >= pops[did]) { did++; for (const q of near) hitFeel(q, C, ZEHIR, 0.8); }
    if (did === 3 && t >= pops[3]) { did = 4; bigBlast(C, R, ZEHIR, '#4fd01a', near, 0.7); for (let j = 0; j < qn(46); j++) { const a = Math.random() * 6.283, r = R * Math.sqrt(Math.random()); emit(C.x + Math.cos(a) * r, rnd(0.2, 1.6), C.z + Math.sin(a) * r, { vx: Math.cos(a) * 1.2, vz: Math.sin(a) * 1.2, vy: rnd(0.2, 1.2), color: ZEHIR[j % 3], size: rnd(0.8, 1.6), life: rnd(1, 2), drag: 1.6, grow: 0.6 }); } } });
}
// ---------------------------------------------------------------- 3. ORMANIN NEFESİ: yaprak kasırgası, düşmanın canı Ece'ye akar
function ormanNefes(sk, ctx, f, face, follow, T) {
  const cp = follow || f, R = sk.radius, near = T.slice(0, 9), ticks = [0.5, 0.9, 1.3]; let did = 0;
  magicCircle(cp.x, cp.z, R, YAPRAK[0], 2.1, { follow, spin: 2, alpha: 0.9 }); magicCircle(cp.x, cp.z, R * 0.5, MENEKSE[0], 2.0, { follow, spin: -4, alpha: 0.8 }); charge(follow, null, YAPRAK[0], 0.35, qn(26));
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; vine('kafes', cp.x + Math.sin(a) * R * 0.92, cp.z + Math.cos(a) * R * 0.92, a + Math.PI, R * 0.12, 0.15 + i * 0.04, 1.6, { ...(i % 2 ? VY : VM), mirror: i % 2, quiet: i % 2 }); violet(cp.x + Math.sin(a + 0.4) * R * 0.7, cp.z + Math.cos(a + 0.4) * R * 0.7, 0.9, 0.35 + i * 0.05, 1.5); }
  addFx(null, 2.3, (k, dt, e) => { const t = e.t, c = follow || f; storm(c, R * (0.4 + 0.6 * c01(t)), 8, YAPRAK, 5, 9);
    for (let j = 0; j < 2; j++) { const a = t * 7 + j * Math.PI, h = (t * 2.2) % 3.6; emit(c.x + Math.cos(a) * 1.3, h, c.z + Math.sin(a) * 1.3, { vy: 0.6, color: YAPRAK[j], size: 0.42, life: 0.55, drag: 1 }); }
    if (did < 3 && t >= ticks[did]) { did++; shockwave(c.x, c.z, R, YAPRAK[0], 0.45); flash(c.x, 1.6, c.z, YAPRAK[0], 90, 0.35); near.slice(0, 6).forEach((q, i) => { hitFeel(q, c, YAPRAK, 0.8); lifeThread(q, c, i * 0.04); lifeThread(q, c, 0.12 + i * 0.04); }); }
    if (did === 3 && t >= 1.8) { did = 4; bigBlast(c, R, YAPRAK, '#3fd060', near, 0.8); pillar(c.x, c.z, YAPRAK[0], 9, 0.9, { r: Math.min(1.5, R * 0.21) }); petalRain(c.x, c.z, R, 34, YAPRAK); for (const q of near.slice(0, 6)) lifeThread(q, c, 0.1); } });
}
function lifeThread(from, to, delay) {   // yeşil can ipliği
  const P0 = { x: from.x + rnd(-0.4, 0.4), y: rnd(0.8, 1.6), z: from.z + rnd(-0.4, 0.4) }, side = rnd(-2, 2), hi = rnd(1, 2.4); let done = false;
  addFx(null, delay + 0.5, (k, dt, e) => { const u = c01((e.t - delay) / 0.45); if (e.t < delay) return; const w = u * u, c = Math.sin(Math.PI * u), lx = to.x - P0.x, lz = to.z - P0.z, d = Math.hypot(lx, lz) || 1; for (let j = 0; j < 2; j++) emit(P0.x + lx * w - lz / d * side * c, P0.y + (1.1 - P0.y) * w + hi * c, P0.z + lz * w + lx / d * side * c, { color: j ? '#eaffd8' : YAPRAK[0], size: j ? 0.2 : 0.42, life: 0.28, drag: 1 }); if (u >= 1 && !done) { done = true; burst(to.x, 1.2, to.z, YAPRAK, qn(5), 2.5, { size: 0.18, life: 0.4, up: 1 }); } });
}
// ---------------------------------------------------------------- 4. KADİM MENEKŞE AĞACI: dev kristal ağaç yükselir, kökler sarar, taç yaprakları iner
function ormanKadim(sk, ctx, f, face, follow, T) {
  const cp = follow || f, R = sk.radius, C = at2(cp, face, sk.ahead || 3), near = T.slice(0, 9), RR = Math.min(R, 10), ticks = [0.9, 1.3, 1.7, 2.1], END = 2.5; let did = 0;
  magicCircle(C.x, C.z, R, MENEKSE[0], 3.1, { spin: 0.8, alpha: 0.95 }); magicCircle(C.x, C.z, R * 0.6, YAPRAK[0], 2.9, { spin: -1.8, alpha: 0.7 }); charge(follow, null, MENEKSE[0], 0.5, qn(30)); flash(C.x, 2, C.z, MENEKSE[0], 110, 0.8); screenDim(0.35, 2200, '#0c0420');
  for (let i = 0; i < (FXQ > 0.55 ? 10 : 7); i++) { const a = i * 0.628 + face; vine('kavis', C.x + Math.sin(a) * RR * 0.5, C.z + Math.cos(a) * RR * 0.5, a, RR * 0.2, 0.3 + i * 0.05, 2.3, { ...(i % 2 ? VM : VY), mirror: i % 2, quiet: i % 3 }); if (i % 2) violet(C.x + Math.sin(a + 0.3) * RR * 0.75, C.z + Math.cos(a + 0.3) * RR * 0.75, 1.1, 0.7 + i * 0.1, 2.2 - i * 0.1); }
  const g = new THREE.Group(); g.position.set(C.x, 0, C.z); let mat = null; fxModel('menekse_agac', (M) => { mat = ghostMat(M, '#a070ff', { gain: 1.5, shade: 0.7 }); const m = new THREE.Mesh(M.geo, mat); m.renderOrder = 4; g.add(m); });
  addFx(g, 3.5, (k, dt, e) => { const t = e.t, up = sm3(c01((t - 0.3) / 0.8)), beat = t > 0.9 && t < 2.3 ? Math.max(0, Math.sin((t - 0.9) * Math.PI / 0.4)) : 0, pop = c01((t - END) / 0.2), s = RR * 0.62; g.scale.set(s * (0.35 + 0.65 * up) * (1 + 0.03 * beat + 0.12 * pop), Math.max(0.01, s * up * (1 + 0.04 * beat)), s * (0.35 + 0.65 * up) * (1 + 0.03 * beat + 0.12 * pop)); g.rotation.y = face + 0.25 * up; if (mat) { const u = mat.uniforms; u.uT.value = t; u.uGain.value = 1.3 + 0.9 * beat + 2.2 * c01((t - 2.1) / 0.4) * (1 - pop); u.uErase.value = c01((t - 2.8) / 0.65); }
    if (t > 0.6 && t < 2.7) { storm(C, RR, 5, MENEKSE, 4, 6); for (let j = 0; j < qn(3); j++) { const a = Math.random() * 6.283, r = RR * Math.random() * 0.8; emit(C.x + Math.cos(a) * r, RR * rnd(0.7, 1.1), C.z + Math.sin(a) * r, { vx: rnd(-0.6, 0.6), vz: rnd(-0.6, 0.6), vy: rnd(-4, -2), color: MENEKSE[j % 3], size: rnd(0.16, 0.34), life: rnd(0.9, 1.5) }); } }
    if (did < 4 && t >= ticks[did]) { did++; shockwave(C.x, C.z, R * (0.55 + did * 0.12), did % 2 ? MENEKSE[0] : YAPRAK[0], 0.5); flash(C.x, 3, C.z, MENEKSE[0], 110, 0.35); shakeCam(0.35, 0.25, C.x, C.z); near.forEach((q, i) => { hitFeel(q, C, MENEKSE, 0.9); if (i < 5) { lightning({ x: C.x, y: RR * 0.8, z: C.z }, { x: q.x, y: 0.6, z: q.z }, MENEKSE[did % 2], 0.35); vine('duz', q.x, q.z, i * 1.7, 0.75, 0, 0.3, { ...VM, quiet: true, grow: 0.12 }); } }); }
    if (did === 4 && t >= END) { did = 5; bigBlast(C, R, MENEKSE, '#8a3cff', near, 1.6); pillar(C.x, C.z, MENEKSE[0], 13, 0.9, { r: Math.min(2, R * 0.24) }); petalRain(C.x, C.z, R * 0.7, 46, MENEKSE); petalRain(C.x, C.z, R * 1.1, 34, YAPRAK); }
  }, { onEnd: () => { if (mat) mat.dispose(); } });
}
// ---------------------------------------------------------------- AY KILIÇÇISI
// ay: küre gibi gölgelenen, kraterli yuvarlak (kameraya bakar). uE: tutulma (0 dolunay, 1 kara disk + taç)
function moonDisc() {
  const mat = new THREE.ShaderMaterial({ uniforms: { uA: { value: 0 }, uE: { value: 0 }, uT: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec2 vU; void main(){ vU=uv*2.0-1.0; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'uniform float uA; uniform float uE; uniform float uT; varying vec2 vU; float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }' +
      ' float cr(vec2 p){ float s=0.0; for(int k=0;k<3;k++){ float z=2.5*pow(1.9,float(k)); vec2 g=p*z,i=floor(g); for(int a=-1;a<=1;a++) for(int b=-1;b<=1;b++){ vec2 c=i+vec2(a,b); vec2 o=c+vec2(h(c),h(c+7.0)); float r=0.18+0.3*h(c+3.0),d=length(g-o)/r; s+=(smoothstep(1.0,0.85,d)*-0.13*h(c+9.0)*1.6+smoothstep(0.2,0.0,abs(d-1.0))*0.09*h(c+9.0))/float(k+1); } } return s; }' +
      ' void main(){ float d=length(vU)*1.55; float a=atan(vU.y,vU.x); vec3 c=vec3(0.0); float al=0.0; if(d<1.0){ float z=sqrt(1.0-d*d); vec2 p=vU*1.55/(0.55+0.45*z); float t=0.62+0.3*n(p*2.2+4.0)-0.35*smoothstep(0.45,0.7,n(p*1.4+9.0))+cr(p*0.8+3.0)*0.9; float l=0.25+0.85*max(0.0,dot(vec3(vU*1.55,z),normalize(vec3(-0.4,0.5,0.75)))); vec3 m=t*l*vec3(0.80,0.88,1.12)*1.25; float sh=smoothstep(-0.25,0.05,(uE*2.35-1.2)-vU.x*1.55+0.0); c=mix(m,vec3(0.012,0.006,0.03)+vec3(0.35,0.12,0.7)*pow(d,8.0),sh*step(0.001,uE)); al=smoothstep(1.0,0.975,d); }' +
      ' float o=max(d-1.0,0.0); float ray=0.6+0.4*n(vec2(a*5.0,uT*1.3))+0.35*n(vec2(a*13.0,uT*2.0+5.0)); vec3 hc=mix(vec3(0.45,0.6,1.0),vec3(0.62,0.32,1.0),uE); float hl=exp(-o*(6.0-2.2*uE))*ray*(0.55+0.75*uE)*step(1.0,d); hl*=smoothstep(1.55,1.1,d); float rim=exp(-abs(d-1.0)*38.0)*(0.4+1.4*uE); c+=hc*hl+mix(hc,vec3(1.0),0.6)*rim; al=max(al,clamp(hl+rim,0.0,1.0)); gl_FragColor=vec4(c,al*uA);\n#include <colorspace_fragment>\n}' });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); m.renderOrder = 4; m.frustumCulled = false; return { m, mat };
}
// kılıcın izi: namlu boyunca parlayan şerit; [başla, bitir] arasında
function moonBlade(caster, from, to) {
  const w = caster && caster.wMesh; if (!w || !w.parent) return; const r = makeRibbon('#3a5cc0', '#a8c4ff', qn(16) + 6, 0.17), A = new THREE.Vector3(), B = new THREE.Vector3(), L = new THREE.Vector3(0, -99, 0);
  addFx(null, to + 0.3, (k, dt, e) => { if (e.t >= from && e.t <= to && w.parent) { tipPos(w, 0.72, A); tipPos(w, 1.05, B); if (B.distanceTo(L) > 0.14) { L.copy(B); r.push(A, B, { x: caster.group.position.x, z: caster.group.position.z }); } if (Math.random() < FXQ) emit(B.x, B.y, B.z, { vy: rnd(0.2, 1), color: Math.random() < 0.5 ? AYC[0] : '#ffffff', size: rnd(0.1, 0.2), life: 0.35, drag: 2 }); } r.update(dt); }, { onEnd: () => r.dispose() });
}
// ---------------------------------------------------------------- 1. AY HİLALİ
function ayHilal(sk, ctx, f, face, follow, T) {
  const cp = follow || f, R = sk.radius, A = sk.ahead || 5, C = at2(cp, face, A), near = T.slice(0, 8);
  swordFire(ctx.caster, 1.3, AYC[0], 0.28); moonBlade(ctx.caster, 0.15, 1.3); magicCircle(cp.x, cp.z, 2, AYC[0], 1.2, { follow, spin: 4, alpha: 0.9 }); magicCircle(C.x, C.z, R, AYC[2], 1.5, { spin: -2, alpha: 0.7 }); charge(follow, null, AYC[0], 0.3, qn(20)); const mo = moonDisc(); scene.add(mo.m);
  addFx(null, 1.5, (k, dt, e) => { const t = e.t, c = follow || f, a = sm3(c01(t / 0.25)) * (1 - sm3(c01((t - 1.1) / 0.3))); mo.m.position.set(c.x - Math.sin(face) * 1.2, 4.0, c.z - Math.cos(face) * 1.2); mo.m.scale.setScalar(1.9 * (0.6 + 0.4 * a)); mo.m.quaternion.copy(camera.quaternion); mo.mat.uniforms.uA.value = a; mo.mat.uniforms.uT.value = t; }, { onEnd: () => { scene.remove(mo.m); mo.m.geometry.dispose(); mo.mat.dispose(); } });
  [[400, 0.45, 0.35], [700, -0.45, -0.35]].forEach(([ms, rl, da], i) => later(() => { windSlash(cp.x, cp.z, face + da * 0.5, { size: 3.6, y: 1.3, dist: A + R * 0.4, dur: 0.6, roll: rl, tint: '#a8c8ff', tintK: 0.7, rim: AYC[0], gain: 2.6 }); crescentWave(cp.x, cp.z, face - da * 0.4, AYC[1], { r: 2, dist: A, speed: 18, y: 1 }); shockwave(cp.x, cp.z, 2.2, AYC[0], 0.35); shakeCam(0.22, 0.16, cp.x, cp.z); for (const q of near) hitFeel(q, cp, AYC, 0.9); }, ms - 60));
  later(() => { windSlash(cp.x, cp.z, face, { size: Math.min(7, R * 1.25), y: 1.5, dist: A + R * 0.5, dur: 0.85, tint: '#8fb0ff', tintK: 0.75, rim: '#c8b0ff', gain: 3 }); for (let i = 0; i < 6; i++) windSlash(C.x, C.z, face + i * 1.047 + 0.5, { size: 2.6, y: 0.9, dist: R, dur: 0.6, tint: AYC[2], tintK: 0.6, rim: AYC[0] }); bigBlast(C, R, AYC, '#7a9cff', near, 0.5); }, 1050);
}
// ---------------------------------------------------------------- 2. AY IŞIĞI DANSI: üç tur; her turda hilaller saçılır, sonunda hepsi patlar
function ayDans(sk, ctx, f, face, follow, T) {
  const cp = follow || f, R = sk.radius, near = T.slice(0, 9), hits = [0.45, 0.95, 1.45]; let did = 0;
  swordFire(ctx.caster, 1.7, AYC[0], 0.28); moonBlade(ctx.caster, 0.12, 1.65); magicCircle(cp.x, cp.z, R, AYC[0], 1.9, { follow, spin: 3, alpha: 0.85 }); magicCircle(cp.x, cp.z, R * 0.5, AYC[2], 1.8, { follow, spin: -5, alpha: 0.8 }); charge(follow, null, AYC[0], 0.25, qn(18));
  addFx(null, 1.8, (k, dt, e) => { const t = e.t, c = follow || f; if (t > 0.15 && t < 1.5) storm(c, R * (0.45 + 0.35 * t), 6, AYC, 2.5, 10);
    if (did < 2 && t >= hits[did]) { const i = did++; for (let j = 0; j < 5; j++) windSlash(c.x, c.z, face + j * 1.257 + i * 0.6, { size: 2.6 + i * 0.5, y: 1 + i * 0.35, dist: R * 0.8, dur: 0.55, roll: i ? 0.45 : -0.3, tint: j % 2 ? '#a8c8ff' : '#9a78ff', tintK: 0.7, rim: '#e0e8ff', gain: 2.6 }); shockwave(c.x, c.z, R * (0.7 + i * 0.2), AYC[0], 0.4); flash(c.x, 1.4, c.z, AYC[0], 90, 0.3); shakeCam(0.3, 0.2, c.x, c.z); for (const q of near) hitFeel(q, c, AYC, 0.9); }
    if (did === 2 && t >= hits[2]) { did = 3; for (let j = 0; j < 9; j++) windSlash(c.x, c.z, face + j * 0.698, { size: 3.6, y: 0.8 + (j % 3) * 0.5, dist: R * 1.1, dur: 0.7, roll: j % 2 ? 0.5 : -0.5, tint: j % 2 ? '#a8c8ff' : '#8a5cff', tintK: 0.75, rim: '#ffffff', gain: 2.9 }); bigBlast({ x: c.x, z: c.z }, R, AYC, '#8aa8ff', near, 0.9); }
  });
}
let _starGeo = null;
function starGeo() { if (_starGeo) return _starGeo; const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? 0.42 : 1; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } s.closePath(); _starGeo = new THREE.ExtrudeGeometry(s, { depth: 0.18, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.16, bevelSegments: 1 }); _starGeo.center(); _starGeo.userData = { shared: true }; return _starGeo; }
// ---------------------------------------------------------------- 3. YILDIZ KESİĞİ: beş darbe yere yıldızın beş kenarını çizer; uçlara ışık kılıçları saplanır
function starLine(a, b, t0, end, col) {   // yerde uzayan parlak kesik
  const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz), g = new THREE.Group(); g.position.set(a.x, groundFn((a.x + b.x) / 2, (a.z + b.z) / 2) + 0.14, a.z); g.rotation.y = Math.atan2(dx, dz); const M = [[0.9, col, 0.5], [0.34, col, 1], [0.13, '#ffffff', 1]].map(([w, c, o]) => { const q = new THREE.PlaneGeometry(w, 1); q.rotateX(-Math.PI / 2); q.translate(0, 0, 0.5); const m = new THREE.Mesh(q, new THREE.MeshBasicMaterial({ color: tc(c), ...add(), opacity: o })); m.userData.o = o; m.renderOrder = 4; g.add(m); return m; });
  addFx(g, end + 0.4, (k, dt, e) => { const u = c01((e.t - t0) / 0.13), out = c01((e.t - end) / 0.35); g.visible = u > 0; g.scale.set(1 + 0.9 * Math.exp(-Math.max(0, e.t - t0) * 9) + 1.5 * out, 1, Math.max(0.01, L * u)); for (const m of M) m.material.opacity = m.userData.o * (1 - out) * (0.75 + 0.25 * Math.sin(e.t * 22)); if (u > 0 && u < 1) for (let j = 0; j < 3; j++) emit(a.x + dx * u, 0.3, a.z + dz * u, { vx: rnd(-2, 2), vz: rnd(-2, 2), vy: rnd(1, 4), color: j ? col : '#ffffff', size: rnd(0.16, 0.34), life: 0.4, drag: 2 }); });
}
function ayYildiz(sk, ctx, f, face, follow, T) {
  const cp = follow || f, R = sk.radius, C = at2(cp, face, sk.ahead || 4), near = T.slice(0, 9), GC = ['#ffe08a', '#ffffff', '#8fb8ff'], RR = R * 0.86, hits = [0.3, 0.5, 0.7, 0.9, 1.1], P = [0, 1, 2, 3, 4].map((i) => ({ x: C.x + Math.sin(face + i * 1.2566) * RR, z: C.z + Math.cos(face + i * 1.2566) * RR }));
  swordFire(ctx.caster, 1.7, GC[0], 0.28); moonBlade(ctx.caster, 0.12, 1.75); magicCircle(C.x, C.z, R, AYC[0], 2.0, { spin: 0.8, alpha: 0.8 }); charge(follow, null, GC[0], 0.25, qn(18));
  hits.forEach((h, i) => { const a = P[(i * 2) % 5], b = P[(i * 2 + 2) % 5]; starLine(a, b, h - 0.08, 1.6, i % 2 ? GC[2] : GC[0]); later(() => { windSlash(cp.x, cp.z, face + (i % 2 ? 0.25 : -0.25), { size: 3, y: 1.2, dist: R * 0.7, dur: 0.4, roll: i % 2 ? 0.7 : -0.7, tint: i % 2 ? '#a8c8ff' : '#ffe6a0', tintK: 0.8, rim: '#ffffff', gain: 2.6 }); shakeCam(0.2, 0.14, C.x, C.z); for (const q of near) hitFeel(q, C, GC, 0.7); }, h * 1000); });
  P.forEach((p, i) => { const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: tc(i % 2 ? GC[2] : GC[0]), ...add(), opacity: 0.95 }), wh = new THREE.MeshBasicMaterial({ color: '#ffffff', ...add(), opacity: 0.8 }); for (const y of [0, Math.PI / 2]) { const m = new THREE.Mesh(celestialBlade(), mat), n = new THREE.Mesh(celestialBlade(), wh); m.rotation.set(Math.PI, y, 0); n.rotation.set(Math.PI, y, 0); n.scale.setScalar(0.7); n.position.y = -0.25; g.add(m, n); } g.position.set(p.x, 9, p.z); g.scale.setScalar(1.9); let hit = false; const land = 1.38 + i * 0.045;
    addFx(g, 2.3, (k, dt, e) => { const u = c01((e.t - land + 0.22) / 0.22); g.visible = e.t > land - 0.25; g.position.y = 2.6 + 8 * (1 - u * u); g.rotation.y += dt * (1 - u) * 12; const o = 1 - c01((e.t - 1.9) / 0.35); mat.opacity = 0.95 * o; wh.opacity = 0.8 * o; if (u >= 1 && !hit) { hit = true; shockwave(p.x, p.z, 2, GC[0], 0.4); burst(p.x, 0.4, p.z, GC, qn(12), 7, { size: 0.24, life: 0.5, up: 3, gravity: 6 }); flash(p.x, 1, p.z, GC[0], 60, 0.3); } }); });
  later(() => { P.forEach((p, i) => lightning({ x: p.x, y: 1.4, z: p.z }, { x: C.x, y: 0.6, z: C.z }, i % 2 ? GC[2] : GC[0], 0.45)); bigBlast(C, R, GC, '#ffd27a', near, 1.1); pillar(C.x, C.z, GC[0], 10, 0.8, { r: Math.min(1.6, R * 0.22) }); windSlash(cp.x, cp.z, face, { size: Math.min(6, R), y: 1.4, dist: R, dur: 0.7, roll: 1.3, tint: '#fff0c0', tintK: 0.8, rim: GC[0], gain: 3 }); }, 1600);
}
// ---------------------------------------------------------------- 4. AY TUTULMASI: dolunay yükselir, kararır, kara ışıkla yere iner
function ayTutulma(sk, ctx, f, face, follow, T) {
  const cp = follow || f, R = sk.radius, C = at2(cp, face, sk.ahead || 3), near = T.slice(0, 9), RR = Math.min(R, 10), ticks = [0.9, 1.3, 1.7, 2.1], END = 2.6, mo = moonDisc(); scene.add(mo.m); let did = 0;
  swordFire(ctx.caster, 2.8, AYC[2], 0.4); moonBlade(ctx.caster, 2.2, 2.9); screenDim(0.62, 2700, '#05030f'); magicCircle(C.x, C.z, R, AYC[0], 3.1, { spin: 0.8, alpha: 0.95 }); magicCircle(C.x, C.z, R * 0.6, AYC[2], 2.9, { spin: -2, alpha: 0.9 }); charge(follow, null, AYC[0], 0.5, qn(30));
  addFx(null, 3.4, (k, dt, e) => { const t = e.t, up = sm3(c01((t - 0.15) / 0.7)), ec = sm3(c01((t - 0.9) / 1.1)), dn = Math.pow(c01((t - 2.3) / 0.3), 2), s = RR * 0.62 * (0.3 + 0.7 * up) * (1 + 0.03 * Math.sin(t * 9) * ec) * (1 - 0.3 * dn), y = RR * (0.25 + 0.72 * up) * (1 - dn) + 0.6 * dn;
    mo.m.position.set(C.x, y, C.z); mo.m.scale.setScalar(s); mo.m.quaternion.copy(camera.quaternion); const u = mo.mat.uniforms; u.uT.value = t; u.uE.value = Math.max(0.0, ec); u.uA.value = up * (1 - c01((t - END) / 0.12));
    if (t > 0.5 && t < END) { for (let j = 0; j < qn(6); j++) { const a = Math.random() * 6.283, r = R * rnd(0.6, 1.1); emit(C.x + Math.cos(a) * r, rnd(0.1, 1), C.z + Math.sin(a) * r, { vx: -Math.cos(a) * 3, vz: -Math.sin(a) * 3, vy: rnd(3, 7), color: AYC[j % 3], size: rnd(0.14, 0.34), life: rnd(0.6, 1), drag: 0.6 }); } }
    if (did < 4 && t >= ticks[did]) { did++; shockwave(C.x, C.z, R * (0.55 + did * 0.12), AYC[did % 2 ? 0 : 2], 0.5); flash(C.x, 4, C.z, AYC[0], 120, 0.35); shakeCam(0.35, 0.25, C.x, C.z); const src = near.length ? near.slice(0, 5) : [C]; src.forEach((q) => { holyPillar(q.x, q.z, Math.min(0.8, R * 0.1), y, 0.5, AYC[did % 2 ? 0 : 2]); if (near.length) hitFeel(q, C, AYC, 0.9); }); }
    if (did === 4 && t >= END) { did = 5; for (const rl of [1.57, 1.2]) windSlash(cp.x, cp.z, face, { size: Math.min(8, R), y: 2.2, dist: R * 1.1, dur: 0.9, roll: rl, tint: '#c8b0ff', tintK: 0.8, rim: '#ffffff', gain: 3.2 }); fissure(cp.x, cp.z, face, R * 1.2, AYC[2], { n: 7, spread: 0.8, dur: 1.8, w: 0.35 }); bigBlast(C, R, ['#7a4dff', '#f0f4ff', '#8fb8ff'], '#6a3cff', near, 1.7); pillar(C.x, C.z, AYC[2], 15, 1.0, { r: Math.min(2.4, R * 0.28) }); for (let i = 0; i < 8; i++) windSlash(C.x, C.z, i * 0.785, { size: 4, y: 1.1, dist: R * 1.1, dur: 0.8, roll: i % 2 ? 0.4 : -0.4, tint: i % 2 ? '#a8c8ff' : '#9a5cff', tintK: 0.8, rim: '#e0d8ff', gain: 2.8 }); for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.3; lightning({ x: C.x, y: 0.6, z: C.z }, { x: C.x + Math.cos(a) * R, y: 0.2, z: C.z + Math.sin(a) * R }, AYC[i % 2 ? 0 : 2], 0.5); } }
  }, { onEnd: () => { scene.remove(mo.m); mo.m.geometry.dispose(); mo.mat.dispose(); } });
}
// beceri simgelerini çizen tools/ikon/ikon.html için: kodla kurulan parçalar
export const iconParts = { vineGeo, vineMat, roseMesh, mushGeo, moonDisc, starGeo };
