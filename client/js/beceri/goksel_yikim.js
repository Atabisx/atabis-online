// 8. GÖKSEL YIKIM: gökte enerji kapısı açılır, dev bir enerji küresi kuyruğuyla düşer ve ortalığı yerle bir eder.
import { ara, tut, hamle } from './ortak.js';
export default {
  key: 'k_gok', sure: 2.9,
  hareket: (t) => ({ yaw: 0, y: 0.8 * tut(t, 0.25, 0.8, 1.86, 1.98) + 0.08 * Math.sin(t * 5) * tut(t, 0.7, 0.9, 1.7, 1.9) - 0.18 * tut(t, 1.94, 2.03, 2.4, 2.8), pitch: 0, fwd: 0 }),
  poz(t, r) {
    const up = tut(t, 0.05, 0.5, 1.8, 1.94), dn = tut(t, 1.84, 1.99, 2.4, 2.8), ti = up * 0.04 * Math.sin(t * 40) * ara(t, 0.9, 1.7);
    r('arm', 'r', 2.95 * up + 1.35 * dn + ti); r('arm', 'f', -0.15 * up); r('armL', 'f', 1.15 * up + 0.6 * dn); r('armL', 'r', 0.55 * up - 0.6 * dn); r('foreL', 'r', 0.5 * up);
    r('spine', 'r', 0.3 * up - 0.4 * dn); r('neck', 'r', 0.35 * up + 0.2 * dn); hamle(r, 0.35 * up + dn);
  },
  efekt(S, K) {
    const { f, face, follow, T, sk, caster } = S, R = sk.radius, t0 = sk.hits[0][0], t1 = sk.hits[1][0], C = { x: f.x + Math.sin(face) * sk.ahead, z: f.z + Math.cos(face) * sk.ahead }, { THREE } = K, Y = 9.5, g = new THREE.Group(); g.position.set(C.x, 0, C.z);
    K.screenDim(0.5, 2100, '#06021a'); K.charge(follow, null, '#9a62ff', 0.5, K.qn(26));
    const kapi = K.mesh(K.yerKare(), K.yuzey(8, 'mor', { sx: 5, sy: 1.2, hiz: 3.4, op: 0.55, guc: 1.5 }), 5); kapi.position.y = Y; g.add(kapi);   // gökteki kapı
    const isaret = K.mesh(K.halkaGeo(0.84), K.yuzey(3, 'mor', { k: 0.9, sx: 20, sy: 2, hiz: 0.5, op: 0.1, guc: 1.4 }), 3); isaret.position.y = 0.12; g.add(isaret);
    const dus = new THREE.Group(), top1 = K.mesh(K.kure(), K.yuzey(5, 'mor', { sx: 8, sy: 5, hiz: 1.8, op: 0.6, guc: 0.85 }), 8), top2 = K.mesh(K.kure(), K.yuzey(5, 'mor', { sx: 6, sy: 3, hiz: -1.4, op: 0, guc: 1.0, a: 0.6 }), 7), kuy = K.mesh(K.silindir(), K.yuzey(0, 'mor', { k: 0.85, sx: 6, sy: 1.6, hiz: 3.4, op: 0.5, guc: 1.4 }), 6); top1.scale.setScalar(1.7); top2.scale.setScalar(2.25); kuy.scale.set(2.1, 10, 2.1); kuy.position.y = -0.4; dus.add(kuy, top2, top1); g.add(dus);
    let vur = false; const DS = 0.55;
    K.addFx(g, t0 + 0.75, (k, dt, e) => {
      const t = e.t, a = K.cik((t - 0.35) / 0.6), kp = K.c01((t - t0) / 0.6); kapi.material.uniforms.uT.value += dt; kapi.scale.set(R * 0.95 * a + 0.01, 1, R * 0.95 * a + 0.01); kapi.material.uniforms.uA.value = 1 - kp; kapi.rotation.y -= dt * 0.8;
      isaret.material.uniforms.uT.value += dt; isaret.rotation.y += dt; const d = K.c01((t - 0.4) / (t0 - 0.4)); isaret.scale.set(R * (1.05 - 0.75 * d), 1, R * (1.05 - 0.75 * d)); isaret.visible = t < t0; isaret.material.uniforms.uA.value = Math.min(1, t * 1.5) * 0.85;
      const u = K.c01((t - t0 + DS) / DS); dus.visible = t > t0 - DS - 0.5 && t < t0; const bk = K.cik((t - t0 + DS + 0.5) / 0.5); dus.position.y = Y + 0.4 - (Y - 0.9) * Math.pow(u, 1.7); dus.scale.set(bk, bk, bk); kuy.scale.y = 0.6 + 10 * u; for (const m of [top1, top2, kuy]) m.material.uniforms.uT.value += dt;
      if (t > 0.5 && t < t0) for (let i = 0; i < K.qn(4); i++) { const q = Math.random() * 6.283, r = R * K.rnd(0.3, 1); K.emit(C.x + Math.sin(q) * r, 0.1, C.z + Math.cos(q) * r, { vx: -Math.sin(q) * r * 0.5, vz: -Math.cos(q) * r * 0.5, vy: K.rnd(3, 8), color: K.RENK.mor[1 + i % 3], size: K.rnd(0.08, 0.22), life: K.rnd(0.6, 1.1), drag: 0.4, gravity: -2 }); }
      if (u > 0 && u < 1) for (let i = 0; i < K.qn(6); i++) K.emit(C.x + K.rnd(-1, 1), dus.position.y + K.rnd(0, 2), C.z + K.rnd(-1, 1), { vx: K.rnd(-3, 3), vy: K.rnd(4, 9), vz: K.rnd(-3, 3), color: K.RENK.mor[1 + i % 3], size: K.rnd(0.14, 0.4), life: 0.5, drag: 1.5 });
      if (t >= t0 && !vur) { vur = true; patla(); }
    });
    const patla = () => {
      K.sutun(C.x, C.z, R * 0.36, 16, 'mor', 0.8, { isik: true, cik: 0.07, son: 0.55 }); K.yerIzi(C.x, C.z, R * 0.95, 'mor', 3.6, { guc: 1.8 }); K.halka(C.x, C.z, R * 1.35, 'mor', 0.55, { guc: 1.6 }); K.dalgaDuvar(C.x, C.z, R * 1.2, 3.0, 'mor', 0.7, { op: 0.5, guc: 1.3 });
      const d = K.mesh(K.kure(), K.yuzey(5, 'mor', { sx: 10, sy: 5, hiz: 1.2, op: 0.4, guc: 0.9, a: 0.8 }), 7), dg = new THREE.Group(); dg.add(d); dg.position.set(C.x, 0, C.z); K.addFx(dg, 0.6, (k, dt) => { const s = R * (0.15 + 0.62 * K.cik(k)); d.scale.set(s, s * 0.72, s); d.material.uniforms.uT.value += dt; d.material.uniforms.uEr.value = K.yum((k - 0.15) / 0.85); });
      K.parcalar(C.x, C.z, 30, { renk: 'mor', hiz: 10, yuk: 12, boy: 0.26, r: 1.4 }); K.dumanHalka(C.x, C.z, 1.4, 20, { renk: '#1c1630', hiz: 10, a: 0.55, boy: 1.2, sure: 1.7 }); K.flash(C.x, 2.5, C.z, '#9a62ff', 330, 0.7); K.shakeCam(1.0, 0.55, C.x, C.z); for (const t of T) K.carp(t, 'mor', { boy: 1.8 });
      for (let i = 0; i < K.qn(60); i++) { const a = Math.random() * 6.283, s = K.rnd(4, 14); K.emit(C.x, 0.6, C.z, { vx: Math.sin(a) * s, vy: K.rnd(2, 13), vz: Math.cos(a) * s, color: K.RENK.mor[1 + i % 3], size: K.rnd(0.1, 0.34), life: K.rnd(0.5, 1.2), drag: 1.3, gravity: 6 }); }
    };
    K.later(() => { K.halka(C.x, C.z, R * 1.5, 'mor', 0.6, { ic: 0.8, y: 0.5 }); for (let i = 0; i < 5; i++) { const a = i * 1.257 + face; K.yildirim((o) => o.set(C.x, K.yer(C.x, C.z) + 0.6, C.z), (o) => { const x = C.x + Math.sin(a) * R * 0.95, z = C.z + Math.cos(a) * R * 0.95; return o.set(x, K.yer(x, z) + 0.15, z); }, 0.4, 'mor', { en: 0.26, dal: 2 }); } for (const t of T) K.carp(t, 'mor', { boy: 1.1 }); }, t1 * 1000);
  },
  ses({ tone, noise, boom }) { tone({ type: 'sine', f0: 90, f1: 320, dur: 1.5, vol: 0.2 }); tone({ type: 'sawtooth', f0: 55, f1: 110, dur: 1.6, vol: 0.14, filter: 420 }); noise({ t: 1.5, dur: 0.55, vol: 0.35, f0: 5200, f1: 500, q: 1.2 }); boom(2.0, 60, 1); noise({ t: 2.0, dur: 1.8, vol: 0.5, type: 'lowpass', f0: 3400, f1: 110, q: 0.7 }); [0, 7, 12].forEach((n) => tone({ type: 'sine', f0: 220 * Math.pow(2, n / 12), t: 2.05, dur: 1.5, vol: 0.07 })); boom(2.35, 85, 0.4); },
};
