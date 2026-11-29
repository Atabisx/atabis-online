// Giriş ve karakter seçme ekranının arkasındaki 3D sahne (Metin2 tarzı):
// yıldızlı gece, devasa ay, katmanlı dağlar ve uzak pagoda kalesi, kırmızı lake kapı, taş fenerler,
// ejder heykelleri, sunakta dönen büyü çemberi, süzülen sakura yaprakları, alçak sis ve ateş böcekleri.
import * as THREE from 'three';
import * as fx from './fx.js';
import { loadModel } from './entities/models.js';

const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.05, ...o });
const rnd = (a, b) => a + Math.random() * (b - a);
const LOW = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); if (x && x.fillRect) draw(x, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}
const stoneTex = (base, rep) => canvasTex(256, 256, (x, w, h) => {
  x.fillStyle = base; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 1400; i++) { const v = Math.random() * 40 - 20; x.fillStyle = `rgba(${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${Math.abs(v) / 200})`; x.fillRect(Math.random() * w, Math.random() * h, rnd(1, 4), rnd(1, 4)); }
  x.strokeStyle = 'rgba(0,0,0,.55)'; x.lineWidth = 3;
  for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(0, i * h / 4); x.lineTo(w, i * h / 4); x.stroke(); }
  for (let r = 0; r < 4; r++) for (let i = 0; i <= 2; i++) { const o = r % 2 ? w / 4 : 0; x.beginPath(); x.moveTo(o + i * w / 2, r * h / 4); x.lineTo(o + i * w / 2, (r + 1) * h / 4); x.stroke(); }
}, rep);
const grassTex = (rep) => canvasTex(256, 256, (x, w, h) => {
  x.fillStyle = '#1b2a1a'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { x.fillStyle = `hsla(${rnd(85, 130)},${rnd(25, 45)}%,${rnd(10, 26)}%,.55)`; x.fillRect(Math.random() * w, Math.random() * h, rnd(1, 3), rnd(2, 6)); }
}, rep);
function glow(color = '#fff', inner = 1) {
  return canvasTex(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, color); g.addColorStop(inner * 0.35, color.replace(/[\d.]+\)$/, '0.35)')); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
}
// gökyüzü: dikey renk geçişi (zenit lacivert, ufuk mor-kızıl) ve yıldızlar
function skyDome() {
  const tex = canvasTex(16, 256, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#050204'); g.addColorStop(0.45, '#14070a'); g.addColorStop(0.72, '#3a0d12'); g.addColorStop(0.9, '#701a16'); g.addColorStop(1, '#b8541f');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 16), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false }));
  m.renderOrder = -10;
  const N = LOW ? 260 : 700, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { const a = Math.random() * 6.283, e = Math.random() * 1.25 + 0.08, r = 280; pos[i * 3] = Math.cos(a) * Math.cos(e) * r; pos[i * 3 + 1] = Math.sin(e) * r; pos[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r; }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#fff4dc', size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.9, fog: false, depthWrite: false }));
  stars.renderOrder = -9;
  return [m, stars];
}
// uzak dağ sırası: tırtıklı siluet, uzaklaştıkça sise karışan mavi tonlar
function ridge(r, h, color, seed, y0 = -1) {
  const n = 60, shape = new THREE.Shape(); shape.moveTo(-1, 0);
  for (let i = 0; i <= n; i++) { const t = i / n, hh = h * (0.45 + 0.55 * Math.abs(Math.sin(t * 9 + seed) * Math.cos(t * 4.3 + seed * 2)) + 0.2 * Math.sin(t * 31 + seed)); shape.lineTo(t * 2 - 1, Math.max(0.05, hh / h)); }
  shape.lineTo(1, 0);
  const geo = new THREE.ShapeGeometry(shape); geo.scale(r * 1.7, h, 1);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
  m.position.set(0, y0, -r); return m;
}
// pagoda: üst üste daralan kıvrık çatılı katlar, parlayan pencereler
function pagoda(floors = 5, s = 1) {
  const g = new THREE.Group();
  const wall = M('#2a1c18'), roof = M('#14181f', { roughness: 0.6 }), win = new THREE.MeshBasicMaterial({ color: '#ffb35a' });
  let y = 0, w = 6 * s;
  for (let i = 0; i < floors; i++) {
    const body = new THREE.Mesh(new THREE.BoxGeometry(w * 0.8, 2 * s, w * 0.8), wall); body.position.y = y + s; g.add(body);
    for (const sd of [-1, 1]) { const wn = new THREE.Mesh(new THREE.PlaneGeometry(0.5 * s, 0.9 * s), win); wn.position.set(0, y + s, sd * (w * 0.4 + 0.02)); wn.rotation.y = sd > 0 ? 0 : Math.PI; g.add(wn); }
    const r = new THREE.Mesh(new THREE.ConeGeometry(w * 0.82, 1.3 * s, 4), roof); r.rotation.y = Math.PI / 4; r.position.y = y + 2 * s + 0.6 * s; g.add(r);
    y += 2.6 * s; w *= 0.8;
  }
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.04 * s, 0.1 * s, 3 * s, 6), M('#c9a14a', { metalness: 0.8 })); spire.position.y = y + 1.4 * s; g.add(spire);
  return g;
}
// taş fener
function lantern(stone, gold) {
  const g = new THREE.Group();
  const add = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; m.castShadow = true; g.add(m); return m; };
  add(new THREE.CylinderGeometry(0.28, 0.34, 0.25, 8), stone, 0.12);
  add(new THREE.CylinderGeometry(0.1, 0.12, 1.0, 8), stone, 0.75);
  add(new THREE.CylinderGeometry(0.3, 0.3, 0.12, 8), stone, 1.3);
  const box = add(new THREE.BoxGeometry(0.44, 0.44, 0.44), new THREE.MeshBasicMaterial({ color: '#ffc46a' }), 1.58);
  add(new THREE.ConeGeometry(0.46, 0.34, 4), stone, 1.97).rotation.y = Math.PI / 4;
  add(new THREE.SphereGeometry(0.07, 8, 6), gold, 2.2);
  return g;
}

