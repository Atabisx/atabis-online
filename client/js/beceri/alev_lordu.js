// İKİZ ALEV LORDU: a_ikiz (İkiz Alev), a_cark (Alev Çarkı), a_girdap (Cehennem Girdabı), a_tutulma (İkiz Tutulma). Zamanlar shared/skills.json hits/bas ile aynı.
import { ara, tut, hamle, comel } from './ortak.js';
import { alevSarmali, hilal, cevre, ileri, vur, patla } from './kahraman.js';
const A1 = 'ates', A2 = 'kara';
const kor = (K, x, y, z, n, o = {}) => { for (let i = 0; i < K.qn(n); i++) K.emit(x + K.rnd(-0.3, 0.3), y + K.rnd(-0.3, 0.3), z + K.rnd(-0.3, 0.3), { vx: K.rnd(-1.5, 1.5), vy: K.rnd(0.5, 3.5), vz: K.rnd(-1.5, 1.5), color: K.RENK[i % 3 ? A1 : A2][1 + i % 3], size: K.rnd(0.12, 0.36), life: K.rnd(0.3, 0.7), drag: 1.2, gravity: -2, ...o }); };
// elde yanan alev: kılıçsız sol elin konumu izlenir
function elAlevi(K, caster, t0, t1) { const b = caster && caster.bones && caster.bones.foreL; if (!b) return; const v = new K.V3(); K.addFx(null, t1, (k, dt, e) => { if (e.t < t0) return; b.updateWorldMatrix(true, false); v.set(0, 0.28, 0); b.localToWorld(v); const y = v.y - K.yer(v.x, v.z); kor(K, v.x, y, v.z, 4, { vx: 0, vz: 0 }); }); }

