// 4. BUZ KIYAMETİ: silah yere saplanır, çevreye dalga dalga buz kristalleri büyür ve düşmanı dondurur; sonra hepsi parçalanır.
import { ara, tut, comel } from './ortak.js';
export default {
  key: 'k_buz', sure: 2.1,
  hareket: (t) => ({ yaw: 3.1416 * 2 * ara(t, 0.08, 0.46), y: 0.9 * Math.sin(Math.PI * ara(t, 0.1, 0.56)) - 0.2 * tut(t, 0.52, 0.6, 1.36, 1.56), pitch: 0, fwd: 0 }),
  poz(t, r) {
    const up = tut(t, 0.02, 0.3, 0.46, 0.56), sp = tut(t, 0.48, 0.58, 1.34, 1.5), ac = tut(t, 1.4, 1.56, 1.75, 2.05);
    r('arm', 'r', 2.5 * up + 0.95 * sp + 0.6 * ac); r('armL', 'r', 2.4 * up + 0.95 * sp + 0.6 * ac); r('fore', 'r', 1.0 * up + 0.45 * sp); r('foreL', 'r', 1.0 * up + 0.45 * sp); r('arm', 'f', 0.3 * sp - 1.25 * ac); r('armL', 'f', -0.3 * sp + 1.25 * ac);
    r('spine', 'r', 0.22 * up - 0.5 * sp + 0.18 * ac); r('neck', 'r', -0.1 * sp + 0.15 * ac); comel(r, sp);
  },
  efekt(S, K) {
    const { f, face, follow, T, sk, caster } = S, R = sk.radius, t0 = sk.hits[0][0], t1 = sk.hits[1][0], { THREE } = K;
    K.silahIzi(caster, 'buz', 0.12, 0.6, { omur: 0.22, guc: 1.4 }); K.charge(follow, null, '#8fdcf8', 0.4, K.qn(18));
    K.addFx(null, 0.5, (k, dt, e) => { const c = follow || f, a0 = e.t * 14; for (let i = 0; i < K.qn(4); i++) { const a = a0 + i * 1.57, r = 2.6 * (1 - k); K.emit(c.x + Math.sin(a) * r, 0.3 + k * 1.6, c.z + Math.cos(a) * r, { color: i % 2 ? '#8fdcf8' : '#ffffff', size: 0.16, life: 0.4, drag: 2 }); } });
    const n = K.qn(K.LOW ? 46 : 74), mat = K.kati(0, 'buz', { guc: 1.05 }), m = new THREE.InstancedMesh(K.kristalGeo(), mat, n), g = new THREE.Group(), Q = []; m.frustumCulled = false; m.renderOrder = 3; g.add(m); g.position.set(f.x, 0, f.z);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e0 = new THREE.Euler(), p = new K.V3(), s = new K.V3();
    for (let i = 0; i < n; i++) { const w = i / n, r = 1.25 + (R - 1.6) * Math.sqrt(w) + K.rnd(-0.25, 0.25), a = i * 2.39996 + K.rnd(-0.2, 0.2), dik = i % 5 === 0; Q.push({ x: Math.sin(a) * r, z: Math.cos(a) * r, a, eg: dik ? K.rnd(0, 0.15) : K.rnd(0.25, 0.75), b: (dik ? K.rnd(1.7, 2.7) : K.rnd(0.7, 1.5)) * (1.15 - 0.35 * w), t: t0 + r * 0.055, y: K.rnd(0, 6) }); }
    K.addFx(g, t1 + 0.12, (k, dt, e) => { g.visible = e.t > t0; if (!g.visible) return; g.position.set(f.x, 0, f.z); const ti = K.c01((e.t - t1 + 0.22) / 0.22);
      Q.forEach((c, i) => { const u = K.c01((e.t - c.t) / 0.16), b = c.b * (u < 1 ? 1.18 * K.cik(u, 2) : 1 + 0.18 * Math.exp(-(e.t - c.t - 0.16) * 14)); e0.set(c.eg * Math.cos(c.a), c.y, -c.eg * Math.sin(c.a), 'XZY'); q.setFromEuler(e0); m.setMatrixAt(i, M.compose(p.set(c.x + ti * K.rnd(-0.03, 0.03), -0.06, c.z + ti * K.rnd(-0.03, 0.03)), q, s.set(b * 0.85, Math.max(0.001, b), b * 0.85))); });
      m.instanceMatrix.needsUpdate = true; mat.uniforms.uGuc.value = 1.05 + 1.1 * ti; if (e.t > t1 + 0.03) g.visible = false; }, { onEnd: () => m.dispose() });
    K.later(() => { K.yerIzi(f.x, f.z, R * 0.98, 'buz', 2.8, { guc: 1.1 }); K.halka(f.x, f.z, R * 1.1, 'buz', 0.6); K.dalgaDuvar(f.x, f.z, R, 1.1, 'buz', 0.55, { op: 0.4 }); K.dumanHalka(f.x, f.z, 1, 16, { renk: '#b8d8e6', hiz: 7, a: 0.3, sure: 1.7, boy: 0.9 }); K.flash(f.x, 1.5, f.z, '#8fdcf8', 130, 0.5); K.shakeCam(0.45, 0.28, f.x, f.z); }, t0 * 1000);
    for (const t of T) { const c = t.canli || t, d = Math.hypot(c.x - f.x, c.z - f.z); K.later(() => K.carp(t, 'buz', { boy: 1.1, dumanRenk: '#a8ccdc' }), (t0 + d * 0.055) * 1000); K.later(() => { K.carp(t, 'buz', { boy: 1.6, dumanRenk: '#c0dce8' }); K.parcalar(c.x, c.z, 9, { tur: 'buz', hiz: 6, yuk: 6, boy: 0.24, h: 1.5 }); }, t1 * 1000); }
    K.later(() => { for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.5, r = R * 0.5; K.parcalar(f.x + Math.sin(a) * r, f.z + Math.cos(a) * r, K.LOW ? 9 : 16, { tur: 'buz', hiz: 6, yuk: 8, boy: 0.26, r: R * 0.42, h: 1.4, sure: 1.3 }); } K.halka(f.x, f.z, R * 1.2, 'buz', 0.5, { y: 0.8 }); K.dumanHalka(f.x, f.z, R * 0.4, 14, { renk: '#c4dfea', hiz: 4, a: 0.3, boy: 1.2, sure: 1.5 });
      for (let i = 0; i < K.qn(80); i++) { const a = Math.random() * 6.283, r = R * Math.sqrt(Math.random()); K.emit(f.x + Math.sin(a) * r, K.rnd(0.2, 2), f.z + Math.cos(a) * r, { vx: Math.sin(a) * K.rnd(0, 4), vy: K.rnd(1, 5), vz: Math.cos(a) * K.rnd(0, 4), color: i % 3 ? '#8fdcf8' : '#ffffff', size: K.rnd(0.05, 0.16), life: K.rnd(0.6, 1.5), drag: 1.4, gravity: 3 }); } K.flash(f.x, 2, f.z, '#c8f0ff', 170, 0.45); K.shakeCam(0.5, 0.3, f.x, f.z); }, t1 * 1000);
  },
  ses({ tone, noise, sh, boom }) { sh(0.3, 9000, 4000); boom(0.56, 110, 0.4); for (let i = 0; i < 9; i++) { noise({ t: 0.58 + i * 0.035, dur: 0.12, vol: 0.2, type: 'highpass', f0: 5200 - i * 260, q: 2 }); tone({ type: 'triangle', f0: 1900 + (i * 733) % 1300, t: 0.6 + i * 0.04, dur: 0.18, vol: 0.05 }); } boom(1.5, 120, 0.4); for (let i = 0; i < 14; i++) tone({ type: 'sine', f0: 2200 + (i * 977) % 2600, t: 1.5 + i * 0.045, dur: 0.22, vol: 0.05 }); noise({ t: 1.5, dur: 0.6, vol: 0.34, type: 'highpass', f0: 6500, f1: 2200, q: 0.8 }); },
};
