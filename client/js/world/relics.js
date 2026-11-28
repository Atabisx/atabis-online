// ATABİS ONLINE — Kadim Eşyalar: Efsun Nesnesi, Değiştirme Taşı, Kutsama Kağıdı
// Prosedürel 3D (runik dokular dahil), envanter simgesi + yerde duran model + nadirlik efektleri tek kaynaktan.
import * as THREE from 'three';

// ---- tasarım sistemi: nadirlik kademeleri ----
export const TIERS = [
  { id: 0, name: 'Sıradan',  color: '#f4f1e8', glow: 0.0, particles: 0,  ring: false, beam: 0 },
  { id: 1, name: 'Nadir',    color: '#5fb0ff', glow: 0.35, particles: 10, ring: true,  beam: 0 },
  { id: 2, name: 'Efsunlu',  color: '#b46bff', glow: 0.55, particles: 18, ring: true,  beam: 0.25 },
  { id: 3, name: 'Kadim',    color: '#ffc83a', glow: 0.8,  particles: 28, ring: true,  beam: 0.45 },
  { id: 4, name: 'Mitik',    color: '#ff3b3b', glow: 1.0,  particles: 40, ring: true,  beam: 0.7 },
];
export const PALETTE = { siyah: '#0d0a0c', altin: '#e8b54a', altinAcik: '#fff0a8', kirmizi: '#c01a1a', kirmiziParlak: '#ff3a2a', mor: '#8a3cff', mavi: '#3d7bff', gumus: '#cfd6e2' };

function cvs(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function tex(c, srgb = true) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
function rng(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

// özgün büyü sembolleri: düz çizgi + yay + nokta bileşimleri (gerçek bir alfabe değil)
function glyph(g, x, y, s, r) {
  g.beginPath();
  const n = 2 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) {
    const t = r();
    const ax = x + (r() - 0.5) * s, ay = y + (r() - 0.5) * s, bx = x + (r() - 0.5) * s, by = y + (r() - 0.5) * s;
    if (t < 0.4) { g.moveTo(ax, ay); g.lineTo(bx, by); }
    else if (t < 0.75) { g.moveTo(ax, ay); g.quadraticCurveTo(x + (r() - 0.5) * s * 1.2, y + (r() - 0.5) * s * 1.2, bx, by); }
    else { g.moveTo(ax + 3, ay); g.arc(ax, ay, 2.6, 0, 6.283); }
  }
  g.stroke();
}
function runeBand(w, h, color, seed, rows = 2, size = 38) {
  const c = cvs(w, h), g = c.getContext('2d'), r = rng(seed);
  g.strokeStyle = color; g.lineWidth = size > 50 ? 6 : 3.4; g.lineCap = 'round';
  const gap = h / rows;
  for (let ro = 0; ro < rows; ro++) for (let x = size * 0.6; x < w; x += size * 1.15) glyph(g, x, gap * (ro + 0.5), size, r);
  return c;
}

function glowSprite(color, size, opacity = 1) {
  const c = cvs(128, 128), g = c.getContext('2d'), col = new THREE.Color(color), rgb = `${(col.r * 255) | 0},${(col.g * 255) | 0},${(col.b * 255) | 0}`;
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, `rgba(${rgb},0.95)`); gr.addColorStop(0.35, `rgba(${rgb},0.38)`); gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(c), transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
  s.scale.setScalar(size); return s;
}

const GOLD = () => new THREE.MeshStandardMaterial({ color: PALETTE.altin, metalness: 1, roughness: 0.28 });

