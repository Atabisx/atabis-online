// AK EJDER HÜKÜMDARI: j_pence (Ejder Pençesi), j_nefes (Ayaz Nefesi), j_sarmal (Ejder Sarmalı), j_gazap (Ak Ejderin Gazabı). Zamanlar shared/skills.json hits ile aynı.
import { ara, tut, hamle, comel } from './ortak.js';
import { hilal, ejder, kristaller, cevre, ileri, vur, patla } from './kahraman.js';
const E1 = 'ak', E2 = 'buz';
const kar = (K, C, R, n, up = 2) => { for (let i = 0; i < K.qn(n); i++) { const a = Math.random() * 6.283, r = R * Math.sqrt(Math.random()); K.emit(C.x + Math.sin(a) * r, K.rnd(0.1, 2.2), C.z + Math.cos(a) * r, { vx: Math.cos(a) * 2, vz: -Math.sin(a) * 2, vy: K.rnd(0, up), color: i % 3 ? '#bce6ff' : '#ffffff', size: K.rnd(0.05, 0.15), life: K.rnd(0.6, 1.3), drag: 1.2, gravity: 1 }); } };

const pence = {
  key: 'j_pence', sure: 1.55,
  hareket: (t) => ({ yaw: 0.4 * tut(t, 0, 0.18, 0.26, 0.36) - 0.4 * tut(t, 0.36, 0.52, 0.56, 0.68), y: 1.1 * Math.sin(Math.PI * ara(t, 0.68, 1.06)) - 0.2 * tut(t, 1.03, 1.1, 1.25, 1.5), pitch: 0, fwd: 0.35 * ara(t, 0.24, 0.36) + 0.35 * ara(t, 0.54, 0.66) + 0.5 * ara(t, 0.8, 1.04) - 1.2 * ara(t, 1.22, 1.5) }),
  poz(t, r) {
    const k1 = tut(t, 0, 0.18, 0.24, 0.32), v1 = tut(t, 0.26, 0.36, 0.42, 0.52), k2 = tut(t, 0.36, 0.52, 0.54, 0.62), v2 = tut(t, 0.56, 0.66, 0.7, 0.8), k3 = tut(t, 0.7, 0.9, 0.96, 1.02), v3 = tut(t, 0.98, 1.07, 1.25, 1.5);
    r('arm', 'r', 2.4 * k1 + 0.8 * v1 + 2.8 * k3 + 0.9 * v3); r('arm', 'f', -0.5 * k1 + 0.5 * v1 - 0.25 * k3); r('fore', 'r', 0.6 * k1 + 0.5 * k3); r('armL', 'r', 2.4 * k2 + 0.8 * v2 + 2.8 * k3 + 0.9 * v3); r('armL', 'f', 0.5 * k2 - 0.5 * v2 + 0.25 * k3); r('foreL', 'r', 0.6 * k2 + 0.5 * k3); r('spine', 'u', -0.4 * k1 + 0.4 * v1 + 0.4 * k2 - 0.4 * v2); r('spine', 'r', 0.3 * k3 - 0.5 * v3); r('neck', 'r', 0.3 * v3); hamle(r, 0.5 * v1 + 0.4 * v2 + v3);
  },
  efekt(S, K) {
    const { f, face, follow, T, sk, caster } = S, A = sk.ahead, R = sk.radius, H = sk.hits.map((h) => h[0]), C = ileri(f, face, A); K.silahIzi(caster, E1, 0.22, 1.16, { omur: 0.22, guc: 1.5 }); K.charge(follow, null, '#bce6ff', 0.25, K.qn(16));
    const uclu = (bas, da, b, y, yan, guc) => { for (const i of [-1, 0, 1]) hilal(K, f, face + da, { bas: bas + (1 - Math.abs(i)) * 0.0, hiz: 18, L: A + R * 0.5, b: b * (i ? 0.85 : 1), roll: 1.25 * Math.sign(da || 1), yan: i * yan, y, renk: E1, renk2: E2, guc, iz: i === 0 }); };
    uclu(H[0] - 0.1, 0.18, 1.9, 1.3, 0.75, 0.7); uclu(H[1] - 0.1, -0.18, 1.9, 1.3, 0.75, 0.7); uclu(H[2] - 0.1, 0.001, Math.min(3.4, R * 0.62), 1.9, 1.25, 1.2);
    [0, 1].forEach((i) => K.later(() => { vur(K, T, E2, { yon: face, boy: 0.9, dumanRenk: '#a8ccdc' }); K.shakeCam(0.24, 0.16, f.x, f.z); }, H[i] * 1000));
    const L = []; for (const i of [-1, 0, 1]) for (let j = 1; j <= 6; j++) { const d = A * 0.35 + j / 6 * (A * 0.65 + R * 0.6), x = i * 1.5; L.push({ x: f.x + Math.sin(face) * d + Math.cos(face) * x + K.rnd(-0.2, 0.2), z: f.z + Math.cos(face) * d - Math.sin(face) * x + K.rnd(-0.2, 0.2), a: face + K.rnd(-0.6, 0.6), eg: K.rnd(0.15, 0.6), b: K.rnd(0.9, 1.7), t: H[2] + j * 0.03 }); } kristaller(K, E2, L, H[2] + 0.75);   // üç pençe izi boyunca buz fışkırır
    K.later(() => { patla(K, C, R * 0.8, E1, 0.45); vur(K, T, E2, { yon: face, boy: 1.6, dumanRenk: '#c0dce8' }); kar(K, C, R, 40, 5); }, H[2] * 1000);
  },
  ses({ tone, noise, sh, boom, kukre }) { sh(0.28, 7000, 1400); sh(0.58, 7400, 1400); kukre(0.7); sh(1.0, 8000, 900); boom(1.05, 95, 0.5); for (let i = 0; i < 7; i++) tone({ type: 'sine', f0: 2000 + (i * 877) % 2200, t: 1.08 + i * 0.04, dur: 0.2, vol: 0.05 }); noise({ t: 1.05, dur: 0.4, vol: 0.26, type: 'highpass', f0: 5600, f1: 2400, q: 1 }); },
};

