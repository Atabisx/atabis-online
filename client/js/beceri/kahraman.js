// Gök Muhafızı, İkiz Alev Lordu ve Ak Ejder becerilerinin ortak parçaları (K: ortak.js kur())
// uçan hilal: renk, kalkış anı, hız, menzil, boy, yatıklık; yan: yana kayma (m), y: yükseklik
export function hilal(K, f, face, o) {
  const { bas = 0, hiz = 16, L = 8, b = 2.4, roll = 0, renk, guc = 1, yan = 0, y = 1.05, iz = true, renk2, kesik = 0 } = o, g = new K.THREE.Group(), e = new K.THREE.Group(), dx = Math.sin(face), dz = Math.cos(face);
  const M = [[renk, 1, 1.5, 0.45], [renk2 || renk, 0.8, 2.0, 0]].map(([r, s, gg, op]) => { const m = K.mesh(K.hilalGeo(2.5, 0.6), K.yuzey(1, r, { guc: gg * (0.6 + 0.4 * guc), op, hiz: 3 }), 7); m.scale.set(b * s * 1.12, 1, b * s); m.position.y = s < 1 ? 0.03 : 0; e.add(m); return m; }); let km = null;
  if (kesik) K.fxModel('ruzgar_kesik', (Q) => { km = K.ghostMat(Q, '#7fd0ff', { gain: 1.9 }); const h = new K.THREE.Group(), m = K.mesh(Q.geo, km, 8); m.position.y = -0.92; h.rotateY(Math.PI / 2); h.rotateX(-Math.PI / 2); h.scale.setScalar(b * kesik * 2 / 1.9); h.position.y = 0.06; h.add(m); e.add(h); });   // kullanıcının rüzgâr kesiği modeli
  const x0 = f.x + dz * yan, z0 = f.z - dx * yan; g.position.set(x0, 0, z0); g.rotation.y = face; e.rotation.z = roll; e.position.y = y; g.add(e); const son = L / hiz; let p = 0;
  K.addFx(g, bas + son + 0.28, (k, dt, q) => {
    const t = q.t - bas; g.visible = t > 0; if (t <= 0) return; const u = K.c01(t / son), d = Math.min(L, t * hiz), er = K.c01((t - son) / 0.26);
    g.position.x = x0 + dx * d; g.position.z = z0 + dz * d; const s = (0.45 + 0.55 * K.cik(t / 0.16)) * (1 + 0.12 * u); e.scale.set(s, s, s * (1 + er * 0.35)); e.rotation.x = -0.25;
    for (const m of M) { m.material.uniforms.uT.value += dt; m.material.uniforms.uEr.value = er; } if (km) { km.uniforms.uT.value = t; km.uniforms.uWipe.value = 1; km.uniforms.uErase.value = er; }
    if (er < 0.3) { const c = Math.cos(roll), sn = Math.sin(roll); for (let i = 0; i < K.qn(3 * guc + 1); i++) { const a = K.rnd(-1, 1) * b, r = -Math.abs(a) * 0.35; K.emit(g.position.x + dz * a * c + dx * r, Math.max(0.1, y + a * sn), g.position.z - dx * a * c + dz * r, { vx: -dx * K.rnd(1, 5), vz: -dz * K.rnd(1, 5), vy: K.rnd(0, 2), color: K.RENK[renk][1 + i % 3], size: K.rnd(0.08, 0.24), life: K.rnd(0.25, 0.5), drag: 1.5, gravity: 2 }); }
      if (iz && d - p > 1.7) { p = d; K.yerIzi(g.position.x, g.position.z, 0.9, renk, 1.3); } }
  }, { onEnd: () => km && km.dispose() });
}
// ışıktan kılıç: eşya modelinden, boyu 1'e getirilmiş, kabzası altta (o.ad: items/ dosyası)
export function kilic(K, renk, o = {}) {
  const g = new K.THREE.Group(), q = { g, mat: null }, C = K.RENK[renk];
  K.fxModel('../items/' + (o.ad || 'isik_kilic'), (M) => { M.geo.computeBoundingBox(); const b = M.geo.boundingBox, h = b.max.y - b.min.y || 1; q.mat = K.ghostMat(M, C[2], { gain: o.guc || 1.7, shade: 0.35, tint: C[2], tintK: o.tk == null ? 0.55 : o.tk, h }); const m = K.mesh(M.geo, q.mat, 6); m.scale.setScalar(1 / h); m.position.set(-(b.min.x + b.max.x) / 2 / h, -b.min.y / h, -(b.min.z + b.max.z) / 2 / h); g.add(m); });
  return q;
}
// gökten inen kılıç: inis anında yere saplanır, son anında silinir
export function kilicIner(K, x, z, h, inis, son, renk, o = {}) {
  const q = kilic(K, renk, o), g = new K.THREE.Group(), Y = o.Y || 13; q.g.rotation.set(Math.PI + (o.eg || 0), K.rnd(0, 6), 0); q.g.scale.setScalar(h); g.add(q.g); g.position.set(x, 0, z); let hit = false; const bek = o.bekle || 0;   // bekle: gökte asılı durduğu süre
  K.addFx(g, son + 0.45, (k, dt, e) => {
    const t = e.t, u = K.c01((t - inis + 0.2) / 0.2), sh = hit ? Math.exp(-(t - inis) * 9) * 0.05 * Math.sin(t * 70) : 0, dog = K.cik((t - (inis - 0.2 - bek)) / 0.35); g.visible = t > inis - 0.2 - bek; q.g.position.y = h * 0.92 + Y * (1 - u * u); q.g.rotation.z = sh; if (u < 1) q.g.rotation.y += dt * 1.5; q.g.scale.setScalar(h * Math.max(0.01, dog));
    if (q.mat) { const m = q.mat.uniforms; m.uT.value = t; m.uGain.value = (o.guc || 1.5) + 2.2 * (hit ? Math.exp(-(t - inis) * 6) : 0); m.uErase.value = K.c01((t - son) / 0.42); }
    if (u > 0 && u < 1) for (let i = 0; i < K.qn(3); i++) K.emit(x, q.g.position.y - h * 0.5, z, { vy: 2, color: K.RENK[renk][1 + i % 3], size: K.rnd(0.16, 0.36), life: 0.3, drag: 1 });
    if (u >= 1 && !hit) { hit = true; K.halka(x, z, h * 0.9, renk, 0.45); K.yerIzi(x, z, h * 0.42, renk, 2.2); K.parcalar(x, z, 5, { hiz: 5, yuk: 5, boy: 0.14 }); K.dumanHalka(x, z, 0.3, 4, { renk: K.RENK[renk][0], hiz: 3 }); K.flash(x, 1, z, K.RENK[renk][2], 60, 0.3); if (o.her) o.her(); }
  }, { onEnd: () => q.mat && q.mat.dispose() });
}
// yerde ve havada uzayan ince kesik çizgisi (Gök Adımı)
export function cizgi(K, a, b, t0, son, renk, y = 1.1) {
  const { THREE } = K, dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz), g = new THREE.Group(), C = K.RENK[renk], M = []; g.position.set(a.x, 0, a.z); g.rotation.y = Math.atan2(dx, dz);
  for (const [w, c, o2, dik] of [[0.5, C[2], 0.55, 1], [0.16, C[3], 1, 1], [0.7, C[1], 0.5, 0], [0.16, C[3], 0.9, 0]]) { const q = new THREE.PlaneGeometry(w, 1); q.rotateX(-Math.PI / 2); q.translate(0, 0, 0.5); if (dik) q.rotateZ(Math.PI / 2); const m = new THREE.Mesh(q, new THREE.MeshBasicMaterial({ color: c, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, opacity: o2 })); m.position.y = dik ? y : 0.12; m.userData.o = o2; m.renderOrder = 7; m.frustumCulled = false; g.add(m); M.push(m); }
  K.addFx(g, son + 0.3, (k, dt, e) => { const u = K.c01((e.t - t0) / 0.1), d = K.c01((e.t - son) / 0.25); g.visible = u > 0; g.scale.set(1 + 1.6 * Math.exp(-Math.max(0, e.t - t0) * 11) + 2.4 * d, 1, Math.max(0.01, L * u)); for (const m of M) m.material.opacity = m.userData.o * (1 - d) * (0.55 + 0.45 * Math.exp(-Math.max(0, e.t - t0) * 4)); if (u > 0 && u < 1) for (let j = 0; j < 4; j++) K.emit(a.x + dx * u, y, a.z + dz * u, { vx: K.rnd(-2, 2), vz: K.rnd(-2, 2), vy: K.rnd(-1, 3), color: C[1 + j % 3], size: K.rnd(0.1, 0.26), life: 0.4, drag: 2 }); });
}
// kıvrılan ejder: konum(s, o) yolu verir (s: metre, baştan geriye); bas(t): başın yol üstündeki yeri; dolu(t), er(t): belirme ve silinme
export function ejder(K, renk, o) {
  const NS = 44, NR = 12, { konum, bas, dolu, er, sure, BOY = 8.5, kal = 0.56, kafaBoy = 2.2, yele: yr = renk } = o, { THREE, V3 } = K;
  const mg = K.kati(1, renk, { govde: true, guc: 1.3 }), geo = K.serit(NR, NS, () => [0, 0, 0]), g = new THREE.Group(), kafa = new THREE.Group(), P = geo.attributes.position, N = geo.attributes.normal; g.add(K.mesh(geo, mg, 5), kafa); let mk = null;
  K.fxModel('ejder_basi', (M) => { mk = K.kati(1, renk, { vc: true, guc: 1.4, side: THREE.DoubleSide }); const m = K.mesh(M.geo, mk, 6); m.position.set(0, -0.62, 0.42); kafa.add(m); });
  const yele = K.mesh(K.serit(NS, 2, () => [0, 0, 0]), K.yuzey(2, yr, { k: 0.95, sx: 16, sy: 1.5, hiz: 2.4, op: 0.2, guc: 1.3 }), 7), YP = yele.geometry.attributes.position; g.add(yele);
  const a = new V3(), b = new V3(), t3 = new V3(), sg = new V3(), yk = new V3(0, 1, 0), up = new V3();
  K.addFx(g, sure, (k, dt, e) => {
    const t = e.t, dl = dolu(t), E = er(t), s0 = bas(t), oy = g.parent ? g.parent.position.y : 0; g.visible = dl > 0.01 && E < 1; if (!g.visible) return;
    for (let j = 0; j <= NS; j++) {
      const v = j / NS, s = s0 - v * BOY * (0.35 + 0.65 * dl); konum(s, a, t); konum(s + 0.12, b, t); t3.subVectors(b, a).normalize(); sg.crossVectors(yk, t3); if (sg.lengthSq() < 1e-4) sg.set(1, 0, 0); sg.normalize(); up.crossVectors(t3, sg); const y0 = K.yer(a.x, a.z) - oy, r = kal * dl * (v < 0.08 ? 0.82 + v * 2.2 : Math.pow(1 - (v - 0.08) / 0.92, 0.75)) + 0.012;
      for (let i = 0; i <= NR; i++) { const q = i / NR * 6.283, c = Math.sin(q), h = Math.cos(q), sv = h > 0.92 ? 1.22 : 1, ix = j * (NR + 1) + i; P.setXYZ(ix, a.x + (sg.x * c + up.x * h * sv) * r, a.y + y0 + (sg.y * c + up.y * h * sv) * r, a.z + (sg.z * c + up.z * h * sv) * r); N.setXYZ(ix, sg.x * c + up.x * h, sg.y * c + up.y * h, sg.z * c + up.z * h); }
      for (let w = 0; w <= 2; w++) { const hh = r * 0.8 + w * 0.5 * r * (1.9 + 0.4 * Math.sin(v * 30 - t * 14)), g2 = w * 0.18; YP.setXYZ(w * (NS + 1) + j, a.x + up.x * hh - t3.x * g2, a.y + y0 + up.y * hh, a.z + up.z * hh - t3.z * g2); }
      if (j === 0) { kafa.position.set(a.x, a.y + y0, a.z); kafa.rotation.set(-Math.asin(Math.max(-1, Math.min(1, t3.y))) * 0.9 + 0.05 * Math.sin(t * 13), Math.atan2(t3.x, t3.z), Math.sin(t * 6) * 0.1, 'YXZ'); kafa.scale.setScalar(kafaBoy * Math.max(0.01, dl)); if (o.her) o.her(t, a, t3, dt); }
      if (E < 0.4 && Math.random() < 0.16 * K.kalite()) K.emit(a.x + K.rnd(-r, r), a.y + K.rnd(0, r * 2), a.z + K.rnd(-r, r), { vx: K.rnd(-1, 1), vy: K.rnd(-0.5, 1.6), vz: K.rnd(-1, 1), color: K.RENK[renk][1 + j % 3], size: K.rnd(0.08, 0.24), life: K.rnd(0.3, 0.7), drag: 1.2 });
    }
    P.needsUpdate = N.needsUpdate = YP.needsUpdate = true; for (const m of [mg, mk]) if (m) { m.uniforms.uT.value = t; m.uniforms.uEr.value = E; } yele.material.uniforms.uT.value += dt; yele.material.uniforms.uEr.value = E;
  });
}
// yerden fışkıran buz kristalleri: nokta listesi [{x, z, b, a, eg, t}]; t1 anında kırılır
export function kristaller(K, renk, L, t1) {
  if (!L.length) return; const { THREE } = K, mat = K.kati(0, renk, { guc: 1.05 }), m = new THREE.InstancedMesh(K.kristalGeo(), mat, L.length), g = new THREE.Group(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e0 = new THREE.Euler(), p = new K.V3(), s = new K.V3(); m.frustumCulled = false; m.renderOrder = 3; g.add(m); g.position.set(L[0].x, 0, L[0].z); const X = L[0].x, Z = L[0].z, d0 = L.map(() => K.rnd(0, 6)); let kir = false;
  K.addFx(g, t1 + 0.1, (k, dt, e) => { const ti = K.c01((e.t - t1 + 0.22) / 0.22); g.visible = e.t < t1;
    L.forEach((c, i) => { const u = K.c01((e.t - c.t) / 0.16), b = e.t < c.t ? 0.001 : c.b * (u < 1 ? 1.18 * K.cik(u, 2) : 1 + 0.18 * Math.exp(-(e.t - c.t - 0.16) * 14)); e0.set(c.eg * Math.cos(c.a), d0[i], -c.eg * Math.sin(c.a), 'XZY'); q.setFromEuler(e0); m.setMatrixAt(i, M.compose(p.set(c.x - X + ti * K.rnd(-0.03, 0.03), -0.06, c.z - Z + ti * K.rnd(-0.03, 0.03)), q, s.set(b * 0.85, Math.max(0.001, b), b * 0.85))); });
    m.instanceMatrix.needsUpdate = true; mat.uniforms.uGuc.value = 1.05 + 1.1 * ti; if (e.t >= t1 && !kir) { kir = true; const ad = Math.min(4, L.length); for (let i = 0; i < ad; i++) { const c = L[Math.floor(i * L.length / ad)]; K.parcalar(c.x, c.z, K.LOW ? 6 : 11, { tur: 'buz', renk, hiz: 6, yuk: 7, boy: 0.24, r: 1.4, h: 1.3, sure: 1.2 }); } } }, { onEnd: () => m.dispose() });
}
export const cevre = (C, n, r, a0 = 0) => Array.from({ length: n }, (_, i) => { const a = a0 + i / n * 6.283; return { x: C.x + Math.sin(a) * r, z: C.z + Math.cos(a) * r, a }; });
export const ileri = (f, face, d) => ({ x: f.x + Math.sin(face) * d, z: f.z + Math.cos(face) * d });
export const vur = (K, T, renk, o) => { for (const t of T) K.carp(t, renk, o); };
// büyük bitiş: iz, halka, duvar, taş, duman, ışık
export function patla(K, C, R, renk, g = 1) {
  K.yerIzi(C.x, C.z, R * 0.95, renk, 3, { guc: 1.7 }); K.halka(C.x, C.z, R * 1.3, renk, 0.55, { guc: 1.5 }); K.dalgaDuvar(C.x, C.z, R * 1.1, 1.4 + 1.2 * g, renk, 0.65, { op: 0.4 }); K.parcalar(C.x, C.z, 14 + 12 * g, { renk, hiz: 8, yuk: 9, boy: 0.22, r: 1.2 }); K.dumanHalka(C.x, C.z, 1.1, 10 + 8 * g, { renk: K.RENK[renk][0], hiz: 8, a: 0.45 });
  K.flash(C.x, 2, C.z, K.RENK[renk][2], 150 + 130 * g, 0.55); K.shakeCam(0.45 + 0.45 * g, 0.28 + 0.2 * g, C.x, C.z); for (let i = 0; i < K.qn(26 + 26 * g); i++) { const a = Math.random() * 6.283, s = K.rnd(3, 12); K.emit(C.x, 0.6, C.z, { vx: Math.sin(a) * s, vy: K.rnd(2, 11), vz: Math.cos(a) * s, color: K.RENK[renk][1 + i % 3], size: K.rnd(0.1, 0.3), life: K.rnd(0.5, 1.1), drag: 1.3, gravity: 6 }); }
}
// kullanıcının efekt modelleri (models/fx): boyu 1'e getirilir, tabanı yerde. o.n: aynı modelden kaç tane, yarım tur içinde çapraz dizilir
export function efektModel(K, ad, rim, o = {}) {
  const q = { g: new K.THREE.Group(), L: [], mat: null, n: o.n || 1 };
  K.fxModel(ad, (M) => { if (!M.geo.boundingBox) M.geo.computeBoundingBox(); const b = M.geo.boundingBox, h = b.max.y - b.min.y; q.mat = K.ghostMat(M, rim, { gain: o.guc || 1.3, tint: o.tint, tintK: o.tk, h: b.max.y }); for (let i = 0; i < q.n; i++) { const d = new K.THREE.Group(), m = K.mesh(M.geo, q.mat, o.sira || 6); m.scale.setScalar(1 / h); m.position.y = -b.min.y / h; d.rotation.y = i / q.n * Math.PI; d.add(m); q.g.add(d); q.L.push(d); } });
  return q;
}
const mor = ['#8a2be2', '#d98aff', '#ffffff'];
// Mor Şimşek (Violet Lightning Convergence): gökten iner, titreyerek yanar, uçlarından söner
export function morSimsek(K, x, z, h, t0, son, o = {}) {
  const q = efektModel(K, 'mor_simsek', '#a040ff', { n: K.LOW ? 1 : o.n || 2, guc: 1.35 }), a = K.rnd(0, 3); let hit = false; q.g.position.set(x, 0, z);
  K.addFx(q.g, son + 0.45, (k, dt, e) => {
    const t = e.t - t0; q.g.visible = t > 0; if (t <= 0) return; const er = K.c01((e.t - son) / 0.42), f = 1 + 0.035 * Math.sin(t * 83) * (1 - er); q.g.scale.set(h * (o.en || 1) * f * (1 + 0.5 * Math.exp(-t * 14)), h, h * (o.en || 1) * f); q.g.rotation.y = a + Math.floor(t * 11) * 0.5;   // kare kare yön değiştirir: şimşek gibi titrer
    if (q.mat) { const m = q.mat.uniforms; m.uT.value = t * 2; m.uWipe.value = K.c01(t / 0.1); m.uErase.value = er; m.uGain.value = 1.0 + 2.4 * Math.exp(-t * 9) + 0.35 * Math.sin(t * 47) * (1 - er); }
    if (!hit && t > 0.08) { hit = true; K.flash(x, 2, z, '#c070ff', 90 + h * 8, 0.35); for (let i = 0; i < K.qn(12 + h * 2); i++) { const w = Math.random() * 6.283, s = K.rnd(2, 9); K.emit(x, 0.3, z, { vx: Math.sin(w) * s, vz: Math.cos(w) * s, vy: K.rnd(1, 8), color: mor[i % 3], size: K.rnd(0.08, 0.24), life: K.rnd(0.3, 0.7), drag: 1.6, gravity: 7 }); } }
  }, { onEnd: () => q.mat && q.mat.dispose() });
}
// Mor Girdap (Purple Lightning Vortex): şimşekten kapı; merkezin çevresinde döner
export function morGirdap(K, c, r, h, t0, son, o = {}) {
  const N = o.n || 3, g = new K.THREE.Group(), L = []; for (let i = 0; i < N; i++) { const q = efektModel(K, 'mor_girdap', '#8a30ff', { guc: 1.35 }), d = new K.THREE.Group(); d.add(q.g); d.userData.a = i / N * 6.283; g.add(d); L.push([d, q]); }
  K.addFx(g, son + 0.45, (k, dt, e) => {
    const t = e.t - t0, p = o.takip || c; g.visible = t > 0; if (t <= 0) return; g.position.set(p.x, 0, p.z); const er = K.c01((e.t - son) / 0.42), br = K.cik(t / 0.3);
    for (const [d, q] of L) { const a = d.userData.a + t * (o.w || 2.6), R = r * (0.5 + 0.5 * br) * (1 + 0.25 * er); d.position.set(Math.sin(a) * R, 0, Math.cos(a) * R); d.rotation.y = a; const f = h * (0.96 + 0.05 * Math.sin(t * 61 + d.userData.a)); q.g.scale.set(f * 1.05, f * Math.max(0.01, br), f); if (q.mat) { const m = q.mat.uniforms; m.uT.value = t * 2; m.uWipe.value = 1; m.uErase.value = er; m.uGain.value = 1.3 + 0.5 * Math.sin(t * 39 + d.userData.a * 2); } }
  }, { onEnd: () => L.forEach(([, q]) => q.mat && q.mat.dispose()) });
}
// Alev Sarmalı (Fire Spiral): gövdenin ya da hortumun çevresinde dönen alev halkaları
export function alevSarmali(K, c, r, h, t0, son, o = {}) {
  const g = new K.THREE.Group(), L = [[1, 1, 7], [0.72, 1.06, -9]].slice(0, K.LOW ? 1 : 2).map(([s, y, w], i) => { const q = efektModel(K, 'alev_sarmal', i ? '#ff2a18' : '#ff7a14', { guc: 0.95, tint: i ? '#ff1c0a' : '#ff6a0c', tk: 0.9 }); g.add(q.g); return { q, s, y, w }; });
  K.addFx(g, son + 0.4, (k, dt, e) => {
    const t = e.t - t0, p = o.takip || c; g.visible = t > 0; if (t <= 0) return; g.position.set(p.x, o.y || 0.05, p.z); const br = K.cik(t / 0.35), er = K.c01((e.t - son) / 0.38), R = r * (o.buyu ? 0.55 + 0.45 * K.c01((e.t - t0) / (son - t0)) : 1) * br * (1 + 0.5 * er) / 0.305;   // modelin yarıçapı boyunun 0,305'i
    for (const { q, s, y, w } of L) { q.g.rotation.y += dt * w; q.g.scale.set(R * s, h * y * br * (1 + 0.3 * er), R * s); if (q.mat) { const m = q.mat.uniforms; m.uT.value = t * 2; m.uWipe.value = K.c01(t / 0.3); m.uErase.value = er; m.uGain.value = 1.0 + 0.25 * Math.sin(t * 23 + s * 9); } }
  }, { onEnd: () => L.forEach(({ q }) => q.mat && q.mat.dispose()) });
}
// halka boyunca sırayla kalkıp inen kaya levhaları (Deprem Darbesi)
export function kayaDalga(K, P, R, t0, renk) {
  const { THREE } = K, n = K.qn(K.LOW ? 24 : 42), mat = K.kati(2, renk === 'toprak' ? renk : 'toprak', { guc: 1.0 }), m = new THREE.InstancedMesh(K.kayaGeo(), mat, n), g = new THREE.Group(), L = [], M = new THREE.Matrix4(), q = new THREE.Quaternion(), e0 = new THREE.Euler(), p = new K.V3(), s = new K.V3(); m.frustumCulled = false; m.renderOrder = 3; g.add(m); g.position.set(P.x, 0, P.z);
  for (let i = 0; i < n; i++) { const w = (i + 0.5) / n, r = 1.0 + Math.max(0.5, R - 1.2) * Math.pow(w, 0.6), a = i * 2.39996; L.push({ x: Math.sin(a) * r, z: Math.cos(a) * r, a, t: t0 + r * 0.07, b: K.rnd(0.35, 0.8) * (1.25 - 0.5 * w), y: Math.random() * 6 }); }
  K.addFx(g, t0 + 1.9, (k, dt, e) => { g.visible = e.t > t0; if (!g.visible) return; mat.uniforms.uEr.value = 0;
    L.forEach((c, i) => { const u = e.t - c.t, h = u < 0 ? 0 : K.cik(u / 0.13, 2) * (1 - K.yum((u - 0.7) / 0.65)); e0.set(0.75 * Math.cos(c.a), c.y, -0.75 * Math.sin(c.a), 'XZY'); q.setFromEuler(e0); m.setMatrixAt(i, M.compose(p.set(c.x, c.b * (1.15 * h - 0.85), c.z), q, s.set(c.b * 0.75, h > 0 ? c.b * 1.5 : 0.001, c.b * 0.55))); }); m.instanceMatrix.needsUpdate = true; }, { onEnd: () => m.dispose() });
}
const isikDoku = (THREE) => { if (isikDoku.t) return isikDoku.t; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(0.3, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return (isikDoku.t = new THREE.CanvasTexture(c)); };
// Alev Kılıcı: güçlendirme sürdükçe kılıç yanar. Silah değişirse yeni silaha geçer; yeniden basılırsa eskisi söner
export function kilicIsik(K, p, sure, gec = 0) {
  const { THREE } = K, no = p.isikNo = (p.isikNo || 0) + 1; let w = null, ek = [], mats = []; const v = new K.V3();
  const sok = () => { for (const o of ek) { o.removeFromParent(); if (o.userData.oz) o.geometry.dispose(); } for (const m of mats) m.dispose(); ek = []; mats = []; w = null; };
  const tak = () => {
    w = p.wMesh; const L = []; w.updateWorldMatrix(true, true); w.traverse((o) => { if (o.isMesh && !o.userData.shell) L.push(o); });
    for (const o of L) for (const [b, c, a] of [[1.05, '#ffd080', 1.0], [1.18, '#ff5a10', 0.55]]) { const m = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide }), s = new THREE.Mesh(o.geometry, m); m.userData.a = a; s.userData.shell = true; s.scale.setScalar(b); s.renderOrder = 6; s.frustumCulled = false; o.add(s); ek.push(s); mats.push(m); }   // silahın biçiminde parlak kabuk
    for (let i = 0; i < 3; i++) { const geo = new THREE.PlaneGeometry(0.5, 1.25, 4, 12), m = K.yuzey(2, 'ates', { k: 0.5, sx: 3, sy: 1.6, hiz: 2.6, op: 0.1, guc: 1.6 }), s = new THREE.Mesh(geo, m), A = geo.attributes.position, U = geo.attributes.uv; for (let q = 0; q < A.count; q++) { const x = A.getX(q) / 0.25, y = U.getY(q); A.setX(q, x * 0.24 * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, y * 0.85 + 0.12)))); } s.position.y = 0.74; s.rotation.y = i * Math.PI / 3; s.userData.shell = s.userData.oz = true; s.renderOrder = 7; s.frustumCulled = false; w.add(s); ek.push(s); mats.push(m); }
    { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: isikDoku(THREE), color: '#ff8a2a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); s.material.userData.a = 0.6; s.position.y = 0.72; s.scale.set(1.5, 1.5, 1); s.userData.shell = true; s.renderOrder = 6; w.add(s); ek.push(s); mats.push(s.material); }   // namluyu saran ışık perdesi
  };
  K.addFx(null, sure, (k, dt, e) => {
    if (p.isikNo !== no) { if (w) sok(); return; } if (e.t < gec) return; if (p.wMesh !== w) { if (w) sok(); if (p.wMesh && p.wMesh.parent) tak(); } if (!w) return;
    const g = K.c01((e.t - gec) / 0.4) * K.c01((sure - e.t) / 1.2), n = 1 + 0.16 * Math.sin(e.t * 5) + 0.08 * Math.sin(e.t * 23) + 1.1 * Math.exp(-(e.t - gec) * 2.2);
    for (const m of mats) { if (m.uniforms) { m.uniforms.uT.value += dt; m.uniforms.uA.value = 0.75 * g * n; } else m.opacity = m.userData.a * g * n; }
    if (Math.random() < dt * 46 * K.kalite() * g) { w.updateWorldMatrix(true, false); v.set(K.rnd(-0.05, 0.05), K.rnd(0.25, 1.15), 0); w.localToWorld(v); K.emit(v.x, v.y - K.yer(v.x, v.z), v.z, { vx: K.rnd(-0.3, 0.3), vy: K.rnd(0.5, 1.5), vz: K.rnd(-0.3, 0.3), color: K.RENK.ates[1 + (Math.random() * 3 | 0)], size: K.rnd(0.07, 0.2), life: K.rnd(0.3, 0.6), drag: 1.5 }); }
  }, { onEnd: sok });
}
