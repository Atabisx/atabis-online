// Harita canlılığı: gradyanlı gökyüzü kubbesi, güneş ve süzülen bulutlar, tema başına canlı parçacıklar
// (ateş böceği, kelebek, düşen yaprak, toz, kor, sis, buz parıltısı) ve rüzgârda sallanan çimen tutamları.
import * as THREE from 'three';
import { groundH } from './map.js';

const LOW = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
const rnd = (a, b) => a + Math.random() * (b - a);

// tema -> görünüm türü
const KIND = {
  green: ['pine_forest', 'ada', 'pagoda', 'village_green', 'village_pine', 'lake', 'castle_town', 'dragon_valley', 'arena'],
  mist: ['forest_mist', 'swamp'],
  desert: ['desert_dunes', 'desert_realm', 'col_ovasi', 'desert_canyon', 'desert', 'desert_village', 'kizil_enginlik'],
  rock: ['rocky', 'ruins'],
  fire: ['volcanic', 'demon'],
  ice: ['ice_cave'],
  snow: ['snow', 'village_winter', 'kis_ovasi'],
  dark: ['dark_throne', 'golge_kalesi', 'mor_hisar'],
  war: ['castle'],
};
const kindOf = (theme) => { for (const [k, l] of Object.entries(KIND)) if (l.includes(theme)) return k; return null; };
// gökyüzü rengi: ufukta tema rengi (sis ile birleşir), yukarıda koyu ve doygun
const SKY = {
  green: { top: '#4f86c9', mid: '#8dbbe2', sun: '#fff2c4', clouds: '#ffffff', cloudN: 9 },
  mist: { top: '#7d8f98', mid: '#a9b6b8', sun: '#e8f0e0', clouds: '#dfe6e6', cloudN: 8 },
  desert: { top: '#5fa0d8', mid: '#e9d3a0', sun: '#fff0b0', clouds: '#fff6e0', cloudN: 5 },
  rock: { top: '#6f93bb', mid: '#b4c6d6', sun: '#fff4d0', clouds: '#f2f5f8', cloudN: 8 },
  fire: { top: '#1a0a0a', mid: '#6a2a1a', sun: '#ff8a4a', clouds: '#3a1a14', cloudN: 7 },
  ice: { top: '#102a48', mid: '#4a6a88', sun: '#bfe4ff', clouds: '#8fb0cc', cloudN: 4 },
  snow: { top: '#8aa6c4', mid: '#d4e0ea', sun: '#ffffff', clouds: '#f4f8fb', cloudN: 8 },
  war: { top: '#14101c', mid: '#7a3a2c', sun: '#ff9a50', clouds: '#4a2a2c', cloudN: 8 },
  dark: { top: '#0a0612', mid: '#2a1a3a', sun: '#a070ff', clouds: '#2a1a3a', cloudN: 5 },
};

function tex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); if (x && x.fillRect) draw(x, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const softTex = (color, size = 64) => tex(size, size, (x, w, h) => { const g = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); g.addColorStop(0, color); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
const cloudTex = (color) => tex(256, 128, (x, w, h) => {
  for (let i = 0; i < 14; i++) { const cx = rnd(50, 206), cy = rnd(48, 84), r = rnd(22, 44), g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, color); g.addColorStop(1, 'rgba(255,255,255,0)'); x.globalAlpha = 0.55; x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 6.283); x.fill(); }
});

function skyDome(sk, horizon) {
  const geo = new THREE.SphereGeometry(190, 24, 14), n = geo.attributes.position.count, col = new Float32Array(n * 3);
  const top = new THREE.Color(sk.top), mid = new THREE.Color(sk.mid), hz = new THREE.Color(horizon), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const y = geo.attributes.position.getY(i) / 190;            // -1..1
    if (y <= 0.02) c.copy(hz);
    else if (y < 0.35) c.copy(hz).lerp(mid, y / 0.35);
    else c.copy(mid).lerp(top, Math.min(1, (y - 0.35) / 0.55));
    col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false, depthTest: false }));
  m.renderOrder = -20; m.frustumCulled = false;
  return m;
}