const nefes = {
  key: 'j_nefes', sure: 2.3,
  hareket: (t) => ({ yaw: 0, y: 0.25 * tut(t, 0.1, 0.4, 0.5, 0.62) - 0.12 * tut(t, 0.6, 0.7, 1.9, 2.2), pitch: 0, fwd: -0.25 * tut(t, 0.1, 0.4, 0.5, 0.6) + 0.35 * tut(t, 0.56, 0.68, 1.9, 2.2) }),
  poz(t, r) { const a = tut(t, 0.02, 0.34, 0.48, 0.58), b = tut(t, 0.52, 0.66, 1.92, 2.2), ti = b * 0.03 * Math.sin(t * 50); r('armL', 'r', 2.6 * a + 1.45 * b + ti); r('armL', 'f', 0.25 * a - 0.1 * b); r('arm', 'r', 2.6 * a + 1.3 * b - ti); r('arm', 'f', -0.25 * a + 0.1 * b); r('spine', 'r', 0.3 * a - 0.32 * b); r('neck', 'r', 0.2 * a + 0.25 * b); hamle(r, 0.9 * b); },
  efekt(S, K) {   // arkasında dev ak ejderin başı belirir ve ayaz püskürtür
    const { f, face, follow, T, sk } = S, { THREE } = K, R = sk.radius, A = sk.ahead, H = sk.hits.map((h) => h[0]), T0 = H[0] - 0.15, SON = H[4], L = A + R * 0.75, ol = Math.max(0.55, Math.min(1, R / 6)), dx = Math.sin(face), dz = Math.cos(face), C = ileri(f, face, A); K.screenDim(0.34, 1900, '#04101f'); K.charge(follow, null, '#bce6ff', 0.45, K.qn(24));
    ejder(K, 'akpul', { sure: SON + 0.55, BOY: 7.5, kal: 0.62 * ol, kafaBoy: 3.1 * ol, yele: E2, dolu: (t) => K.cik((t - 0.08) / 0.5), er: (t) => K.c01((t - SON - 0.05) / 0.45), bas: (t) => 7.5 * K.yum((t - 0.05) / 0.55) + 0.05 * Math.sin(t * 9),
      konum: (s, o, t) => { const u = s / 7.5, a = Math.max(0, 1 - u); return o.set(f.x - dx * 2.2 * a * (1 + a) + dz * Math.sin(u * 5.5) * 1.5 * a + dx * 0.9 * u, 0.3 + 2.9 * Math.sin(Math.min(1, u) * 1.5) + 0.12 * Math.sin(t * 4 + s) + a * 0.4, f.z - dz * 2.2 * a * (1 + a) - dx * Math.sin(u * 5.5) * 1.5 * a + dz * 0.9 * u); } });
    const g = new THREE.Group(), kg = K.paylasGeo('nefes', () => K.serit(20, 8, (u, v) => { const a = u * 6.283, r = 0.1 + 0.9 * Math.pow(v, 0.8); return [Math.sin(a) * r, v, Math.cos(a) * r]; })), M = [[E1, 1, 0.3, 1.3, 0], [E2, 0.62, 0.1, 1.6, 0], [E2, 0.9, 0.12, 0.5, 9]].map(([rk, s, op, gg, mod], i) => { const m = K.mesh(kg, K.yuzey(mod, rk, { k: 0.12, sx: 5, sy: 3, hiz: 4 + i, op, guc: gg }), 7 + i); m.userData.s = s; m.rotation.x = Math.PI / 2; g.add(m); return m; }); g.rotation.order = 'YXZ'; g.rotation.set(0.27, face, 0); g.position.set(f.x + dx * 2.6, 2.75, f.z + dz * 2.6);
    K.addFx(g, SON + 0.3, (k, dt, e) => { const t = e.t, u = K.cik((t - T0) / 0.25), er = K.c01((t - SON + 0.02) / 0.3); g.visible = t > T0; for (const m of M) { const s = m.userData.s; m.scale.set(R * 0.42 * s * u, L * 0.92 * u, R * 0.42 * s * u); m.rotation.y += dt * 3; m.material.uniforms.uT.value += dt; m.material.uniforms.uEr.value = er; }
      if (t > T0 && t < SON) for (let i = 0; i < K.qn(12); i++) { const a = K.rnd(-0.34, 0.34), v = K.rnd(11, 19); K.emit(f.x + dx * 2.6, 2.7, f.z + dz * 2.6, { vx: Math.sin(face + a) * v, vz: Math.cos(face + a) * v, vy: K.rnd(-5, -1), color: i % 3 ? '#bce6ff' : '#ffffff', size: K.rnd(0.1, 0.34), life: K.rnd(0.35, 0.7), drag: 0.6 }); } if (t > T0 && t < SON && Math.random() < 0.5) { const d = K.rnd(2, L); K.duman(f.x + dx * d, 0.5, f.z + dz * d, { renk: '#b8d8e6', vx: dx * 3, vz: dz * 3, vy: 0.5, boy: 0.9, a: 0.22 }); } });
    const Lk = [], n = K.LOW ? 26 : 42; for (let i = 0; i < n; i++) { const d = 2 + (i / n) * L, w = (0.35 + d * 0.3) * K.rnd(-1, 1); Lk.push({ x: f.x + dx * d + dz * w, z: f.z + dz * d - dx * w, a: face + K.rnd(-0.5, 0.5), eg: K.rnd(0.2, 0.75), b: K.rnd(0.7, 1.7) * (0.8 + 0.5 * i / n), t: T0 + 0.1 + d / 13 + K.rnd(0, 0.5) }); } kristaller(K, E2, Lk, SON);
    for (let i = 0; i < 4; i++) K.later(() => { vur(K, T, E2, { yon: face, boy: 0.85, dumanRenk: '#a8ccdc' }); K.shakeCam(0.2, 0.18, C.x, C.z); }, H[i] * 1000);
    K.later(() => { patla(K, C, R * 0.9, E2, 0.5); vur(K, T, E2, { boy: 1.6, dumanRenk: '#c0dce8' }); kar(K, C, R, 60, 6); }, SON * 1000);
  },
  ses({ tone, noise, boom, kukre }) { kukre(0.12); noise({ t: 0.55, dur: 1.4, vol: 0.42, f0: 2600, f1: 1200, q: 0.7 }); noise({ t: 0.55, dur: 1.4, vol: 0.2, type: 'highpass', f0: 6000, f1: 4000, q: 1 }); for (let i = 0; i < 10; i++) tone({ type: 'triangle', f0: 1700 + (i * 733) % 1500, t: 0.7 + i * 0.11, dur: 0.16, vol: 0.045 }); boom(1.9, 110, 0.5); for (let i = 0; i < 10; i++) tone({ type: 'sine', f0: 2200 + (i * 977) % 2600, t: 1.9 + i * 0.045, dur: 0.22, vol: 0.05 }); },
};

