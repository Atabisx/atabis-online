// GÖK MUHAFIZI: h_ruzgar (Rüzgâr Hilali), h_kilic (Uçan Kılıçlar), h_adim (Gök Adımı), h_hukum (Göğün Hükmü). Zamanlar shared/skills.json hits ile aynı.
import { ara, tut, hamle } from './ortak.js';
import { hilal, kilic, kilicIner, cizgi, cevre, ileri, vur, patla } from './kahraman.js';
const R1 = 'gok', R2 = 'ruzgar';
const girdap = (K, c, r, n, sp, up = 3) => { for (let i = 0; i < K.qn(n); i++) { const a = Math.random() * 6.283, q = r * K.rnd(0.35, 1); K.emit(c.x + Math.cos(a) * q, K.rnd(0.1, 2.4), c.z + Math.sin(a) * q, { vx: -Math.sin(a) * sp, vz: Math.cos(a) * sp, vy: K.rnd(0.3, up), color: K.RENK[i % 3 ? R1 : R2][2 + (i & 1)], size: K.rnd(0.08, 0.22), life: K.rnd(0.4, 0.8), drag: 0.9 }); } };

const ruzgar = {
  key: 'h_ruzgar', sure: 1.6,
  hareket: (t) => ({ yaw: 0.45 * tut(t, 0, 0.2, 0.28, 0.4) - 0.45 * tut(t, 0.36, 0.56, 0.62, 0.74) + 6.283 * ara(t, 0.72, 1.06), y: 0.7 * Math.sin(Math.PI * ara(t, 0.74, 1.1)) - 0.14 * tut(t, 1.06, 1.14, 1.25, 1.5), pitch: 0, fwd: 0.35 * ara(t, 0.26, 0.4) + 0.35 * ara(t, 0.58, 0.7) + 0.5 * ara(t, 0.85, 1.05) - 1.2 * ara(t, 1.25, 1.55) }),
  poz(t, r) {
    const k1 = tut(t, 0, 0.2, 0.28, 0.36), v1 = tut(t, 0.3, 0.4, 0.46, 0.56), k2 = tut(t, 0.44, 0.58, 0.6, 0.66), v2 = tut(t, 0.6, 0.7, 0.74, 0.86), k3 = tut(t, 0.78, 0.94, 0.98, 1.04), v3 = tut(t, 1.0, 1.1, 1.3, 1.55);
    r('arm', 'r', 1.5 * k1 + 1.3 * v1 + 0.9 * k2 + 1.7 * v2 + 2.9 * k3 + 1.2 * v3); r('arm', 'u', -1.5 * k1 + 1.2 * v1 + 1.3 * k2 - 1.1 * v2); r('fore', 'r', 0.7 * k1 + 0.5 * k2 + 0.6 * k3);
    r('armL', 'f', 0.9 * (v1 + v3) + 0.5 * k1); r('armL', 'r', 1.1 * k1 + 1.0 * k2 - 0.7 * v1 - 0.6 * v2 - 0.9 * v3 + 1.3 * k3); r('spine', 'u', -0.5 * k1 + 0.45 * v1 + 0.4 * k2 - 0.45 * v2); r('spine', 'r', 0.25 * k3 - 0.42 * v3); r('neck', 'r', 0.25 * v3); hamle(r, 0.5 * v1 + 0.5 * v2 + v3);
  },
  efekt(S, K) {
    const { f, face, follow, T, sk, caster } = S, A = sk.ahead, R = sk.radius, H = sk.hits.map((h) => h[0]), C = ileri(f, face, A);
    K.silahIzi(caster, R1, 0.24, 1.2, { omur: 0.26, guc: 1.6 }); K.charge(follow, null, '#6cc4ff', 0.25, K.qn(16));
    [[0, 0.5, -0.35], [1, -0.5, 0.35]].forEach(([i, rl, da]) => { hilal(K, f, face + da * 0.5, { bas: H[i] - 0.1, hiz: 19, L: A + R * 0.5, b: 2.4, roll: rl, renk: R1, renk2: R2, kesik: 1.15 }); K.later(() => { vur(K, T, R1, { yon: face, boy: 0.9 }); K.halka(f.x, f.z, 2.2, R2, 0.4); K.shakeCam(0.22, 0.15, f.x, f.z); }, H[i] * 1000); });
    for (const rl of [0.78, -0.78]) hilal(K, f, face, { bas: H[2] - 0.12, hiz: 21, L: A + R * 0.8, b: Math.min(4.6, R * 0.8), roll: rl, renk: R1, guc: 1.4, y: 1.6, kesik: 1.15 });
    for (const da of [-0.55, 0.55]) hilal(K, f, face + da, { bas: H[2] - 0.06, hiz: 17, L: A + R * 0.4, b: 1.8, renk: R2, guc: 0.6, y: 0.7, iz: false });
    K.later(() => { patla(K, C, R * 0.85, R1, 0.35); vur(K, T, R1, { yon: face, boy: 1.5 }); girdap(K, C, R, 50, 11, 6); }, H[2] * 1000);
  },
  ses({ tone, noise, sh, boom }) { sh(0.3, 8000, 2000); sh(0.6, 8600, 2200); sh(0.98, 9000, 1200); noise({ t: 1.0, dur: 0.7, vol: 0.34, f0: 900, f1: 4200, q: 1.3 }); tone({ type: 'triangle', f0: 620, f1: 240, t: 1.0, dur: 0.4, vol: 0.12 }); boom(1.08, 100, 0.4); },
};