// çimen tutamı: üç çapraz ince üçgen, yüksekliğe göre rüzgârda sallanır
function grassTufts(def, th, low, tint, dens = 1) {
  const [b0, b1] = def.bounds || [-10, 60];
  const N = Math.round((low ? 1400 : 4200) * dens), bladeGeo = new THREE.BufferGeometry();
  const v = [], idx = [];
  for (let k = 0; k < 9; k++) {
    const a = k * 0.7 + Math.sin(k * 5.1), ox = Math.cos(k * 2.3) * 0.22, oz = Math.sin(k * 3.1) * 0.22, w = 0.07, hgt = 0.38 + ((k * 37) % 10) / 10 * 0.4;
    const dx = Math.cos(a) * w, dz = Math.sin(a) * w, base = v.length / 3;
    v.push(ox - dx, 0, oz - dz, ox + dx, 0, oz + dz, ox + Math.cos(a + 1.6) * 0.06, hgt, oz + Math.sin(a + 1.6) * 0.06);
    idx.push(base, base + 1, base + 2, base + 2, base + 1, base);
  }
  bladeGeo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); bladeGeo.setIndex(idx); bladeGeo.computeVertexNormals();
  const uTime = { value: 0 };
  const mat = new THREE.MeshLambertMaterial({ color: '#ffffff', side: THREE.DoubleSide });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = uTime;
    s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float sw = sin(uTime * 1.8 + instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.5) * 0.12;
      transformed.x += sw * position.y; transformed.z += sw * 0.6 * position.y;`);
  };
  const g = new THREE.Color(tint || th.ground), mesh = new THREE.InstancedMesh(bladeGeo, mat, N), M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
  let placed = 0;
  for (let i = 0; i < N * 3 && placed < N; i++) {
    const x = rnd(b0, b1 + 40), z = rnd(b0, b1 + 40);
    if (def.village && Math.hypot(x - 25, z - 25) < (def.villageR || 22)) continue;
    if (Math.hypot(x - def.spawn[0], z - def.spawn[1]) < 4) continue;
    if (def.portals.some((pt) => Math.hypot(x - pt.x, z - pt.z) < 6)) continue;
    if (z > 21 && z < 29) continue;                                        // ana yol
    e.set(0, rnd(0, 6.28), 0); q.setFromEuler(e); const s = rnd(0.7, 1.5); sc.set(s, s * rnd(0.8, 1.4), s);
    p.set(x, groundH(x, z), z); M4.compose(p, q, sc); mesh.setMatrixAt(placed, M4);
    c.copy(g).offsetHSL(rnd(-0.02, 0.03), rnd(0, 0.12), rnd(0.02, 0.12)); mesh.setColorAt(placed, c);
    placed++;
  }
  mesh.count = placed; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.frustumCulled = false; mesh.receiveShadow = false;
  return { mesh, uTime };
}

export function buildAmbient(scene, def, th) {
  const kind = kindOf(def.theme);
  const root = new THREE.Group(); root.name = 'ambient';
  if (!kind || def.model && def.theme === 'crimson_arena') return null;
  const sk = SKY[kind], low = LOW, parts = [];
  // gökyüzü kubbesi: ufuk rengi sisle aynı olduğundan uzak yerler gökyüzüne karışır
  const dome = skyDome(sk, th.sky); root.add(dome);
  // güneş / ay parıltısı
  const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex(sk.sun, 128), color: '#ffffff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: kind === 'dark' || kind === 'ice' ? 0.5 : 0.85 }));
  sun.scale.set(70, 70, 1); sun.renderOrder = -19; root.add(sun);
  // bulutlar: ufka yakın halka, yavaşça sürüklenir
  const ct = cloudTex(sk.clouds), clouds = [];
  for (let i = 0; i < (low ? Math.ceil(sk.cloudN * 0.6) : sk.cloudN); i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ct, transparent: true, depthWrite: false, fog: false, opacity: rnd(0.45, 0.85) }));
    const a = rnd(0, 6.283), r = 150, y = rnd(30, 75);
    s.position.set(Math.cos(a) * r, y, Math.sin(a) * r); s.scale.set(rnd(60, 110), rnd(22, 40), 1); s.renderOrder = -18;
    s.userData = { a, r, y, sp: rnd(0.004, 0.012) }; root.add(s); clouds.push(s);
  }
  // canlı parçacıklar: oyuncunun çevresinde dolaşır
  const cfg = {
    green: { n: 70, color: '#f4ff9a', size: 0.28, mode: 'fly', add: true, h: [0.6, 3.2] },
    mist: { n: 60, color: '#caff7a', size: 0.3, mode: 'fly', add: true, h: [0.4, 2.6] },
    desert: { n: 90, color: '#e8c98a', size: 0.22, mode: 'dust', add: false, h: [0.3, 5] },
    rock: { n: 70, color: '#cfc7b8', size: 0.2, mode: 'dust', add: false, h: [0.3, 5] },
    fire: { n: 90, color: '#ff7a2a', size: 0.32, mode: 'ember', add: true, h: [0, 8] },
    ice: { n: 80, color: '#bfe8ff', size: 0.24, mode: 'fly', add: true, h: [0.5, 5] },
    war: { n: 110, color: '#ff8a3a', size: 0.26, mode: 'ember', add: true, h: [0, 10] },
    dark: { n: 70, color: '#b080ff', size: 0.3, mode: 'ember', add: true, h: [0, 8] },
    snow: null,
  }[kind];
  let pts = null, pos = null, vel = null;
  const R = 26, N = cfg ? Math.round(cfg.n * (low ? 0.5 : 1)) : 0;
  if (cfg) {
    pos = new Float32Array(N * 3); vel = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { pos[i * 3] = rnd(-R, R); pos[i * 3 + 1] = rnd(cfg.h[0], cfg.h[1]); pos[i * 3 + 2] = rnd(-R, R); vel[i * 3] = rnd(-0.4, 0.4); vel[i * 3 + 1] = cfg.mode === 'ember' ? rnd(0.6, 1.6) : rnd(-0.1, 0.2); vel[i * 3 + 2] = rnd(-0.4, 0.4); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    pts = new THREE.Points(g, new THREE.PointsMaterial({ map: softTex('rgba(255,255,255,1)'), color: cfg.color, size: cfg.size, transparent: true, depthWrite: false, blending: cfg.add ? THREE.AdditiveBlending : THREE.NormalBlending, opacity: cfg.add ? 0.9 : 0.5 }));
    pts.frustumCulled = false; root.add(pts);
  }
  // çimen tutamları (yeşil temalarda)
  let grass = null;
  if (false && !def.model && !def.village) {
    if (false) grass = null;
    else if (kind === 'mist') grass = grassTufts(def, th, low, '#5a7a3a', 1.1);
    else if (kind === 'desert' && def.theme !== 'col_ovasi') grass = grassTufts(def, th, low, '#c4a860', 0.5);
    else if (kind === 'rock') grass = grassTufts(def, th, low, '#7a8654', 0.5);
    if (grass) root.add(grass.mesh);
  }
  // alçak sis bulutları (bataklık ve sisli orman)
  const mist = [];
  if (kind === 'mist') for (let i = 0; i < (low ? 8 : 16); i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex('rgba(210,225,205,1)', 64), transparent: true, depthWrite: false, opacity: 0.22 }));
    s.scale.set(rnd(10, 18), rnd(2.5, 4), 1); s.userData = { ox: rnd(-30, 30), oz: rnd(-30, 30), y: rnd(0.8, 1.8), sp: rnd(0.2, 0.5) }; root.add(s); mist.push(s);
  }
  scene.add(root);
  return {
    update(t, cx, cz, camPos) {
      dome.position.copy(camPos);
      sun.position.set(camPos.x - 80, camPos.y + 85, camPos.z - 120);
      for (const s of clouds) { const d = s.userData; d.a += d.sp * 0.016; s.position.set(camPos.x + Math.cos(d.a) * d.r, d.y, camPos.z + Math.sin(d.a) * d.r); }
      if (pts) {
        const dt = 0.016;
        for (let i = 0; i < N; i++) {
          const k = i * 3;
          if (cfg.mode === 'fly') { pos[k] += (vel[k] + Math.sin(t * 1.3 + i) * 0.5) * dt; pos[k + 1] += Math.sin(t * 1.7 + i * 2) * 0.35 * dt; pos[k + 2] += (vel[k + 2] + Math.cos(t * 1.1 + i) * 0.5) * dt; }
          else if (cfg.mode === 'dust') { pos[k] += (1.2 + Math.sin(t * 0.6 + i)) * dt; pos[k + 1] += Math.sin(t + i) * 0.2 * dt; pos[k + 2] += vel[k + 2] * 0.5 * dt; }
          else { pos[k] += Math.sin(t + i) * 0.3 * dt; pos[k + 1] += vel[k + 1] * dt; pos[k + 2] += Math.cos(t * 0.8 + i) * 0.3 * dt; if (pos[k + 1] > cfg.h[1]) pos[k + 1] = cfg.h[0]; }
          if (pos[k] > R) pos[k] -= 2 * R; else if (pos[k] < -R) pos[k] += 2 * R;
          if (pos[k + 2] > R) pos[k + 2] -= 2 * R; else if (pos[k + 2] < -R) pos[k + 2] += 2 * R;
        }
        pts.geometry.attributes.position.needsUpdate = true;
        pts.position.set(cx, groundH(cx, cz), cz);
      }
      if (grass) grass.uTime.value = t;
      for (const s of mist) { const d = s.userData; d.ox += d.sp * 0.016; if (d.ox > 34) d.ox = -34; s.position.set(cx + d.ox, groundH(cx, cz) + d.y, cz + d.oz); }
    },
    dispose() { scene.remove(root); root.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }); },
  };
}
