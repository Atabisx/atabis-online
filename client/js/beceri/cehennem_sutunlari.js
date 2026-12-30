// 3. CEHENNEM SÜTUNLARI: iki kol yerden göğe çekilir; düşmanların altında yer kabarır ve dev ateş sütunları fışkırır.
import { ara, tut, comel } from './ortak.js';
export default {
  key: 'k_sutun', sure: 2.35,
  hareket: (t) => ({ yaw: 0, y: -0.17 * tut(t, 0.05, 0.3, 0.5, 0.72) + 0.55 * tut(t, 0.62, 0.95, 1.72, 1.9), pitch: 0, fwd: 0 }),
  poz(t, r) {
    const lo = tut(t, 0.02, 0.3, 0.48, 0.7), up = tut(t, 0.5, 0.82, 1.62, 1.8), nb = t > 0.8 && t < 1.6 ? 0.18 * Math.sin((t - 0.8) * 25) : 0, dn = tut(t, 1.68, 1.84, 2.0, 2.3);
    r('arm', 'r', 0.55 * lo + (2.45 + nb) * up + 1.3 * dn); r('armL', 'r', 0.55 * lo + (2.45 - nb) * up + 1.3 * dn); r('arm', 'f', -0.35 * lo - 0.75 * up - 0.7 * dn); r('armL', 'f', 0.35 * lo + 0.75 * up + 0.7 * dn);
    r('fore', 'r', 0.5 * lo + 0.35 * up); r('foreL', 'r', 0.5 * lo + 0.35 * up); r('spine', 'r', -0.5 * lo + 0.3 * up - 0.2 * dn); r('neck', 'r', 0.15 * lo + 0.28 * up); comel(r, lo);
  },
  efekt(S, K) {
    const { f, face, follow, T, sk } = S, R = sk.radius, C = { x: f.x + Math.sin(face) * sk.ahead, z: f.z + Math.cos(face) * sk.ahead }, H = sk.hits.map((h) => h[0]), P = T.slice(0, 4).map((t) => t.canli || t);
    for (let i = P.length; i < 4; i++) { const a = face + 0.8 + i * 1.571; P.push({ x: C.x + Math.sin(a) * R * 0.62, z: C.z + Math.cos(a) * R * 0.62 }); }
    const y = K.mesh(K.yerKare(), K.yuzey(8, 'kor', { sx: 6, sy: 1, hiz: 3, op: 0.5, guc: 1.3 }), 2), g = new K.THREE.Group(); y.position.y = 0.09; y.scale.set(R, 1, R); g.add(y); g.position.set(C.x, 0, C.z);   // zeminde dönen lav girdabı
    K.addFx(g, 2.5, (k, dt, e) => { const u = y.material.uniforms; u.uT.value += dt; u.uA.value = Math.min(1, e.t * 2.2) * K.c01((2.5 - e.t) / 0.5) * 0.9; if (e.t > 0.2 && e.t < 2) for (let i = 0; i < K.qn(3); i++) { const a = Math.random() * 6.283, r = R * Math.sqrt(Math.random()); K.emit(C.x + Math.sin(a) * r, 0.1, C.z + Math.cos(a) * r, { vy: K.rnd(1, 4), color: K.RENK.ates[1 + i % 3], size: K.rnd(0.06, 0.18), life: K.rnd(0.5, 1.1), drag: 0.6, gravity: -0.8 }); } });
    K.halka(C.x, C.z, R, 'kor', 0.8); K.charge(follow, null, '#ff7a14', 0.5, K.qn(20)); K.screenDim(0.28, 1700, '#1a0500');
    const patla = (p, r, h, i) => { K.sutun(p.x, p.z, r, h, 'ates', 0.95 + r * 0.12, { cik: 0.16, guc: 1.3 }); K.yerIzi(p.x, p.z, r * 2.3, 'ates', 3); K.halka(p.x, p.z, r * 3, 'ates', 0.45); K.parcalar(p.x, p.z, 7 + r * 5, { renk: 'kor', hiz: 4 + r * 2, yuk: 9 + r * 2, boy: 0.13 + r * 0.06, r: r * 0.7 }); K.flash(p.x, 2, p.z, '#ff7a14', 110 + 70 * r, 0.5); K.shakeCam(0.25 + 0.2 * r, 0.2, p.x, p.z);
      for (let q = 0; q < 3 + r * 2; q++) K.later(() => K.duman(p.x + K.rnd(-r, r) * 0.6, h * K.rnd(0.55, 0.9), p.z + K.rnd(-r, r) * 0.6, { renk: '#1a1110', vy: 2.6, boy: r * 0.95, a: 0.55, sure: 1.6 }), q * 90); for (let q = 0; q < K.qn(22 + 12 * r); q++) K.emit(p.x + K.rnd(-r, r), K.rnd(0, 1), p.z + K.rnd(-r, r), { vx: K.rnd(-2, 2), vy: K.rnd(6, 14), vz: K.rnd(-2, 2), color: K.RENK.ates[1 + q % 3], size: K.rnd(0.08, 0.28), life: K.rnd(0.5, 1.1), drag: 0.8, gravity: 5 }); };
    P.forEach((p, i) => { K.later(() => K.yerIzi(p.x, p.z, 1.3, 'ates', 1.0), (H[i] - 0.3) * 1000); K.later(() => { patla(p, 0.95, 6.5, i); for (const t of T) { const q = t.canli || t; if (Math.hypot(q.x - p.x, q.z - p.z) < 1.8) K.carp(t, 'ates', { boy: 1.3 }); } }, H[i] * 1000); });
    K.later(() => { K.yerIzi(C.x, C.z, R * 0.7, 'ates', 1.2); }, (H[4] - 0.35) * 1000);
    K.later(() => { patla(C, 2.1, 11.5, 4); K.dalgaDuvar(C.x, C.z, R * 1.05, 1.5, 'ates', 0.6); for (const t of T) K.carp(t, 'ates', { boy: 1.5 }); }, H[4] * 1000);
  },
  ses({ tone, noise, boom }) { tone({ type: 'sawtooth', f0: 45, f1: 80, dur: 0.8, vol: 0.25, filter: 260 }); [0.8, 1.05, 1.3, 1.55].forEach((t, i) => { boom(t, 95 - i * 6, 0.38); noise({ t, dur: 0.5, vol: 0.24, f0: 700, f1: 2600, q: 0.8 }); }); boom(1.95, 72, 0.75); noise({ t: 1.95, dur: 1.4, vol: 0.4, type: 'lowpass', f0: 2200, f1: 300, q: 0.8 }); },
};
