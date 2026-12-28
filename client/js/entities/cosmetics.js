// Görünüş eşyaları: kanatlar (kullanıcının modelleri) ve evcil hayvanlar.
import * as THREE from 'three';
import { buildMob } from './mobs.js';
import { attachMobModel, loadModel } from './models.js';

// kanatlar: kullanıcının getirdiği modeller (client/models/wings/*.glb)
function modelWings(w) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.rotation.y = Math.PI;              // modelin süslü yüzü (+z) sırttan dışarı baksın
  body.scale.setScalar(w.scale || 1);
  root.add(body);
  let L = null, R = null;
  root.userData.ready = loadModel(`models/wings/${w.model}.glb`).then((scene) => {
    const m = scene.clone(true);
    m.traverse((o) => {
      if (o.isMesh) { o.castShadow = true; o.material = o.material.clone(); o.material.side = THREE.DoubleSide; if (o.material.emissiveMap) { o.material.emissive = new THREE.Color('#ffffff'); o.material.emissiveIntensity = 1.4; (root.userData.glowMats = root.userData.glowMats || []).push(o.material); } else if (w.glow) { o.material.emissive = new THREE.Color(w.glow); o.material.emissiveIntensity = 0.12; } }
      if (o.name === 'sol') L = o; if (o.name === 'sag') R = o;
    });
    body.add(m);
  }).catch((e) => console.warn('kanat modeli', e));
  root.userData.flap = (t, moving) => {
    if (root.userData.glowMats) for (const m of root.userData.glowMats) m.emissiveIntensity = w.pulse === 'simsek' ? 1.1 + 0.4 * Math.sin(t * 3) + (Math.sin(t * 7.3) * Math.sin(t * 11.9) > 0.72 ? 1.8 : 0) : 1.3 + 0.6 * Math.sin(t * 2.2);   // kendi parıltı dokusu olan kanat: şimşek çakar / kor gibi atar
    if (!L || !R) return;
    if (w.flap === 'up') {   // düz melek kanadı: kanat uçları aşağı yukarı çırpılır (hareketteyken hızlı ve geniş)
      const sp = moving ? 9 : 2.6, amp = (moving ? 0.55 : 0.28) * (w.flapAmp || 1), base = w.flapBase != null ? w.flapBase : moving ? 0.25 : 0.1;
      const f = base + Math.sin(t * sp) * amp, g = Math.sin(t * sp + 0.8) * amp * 0.25;
      L.rotation.z = -f; R.rotation.z = f; L.rotation.y = -g; R.rotation.y = g;
      return;
    }
    const sp = moving ? 6.5 : 2.0, amp = moving ? 0.38 : 0.12;
    const a = Math.sin(t * sp) * amp;
    // kökten öne-arkaya açılıp kapanır, uçlar hafif yukarı kalkar
    L.rotation.y = -a; R.rotation.y = a;
    L.rotation.z = -a * 0.25; R.rotation.z = a * 0.25;
  };
  return root;
}
// Işık Kanadı: omuzlardan açılan ışıklı yarım kanatlar ve çevrelerinde dönen kıvılcımlar
function haloWings(w) {
  const root = new THREE.Group();
  const col = new THREE.Color(w.glow || '#8fd0ff'), pale = new THREE.Color('#e8f6ff');
  const add = (c, o = 0.9) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const body = new THREE.Group(); body.position.set(0, 0.28, -0.05); root.add(body);      // halka sırtın arkasında, omuz hizasında
  // yarım kanatlar: omuzlardan dışarı doğru kıvrılan ışık tüyleri
  const wingsL = new THREE.Group(), wingsR = new THREE.Group();
  const feather = (len, wid) => { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.quadraticCurveTo(len * 0.5, wid, len, 0); sh.quadraticCurveTo(len * 0.5, -wid * 0.45, 0, 0); return new THREE.ShapeGeometry(sh); };
  for (let i = 0; i < 6; i++) {
    const len = 0.7 - i * 0.07, g = feather(len, 0.11);
    for (const [grp, sgn] of [[wingsL, -1], [wingsR, 1]]) {
      const f = new THREE.Mesh(g, add(i % 2 ? col : pale, 0.7)); f.rotation.z = sgn < 0 ? Math.PI - (0.15 + i * 0.2) : 0.15 + i * 0.2; grp.add(f);
    }
  }
  wingsL.position.set(-0.3, 0.05, 0); wingsR.position.set(0.3, 0.05, 0); if (!w.glowOnly) body.add(wingsL, wingsR);   // glowOnly: kanat çizilmez, yalnız parıltı/kıvılcım
  // kıvılcımlar: halka çevresinde yavaşça dönen parlak noktalar
  const N = 36, pos = new Float32Array(N * 3), ph = [];
  for (let i = 0; i < N; i++) ph.push(Math.random() * 6.283);
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const cv = document.createElement('canvas'); cv.width = cv.height = 32; const cx = cv.getContext('2d'), gr = cx.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, '#fff'); gr.addColorStop(0.35, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); cx.fillStyle = gr; cx.fillRect(0, 0, 32, 32);
  const pts = new THREE.Points(pg, new THREE.PointsMaterial({ color: pale, map: new THREE.CanvasTexture(cv), size: 0.09, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })); pts.frustumCulled = false; body.add(pts);
  root.userData.flap = (t, moving) => {
    const br = 1 + Math.sin(t * 2) * 0.025; body.scale.set(br, br, 1);
    const sw = Math.sin(t * (moving ? 5 : 1.6)) * (moving ? 0.12 : 0.05);
    wingsL.rotation.z = -sw; wingsR.rotation.z = sw;
    for (let i = 0; i < N; i++) { const a = ph[i] + t * (0.5 + (i % 5) * 0.08), r = 0.7 + (i % 4) * 0.08 + Math.sin(t * 2 + i) * 0.03; pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = Math.sin(a) * r; pos[i * 3 + 2] = Math.sin(t * 1.3 + i) * 0.04; }
    pg.attributes.position.needsUpdate = true;
  };
  return root;
}

