// 10. GÖĞE SAVURAN: alçaktan dalıp aşağıdan yukarı savurur, düşman havaya uçar; peşinden sıçrayıp havada yere çakar.
import { ara, tut, comel, hamle } from './ortak.js';
export default {
  key: 'k_savur', sure: 1.85,
  hareket(t) { const h = tut(t, 0.36, 0.62, 0.94, 1.12); return { yaw: -0.5 * tut(t, 0.04, 0.24, 0.32, 0.42) + 6.283 * ara(t, 0.42, 0.78), y: 2.0 * h - 0.25 * tut(t, 0.04, 0.22, 0.32, 0.4) - 0.2 * tut(t, 1.08, 1.15, 1.35, 1.75), pitch: 0.25 * tut(t, 1.0, 1.12, 1.3, 1.6), fwd: 0.9 * ara(t, 0.14, 0.36) + 0.4 * ara(t, 0.6, 1.1) - 1.3 * ara(t, 1.4, 1.82) }; },
  poz(t, r) {
    const al = tut(t, 0.02, 0.22, 0.32, 0.41), yu = tut(t, 0.34, 0.45, 0.66, 0.84), ka = tut(t, 0.72, 0.9, 0.98, 1.08), dn = tut(t, 1.0, 1.12, 1.35, 1.75);
    r('arm', 'r', -0.75 * al + 2.6 * yu + 2.9 * ka + 0.7 * dn); r('arm', 'f', -0.35 * al + 0.2 * yu); r('arm', 'u', 0.5 * dn); r('fore', 'r', 0.2 * al + 0.6 * ka); r('armL', 'r', 0.7 * al - 0.5 * yu + 2.6 * ka + 0.6 * dn); r('armL', 'f', 0.4 * al + 0.9 * yu);
    r('spine', 'r', -0.6 * al + 0.35 * yu + 0.25 * ka - 0.5 * dn); r('spine', 'u', -0.4 * al + 0.35 * yu); r('neck', 'r', 0.45 * al + 0.1 * yu + 0.3 * dn); comel(r, 1.1 * al); hamle(r, dn); r('upR', 'r', 1.1 * yu); r('legR', 'r', -1.5 * yu); r('legL', 'r', -0.5 * yu);
  },
  efekt(S, K) {
    const { f, face, follow, T, sk, caster } = S, t0 = sk.hits[0][0], t1 = sk.hits[1][0], dx = Math.sin(face), dz = Math.cos(face), P = { x: f.x + dx * sk.ahead, z: f.z + dz * sk.ahead }, { THREE } = K;
    K.silahIzi(caster, 'ruzgar', 0.24, 0.8, { omur: 0.26, guc: 1.4 }); K.silahIzi(caster, 'altin', 0.95, 1.2, { omur: 0.22, guc: 1.6 });
    const hilal = (yukari, bas, dur, renk, b) => { const g = new THREE.Group(), e = new THREE.Group(), m = K.mesh(K.hilalGeo(2.5, 0.6), K.yuzey(1, renk, { guc: yukari ? 0.9 : 1.4, op: 0.35, hiz: 3 }), 7); m.rotation.x = yukari ? -1.571 : 1.571; m.rotation.y = 0; m.scale.set(b * 0.8, 1, b); e.add(m); g.add(e); g.rotation.y = face; g.position.set(P.x - dx * 0.4, 0, P.z - dz * 0.4);
      K.addFx(g, bas + dur, (k, dt, q) => { const t = q.t - bas, u = K.c01(t / dur); g.visible = t > 0; const c = K.cik(u, 2.2); e.position.y = yukari ? 0.6 + 4.2 * c : 3.6 - 3.0 * c; m.material.uniforms.uT.value += dt; m.material.uniforms.uEr.value = K.c01((u - 0.45) / 0.55); const s = 0.6 + 0.5 * c; e.scale.setScalar(s); }); };
    hilal(true, t0 - 0.03, 0.5, 'ruzgar', 2.4); hilal(false, t1 - 0.12, 0.3, 'altin', 2.6);
    K.later(() => { K.sutun(P.x, P.z, 1.35, 5.4, 'ruzgar', 0.7, { op: 0.5, cik: 0.14, hiz: 4, guc: 0.6, a: 0.45 }); K.halka(P.x, P.z, 3.4, 'ruzgar', 0.45); K.dumanHalka(P.x, P.z, 0.6, 12, { renk: '#6a6458', hiz: 5, a: 0.42, boy: 0.7 }); K.parcalar(P.x, P.z, 12, { renk: 'toprak', hiz: 3, yuk: 12, boy: 0.14 }); K.yerIzi(P.x, P.z, 1.7, 'toprak', 2); K.flash(P.x, 1.6, P.z, '#a8d4e8', 130, 0.35); K.shakeCam(0.45, 0.25, P.x, P.z); for (const t of T) K.carp(t, 'ruzgar', { boy: 1.5, y: 1.3 });
      for (let i = 0; i < K.qn(40); i++) { const a = Math.random() * 6.283, r = K.rnd(0.2, 1.4); K.emit(P.x + Math.sin(a) * r, K.rnd(0, 1), P.z + Math.cos(a) * r, { vx: Math.cos(a) * 3, vy: K.rnd(5, 13), vz: -Math.sin(a) * 3, color: K.RENK.ruzgar[2 + (i & 1)], size: K.rnd(0.06, 0.2), life: K.rnd(0.4, 0.8), drag: 1.4 }); } }, t0 * 1000);
    K.later(() => { for (const t of T) K.carp(t, 'altin', { boy: 1.7, y: 1.2 }); }, (t1 - 0.06) * 1000);
    K.later(() => { K.yerIzi(P.x, P.z, 3.0, 'altin', 2.8, { guc: 1.6 }); K.halka(P.x, P.z, 4.8, 'altin', 0.5, { guc: 1.5 }); K.dalgaDuvar(P.x, P.z, 4, 1.2, 'toprak', 0.55, { op: 0.8 }); K.dumanHalka(P.x, P.z, 0.8, 14, { renk: '#5a4a38', hiz: 7, a: 0.5 }); K.parcalar(P.x, P.z, 18, { renk: 'toprak', hiz: 7, yuk: 8, boy: 0.17 }); K.flash(P.x, 1, P.z, '#ffb82e', 170, 0.45); K.shakeCam(0.7, 0.38, P.x, P.z); }, t1 * 1000);
  },
  ses({ tone, noise, sh, boom }) { noise({ t: 0.1, dur: 0.2, vol: 0.15, f0: 400, f1: 1500, q: 1 }); sh(0.34, 5000, 9000); noise({ t: 0.4, dur: 0.5, vol: 0.32, f0: 700, f1: 4800, q: 1.4 }); boom(0.42, 120, 0.4); sh(1.0, 9000, 1500); boom(1.12, 78, 0.8); noise({ t: 1.12, dur: 0.8, vol: 0.34, type: 'lowpass', f0: 1800, f1: 150, q: 0.8 }); },
};
