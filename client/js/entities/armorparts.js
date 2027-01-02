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

// ---- Zırhın GERÇEK modeli (göğüslük, omuzluk, sırtlık birebir): zırh GLB'si karakterin ölçüsüne oturtulur ve karakterin kendi iskeletine ağırlıklandırılır
const srcCache = {}, fitCache = new Map();
function armorSource(model) {
  if (!srcCache[model]) {
    srcCache[model] = loadModel(`models/items/${model}.glb`).then((sc) => {
      sc.updateMatrixWorld(true);
      let wear = null; sc.traverse((o) => { if (o.isMesh && o.userData && o.userData.wear) wear = { geo: o.geometry, mat: o.material, wear: o.userData.wear }; });
      if (wear) return wear;   // tools/armorwear.py ile hazırlanmış zırh
      const geos = []; let mat = null;
      sc.traverse((o) => {
        if (!o.isMesh || !o.geometry) return;
        const g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld);
        for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
        if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
        if (!g.attributes.normal) g.computeVertexNormals();
        geos.push(g.index ? g.toNonIndexed() : g); if (!mat && o.material) mat = o.material;
      });
      if (!geos.length) return null;
      return { geo: mergeGeometries(geos, false), mat };
    }).catch(() => null);
  }
  return srcCache[model];
}
function avgColor(mat) {   // zırh dokusunun ortalama rengi (kol/bacak parçaları aynı renkte olsun)
  try {
    const img = mat && mat.map && mat.map.image; if (!img) return null;
    const cv = document.createElement('canvas'); cv.width = cv.height = 16; const c = cv.getContext('2d'); c.drawImage(img, 0, 0, 16, 16);
    const d = c.getImageData(0, 0, 16, 16).data; let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
    return new THREE.Color(`rgb(${Math.round(r / n)},${Math.round(g / n)},${Math.round(b / n)})`);
  } catch (e) { return null; }
}
const FULL = /yildiz|auric|agir_plaka|altin_paladin|ejderplaka/;
function fitArmor(src, model, C) {
  const key = C.body.geometry.uuid + '|' + model;
  if (fitCache.has(key)) return fitCache.get(key);
  const g0 = src.geo, P0 = g0.attributes.position, N0 = g0.attributes.normal, UV0 = g0.attributes.uv, n = P0.count;
  let mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9;
  for (let i = 0; i < n; i++) { const x = P0.getX(i), y = P0.getY(i); if (x < mnx) mnx = x; if (x > mxx) mxx = x; if (y < mny) mny = y; if (y > mxy) mxy = y; }
  const full = FULL.test(model), AH = mxy - mny, xc = (mnx + mxx) / 2, { Ph, Pn, U, F, S, u, H, Cm, tFront, feetH } = C;
  const upH = (v) => v.dot(U), hipH = upH(Ph), neckH = upH(Pn);
  let y0, sy;   // armor y -> karakter yüksekliği
  if (full) { const span = neckH - feetH, total = span / 0.81, ground = feetH - 0.04 * total; sy = total / AH; y0 = ground; }
  else { const bot = hipH - 0.08 * H, top = neckH + 0.1 * H; sy = (top - bot) / AH; y0 = bot; }
  const refY = mny + (full ? 0.8 : 0.82) * AH, ws = [], zs = [];
  for (let i = 0; i < n; i++) { const y = P0.getY(i); if (Math.abs(y - refY) < 0.04 * AH) ws.push(Math.abs(P0.getX(i) - xc)); if (y > mny + 0.6 * AH && y < mny + 0.78 * AH) zs.push(P0.getZ(i)); }
  const pc = (a, q) => { a.sort((p, q2) => p - q2); return a.length ? a[Math.min(a.length - 1, Math.floor(a.length * q))] : 1; };
  const wA = Math.max(pc(ws, 0.95), 1e-3), zf = pc(zs, 0.92);
  const targetHalf = (/kemik/.test(model) ? 0.58 : 0.72) * u;
  const sx = Math.min(1.6 * sy, Math.max(0.5 * sy, targetHalf / wA)), sz = sx * 0.95;
  const Cs = Cm.dot(S), Cf = Cm.dot(F);
  const V = new THREE.Vector3(), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  const keepV = new Uint8Array(n), hhArr = new Float32Array(n), latArr = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const xs = Cs + (P0.getX(i) - xc) * sx, ys = y0 + (P0.getY(i) - mny) * sy, zz = Cf + tFront * 1.1 + (P0.getZ(i) - zf) * sz;
    V.set(0, 0, 0).addScaledVector(S, xs).addScaledVector(U, ys).addScaledVector(F, zz);
    pos[i * 3] = V.x; pos[i * 3 + 1] = V.y; pos[i * 3 + 2] = V.z;
    V.set(0, 0, 0).addScaledVector(S, N0.getX(i) / sx).addScaledVector(U, N0.getY(i) / sy).addScaledVector(F, N0.getZ(i) / sz).normalize();
    nor[i * 3] = V.x; nor[i * 3 + 1] = V.y; nor[i * 3 + 2] = V.z; uv[i * 2] = UV0.getX(i); uv[i * 2 + 1] = UV0.getY(i);
    hhArr[i] = (ys - hipH) / H; latArr[i] = Math.abs(xs - Cs) / u;
  }
  // bölge seçimi: göğüs, sırt, omuz (tam takımlarda kollar/bacaklar/kask atılır)
  const keep = [];
  for (let t = 0; t < n / 3; t++) {
    let hh = 0, lat = 0; for (let k = 0; k < 3; k++) { hh += hhArr[t * 3 + k] / 3; lat += latArr[t * 3 + k] / 3; }
    const ok = full ? (hh >= 0.1 && hh <= 1.02 && !(lat > 0.66 && hh < 0.8)) : (hh >= 0.0 && hh <= 1.1);
    if (ok) keep.push(t);
  }
  if (keep.length < 200) { fitCache.set(key, null); return null; }
  // iskelet ağırlıkları: en yakın gövde/kol parçalarına göre (en çok 2 kemik)
  const { I, P } = C, seg = [];   // {a,b,bi0,bi1}
  const sp = [I.hips, I.sp, I.sp1, I.sp2, I.neck];
  for (let k = 0; k < sp.length - 1; k++) seg.push({ a: P(sp[k]), b: P(sp[k + 1]), i0: sp[k], i1: sp[k + 1], arm: false });
  seg.push({ a: P(I.L.arm), b: P(I.L.fore), i0: I.L.arm, i1: I.L.arm, arm: true }, { a: P(I.R.arm), b: P(I.R.fore), i0: I.R.arm, i1: I.R.arm, arm: true });
  const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), AB = new THREE.Vector3(), AP = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    V.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
    let b1 = null, b2 = null;
    for (const sg of seg) {
      AB.subVectors(sg.b, sg.a); AP.subVectors(V, sg.a); const L2 = AB.lengthSq(), t = Math.min(1, Math.max(0, AP.dot(AB) / (L2 || 1)));
      const d = AP.addScaledVector(AB, -t).length(), cand = { d, t, sg };
      if (!b1 || d < b1.d) { b2 = b1; b1 = cand; } else if (!b2 || d < b2.d) b2 = cand;
    }
    const infl = [];
    const push = (c, w) => { if (c.sg.i0 === c.sg.i1) infl.push([c.sg.i0, w]); else { infl.push([c.sg.i0, w * (1 - c.t)]); infl.push([c.sg.i1, w * c.t]); } };
    const w1 = 1 / (b1.d * b1.d + 1e-6) ** 1.5, w2 = b2 ? 1 / (b2.d * b2.d + 1e-6) ** 1.5 : 0;
    push(b1, w1 / (w1 + w2)); if (b2) push(b2, w2 / (w1 + w2));
    const m = new Map(); for (const [bi, w] of infl) m.set(bi, (m.get(bi) || 0) + w);
    const top = [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4); let tot = 0; for (const e of top) tot += e[1];
    for (let k = 0; k < top.length; k++) { si[i * 4 + k] = top[k][0]; sw[i * 4 + k] = top[k][1] / tot; }
  }
  const index = []; for (const t of keep) index.push(t * 3, t * 3 + 1, t * 3 + 2);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setIndex(index);
  g.computeBoundingSphere(); const res = { geo: g, mat: src.mat }; fitCache.set(key, res); return res;
}
// Hazırlanmış zırh (tools/armorwear.py): her köşe ait olduğu vücut parçasının (gövde, üst kol, önkol, uyluk, baldır, ayak, etek) kendi ekseninde
// karakterin aynı kemiğine taşınır; en ve kalınlık karakterin ölçüsünden biraz büyük tutulur ki kıyafetinin içinde kalmasın.
// C.ince: karakterin kendi kıyafeti kalkmış (soy): ölçü kıyafetten değil iskeletten gelir; C.ince < 1: iç giysi (zırhın altında kalır)
const YAPIS = { zirh_azur: 1, zirh_hacli: 0.95, zirh_dikenli: 1, zirh_isis: 0.95 }, YUMUSAK = { zirh_dikenli: 1, zirh_isis: 1 };   // YUMUSAK: yan yana ayrı kumaş parçaları (pile) açılmasın diye iki bacağın ortası birlikte sallanır
// YAPIS: kapalı etek bacağa yapışık sallanır: bacak kumaşı delmez
function fitWear(src, model, C) {
  const key = (C.body.userData.baseGeo || C.body.geometry).uuid + '|' + model + '|' + (C.ince || 0) + '|' + (C.sade || 0) + '|' + (C.bilek || 1) + '|' + (C.yalniz || ''); if (fitCache.has(key)) return fitCache.get(key);
  const W = YAPIS[model] ? { ...src.wear, yapis: YAPIS[model] } : src.wear, { I, P, U, F, S, u, H, tHW, tFront, tBack, radial, Cm } = C, g0 = src.geo, P0 = g0.attributes.position, N0 = g0.attributes.normal, JI = g0.attributes.skinIndex, JW = g0.attributes.skinWeight, n = P0.count, cl = (x, a, b) => Math.min(b, Math.max(a, x));
  const v3 = (a) => V(a[0], a[1], a[2]), a0 = v3(W.hips), a1 = v3(W.neck), AH = a0.distanceTo(a1), su = H / AH, Ph = C.Ph, Pn = C.Pn, frames = {};
  const mk = (a, b, ref) => { const y = b.clone().sub(a).normalize(), z = ref.clone().addScaledVector(y, -ref.dot(y)).normalize(), x = V().crossVectors(y, z); return { o: a, x, y, z }; };
  const Z = V(0, 0, 1), feet = P(I.L.foot).add(P(I.R.foot)).multiplyScalar(0.5), legLen = Math.max(1e-3, Ph.clone().sub(feet).dot(U));
  {   // gövde: enine göğüs genişliği, derinlik gövde kalınlığı; öne-arkaya karakterin gövde ortasına oturur
    const A = mk(a0, a1, Z), B = mk(Ph, Pn, F); B.x = V().crossVectors(B.y, B.z);
    const sx = cl(tHW * 1.12 / W.half, 0.82 * su, 1.7 * su), sz = cl(((tFront + tBack) / 2) * 1.2 / W.depth, 0.82 * su, 1.7 * su);
    if (C.ince) { const g = W.tam ? cl(u / W.omuz, 0.8 * su, 1.12 * su) : cl(u * 0.5 / W.half, 0.8 * su, 1.35 * su), d = W.tam ? su * 0.96 : cl(0.37 * u / W.depth, 0.85 * su, 1.35 * su); frames.torso = { A, B, s: [g * C.ince, su, d * C.ince], dz: W.tam ? 0 : -W.zc * d }; frames.skirt = { ...frames.torso, s: [g, W.long ? legLen / Math.max(1e-3, W.hips[1] - 0.06) : su, d] }; } else {
    const mid = Cm.dot(B.z) - Ph.dot(B.z) - B.y.dot(B.z) * 0 + (tFront - tBack) / 2; frames.torso = { A, B, s: [sx, su, sz], dz: mid - W.zc * sz };
    frames.skirt = { ...frames.torso, s: [sx, W.long ? legLen / Math.max(1e-3, W.hips[1] - 0.06) : su, sz] }; }
  }
  const limb = (nm, ia, ib) => {
    const q = W.seg[nm]; if (!q) return; const a = v3(q[0]), b = v3(q[1]), A = mk(a, b, Z), B = mk(P(ia), P(ib), F), sl = P(ia).distanceTo(P(ib)) / a.distanceTo(b), si = W.segs.indexOf(nm), rr = [], t = V();
    for (let i = 0; i < n; i++) { if (JI.getX(i) !== si || JW.getX(i) < 0.8) continue; t.fromBufferAttribute(P0, i).sub(a); const k = t.dot(A.y); if (k < 0 || k > a.distanceTo(b)) continue; rr.push(t.addScaledVector(A.y, -k).length()); }
    rr.sort((x, y) => x - y); const r0 = rr.length ? rr[Math.floor(rr.length * 0.25)] : 0.05, rc = cl(radial(ia, P(ia), P(ib), 0.8), 0.05 * u, 0.24 * u), sr = cl(rc * 1.12 / r0, 0.8 * su, (/^arm/.test(nm) ? 1.25 : 1.7) * su);   // üst kol balon gibi şişmesin
    const kal = C.ince ? (W.tam ? su * 0.95 : cl((/^arm/.test(nm) ? 0.19 : /^fore/.test(nm) ? 0.15 : /^up/.test(nm) ? 0.27 : 0.2) * u / r0, 0.8 * su, 1.35 * su)) * C.ince : sr;
    frames[nm] = { A, B, s: [kal, /^arm/.test(nm) ? Math.min(sl, 1.35 * su) : /^fore/.test(nm) ? sl * (C.bilek || 1) : sl, kal], dz: 0 };
  };
  // ayak: boyu ve bilek yüksekliği karakterin kendi ayağından ölçülür (yoksa koşarken çizme ucu uzar)
  const foot = (sd, X) => {
    const f = frames['leg' + sd]; if (!f) return; const fi = W.segs.indexOf('foot' + sd), t = V(), al = [], ak = P(X.foot), cz = [], cy = []; let ay = 1e9;
    for (let i = 0; i < n; i++) if (JI.getX(i) === fi && JW.getX(i) > 0.8) { t.fromBufferAttribute(P0, i); al.push(t.z - W.seg['leg' + sd][1][2]); ay = Math.min(ay, t.y); }
    const G = C.body.geometry, gp = G.attributes.position, gi = G.attributes.skinIndex, gw = G.attributes.skinWeight, kid = new Set([X.foot]); C.body.skeleton.bones.forEach((b, i) => { if (b.parent && b.parent === C.body.skeleton.bones[X.foot]) kid.add(i); });
    for (let i = 0; i < gp.count; i++) { let w = 0; for (let k = 0; k < 4; k++) if (kid.has(gi.getComponent(i, k))) w += gw.getComponent(i, k); if (w > 0.6) { t.fromBufferAttribute(gp, i).sub(ak); cz.push(t.dot(F)); cy.push(-t.dot(U)); } }
    const q = (a, p) => { a.sort((x, y) => x - y); return a.length ? a[Math.floor((a.length - 1) * p)] : 0; }, aL = q(al, 0.97), cL = q(cz, 0.95), cH = q(cy, 0.97), aH = W.seg['leg' + sd][1][1] - ay;
    const cap = 1.15 * su, sz = cz.length > 20 && aL > 0.01 ? cl(cL * 1.12 / aL, 0.55 * su, cap) : cap, sy = cy.length > 20 && aH > 0.01 ? cl(cH * 1.04 / aH, 0.5 * su, 1.3 * su) : f.s[1];
    const o = f.B.o.clone().addScaledVector(f.B.y, W.seg['leg' + sd][0] ? v3(W.seg['leg' + sd][0]).distanceTo(v3(W.seg['leg' + sd][1])) * f.s[1] : 0);
    frames['foot' + sd] = { A: { ...f.A, o: v3(W.seg['leg' + sd][1]) }, B: { ...f.B, o }, s: [Math.min(f.s[0], cap), sy, sz], dz: 0 };
  };
  for (const [sd, X] of [['L', I.L], ['R', I.R]]) { limb('arm' + sd, X.arm, X.fore); limb('fore' + sd, X.fore, X.hand); limb('up' + sd, X.up, X.leg); limb('leg' + sd, X.leg, X.foot); foot(sd, X); }
  const sp = [I.hips, I.sp, I.sp1, I.sp2, I.neck], spt = sp.map((b) => P(b).sub(Ph).dot(U) / H);
  const bone = { armL: I.L.arm, foreL: I.L.fore, armR: I.R.arm, foreR: I.R.fore, upL: I.L.up, legL: I.L.leg, footL: I.L.foot, upR: I.R.up, legR: I.R.leg, footR: I.R.foot };
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), drop = new Uint8Array(n), yalniz = C.yalniz && W.segs.map((k) => C.yalniz.test(k)), q = V(), r = V(), nn = V(), acc = V(), na = V();
  for (let i = 0; i < n; i++) {
    if (yalniz) { let g = 0; for (let k = 0; k < 4; k++) if (yalniz[JI.getComponent(i, k)]) g += JW.getComponent(i, k); if (g < 0.5) { drop[i] = 1; continue; } }   // yalnız istenen parçalar (kolluk, baldırlık, çizme)
    acc.set(0, 0, 0); na.set(0, 0, 0); let tot = 0; const m = new Map(), add = (b, w) => { if (w > 0) m.set(b, (m.get(b) || 0) + w); };
    for (let k = 0; k < 4; k++) {
      const w = JW.getComponent(i, k); if (w < 0.004) continue; const nm = W.segs[JI.getComponent(i, k)], f = frames[nm]; if (!f) { if (nm === 'yok' && w > 0.4) drop[i] = 1; continue; }
      q.fromBufferAttribute(P0, i).sub(f.A.o); let lx = q.dot(f.A.x), ly = q.dot(f.A.y), lz = q.dot(f.A.z);
      if (C.sade && W.tam) {   // iç giysi: takımın omuzluğu, yakası ve çıkıntıları bedene yapıştırılır (üstteki zırhtan taşmaz)
        if (nm === 'torso') { lx = cl(lx, -C.sade * 2.7, C.sade * 2.7); ly = Math.min(ly, AH * 0.97); const e = Math.hypot(lx * 0.72, lz), m = C.sade * 2.05; if (e > m) { lx *= m / e; lz *= m / e; } }
        else if (/^(arm|fore)/.test(nm)) { const e = Math.hypot(lx, lz), m = C.sade * (nm[0] === 'a' ? 1 : 0.85); if (e > m) { lx *= m / e; lz *= m / e; } if (nm[0] === 'a') ly = Math.max(ly, -C.sade * 0.8); }
      }
      r.copy(f.B.o).addScaledVector(f.B.x, lx * f.s[0]).addScaledVector(f.B.y, ly * f.s[1]).addScaledVector(f.B.z, lz * f.s[2] + f.dz); acc.addScaledVector(r, w);
      nn.fromBufferAttribute(N0, i); na.addScaledVector(f.B.x, w * nn.dot(f.A.x) / f.s[0]).addScaledVector(f.B.y, w * nn.dot(f.A.y) / f.s[1]).addScaledVector(f.B.z, w * nn.dot(f.A.z) / f.s[2]); tot += w;
      if (nm === 'torso' || nm === 'skirt') {
        const h = r.clone().sub(Ph).dot(U) / H;
        if (h <= 0) {   // etek: aşağı indikçe bacaklarla birlikte sallanır
          const lat = r.clone().sub(Ph).dot(S) / (0.5 * u), L = cl(0.5 + lat * (YUMUSAK[model] ? 0.7 : W.yapis ? 2.4 : 1.1), 0, 1), d = nm === 'skirt' ? cl(-h * H / legLen, 0, 1) : 0, wl = (W.yapis || 0.75) * cl(d * (W.yapis ? 4.5 : 2.2), 0, 1), low = 0.5 * cl((d - 0.45) / 0.35, 0, 1);
          add(I.hips, w * (1 - wl)); add(I.L.up, w * wl * L * (1 - low)); add(I.R.up, w * wl * (1 - L) * (1 - low)); add(I.L.leg, w * wl * L * low); add(I.R.leg, w * wl * (1 - L) * low);
        } else { let j = 0; while (j < 3 && h > spt[j + 1]) j++; const t = cl((h - spt[j]) / Math.max(1e-3, spt[j + 1] - spt[j]), 0, 1); if (sp[j + 1] === I.neck) { add(sp[j], w * (1 - 0.35 * t)); add(I.neck, w * 0.35 * t); } else { add(sp[j], w * (1 - t)); add(sp[j + 1], w * t); } }
      } else if (model === 'zirh_obsidyen' && /^arm/.test(nm)) {   // omuzdaki dev boynuzlar: kol inince yüze yatmasın, omuzda dik dursun
        const g = cl((0.06 - ly) / 0.16, 0, 1) * 0.9; add(bone[nm], w * (1 - g)); add(I.sp2, w * g);
      } else add(bone[nm], w);
    }
    if (!tot) { drop[i] = 1; continue; }
    acc.multiplyScalar(1 / tot); na.normalize(); pos[i * 3] = acc.x; pos[i * 3 + 1] = acc.y; pos[i * 3 + 2] = acc.z; nor[i * 3] = na.x; nor[i * 3 + 1] = na.y; nor[i * 3 + 2] = na.z;
    const top = [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4); let ts = 0; for (const e of top) ts += e[1]; for (let k = 0; k < top.length; k++) { si[i * 4 + k] = top[k][0]; sw[i * 4 + k] = top[k][1] / (ts || 1); }
  }
  const ix = g0.index, out = []; for (let t = 0; t < ix.count; t += 3) { const a = ix.getX(t), b = ix.getX(t + 1), c = ix.getX(t + 2); if (!drop[a] && !drop[b] && !drop[c]) out.push(a, b, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', g0.attributes.uv); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setIndex(out); g.computeBoundingSphere();
  const res = { geo: g, mat: src.mat, glow: W.glow }; fitCache.set(key, res); return res;
}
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
// altta kalan katman (iç giysi, etek altındaki bacak): derinliği kameradan biraz uzaklaştırılır, üstteki kumaşın dışına taşan kısmı görünmez
function geriIt(mat, m) {
  const eski = mat.onBeforeCompile, ad = mat.customProgramCacheKey ? mat.customProgramCacheKey() : '';
  mat.onBeforeCompile = function (sh, rn) {
    if (eski) eski.call(this, sh, rn);
    sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
  { vec4 gp = projectionMatrix * vec4(mvPosition.xyz + normalize(mvPosition.xyz) * ${m.toFixed(3)}, 1.0); gl_Position.z = gp.z / gp.w * gl_Position.w; }`);
  };
  mat.customProgramCacheKey = () => ad + '|geri' + m;
  return mat;
}
function skinArmor(body, fit, glow) {
  const rm = fit.mat ? fit.mat.clone() : new THREE.MeshStandardMaterial({ color: '#999999' });
  rm.side = THREE.DoubleSide; if ('metalness' in rm) rm.metalness = Math.min(rm.metalness || 0, 0.3); if (rm.map && rm.emissive) { rm.emissiveMap = rm.map; rm.emissive.set('#ffffff'); rm.emissiveIntensity = glow; }
  const sm = new THREE.SkinnedMesh(fit.geo, rm);
  sm.position.copy(body.position); sm.quaternion.copy(body.quaternion); sm.scale.copy(body.scale); sm.bind(body.skeleton, body.bindMatrix);
  sm.frustumCulled = false; sm.userData.armor = true; sm.userData.shared = true; sm.renderOrder = 1; body.parent.add(sm); return sm;
}
const icMat = new THREE.MeshStandardMaterial({ color: '#23252c', roughness: 0.82, metalness: 0.15 });   // iç giysi: takımın boşluklarından görünen koyu kumaş
geriIt(icMat, 0.045);
const icMatEtek = geriIt(new THREE.MeshStandardMaterial({ color: '#23252c', roughness: 0.82, metalness: 0.15 }), 0.16);   // uzun etekli takımların bacağı
// opt.soy: karakterin kendi kıyafeti kaldırıldı (soy.js). Tam takım tek başına giyilir; eksik parçalı zırhın altına iç giysi ya da düz takımın kolları-bacakları gelir
// yalnız göğüslük olan zırhların takımı: kolluk, uyluk, baldırlık ve çizme başka bir tam zırhtan gelir, rengi göğüslüğe çevrilir (ton: derece, doy: doygunluk)
const ALT_BACAK = /^(up|leg|foot)/, ALT_KOL = /^(fore|up|leg|foot|skirt)/, ESLIK = {
  zirh_kemik: { zirh: 'zirh_kanli', parca: /^(arm|fore|up|leg|foot)/, doy: 0.12 }, zirh_paladin: { zirh: 'zirh_kizilhac', parca: ALT_KOL, ton: 212 }, zirh_altin_pul: { zirh: 'zirh_kizilhac', parca: ALT_KOL, ton: 42 },
  zirh_kizil_pul: { zirh: 'zirh_kizilhac', parca: ALT_KOL }, zirh_ejderderi: { zirh: 'zirh_kizilhac', parca: ALT_KOL, ton: 228 }, zirh_lav: { zirh: 'zirh_alev', parca: ALT_KOL }, zirh_nobetci: { zirh: 'zirh_kizilhac', parca: ALT_BACAK },
  zirh_hacli: { zirh: 'zirh_kizilhac', parca: /^(leg|foot)/, doy: 0, geri: 0.16 }, zirh_dikenli: { zirh: 'zirh_kizilhac', parca: /^(leg|foot)/, doy: 0, geri: 0.2 } };
function renkCevir(mat, ton, doy) {   // doku rengini çevirir (parlaklık aynı kalır)
  const a = ton * Math.PI / 180, c = Math.cos(a), n = Math.sin(a) / Math.sqrt(3), k = (1 - c) / 3, M = [[c + k, k - n, k + n], [k + n, c + k, k - n], [k - n, k + n, c + k]], L = [0.3, 0.59, 0.11], f = (x) => x.toFixed(4);
  const R = M.map((r) => r.map((v) => v * doy)), sut = [0, 1, 2].map((j) => [0, 1, 2].map((i) => f(R[i][j]))), fn = `mat3(${sut.flat().join(',')})`, gri = `vec3(${L.map((v) => f(v * (1 - doy))).join(',')})`;
  const uy = (v) => `{ vec3 k0 = ${v}; ${v} = max(vec3(0.0), ${fn} * k0 + vec3(dot(k0, ${gri}))); }`;
  mat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n' + uy('diffuseColor.rgb')).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + uy('totalEmissiveRadiance')); };
  mat.customProgramCacheKey = () => 'renk' + ton + '_' + doy;
}
export async function buildArmorParts(body, frameQuat, item, key, opt = {}) {
  const sk = body.skeleton; if (!sk || !item) return [];
  const mdl = (item && item.model) || key || '', srcP = armorSource(mdl);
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
  // yön iskeletin bağlanma duruşundan alınır: zırh yüklenirken karakter dönse, koşsa, ışınlansa da ters giyilmez
  const eks = (v) => { const a = [Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)], k = a.indexOf(Math.max(...a)); return a[k] > 0.9 * v.length() ? V(k === 0 ? Math.sign(v.x) : 0, k === 1 ? Math.sign(v.y) : 0, k === 2 ? Math.sign(v.z) : 0) : null; };
  const eU = eks(P(I.neck).sub(P(I.hips))), eS = eU && P(I.L.arm).sub(P(I.R.arm)).projectOnPlane(eU).normalize(), ek0 = eU && eS.lengthSq() > 0.5;   // omuz çizgisi: gövdesi dosyada çapraz duran karakterlerde de tam yön
  const U = ek0 ? eU : toMesh(V(0, 1, 0)), F = ek0 ? V().crossVectors(eS, eU).normalize() : toMesh(V(0, 0, 1)), S = V().crossVectors(U, F).normalize();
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
  let real = null;
  try {
    const src = await srcP;
    if (opt.soy) {
      const C0 = { body, Ph, Pn, U, F, S, u, H, Cm, tHW: 0.36 * u, tFront: 0.22 * u, tBack: 0.2 * u, radial, I, P, ince: 1, bilek: opt.bilek || 1 }, out = [];
      if (src && src.wear) { const w = fitWear(src, mdl, C0); out.push(skinArmor(body, w, w.glow)); }
      else if (src) { const f = fitArmor(src, mdl, { body, Ph, Pn, U, F, S, u, H, Cm, tFront: 0.24 * u, feetH: Math.min(P(I.L.foot).dot(U), P(I.R.foot).dot(U)), I, P }); out.push(skinArmor(body, f, 0.2)); }
      if (!(src && src.wear && src.wear.tam)) {
        const E = ESLIK[mdl], ek = E && await armorSource(E.zirh), segs = src && src.wear ? src.wear.segs.filter((k) => src.wear.seg[k] || (/^foot/.test(k) && src.wear.seg['leg' + k.slice(-1)])) : [], cizme = segs.includes('footL') || (E && /foot/.test(E.parca.source));
        if (ek && ek.wear) { const w = fitWear(ek, E.zirh, { ...C0, yalniz: E.parca }), m = skinArmor(body, w, w.glow); if (E.ton || E.doy !== undefined) renkCevir(m.material, E.ton || 0, E.doy === undefined ? 1 : E.doy); if (E.geri) geriIt(m.material, E.geri); out.push(m); }
        const alt = await armorSource('zirh_yildiz');   // boşluklardan görünen koyu iç giysi; zırhın kendi çizmesi varsa ayağa girmez
        if (alt && alt.wear) {
          const uzun = src && src.wear && src.wear.long, GOVDE = /^(?!up|leg|foot)/, BACAK = cizme ? /^(up|leg)/ : /^(up|leg|foot)/;   // uzun etekte bacaklar ayrı: etek kumaşının gerisinde kalır
          for (const [pr, mt] of uzun ? [[GOVDE, icMat], [BACAK, icMatEtek]] : [[cizme ? /^(?!foot)/ : null, icMat]]) { const w = fitWear(alt, 'zirh_yildiz', { ...C0, ince: 0.86, sade: 0.06, yalniz: pr }), m = skinArmor(body, w, 0.1); m.material = mt; out.push(m); }
        }
      }
      if (out.length) return out;
    }
    if (src && src.wear) { const w = fitWear(src, mdl, { body, Ph, Pn, U, F, S, u, H, Cm, tHW, tFront, tBack, radial, I, P }); return [skinArmor(body, w, w.glow)]; }   // bütün parçaları kendi modelinden: kodla çizilen kemer/kolluk/dizlik eklenmez
    if (src) real = fitArmor(src, mdl, { body, Ph: P(I.hips), Pn: P(I.neck), U, F, S, u, H, Cm, tFront, feetH: Math.min(P(I.L.foot).dot(U), P(I.R.foot).dot(U)), I, P }); } catch (e) { console.warn('Zırh modeli oturtulamadı', mdl, e); }
  const st = STYLE(key, item), main = (real && avgColor(real.mat)) ? avgColor(real.mat).multiplyScalar(1.5) : new THREE.Color(item.color || '#9aa3ad'), gold = new THREE.Color(st.gold ? '#e6bd5c' : '#cfd3da');
  const trim = st.gold ? gold : main.clone().lerp(new THREE.Color('#ffffff'), 0.55), dark = new THREE.Color('#33261a'), accent = main.clone().multiplyScalar(0.62);
  const per = new Map();   // kemik indeksi -> geometri listesi (mesh uzayı)
  const add = (bi, g, M, col) => {
    g = g.toNonIndexed(); g.applyMatrix4(M);
    const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    if (!per.has(bi)) per.set(bi, []); per.get(bi).push(g);
  };
  const addT = real ? () => {} : add, keepPaul = /kemik/.test(mdl), addP = real && !keepPaul ? () => {} : add;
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
  addT(I.sp2, ch(false), frame(U, F, C.clone(), tHW * 1.06, 0.36 * H, tFront * 1.12), main);
  addT(I.sp2, ch(true), frame(U, F, C.clone(), tHW * 1.0, 0.34 * H, tBack * 1.12), accent);
  addT(I.sp2, new THREE.OctahedronGeometry(1), frame(U, F, C.clone().addScaledVector(F, tFront * 1.1).addScaledVector(U, 0.03 * H), 0.07 * u, 0.1 * u, 0.04 * u), trim);   // göğüs amblemi
  addT(I.sp2, new THREE.BoxGeometry(1, 1, 1), frame(U, F, C.clone().addScaledVector(F, tFront * 1.1), 0.018 * u, 0.55 * H, 0.03 * u), trim);   // orta sırt çizgisi
  addT(I.sp2, ring(0.05), frame(U, F, C.clone().addScaledVector(U, 0.17 * H), tHW * 1.04, tHW * 1.04, tFront * 1.1), trim);   // göğüs üst kenar süsü
  for (let i = 0; i < 3; i++) addT(I.sp1, arc(-Math.PI * 0.62, Math.PI * 1.24), frame(U, F, at(Ph, Pn, 0.36 - i * 0.09).addScaledVector(F, 0.015 * u), tHW * 0.98, 0.082 * H, tFront * 0.95), i % 2 ? accent : main);
  // ---- zırha özel göğüslük deseni
  const VR = VARIANT((item && item.model) || key || '');
  const CF = (o = 0, h = 0) => C.clone().addScaledVector(F, tFront * 1.14 + o).addScaledVector(U, h);   // göğüs ön yüzeyi
  const BX = new THREE.BoxGeometry(1, 1, 1);
  const dirUS = (a) => U.clone().multiplyScalar(Math.cos(a)).addScaledVector(S, Math.sin(a));
  if (VR === 'star') {
    addT(I.sp2, new THREE.OctahedronGeometry(1), frame(U, F, CF(0.01 * u, 0.02 * H), 0.2 * u, 0.2 * u, 0.03 * u), trim);
    addT(I.sp2, new THREE.OctahedronGeometry(1), frame(dirUS(Math.PI / 4), F, CF(0.012 * u, 0.02 * H), 0.2 * u, 0.2 * u, 0.03 * u), gold);
    addT(I.sp2, ring(0.05), frame(U, F, CF(0, 0.02 * H), 0.17 * u, 0.17 * u, 0.17 * u), trim);
  } else if (VR === 'auric') {
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; addT(I.sp2, BX, frame(dirUS(a), F, CF(0.01 * u, 0.04 * H).addScaledVector(dirUS(a), 0.18 * u), 0.014 * u, 0.1 * u, 0.02 * u), gold); }
    addT(I.sp2, new THREE.CylinderGeometry(1, 1, 1, 14), frame(F, U, CF(0.01 * u, 0.04 * H), 0.07 * u, 0.02 * u, 0.07 * u), gold);
  } else if (VR === 'heavy') {
    for (let i = 0; i < 3; i++) addT(I.sp2, BX, frame(U, F, CF(0.005 * u, (0.12 - i * 0.12) * H), tHW * 1.5, 0.026 * H, 0.03 * u), i === 1 ? trim : dark);
    for (const sx of [-0.5, 0.5]) for (let i = 0; i < 2; i++) addT(I.sp2, new THREE.SphereGeometry(1, 6, 4), frame(U, F, CF(0.02 * u, (0.12 - i * 0.24) * H).addScaledVector(S, sx * tHW), 0.025 * u, 0.025 * u, 0.025 * u), trim);   // perçinler
  } else if (VR === 'dragon') {
    addT(I.sp2, new THREE.ConeGeometry(1, 1, 5), frame(F, U, CF(0.08 * u, 0.03 * H), 0.07 * u, 0.2 * u, 0.07 * u), trim);   // ejder burnu
    for (const sg of [-1, 1]) addT(I.sp2, new THREE.ConeGeometry(1, 1, 5), frame(U.clone().addScaledVector(S, sg * 0.9).addScaledVector(F, -0.2), F, CF(0.02 * u, 0.1 * H).addScaledVector(S, sg * 0.09 * u), 0.03 * u, 0.16 * u, 0.03 * u), gold);   // boynuzlar
    for (let i = 0; i < 3; i++) addT(I.sp2, arc(-Math.PI * 0.45, Math.PI * 0.9), frame(U, F, C.clone().addScaledVector(U, (-0.12 - i * 0.07) * H), tHW * 1.1, 0.06 * H, tFront * 1.12), i % 2 ? main : accent);   // pul sıraları
  } else if (VR === 'bone') {
    addT(I.sp2, BX, frame(U, F, CF(0.015 * u, 0.0), 0.022 * u, 0.5 * H, 0.03 * u), trim);   // göğüs kemiği
    for (let i = 0; i < 4; i++) for (const sg of [-1, 1]) addT(I.sp2, BX, frame(U.clone().addScaledVector(S, sg * 0.35), F, CF(0.012 * u, (0.15 - i * 0.1) * H).addScaledVector(S, sg * tHW * 0.45), tHW * 0.5, 0.03 * H, 0.03 * u), trim);   // kaburgalar
  } else if (VR === 'hide') {
    for (let i = 0; i < 4; i++) for (let j = -2; j <= 2; j++) addT(I.sp2, new THREE.SphereGeometry(1, 6, 4, 0, Math.PI * 2, 0, Math.PI * 0.5), frame(F, U, CF(0.005 * u, (0.15 - i * 0.1) * H).addScaledVector(S, (j + (i % 2) * 0.5) * tHW * 0.3), 0.075 * u, 0.04 * u, 0.075 * u), i % 2 ? accent : main);   // pullar
  } else if (VR === 'scale') {
    for (let i = 0; i < 4; i++) addT(I.sp2, arc(-Math.PI * 0.5, Math.PI), frame(U, F, C.clone().addScaledVector(U, (0.12 - i * 0.09) * H).addScaledVector(F, 0.012 * u * i), tHW * 1.1, 0.075 * H, tFront * 1.16), i % 2 ? accent : trim);   // üst üste binen pul bantları
  } else {   // paladin: büyük haç
    addT(I.sp2, BX, frame(U, F, CF(0.012 * u, 0.02 * H), 0.035 * u, 0.3 * H, 0.03 * u), gold);
    addT(I.sp2, BX, frame(U, F, CF(0.012 * u, 0.08 * H), 0.16 * u, 0.035 * u, 0.03 * u), gold);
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
    addP(Ix.arm, dome(0.55), frame(tilt, F, sh, rUA * 2.0, rUA * 1.3, rUA * 2.0), main);
    addP(Ix.arm, dome(0.5), frame(tilt.clone().addScaledVector(out, 0.35), F, sh.clone().addScaledVector(out, 0.05 * u).addScaledVector(U, -0.045 * u), rUA * 2.3, rUA * 1.1, rUA * 2.3), accent);
    addP(Ix.arm, ring(0.07), frame(tilt, F, sh.clone().addScaledVector(U, 0.005 * u), rUA * 2.0, rUA * 1.3, rUA * 2.0), trim);
    if (st.heavy) addP(Ix.arm, new THREE.ConeGeometry(1, 1, 6), frame(tilt.clone().addScaledVector(out, 0.7), F, sh.clone().addScaledVector(U, 0.1 * u).addScaledVector(out, 0.04 * u), 0.04 * u, 0.2 * u, 0.04 * u), trim);
    // zırha özel omuzluk şekli
    const upT = tilt.clone(), rr = rUA;
    if (VR === 'star') { for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2, d = out.clone().multiplyScalar(Math.cos(a)).addScaledVector(F, Math.sin(a)); addP(Ix.arm, new THREE.ConeGeometry(1, 1, 5), frame(d.clone().addScaledVector(U, 0.6), F, sh.clone().addScaledVector(d, rr * 1.9).addScaledVector(U, rr * 0.2), rr * 0.4, rr * 1.8, rr * 0.4), gold); } }
    else if (VR === 'auric') { for (let i = 1; i <= 3; i++) addP(Ix.arm, dome(0.4), frame(upT.clone().addScaledVector(out, 0.3 * i), F, sh.clone().addScaledVector(out, rr * (1.0 + i * 0.9)).addScaledVector(U, -rr * i * 0.8), rr * (2.2 - i * 0.3), rr * 0.5, rr * (2.2 - i * 0.3)), i % 2 ? gold : main); }
    else if (VR === 'heavy') { for (let i = 0; i < 2; i++) addP(Ix.arm, new THREE.BoxGeometry(1, 1, 1), frame(upT, F, sh.clone().addScaledVector(out, rr * (0.6 + i * 0.8)).addScaledVector(U, -rr * i * 0.5), rr * (2.4 - i * 0.2), rr * 0.4, rr * 2.4), i ? dark : trim); }
    else if (VR === 'dragon') { for (const [k, l] of [[0, 3.2], [1, 2.2]]) addP(Ix.arm, new THREE.ConeGeometry(1, 1, 5), frame(upT.clone().addScaledVector(out, 0.5 + k * 0.6), F, sh.clone().addScaledVector(U, rr * (1.2 + l * 0.35)).addScaledVector(out, rr * (0.3 + k * 1.4)), rr * 0.55, rr * l, rr * 0.55), gold); }
    else if (VR === 'bone') { for (let i = 0; i < 4; i++) addP(Ix.arm, new THREE.ConeGeometry(1, 1, 4), frame(out.clone().addScaledVector(U, 0.5), F, sh.clone().addScaledVector(out, rr * 1.7).addScaledVector(F, (i - 1.5) * rr * 0.9), rr * 0.3, rr * 2.0, rr * 0.3), trim); }
    else if (VR === 'hide') { for (let i = 0; i < 3; i++) addP(Ix.arm, new THREE.ConeGeometry(1, 1, 3), frame(F.clone().multiplyScalar(-1).addScaledVector(U, 0.5), out, sh.clone().addScaledVector(F, -rr * 1.4 - i * rr * 0.5).addScaledVector(U, rr * (0.5 - i * 0.3)), rr * 0.15, rr * 1.7, rr * 0.6), accent); }
    else if (VR === 'scale') { for (let i = 1; i <= 3; i++) addP(Ix.arm, dome(0.5), frame(upT, F, sh.clone().addScaledVector(out, rr * 0.35 * i).addScaledVector(U, -rr * 0.5 * i), rr * (2.0 - i * 0.15), rr * 0.8, rr * (2.0 - i * 0.15)), i % 2 ? trim : main); }
    else { for (let i = 0; i < 3; i++) { const a = -0.5 + i * 0.5; addP(Ix.arm, new THREE.BoxGeometry(1, 1, 1), frame(out.clone().multiplyScalar(0.8).addScaledVector(F, -a).addScaledVector(U, 0.3), F, sh.clone().addScaledVector(out, rr * 1.8).addScaledVector(F, -rr * 1.0 - i * rr * 0.4).addScaledVector(U, rr * 0.3 - i * rr * 0.3), rr * 0.7, rr * 2.4, rr * 0.08), gold); } }
    const A1 = Pf.clone().sub(Pa), L1 = A1.length();   // üst kol bandı
    addP(Ix.arm, ring(0.08), frame(A1, F, at(Pa, Pf, 0.58), rUA * 1.1, rUA * 1.1, rUA * 1.1), trim);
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
  if (real && real.geo) {
out.push(skinArmor(body, real, 0.28));
  }
  if (!real) modelMat(item.model).then((m) => { if (m) for (const o of out) if (o.isMesh && !o.isSkinnedMesh) o.material = m; });   // zırhın kendi dokusu yüklenince parçalara uygulanır
  return out;
}