const ikiz = {
  key: 'a_ikiz', sure: 1.55,
  hareket: (t) => ({ yaw: 0, y: 0.3 * tut(t, 0.08, 0.36, 0.48, 0.58) - 0.16 * tut(t, 0.54, 0.64, 1.05, 1.45), pitch: 0, fwd: -0.3 * tut(t, 0.05, 0.35, 0.46, 0.56) + 0.6 * tut(t, 0.5, 0.62, 1.05, 1.5) }),
  poz(t, r) {
    const c = tut(t, 0.02, 0.32, 0.44, 0.54), i = tut(t, 0.46, 0.58, 1.05, 1.45), ti = i * 0.04 * Math.sin(t * 55);
    r('arm', 'f', -1.3 * c + 0.15 * i); r('armL', 'f', 1.3 * c - 0.2 * i); r('arm', 'r', -0.5 * c + 1.5 * i + ti); r('armL', 'r', -0.5 * c + 1.5 * i - ti); r('fore', 'r', 0.5 * c); r('foreL', 'r', 0.5 * c); r('spine', 'r', 0.25 * c - 0.38 * i); r('neck', 'r', 0.1 * c + 0.28 * i); hamle(r, i);
  },
  efekt(S, K) {   // kızıl ve kara alev birbirine dolanarak ilerler, yolun sonunda birleşip patlar
    const { f, face, follow, T, sk, caster } = S, { bas, hiz } = sk, L = sk.range, son = L / hiz, dx = Math.sin(face), dz = Math.cos(face), { THREE, V3 } = K, N = 34, UZ = 4.6;
    elAlevi(K, caster, 0.05, 0.55); K.charge(follow, null, '#ff5a2a', 0.35, K.qn(20)); K.screenDim(0.25, 1100, '#140403');
    const yol = (s, j, o) => { const w = K.c01(s / 2) * (1 - 0.85 * K.c01((s - L + 2) / 2)), a = s * 1.15 + j * Math.PI; return o.set(f.x + dx * (0.7 + s) + dz * Math.cos(a) * 1.15 * w, 1.25 + Math.sin(a) * 0.85 * w, f.z + dz * (0.7 + s) - dx * Math.cos(a) * 1.15 * w); };
    [A1, A2].forEach((rk, j) => {
      const g = new THREE.Group(), bas1 = new V3(), P = [0, 1].map((q) => { const m = K.mesh(K.serit(N, 2, () => [0, 0, 0]), K.yuzey(2, rk, { k: 0.9, sx: 9, sy: 1.6, hiz: 2.8, op: j ? 0.75 : 0.3, guc: j ? 1.5 : 1.35 }), 7); g.add(m); return m; }), top = K.mesh(K.kure(), K.yuzey(5, rk, { sx: 7, sy: 4, hiz: 2, op: j ? 0.8 : 0.4, guc: 1.3 }), 8); g.add(top); let iz = 0;
      K.addFx(g, bas + son + 0.45, (k, dt, e) => {
        const t = e.t - bas; g.visible = t > 0; if (t <= 0) return; const s0 = Math.min(L, t * hiz), er = K.c01((t - son) / 0.4), oy = g.parent ? g.parent.position.y : 0;
        P.forEach((m, q) => { const A = m.geometry.attributes.position; for (let i = 0; i <= N; i++) { const v = i / N, s = Math.max(0, s0 - v * UZ); yol(s, j, bas1); const r = 0.62 * Math.pow(1 - v, 0.6) * (0.8 + 0.2 * Math.sin(v * 22 - t * 24)), y0 = K.yer(bas1.x, bas1.z) - oy; for (let w = 0; w <= 2; w++) { const d = (w - 1) * r; A.setXYZ(w * (N + 1) + i, bas1.x + (q ? dz * d : 0), bas1.y + y0 + (q ? 0 : d), bas1.z - (q ? dx * d : 0)); } } A.needsUpdate = true; m.material.uniforms.uT.value += dt; m.material.uniforms.uEr.value = er; });
        yol(s0, j, bas1); top.position.set(bas1.x, bas1.y + K.yer(bas1.x, bas1.z) - oy, bas1.z); top.scale.setScalar(0.5 * (1 + 0.15 * Math.sin(t * 40)) * (1 - er) + 0.01); top.material.uniforms.uT.value += dt;
        if (er < 0.1) { kor(K, bas1.x, bas1.y, bas1.z, 5, { vx: -dx * 3, vz: -dz * 3 }); if (s0 - iz > 1.5) { iz = s0; K.yerIzi(bas1.x, bas1.z, 1.0, rk, 2); if (j) K.duman(bas1.x, 0.4, bas1.z, { renk: '#1a0a0a', vy: 1.3, boy: 0.7, a: 0.45 }); } }
      });
    });
    K.later(() => { K.shakeCam(0.35, 0.22, f.x, f.z); K.halka(f.x, f.z, 2.6, A1, 0.45); K.flash(f.x + dx, 1.4, f.z + dz, '#ff7a14', 120, 0.35); }, bas * 1000);
    for (const t of T) { const p = t.canli || t, d = (p.x - f.x) * dx + (p.z - f.z) * dz; K.later(() => { K.carp(t, A1, { yon: face, boy: 1.4 }); K.sutun(p.x, p.z, 0.7, 3.2, A2, 0.55, { cik: 0.08 }); }, (bas + Math.max(0, d - 0.9) / hiz) * 1000); }
    K.later(() => { const C = ileri(f, face, L); patla(K, C, 3.6, A1, 0.5); K.sutun(C.x, C.z, 1.3, 6.5, A1, 0.8, { cik: 0.09 }); K.sutun(C.x, C.z, 0.8, 7.5, A2, 0.9, { cik: 0.12 }); }, (bas + son) * 1000);
  },
  ses({ tone, noise, boom }) { noise({ dur: 0.5, vol: 0.2, f0: 300, f1: 1800, q: 1 }); noise({ t: 0.55, dur: 1.0, vol: 0.4, f0: 1400, f1: 420, q: 0.8 }); tone({ type: 'sawtooth', f0: 120, f1: 60, t: 0.55, dur: 0.9, vol: 0.18, filter: 620 }); boom(0.58, 90, 0.4); boom(1.4, 70, 0.7); noise({ t: 1.4, dur: 0.9, vol: 0.34, type: 'lowpass', f0: 2400, f1: 160, q: 0.8 }); },
};

