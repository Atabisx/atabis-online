// Karakter seçme meydanının arkasındaki devasa fantastik Japon krallığı:
// gerçek 3B dağ sıraları (3 katman), uçurum kaleleri, köprü, şelaleler, nehir, orman, uzak ejderhalar,
// devasa ay, gökyüzü fenerleri, kiraz çiçekleri, altın tozu, ışık huzmeleri ve kayan sis.
// lobby.js buildPlaza içinden kurulur; yalnızca meydan açıkken görünür (P grubunun çocuğudur).
import * as THREE from 'three';
import { loadModel } from './entities/models.js';

const LOW = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
const PI = Math.PI;
// tohumlu rastgele sayı: sahne her açılışta aynı görünür
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const fr = (v) => v - Math.floor(v);
const h2 = (x, y, s) => fr(Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453);
function vn(x, y, s) { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  return (h2(ix, iy, s) * (1 - ux) + h2(ix + 1, iy, s) * ux) * (1 - uy) + (h2(ix, iy + 1, s) * (1 - ux) + h2(ix + 1, iy + 1, s) * ux) * uy; }
const fbm = (x, y, s, o = 4) => { let a = 0.5, f = 1, r = 0; for (let i = 0; i < o; i++) { r += a * vn(x * f, y * f, s + i * 3.1); a *= 0.5; f *= 2.03; } return r; };
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const C = (h) => new THREE.Color(h);

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); if (x && x.fillRect) draw(x, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const glowTex = (col = '255,255,255') => canvasTex(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, `rgba(${col},1)`); g.addColorStop(0.3, `rgba(${col},0.35)`); g.addColorStop(1, `rgba(${col},0)`); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });

// ---------- gökyüzü: alacakaranlık gradyanı, yıldızlar, ay ışığıyla aydınlanan ince bulut şeritleri ----------
function skyMesh() {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 } }, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'varying vec3 vD; uniform float uT;' +
      'float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }' +
      'float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }' +
      'float fb(vec2 p){ return n(p)*0.5+n(p*2.1+4.0)*0.3+n(p*4.4+9.0)*0.2; }' +
      'void main(){ vec3 d=normalize(vD); float y=max(d.y,0.0);' +
      ' vec3 c=mix(vec3(0.76,0.50,0.44), vec3(0.30,0.24,0.42), smoothstep(0.0,0.10,y));' +
      ' c=mix(c, vec3(0.09,0.13,0.28), smoothstep(0.08,0.38,y)); c=mix(c, vec3(0.025,0.04,0.11), smoothstep(0.32,0.95,y));' +
      ' vec2 cp=d.xz/(d.y+0.22)*1.6+vec2(uT*0.006,0.0); float cl=fb(cp*1.3)*smoothstep(0.03,0.16,y)*(1.0-smoothstep(0.35,0.6,y)); cl=smoothstep(0.42,0.78,cl);' +
      ' vec3 moonDir=normalize(vec3(-0.12,0.18,-0.97)); float md=max(dot(d,moonDir),0.0);' +
      ' c+=vec3(0.55,0.42,0.36)*pow(md,6.0)*0.35+vec3(0.9,0.8,0.7)*pow(md,60.0)*0.4;' +
      ' c=mix(c, vec3(0.34,0.32,0.46)+vec3(0.5,0.4,0.36)*pow(md,5.0), cl*0.55);' +
      ' vec2 sp=floor(d.xz/(d.y+0.35)*95.0); float st=step(0.9965,h(sp))*smoothstep(0.12,0.4,y)*(1.0-cl);' +
      ' c+=vec3(0.9,0.92,1.0)*st*(0.6+0.4*sin(uT*2.0+h(sp)*40.0));' +
      ' gl_FragColor=vec4(c,1.0); }',
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(800, 32, 20), mat); m.renderOrder = -20; m.frustumCulled = false;
  return { mesh: m, mat };
}