// Bulut bineği: üstünde ayakta süzülülür; pofuduk beyaz-mavi kümeler ve hareket ederken arkada iz
export function buildCloudMount(snowy = false) {
  const root = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: snowy ? '#ffffff' : '#f4f9ff', emissive: snowy ? '#bfe8ff' : '#9ec8ff', emissiveIntensity: snowy ? 0.5 : 0.35, roughness: 1, transparent: true, opacity: 0.96 });
  const puffs = [[0, 0.2, 0, 0.55], [0.45, 0.14, 0.1, 0.4], [-0.45, 0.14, 0.05, 0.42], [0.15, 0.12, 0.45, 0.38], [-0.2, 0.12, -0.45, 0.4], [0.35, 0.1, -0.35, 0.34], [-0.4, 0.1, 0.4, 0.33], [0.7, 0.08, -0.05, 0.26], [-0.72, 0.08, 0, 0.27]];
  const g = new THREE.Group(); g.scale.setScalar(0.78); root.add(g);
  for (const [x, y, z, r] of puffs) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), mat); m.position.set(x, y, z); m.scale.y = 0.62; g.add(m); }
  const glow = new THREE.Mesh(new THREE.CircleGeometry(0.8, 32), new THREE.MeshBasicMaterial({ color: '#a8d4ff', transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.rotation.x = -Math.PI / 2; glow.position.y = 0.02; root.add(glow);
  root.userData.keep = false;
  // Kar Bulutu: altından kar taneleri düşer (yeniden tepeye döner)
  let flakes = null, fpos = null, fph = null;
  if (snowy) {
    const N = 26; fpos = new Float32Array(N * 3); fph = new Float32Array(N);
    for (let i = 0; i < N; i++) { fph[i] = Math.random(); fpos[i * 3] = (Math.random() - 0.5) * 1.3; fpos[i * 3 + 2] = (Math.random() - 0.5) * 1.3; }
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(fpos, 3));
    flakes = new THREE.Points(fg, new THREE.PointsMaterial({ color: '#ffffff', size: 0.09, transparent: true, opacity: 0.95, depthWrite: false }));
    flakes.frustumCulled = false; root.add(flakes);
  }
  return {
    root, mountKind: snowy ? 'karbulut' : 'bulut', riderY: 0.34, modelLoaded: true,
    update(t, moving) {
      if (flakes) { for (let i = 0; i < fph.length; i++) { const u = (t * 0.45 + fph[i]) % 1; fpos[i * 3 + 1] = 0.2 - u * 1.25; } flakes.geometry.attributes.position.needsUpdate = true; }
      g.position.y = 0.12 + Math.sin(t * 1.7) * 0.05; g.rotation.y = Math.sin(t * 0.6) * 0.08;
      g.children.forEach((m, i) => { const k = 1 + Math.sin(t * 1.4 + i * 1.3) * 0.05; m.scale.set(k, 0.62 * k, k); });
      glow.material.opacity = 0.2 + Math.sin(t * 2) * 0.05;
    },
  };
}

export function buildWings(w) {
  if (w.kind === 'halo') return haloWings(w);
  if (w.model) return modelWings(w);
  const root = new THREE.Group(); root.userData.flap = () => {};   // modelsiz eski kanat: görünmez
  return root;
}

// evcil hayvan: küçük boyutlu canavar gövdesi, sahibinin arkasından seker
export function buildPet(def) {
  const p = def.pet || {};
  const v = buildMob({ shape: p.shape || 'dog', color: p.color || def.color || '#999', scale: p.shape === 'dragon' ? 0.42 : p.shape === 'flyer' ? 0.38 : 0.5 });
  // gerçek modeli olan hayvanlar (kurt, köpek/tilki, yılan) küçültülmüş modelle gösterilir
  if (p.model) attachMobModel(v, { style: { model: p.model }, scale: p.scale || 0.45, color: p.color });
  v.root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return v;
}
