// 9. KIZIL EJDER: kızıl enerji karakterin çevresinde sarmallanıp ejdere dönüşür; silahın gösterdiği yöne kıvrılarak uçar, yoluna çıkanı yakar.
import { ara, tut, hamle } from './ortak.js';
const NS = 40, NR = 12;
export default {
  key: 'k_ejder', sure: 2.25,
  hareket: (t) => ({ yaw: 12.566 * ara(t, 0.1, 0.74), y: 0.95 * tut(t, 0.12, 0.55, 0.74, 0.9) - 0.2 * tut(t, 0.84, 0.95, 1.6, 2.1), pitch: 0, fwd: -0.4 * tut(t, 0.1, 0.5, 0.74, 0.86) + 0.9 * tut(t, 0.78, 0.92, 1.6, 2.1) }),
  poz(t, r) {
    const ac = tut(t, 0.02, 0.24, 0.6, 0.76), cek = tut(t, 0.6, 0.74, 0.78, 0.86), th = tut(t, 0.78, 0.9, 1.6, 2.1), ti = th * 0.035 * Math.sin(t * 60);
    r('arm', 'f', -1.35 * ac); r('armL', 'f', 1.35 * ac); r('arm', 'r', 0.4 * ac - 0.7 * cek + 1.6 * th + ti); r('armL', 'r', 0.4 * ac + 0.7 * cek + 1.45 * th - ti); r('fore', 'r', 1.4 * cek); r('foreL', 'r', 0.9 * cek + 0.2 * th); r('armL', 'f', -0.35 * th); r('arm', 'f', 0.18 * th);
    r('spine', 'u', -0.5 * cek + 0.15 * th); r('spine', 'r', 0.12 * ac - 0.38 * th); r('neck', 'r', 0.3 * th); hamle(r, th);
  },
  efekt(S, K) {
    const { f, face, follow, T, sk, caster } = S, { bas, hiz } = sk, L = sk.range, dx = Math.sin(face), dz = Math.cos(face), { THREE, V3 } = K, son = L / hiz, BOY = 8.5;
    K.screenDim(0.42, 1900, '#1a0204'); K.silahIzi(caster, 'kizil', 0.12, 1.0, { omur: 0.26, guc: 1.6 }); K.charge(follow, null, '#ff2a24', 0.5, K.qn(24));
    // yol: önce karakterin çevresinde yükselen sarmal, sonra ileri kıvrılan uçuş. s: metre (0 = fırlatma anındaki baş)
    const yol = (s, o) => {
      if (s < 0) { const u = Math.min(1, -s / 9), a = face + s * 0.95, r = 0.25 + 1.75 * Math.min(1, -s / 2.2); return o.set(f.x + dx * 0.6 * (1 - u) + Math.sin(a) * r, 1.9 - 1.75 * u + 0.25 * Math.sin(s * 1.3), f.z + dz * 0.6 * (1 - u) + Math.cos(a) * r); }
      const q = Math.min(1, s / 2.5), y = 0.75 * Math.sin(s * 0.62) * q, son2 = Math.max(0, s - L * 0.92); return o.set(f.x + dx * (0.85 + s) + dz * y, 1.9 + 0.42 * Math.sin(s * 0.8 + 0.6) * q + son2 * son2 * 0.12, f.z + dz * (0.85 + s) - dx * y);
    };
    const mg = K.kati(1, 'kizil', { govde: true, guc: 1.35 }), geo = K.serit(NR, NS, () => [0, 0, 0]), gov = K.mesh(geo, mg, 5), g = new THREE.Group(), kafa = new THREE.Group(), P = geo.attributes.position, N = geo.attributes.normal; g.add(gov, kafa);
    let mk = null; K.fxModel('ejder_basi', (M) => { mk = K.kati(1, 'kizil', { vc: true, guc: 1.45, side: THREE.DoubleSide }); const m = new THREE.Mesh(M.geo, mk); m.position.set(0, -0.62, 0.42); m.scale.setScalar(1); m.renderOrder = 6; m.frustumCulled = false; kafa.add(m); }); kafa.scale.setScalar(2.2);
    const yele = K.mesh(K.serit(NS, 2, () => [0, 0, 0]), K.yuzey(2, 'ates', { k: 0.95, sx: 16, sy: 1.5, hiz: 2.4, op: 0.25, guc: 1.3 }), 7), YP = yele.geometry.attributes.position; g.add(yele);   // sırt boyunca alev yelesi
    const a = new V3(), b = new V3(), t3 = new V3(), sg = new V3(), yk = new V3(0, 1, 0), up = new V3(); let patladi = false, iz = 0;
    K.addFx(g, bas + son + 0.75, (k, dt, e) => {
      const t = e.t, s0 = t < bas ? -9 * (1 - K.yum((t - 0.1) / (bas - 0.1))) : (t - bas) * hiz, dolu = K.c01((t - 0.12) / 0.5), er = K.c01((t - bas - son) / 0.7), oy = g.parent ? g.parent.position.y : 0, bs = Math.min(L * 1.02, s0); g.visible = t > 0.12;
      for (let j = 0; j <= NS; j++) {
        const v = j / NS, s = bs - v * BOY * (0.35 + 0.65 * dolu); yol(s, a); yol(s + 0.12, b); t3.subVectors(b, a).normalize(); sg.crossVectors(yk, t3).normalize(); up.crossVectors(t3, sg); const y0 = K.yer(a.x, a.z) - oy, r = 0.56 * dolu * (v < 0.08 ? 0.82 + v * 2.2 : Math.pow(1 - (v - 0.08) / 0.92, 0.75)) + 0.012;
        for (let i = 0; i <= NR; i++) { const q = i / NR * 6.283, c = Math.sin(q), h = Math.cos(q), sivri = h > 0.92 ? 1.22 : 1, ix = j * (NR + 1) + i; P.setXYZ(ix, a.x + (sg.x * c + up.x * h * sivri) * r, a.y + y0 + (sg.y * c + up.y * h * sivri) * r, a.z + (sg.z * c + up.z * h * sivri) * r); N.setXYZ(ix, sg.x * c + up.x * h, sg.y * c + up.y * h, sg.z * c + up.z * h); }
        for (let w = 0; w <= 2; w++) { const hh = r * 0.8 + w * 0.5 * r * (1.9 + 0.4 * Math.sin(v * 30 - t * 14)), g2 = w * 0.18; YP.setXYZ(w * (NS + 1) + j, a.x + up.x * hh - t3.x * g2, a.y + y0 + up.y * hh, a.z + up.z * hh - t3.z * g2); }
        if (j === 0) { kafa.position.set(a.x, a.y + y0, a.z); kafa.rotation.set(-Math.asin(t3.y) * 0.8 + 0.05 * Math.sin(t * 13), Math.atan2(t3.x, t3.z), Math.sin(t * 6) * 0.12, 'YXZ'); kafa.scale.setScalar(2.2 * Math.max(0.01, dolu)); }
        if (er < 0.4 && Math.random() < 0.22 * K.kalite()) K.emit(a.x + K.rnd(-r, r), a.y + K.rnd(0, r * 2), a.z + K.rnd(-r, r), { vx: K.rnd(-1, 1), vy: K.rnd(0.5, 2.6), vz: K.rnd(-1, 1), color: K.RENK.kizil[1 + j % 3], size: K.rnd(0.08, 0.26), life: K.rnd(0.3, 0.7), drag: 1.2, gravity: -1 });
      }
      P.needsUpdate = N.needsUpdate = YP.needsUpdate = true; for (const m of [mg, mk]) if (m) { m.uniforms.uT.value = t; m.uniforms.uEr.value = er; } yele.material.uniforms.uT.value += dt; yele.material.uniforms.uEr.value = er;
      if (t > bas && s0 < L && s0 - iz > 1.7) { iz = s0; const p = kafa.position; K.yerIzi(p.x, p.z, 1.6, 'kizil', 2); K.halka(p.x, p.z, 2.1, 'kizil', 0.4); K.duman(p.x - dx, 0.4, p.z - dz, { renk: '#240c0c', vy: 1.4, boy: 0.9, a: 0.5 }); K.flash(p.x, 2, p.z, '#ff2a24', 110, 0.3); }
      if (t >= bas + son && !patladi) { patladi = true; const x = f.x + dx * L, z = f.z + dz * L; K.sutun(x, z, 1.5, 7.5, 'kizil', 0.9, { cik: 0.1 }); K.halka(x, z, 6, 'kizil', 0.55, { guc: 1.5 }); K.dalgaDuvar(x, z, 5, 1.7, 'kizil', 0.6); K.yerIzi(x, z, 3.6, 'kizil', 3); K.parcalar(x, z, 20, { renk: 'kizil', hiz: 8, yuk: 10, boy: 0.2 }); K.dumanHalka(x, z, 1, 12, { renk: '#200a0a', hiz: 7 }); K.flash(x, 2, z, '#ff2a24', 260, 0.6); K.shakeCam(0.8, 0.4, x, z); }
    });
    K.later(() => { K.shakeCam(0.5, 0.3, f.x, f.z); K.halka(f.x, f.z, 4, 'kizil', 0.5, { guc: 1.5 }); K.dumanHalka(f.x, f.z, 0.8, 10, { renk: '#200a0a', hiz: 6 }); K.flash(f.x + dx, 1.6, f.z + dz, '#ff2a24', 180, 0.4); }, bas * 1000);
    for (const t of T) { const p = t.canli || t, d = (p.x - f.x) * dx + (p.z - f.z) * dz; K.later(() => { K.carp(t, 'kizil', { yon: face, boy: 1.8 }); K.sutun(p.x, p.z, 0.8, 3.6, 'kizil', 0.6, { cik: 0.08 }); K.shakeCam(0.35, 0.2, p.x, p.z); }, (bas + Math.max(0, d - 1.6) / hiz) * 1000); }
  },
  ses({ tone, noise, boom, kukre }) { noise({ dur: 0.8, vol: 0.2, f0: 500, f1: 2600, q: 1.6 }); tone({ type: 'sawtooth', f0: 60, f1: 140, dur: 0.8, vol: 0.16, filter: 500 }); kukre(0.78); noise({ t: 0.85, dur: 1.1, vol: 0.3, f0: 1500, f1: 400, q: 0.8 }); boom(1.86, 70, 0.85); noise({ t: 1.86, dur: 1.2, vol: 0.38, type: 'lowpass', f0: 2600, f1: 160, q: 0.8 }); },
};