export function buildStage() {
  const g = new THREE.Group();
  g.name = 'lobby';
  const add = (mesh, x, y, z, shadow = true) => { mesh.position.set(x, y, z); mesh.castShadow = shadow; mesh.receiveShadow = true; g.add(mesh); return mesh; };
  const stone = M('#8a8274', { map: stoneTex('#8c8476', [2, 2]) }), dark = M('#5d574c', { map: stoneTex('#625c50', [2, 1]) });
  const gold = M('#c9a14a', { metalness: 0.7, roughness: 0.35, emissive: '#3a2a08' });
  const lacquer = M('#7a150f', { roughness: 0.4, metalness: 0.15, emissive: '#1c0402' });

  const sky = skyDome(); g.add(...sky);
  // zemin: çimen; sunağa giden taş döşeli yol ve kenar taşları
  const ground = new THREE.Mesh(new THREE.CircleGeometry(110, 48), M('#ffffff', { map: grassTex([40, 40]) }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; g.add(ground);
  const path = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 34), M('#ffffff', { map: stoneTex('#6a655a', [1, 9]) }));
  path.rotation.x = -Math.PI / 2; path.position.set(0, 0.02, 17); path.receiveShadow = true; g.add(path);
  // sunak: üç basamaklı sekizgen, altın şerit, ortada parlayan büyü çemberi
  const altarFrom = g.children.length;
  add(new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.5, 0.35, 8), dark), 0, 0.17, 0);
  add(new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.7, 0.3, 8), stone), 0, 0.5, 0);
  add(new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.8, 0.25, 8), stone), 0, 0.77, 0);
  const trim = add(new THREE.Mesh(new THREE.TorusGeometry(2.65, 0.06, 6, 8), gold), 0, 0.9, 0, false);
  trim.rotation.x = Math.PI / 2; trim.rotation.z = Math.PI / 8;
  const runeTex = canvasTex(256, 256, (x) => {
    x.strokeStyle = '#ffd98a'; x.lineWidth = 4; x.beginPath(); x.arc(128, 128, 118, 0, 6.283); x.stroke();
    x.lineWidth = 2; x.beginPath(); x.arc(128, 128, 96, 0, 6.283); x.stroke(); x.beginPath(); x.arc(128, 128, 70, 0, 6.283); x.stroke();
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; x.beginPath(); x.moveTo(128 + Math.cos(a) * 96, 128 + Math.sin(a) * 96); x.lineTo(128 + Math.cos(a + 2.4) * 96, 128 + Math.sin(a + 2.4) * 96); x.stroke(); }
    x.font = '14px serif'; x.fillStyle = '#ffd98a'; for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; x.save(); x.translate(128 + Math.cos(a) * 107, 128 + Math.sin(a) * 107); x.rotate(a + 1.57); x.fillText('ᛟᚨᚱᛏ'[i % 4], -4, 5); x.restore(); }
  });
  const rune = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), new THREE.MeshBasicMaterial({ map: runeTex, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
  rune.rotation.x = -Math.PI / 2; rune.position.y = 0.91; g.add(rune);
  const rune2 = new THREE.Mesh(new THREE.RingGeometry(3.05, 3.2, 8), new THREE.MeshBasicMaterial({ color: '#ffb347', transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  rune2.rotation.x = -Math.PI / 2; rune2.rotation.z = Math.PI / 8; rune2.position.y = 0.55; g.add(rune2);
  // sunaktan yükselen ışık sütunu
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.5, 14, 20, 1, true), new THREE.MeshBasicMaterial({ color: '#ffcf80', transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  pillar.position.y = 7.5; g.add(pillar);

  const altar = g.children.slice(altarFrom);
  // arkada yarım daire lake sütunlar: altın bantlı, üstü kirişli, aralarda sancaklar
  const red = M('#8e1f18', { side: THREE.DoubleSide, emissive: '#200402' });
  const banners = [];
  for (let i = 0; i < 6; i++) {
    const a = Math.PI + (i - 2.5) * 0.42, r = 7.6, x = Math.sin(a) * r, z = Math.cos(a) * r;
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 6.4, 12), lacquer), x, 3.2, z);
    for (const yy of [0.5, 5.9]) add(new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.16, 12), gold), x, yy, z, false);
    add(new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.4, 1.4), dark), x, 6.55, z);
    add(new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.3, 1.3), dark), x, 0.15, z);
    if (i < 5) {
      const a2 = Math.PI + (i - 2) * 0.42, xm = Math.sin(a2) * (r - 0.2), zm = Math.cos(a2) * (r - 0.2);
      const ban = add(new THREE.Mesh(new THREE.PlaneGeometry(1.4, 3.4, 1, 6), red), xm, 4.3, zm, false);
      ban.rotation.y = a2; ban.userData.banner = true; banners.push(ban);
      const emb = add(new THREE.Mesh(new THREE.CircleGeometry(0.38, 16), gold), xm, 4.6, zm, false);
      emb.rotation.y = a2; emb.position.x -= Math.sin(a2) * 0.02; emb.position.z -= Math.cos(a2) * 0.02;
      // sütunlar arası kiriş ve asılı kağıt fenerler
      const beam = add(new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.3, 0.4), lacquer), xm, 6.1, zm, false); beam.rotation.y = a2 + Math.PI / 2;
    }
  }
  // dev kırmızı Uzak Doğu kapısı (torii): kıvrık çatı kirişi, altın başlıklar
  const gateZ = -15;
  for (const sx of [-5, 5]) { add(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.62, 10, 12), lacquer), sx, 5, gateZ); add(new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.3, 12), M('#111')), sx, 0.15, gateZ); }
  const top = add(new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.8, 1.2), M('#1c1815')), 0, 10.3, gateZ);
  for (const sx of [-1, 1]) { const t = add(new THREE.Mesh(new THREE.BoxGeometry(3, 0.8, 1.2), M('#1c1815')), sx * 7.9, 10.6, gateZ); t.rotation.z = sx * 0.22; }
  add(new THREE.Mesh(new THREE.BoxGeometry(12.5, 0.55, 0.8), lacquer), 0, 8.6, gateZ);
  add(new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.8, 0.2), gold), 0, 9.4, gateZ + 0.45, false);
  // kapının ardı: uzakta ışıklı pagoda kaleleri ve katmanlı dağlar
  const pa = pagoda(7, 2.2); pa.position.set(-26, -1, -70); g.add(pa);
  const pb = pagoda(5, 1.7); pb.position.set(34, -1, -78); g.add(pb);
  const pc = pagoda(4, 1.2); pc.position.set(6, -1, -52); g.add(pc);
  g.add(ridge(105, 34, '#1f0d10', 1.2, -2), ridge(150, 52, '#150a0d', 4.7, -3), ridge(215, 80, '#0c0507', 8.1, -4));
  // ay + hale
  const moon = new THREE.Mesh(new THREE.CircleGeometry(9, 40), new THREE.MeshBasicMaterial({ color: '#f0c9a0', fog: false }));
  moon.position.set(-60, 62, -190); g.add(moon);
  const moonGlow = new THREE.Mesh(new THREE.CircleGeometry(30, 40), new THREE.MeshBasicMaterial({ map: glow('rgba(255,120,90,1)'), transparent: true, opacity: 0.5, fog: false, depthWrite: false, blending: THREE.AdditiveBlending }));
  moonGlow.position.set(-60, 62, -191); g.add(moonGlow);
  // yol boyunca taş fenerler (ışıklı)
  const lights = [], lampFrom = g.children.length;
  const tint = M('#8a8274', { map: stoneTex('#8c8476', [1, 1]) });
  for (let i = 0; i < 6; i++) for (const sx of [-2.4, 2.4]) {
    const L = lantern(tint, gold); L.position.set(sx, 0, 6 + i * 5); L.scale.setScalar(1.15); g.add(L);
    if (i < 3 && !LOW) { const pl = new THREE.PointLight('#ffb25a', 5, 9, 1.8); pl.position.set(sx, 1.7, 6 + i * 5); g.add(pl); lights.push(pl); }
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow('rgba(255,190,100,1)'), transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    halo.scale.setScalar(2.4); halo.position.set(sx, 1.62, 6 + i * 5); g.add(halo);
  }
  const lamps = g.children.slice(lampFrom); lamps.push(path);
  // ağaçlar: sakura (pembe tepeli) siluetleri sahnenin iki yanında
  const trunk = M('#2a1a14'), blossom = M('#5a1620', { emissive: '#1a0306', roughness: 1, flatShading: true });
  for (let i = 0; i < 14; i++) {
    const ang = (i / 14) * 6.283 + rnd(-0.15, 0.15), rr = rnd(19, 30), x = Math.cos(ang) * rr, z = Math.sin(ang) * rr, s = rnd(1.1, 1.7);
    if (z < -8 && Math.abs(x) < 15) continue;   // kapı ve pagodalar görünsün
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * s, 0.3 * s, 3.4 * s, 6), trunk); tr.position.set(x, 1.7 * s, z); tr.castShadow = true; g.add(tr);
    for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(new THREE.IcosahedronGeometry(rnd(1.3, 1.9) * s, 0), blossom); c.position.set(x + rnd(-1, 1) * s, (3.6 + rnd(0, 1)) * s, z + rnd(-1, 1) * s); g.add(c); }
  }
  // ejder heykelleri: sunağın iki yanında (model yüklenince)
  loadModel('models/props/ejder_heykeli.glb').then((src) => {
    for (const sx of [-1, 1]) {
      const d = src.clone(true); const b = new THREE.Box3().setFromObject(d), sz = b.getSize(new THREE.Vector3()), sc = 5 / Math.max(sz.x, sz.y, sz.z);
      d.scale.setScalar(sc); d.position.set(sx * 7.2 - (b.min.x + b.max.x) / 2 * sc * 0, -b.min.y * sc, 3.5); d.rotation.y = sx * -0.8;
      d.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.userData.shared = true; } });
      g.add(d);
    }
  }).catch(() => {});
  // mangallar ve titreyen ışıkları
  const braziers = [], brazFrom = g.children.length;
  for (const sx of [-3.6, 3.6]) {
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 1.4, 8), dark), sx, 1.6, 2.2);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.3, 0.45, 10), gold), sx, 2.45, 2.2);
    const light = new THREE.PointLight('#ff9a3c', 18, 14, 1.6); light.position.set(sx, 3.2, 2.2); g.add(light);
    braziers.push({ x: sx, z: 2.2, light });
  }
  lamps.push(...g.children.slice(brazFrom));
  const spot = new THREE.SpotLight('#ffe2b0', 40, 20, 0.5, 0.6, 1.2);
  spot.position.set(0, 9, 5); spot.target.position.set(0, 0.8, 0); g.add(spot, spot.target);
  // karakterin arkasından soğuk kenar ışığı (siluet derinliği)
  const rim = new THREE.PointLight('#d8362a', 16, 12, 1.5); rim.position.set(-2.5, 3.2, -3); g.add(rim);
  // alçak sis katmanları (zeminde kayan yumuşak bulutlar)
  const fogTex = glow('rgba(200,140,120,1)', 1), mist = [];
  for (let i = 0; i < (LOW ? 8 : 16); i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: fogTex, transparent: true, opacity: 0.16, depthWrite: false, fog: false }));
    s.scale.set(rnd(14, 24), rnd(3, 5), 1); s.position.set(rnd(-30, 30), rnd(0.8, 2), rnd(-25, 18)); s.userData.sp = rnd(0.15, 0.5) * (Math.random() < 0.5 ? -1 : 1);
    g.add(s); mist.push(s);
  }
  // sakura yaprakları (süzülen)
  const NP = LOW ? 60 : 160, petals = [];
  for (let i = 0; i < NP; i++) petals.push({ x: rnd(-14, 14), y: rnd(0, 12), z: rnd(-8, 14), ph: rnd(0, 6.28) });
  const state = { altar, lamps, ground, group: g, braziers, rune, rune2, pillar, spot, banners, mist, petals, lights, t: 0 };
  return state;
}

