// İKİZ ALEV LORDU: a_isik (Alev Kılıcı), a_deprem (Deprem Darbesi), a_cift (Çift Vuruş), a_cark (Alev Çarkı). Zamanlar shared/skills.json hits ile aynı.
import { ara, tut, hamle, comel } from './ortak.js';
import { alevSarmali, hilal, cevre, ileri, vur, patla, kilicIsik, kayaDalga } from './kahraman.js';
const A1 = 'ates', A2 = 'kara';
const kor = (K, x, y, z, n, o = {}) => { for (let i = 0; i < K.qn(n); i++) K.emit(x + K.rnd(-0.3, 0.3), y + K.rnd(-0.3, 0.3), z + K.rnd(-0.3, 0.3), { vx: K.rnd(-1.5, 1.5), vy: K.rnd(0.5, 3.5), vz: K.rnd(-1.5, 1.5), color: K.RENK[i % 3 ? A1 : A2][1 + i % 3], size: K.rnd(0.12, 0.36), life: K.rnd(0.3, 0.7), drag: 1.2, gravity: -2, ...o }); };
// elde yanan alev: kılıçsız sol elin konumu izlenir
function elAlevi(K, caster, t0, t1) { const b = caster && caster.bones && caster.bones.foreL; if (!b) return; const v = new K.V3(); K.addFx(null, t1, (k, dt, e) => { if (e.t < t0) return; b.updateWorldMatrix(true, false); v.set(0, 0.28, 0); b.localToWorld(v); const y = v.y - K.yer(v.x, v.z); kor(K, v.x, y, v.z, 4, { vx: 0, vz: 0 }); }); }

const isik = {
  key: 'a_isik', sure: 1.6,
  hareket: (t) => ({ yaw: 0, y: 0.16 * tut(t, 0.55, 0.8, 1.1, 1.4) - 0.14 * tut(t, 0.05, 0.3, 0.45, 0.6), pitch: 0, fwd: 0 }),
  poz(t, r) {   // kılıcı önünde toplar, sonra göğe kaldırır: ışık kabzadan uca yürür
    const a = tut(t, 0.02, 0.28, 0.45, 0.62), b = tut(t, 0.5, 0.74, 1.2, 1.55), w = b * 0.04 * Math.sin(t * 42);
    r('arm', 'r', 1.1 * a + 2.75 * b + w); r('fore', 'r', 0.9 * a + 0.1 * b); r('armL', 'r', 1.2 * a - 0.35 * b); r('armL', 'f', -0.35 * a + 0.6 * b); r('foreL', 'r', 0.9 * a + 0.3 * b); r('spine', 'r', -0.2 * a + 0.2 * b); r('neck', 'r', -0.15 * a + 0.3 * b); hamle(r, 0.35 * b); comel(r, 0.35 * a);
  },
  efekt(S, K) {
    const { f, follow, sk, caster } = S, sure = (sk.buff && sk.buff.dur) || 45, c = follow || f;
    K.screenDim(0.3, 900, '#140602'); K.charge(follow, null, '#ffb040', 0.5, K.qn(30)); if (caster) kilicIsik(K, caster, sure, 0.35);
    alevSarmali(K, f, 1.15, 2.5, 0.45, 1.25, { takip: follow });
    K.later(() => { K.halka(c.x, c.z, 3.2, A1, 0.6, { guc: 1.5, takip: follow }); K.halka(c.x, c.z, 2.1, 'altin', 0.45); K.dalgaDuvar(c.x, c.z, 2.6, 1.3, A1, 0.55, { op: 0.3 }); K.yerIzi(c.x, c.z, 1.8, A1, 2.4); K.flash(c.x, 2.4, c.z, '#ffb040', 190, 0.6); K.shakeCam(0.3, 0.2, c.x, c.z); kor(K, c.x, 1, c.z, 26, { life: 0.9 }); }, 740);
  },
  ses({ tone, noise, sh, boom }) { noise({ dur: 0.75, vol: 0.22, f0: 300, f1: 2400, q: 1.2 }); tone({ type: 'sawtooth', f0: 90, f1: 260, dur: 0.75, vol: 0.14, filter: 700 }); sh(0.68, 9000, 3000); boom(0.74, 95, 0.55); noise({ t: 0.74, dur: 0.9, vol: 0.3, type: 'lowpass', f0: 2600, f1: 300, q: 0.8 }); tone({ type: 'triangle', f0: 880, f1: 1320, t: 0.74, dur: 0.6, vol: 0.1 }); },
};

