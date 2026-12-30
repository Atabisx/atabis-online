// 6. RUH ÇARKI: karakterin çevresinde dönen iki enerji halkası ve beş ruh bıçağı; değdiği düşmanı durmadan biçer, sonunda dışa patlar.
import { ara, tut, comel } from './ortak.js';
export default {
  key: 'k_halka', sure: 1.25,   // kısa çağırma hareketi: halka dönerken oyuncu yürüyüp vurabilir
  hareket: (t) => ({ yaw: 6.283 * ara(t, 0.12, 0.62), y: 0.45 * tut(t, 0.15, 0.5, 0.62, 0.85), pitch: 0, fwd: 0 }),
  poz(t, r) {
    const ic = tut(t, 0, 0.2, 0.32, 0.5), ac = tut(t, 0.36, 0.56, 0.85, 1.2);
    r('arm', 'r', 1.2 * ic + 0.25 * ac); r('armL', 'r', 1.2 * ic + 0.25 * ac); r('fore', 'r', 1.3 * ic); r('foreL', 'r', 1.3 * ic); r('arm', 'f', 0.5 * ic - 1.55 * ac); r('armL', 'f', -0.5 * ic + 1.55 * ac);
    r('spine', 'r', -0.3 * ic + 0.24 * ac); r('neck', 'r', -0.2 * ic + 0.2 * ac); comel(r, 0.6 * ic);
  },
  efekt(S, K) {
    const { f, face, follow, T, sk } = S, { THREE } = K, R = sk.radius * 0.82, H = sk.hits.map((h) => h[0]), son = H[H.length - 1], g = new THREE.Group(), rings = [], N = 5, bic = [], izler = [];
    [[R, 0.13, 1, 0.66, 1.15], [R * 0.82, -0.2, -1.5, 0.74, 1.3]].forEach(([r, eg, y, ic, gg]) => { const h = new THREE.Group(), m = K.mesh(K.halkaGeo(ic), K.yuzey(3, 'yesim', { k: 1.1, sx: 16, sy: 3, hiz: 1.4, op: 0.25, guc: gg }), 6); m.scale.set(r, 1, r); h.rotation.x = eg; h.rotation.z = eg * 0.7; h.position.y = 1.05; h.userData.y = y; h.add(m); g.add(h); rings.push([h, m]); });
    const tay = K.mesh(K.silindir(), K.yuzey(0, 'yesim', { k: 1.7, sx: 16, sy: 1.2, hiz: 0.9, op: 0.15, guc: 0.9 }), 5); tay.position.y = 0.05; g.add(tay);
    const bg = K.paylasGeo('ruhbicak', () => { const q = new THREE.ConeGeometry(0.15, 1.15, 4, 1).rotateX(Math.PI / 2); q.scale(1, 0.4, 1); return q; });
    for (let i = 0; i < N; i++) { const m = new THREE.Mesh(bg, K.yuzey(5, 'yesim', { sx: 4, sy: 3, guc: 1.5, op: 0.5 })); g.add(m); bic.push(m); const iz = K.mesh(K.paylasGeo('ruhiz', () => K.serit(16, 2, (u, v) => { const a = -u * 0.95; return [Math.sin(a), (v - 0.5) * 0.34 * Math.pow(1 - u, 0.7), Math.cos(a)]; })), K.yuzey(10, 'yesim', { op: 0, guc: 1.2 }), 7); g.add(iz); izler.push(iz); }
    g.position.set(f.x, 0, f.z); let did = 0, a = face;
    K.addFx(g, son + 0.45, (k, dt, e) => {
      const c = follow || f, t = e.t, u = K.cik((t - 0.35) / 0.35), pat = K.c01((t - son) / 0.4), gen = 1 + 0.9 * K.cik(pat); g.position.set(c.x, 0, c.z); g.visible = t > 0.35; a += dt * (5.2 + 3 * K.c01((t - son + 0.7) / 0.7));
      for (const [h, m] of rings) { h.rotation.y += dt * h.userData.y * 2.2; h.scale.setScalar(Math.max(0.01, u * gen)); h.position.y = 1.05 + 0.12 * Math.sin(t * 3 + h.userData.y); m.material.uniforms.uT.value += dt; m.material.uniforms.uEr.value = pat; }
      tay.scale.set(R * u * gen, 0.75, R * u * gen); tay.material.uniforms.uT.value += dt; tay.material.uniforms.uA.value = 0.7 * (1 - pat);
      bic.forEach((m, i) => { const q = a + i / N * 6.283, r = R * 0.97 * u * gen, y = 1.05 + 0.4 * Math.sin(t * 4 + i * 1.9); m.position.set(Math.sin(q) * r, y, Math.cos(q) * r); m.rotation.y = q + 1.571; m.material.uniforms.uEr.value = pat; const z = izler[i]; z.position.y = y; z.rotation.y = q; z.scale.set(r, 1, r); z.material.uniforms.uT.value += dt; z.material.uniforms.uEr.value = pat;
        if (Math.random() < 0.5 && t > 0.35 && pat < 0.5) K.emit(c.x + m.position.x, y, c.z + m.position.z, { vy: K.rnd(0, 1), color: K.RENK.yesim[2 + (i & 1)], size: K.rnd(0.08, 0.2), life: 0.5, drag: 1 }); });
      while (did < H.length && t >= H[did]) { const i = did++, sn = i === H.length - 1; for (const q of T) { const p = q.canli || q; if (Math.hypot(p.x - c.x, p.z - c.z) < sk.radius + 0.6) K.carp(q, 'yesim', { boy: sn ? 1.5 : 0.8, duman: sn, yon: a + 1.57 }); }
        if (sn) { K.halka(c.x, c.z, sk.radius * 1.35, 'yesim', 0.55); K.dalgaDuvar(c.x, c.z, sk.radius * 1.25, 1.3, 'yesim', 0.5, { op: 0.25 }); K.flash(c.x, 1.5, c.z, '#38f0a0', 150, 0.45); K.shakeCam(0.35, 0.22, c.x, c.z); } }
    });
    K.later(() => { const c = follow || f; K.halka(c.x, c.z, R * 1.2, 'yesim', 0.5, { takip: follow }); K.flash(c.x, 1.5, c.z, '#38f0a0', 90, 0.4); K.dumanHalka(c.x, c.z, 0.8, 7, { renk: '#0c2018', hiz: 3 }); }, 400);
  },
  ses({ tone, noise, sh, boom }) { tone({ type: 'sine', f0: 180, f1: 720, dur: 0.5, vol: 0.2 }); for (let i = 0; i < 8; i++) { sh(0.5 + i * 0.5, 6500, 2600, 0.5); tone({ type: 'sine', f0: 430 + (i % 3) * 110, f1: 300, t: 0.5 + i * 0.5, dur: 0.4, vol: 0.06 }); } boom(4.1, 120, 0.4); noise({ t: 4.1, dur: 0.5, vol: 0.25, f0: 900, f1: 5000, q: 1.4 }); },
};
