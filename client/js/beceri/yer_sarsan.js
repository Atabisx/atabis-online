// 7. YER SARSAN: yükseğe sıçrar, silahını iki eliyle yere indirir; zemin yarılır, kaya levhaları kalkar, şok dalgası yayılır.
import { ara, tut, comel } from './ortak.js';
export default {
  key: 'k_sok', sure: 1.85,
  hareket(t) { const u = t < 0.18 ? 0 : t < 0.78 ? (t - 0.18) / 0.6 : 1, z = u < 0.55 ? Math.sin(u / 0.55 * 1.571) : 1 - Math.pow((u - 0.55) / 0.45, 2.4); return { yaw: 0, y: u >= 1 ? -0.22 * tut(t, 0.76, 0.8, 1.3, 1.7) : 2.5 * z - 0.18 * tut(t, 0, 0.12, 0.16, 0.24), pitch: -0.25 * tut(t, 0.3, 0.52, 0.6, 0.74) + 0.2 * tut(t, 0.68, 0.79, 1.1, 1.5), fwd: 0.9 * ara(t, 0.2, 0.78) - 0.9 * ara(t, 1.4, 1.8) }; },
  poz(t, r) {
    const ha = tut(t, 0, 0.12, 0.17, 0.26), up = tut(t, 0.2, 0.44, 0.64, 0.76), dn = tut(t, 0.68, 0.79, 1.3, 1.75);
    r('arm', 'r', -0.6 * ha + 3.0 * up + 0.6 * dn); r('armL', 'r', -0.6 * ha + 2.8 * up + 0.6 * dn); r('arm', 'f', 0.25 * up + 0.25 * dn); r('armL', 'f', -0.3 * up - 0.3 * dn); r('fore', 'r', 0.7 * up); r('foreL', 'r', 0.7 * up);
    r('spine', 'r', -0.35 * ha + 0.38 * up - 0.6 * dn); r('neck', 'r', 0.1 * up + 0.4 * dn); comel(r, 0.9 * ha + 1.1 * dn); r('upL', 'r', 0.9 * up); r('legL', 'r', -1.5 * up); r('upR', 'r', 0.3 * up); r('legR', 'r', -1.3 * up);
  },
  efekt(S, K) {
    const { f, face, follow, T, sk, caster } = S, R = sk.radius, t0 = sk.hits[0][0], t1 = sk.hits[1][0], { THREE } = K, P = { x: f.x + Math.sin(face) * 1.3, z: f.z + Math.cos(face) * 1.3 };
    K.silahIzi(caster, 'altin', 0.4, 0.84, { omur: 0.24, guc: 1.6 }); K.later(() => { K.dumanHalka(f.x, f.z, 0.5, 8, { renk: '#4a3c2c', hiz: 3.5 }); K.halka(f.x, f.z, 1.8, 'toprak', 0.35); }, 190);
    // halka boyunca kalkıp inen kaya levhaları: dalga geçerken sırayla yükselir
    const n = K.qn(K.LOW ? 26 : 44), mat = K.kati(2, 'toprak', { guc: 1.0 }), m = new THREE.InstancedMesh(K.kayaGeo(), mat, n), g = new THREE.Group(), Q = [], M = new THREE.Matrix4(), q = new THREE.Quaternion(), e0 = new THREE.Euler(), p = new K.V3(), s = new K.V3(); m.frustumCulled = false; m.renderOrder = 3; g.add(m); g.position.set(P.x, 0, P.z);
    for (let i = 0; i < n; i++) { const w = (i + 0.5) / n, r = 1.0 + (R - 1.2) * Math.pow(w, 0.6), a = i * 2.39996; Q.push({ x: Math.sin(a) * r, z: Math.cos(a) * r, a, t: t0 + r * 0.045, b: K.rnd(0.35, 0.75) * (1.25 - 0.5 * w), y: Math.random() * 6 }); }
    K.addFx(g, t0 + 1.75, (k, dt, e) => { g.visible = e.t > t0; if (!g.visible) return; mat.uniforms.uEr.value = 0;
      Q.forEach((c, i) => { const u = e.t - c.t, h = u < 0 ? 0 : K.cik(u / 0.13, 2) * (1 - K.yum((u - 0.75) / 0.7)); e0.set(0.75 * Math.cos(c.a), c.y, -0.75 * Math.sin(c.a), 'XZY'); q.setFromEuler(e0); m.setMatrixAt(i, M.compose(p.set(c.x, c.b * (1.15 * h - 0.85), c.z), q, s.set(c.b * 0.75, h > 0 ? c.b * 1.5 : 0.001, c.b * 0.55))); }); m.instanceMatrix.needsUpdate = true; }, { onEnd: () => m.dispose() });
    K.later(() => { K.yerIzi(P.x, P.z, R * 0.95, 'altin', 3.4, { guc: 1.7 }); K.halka(P.x, P.z, R * 1.15, 'altin', 0.5, { guc: 1.5 }); K.dalgaDuvar(P.x, P.z, R * 1.1, 1.7, 'toprak', 0.65, { op: 0.9, guc: 1.0 }); K.dumanHalka(P.x, P.z, 1, 22, { renk: '#5a4836', hiz: 9, a: 0.55, boy: 1.0, sure: 1.6 }); K.parcalar(P.x, P.z, 24, { renk: 'toprak', hiz: 8, yuk: 10, boy: 0.2 }); K.flash(P.x, 1.2, P.z, '#ffb82e', 190, 0.5); K.shakeCam(0.85, 0.45, P.x, P.z); K.carp({ x: P.x, z: P.z }, 'altin', { boy: 2.2, y: 0.4 }); }, t0 * 1000);
    K.later(() => { K.halka(P.x, P.z, R * 1.3, 'altin', 0.6, { ic: 0.78, guc: 1.4 }); K.dalgaDuvar(P.x, P.z, R * 1.2, 0.9, 'toprak', 0.6, { op: 0.8 }); K.shakeCam(0.4, 0.3, P.x, P.z); }, t1 * 1000);
    for (const t of T) { const c = t.canli || t, d = Math.hypot(c.x - P.x, c.z - P.z); K.later(() => K.carp(t, 'altin', { boy: 1.4, yon: Math.atan2(c.x - P.x, c.z - P.z), dumanRenk: '#4a3a2a' }), (t0 + d * 0.045) * 1000); K.later(() => K.carp(t, 'toprak', { boy: 0.9, y: 0.6 }), (t1 + d * 0.03) * 1000); }
  },
  ses({ tone, noise, sh, boom }) { noise({ dur: 0.25, t: 0.18, vol: 0.2, f0: 500, f1: 1800, q: 1 }); sh(0.66, 6000, 900); boom(0.79, 72, 0.95); noise({ t: 0.8, dur: 1.3, vol: 0.42, type: 'lowpass', f0: 1100, f1: 120, q: 0.8 }); boom(1.12, 55, 0.5); for (let i = 0; i < 7; i++) noise({ t: 0.95 + i * 0.09, dur: 0.08, vol: 0.12, f0: 700 + (i * 311) % 900, q: 2 }); },
};