export function updateStage(st, dt) {
  st.t += dt;
  st.rune.rotation.z += dt * 0.15; st.rune2.rotation.z -= dt * 0.1;
  st.rune.material.opacity = 0.5 + Math.sin(st.t * 1.4) * 0.14;
  st.pillar.material.opacity = 0.06 + Math.sin(st.t * 0.9) * 0.025;
  for (const b of st.braziers) {
    b.light.intensity = 16 + Math.sin(st.t * 13 + b.x) * 2.5 + Math.sin(st.t * 7.3) * 2;
    if (Math.random() < 0.9) fx.emit(b.x + (Math.random() - 0.5) * 0.5, 2.7, b.z + (Math.random() - 0.5) * 0.5,
      { vy: 1.6 + Math.random(), vx: (Math.random() - 0.5) * 0.4, vz: (Math.random() - 0.5) * 0.4, color: Math.random() < 0.5 ? '#ffb347' : '#ff5a1f', size: 0.5, life: 0.6, drag: 0.5, grow: -0.6 });
  }
  for (const l of st.lights) l.intensity = 4.5 + Math.sin(st.t * 9 + l.position.x * 3 + l.position.z) * 0.6;
  for (const m of st.mist) { m.position.x += m.userData.sp * dt; if (m.position.x > 34) m.position.x = -34; if (m.position.x < -34) m.position.x = 34; }
  // yapraklar: yavaş düşer, yan yana salınır; yere değince tepeden yeniden başlar
  const every = Math.max(1, Math.floor(st.petals.length / 6));
  for (let i = 0; i < st.petals.length; i += 1) {
    const p = st.petals[i]; p.y -= dt * 0.7; p.x += Math.sin(st.t * 0.8 + p.ph) * dt * 0.8; p.z += Math.cos(st.t * 0.6 + p.ph) * dt * 0.4;
    if (p.y < 0.05) { p.y = 11 + Math.random() * 2; p.x = rnd(-14, 14); p.z = rnd(-8, 14); }
    if (i % every === (Math.floor(st.t * 30) % every)) fx.emit(p.x, p.y, p.z, { vy: -0.5, vx: 0.1, vz: 0, color: i % 3 ? '#ff7a3a' : '#ffd36b', size: 0.16, life: 0.12, drag: 0 });
  }
  if (Math.random() < 0.35) {
    const a = Math.random() * Math.PI * 2, r = 2 + Math.random() * 9;
    fx.emit(Math.cos(a) * r, 0.5 + Math.random() * 3, Math.sin(a) * r, { vy: 0.25, vx: (Math.random() - 0.5) * 0.3, vz: (Math.random() - 0.5) * 0.3, color: '#ffe08a', size: 0.14, life: 3, drag: 0 });
  }
  for (const c of st.banners) c.rotation.z = Math.sin(st.t * 1.3 + c.position.x) * 0.03;
}