const deprem = {
  key: 'a_deprem', sure: 2.0,
  hareket(t) { const u = ara(t, 0.24, 0.5), d = Math.pow(Math.min(1, Math.max(0, (t - 0.52) / 0.23)), 2); return { yaw: 0, y: 1.5 * u * (1 - d) - 0.16 * tut(t, 0.02, 0.16, 0.2, 0.3) - 0.26 * tut(t, 0.73, 0.78, 1.5, 1.9), pitch: 0.16 * tut(t, 0.66, 0.76, 1.4, 1.8), fwd: 0.6 * ara(t, 0.3, 0.75) - 0.6 * ara(t, 1.55, 1.95) }; },
  poz(t, r) {   // iki elle başının üstüne kaldırır, yere saplar ve orada bekler
    const h = tut(t, 0, 0.14, 0.2, 0.3), up = tut(t, 0.2, 0.44, 0.6, 0.74), dn = tut(t, 0.66, 0.76, 1.5, 1.9), ti = dn * 0.05 * Math.sin(t * 60) * (1 - ara(t, 0.8, 1.5));
    r('arm', 'r', -0.5 * h + 3.0 * up + 0.12 * dn + ti); r('armL', 'r', -0.5 * h + 2.8 * up + 0.3 * dn + ti); r('arm', 'f', 0.25 * up + 0.3 * dn); r('armL', 'f', -0.3 * up - 0.35 * dn); r('fore', 'r', 0.7 * up); r('foreL', 'r', 0.7 * up); r('spine', 'r', -0.3 * h + 0.38 * up - 0.8 * dn); r('neck', 'r', 0.1 * up + 0.4 * dn); comel(r, 0.8 * h + 1.15 * dn); r('upL', 'r', 0.7 * up); r('legL', 'r', -1.2 * up); r('legR', 'r', -0.9 * up);
  },
  efekt(S, K) {   // üç sarsıntı: her birinde yer biraz daha uzağa yarılır, yarıklardan alev çıkar
    const { f, face, T, sk, caster } = S, R = sk.radius, H = sk.hits.map((h) => h[0]), P = ileri(f, face, Math.min(1.5, R * 0.3)), N = K.LOW ? 4 : 6, kol = Array.from({ length: N }, (_, i) => face + i / N * 6.283 + K.rnd(-0.15, 0.15));
    K.silahIzi(caster, A1, 0.42, 0.8, { omur: 0.26, guc: 1.7 }); K.later(() => K.dumanHalka(f.x, f.z, 0.5, 8, { renk: '#4a3626', hiz: 3.5 }), 240);
    kayaDalga(K, P, R, H[0], A1);
    K.later(() => { patla(K, P, R * 0.8, A1, 0.8); K.sutun(P.x, P.z, 0.9, 5.5, A1, 0.7, { cik: 0.08 }); K.parcalar(P.x, P.z, 20, { renk: 'toprak', hiz: 9, yuk: 11, boy: 0.24 }); K.dumanHalka(P.x, P.z, 1, 18, { renk: '#5a4232', hiz: 9, a: 0.5, boy: 1.0, sure: 1.6 }); K.shakeCam(0.95, 0.5, P.x, P.z); }, H[0] * 1000);
    for (const a0 of kol) { let a = a0, x = P.x, z = P.z; for (let j = 0; j < 4; j++) { a += K.rnd(-0.4, 0.4); x += Math.sin(a) * R * 0.22; z += Math.cos(a) * R * 0.22; const qx = x, qz = z, son = j > 1; K.later(() => { K.yerIzi(qx, qz, 1.15 - j * 0.12, A1, 2.6, { guc: 1.8 }); K.sutun(qx, qz, 0.34, 2.0 + K.rnd(0, 1.2), j % 2 ? A2 : A1, 0.55, { cik: 0.08 }); if (son) K.parcalar(qx, qz, 3, { renk: 'toprak', hiz: 3, yuk: 6, boy: 0.16 }); }, (H[0] + 0.05 + j * 0.16) * 1000); } }
    [1, 2].forEach((i) => K.later(() => { const r = R * (0.95 + 0.25 * i); K.halka(P.x, P.z, r, i % 2 ? 'toprak' : A1, 0.6, { ic: 0.72, guc: 1.4 }); K.dalgaDuvar(P.x, P.z, r, 1.0 + 0.4 * i, i % 2 ? 'toprak' : A1, 0.6, { op: 0.75 }); K.dumanHalka(P.x, P.z, R * 0.4, 10, { renk: '#5a4232', hiz: 7, a: 0.4 }); K.shakeCam(0.45 + 0.2 * i, 0.38, P.x, P.z); if (i === 2) for (const q of cevre(P, 7, R * 0.72, face)) K.sutun(q.x, q.z, 0.6, 4.2, A1, 0.75, { cik: 0.09 }); }, H[i] * 1000));
    for (const t of T) { const c = t.canli || t, yon = Math.atan2(c.x - P.x, c.z - P.z); H.forEach((h, i) => K.later(() => K.carp(t, i === 1 ? 'toprak' : A1, { boy: [1.5, 0.9, 1.5][i], yon, y: i === 1 ? 0.6 : 1.1, dumanRenk: '#4a3a2a' }), h * 1000)); }
  },
  ses({ noise, sh, boom }) { noise({ dur: 0.25, t: 0.2, vol: 0.2, f0: 500, f1: 1800, q: 1 }); sh(0.6, 6000, 900); boom(0.75, 62, 1); noise({ t: 0.75, dur: 1.9, vol: 0.45, type: 'lowpass', f0: 1000, f1: 90, q: 0.8 }); boom(1.1, 52, 0.6); boom(1.45, 46, 0.8); for (let i = 0; i < 10; i++) noise({ t: 0.9 + i * 0.09, dur: 0.08, vol: 0.12, f0: 600 + (i * 311) % 900, q: 2 }); },
};