// ---------------------------------------------------------------- 1. EFSUN NESNESİ
// siluet: yüksek obsidyen elmas + eğik iki altın rün halkası + uç dikenleri
function buildEfsun() {
  const g = new THREE.Group(), anim = [];
  const runeC = runeBand(512, 256, '#ff6a4a', 11, 3, 60);
  const rt = tex(runeC); rt.wrapS = rt.wrapT = THREE.RepeatWrapping; rt.repeat.set(2, 1);
  const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0),
    new THREE.MeshPhysicalMaterial({ color: '#150507', metalness: 0.85, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.1, emissive: '#ff2a1a', emissiveMap: rt, emissiveIntensity: 2.2, flatShading: true }));
  body.scale.set(1.0, 1.55, 1.0); g.add(body);
  // kırmızı enerji çekirdeği (yüzeyin altından sızan ışık)
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), new THREE.MeshBasicMaterial({ color: '#ff4a2a', transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false }));
  core.scale.set(0.95, 1.5, 0.95); g.add(core); const eg = glowSprite('#ff3a2a', 1.9, 0.55); g.add(eg); anim.push((t) => { core.material.opacity = 0.34 + Math.sin(t * 2.4) * 0.12; });
  // altın kenar çerçevesi: elmasın dört dikey sırtı
  const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.OctahedronGeometry(0.5, 0)), new THREE.LineBasicMaterial({ color: PALETTE.altin }));
  edge.scale.copy(body.scale).multiplyScalar(1.004); g.add(edge);
  // altın uç sivri parçalar
  for (const s of [1, -1]) {
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.34, 8), GOLD()); sp.position.y = s * 0.98; sp.rotation.z = s < 0 ? Math.PI : 0; g.add(sp);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.06, 0.08, 8), GOLD()); cap.position.y = s * 0.78; g.add(cap);
  }
  // iki eğik rün halkası (dönen)
  const bandT = tex(runeBand(768, 96, '#fff0a8', 29, 1, 54)); bandT.wrapS = THREE.RepeatWrapping;
  const ringGeo = new THREE.CylinderGeometry(0.64, 0.64, 0.14, 48, 1, true);
  for (const [tilt, ph, sp] of [[0.5, 0, 0.8], [-0.55, 1.6, -0.6]]) {
    const piv = new THREE.Group(); piv.rotation.set(tilt, 0, ph * 0.3);
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshStandardMaterial({ color: PALETTE.altin, metalness: 1, roughness: 0.3, emissive: '#ffb02a', emissiveMap: bandT, emissiveIntensity: 1.2, side: THREE.DoubleSide, map: null }));
    piv.add(ring);
    for (const y of [0.07, -0.07]) { const rim = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.024, 10, 64), GOLD()); rim.rotation.x = Math.PI / 2; rim.position.y = y; piv.add(rim); }
    g.add(piv); anim.push((t) => { ring.rotation.y = t * sp + ph; });
  }
  g.userData.anim = anim; g.userData.glow = '#ff3a2a'; g.userData.h = 2.1;
  return g;
}