const cark = {
  key: 'a_cark', sure: 2.1,
  hareket: (t) => ({ yaw: 18.85 * ara(t, 0.1, 1.68), y: 0.45 * tut(t, 0.12, 0.5, 1.4, 1.62) - 0.18 * tut(t, 1.62, 1.72, 1.85, 2.08), pitch: 0, fwd: 0 }),
  poz(t, r) { const a = tut(t, 0.06, 0.3, 1.45, 1.62), b = tut(t, 1.56, 1.7, 1.85, 2.08), w = Math.sin(t * 5); r('arm', 'f', -1.5 * a - 0.7 * b); r('armL', 'f', 1.5 * a + 0.7 * b); r('arm', 'r', 0.35 * a * w + 0.5 * b); r('armL', 'r', -0.35 * a * w + 0.5 * b); r('spine', 'r', 0.12 * a - 0.35 * b); r('neck', 'r', 0.15 * b); comel(r, 0.7 * b); },
  efekt(S, K) {   // iki alev kolu karakterle döner; her vuruşta ateş çemberi genişler
    const { f, face, follow, T, sk, caster } = S, { THREE } = K, R = sk.radius, H = sk.hits.map((h) => h[0]), SON = H[3], g = new THREE.Group(), kol = []; g.position.set(f.x, 0, f.z);
    alevSarmali(K, f, R * 0.42, 3.4, 0.12, SON, { takip: follow, buyu: true });
    K.silahIzi(caster, A1, 0.1, 1.65, { omur: 0.3, guc: 1.6 }); elAlevi(K, caster, 0.05, 1.6); K.charge(follow, null, '#ff7a14', 0.3, K.qn(18));
    const kg = K.paylasGeo('alevkol', () => K.serit(40, 3, (u, v) => { const r = 0.2 + 0.8 * (1 - u * 0.45), a = -u * 2.2; return [Math.sin(a) * r, (v - 0.5) * 0.34 * (1 - u * 0.7), Math.cos(a) * r]; }));
    [[A1, 0, 1, 1.0], [A2, Math.PI, 1, 1.25], [A1, 1.6, 0.66, 0.6], [A2, 4.7, 0.66, 1.6]].forEach(([rk, a, s, y]) => { const m = K.mesh(kg, K.yuzey(2, rk, { k: 0.95, sx: 10, sy: 1.4, hiz: 2.6, op: rk === A2 ? 0.7 : 0.3, guc: 1.4 }), 7); m.userData = { a, s, y }; g.add(m); kol.push(m); });
    const tay = K.mesh(K.silindir(), K.yuzey(0, A1, { k: 1.5, sx: 16, sy: 1.2, hiz: 1.8, op: 0.3, guc: 1.1 }), 5); g.add(tay);
    K.addFx(g, SON + 0.5, (k, dt, e) => { const t = e.t, c = follow || f, u = K.cik((t - 0.15) / 0.4), er = K.c01((t - SON) / 0.4), r = R * (0.5 + 0.35 * K.c01(t / SON)) * u * (1 + 0.5 * er); g.position.set(c.x, 0, c.z); g.visible = t > 0.15; for (const m of kol) { const d = m.userData; m.rotation.y = face + d.a + t * 9.5; m.position.y = d.y + 0.15 * Math.sin(t * 7 + d.a); m.scale.set(r * d.s, 2.6, r * d.s); m.material.uniforms.uT.value += dt; m.material.uniforms.uEr.value = er; } tay.scale.set(r, 1.5, r); tay.material.uniforms.uT.value += dt; tay.material.uniforms.uA.value = 0.75 * (1 - er); tay.rotation.y += dt * 3;
      if (er < 0.2) for (let i = 0; i < 2; i++) { const a = face + t * 9.5 + i * Math.PI; kor(K, c.x + Math.sin(a) * r, 1.1, c.z + Math.cos(a) * r, 3); } });
    for (let i = 0; i < 3; i++) K.later(() => { const c = follow || f; K.dalgaDuvar(c.x, c.z, R * (0.75 + 0.15 * i), 1.5 + 0.3 * i, i % 2 ? A2 : A1, 0.55); K.halka(c.x, c.z, R * (0.9 + 0.1 * i), A1, 0.45); for (const q of cevre(c, 4, R * 0.7, face + i * 0.8)) K.sutun(q.x, q.z, 0.5, 2.8 + i * 0.5, i % 2 ? A1 : A2, 0.5, { cik: 0.1 }); vur(K, T, A1, { boy: 0.9 }); K.shakeCam(0.28, 0.18, c.x, c.z); }, H[i] * 1000);
    K.later(() => { const c = { x: (follow || f).x, z: (follow || f).z }; patla(K, c, R, A1, 0.7); for (const q of cevre(c, 8, R * 0.78, face)) K.sutun(q.x, q.z, 0.65, 5.2, A1, 0.8, { cik: 0.1 }); for (const q of cevre(c, 6, 0.3, face)) hilal(K, c, q.a, { hiz: 15, L: R, b: 2.1, renk: A2, guc: 0.8, iz: false }); vur(K, T, A1, { boy: 1.6 }); }, SON * 1000);
  },
  ses({ noise, sh, boom }) { noise({ dur: 1.7, vol: 0.3, f0: 300, f1: 1700, q: 0.8 }); [0.5, 0.85, 1.2].forEach((t, i) => { sh(t, 5000, 900, 0.8); boom(t, 115 - i * 10, 0.3); }); boom(1.65, 65, 0.8); noise({ t: 1.65, dur: 1.0, vol: 0.4, type: 'lowpass', f0: 2800, f1: 150, q: 0.8 }); },
};