const cift = {
  key: 'a_cift', sure: 1.25,
  hareket: (t) => ({ yaw: 0.45 * tut(t, 0, 0.18, 0.28, 0.4) - 0.5 * tut(t, 0.4, 0.58, 0.68, 0.8), y: 0.45 * Math.sin(Math.PI * ara(t, 0.5, 0.82)) - 0.12 * tut(t, 0.8, 0.86, 0.95, 1.2), pitch: 0, fwd: 0.5 * ara(t, 0.25, 0.4) + 0.7 * ara(t, 0.62, 0.8) - 1.2 * ara(t, 0.95, 1.22) }),
  poz(t, r) {
    const k1 = tut(t, 0, 0.2, 0.28, 0.36), v1 = tut(t, 0.3, 0.4, 0.46, 0.56), k2 = tut(t, 0.46, 0.62, 0.68, 0.75), v2 = tut(t, 0.7, 0.8, 0.94, 1.2);
    r('arm', 'r', 1.5 * k1 + 1.3 * v1 + 1.6 * k2 + 1.35 * v2); r('arm', 'u', -1.5 * k1 + 1.2 * v1 + 1.4 * k2 - 1.2 * v2); r('fore', 'r', 0.7 * k1 + 0.5 * k2); r('armL', 'f', 0.5 * k1 + 0.9 * (v1 + v2)); r('armL', 'r', 1.1 * k1 + 1.0 * k2 - 0.7 * v1 - 0.8 * v2); r('spine', 'u', -0.5 * k1 + 0.45 * v1 + 0.5 * k2 - 0.5 * v2); r('spine', 'r', 0.12 * k2 - 0.3 * v2); r('neck', 'r', 0.2 * v2); hamle(r, 0.55 * v1 + v2);
  },
  efekt(S, K) {   // biri kızıl, biri kara iki kesik; ikisi düşmanın üstünde çapraz kalır ve patlar
    const { f, face, follow, T, sk, caster } = S, A = sk.ahead, R = sk.radius, H = sk.hits.map((h) => h[0]), C = ileri(f, face, A), b = Math.min(3.4, R * 0.7);
    K.silahIzi(caster, A1, 0.22, 0.56, { omur: 0.24, guc: 1.8 }); K.silahIzi(caster, A2, 0.62, 0.98, { omur: 0.26, guc: 1.9 }); K.charge(follow, null, '#ff7a14', 0.2, K.qn(14));
    [[A1, 0.62, 'ates'], [A2, -0.62, 'kara']].forEach(([rk, roll], i) => {
      hilal(K, f, face, { bas: H[i] - 0.13, hiz: 20, L: A + R * 0.6, b: b * (1 + 0.15 * i), roll, renk: rk, renk2: i ? A1 : 'altin', guc: 1.3, y: 1.35 });
      K.later(() => { vur(K, T, rk, { yon: face + (i ? -0.7 : 0.7), boy: 1.2 + 0.5 * i }); K.halka(C.x, C.z, R * (0.6 + 0.3 * i), rk, 0.42); K.shakeCam(0.3 + 0.25 * i, 0.2, f.x, f.z); K.flash(C.x, 1.4, C.z, i ? '#ff3a22' : '#ff9a2a', 110, 0.3); for (const q of (T.length ? T.map((x) => x.canli || x).slice(0, 5) : [C])) kor(K, q.x, 1.2, q.z, 9); }, H[i] * 1000);
    });
    K.later(() => { patla(K, C, R * 0.75, A1, 0.35); for (const q of cevre(C, 4, R * 0.45, face + 0.785)) K.sutun(q.x, q.z, 0.45, 3.0, q.a % 3 < 1.5 ? A1 : A2, 0.55, { cik: 0.08 }); }, (H[1] + 0.06) * 1000);
  },
  ses({ noise, sh, boom }) { sh(0.3, 8200, 1800); boom(0.4, 120, 0.4); noise({ t: 0.36, dur: 0.35, vol: 0.28, f0: 1600, f1: 400, q: 0.9 }); sh(0.7, 7400, 1200); boom(0.8, 78, 0.7); noise({ t: 0.78, dur: 0.7, vol: 0.38, type: 'lowpass', f0: 2600, f1: 200, q: 0.8 }); },
};