// ---------------------------------------------------------------- 2. DEĞİŞTİRME TAŞI
// siluet: geniş kristal öbeği (orta uzun şaft + 5 eğik kristal) gümüş kaya tabanında
function shard(h, r, mat, tipH = 0.5) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.08, h, 6, 1), mat); body.position.y = h / 2; g.add(body);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(r, tipH, 6), mat); tip.position.y = h + tipH / 2; tip.rotation.y = Math.PI / 6; g.add(tip);
  return g;
}
function buildDegis() {
  const g = new THREE.Group(), anim = [];
  const crys = (col, em, op = 0.88) => new THREE.MeshPhysicalMaterial({ color: col, emissive: em, emissiveIntensity: 0.9, metalness: 0.1, roughness: 0.06, transparent: true, opacity: op, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.6, flatShading: true });
  // gümüş kaya taban + rün çemberi
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.78, 0.18, 9, 1), new THREE.MeshStandardMaterial({ color: PALETTE.gumus, metalness: 1, roughness: 0.3, flatShading: true }));
  base.position.y = 0.09; g.add(base);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.03, 8, 40), new THREE.MeshStandardMaterial({ color: '#f2f5fb', metalness: 1, roughness: 0.2 })); rim.rotation.x = Math.PI / 2; rim.position.y = 0.19; g.add(rim);
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, sp = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.2, 5), new THREE.MeshStandardMaterial({ color: PALETTE.gumus, metalness: 1, roughness: 0.25 })); sp.position.set(Math.cos(a) * 0.76, 0.13, Math.sin(a) * 0.76); sp.rotation.set(Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7); g.add(sp); }
  // ana kristal (mor) + çevre kristaller (mavi/mor)
  const main = shard(1.05, 0.2, crys('#7a35e8', '#7a2cff'), 0.62); main.position.y = 0.17; main.rotation.z = 0.04; g.add(main);
  const cfg = [[0.5, -0.1, 0.62, '#3d7bff', 0.38, 0.5], [2.2, 0.1, 0.48, '#6a4cff', 0.32, 0.45], [3.7, -0.12, 0.7, '#3d9bff', 0.34, 0.5], [5.0, 0.12, 0.42, '#9a5cff', 0.28, 0.38], [1.35, 0.02, 0.36, '#58b0ff', 0.26, 0.34]];
  cfg.forEach(([ang, lean, h, col, r]) => {
    const s = shard(h, r * 0.45, crys(col, col, 0.86), 0.34); const rad = 0.36 + (h < 0.45 ? 0.2 : 0);
    s.position.set(Math.cos(ang) * rad, 0.14, Math.sin(ang) * rad); s.rotation.set(Math.sin(ang) * 0.5, 0, -Math.cos(ang) * 0.5); g.add(s);
  });
  // merkez büyü enerjisi
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.15, 1), new THREE.MeshBasicMaterial({ color: '#b48cff', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
  core.position.y = 0.72; g.add(core);
  const halo = glowSprite('#9a6cff', 1.4, 0.55); halo.position.y = 0.72; g.add(halo);
  anim.push((t) => { const k = 1 + Math.sin(t * 2.6) * 0.1; core.scale.setScalar(k); core.rotation.y = t; halo.material.opacity = 0.45 + Math.sin(t * 2.6) * 0.15; });
  g.userData.anim = anim; g.userData.glow = '#8a5cff'; g.userData.h = 1.7;
  return g;
}

// ---------------------------------------------------------------- 3. KUTSAMA KAĞIDI
// siluet: geniş dikdörtgen parşömen, iki ucunda altın çubuklu rulolar, ortada kutsal rün çemberi
function parchmentTexture() {
  const W = 512, H = 720, c = cvs(W, H), g = c.getContext('2d'), r = rng(77);
  const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#f1dfae'); gr.addColorStop(0.5, '#e6cd92'); gr.addColorStop(1, '#cfae6c'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 260; i++) { const x = r() * W, y = r() * H, rad = 8 + r() * 46, cg = g.createRadialGradient(x, y, 0, x, y, rad); cg.addColorStop(0, `rgba(120,80,30,${0.05 + r() * 0.09})`); cg.addColorStop(1, 'rgba(120,80,30,0)'); g.fillStyle = cg; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
  // yanık kenarlar
  const vg = g.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.72); vg.addColorStop(0, 'rgba(60,30,10,0)'); vg.addColorStop(1, 'rgba(60,30,10,0.55)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
  // altın işleme çerçeve
  g.strokeStyle = '#c8901e'; g.lineWidth = 7; g.strokeRect(26, 26, W - 52, H - 52);
  g.strokeStyle = '#f5cf5a'; g.lineWidth = 2.5; g.strokeRect(40, 40, W - 80, H - 80);
  for (const [cx, cy, sx, sy] of [[40, 40, 1, 1], [W - 40, 40, -1, 1], [40, H - 40, 1, -1], [W - 40, H - 40, -1, -1]]) {
    g.save(); g.translate(cx, cy); g.scale(sx, sy); g.strokeStyle = '#c8901e'; g.lineWidth = 4.5;
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(46, 6, 52, 52); g.moveTo(0, 0); g.quadraticCurveTo(6, 46, 52, 52); g.stroke();
    g.fillStyle = '#f5cf5a'; g.beginPath(); g.arc(14, 14, 5.5, 0, 6.283); g.fill(); g.restore();
  }
  // üst-alt rün şeritleri
  const rb = runeBand(W - 140, 50, '#a8741a', 5, 1, 32); g.drawImage(rb, 70, 62); g.drawImage(rb, 70, H - 112);
  // merkez kutsal sembol: çift çember + sekiz ışın + yıldız
  const cx = W / 2, cy = H / 2; g.strokeStyle = '#b98216'; g.lineWidth = 6; g.beginPath(); g.arc(cx, cy, 150, 0, 6.283); g.stroke();
  g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, 124, 0, 6.283); g.stroke();
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; g.beginPath(); g.moveTo(cx + Math.cos(a) * 124, cy + Math.sin(a) * 124); g.lineTo(cx + Math.cos(a) * 176, cy + Math.sin(a) * 176); g.stroke(); }
  g.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 * 3 - 1.57; const x = cx + Math.cos(a) * 100, y = cy + Math.sin(a) * 100; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); g.stroke();
  const rr = rng(3); g.lineWidth = 3.2; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; glyph(g, cx + Math.cos(a) * 137, cy + Math.sin(a) * 137, 22, rr); }
  g.fillStyle = '#b98216'; g.beginPath(); g.arc(cx, cy, 15, 0, 6.283); g.fill();
  return c;
}
function parchmentGlowTexture() {  // yalnızca altın işlemeler parlar
  const W = 512, H = 720, c = cvs(W, H), g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.strokeStyle = '#ffd24a'; g.lineWidth = 6; g.strokeRect(26, 26, W - 52, H - 52); g.lineWidth = 3; g.strokeRect(40, 40, W - 80, H - 80);
  const cx = W / 2, cy = H / 2; g.lineWidth = 6; g.beginPath(); g.arc(cx, cy, 150, 0, 6.283); g.stroke(); g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, 124, 0, 6.283); g.stroke();
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; g.beginPath(); g.moveTo(cx + Math.cos(a) * 124, cy + Math.sin(a) * 124); g.lineTo(cx + Math.cos(a) * 176, cy + Math.sin(a) * 176); g.stroke(); }
  g.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 * 3 - 1.57; const x = cx + Math.cos(a) * 100, y = cy + Math.sin(a) * 100; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); g.stroke();
  const rr = rng(3); g.lineWidth = 3.2; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; glyph(g, cx + Math.cos(a) * 137, cy + Math.sin(a) * 137, 22, rr); }
  g.fillStyle = '#fff0a8'; g.beginPath(); g.arc(cx, cy, 15, 0, 6.283); g.fill();
  const rb = runeBand(W - 140, 50, '#ffd24a', 5, 1, 32); g.drawImage(rb, 70, 62); g.drawImage(rb, 70, H - 112);
  return c;
}
function buildKutsama() {
  const g = new THREE.Group(), anim = [];
  const W = 1.25, H = 1.75;
  const geo = new THREE.PlaneGeometry(W, H, 20, 28), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, Math.sin(x * 3.2 + y * 1.4) * 0.03 + (Math.abs(y) / (H / 2)) ** 3 * 0.12 + Math.sin(y * 4) * 0.012); }
  geo.computeVertexNormals();
  const sheet = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex(parchmentTexture()), emissive: '#ffffff', emissiveMap: tex(parchmentGlowTexture()), emissiveIntensity: 0.9, roughness: 0.95, envMapIntensity: 0.25, side: THREE.DoubleSide }));
  g.add(sheet);
  // iki uçta parşömen rulosu + altın çubuk + altın kapaklar
  for (const s of [1, -1]) {
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, W + 0.02, 20), new THREE.MeshStandardMaterial({ color: '#e0c07a', roughness: 0.8 }));
    roll.rotation.z = Math.PI / 2; roll.position.set(0, s * (H / 2 + 0.02), 0.1); g.add(roll);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, W + 0.42, 12), GOLD()); rod.rotation.z = Math.PI / 2; rod.position.copy(roll.position); g.add(rod);
    for (const x of [-1, 1]) {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), GOLD()); cap.position.set(x * (W / 2 + 0.22), roll.position.y, roll.position.z); g.add(cap);
      const knob = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 8), GOLD()); knob.rotation.z = -x * Math.PI / 2; knob.position.set(x * (W / 2 + 0.34), roll.position.y, roll.position.z); g.add(knob);
    }
  }
  // kutsal ışık: merkezden altın ışık
  const halo = glowSprite('#ffd24a', 2.8, 0.2); halo.position.z = -0.12; g.add(halo);
  // altın ışık parçacıkları
  const N = 46, pts = new Float32Array(N * 3), seed = [];
  for (let i = 0; i < N; i++) seed.push([Math.random() * 6.283, 0.5 + Math.random() * 0.9, Math.random(), 0.2 + Math.random() * 0.5]);
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pts, 3));
  const pm = new THREE.Points(pg, new THREE.PointsMaterial({ color: '#ffe27a', size: 0.06, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true }));
  const upd = (t) => { for (let i = 0; i < N; i++) { const [a, r, ph, sp] = seed[i], y = ((ph + t * sp * 0.25) % 1) * 2.3 - 1.15; pts[i * 3] = Math.cos(a + t * 0.3) * r * (1 - Math.abs(y) * 0.2); pts[i * 3 + 1] = y; pts[i * 3 + 2] = 0.1 + Math.sin(a + t * 0.3) * r * 0.5; } pg.attributes.position.needsUpdate = true; };
  upd(0.4); pm.frustumCulled = false; g.add(pm); anim.push(upd);
  g.userData.anim = anim; g.userData.glow = '#ffd24a'; g.userData.h = 2.0; g.userData.noFx = false;
  return g;
}

