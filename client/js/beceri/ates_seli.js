// 2. ATEŞ SELİ: kılıç yere vurulur, önünde kabaran ateş dalgası düşmana doğru yuvarlanır; geçtiği yer yanar kalır.
import { ara, tut, hamle } from './ortak.js';
export default {
  key: 'k_ates', sure: 1.55,
  hareket: (t) => ({ yaw: 0, y: 0.55 * Math.sin(Math.PI * ara(t, 0.18, 0.6)) - 0.2 * tut(t, 0.56, 0.64, 1.0, 1.45), pitch: 0.12 * tut(t, 0.52, 0.62, 0.9, 1.3), fwd: 0.7 * ara(t, 0.25, 0.6) - 0.7 * ara(t, 1.1, 1.5) }),
  poz(t, r) {
    const up = tut(t, 0.02, 0.36, 0.5, 0.6), dn = tut(t, 0.5, 0.62, 1.02, 1.45);
    r('arm', 'r', 2.85 * up + 0.75 * dn); r('armL', 'r', 2.6 * up + 0.7 * dn); r('arm', 'f', 0.22 * up + 0.2 * dn); r('armL', 'f', -0.35 * up - 0.3 * dn); r('fore', 'r', 0.55 * up); r('foreL', 'r', 0.55 * up);
    r('spine', 'r', 0.28 * up - 0.55 * dn); r('neck', 'r', 0.2 * up + 0.42 * dn); hamle(r, dn);
    const el = tut(t, 0.72, 0.86, 1.05, 1.35); r('armL', 'r', 0.9 * el); r('armL', 'f', 0.5 * el);   // sol el dalgayı sürer
  },
  efekt(S, K) {
    const { f, face, follow, T, sk, caster } = S, { bas, hiz } = sk, L = sk.range, dx = Math.sin(face), dz = Math.cos(face), en = sk.en, son = L / hiz, { THREE } = K;
    K.silahIzi(caster, 'ates', 0.3, 0.7, { omur: 0.22, guc: 1.7 }); K.addFx(null, 0.55, (k, dt, e) => { const w = caster && caster.wMesh; if (!w || !w.parent) return; const p = new K.V3(0, K.rnd(0.2, 1.05), 0); w.localToWorld(p); for (let i = 0; i < K.qn(3); i++) K.emit(p.x, p.y - K.yer(p.x, p.z), p.z, { vy: K.rnd(0.6, 2.4), vx: K.rnd(-0.4, 0.4), vz: K.rnd(-0.4, 0.4), color: K.RENK.ates[1 + i % 3], size: K.rnd(0.12, 0.3), life: 0.4, drag: 1 }); });
    const g = new THREE.Group(); g.rotation.y = face; g.position.set(f.x, 0, f.z); const W = [];
    // üç kavisli alev yaprağı: arka yüksek, ön alçak ve öne devrik
    [[0, 3.9, 1, 0.1, 1.15, 0.8], [0.5, 3.0, 0.96, 0.45, 1.3, 0.6], [0.95, 1.8, 0.9, 0.95, 1.4, 0.35]].forEach(([z, h, w, yat, gg, op], i) => {
      const geo = K.paylasGeo('ates' + i, () => K.serit(K.LOW ? 18 : 28, 8, (u, v) => { const a = (u - 0.5) * 2; return [a * 0.5 * w, v * h, z - a * a * 1.15 + yat * v * v * 1.6]; })), m = K.mesh(geo, K.yuzey(2, 'ates', { k: 0.6, sx: 7, sy: 2 + i * 0.3, hiz: 2.4 + i * 0.5, guc: gg, op }), 6 + i); W.push(m); g.add(m); });
    let iz = 0;
    K.addFx(g, bas + son + 0.45, (k, dt, e) => {
      const t = e.t - bas; g.visible = t > 0; if (t <= 0) return; const d = Math.min(L, t * hiz), er = K.c01((t - son) / 0.42), u = K.cik(t / 0.25, 2); g.position.x = f.x + dx * d; g.position.z = f.z + dz * d;
      W.forEach((m, i) => { const q = m.material.uniforms; q.uT.value += dt; q.uEr.value = er * 0.95; m.scale.set(en * (0.4 + 0.6 * u), u * (1 + 0.1 * Math.sin(t * 15 + i * 2)) * (1 - 0.35 * er), 1 + 0.5 * er); });
      if (er < 0.2) { for (let i = 0; i < K.qn(9); i++) { const a = K.rnd(-0.5, 0.5) * en, b = 0.6 - a * a * 0.35; K.emit(g.position.x + dz * a + dx * b, K.rnd(0.1, 2.4), g.position.z - dx * a + dz * b, { vx: dx * K.rnd(0, 6), vz: dz * K.rnd(0, 6), vy: K.rnd(1, 5), color: K.RENK.ates[1 + i % 3], size: K.rnd(0.07, 0.24), life: K.rnd(0.35, 0.9), drag: 1.2, gravity: -0.6 }); }
        if (d - iz > 0.85) { iz = d; const a = K.rnd(-0.32, 0.32) * en; K.duman(g.position.x + dz * a - dx * 0.8, 1.7, g.position.z - dx * a - dz * 0.8, { renk: '#1c1210', vy: 1.9, boy: 0.95, a: 0.5, sure: 1.5 });
          kor(K, g.position.x + dz * a, g.position.z - dx * a, 1.0 + Math.random() * 0.5); if (Math.floor(d / 0.85) % 2) K.yerIzi(g.position.x, g.position.z, en * 0.42, 'kor', 2.8); } }
    });
    K.later(() => { K.shakeCam(0.4, 0.25, f.x, f.z); K.flash(f.x + dx, 1.4, f.z + dz, '#ff7a14', 130, 0.5); K.yerIzi(f.x + dx * 1.2, f.z + dz * 1.2, 1.8, 'ates', 2.6); K.parcalar(f.x + dx, f.z + dz, 10, { renk: 'kor', hiz: 6, boy: 0.16 }); }, bas * 1000);
    for (const t of T) { const p = t.canli || t, d = (p.x - f.x) * dx + (p.z - f.z) * dz; K.later(() => { K.carp(t, 'ates', { yon: face, boy: 1.4 }); K.sutun(p.x, p.z, 0.75, 3.2, 'ates', 0.7, { cik: 0.1 }); }, (bas + Math.max(0, d - 0.9) / hiz) * 1000); }
  },
  ses({ tone, noise, sh, boom }) { sh(0.42, 5000, 900); boom(0.62, 85, 0.45); noise({ t: 0.6, dur: 1.4, vol: 0.4, type: 'lowpass', f0: 500, f1: 1700, q: 0.8 }); noise({ t: 0.65, dur: 1.2, vol: 0.2, f0: 2600, f1: 700, q: 0.7 }); tone({ type: 'sawtooth', f0: 60, f1: 95, t: 0.62, dur: 1.0, vol: 0.14, filter: 360 }); },
};
// yerde yanmaya devam eden küçük alev
function kor(K, x, z, dur) {
  const g = new K.THREE.Group(), m = [0, 1.57].map((a) => { const q = K.mesh(K.paylasGeo('kor', () => K.serit(6, 5, (u, v) => [(u - 0.5) * 1.1, v, 0])), K.yuzey(2, 'ates', { k: 0.9, sx: 3, sy: 1.6, hiz: 2.2, guc: 1.1, op: 0.4 }), 5); q.rotation.y = a + Math.random(); g.add(q); return q; }), h = K.rnd(0.7, 1.2); g.position.set(x, 0, z);
  K.addFx(g, dur, (k, dt) => { for (const q of m) { q.material.uniforms.uT.value += dt; q.material.uniforms.uEr.value = K.c01((k - 0.5) * 2) * 0.95; q.scale.set(1, h * K.cik(k * 6) * (1 - 0.4 * k), 1); } });
}