const cark = {
  key: 'a_cark', sure: 2.1,
  hareket: (t) => ({ yaw: 18.85 * ara(t, 0.1, 1.68), y: 0.45 * tut(t, 0.12, 0.5, 1.4, 1.62) - 0.18 * tut(t, 1.62, 1.72, 1.85, 2.08), pitch: 0, fwd: 0 }),
  poz(t, r) { const a = tut(t, 0.06, 0.3, 1.45, 1.62), b = tut(t, 1.56, 1.7, 1.85, 2.08), w = Math.sin(t * 5); r('arm', 'f', -1.5 * a - 0.7 * b); r('armL', 'f', 1.5 * a + 0.7 * b); r('arm', 'r', 0.35 * a * w + 0.5 * b); r('armL', 'r', -0.35 * a * w + 0.5 * b); r('spine', 'r', 0.12 * a - 0.35 * b); r('neck', 'r', 0.15 * b); comel(r, 0.7 * b); },
  efekt(S, K) {   // iki alev kolu karakterle döner; her vuruşta ateş çemberi genişler
    const { f, face, follow, T, sk, caster } = S, { THREE } = K, R = sk.radius, H = sk.hits.map((h) => h[0]), SON = H[3], g = new THREE.Group(), kol = []; g.position.set(f.x, 0, f.z);
    alevSarmali(K, f, R * 0.42, 3.4, 0.12, SON, { takip: follow, buyu: true });
    K.silahIzi(caster, A1, 0.1, 1.65, { omur: 0.3, guc: 1.6 }); elAlevi(K, caster, 0.05, 1.6); K.charge(follow, null, '#ff7a14', 0.3, K.qn(18));
    const kg = K.paylasGeo('alevkol', () => K.serit(40, 3, (u, v) => { const r = 0.2 + 0.8 * (1 - u * 0.45), a = -u * 2.2; return [Math.sin(a) * r, (v - 0.5) * 0.34 * (1 - u * 0.7), Math.cos(a) * r]; }));
    [[A1, 0, 1, 1.0], [A2, Math.PI, 1, 1.25], [A1, 1.6, 0.66, 0.6], [A2, 4.7, 0.66, 1.6]].forEach(([rk, a, s, y]) => { const m = K.mesh(kg, K.yuzey(2, rk, { k: 0.95, sx: 10, sy: 1.4, hiz: 2.6, op: rk === A2 ? 0.7 : 0.3, guc: 1.4 }), 7); m.userData = { a, s, y }; g.add(m); kol.push(m); });
    const tay = K.mesh(K.silindir(), K.yuzey(0, A1, { k: 1.5, sx: 16, sy: 1.2, hiz: 1.8, op: 0.3, guc: 1.1 }), 5); g.add(tay);
    K.addFx(g, SON + 0.5, (k, dt, e) => { const t = e.t, c = follow || f, u = K.cik((t - 0.15) / 0.4), er = K.c01((t - SON) / 0.4), r = R * (0.5 + 0.35 * K.c01(t / SON)) * u * (1 + 0.5 * er); g.position.set(c.x, 0, c.z); g.visible = t > 0.15; for (const m of kol) { const d = m.userData; m.rotation.y = face + d.a + t * 9.5; m.position.y = d.y + 0.15 * Math.sin(t * 7 + d.a); m.scale.set(r * d.s, 2.6, r * d.s); m.material.uniforms.uT.value += dt; m.material.uniforms.uEr.value = er; } tay.scale.set(r, 1.5, r); tay.material.uniforms.uT.value += dt; tay.material.uniforms.uA.value = 0.75 * (1 - er); tay.rotation.y += dt * 3;
      if (er < 0.2) for (let i = 0; i < 2; i++) { const a = face + t * 9.5 + i * Math.PI; kor(K, c.x + Math.sin(a) * r, 1.1, c.z + Math.cos(a) * r, 3); } });
    for (let i = 0; i < 3; i++) K.later(() => { const c = follow || f; K.dalgaDuvar(c.x, c.z, R * (0.75 + 0.15 * i), 1.5 + 0.3 * i, i % 2 ? A2 : A1, 0.55); K.halka(c.x, c.z, R * (0.9 + 0.1 * i), A1, 0.45); for (const q of cevre(c, 4, R * 0.7, face + i * 0.8)) K.sutun(q.x, q.z, 0.5, 2.8 + i * 0.5, i % 2 ? A1 : A2, 0.5, { cik: 0.1 }); vur(K, T, A1, { boy: 0.9 }); K.shakeCam(0.28, 0.18, c.x, c.z); }, H[i] * 1000);
    K.later(() => { const c = { x: (follow || f).x, z: (follow || f).z }; patla(K, c, R, A1, 0.7); for (const q of cevre(c, 8, R * 0.78, face)) K.sutun(q.x, q.z, 0.65, 5.2, A1, 0.8, { cik: 0.1 }); for (const q of cevre(c, 6, 0.3, face)) hilal(K, c, q.a, { hiz: 15, L: R, b: 2.1, renk: A2, guc: 0.8, iz: false }); vur(K, T, A1, { boy: 1.6 }); }, SON * 1000);
  },
  ses({ noise, sh, boom }) { noise({ dur: 1.7, vol: 0.3, f0: 300, f1: 1700, q: 0.8 }); [0.5, 0.85, 1.2].forEach((t, i) => { sh(t, 5000, 900, 0.8); boom(t, 115 - i * 10, 0.3); }); boom(1.65, 65, 0.8); noise({ t: 1.65, dur: 1.0, vol: 0.4, type: 'lowpass', f0: 2800, f1: 150, q: 0.8 }); },
};
export const ALEV = [isik, deprem, cift, cark];