const BUILD = { efsun: buildEfsun, degis: buildDegis, kutsama: buildKutsama };
export const DEFAULT_TIER = { efsun: 4, degis: 2, kutsama: 3 };
export const KIND_OF = { efsun: 'efsun', efsun_degis: 'degis', kutsama: 'kutsama' };

// ---- nadirlik efekti: zemin halkası, ışık sütunu, yükselen kıvılcımlar, parlama ----
function addRarityFx(root, h, tier, glowColor, ground) {
  const T = TIERS[tier] || TIERS[0], fx = new THREE.Group(), anim = [], col = tier === 0 ? glowColor : T.color;
  if (T.glow > 0) { const gl = glowSprite(col, 2.8 + h * 0.5, T.glow * 0.7); gl.position.y = h * 0.5; fx.add(gl); anim.push((t) => { gl.material.opacity = T.glow * (0.6 + Math.sin(t * 2) * 0.15); }); }
  if (T.ring && ground) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.72, 48), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.8, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02; fx.add(ring);
    const ring2 = ring.clone(); ring2.material = ring.material.clone(); fx.add(ring2);
    anim.push((t) => { const k = (t * 0.6) % 1; ring2.scale.setScalar(1 + k * 0.9); ring2.material.opacity = 0.7 * (1 - k); });
  }
  if (T.beam > 0 && ground) {
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.5, 4.2, 20, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: T.beam * 0.35, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    beam.position.y = 2.1; fx.add(beam); anim.push((t) => { beam.material.opacity = T.beam * (0.26 + Math.sin(t * 3) * 0.08); });
  }
  if (T.particles) {
    const N = T.particles, pts = new Float32Array(N * 3), seed = [];
    for (let i = 0; i < N; i++) seed.push([Math.random() * 6.283, 0.35 + Math.random() * 0.55, Math.random(), 0.3 + Math.random() * 0.6]);
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    const pm = new THREE.Points(pg, new THREE.PointsMaterial({ color: col, size: 0.055, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
    pm.frustumCulled = false; fx.add(pm);
    const upd = (t) => { for (let i = 0; i < N; i++) { const [a, r, ph, sp] = seed[i], k = (ph + t * sp * 0.3) % 1; pts[i * 3] = Math.cos(a + t * 0.8) * r; pts[i * 3 + 1] = k * (h + 0.8); pts[i * 3 + 2] = Math.sin(a + t * 0.8) * r; } pg.attributes.position.needsUpdate = true; };
    upd(0.5); anim.push(upd);
  }
  root.add(fx); return anim;
}

// kind: 'efsun' | 'degis' | 'kutsama'.  opts: { tier, fx, ground }
export function relicMesh(kind, opts = {}) {
  const { tier = 0, fx = true, ground = false } = opts;
  const item = BUILD[kind]();
  const root = new THREE.Group(); root.add(item);
  const anim = item.userData.anim.slice(), h = item.userData.h;
  if (fx) anim.push(...addRarityFx(root, h, tier, item.userData.glow, ground));
  root.userData.update = (t) => { for (const a of anim) a(t); };
  root.userData.h = h; root.userData.item = item;
  return root;
}
