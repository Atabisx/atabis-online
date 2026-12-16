// Zırh parçaları: karakterin kendi modeli (yüz, saç, beden, animasyon) AYNEN kalır; omuzluk, göğüslük, bel zırhı, kemer, kol ve bacak zırhı
// ayrı parçalar olarak karakterin kendi kemiklerine (Skeleton/Bones) bağlanır; yürüme/koşma/saldırı/beceri animasyonlarında kemikle birlikte hareket eder.
// Ölçüler karakterin kendi omuz genişliğinden (u) türetilir, böylece her sınıfın vücut oranına oturur. Kemik başına tek birleştirilmiş mesh + tek kenar çizgisi (mobil için az çizim).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { loadModel } from './models.js';

let METAL = null, EDGE = null, TEX = null;
function metalTex() {   // fırçalanmış metal + plaka çizgileri (küçük, paylaşılan doku)
  if (TEX) return TEX;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d');
  c.fillStyle = '#d6d6d6'; c.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 160; i++) { c.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '90,90,90'},${0.05 + Math.random() * 0.12})`; c.fillRect(0, Math.random() * 64, 64, 1); }
  c.strokeStyle = 'rgba(40,36,30,.55)'; c.lineWidth = 2; c.strokeRect(1, 1, 62, 62);
  c.strokeStyle = 'rgba(255,240,200,.35)'; c.lineWidth = 1; c.strokeRect(4, 4, 56, 56);
  TEX = new THREE.CanvasTexture(c.canvas || cv); TEX.colorSpace = THREE.SRGBColorSpace; TEX.wrapS = TEX.wrapT = THREE.RepeatWrapping;
  return TEX;
}
function mats() {
  if (!METAL) {
    METAL = new THREE.MeshStandardMaterial({ vertexColors: true, map: metalTex(), metalness: 0.45, roughness: 0.4, side: THREE.DoubleSide, emissive: '#26201a', emissiveIntensity: 0.55 });
    EDGE = new THREE.LineBasicMaterial({ color: '#17110a', transparent: true, opacity: 0.95 });
  }
  return { METAL, EDGE };
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const VARIANT = (m) => (/yildiz/.test(m) ? 'star' : /auric/.test(m) ? 'auric' : /agir_plaka/.test(m) ? 'heavy' : /ejderplaka/.test(m) ? 'dragon' : /kemik/.test(m) ? 'bone' : /ejderderi/.test(m) ? 'hide' : /pul/.test(m) ? 'scale' : 'paladin');
const STYLE = (key, item) => {
  const m = (item && item.model) || key || '';
  return {
    heavy: /agir_plaka|ejderplaka|kemik|ejderderi/.test(m),
    gold: /paladin|altin|auric|yildiz/.test(m),
  };
};

const matCache = {};   // zırh modeli -> kendi dokusunu taşıyan malzeme (her zırh kendi desenini/rengini alır)
function modelMat(model) {
  if (!model) return Promise.resolve(null);
  if (!matCache[model]) {
    matCache[model] = loadModel(`models/items/${model}.glb`).then((sc) => {
      let map = null; sc.traverse((o) => { if (!map && o.isMesh && o.material && o.material.map) map = o.material.map; });
      if (!map) return null;
      const m = mats().METAL.clone(); m.map = map; m.vertexColors = true; m.emissiveMap = map; m.emissive = new THREE.Color('#ffffff'); m.emissiveIntensity = 0.5; m.needsUpdate = true;
      return m;
    }).catch(() => null);
  }
  return matCache[model];
}
export function buildArmorParts(body, frameQuat, item, key) {
  const sk = body.skeleton; if (!sk || !item) return [];
  const { METAL: mm, EDGE: em } = mats();
  const bones = sk.bones, idx = (re) => bones.findIndex((b) => re.test(b.name.replace(/^mixamorig[:_]?/i, '')));
  const I = { hips: idx(/^Hips$/), sp: idx(/^Spine$/), sp1: idx(/^Spine1$/), sp2: idx(/^Spine2$/), neck: idx(/^Neck$/),
    L: { arm: idx(/^LeftArm$/), fore: idx(/^LeftForeArm$/), hand: idx(/^LeftHand$/), up: idx(/^LeftUpLeg$/), leg: idx(/^LeftLeg$/), foot: idx(/^LeftFoot$/) },
    R: { arm: idx(/^RightArm$/), fore: idx(/^RightForeArm$/), hand: idx(/^RightHand$/), up: idx(/^RightUpLeg$/), leg: idx(/^RightLeg$/), foot: idx(/^RightFoot$/) } };
  if ([I.hips, I.sp2, I.neck, I.L.arm, I.R.arm, I.L.fore, I.R.fore, I.L.hand, I.R.hand, I.L.up, I.R.up, I.L.leg, I.R.leg, I.L.foot, I.R.foot].some((i) => i < 0)) return [];
  const bm = body.bindMatrix, bmi = body.bindMatrixInverse || bm.clone().invert();
  const binv = sk.boneInverses.map((m) => m.clone().multiply(bm)), bind = bones.map((_, i) => (binv[i] ? binv[i].clone().invert() : new THREE.Matrix4()));   // geometri uzayı <-> kemik yerel uzayı (bindMatrix dahil)
  const P = (i) => V().setFromMatrixPosition(bind[i]);
  // karakterin yönleri (gövde/mesh uzayında): ileri, yukarı, yan
  body.updateWorldMatrix(true, false);
  const qb = new THREE.Quaternion(); body.matrixWorld.decompose(new THREE.Vector3(), qb, new THREE.Vector3());
  const toMesh = (v) => v.applyQuaternion(frameQuat).applyQuaternion(qb.clone().invert()).normalize();
  const F = toMesh(V(0, 0, 1)), U = toMesh(V(0, 1, 0)), S = V().crossVectors(U, F).normalize();
  const pa = P(I.L.arm), pb = P(I.R.arm), u = pa.distanceTo(pb), Ph = P(I.hips), Pn = P(I.neck), P2 = P(I.sp2);
  const H = Pn.distanceTo(Ph);
  const at = (a, b, k) => a.clone().lerp(b, k);
  // ---- gövdeye göre ölçü: her kemiğe baskın köşelerden gerçek kalınlık ölçülür (kalın ceket/pantolon üstünde de görünür olsun)
  const geo = body.geometry, pos = geo.attributes.position, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight, nV = pos.count;
  const dom = new Int16Array(nV);
  for (let v = 0; v < nV; v++) { let bi = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = sw.getComponent(v, k); if (w > bw) { bw = w; bi = si.getComponent(v, k); } } dom[v] = bi; }
  const tmp = V(), pct = (arr, q) => { if (!arr.length) return 0; arr.sort((a, b) => a - b); return arr[Math.min(arr.length - 1, Math.floor(arr.length * q))]; };
  const radial = (bi, A, B, q = 0.9) => {   // kemiğe bağlı köşelerin eksene uzaklığı
    const d = B.clone().sub(A), L = d.length(); d.normalize(); const out = [];
    for (let v = 0; v < nV; v++) { if (dom[v] !== bi) continue; tmp.fromBufferAttribute(pos, v).sub(A); const t = tmp.dot(d) / L; if (t < 0.12 || t > 0.9) continue; out.push(tmp.addScaledVector(d, -tmp.dot(d)).length()); }
    return out.length > 12 ? pct(out, q) : 0;
  };
  const torso = new Set([I.sp, I.sp1, I.sp2]), ts = [], tf = [], tb = [];
  const Cm = at(P(I.hips), P(I.neck), 0.5);
  for (let v = 0; v < nV; v++) { if (!torso.has(dom[v])) continue; tmp.fromBufferAttribute(pos, v).sub(Cm); ts.push(Math.abs(tmp.dot(S))); const f = tmp.dot(F); (f > 0 ? tf : tb).push(Math.abs(f)); }
  const cl = (x, a, b) => Math.min(b, Math.max(a, x));
  const tHW = cl(pct(ts, 0.8), 0.24 * u, 0.5 * u), tFront = cl(pct(tf, 0.8), 0.14 * u, 0.34 * u), tBack = cl(pct(tb, 0.8), 0.11 * u, 0.3 * u);
  const st = STYLE(key, item), main = new THREE.Color(item.color || '#9aa3ad'), gold = new THREE.Color(st.gold ? '#e6bd5c' : '#cfd3da');
  const trim = st.gold ? gold : main.clone().lerp(new THREE.Color('#ffffff'), 0.55), dark = new THREE.Color('#33261a'), accent = main.clone().multiplyScalar(0.62);
  const per = new Map();   // kemik indeksi -> geometri listesi (mesh uzayı)
  const add = (bi, g, M, col) => {
    g = g.toNonIndexed(); g.applyMatrix4(M);
    const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    if (!per.has(bi)) per.set(bi, []); per.get(bi).push(g);
  };
  const frame = (y, zHint, pos, sx = 1, sy = 1, sz = 1) => {   // y ekseni verilen, z'ye en yakın dik takım
    const yy = y.clone().normalize(), z = zHint.clone().addScaledVector(yy, -zHint.dot(yy)).normalize(), x = V().crossVectors(yy, z).normalize();
    return new THREE.Matrix4().makeBasis(x.multiplyScalar(sx), yy.multiplyScalar(sy), z.multiplyScalar(sz)).setPosition(pos);
  };
  const dome = (th = 0.5) => new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI * th);
  const ring = (t = 0.1) => { const g = new THREE.TorusGeometry(1, t, 5, 20); g.rotateX(Math.PI / 2); return g; };
  const arc = (a0, len, r0 = 1, r1 = 1) => new THREE.CylinderGeometry(r0, r1, 1, 16, 1, true, a0, len);
  // ---- gövde: göğüslük (ön+arka), karın lameleri, omurga çizgisi
  const C = at(Ph, Pn, 0.64).addScaledVector(F, -0.03 * u);
  const ch = (back) => new THREE.SphereGeometry(1, 16, 10, back ? Math.PI : 0, Math.PI, 0.18, Math.PI * 0.68);
  add(I.sp2, ch(false), frame(U, F, C.clone(), tHW * 1.06, 0.36 * H, tFront * 1.12), main);
  add(I.sp2, ch(true), frame(U, F, C.clone(), tHW * 1.0, 0.34 * H, tBack * 1.12), accent);
  add(I.sp2, new THREE.OctahedronGeometry(1), frame(U, F, C.clone().addScaledVector(F, tFront * 1.1).addScaledVector(U, 0.03 * H), 0.07 * u, 0.1 * u, 0.04 * u), trim);   // göğüs amblemi
  add(I.sp2, new THREE.BoxGeometry(1, 1, 1), frame(U, F, C.clone().addScaledVector(F, tFront * 1.1), 0.018 * u, 0.55 * H, 0.03 * u), trim);   // orta sırt çizgisi
  add(I.sp2, ring(0.05), frame(U, F, C.clone().addScaledVector(U, 0.17 * H), tHW * 1.04, tHW * 1.04, tFront * 1.1), trim);   // göğüs üst kenar süsü
  for (let i = 0; i < 3; i++) add(I.sp1, arc(-Math.PI * 0.62, Math.PI * 1.24), frame(U, F, at(Ph, Pn, 0.36 - i * 0.09).addScaledVector(F, 0.015 * u), tHW * 0.98, 0.082 * H, tFront * 0.95), i % 2 ? accent : main);
  // ---- zırha özel göğüslük deseni
  const VR = VARIANT((item && item.model) || key || '');
  const CF = (o = 0, h = 0) => C.clone().addScaledVector(F, tFront * 1.14 + o).addScaledVector(U, h);   // göğüs ön yüzeyi
  const BX = new THREE.BoxGeometry(1, 1, 1);
  const dirUS = (a) => U.clone().multiplyScalar(Math.cos(a)).addScaledVector(S, Math.sin(a));
  if (VR === 'star') {
    add(I.sp2, new THREE.OctahedronGeometry(1), frame(U, F, CF(0.01 * u, 0.02 * H), 0.2 * u, 0.2 * u, 0.03 * u), trim);
    add(I.sp2, new THREE.OctahedronGeometry(1), frame(dirUS(Math.PI / 4), F, CF(0.012 * u, 0.02 * H), 0.2 * u, 0.2 * u, 0.03 * u), gold);
    add(I.sp2, ring(0.05), frame(U, F, CF(0, 0.02 * H), 0.17 * u, 0.17 * u, 0.17 * u), trim);
  } else if (VR === 'auric') {
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; add(I.sp2, BX, frame(dirUS(a), F, CF(0.01 * u, 0.04 * H).addScaledVector(dirUS(a), 0.18 * u), 0.014 * u, 0.1 * u, 0.02 * u), gold); }
    add(I.sp2, new THREE.CylinderGeometry(1, 1, 1, 14), frame(F, U, CF(0.01 * u, 0.04 * H), 0.07 * u, 0.02 * u, 0.07 * u), gold);
  } else if (VR === 'heavy') {
    for (let i = 0; i < 3; i++) add(I.sp2, BX, frame(U, F, CF(0.005 * u, (0.12 - i * 0.12) * H), tHW * 1.5, 0.026 * H, 0.03 * u), i === 1 ? trim : dark);
    for (const sx of [-0.5, 0.5]) for (let i = 0; i < 2; i++) add(I.sp2, new THREE.SphereGeometry(1, 6, 4), frame(U, F, CF(0.02 * u, (0.12 - i * 0.24) * H).addScaledVector(S, sx * tHW), 0.025 * u, 0.025 * u, 0.025 * u), trim);   // perçinler
  } else if (VR === 'dragon') {
    add(I.sp2, new THREE.ConeGeometry(1, 1, 5), frame(F, U, CF(0.08 * u, 0.03 * H), 0.07 * u, 0.2 * u, 0.07 * u), trim);   // ejder burnu
    for (const sg of [-1, 1]) add(I.sp2, new THREE.ConeGeometry(1, 1, 5), frame(U.clone().addScaledVector(S, sg * 0.9).addScaledVector(F, -0.2), F, CF(0.02 * u, 0.1 * H).addScaledVector(S, sg * 0.09 * u), 0.03 * u, 0.16 * u, 0.03 * u), gold);   // boynuzlar
    for (let i = 0; i < 3; i++) add(I.sp2, arc(-Math.PI * 0.45, Math.PI * 0.9), frame(U, F, C.clone().addScaledVector(U, (-0.12 - i * 0.07) * H), tHW * 1.1, 0.06 * H, tFront * 1.12), i % 2 ? main : accent);   // pul sıraları
  } else if (VR === 'bone') {
    add(I.sp2, BX, frame(U, F, CF(0.015 * u, 0.0), 0.022 * u, 0.5 * H, 0.03 * u), trim);   // göğüs kemiği
    for (let i = 0; i < 4; i++) for (const sg of [-1, 1]) add(I.sp2, BX, frame(U.clone().addScaledVector(S, sg * 0.35), F, CF(0.012 * u, (0.15 - i * 0.1) * H).addScaledVector(S, sg * tHW * 0.45), tHW * 0.5, 0.03 * H, 0.03 * u), trim);   // kaburgalar
  } else if (VR === 'hide') {
    for (let i = 0; i < 4; i++) for (let j = -2; j <= 2; j++) add(I.sp2, new THREE.SphereGeometry(1, 6, 4, 0, Math.PI * 2, 0, Math.PI * 0.5), frame(F, U, CF(0.005 * u, (0.15 - i * 0.1) * H).addScaledVector(S, (j + (i % 2) * 0.5) * tHW * 0.3), 0.075 * u, 0.04 * u, 0.075 * u), i % 2 ? accent : main);   // pullar
  } else if (VR === 'scale') {
    for (let i = 0; i < 4; i++) add(I.sp2, arc(-Math.PI * 0.5, Math.PI), frame(U, F, C.clone().addScaledVector(U, (0.12 - i * 0.09) * H).addScaledVector(F, 0.012 * u * i), tHW * 1.1, 0.075 * H, tFront * 1.16), i % 2 ? accent : trim);   // üst üste binen pul bantları
  } else {   // paladin: büyük haç
    add(I.sp2, BX, frame(U, F, CF(0.012 * u, 0.02 * H), 0.035 * u, 0.3 * H, 0.03 * u), gold);
    add(I.sp2, BX, frame(U, F, CF(0.012 * u, 0.08 * H), 0.16 * u, 0.035 * u, 0.03 * u), gold);
  }
  // ---- kemer ve bel
  const B = at(Ph, Pn, 0.1);
  add(I.hips, ring(0.1), frame(U, F, B, tHW * 1.0, 0.3 * u, tFront * 1.0), dark);
  add(I.hips, new THREE.BoxGeometry(1, 1, 1), frame(U, F, B.clone().addScaledVector(F, tFront * 1.0), 0.1 * u, 0.075 * u, 0.03 * u), trim);   // tokası
  add(I.hips, arc(-Math.PI * 0.2, Math.PI * 0.4), frame(U, F, B.clone().addScaledVector(U, -0.12 * u).addScaledVector(F, 0.01 * u), tHW * 1.05, 0.24 * u, tFront * 1.08), accent);   // ön bel plakası
  for (const sg of [1, -1]) add(I.hips, arc(Math.PI * (sg > 0 ? 0.28 : -0.78), Math.PI * 0.5), frame(U, F, B.clone().addScaledVector(U, -0.1 * u), tHW * 1.06, 0.2 * u, tFront * 1.06), main);   // yan etek plakaları
  // ---- iki taraf: omuzluk, kol, bacak
  for (const [sd, Ix] of [[1, I.L], [-1, I.R]]) {
    const Pa = P(Ix.arm), Pf = P(Ix.fore), Ph2 = P(Ix.hand);
    const rUA = cl(radial(Ix.arm, Pa, Pf, 0.6), 0.05 * u, 0.13 * u), rFA = cl(radial(Ix.fore, Pf, Ph2, 0.6), 0.04 * u, 0.115 * u);
    let out = Pa.clone().sub(P2); out.addScaledVector(U, -out.dot(U)).addScaledVector(F, -out.dot(F)).normalize();   // dış yön
    const tilt = U.clone().addScaledVector(out, 0.5).normalize();
    const sh = Pa.clone().addScaledVector(out, 0.035 * u).addScaledVector(U, 0.03 * u);
    add(Ix.arm, dome(0.55), frame(tilt, F, sh, rUA * 2.0, rUA * 1.3, rUA * 2.0), main);
    add(Ix.arm, dome(0.5), frame(tilt.clone().addScaledVector(out, 0.35), F, sh.clone().addScaledVector(out, 0.05 * u).addScaledVector(U, -0.045 * u), rUA * 2.3, rUA * 1.1, rUA * 2.3), accent);
    add(Ix.arm, ring(0.07), frame(tilt, F, sh.clone().addScaledVector(U, 0.005 * u), rUA * 2.0, rUA * 1.3, rUA * 2.0), trim);
    if (st.heavy) add(Ix.arm, new THREE.ConeGeometry(1, 1, 6), frame(tilt.clone().addScaledVector(out, 0.7), F, sh.clone().addScaledVector(U, 0.1 * u).addScaledVector(out, 0.04 * u), 0.04 * u, 0.2 * u, 0.04 * u), trim);
    // zırha özel omuzluk şekli
    const upT = tilt.clone(), rr = rUA;
    if (VR === 'star') { for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2, d = out.clone().multiplyScalar(Math.cos(a)).addScaledVector(F, Math.sin(a)); add(Ix.arm, new THREE.ConeGeometry(1, 1, 5), frame(d.clone().addScaledVector(U, 0.6), F, sh.clone().addScaledVector(d, rr * 1.9).addScaledVector(U, rr * 0.2), rr * 0.4, rr * 1.8, rr * 0.4), gold); } }
    else if (VR === 'auric') { for (let i = 1; i <= 3; i++) add(Ix.arm, dome(0.4), frame(upT.clone().addScaledVector(out, 0.3 * i), F, sh.clone().addScaledVector(out, rr * (1.0 + i * 0.9)).addScaledVector(U, -rr * i * 0.8), rr * (2.2 - i * 0.3), rr * 0.5, rr * (2.2 - i * 0.3)), i % 2 ? gold : main); }
    else if (VR === 'heavy') { for (let i = 0; i < 2; i++) add(Ix.arm, new THREE.BoxGeometry(1, 1, 1), frame(upT, F, sh.clone().addScaledVector(out, rr * (0.6 + i * 0.8)).addScaledVector(U, -rr * i * 0.5), rr * (2.4 - i * 0.2), rr * 0.4, rr * 2.4), i ? dark : trim); }
    else if (VR === 'dragon') { for (const [k, l] of [[0, 3.2], [1, 2.2]]) add(Ix.arm, new THREE.ConeGeometry(1, 1, 5), frame(upT.clone().addScaledVector(out, 0.5 + k * 0.6), F, sh.clone().addScaledVector(U, rr * (1.2 + l * 0.35)).addScaledVector(out, rr * (0.3 + k * 1.4)), rr * 0.55, rr * l, rr * 0.55), gold); }
    else if (VR === 'bone') { for (let i = 0; i < 4; i++) add(Ix.arm, new THREE.ConeGeometry(1, 1, 4), frame(out.clone().addScaledVector(U, 0.5), F, sh.clone().addScaledVector(out, rr * 1.7).addScaledVector(F, (i - 1.5) * rr * 0.9), rr * 0.3, rr * 2.0, rr * 0.3), trim); }
    else if (VR === 'hide') { for (let i = 0; i < 3; i++) add(Ix.arm, new THREE.ConeGeometry(1, 1, 3), frame(F.clone().multiplyScalar(-1).addScaledVector(U, 0.5), out, sh.clone().addScaledVector(F, -rr * 1.4 - i * rr * 0.5).addScaledVector(U, rr * (0.5 - i * 0.3)), rr * 0.15, rr * 1.7, rr * 0.6), accent); }
    else if (VR === 'scale') { for (let i = 1; i <= 3; i++) add(Ix.arm, dome(0.5), frame(upT, F, sh.clone().addScaledVector(out, rr * 0.35 * i).addScaledVector(U, -rr * 0.5 * i), rr * (2.0 - i * 0.15), rr * 0.8, rr * (2.0 - i * 0.15)), i % 2 ? trim : main); }
    else { for (let i = 0; i < 3; i++) { const a = -0.5 + i * 0.5; add(Ix.arm, new THREE.BoxGeometry(1, 1, 1), frame(out.clone().multiplyScalar(0.8).addScaledVector(F, -a).addScaledVector(U, 0.3), F, sh.clone().addScaledVector(out, rr * 1.8).addScaledVector(F, -rr * 1.0 - i * rr * 0.4).addScaledVector(U, rr * 0.3 - i * rr * 0.3), rr * 0.7, rr * 2.4, rr * 0.08), gold); } }
    const A1 = Pf.clone().sub(Pa), L1 = A1.length();   // üst kol bandı
    add(Ix.arm, ring(0.08), frame(A1, F, at(Pa, Pf, 0.58), rUA * 1.1, rUA * 1.1, rUA * 1.1), trim);
    const A2 = Ph2.clone().sub(Pf), L2 = A2.length();   // önkol koruyucusu
    add(Ix.fore, new THREE.CylinderGeometry(rFA * 1.08, rFA * 1.0, 1, 12, 1, true), frame(A2, F, at(Pf, Ph2, 0.52), 1, 0.66 * L2, 1), main);
    add(Ix.fore, ring(0.06), frame(A2, F, at(Pf, Ph2, 0.2), rFA * 1.08, rFA * 1.08, rFA * 1.08), trim);
    add(Ix.fore, ring(0.06), frame(A2, F, at(Pf, Ph2, 0.84), rFA * 1.0, rFA * 1.0, rFA * 1.0), trim);
    add(Ix.fore, dome(0.5), frame(A2.clone().multiplyScalar(-1), F, at(Pf, Ph2, 0.06), rFA * 1.15, rFA * 0.8, rFA * 1.15), accent);   // dirsek siperi
    void L1;
    const Pu = P(Ix.up), Pl = P(Ix.leg), Pfo = P(Ix.foot);
    const rTh = cl(radial(Ix.up, Pu, Pl, 0.6), 0.08 * u, 0.2 * u), rSh = cl(radial(Ix.leg, Pl, Pfo, 0.6), 0.06 * u, 0.155 * u);
    const T = Pl.clone().sub(Pu), LT = T.length();   // uyluk
    add(Ix.up, arc(-Math.PI * 0.55, Math.PI * 1.1, rTh * 1.05, rTh * 0.88), frame(T, F, at(Pu, Pl, 0.45), 1, 0.62 * LT, 1), main);
    add(Ix.up, ring(0.06), frame(T, F, at(Pu, Pl, 0.14), rTh * 1.05, rTh * 1.05, rTh * 1.05), trim);
    add(Ix.leg, dome(0.5), frame(F.clone().addScaledVector(T.clone().normalize(), 0.0), U, Pl.clone().addScaledVector(F, rSh * 0.5), rSh * 0.8, rSh * 0.7, rSh * 0.8), trim);   // diz kapağı
    const G = Pfo.clone().sub(Pl), LG = G.length();   // incik
    add(Ix.leg, new THREE.CylinderGeometry(rSh * 1.08, rSh * 0.88, 1, 12, 1, true), frame(G, F, at(Pl, Pfo, 0.5), 1, 0.64 * LG, 1), main);
    add(Ix.leg, arc(-Math.PI * 0.4, Math.PI * 0.8, rSh * 1.28, rSh * 1.02), frame(G, F, at(Pl, Pfo, 0.5).addScaledVector(F, 0.008 * u), 1, 0.62 * LG, 1), accent);   // ön plaka
    add(Ix.leg, ring(0.06), frame(G, F, at(Pl, Pfo, 0.84), rSh * 0.98, rSh * 0.98, rSh * 0.98), trim);
  }
  // ---- kemik başına tek mesh + kenar çizgisi
  const out = [];
  for (const [bi, list] of per) {
    const g = mergeGeometries(list, false);
    if (!g) continue;
    const eg = new THREE.EdgesGeometry(g, 38);
    g.applyMatrix4(binv[bi]); eg.applyMatrix4(binv[bi]);
    const mesh = new THREE.Mesh(g, mm), lines = new THREE.LineSegments(eg, em);
    for (const o of [mesh, lines]) { o.frustumCulled = false; o.userData.armor = true; o.renderOrder = 1; bones[bi].add(o); out.push(o); }
    mesh.castShadow = false;
    for (const x of list) x.dispose();
  }
  modelMat(item.model).then((m) => { if (m) for (const o of out) if (o.isMesh) o.material = m; });   // zırhın kendi dokusu yüklenince parçalara uygulanır
  return out;
}