// ---------- devasa ay ----------
function moonMesh() {
  const tex = canvasTex(512, 512, (x, w, h) => {
    const g = x.createRadialGradient(256, 256, 40, 256, 256, 256); g.addColorStop(0, '#fff4e4'); g.addColorStop(0.8, '#f0dcc6'); g.addColorStop(1, '#dcc0aa'); x.fillStyle = g; x.beginPath(); x.arc(256, 256, 252, 0, 6.283); x.fill();
    const r = rng(7);
    for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(120,96,96,${0.05 + r() * 0.12})`; x.beginPath(); x.arc(70 + r() * 372, 70 + r() * 372, 10 + r() * 46, 0, 6.283); x.fill(); }
    for (let i = 0; i < 60; i++) { const cx = 60 + r() * 392, cy = 60 + r() * 392, rr = 3 + r() * 11; x.strokeStyle = 'rgba(110,86,86,.18)'; x.lineWidth = 2; x.beginPath(); x.arc(cx, cy, rr, 0, 6.283); x.stroke(); }
  });
  const g = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CircleGeometry(40, 64), new THREE.MeshBasicMaterial({ map: tex, color: '#a89488', fog: false, depthWrite: false })); disc.renderOrder = -15; g.add(disc);
  const halo = new THREE.Mesh(new THREE.CircleGeometry(150, 48), new THREE.MeshBasicMaterial({ map: glowTex('255,190,160'), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, fog: false, depthWrite: false })); halo.position.z = -0.5; halo.renderOrder = -16; g.add(halo);
  const halo2 = new THREE.Mesh(new THREE.CircleGeometry(380, 48), new THREE.MeshBasicMaterial({ map: glowTex('150,150,220'), transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, fog: false, depthWrite: false })); halo2.position.z = -1; halo2.renderOrder = -17; g.add(halo2);
  return g;
}

// ---------- gerçek 3B dağ sırası: sırt gürültüsü, yamaç gölgesi, karlı tepeler, sise karışma ----------
function range(o) {
  const sx = LOW ? 110 : 190, sz = LOW ? 22 : 36, geo = new THREE.PlaneGeometry(o.W, o.D, sx, sz); geo.rotateX(-PI / 2);
  const P = geo.attributes.position, col = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), z = P.getZ(i), v = z / o.D + 0.5, u = x / o.W;
    const env = Math.pow(Math.sin(PI * Math.min(1, Math.max(0, v))), 0.8);
    const gap = o.gapW ? 0.18 + 0.82 * sstep(o.gapW * 0.5, o.gapW * 1.7, Math.abs(x - o.gapX)) : 1;
    const rid = 1 - Math.abs(2 * fbm(x * o.f + o.s, z * o.f + o.s * 2, o.s) - 1);
    const hh = o.H * env * gap * (0.12 + 0.88 * Math.pow(rid, 1.7) * (0.55 + 0.45 * fbm(x * o.f * 0.4 + 9, z * o.f * 0.4, o.s + 5, 3)));
    P.setY(i, hh - 6 * (1 - env)); P.setX(i, x + (u * 0));
  }
  geo.computeVertexNormals(); const N = geo.attributes.normal, t = new THREE.Color();
  const L = new THREE.Vector3(0.45, 0.55, 0.7).normalize(), low = C(o.low), high = C(o.high), snow = C('#c4cee6'), haze = C(o.haze);
  for (let i = 0; i < P.count; i++) {
    const y = P.getY(i), k = Math.min(1, Math.max(0, y / o.H)), n = new THREE.Vector3(N.getX(i), N.getY(i), N.getZ(i));
    const lit = 0.32 + 0.68 * Math.max(0, n.dot(L));
    t.copy(low).lerp(high, sstep(0.05, 0.75, k));
    if (o.snow) t.lerp(snow, sstep(0.62, 0.86, k) * sstep(0.35, 0.8, n.y) * 0.9);
    t.multiplyScalar(lit * (0.85 + 0.3 * vn(P.getX(i) * 0.08, P.getZ(i) * 0.08, 3)));
    t.lerp(haze, o.hz + (1 - sstep(0, 0.6, k)) * (1 - o.hz) * 0.55);
    col[i * 3] = t.r; col[i * 3 + 1] = t.g; col[i * 3 + 2] = t.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })); m.position.set(0, -2, o.z); m.frustumCulled = false;
  // yamaçlarda köy/kale ışıkları (sönük kehribar noktalar)
  let pts = null;
  if (o.lights) {
    const r = rng(o.s * 13 + 1), pos = [];
    for (let tries = 0; tries < 900 && pos.length < o.lights * 3; tries++) {
      const i = Math.floor(r() * P.count), y = P.getY(i), k = y / o.H, n = N.getY(i);
      if (k > 0.1 && k < 0.5 && n > 0.78 && Math.abs(P.getX(i) - o.gapX) < o.W * 0.38) pos.push(P.getX(i), y + 0.5, P.getZ(i) + o.z);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos.map((v, j) => (j % 3 === 1 ? v - 2 : v)), 3));
    pts = new THREE.Points(g, new THREE.PointsMaterial({ color: '#ffb866', size: LOW ? 2.2 : 2.8, sizeAttenuation: false, transparent: true, opacity: 0.85, fog: false, depthWrite: false, blending: THREE.AdditiveBlending, map: glowTex('255,200,120') }));
  }
  return { m, pts };
}

// ---------- uçurum: katmanlı kaya, çimenli tepe, ay ışığı bakılmış renkler ----------
function cliff(x, z, r, h, s, fogLike = 0.18, topK = 0.62) {
  const seg = LOW ? 22 : 36, rows = LOW ? 8 : 14, geo = new THREE.CylinderGeometry(r * topK, r, h, seg, rows, false), P = geo.attributes.position, col = new Float32Array(P.count * 3);
  const t = new THREE.Color(), rock = C('#2c2f44'), rock2 = C('#443c48'), grass = C('#1e3a34'), mist = C('#4a4868');
  for (let i = 0; i < P.count; i++) {
    const px = P.getX(i), py = P.getY(i), pz = P.getZ(i), a = Math.atan2(pz, px), k = py / h + 0.5;
    const bump = 1 + 0.34 * (fbm(Math.cos(a) * 2.6 + s, Math.sin(a) * 2.6 + k * 3.5, s) - 0.5) * 2 + 0.07 * Math.sin(k * 40 + a * 2);
    const rr = Math.hypot(px, pz) * bump; P.setX(i, Math.cos(a) * rr); P.setZ(i, Math.sin(a) * rr); if (py > h * 0.49) P.setY(i, py + 1.5 * fbm(px * 0.2, pz * 0.2, s));
    const strata = 0.82 + 0.18 * Math.sin(k * 46 + fbm(px * 0.1, pz * 0.1, s) * 6);
    t.copy(rock).lerp(rock2, fbm(px * 0.06 + 3, k * 4, s)).multiplyScalar(strata * (0.55 + 0.6 * Math.max(0, Math.cos(a - 0.9) * 0.5 + 0.5)));
    if (k > 0.97) t.copy(grass).multiplyScalar(0.8 + 0.4 * fbm(px * 0.3, pz * 0.3, s));
    t.lerp(mist, fogLike + (1 - k) * 0.35); col[i * 3] = t.r; col[i * 3 + 1] = t.g; col[i * 3 + 2] = t.b;
  }
  geo.computeVertexNormals(); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true })); m.position.set(x, h / 2 - 2, z);
  return m;
}

// ---------- kale: surlar, kuleler, pagodalar, ışıklı pencereler ----------
function castle(pagoda, x, y, z, sc, rot, flick) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rot; g.scale.setScalar(sc);
  const wall = new THREE.MeshBasicMaterial({ color: '#2a3050' }), roof = new THREE.MeshBasicMaterial({ color: '#171c30' }), warm = new THREE.SpriteMaterial({ map: glowTex('255,190,110'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.9 });
  const win = new THREE.MeshBasicMaterial({ color: '#ffbb66' });
  const add = (geo, mat, px, py, pz) => { const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); g.add(m); return m; };
  add(new THREE.BoxGeometry(34, 4, 16), wall, 0, 2, 0);                       // taş kaide
  add(new THREE.BoxGeometry(36, 0.8, 18), roof, 0, 4.2, 0);
  const keep = pagoda(5, 1.25); keep.position.set(0, 4.4, 0); g.add(keep);
  for (const sx of [-1, 1]) { const tw = pagoda(3, 0.8); tw.position.set(sx * 13, 4.4, 3); g.add(tw); const tw2 = pagoda(2, 0.6); tw2.position.set(sx * 8, 4.4, -5); g.add(tw2); }
  for (let i = -7; i <= 7; i++) { if (i % 2 === 0) add(new THREE.BoxGeometry(1.2, 0.9, 0.6), roof, i * 2.4, 4.9, 8.4); }
  for (let i = 0; i < 12; i++) { const w = add(new THREE.PlaneGeometry(0.9, 1.4), win, -15 + i * 2.7, 2.2, 8.02); void w; }
  const lamps = [];
  for (const [lx, ly] of [[-16, 5], [16, 5], [-6, 5], [6, 5], [0, 14], [-13, 9], [13, 9]]) { const s = new THREE.Sprite(warm.clone()); s.scale.setScalar(5); s.position.set(lx, ly, 8.6); g.add(s); lamps.push(s); }
  flick.push(...lamps);
  return g;
}

// ---------- köprü: kırmızı lake kemer ----------
function bridge(a, b, rise) {
  const g = new THREE.Group(), n = 18, deck = new THREE.MeshBasicMaterial({ color: '#5a2a2e' }), rail = new THREE.MeshBasicMaterial({ color: '#7a2a2a' }), dark = new THREE.MeshBasicMaterial({ color: '#201a2c' });
  const pt = (t) => new THREE.Vector3().lerpVectors(a, b, t).add(new THREE.Vector3(0, Math.sin(t * PI) * rise, 0));
  for (let i = 0; i < n; i++) {
    const p0 = pt(i / n), p1 = pt((i + 1) / n), len = p0.distanceTo(p1), m = new THREE.Mesh(new THREE.BoxGeometry(len + 0.1, 0.8, 4), deck);
    m.position.copy(p0).add(p1).multiplyScalar(0.5); m.lookAt(p1.x, m.position.y + (p1.y - p0.y), p1.z); m.rotateY(-PI / 2); g.add(m);
    if (i % 3 === 0) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.6, 0.5), rail); post.position.copy(p0).add(new THREE.Vector3(0, 1.6, 2)); g.add(post); const post2 = post.clone(); post2.position.z -= 4; g.add(post2); }
  }
  for (const sx of [0.02, 0.98]) { const p = pt(sx), col = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.2, p.y + 40, 8), dark); col.position.set(p.x, p.y - (p.y + 40) / 2 - 0.4, p.z); g.add(col); }
  return g;
}

// ---------- şelale: akan beyaz şeritler, köpük ve ay ışığı ----------
function waterfall(w, h) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'varying vec2 vUv; uniform float uT;' +
      'float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }' +
      'float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }' +
      'void main(){ float edge=smoothstep(0.0,0.14,vUv.x)*smoothstep(1.0,0.86,vUv.x);' +
      ' float s=n(vec2(vUv.x*14.0, vUv.y*3.0+uT*1.3))*0.55+n(vec2(vUv.x*34.0, vUv.y*7.0+uT*2.4))*0.45;' +
      ' float streak=smoothstep(0.32,0.82,s); float foam=smoothstep(0.1,0.0,vUv.y)*0.9+smoothstep(0.92,1.0,vUv.y)*0.4;' +
      ' vec3 c=mix(vec3(0.45,0.58,0.78), vec3(0.92,0.96,1.0), streak); c+=vec3(0.5)*foam;' +
      ' float a=edge*(0.35+0.5*streak+foam*0.4)*smoothstep(0.0,0.04,vUv.y); gl_FragColor=vec4(c,a*0.88); }',
  });
  return { mesh: new THREE.Mesh(new THREE.PlaneGeometry(w, h, 1, 1), mat), mat };
}

// ---------- nehir: ay yansıması, akış çizgileri, uzakta sise karışır ----------
function river() {
  const N = 40, pos = [], uv = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, z = -118 - t * 300, xc = 26 * Math.sin(t * 5.2 + 0.6) * (0.4 + t) - 12 * t, w = 9 + 55 * t;
    pos.push(xc - w, 0, z, xc + w, 0, z); uv.push(0, t, 1, t);
    if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 } }, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'varying vec2 vUv; uniform float uT;' +
      'float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }' +
      'float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }' +
      'void main(){ float bank=smoothstep(0.0,0.16,vUv.x)*smoothstep(1.0,0.84,vUv.x);' +
      ' float r=n(vec2(vUv.x*6.0, vUv.y*60.0-uT*0.5))*0.6+n(vec2(vUv.x*14.0, vUv.y*140.0-uT*1.1))*0.4;' +
      ' vec3 c=mix(vec3(0.05,0.10,0.20), vec3(0.22,0.30,0.48), r); float mo=smoothstep(0.55,0.0,abs(vUv.x-0.42))*smoothstep(0.45,0.8,r); c+=vec3(1.0,0.85,0.72)*mo*0.7;' +
      ' float far=smoothstep(0.95,0.55,vUv.y); gl_FragColor=vec4(mix(vec3(0.38,0.34,0.5),c,far), bank*smoothstep(0.0,0.06,vUv.y)*0.95); }',
  });
  const m = new THREE.Mesh(g, mat); m.position.y = -1.0; m.renderOrder = -3;
  return { mesh: m, mat };
}

// ---------- uçan ejderha: koyu siluet, kanat çırpar, kuyruk kıvrılır ----------
function flyDragon(s) {
  const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: '#0b0a16', fog: false });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.9, 5, 4, 10), mat); body.rotation.x = PI / 2; g.add(body);
  const neck = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 3, 4, 8), mat); neck.position.set(0, 0.6, 4.4); neck.rotation.x = PI / 2 - 0.5; g.add(neck);
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.6, 2.2, 6), mat); head.position.set(0, 1.5, 6.4); head.rotation.x = PI / 2 + 0.25; g.add(head);
  for (const sx of [-1, 1]) { const hn = new THREE.Mesh(new THREE.ConeGeometry(0.12, 1.6, 4), mat); hn.position.set(sx * 0.35, 2.2, 5.6); hn.rotation.x = -0.9; g.add(hn); }
  const tail = []; for (let i = 0; i < 6; i++) { const seg = new THREE.Mesh(new THREE.ConeGeometry(0.7 - i * 0.1, 2.2, 6), mat); seg.rotation.x = -PI / 2; g.add(seg); tail.push(seg); }
  const wings = [];
  for (const sx of [-1, 1]) {
    const w = new THREE.Group(), shape = new THREE.Shape(); shape.moveTo(0, 0); shape.lineTo(5, 2.2); shape.lineTo(11, 1.2); shape.lineTo(9, -0.8); shape.lineTo(11.5, -2.4); shape.lineTo(7, -2.2); shape.lineTo(5, -4); shape.lineTo(2.4, -2.5); shape.lineTo(0, -3);
    const mem = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ color: '#0e0c1c', side: THREE.DoubleSide, fog: false })); mem.rotation.x = -PI / 2; mem.scale.x = sx;
    w.add(mem); w.position.set(sx * 0.7, 0.8, 1.2); g.add(w); wings.push({ w, sx });
  }
  g.scale.setScalar(s); g.userData = { tail, wings };
  return g;
}


// ---------- saray: basamaklı teraslar, kırmızı sütunlu ana salon, üç katlı kıvrık çatı, ışıklı pencereler ----------
function winTex() {
  return canvasTex(512, 128, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5a2a1c'); g.addColorStop(1, '#3a1810'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 14; i++) { const px = 12 + i * 36; x.fillStyle = '#7a1a12'; x.fillRect(px - 4, 0, 8, h);
      const lg = x.createLinearGradient(0, 30, 0, 100); lg.addColorStop(0, '#ffd890'); lg.addColorStop(1, '#ff8a3a'); x.fillStyle = lg; x.fillRect(px + 7, 34, 20, 56);
      x.fillStyle = 'rgba(60,20,8,.8)'; x.fillRect(px + 16, 34, 2, 56); x.fillRect(px + 7, 60, 20, 2); }
  });
}
function palace(pagoda, flick) {
  const g = new THREE.Group(), B = (c) => new THREE.MeshBasicMaterial({ color: c });
  const stone = B('#4e4a58'), stone2 = B('#625c68'), roofM = B('#222c3e'), gold = B('#e0aa40'), red = B('#8e1c14'), dark = B('#2a1a1a');
  const box = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); g.add(b); return b; };
  box(70, 3, 26, stone, 0, 1.5, 0); box(56, 3, 22, stone2, 0, 4.5, -1);
  for (let i = 0; i < 12; i++) box(15, 0.5 * (i + 1), 1.02, i % 2 ? stone2 : stone, 0, 0.25 * (i + 1), 20 - i);
  for (const sx of [-1, 1]) { box(1.4, 3.6, 13, stone2, sx * 8.2, 2.2, 15); box(1.1, 1.1, 1.1, gold, sx * 8.2, 4.6, 21); }
  const wt = winTex(), wallM = new THREE.MeshBasicMaterial({ color: '#4a2016' }), front = new THREE.MeshBasicMaterial({ map: wt });
  const hall = new THREE.Mesh(new THREE.BoxGeometry(34, 10, 14), [wallM, wallM, wallM, wallM, front, wallM]); hall.position.set(0, 11, -2); g.add(hall);
  for (let i = 0; i < 9; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 9.4, 10), red); c.position.set(-16 + i * 4, 10.7, 5.4); g.add(c); }
  const door = new THREE.Mesh(new THREE.PlaneGeometry(5, 7), new THREE.MeshBasicMaterial({ color: '#ffae58' })); door.position.set(0, 9.6, 5.08); g.add(door);
  const roof = (w, d, hh, y) => {
    const r = new THREE.Mesh(new THREE.ConeGeometry(1, hh, 4), roofM); r.rotation.y = Math.PI / 4; r.scale.set(w * 0.72, 1, d * 0.72); r.position.y = y + hh / 2; g.add(r);
    const ed = box(w + 2, 0.5, d + 2, dark, 0, y + 0.1, -2);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const tip = new THREE.Mesh(new THREE.ConeGeometry(0.4, 2.2, 5), gold); tip.position.set(sx * (w / 2 + 1), y + 0.9, -2 + sz * (d / 2 + 1)); tip.rotation.z = -sx * 0.8; g.add(tip); }
    void ed;
  };
  roof(40, 20, 5, 16);
  box(22, 6, 9, wallM, 0, 21, -2); roof(28, 14, 5, 24);
  box(14, 5, 6, wallM, 0, 31.5, -2); roof(20, 10, 4.5, 34);
  const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.3, 6, 6), gold); sp.position.set(0, 41, -2); g.add(sp);
  for (const [px, py, pz, fl, sc] of [[-30, 6, -2, 4, 1.15], [30, 6, -2, 4, 1.15], [-45, 3, 2, 3, 0.9], [45, 3, 2, 3, 0.9]]) { const p = pagoda(fl, sc); p.position.set(px, py, pz); g.add(p); }
  const warm = glowTex('255,170,90');
  for (let i = 0; i < 22; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: warm, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })); s.scale.setScalar(3 + (i % 3)); s.position.set(-16 + (i % 9) * 4, 8.5 + (i % 3) * 5, 6); g.add(s); flick.push(s); }
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: warm, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })); halo.scale.set(130, 70, 1); halo.position.set(0, 18, 4); g.add(halo);
  return g;
}

// ---------- ıslak taş avlu: derz çizgili levhalar, ışık yansıma lekeleri ----------
function courtyard() {
  const tex = canvasTex(512, 512, (x, w, h) => {
    x.fillStyle = '#3a3640'; x.fillRect(0, 0, w, h); const r = rng(5);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = 0.85 + r() * 0.3; x.fillStyle = `rgb(${58 * v | 0},${54 * v | 0},${64 * v | 0})`; x.fillRect(i * 128 + 3, j * 128 + 3, 122, 122); }
    x.strokeStyle = 'rgba(0,0,0,.7)'; x.lineWidth = 5; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * 128, 0); x.lineTo(i * 128, 512); x.moveTo(0, i * 128); x.lineTo(512, i * 128); x.stroke(); }
    x.lineWidth = 1.5; for (let i = 0; i < 18; i++) { x.beginPath(); let px = r() * 512, py = r() * 512; x.moveTo(px, py); for (let k = 0; k < 5; k++) { px += (r() - 0.5) * 60; py += (r() - 0.5) * 60; x.lineTo(px, py); } x.stroke(); }
    for (let i = 0; i < 2500; i++) { x.fillStyle = `rgba(255,220,190,${r() * 0.06})`; x.fillRect(r() * 512, r() * 512, 2, 2); }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(24, 24); tex.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.CircleGeometry(62, 48), new THREE.MeshStandardMaterial({ map: tex, color: '#ffffff', roughness: 0.28, metalness: 0.35, emissive: '#2a1810', emissiveMap: tex }));
  m.rotation.x = -PI / 2; m.position.y = 0.012; return m;
}
// sıcak ışıkların ıslak zemindeki yansıması: yere yatık, kameraya doğru uzayan parlak lekeler
function puddleGlow(list) {
  const g = new THREE.Group(), t = glowTex('255,150,70');
  for (const [x, z, w, d, o] of list) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false })); m.rotation.x = -PI / 2; m.position.set(x, 0.05, z); g.add(m); }
  return g;
}
function stoneLantern(x, z, sc, warm) {
  const g = new THREE.Group(), st = new THREE.MeshBasicMaterial({ color: '#4a4650' }), lit = new THREE.MeshBasicMaterial({ color: '#ffc070' });
  const add = (geo, m, y) => { const o = new THREE.Mesh(geo, m); o.position.y = y; g.add(o); };
  add(new THREE.CylinderGeometry(0.5, 0.6, 0.4, 8), st, 0.2); add(new THREE.CylinderGeometry(0.18, 0.22, 1.5, 8), st, 1.15); add(new THREE.BoxGeometry(1, 0.9, 1), lit, 2.1); add(new THREE.ConeGeometry(1.0, 0.7, 4), st, 2.9); g.children[3].rotation.y = PI / 4;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: warm, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })); s.scale.setScalar(4.5); s.position.y = 2.1; g.add(s);
  g.position.set(x, 0, z); g.scale.setScalar(sc); return { g, s };
}

// ---------- ana kurucu ----------
export function buildWorld({ pagoda }) {
  const W = new THREE.Group(), flick = [], sky = skyMesh(), moon = moonMesh();
  W.add(sky.mesh, moon);
  const rn = rng(11);
  // vadi tabanı: sisle karışan koyu zemin (harita zemininin ötesi)
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800), new THREE.MeshBasicMaterial({ color: '#171a30' })); floor.rotation.x = -PI / 2; floor.position.y = -2.4; W.add(floor);
  // üç dağ sırası (arkadaki daha yüksek ve sisli); ortada ayın göründüğü vadi aralığı
  const R = [
    { z: -230, W: 900, D: 120, H: 95, f: 0.011, s: 2, low: '#1e2646', high: '#46527c', haze: '#76608a', hz: 0.34, snow: false, gapX: -22, gapW: 60, lights: 26 },
    { z: -310, W: 1100, D: 130, H: 150, f: 0.0085, s: 5, low: '#232b52', high: '#56628e', haze: '#8a7096', hz: 0.5, snow: true, gapX: -28, gapW: 70, lights: 18 },
    { z: -410, W: 1400, D: 150, H: 215, f: 0.0065, s: 9, low: '#2a3260', high: '#6a76a2', haze: '#a07c98', hz: 0.68, snow: true, gapX: -34, gapW: 85, lights: 0 },
  ];
  const far = R[2]; const rr = [];
  for (const o of [far, R[1], R[0]]) { const r = range(o); W.add(r.m); if (r.pts) { W.add(r.pts); rr.push(r.pts); } }
  // vadideki orman: koyu çam siluetleri (InstancedMesh)
  const NF = LOW ? 350 : 900, cone = new THREE.ConeGeometry(1, 1, 5), forest = new THREE.InstancedMesh(cone, new THREE.MeshBasicMaterial({ color: '#12182c' }), NF), D = new THREE.Object3D();
  for (let i = 0; i < NF; i++) { const x = (rn() - 0.5) * 520, z = -125 - rn() * 95; if (Math.abs(x) < 16 && z > -200) { D.position.set(1e4, -50, 0); D.scale.setScalar(0.001); } else { const hh = 5 + rn() * 9; D.position.set(x, -2 + hh / 2, z); D.scale.set(2.2 + rn() * 1.6, hh, 2.2 + rn() * 1.6); } D.rotation.y = rn() * 6; D.updateMatrix(); forest.setMatrixAt(i, D.matrix); }
  W.add(forest);
  const rv = river(); W.add(rv.mesh);
  // uçurum kaleleri: sol ve sağ yanda
  // karstik kaya sütunları (yakın ikisi şelaleli) + arkadakiler
  const spires = [[-54, -50, 15, 46, 3, 0.04, 0.34], [56, -56, 17, 52, 8, 0.04, 0.34], [-98, -84, 22, 62, 14, 0.12, 0.4], [104, -92, 24, 70, 21, 0.12, 0.4], [-24, -118, 20, 60, 33, 0.2, 0.38], [34, -126, 22, 74, 37, 0.22, 0.38], [-150, -130, 28, 80, 41, 0.26, 0.4], [152, -140, 30, 90, 45, 0.28, 0.4]];
  for (const sp of spires) W.add(cliff(...sp));
  // saray + avlu
  const pal = palace(pagoda, flick); pal.position.set(0, 0, -78); pal.scale.setScalar(0.62); W.add(pal);
  W.add(courtyard());
  // kırmızı korkuluk: ortada yol boşluğu
  { const post = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.2, 1.6, 6), new THREE.MeshBasicMaterial({ color: '#8e1c14' }), 80), D2 = new THREE.Object3D(); let n = 0;
    for (let x = -46; x <= 46; x += 2.4) { if (Math.abs(x) < 7) continue; D2.position.set(x, 0.8, -15); D2.updateMatrix(); post.setMatrixAt(n++, D2.matrix); }
    post.count = n; W.add(post);
    for (const sx of [-1, 1]) for (const yy of [0.5, 1.3]) { const r = new THREE.Mesh(new THREE.BoxGeometry(39, 0.14, 0.14), new THREE.MeshBasicMaterial({ color: '#7a1a12' })); r.position.set(sx * 26.5, yy, -15); W.add(r); } }
  // taş fenerler ve yansımaları
  const lw = glowTex('255,190,110'), pl = [];
  for (const [lx, lz] of [[-8, -22], [8, -22], [-17, -32], [17, -32], [-26, -40], [26, -40], [-34, -6], [34, -6]]) { const L = stoneLantern(lx, lz, 1.3, lw); W.add(L.g); flick.push(L.s); pl.push([lx, lz + 6, 4, 12, 0.35]); }
  pl.push([-7.2, 1.5, 5, 15, 0.45], [7.2, 1.5, 5, 15, 0.45], [0, -40, 22, 40, 0.3]);
  W.add(puddleGlow(pl));
  // ejder heykelleri için taş kaideler
  for (const sx of [-1, 1]) { const pb = new THREE.Mesh(new THREE.BoxGeometry(6, 1.3, 6), new THREE.MeshBasicMaterial({ color: '#4a4650' })); pb.position.set(sx * 14, 0.65, -4.5); W.add(pb); }
  // şelaleler: iki yakın sütunun yüzünde, dipte buhar
  const falls = [];
  for (const [x, z, h, w, top] of [[-47, -33, 44, 5.5, 45], [49, -37, 50, 6.5, 51]]) {
    const f = waterfall(w, h); f.mesh.position.set(x, top - h / 2, z); f.mesh.rotation.y = x > 0 ? -0.2 : 0.2; W.add(f.mesh); falls.push(f);
    const mist = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('210,225,255'), transparent: true, opacity: 0.6, depthWrite: false })); mist.scale.set(w * 4.5, w * 2.2, 1); mist.position.set(x, 3, z + 3); W.add(mist); flick.push(mist);
  }
  // uzak ejderha heykelleri: uçurum zirvelerinde (model yüklenince)
  loadModel('models/props/ejder_heykeli.glb').then((src) => {
    for (const [x, y, z, ry, sz] of [[104, 70, -92, -0.5, 14], [-98, 62, -84, 0.5, 12]]) {
      const d = src.clone(true), b = new THREE.Box3().setFromObject(d), s = b.getSize(new THREE.Vector3()), sc = sz / Math.max(s.x, s.y, s.z);
      d.scale.setScalar(sc); d.position.set(x, y - b.min.y * sc, z); d.rotation.y = ry;
      d.traverse((o) => { if (o.isMesh) { o.userData.shared = true; o.material = new THREE.MeshBasicMaterial({ color: '#2a2e48' }); } });
      W.add(d);
    }
  }).catch(() => {});
  // uçan ejderhalar
  const drs = [];
  for (let i = 0; i < (LOW ? 2 : 3); i++) { const d = flyDragon(1.5 + i * 0.5); W.add(d); drs.push({ d, a: i * 2.2, r: 110 + i * 38, y: 62 + i * 18, sp: 0.07 + i * 0.015, cz: -230 }); }
  // gökyüzü fenerleri: yükselen kehribar ışıklar
  const NL = LOW ? 14 : 30, lan = []; const lt = glowTex('255,180,90');
  for (let i = 0; i < NL; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: lt, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })); s.scale.setScalar(1.8 + rn() * 1.4); s.position.set((rn() - 0.5) * 160, 4 + rn() * 70, -40 - rn() * 150); W.add(s); lan.push({ s, sp: 1 + rn() * 2, dx: (rn() - 0.5) * 0.8, ph: rn() * 6 }); }
  // ışık huzmeleri: aydan vadiye inen yumuşak şeritler
  const rayTex = canvasTex(32, 128, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,230,210,0)'); g.addColorStop(0.35, 'rgba(255,230,210,.8)'); g.addColorStop(1, 'rgba(255,230,210,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); const gx = x.createLinearGradient(0, 0, w, 0); gx.addColorStop(0, 'rgba(0,0,0,1)'); gx.addColorStop(0.5, 'rgba(0,0,0,0)'); gx.addColorStop(1, 'rgba(0,0,0,1)'); x.globalCompositeOperation = 'destination-out'; x.fillStyle = gx; x.fillRect(0, 0, w, h); });
  const rays = [];
  for (let i = 0; i < (LOW ? 3 : 6); i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(16 + rn() * 14, 150), new THREE.MeshBasicMaterial({ map: rayTex, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.position.set(-40 + i * 12, 55, -170 - rn() * 40); m.rotation.set(0, 0, 0.22 + (i - 2.5) * 0.05); m.renderOrder = -2; W.add(m); rays.push({ m, ph: rn() * 6 }); }
  // kayan sis katmanları (vadi ve uçurum dipleri)
  const fogT = glowTex('190,170,200'), fogs = [];
  for (let i = 0; i < (LOW ? 10 : 22); i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: fogT, transparent: true, opacity: 0.2, depthWrite: false, fog: false })); s.scale.set(70 + rn() * 90, 14 + rn() * 14, 1); s.position.set((rn() - 0.5) * 420, 3 + rn() * 26, -130 - rn() * 190); s.userData.sp = (0.4 + rn() * 1.2) * (rn() < 0.5 ? -1 : 1); W.add(s); fogs.push(s); }
  // kiraz çiçeği yaprakları: rüzgârda savrulan (InstancedMesh, merkezi işlemci ile)
  const NP = LOW ? 140 : 340, petalGeo = new THREE.PlaneGeometry(0.2, 0.14), pm = new THREE.InstancedMesh(petalGeo, new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide, transparent: true, opacity: 0.92, fog: false, depthWrite: false }), NP), pcol = new THREE.Color();
  const pet = [];
  for (let i = 0; i < NP; i++) { pet.push({ x: (rn() - 0.5) * 70, y: rn() * 22, z: -30 + rn() * 50, ph: rn() * 6, sp: 0.5 + rn() * 0.8, rt: rn() * 6, sc: 0.7 + rn() * 0.9 }); pm.setColorAt(i, pcol.setHSL(0.94 + rn() * 0.04, 0.55 + rn() * 0.3, 0.74 + rn() * 0.14)); }
  pm.frustumCulled = false; W.add(pm);
  // altın tozu: yavaş yükselen parçacıklar
  const NG = LOW ? 90 : 220, gg = new THREE.BufferGeometry(), gp = new Float32Array(NG * 3), gph = [];
  for (let i = 0; i < NG; i++) { gp[i * 3] = (rn() - 0.5) * 60; gp[i * 3 + 1] = rn() * 16; gp[i * 3 + 2] = -25 + rn() * 45; gph.push(rn() * 6); }
  gg.setAttribute('position', new THREE.BufferAttribute(gp, 3));
  const gold = new THREE.Points(gg, new THREE.PointsMaterial({ color: '#ffd98a', size: LOW ? 0.16 : 0.13, map: glowTex('255,220,140'), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); gold.frustumCulled = false; W.add(gold);

  const dummy = new THREE.Object3D(), moonOff = new THREE.Vector3(-46, 52, -335);
  let t = 0;
  function update(dt, camera) {
    t += dt;
    if (camera) { sky.mesh.position.copy(camera.position); moon.position.copy(camera.position).add(moonOff); moon.lookAt(camera.position); }
    sky.mat.uniforms.uT.value = t; rv.mat.uniforms.uT.value = t;
    for (const f of falls) f.mat.uniforms.uT.value = t;
    for (const s of fogs) { s.position.x += s.userData.sp * dt; if (s.position.x > 220) s.position.x = -220; if (s.position.x < -220) s.position.x = 220; }
    for (const r of rays) r.m.material.opacity = 0.075 + 0.04 * Math.sin(t * 0.5 + r.ph);
    for (const p of rr) p.material.opacity = 0.7 + 0.25 * Math.sin(t * 1.7);
    flick.forEach((s, i) => { s.material.opacity = 0.7 + 0.25 * Math.sin(t * 7 + i * 1.7) + 0.08 * Math.sin(t * 17 + i); });
    for (const l of lan) { l.s.position.y += l.sp * dt; l.s.position.x += (l.dx + Math.sin(t * 0.4 + l.ph) * 0.4) * dt; l.s.material.opacity = 0.55 + 0.3 * Math.sin(t * 2 + l.ph); if (l.s.position.y > 80) { l.s.position.y = 3; l.s.position.x = (Math.random() - 0.5) * 160; } }
    for (const o of drs) {
      o.a += o.sp * dt; const x = Math.cos(o.a) * o.r, z = o.cz + Math.sin(o.a) * o.r * 0.45, y = o.y + Math.sin(o.a * 2.3) * 5;
      o.d.position.set(x, y, z); const nx = -Math.sin(o.a) * o.r, nz = Math.cos(o.a) * o.r * 0.45; o.d.rotation.y = Math.atan2(nx, nz); o.d.rotation.z = -0.3 * Math.cos(o.a);
      const fl = Math.sin(t * 2.4 + o.a * 9); for (const w of o.d.userData.wings) { w.w.rotation.z = w.sx * (0.35 * fl + 0.12); }
      o.d.userData.tail.forEach((s, i) => { s.position.set(Math.sin(t * 1.5 - i * 0.6) * 0.5 * i * 0.3, 0, -3.6 - i * 2.0); s.rotation.y = Math.sin(t * 1.5 - i * 0.6) * 0.15; });
    }
    for (let i = 0; i < NP; i++) {
      const p = pet[i]; p.y -= dt * 0.55 * p.sp; p.x += (1.1 + Math.sin(t * 0.7 + p.ph) * 0.7) * dt * p.sp; p.z += Math.cos(t * 0.5 + p.ph) * dt * 0.4;
      if (p.y < 0 || p.x > 36) { p.y = 18 + Math.random() * 6; p.x = -36 - Math.random() * 14; p.z = -30 + Math.random() * 50; }
      dummy.position.set(p.x, p.y, p.z); dummy.rotation.set(t * 1.4 * p.sp + p.rt, t * 0.9 + p.ph, t * 1.1 + p.rt); dummy.scale.setScalar(p.sc); dummy.updateMatrix(); pm.setMatrixAt(i, dummy.matrix);
    }
    pm.instanceMatrix.needsUpdate = true;
    const A = gg.attributes.position;
    for (let i = 0; i < NG; i++) { let y = A.getY(i) + dt * (0.25 + 0.15 * Math.sin(gph[i] + t)); if (y > 18) y = 0; A.setY(i, y); A.setX(i, A.getX(i) + Math.sin(t * 0.4 + gph[i]) * dt * 0.25); }
    A.needsUpdate = true;
  }
  W.traverse((o) => { if (o.material) for (const m of [].concat(o.material)) { m.fog = false; if (m.isMeshStandardMaterial && o.parent !== W) { m.emissive.copy(m.color).multiplyScalar(0.5); m.roughness = 1; } } });
  return { group: W, update, sky, moon };
}