const sarmal = {
  key: 'j_sarmal', sure: 2.3,
  hareket: (t) => ({ yaw: 6.283 * ara(t, 0.1, 0.7) + 6.283 * ara(t, 1.4, 1.95), y: 0.55 * tut(t, 0.2, 0.7, 1.8, 2.0) - 0.15 * tut(t, 2.0, 2.06, 2.12, 2.28), pitch: 0, fwd: 0 }),
  poz(t, r) { const a = tut(t, 0.05, 0.35, 1.45, 1.75), b = tut(t, 1.5, 1.8, 1.9, 2.0), c = tut(t, 1.94, 2.04, 2.12, 2.28), w = Math.sin(t * 4); r('arm', 'f', -1.2 * a - 1.4 * c); r('armL', 'f', 1.2 * a + 1.4 * c); r('arm', 'r', (0.5 + 0.5 * w) * a + 1.3 * b); r('armL', 'r', (0.5 - 0.5 * w) * a + 1.3 * b); r('fore', 'r', 1.4 * b); r('foreL', 'r', 1.4 * b); r('spine', 'r', 0.15 * a - 0.3 * b + 0.3 * c); r('neck', 'r', -0.2 * b + 0.25 * c); comel(r, 0.5 * b); },
  efekt(S, K) {   // ak ejder çevresinde döner; döndükçe genişler, sonunda göğe fırlar
    const { f, face, follow, T, sk } = S, R = sk.radius, H = sk.hits.map((h) => h[0]), SON = H[4], BOY = 15, ol = Math.min(1, R / 6); K.charge(follow, null, '#bce6ff', 0.4, K.qn(22)); K.halka(f.x, f.z, 3, E1, 0.6, { takip: follow }); let sonIz = 0;
    ejder(K, 'akpul', { sure: SON + 0.6, BOY: BOY * ol, kal: 0.6 * ol, kafaBoy: 2.5 * ol, yele: E2, dolu: (t) => K.cik((t - 0.1) / 0.5), er: (t) => K.c01((t - SON - 0.12) / 0.45), bas: (t) => 4 + 14.5 * t + Math.max(0, t - SON + 0.15) * 14,
      konum: (s, o) => { const c = follow || f, a = face + s * (1 / 2.9), r = 1.1 + (R * 0.72 - 1.1) * K.yum((s - 2) / 14), ucs = 4 + 14.5 * (SON - 0.15), yk = Math.max(0, s - ucs); return o.set(c.x + Math.sin(a) * r * (1 - Math.min(0.5, yk * 0.07)), 1.25 + 0.55 * Math.sin(s * 0.55) + yk * 1.1, c.z + Math.cos(a) * r * (1 - Math.min(0.5, yk * 0.07))); },
      her: (t, a) => { if (t - sonIz > 0.12 && t < SON) { sonIz = t; K.yerIzi(a.x, a.z, 1.0, E2, 1.6); K.duman(a.x, 0.3, a.z, { renk: '#b8d8e6', vy: 0.6, boy: 0.7, a: 0.25 }); } } });
    K.addFx(null, SON, (k, dt, e) => { if (e.t > 0.3) kar(K, follow || f, R, 5, 3); });
    for (let i = 0; i < 4; i++) K.later(() => { const c = follow || f; vur(K, T, E1, { boy: 0.9, dumanRenk: '#a8ccdc' }); K.dalgaDuvar(c.x, c.z, R * (0.6 + 0.1 * i), 1.1, E2, 0.45, { op: 0.25 }); K.shakeCam(0.24, 0.16, c.x, c.z); }, H[i] * 1000);
    K.later(() => { const c = { x: (follow || f).x, z: (follow || f).z }; patla(K, c, R, E1, 0.8); K.sutun(c.x, c.z, 1.5, 12, E1, 0.8, { isik: true, guc: 0.6, cik: 0.08 }); vur(K, T, E1, { boy: 1.7 }); for (const q of cevre(c, 6, 0.4, face)) hilal(K, c, q.a, { hiz: 15, L: R, b: 2.1, renk: E1, guc: 0.6, iz: false }); K.parcalar(c.x, c.z, 18, { tur: 'buz', hiz: 9, yuk: 8, boy: 0.24, r: R * 0.5, h: 1.2 }); kar(K, c, R, 50, 7); }, SON * 1000);
  },
  ses({ tone, noise, boom, kukre }) { kukre(0.1); noise({ t: 0.2, dur: 1.8, vol: 0.26, f0: 700, f1: 2400, q: 1.2 }); [0.5, 0.85, 1.2, 1.6].forEach((t) => noise({ t, dur: 0.22, vol: 0.24, type: 'highpass', f0: 6800, f1: 2000, q: 1 })); boom(2.0, 75, 0.8); kukre(1.9); tone({ type: 'sine', f0: 900, f1: 1800, t: 2.0, dur: 0.6, vol: 0.07 }); },
};