const girdap = {
  key: 'a_girdap', sure: 2.15,
  hareket: (t) => ({ yaw: 0, y: 0.3 * tut(t, 0.3, 0.7, 1.45, 1.65), pitch: 0, fwd: 0 }),
  poz(t, r) { const a = tut(t, 0.02, 0.24, 0.34, 0.46), b = tut(t, 0.4, 0.62, 1.42, 1.56), c = tut(t, 1.52, 1.68, 1.85, 2.12), w = Math.sin(t * 9); r('armL', 'r', 0.3 * a + 1.5 * b + 2.6 * c + 0.18 * b * w); r('armL', 'f', 0.25 * b * Math.cos(t * 9)); r('foreL', 'r', 0.9 * a + 0.2 * b); r('arm', 'r', -0.5 * b + 2.2 * c); r('arm', 'f', -0.5 * a - 0.8 * b - 0.3 * c); r('spine', 'r', -0.25 * a + 0.12 * b + 0.25 * c); r('spine', 'u', 0.25 * b); r('neck', 'r', 0.25 * c); hamle(r, 0.5 * b + 0.6 * c); },
  efekt(S, K) {   // alev hortumu: düşmanları içine çeker, sonunda göğe püskürür
    const { f, face, follow, T, sk, caster } = S, { THREE } = K, R = sk.radius, H = sk.hits.map((h) => h[0]), SON = H[3], C = ileri(f, face, sk.ahead), g = new THREE.Group(), KT = [], h = 7.5; g.position.set(C.x, 0, C.z); elAlevi(K, caster, 0.1, 1.9); K.screenDim(0.32, 1700, '#120303');
    alevSarmali(K, C, R * 0.5, h * 0.95, 0.35, SON);
    const koni = K.paylasGeo('hortum', () => K.serit(28, 10, (u, v) => { const a = u * 6.283, r = 0.28 + 0.72 * Math.pow(v, 1.5); return [Math.sin(a) * r, v, Math.cos(a) * r]; }));
    [[A2, 1.15, 1, 0.8, -4], [A1, 1, 0.95, 0.45, 6], [A1, 0.55, 1.05, 0.2, 9]].forEach(([rk, s, y, op, w], i) => { const m = K.mesh(koni, K.yuzey(0, rk, { k: 0.55, sx: 6, sy: 2.4, hiz: 1.8 + i, op, guc: 1.25 }), 5 + i); m.userData = { s, y, w }; g.add(m); KT.push(m); });
    const yr = K.mesh(K.yerKare(), K.yuzey(8, A1, { sx: 5, sy: 1.2, hiz: 3.6, op: 0.45, guc: 1.3 }), 3); yr.position.y = 0.14; g.add(yr);
    K.addFx(g, SON + 0.5, (k, dt, e) => { const t = e.t, u = K.cik((t - 0.3) / 0.45), er = K.c01((t - SON) / 0.42); g.visible = t > 0.3; for (const m of KT) { const d = m.userData; m.rotation.y += dt * d.w; m.rotation.z = 0.06 * Math.sin(t * 5 + d.s * 3); m.scale.set(R * 0.52 * d.s * u * (1 + 0.6 * er), h * d.y * u * (1 + 0.5 * er), R * 0.52 * d.s * u * (1 + 0.6 * er)); m.material.uniforms.uT.value += dt; m.material.uniforms.uEr.value = er; } yr.scale.set(R * u, 1, R * u); yr.rotation.y -= dt * 2.2; yr.material.uniforms.uT.value += dt; yr.material.uniforms.uA.value = 1 - er;
      if (t > 0.3 && t < SON) for (let i = 0; i < K.qn(7); i++) { const a = Math.random() * 6.283, r = R * K.rnd(0.5, 1.15); K.emit(C.x + Math.sin(a) * r, K.rnd(0.1, 1.5), C.z + Math.cos(a) * r, { vx: -Math.sin(a) * 6 + Math.cos(a) * 9, vz: -Math.cos(a) * 6 - Math.sin(a) * 9, vy: K.rnd(1, 6), color: K.RENK[i % 3 ? A1 : A2][1 + i % 3], size: K.rnd(0.1, 0.3), life: K.rnd(0.4, 0.8), drag: 0.8 }); } });
    for (let i = 0; i < 3; i++) K.later(() => { vur(K, T, A1, { boy: 0.9 }); K.halka(C.x, C.z, R, A2, 0.5); K.shakeCam(0.26, 0.18, C.x, C.z); for (const q of cevre(C, 3, R * 0.85, i * 0.9)) K.yerIzi(q.x, q.z, 1.1, A1, 2); }, H[i] * 1000);
    K.later(() => { patla(K, C, R, A1, 0.8); K.sutun(C.x, C.z, R * 0.3, 13, A1, 0.9, { cik: 0.1 }); K.sutun(C.x, C.z, R * 0.45, 6, A2, 0.8, { cik: 0.12 }); vur(K, T, A1, { boy: 1.7 }); }, SON * 1000);
  },
  ses({ tone, noise, boom }) { noise({ t: 0.25, dur: 1.5, vol: 0.38, f0: 260, f1: 1400, q: 1.1 }); tone({ type: 'sawtooth', f0: 50, f1: 95, t: 0.25, dur: 1.4, vol: 0.2, filter: 380 }); [0.55, 0.9, 1.25].forEach((t) => boom(t, 105, 0.25)); boom(1.65, 60, 0.9); noise({ t: 1.65, dur: 1.2, vol: 0.45, type: 'lowpass', f0: 3000, f1: 140, q: 0.8 }); },
};