const ucan = {
  key: 'h_kilic', sure: 2.0,
  hareket: (t) => ({ yaw: 0, y: 0.28 * tut(t, 0.1, 0.5, 1.5, 1.68), pitch: 0, fwd: 0.35 * tut(t, 1.5, 1.66, 1.8, 2.0) }),
  poz(t, r) {   // sol elde kılıç parmağı; önce göğe, sonra düşmana
    const a = tut(t, 0.05, 0.3, 0.72, 0.84), b = tut(t, 0.76, 0.88, 1.38, 1.5), c = tut(t, 1.5, 1.68, 1.8, 2.0), ti = b * 0.1 * Math.sin(t * 26);
    r('armL', 'r', 2.7 * a + 1.55 * b + 1.5 * c + ti); r('armL', 'f', 0.2 * a - 0.1 * b); r('foreL', 'r', 0.35 * a + 0.15 * b); r('arm', 'f', -0.9 * a - 0.6 * b); r('arm', 'r', 0.3 * a - 0.5 * b + 1.5 * c); r('spine', 'r', 0.2 * a - 0.15 * b - 0.35 * c); r('spine', 'u', -0.25 * b + 0.2 * c); r('neck', 'r', 0.2 * a); hamle(r, 0.45 * b + 0.85 * c);
  },
  efekt(S, K) {
    const { f, face, follow, T, sk } = S, { THREE, V3 } = K, R = sk.radius, C = ileri(f, face, sk.ahead), H = sk.hits.map((h) => h[0]), N = K.LOW ? 8 : 10, son = H[3], L = [];
    K.charge(follow, null, '#6cc4ff', 0.4, K.qn(22)); K.halka(f.x, f.z, 2.6, R1, 0.6, { takip: follow }); K.screenDim(0.28, 1700, '#04121f');
    const hedef = cevre(C, 3, R * 0.5, face).concat(T.map((q) => q.canli || q)).slice(-Math.max(3, Math.min(6, T.length || 3)));
    for (let i = 0; i < N; i++) { const q = kilic(K, R1), g = new THREE.Group(); q.g.position.y = -0.5; const ic = new THREE.Group(); ic.add(q.g); g.add(ic); L.push({ q, g, ic, i, git: H[0] - 0.16 + (i % 3) * 0.2 + Math.floor(i / 3) * 0.05 }); }
    const dy = new V3(0, 1, 0), v = new V3(), p0 = new V3(), p1 = new V3(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion();
    for (const s of L) K.addFx(s.g, son + 0.5, (k, dt, e) => {
      const t = e.t, c = follow || f, a = face + s.i / N * 6.283 + t * 2.4, br = K.cik((t - 0.1 - s.i * 0.035) / 0.35), u = K.c01((t - s.git) / 0.2), d = K.c01((t - son + 0.2) / 0.2), h = hedef[s.i % hedef.length], oy = s.g.parent ? s.g.parent.position.y : 0;
      s.g.visible = br > 0.01; s.g.scale.setScalar(1.75 * Math.max(0.01, br) * (1 + 0.35 * d)); p0.set(c.x + Math.sin(a) * 1.7, 2.3 + 0.25 * Math.sin(t * 4 + s.i) , c.z + Math.cos(a) * 1.7); const sa = s.i / N * 6.283 + 0.4, sr = R * 0.75; p1.set(h.x + Math.sin(sa) * 0.5, 1.2, h.z + Math.cos(sa) * 0.5);
      if (u < 1) { s.g.position.lerpVectors(p0, p1, u * u); if (u > 0) { v.subVectors(p1, p0).normalize(); q1.setFromUnitVectors(dy, v); } q0.setFromAxisAngle(v.set(Math.cos(a), 0, -Math.sin(a)), 0.25); s.g.quaternion.copy(q0); if (u > 0) s.g.quaternion.slerp(q1, Math.min(1, u * 5)); }
      else { const w = K.cik((t - s.git - 0.2) / 0.3), x = C.x + Math.sin(sa + t) * sr, z = C.z + Math.cos(sa + t) * sr; s.g.position.set(p1.x + (x - p1.x) * w, 1.2 + 1.9 * w, p1.z + (z - p1.z) * w); v.set(C.x - s.g.position.x, 0.4 - s.g.position.y, C.z - s.g.position.z).normalize(); q1.setFromUnitVectors(dy, v); s.g.quaternion.slerp(q1, Math.min(1, dt * 14)); if (d > 0) { s.g.position.x += (C.x - x) * d * d; s.g.position.z += (C.z - z) * d * d; s.g.position.y += (0.5 - 3.1) * d * d; } }
      const X = s.g.position; if (s.q.mat) { const m = s.q.mat.uniforms; m.uT.value = t; m.uGain.value = 1.6 + 1.2 * (u > 0 && u < 1 ? 1 : 0) + d; m.uErase.value = K.c01((t - son - 0.1) / 0.35); }
      if ((u > 0 && u < 1) || (d > 0 && d < 1)) for (let j = 0; j < K.qn(3); j++) K.emit(X.x, X.y - 0, X.z, { color: K.RENK[R1][1 + j % 3], size: K.rnd(0.1, 0.28), life: 0.32, drag: 2 }); else if (Math.random() < 0.18 * K.kalite()) K.emit(X.x, X.y, X.z, { vy: 0.6, color: '#bfe8ff', size: 0.1, life: 0.4, drag: 1 });
    }, { onEnd: () => s.q.mat && s.q.mat.dispose() });
    for (let i = 0; i < 3; i++) K.later(() => { vur(K, T, R1, { boy: 0.95 }); hedef.forEach((h, j) => { if (j % 3 === i) { K.halka(h.x, h.z, 1.7, R1, 0.35); K.yerIzi(h.x, h.z, 0.9, R1, 1.6); } }); K.shakeCam(0.24, 0.16, C.x, C.z); }, H[i] * 1000);
    K.later(() => { patla(K, C, R, R1, 0.7); K.sutun(C.x, C.z, 1.3, 11, R1, 0.7, { isik: true, guc: 0.6, cik: 0.08 }); vur(K, T, R1, { boy: 1.6 }); for (const q of cevre(C, 6, 0.4, face)) hilal(K, C, q.a, { hiz: 15, L: R * 0.9, b: 1.7, renk: R2, guc: 0.5, y: 0.8, iz: false }); }, son * 1000);
  },
  ses({ tone, sh, boom, noise }) { for (let i = 0; i < 6; i++) tone({ type: 'sine', f0: 900 + i * 190, t: 0.12 + i * 0.06, dur: 0.5, vol: 0.05 }); [0.72, 0.92, 1.12].forEach((t) => sh(t, 9500, 2600)); noise({ t: 1.5, dur: 0.25, vol: 0.3, type: 'highpass', f0: 3000, f1: 9000, q: 1 }); boom(1.7, 90, 0.6); tone({ type: 'triangle', f0: 1400, f1: 500, t: 1.7, dur: 0.8, vol: 0.1 }); },
};

const adim = {
  key: 'h_adim', sure: 1.95,
  hareket: (t) => { const g = tut(t, 0.16, 0.24, 1.14, 1.28); return { yaw: 6.283 * ara(t, 0.16, 0.5) + 6.283 * ara(t, 0.5, 0.86) + 6.283 * ara(t, 0.86, 1.2), y: 0.5 * g * Math.abs(Math.sin(t * 9)) - 0.2 * tut(t, 1.28, 1.36, 1.62, 1.9), pitch: 0, fwd: 1.5 * g * Math.sin(t * 15.7) + 0.5 * tut(t, 1.26, 1.36, 1.6, 1.9) }; },
  poz(t, r) {
    const k = tut(t, 0, 0.14, 0.18, 0.28), g = tut(t, 0.18, 0.3, 1.1, 1.25), s = tut(t, 1.24, 1.36, 1.62, 1.9), w = Math.sin(t * 15.7);
    r('arm', 'r', 0.5 * k + 1.5 * g + 0.35 * s); r('arm', 'u', -1.3 * k + 1.2 * g * w); r('arm', 'f', -1.0 * s); r('armL', 'r', 0.9 * k - 0.7 * g + 1.2 * s); r('armL', 'f', 0.8 * g); r('foreL', 'r', 1.0 * s); r('spine', 'r', -0.35 * k - 0.3 * g - 0.25 * s); r('neck', 'r', 0.2 * g + 0.15 * s); hamle(r, 0.9 * g + 0.7 * s + 0.5 * k);
  },
  efekt(S, K) {
    const { f, face, follow, T, sk, caster } = S, R = sk.radius, C = ileri(f, face, sk.ahead), H = sk.hits.map((h) => h[0]), SON = H[4], P = [], N = 9; for (let i = 0; i <= N; i++) { const a = face + 2.7 * i + 0.4; P.push({ x: C.x + Math.sin(a) * R * 0.95, z: C.z + Math.cos(a) * R * 0.95 }); } P[0] = { x: f.x, z: f.z };
    K.silahIzi(caster, R1, 0.16, 1.2, { omur: 0.18, guc: 1.7 }); K.dumanHalka(f.x, f.z, 0.5, 9, { renk: '#9fb8c8', hiz: 5, a: 0.3 }); K.screenDim(0.34, 1300, '#03101c');
    for (let i = 0; i < N; i++) cizgi(K, P[i], P[i + 1], 0.24 + i * 0.1, SON, i % 3 === 2 ? R2 : R1, 0.7 + (i % 3) * 0.5);   // düşmanların arasından geçen parlak adımlar
    K.addFx(null, 1.25, (k, dt, e) => { const s = (e.t - 0.24) / 0.1, i = Math.floor(s); if (i < 0 || i >= N) return; const u = s - i, a = P[i], b = P[i + 1]; for (let j = 0; j < K.qn(4); j++) K.emit(a.x + (b.x - a.x) * u, K.rnd(0.2, 1.8), a.z + (b.z - a.z) * u, { vy: K.rnd(0, 1), color: K.RENK[R1][2 + (j & 1)], size: K.rnd(0.16, 0.36), life: 0.3, drag: 3 }); });
    for (let i = 0; i < 4; i++) K.later(() => { vur(K, T, R1, { boy: 0.85, duman: false, yon: face + i * 1.7 }); K.shakeCam(0.18, 0.12, C.x, C.z); }, H[i] * 1000);
    K.later(() => { patla(K, C, R, R1, 0.6); vur(K, T, R1, { boy: 1.7 }); girdap(K, C, R, 60, 12, 8); for (let i = 1; i <= N; i++) { const p = P[i]; K.sutun(p.x, p.z, 0.35, 5, R1, 0.5, { isik: true, guc: 0.6, cik: 0.06, son: 0.35 }); } for (const q of cevre(C, 5, 0.3, face)) hilal(K, C, q.a, { hiz: 18, L: R, b: 2.2, roll: 0.5, renk: R1, guc: 0.6, iz: false, kesik: 1.1 }); }, SON * 1000);
  },
  ses({ tone, sh, boom, noise }) { noise({ dur: 0.25, vol: 0.25, f0: 600, f1: 5000, q: 1 }); for (let i = 0; i < 8; i++) sh(0.26 + i * 0.1, 9800 - i * 300, 3200, 0.6); tone({ type: 'sine', f0: 2400, f1: 2300, t: 1.25, dur: 0.5, vol: 0.06 }); sh(1.48, 10000, 900); boom(1.5, 95, 0.6); },
};

const hukum = {
  key: 'h_hukum', sure: 3.15,
  hareket: (t) => ({ yaw: 0, y: 1.9 * ara(t, 0.25, 1.0) * (1 - Math.pow(ara(t, 2.42, 2.62), 2)) + 0.08 * Math.sin(t * 4) * tut(t, 0.9, 1.1, 2.2, 2.4) - 0.2 * tut(t, 2.6, 2.7, 2.85, 3.1), pitch: 0, fwd: 0 }),
  poz(t, r) {
    const up = tut(t, 0.2, 0.8, 2.3, 2.5), dn = tut(t, 2.46, 2.64, 2.85, 3.1), e = tut(t, 1.4, 1.5, 2.1, 2.25) * 0.12 * Math.sin(t * 31);
    r('arm', 'r', 2.95 * up + 1.25 * dn); r('arm', 'f', -0.1 * up); r('armL', 'r', 0.5 * up + e - 0.7 * dn); r('armL', 'f', 1.35 * up + 0.5 * dn); r('spine', 'r', 0.25 * up - 0.45 * dn); r('neck', 'r', 0.3 * up + 0.2 * dn); r('upL', 'r', 0.35 * up); r('legL', 'r', -0.6 * up); hamle(r, dn);
  },
  efekt(S, K) {
    const { f, face, follow, T, sk } = S, R = sk.radius, C = ileri(f, face, sk.ahead), H = sk.hits.map((h) => h[0]), SON = H[4], n = K.LOW ? 8 : 12, { THREE } = K;
    K.screenDim(0.5, 2600, '#020c18'); K.charge(follow, null, '#6cc4ff', 0.6, K.qn(28));
    const g = new THREE.Group(), kap = K.mesh(K.yerKare(), K.yuzey(8, R1, { sx: 5, sy: 1.2, hiz: 2.2, op: 0.4, guc: 1.3 }), 4), ha = K.mesh(K.halkaGeo(0.86), K.yuzey(3, R1, { k: 0.9, sx: 22, sy: 2, hiz: 0.5, op: 0.1, guc: 1.4 }), 3); kap.position.y = 11; ha.position.y = 0.12; g.add(kap, ha); g.position.set(C.x, 0, C.z);
    K.addFx(g, SON + 0.7, (k, dt, e) => { const t = e.t, a = K.cik((t - 0.3) / 0.7), b = K.c01((t - SON) / 0.5); kap.scale.set(R * 0.9 * a + 0.01, 1, R * 0.9 * a + 0.01); kap.rotation.y -= dt * 0.7; kap.material.uniforms.uT.value += dt; kap.material.uniforms.uA.value = 1 - b; ha.scale.set(R * a + 0.01, 1, R * a + 0.01); ha.rotation.y += dt * 0.6; ha.material.uniforms.uT.value += dt; ha.material.uniforms.uA.value = (1 - b) * 0.9; if (t > 0.4 && t < SON) girdap(K, C, R * 1.05, 4, 8, 6); });
    cevre(C, n, R * 0.82, face).forEach((p, i) => { const d = i % 4; kilicIner(K, p.x, p.z, 3.4, H[d] + Math.floor(i / 4) * 0.05, SON + 0.1, R1, { Y: 9.5, bekle: 0.75 + d * 0.1 }); });   // dört dalga kılıç çember olur
    for (let i = 0; i < 4; i++) K.later(() => { vur(K, T, R1, { boy: 0.95 }); K.shakeCam(0.3, 0.2, C.x, C.z); }, H[i] * 1000);
    kilicIner(K, C.x, C.z, Math.min(12, R * 1.35), SON, SON + 0.55, R1, { Y: 17, bekle: 0.55, guc: 1.9 });   // en son dev kılıç
    K.later(() => { patla(K, C, R, R1, 1.2); K.sutun(C.x, C.z, R * 0.3, 18, R1, 0.9, { isik: true, guc: 0.6, cik: 0.06, son: 0.6 }); K.dalgaDuvar(C.x, C.z, R * 1.3, 3.4, R2, 0.8, { op: 0.3 }); vur(K, T, R1, { boy: 2 }); for (const q of cevre(C, 8, 0.5, face)) hilal(K, C, q.a, { hiz: 16, L: R * 1.05, b: 2.6, renk: q.a % 1 < 0.5 ? R1 : R2, guc: 0.7, iz: false, kesik: K.LOW ? 0 : 1 }); girdap(K, C, R, 90, 13, 10); }, SON * 1000);
  },
  ses({ tone, noise, boom }) { tone({ type: 'sine', f0: 160, f1: 520, dur: 1.4, vol: 0.18 }); noise({ dur: 1.6, vol: 0.2, f0: 400, f1: 2600, q: 1.2 }); [1.5, 1.7, 1.9, 2.1].forEach((t, i) => { noise({ t: t - 0.1, dur: 0.14, vol: 0.25, type: 'highpass', f0: 8000, f1: 2500, q: 1 }); boom(t, 130 - i * 8, 0.3); }); noise({ t: 2.35, dur: 0.3, vol: 0.4, f0: 6500, f1: 500, q: 1 }); boom(2.65, 55, 1); noise({ t: 2.65, dur: 1.5, vol: 0.45, type: 'lowpass', f0: 3600, f1: 130, q: 0.7 }); [0, 7, 12, 19].forEach((n) => tone({ type: 'sine', f0: 262 * Math.pow(2, n / 12), t: 2.68, dur: 1.5, vol: 0.06 })); },
};
export const GOK = [ruzgar, ucan, adim, hukum];
