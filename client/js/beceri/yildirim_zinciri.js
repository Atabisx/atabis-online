// 5. YILDIRIM ZİNCİRİ: silaha gökten yıldırım iner, ileri saplanan darbeyle düşmandan düşmana sıçrar.
import { ara, tut, hamle } from './ortak.js';
export default {
  key: 'k_zincir', sure: 1.5,
  hareket: (t) => ({ yaw: -0.35 * tut(t, 0.05, 0.3, 0.36, 0.44), y: -0.17 * tut(t, 0.36, 0.44, 0.95, 1.35), pitch: 0, fwd: -0.3 * tut(t, 0.05, 0.3, 0.36, 0.44) + 0.75 * tut(t, 0.36, 0.45, 1.0, 1.4) }),
  poz(t, r) {
    const up = tut(t, 0, 0.18, 0.3, 0.38), cek = tut(t, 0.2, 0.32, 0.36, 0.43), th = tut(t, 0.36, 0.45, 0.95, 1.4), ti = th * 0.05 * Math.sin(t * 90);
    r('arm', 'r', 2.8 * up * (1 - cek) + 1.55 * th + ti - 0.4 * cek); r('fore', 'r', 1.3 * cek + 0.05 * th); r('arm', 'u', -0.4 * cek + 0.12 * th); r('armL', 'r', 1.2 * cek - 0.9 * th); r('armL', 'f', 0.35 * up + 0.8 * th);
    r('spine', 'u', -0.45 * cek + 0.5 * th); r('spine', 'r', 0.15 * up - 0.2 * th + ti); r('neck', 'u', 0.3 * cek - 0.35 * th); r('neck', 'r', 0.3 * up * (1 - cek)); hamle(r, th);
  },
  efekt(S, K) {
    const { f, face, follow, T, sk, caster } = S, bas = sk.gecik, ara = sk.sekme, u = new K.V3(), dx = Math.sin(face), dz = Math.cos(face);
    const uc = (o) => { const w = caster && caster.wMesh; if (w && w.parent) { o.set(0, 1, 0); return w.localToWorld(o); } const c = follow || f; return o.set(c.x + dx, K.yer(c.x, c.z) + 1.4, c.z + dz); };
    const govde = (t) => (o) => { const p = t.canli || t; return o.set(p.x, K.yer(p.x, p.z) + 1.15, p.z); };
    K.later(() => { K.yildirim((o) => { uc(o); o.y += 9; o.x += 1.5; return o; }, uc, 0.24, 'simsek', { en: 0.34 }); K.flash(f.x, 3, f.z, '#4fb0ff', 130, 0.3); K.halka(f.x, f.z, 2.6, 'simsek', 0.45, { takip: follow }); K.shakeCam(0.25, 0.15, f.x, f.z); }, 130);
    K.addFx(null, 1.05, (k, dt, e) => { if (e.t < 0.14) return; uc(u); for (let i = 0; i < K.qn(3); i++) K.emit(u.x + K.rnd(-0.3, 0.3), u.y - K.yer(u.x, u.z) + K.rnd(-0.4, 0.3), u.z + K.rnd(-0.3, 0.3), { vx: K.rnd(-2, 2), vy: K.rnd(-1, 2), vz: K.rnd(-2, 2), color: K.RENK.simsek[1 + i % 3], size: K.rnd(0.08, 0.24), life: 0.25, drag: 2 }); });
    K.silahIzi(caster, 'simsek', 0.3, 0.52, { omur: 0.2, guc: 1.6 });
    const D = T.length ? T : [{ x: f.x + dx * 5, z: f.z + dz * 5 }], bit = bas + (D.length - 1) * ara + 0.5;
    D.forEach((t, i) => { const t0 = bas + i * ara; K.later(() => { K.yildirim(i ? govde(D[i - 1]) : uc, govde(t), bit - t0, 'simsek', { en: 0.42 - i * 0.03, dal: K.LOW ? 2 : 4 }); vur(K, t, 1.25); }, t0 * 1000); });
    K.later(() => D.forEach((t, i) => { const p = t.canli || t; K.yildirim((o) => { o.set(p.x, K.yer(p.x, p.z) + 10, p.z); return o; }, (o) => o.set(p.x, K.yer(p.x, p.z) + 0.1, p.z), 0.26, 'simsek', { en: 0.4, dal: 2 }); vur(K, t, 1.5); K.yerIzi(p.x, p.z, 1.5, 'simsek', 1.8); }), (bit - 0.12) * 1000);
  },
  ses({ tone, noise, boom }) { const cat = (t, v) => { noise({ t, dur: 0.09, vol: 0.45 * v, type: 'highpass', f0: 3200 }); noise({ t: t + 0.03, dur: 0.35, vol: 0.25 * v, f0: 5200, f1: 500, q: 0.8 }); tone({ type: 'sawtooth', f0: 1300, f1: 90, t, dur: 0.18, vol: 0.12 * v, filter: 3400 }); }; cat(0.13, 0.7); [0, 1, 2, 3].forEach((i) => cat(0.42 + i * 0.11, 0.8)); cat(1.18, 1); boom(1.2, 90, 0.45); tone({ type: 'square', f0: 110, dur: 0.75, t: 0.42, vol: 0.05, filter: 900 }); },
};
function vur(K, t, b) { const p = t.canli || t; K.carp(t, 'simsek', { boy: b, dumanRenk: '#1a2230' }); K.halka(p.x, p.z, 1.6 * b, 'simsek', 0.35); K.shakeCam(0.2, 0.12, p.x, p.z); }