const tutulma = {
  key: 'a_tutulma', sure: 3.15,
  hareket: (t) => ({ yaw: 0, y: 2.3 * ara(t, 0.2, 1.0) * (1 - Math.pow(ara(t, 2.38, 2.6), 2)) + 0.1 * Math.sin(t * 4) * tut(t, 0.9, 1.1, 2.1, 2.35) - 0.2 * tut(t, 2.6, 2.7, 2.85, 3.1), pitch: 0, fwd: 0 }),
  poz(t, r) { const a = tut(t, 0.1, 0.6, 1.7, 2.1), b = tut(t, 1.8, 2.15, 2.34, 2.48), c = tut(t, 2.42, 2.6, 2.85, 3.1), w = 0.08 * Math.sin(t * 6); r('arm', 'f', -1.45 * a - 0.2 * b); r('armL', 'f', 1.45 * a + 0.2 * b); r('arm', 'r', (0.9 + w) * a + 2.9 * b + 1.1 * c); r('armL', 'r', (0.9 - w) * a + 2.9 * b + 1.1 * c); r('fore', 'r', 0.5 * a); r('foreL', 'r', 0.5 * a); r('spine', 'r', 0.3 * a + 0.2 * b - 0.5 * c); r('neck', 'r', 0.25 * a + 0.2 * b + 0.25 * c); r('upL', 'r', 0.3 * (a + b)); r('legL', 'r', -0.55 * (a + b)); r('legR', 'r', -0.25 * (a + b)); hamle(r, c); },
  efekt(S, K) {   // kızıl güneş ve kara güneş gökte döner, üst üste gelip tutulma olur, sonra düşer
    const { f, face, follow, T, sk, caster } = S, { THREE } = K, R = sk.radius, H = sk.hits.map((h) => h[0]), SON = H[3], C = ileri(f, face, sk.ahead), g = new THREE.Group(), Y = 7.6, B = Math.min(2.1, R * 0.25); g.position.set(C.x, 0, C.z);
    K.screenDim(0.58, 2600, '#0a0102'); elAlevi(K, caster, 0.1, 2.4); K.charge(follow, null, '#ff5a2a', 0.6, K.qn(28));
    const gun = [[A1, 0.35, 1.0], [A2, 0.95, 1.2]].map(([rk, op, gg]) => { const q = new THREE.Group(), a = K.mesh(K.kure(), K.yuzey(5, rk, { sx: 8, sy: 5, hiz: 1.6, op, guc: gg }), 8), b = K.mesh(K.kure(), K.yuzey(5, rk, { sx: 6, sy: 3, hiz: -1.2, op: 0, guc: 1.1, a: 0.55 }), 7); b.scale.setScalar(1.28); q.add(b, a); g.add(q); return q; });
    const tac = new THREE.Group(), th = K.mesh(K.halkaGeo(0.45), K.yuzey(3, A1, { k: 1.9, sx: 12, sy: 2, hiz: 1.6, op: 0.1, guc: 1.9 }), 7), dis = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshBasicMaterial({ color: '#050001', transparent: true })); th.rotation.x = Math.PI / 2; dis.renderOrder = 9; tac.add(th, dis); g.add(tac);
    const isr = K.mesh(K.halkaGeo(0.84), K.yuzey(3, A1, { k: 0.9, sx: 20, sy: 2, hiz: 0.6, op: 0.15, guc: 1.3 }), 3); isr.position.y = 0.12; g.add(isr); let pat = false;
    K.addFx(g, SON + 0.1, (k, dt, e) => {
      const t = e.t, a = K.cik((t - 0.2) / 0.7), br = K.yum((t - 1.35) / 0.6), d = K.c01((t - SON + 0.32) / 0.32), y = Y * (0.45 + 0.55 * a) * (1 - d * d) + 0.9 * d * d, an = face + 1.57 + t * 2.6, r = 2.9 * a * (1 - br), tu = K.yum((t - 1.8) / 0.25);
      gun.forEach((q, i) => { const w = an + i * Math.PI; q.position.set(Math.sin(w) * r, y + Math.sin(t * 2 + i * 3) * 0.3 * (1 - br), Math.cos(w) * r); q.scale.setScalar(B * Math.max(0.01, a) * (1 - 0.12 * i) * (1 - tu * 0.55)); q.rotation.y += dt * (i ? -1.5 : 1.5); for (const m of q.children) m.material.uniforms.uT.value += dt; if (t < 1.9) kor(K, C.x + q.position.x, q.position.y, C.z + q.position.z, 2); });
      tac.visible = tu > 0; tac.position.y = y; tac.quaternion.copy(K.camera().quaternion); const s = B * 1.05 * (0.2 + 0.8 * tu) * (1 + 0.03 * Math.sin(t * 30)); dis.scale.setScalar(s); th.scale.set(s * 1.3, 1, s * 1.3); th.material.uniforms.uT.value += dt;
      isr.scale.set(R * (0.3 + 0.7 * a), 1, R * (0.3 + 0.7 * a)); isr.rotation.y += dt * 0.8; isr.material.uniforms.uT.value += dt; isr.material.uniforms.uA.value = Math.min(1, t) * 0.85;
      if (t > 0.5 && t < SON) for (let i = 0; i < K.qn(4); i++) { const q = Math.random() * 6.283, z = R * K.rnd(0.3, 1); K.emit(C.x + Math.sin(q) * z, 0.1, C.z + Math.cos(q) * z, { vx: -Math.sin(q) * z * 0.5, vz: -Math.cos(q) * z * 0.5, vy: K.rnd(3, 8), color: K.RENK[i % 2 ? A1 : A2][1 + i % 3], size: K.rnd(0.1, 0.26), life: K.rnd(0.6, 1.1), drag: 0.4, gravity: -2 }); }
      if (t >= SON && !pat) { pat = true; g.visible = false; patla(K, C, R, A1, 1.3); K.sutun(C.x, C.z, R * 0.34, 16, A1, 1.0, { cik: 0.07, son: 0.6 }); K.sutun(C.x, C.z, R * 0.5, 8, A2, 1.1, { cik: 0.1, son: 0.6 }); for (const q of cevre(C, 8, R * 0.8, face)) K.sutun(q.x, q.z, 0.8, 6.5, q.a % 1.6 < 0.8 ? A1 : A2, 0.9, { cik: 0.12 }); vur(K, T, A1, { boy: 2 }); K.dalgaDuvar(C.x, C.z, R * 1.3, 3.2, A2, 0.8, { op: 0.8 }); }
    });
    for (let i = 0; i < 3; i++) K.later(() => { const rk = i % 2 ? A2 : A1; for (const q of (T.length ? T.map((x) => x.canli || x).slice(0, 6) : cevre(C, 3, R * 0.5, i))) K.sutun(q.x, q.z, 0.7, 4.5, rk, 0.6, { cik: 0.09 }); vur(K, T, A1, { boy: 1 }); K.halka(C.x, C.z, R * (0.6 + 0.15 * i), rk, 0.5); K.shakeCam(0.32, 0.22, C.x, C.z); }, H[i] * 1000);
  },
  ses({ tone, noise, boom }) { tone({ type: 'sawtooth', f0: 48, f1: 120, dur: 2.2, vol: 0.18, filter: 420 }); noise({ dur: 2.0, vol: 0.22, f0: 250, f1: 1500, q: 0.9 }); [0.9, 1.3, 1.7].forEach((t) => boom(t, 110, 0.3)); tone({ type: 'sine', f0: 60, f1: 55, t: 1.85, dur: 0.7, vol: 0.35 }); noise({ t: 2.3, dur: 0.35, vol: 0.4, f0: 4500, f1: 400, q: 1 }); boom(2.6, 50, 1); noise({ t: 2.6, dur: 1.8, vol: 0.5, type: 'lowpass', f0: 3200, f1: 110, q: 0.7 }); },
};
export const ALEV = [ikiz, cark, girdap, tutulma];
