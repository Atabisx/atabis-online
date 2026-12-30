// 1. KIZIL DALGA: iki kılıç savuruşu; ikincisinden çıkan kızıl enerji hilali yeri yararak ilerler, değdiği düşmanda patlar.
import { ara, tut, hamle } from './ortak.js';
export default {
  key: 'k_dalga', sure: 1.45,
  hareket: (t) => ({ yaw: 0.5 * tut(t, 0, 0.2, 0.26, 0.36) - 0.45 * tut(t, 0.27, 0.38, 0.42, 0.55) + 6.283 * ara(t, 0.46, 0.76), y: 0.35 * Math.sin(Math.PI * ara(t, 0.46, 0.74)) - 0.16 * tut(t, 0.7, 0.78, 1.0, 1.35), pitch: 0, fwd: 0.5 * ara(t, 0.24, 0.36) + 0.5 * ara(t, 0.5, 0.74) - ara(t, 1.05, 1.4) }),
  poz(t, r) {
    const k1 = tut(t, 0, 0.2, 0.26, 0.34), v1 = tut(t, 0.27, 0.37, 0.42, 0.56), k2 = tut(t, 0.42, 0.6, 0.66, 0.72), v2 = tut(t, 0.67, 0.75, 1.0, 1.35);
    r('arm', 'r', 1.3 * k1 + 1.45 * v1 + 0.9 * k2 + 1.5 * v2); r('arm', 'u', -1.5 * k1 + 1.25 * v1 - 1.7 * k2 + 1.1 * v2); r('fore', 'r', 0.7 * k1 + 0.8 * k2 - 0.1 * v2);
    r('armL', 'f', 0.5 * k1 + 0.9 * v2 + 0.5 * v1); r('armL', 'r', 0.8 * k1 - 0.7 * v1 + 0.5 * k2 - 0.8 * v2);
    r('spine', 'u', -0.5 * k1 + 0.45 * v1 - 0.5 * k2 + 0.4 * v2); r('spine', 'r', -0.12 * v1 - 0.3 * v2); r('neck', 'r', 0.22 * v2); r('neck', 'u', 0.3 * k1 - 0.25 * v2);
    hamle(r, 0.85 * v2 + 0.45 * v1);
  },
  efekt(S, K) {
    const { f, face, follow, T, sk, caster } = S, { bas, hiz } = sk, dx = Math.sin(face), dz = Math.cos(face), L = sk.range, E = sk.en;
    K.silahIzi(caster, 'kizil', 0.2, 0.86, { omur: 0.24, guc: 1.7 }); K.charge(follow, null, '#ff2a24', 0.22, K.qn(16)); K.halka(f.x, f.z, 2.2, 'kizil', 0.5, { takip: follow });
    ucan(K, f, face, 0.3, 14, 4.2, 1.5, 0.3, 0.35);   // ilk savuruşun küçük hilali
    ucan(K, f, face, bas, hiz, L, E * 0.62, -0.12, 1);
    K.later(() => { K.shakeCam(0.35, 0.22, f.x, f.z); K.flash(f.x + dx, 1.3, f.z + dz, '#ff2a24', 90, 0.35); K.dumanHalka(f.x, f.z, 0.7, 7, { renk: '#2a0a0a', hiz: 4 }); }, bas * 1000);
    for (const t of T) { const p = t.canli || t, d = (p.x - f.x) * dx + (p.z - f.z) * dz; K.later(() => { K.carp(t, 'kizil', { yon: face, boy: 1.35 }); K.yerIzi(p.x, p.z, 1.3, 'kizil', 1.8); K.shakeCam(0.22, 0.15, p.x, p.z); }, (bas + Math.max(0, d - 0.5) / hiz) * 1000); }
  },
  ses({ tone, noise, sh, boom }) { sh(0.26); sh(0.66, 8000, 1200); noise({ t: 0.7, dur: 0.55, vol: 0.34, f0: 2600, f1: 260, q: 1.4 }); tone({ type: 'sawtooth', f0: 210, f1: 60, t: 0.7, dur: 0.5, vol: 0.2, filter: 1100 }); boom(0.78, 95, 0.35); },
};
// ilerleyen dik/yatık hilal: iki katman, arkasında sürüklenen kıvılcım ve yerde kor iz
function ucan(K, f, face, bas, hiz, L, b, roll, guc) {
  const g = new K.THREE.Group(), e = new K.THREE.Group(), dx = Math.sin(face), dz = Math.cos(face), M = [['kizil', 1, 1.5, 0.55], ['kizil', 0.8, 2.0, 0]].map(([r, s, gg, op]) => { const m = K.mesh(K.hilalGeo(2.5, 0.6), K.yuzey(1, r, { guc: gg * (0.6 + 0.4 * guc), op, hiz: 3 }), 7); m.scale.set(b * s * 1.12, 1, b * s); m.position.y = s < 1 ? 0.03 : 0; e.add(m); return m; });
  g.position.set(f.x, 0, f.z); g.rotation.y = face; e.rotation.z = roll; e.position.y = 1.05; g.add(e); const son = L / hiz; let iz = 0;
  K.addFx(g, bas + son + 0.28, (k, dt, q) => {
    const t = q.t - bas; g.visible = t > 0; if (t <= 0) return; const u = K.c01(t / son), d = Math.min(L, t * hiz), er = K.c01((t - son) / 0.26);
    g.position.x = f.x + dx * d; g.position.z = f.z + dz * d; const s = (0.45 + 0.55 * K.cik(t / 0.16)) * (1 + 0.12 * u); e.scale.set(s, s, s * (1 + er * 0.35)); e.rotation.x = -0.32 - 0.1 * Math.sin(t * 9);
    for (const m of M) { m.material.uniforms.uT.value += dt; m.material.uniforms.uEr.value = er; }
    if (er < 0.3) { for (let i = 0; i < K.qn(5 * guc + 1); i++) { const a = K.rnd(-1, 1) * b, r = -Math.abs(a) * 0.35; K.emit(g.position.x + dz * a + dx * r, K.rnd(0.3, 1.5), g.position.z - dx * a + dz * r, { vx: -dx * K.rnd(1, 5), vz: -dz * K.rnd(1, 5), vy: K.rnd(0, 2.4), color: K.RENK.kizil[1 + i % 3], size: K.rnd(0.08, 0.26), life: K.rnd(0.25, 0.55), drag: 1.5, gravity: 3 }); }
      if (guc >= 1 && d - iz > 1.35) { iz = d; K.yerIzi(g.position.x, g.position.z, 1.1, 'kizil', 1.5); const y = Math.random() < 0.5 ? 1 : -1; for (const s2 of [y, -y]) K.duman(g.position.x + dz * s2 * b * 0.5, 0.25, g.position.z - dx * s2 * b * 0.5, { renk: '#241010', vx: dz * s2 * 2.4, vz: -dx * s2 * 2.4, vy: 0.9, boy: 0.55, a: 0.42 }); } }
  });
}