const gazap = {
  key: 'j_gazap', sure: 3.15,
  hareket: (t) => ({ yaw: 0, y: 1.5 * ara(t, 0.25, 0.95) * (1 - Math.pow(ara(t, 2.36, 2.56), 2)) + 0.07 * Math.sin(t * 4.5) * tut(t, 0.9, 1.1, 2.1, 2.3) - 0.2 * tut(t, 2.55, 2.65, 2.85, 3.1), pitch: 0, fwd: 0 }),
  poz(t, r) { const a = tut(t, 0.1, 0.6, 2.2, 2.42), c = tut(t, 2.38, 2.56, 2.85, 3.1); r('arm', 'r', 3.0 * a + 1.25 * c); r('arm', 'f', -0.15 * a); r('armL', 'r', 0.8 * a - 0.6 * c); r('armL', 'f', 1.1 * a + 0.7 * c); r('foreL', 'r', 0.4 * a); r('spine', 'r', 0.3 * a - 0.45 * c); r('neck', 'r', 0.4 * a + 0.2 * c); hamle(r, 0.25 * a + c); },
  efekt(S, K) {   // ejder yerden göğe sarmalla yükselir, sonra düşmanların üstüne dalar
    const { f, face, follow, T, sk } = S, { THREE } = K, R = sk.radius, H = sk.hits.map((h) => h[0]), SON = H[3], C = ileri(f, face, sk.ahead), ol = Math.min(1, R / 6.5), YK = 13 * (0.45 + 0.55 * ol), TS = 1.75, L1 = 26; K.screenDim(0.52, 2500, '#020a18'); K.charge(follow, null, '#bce6ff', 0.6, K.qn(28));
    const g = new THREE.Group(), kap = K.mesh(K.yerKare(), K.yuzey(8, E1, { sx: 5, sy: 1.2, hiz: 2.2, op: 0.5, guc: 1.2 }), 4), ha = K.mesh(K.halkaGeo(0.84), K.yuzey(3, E1, { k: 0.9, sx: 20, sy: 2, hiz: 0.5, op: 0.1, guc: 1.4 }), 3); kap.position.y = YK; ha.position.y = 0.12; g.add(kap, ha); g.position.set(C.x, 0, C.z);
    K.addFx(g, SON + 0.6, (k, dt, e) => { const t = e.t, a = K.cik((t - 0.5) / 0.8), b = K.c01((t - SON) / 0.5); kap.scale.set(R * a + 0.01, 1, R * a + 0.01); kap.rotation.y -= dt * 0.8; kap.material.uniforms.uT.value += dt; kap.material.uniforms.uA.value = 1 - b; ha.scale.set(R * a + 0.01, 1, R * a + 0.01); ha.rotation.y += dt * 0.7; ha.material.uniforms.uT.value += dt; ha.material.uniforms.uA.value = (1 - b) * 0.9; if (t < SON) kar(K, C, R * 1.1, 5, 5); });
    // yol: 0..L1 sarmal yükseliş, sonra tepeden dik dalış
    ejder(K, 'akpul', { sure: SON + 0.55, BOY: 12 * ol, kal: 0.85 * ol, kafaBoy: 3.6 * ol, yele: E2, dolu: (t) => K.cik((t - 0.2) / 0.5), er: (t) => K.c01((t - SON) / 0.5), bas: (t) => (t < TS ? 3 + (L1 - 3) * ara(t, 0.1, TS) * 0.92 + 0.0 : L1 * 0.92 + 0.24 + (YK + 7.5) * Math.pow(K.c01((t - TS) / (SON - TS)), 1.5)),
      konum: (s, o) => { if (s <= L1) { const u = Math.max(0, s) / L1, a = face + s * 0.42, r = R * 0.62 * (1 - 0.6 * u * u); return o.set(C.x + Math.sin(a) * r, 0.2 + YK * 0.92 * Math.pow(u, 1.25) + Math.min(0, s) * 0.3, C.z + Math.cos(a) * r); } const q = s - L1, a = face + L1 * 0.42 + Math.min(2.4, q * 0.42), r = R * 0.248 * Math.max(0, 1 - q / 7), y = q < 3 ? YK * 0.92 + 0.9 * Math.sin(q / 3 * 2.2) : YK * 0.92 + 0.73 - (q - 3) * 1.02; return o.set(C.x + Math.sin(a) * r, Math.max(0.4, y), C.z + Math.cos(a) * r); } });
    for (let i = 0; i < 3; i++) K.later(() => { for (const q of cevre(C, 3, R * 0.6, i * 0.7)) K.sutun(q.x, q.z, 0.6, 6, E1, 0.6, { isik: true, guc: 0.6, cik: 0.1 }); vur(K, T, E2, { boy: 1, dumanRenk: '#a8ccdc' }); K.halka(C.x, C.z, R * (0.6 + 0.15 * i), E2, 0.5); K.shakeCam(0.3, 0.2, C.x, C.z); }, H[i] * 1000);
    const L = [], n = K.LOW ? 34 : 58; for (let i = 0; i < n; i++) { const w = i / n, r = 0.8 + (R - 1) * Math.sqrt(w), a = i * 2.39996; L.push({ x: C.x + Math.sin(a) * r, z: C.z + Math.cos(a) * r, a, eg: K.rnd(0.25, 0.85), b: K.rnd(1.3, 2.9) * (1.2 - 0.4 * w) * (ol < 0.7 ? 0.45 : 1), t: SON + r * 0.02 }); } kristaller(K, E2, L, SON + 0.95);   // darbede buzdan çiçek açar
    K.later(() => { patla(K, C, R, E1, 1.3); K.sutun(C.x, C.z, R * 0.32, 18, E1, 0.9, { isik: true, guc: 0.6, cik: 0.06, son: 0.6 }); K.dalgaDuvar(C.x, C.z, R * 1.3, 3.2, E2, 0.8, { op: 0.35 }); vur(K, T, E1, { boy: 2, dumanRenk: '#c0dce8' }); kar(K, C, R, 90, 10); }, SON * 1000);
    K.later(() => { K.halka(C.x, C.z, R * 1.2, E2, 0.5, { y: 0.6 }); K.flash(C.x, 2, C.z, '#dff4ff', 150, 0.4); K.shakeCam(0.4, 0.25, C.x, C.z); }, (SON + 0.95) * 1000);
  },
  ses({ tone, noise, boom, kukre }) { kukre(0.2); noise({ dur: 2.0, vol: 0.22, f0: 400, f1: 2600, q: 1.1 }); [0.9, 1.3, 1.7].forEach((t) => boom(t, 120, 0.25)); kukre(1.8); noise({ t: 2.15, dur: 0.4, vol: 0.42, f0: 5200, f1: 500, q: 1 }); boom(2.55, 52, 1); noise({ t: 2.55, dur: 1.6, vol: 0.45, type: 'lowpass', f0: 3400, f1: 120, q: 0.7 }); for (let i = 0; i < 14; i++) tone({ type: 'sine', f0: 1900 + (i * 977) % 2600, t: 2.6 + i * 0.06, dur: 0.25, vol: 0.045 }); },
};
export const AK = [pence, nefes, sarmal, gazap];
