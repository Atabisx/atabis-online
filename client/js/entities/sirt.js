// Silah taşıma: savaş yokken silah sırtta durur, savaş başlayınca ele geçer. Tek bir silah nesnesi vardır (kopya yok): el kemiğinden
// sırt kemiğine taşınır. p.kin.t: 0 = elde, 1 = sırtta; arası çekme / yerine koyma hareketidir ve her an geri döndürülebilir.
// Sırttaki yer hesaplanır, elle ayarlanmaz: beden ve giyilen zırhın sırt yüzeyi ile silahın kendi biçimi ölçülür, silah yüzeye yaslanır.
import * as THREE from 'three';
import { kol } from './ikiel.js';
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), M4 = () => new THREE.Matrix4(), cl = (x, a, b) => Math.min(b, Math.max(a, x)), yum = (x) => { x = cl(x, 0, 1); return x * x * (3 - 2 * x); };
const SAVAS_SN = 6, CEK = 0.42, CEK_HIZLI = 0.2, KOY = 0.85;   // son vuruştan kaç sn sonra sırta gider; çekme (vuruş gelmişse hızlı) ve koyma süreleri
const kemik = (p, re) => { const c = p.kinB || (p.kinB = {}), k = String(re); if (c[k] === undefined) c[k] = Object.values(p.boneMap || {}).find((b) => b.isBone && re.test(b.name)) || null; return c[k]; };

// ---- silahın biçimi: boyu ve boyunca sırta bakan yüzünün çıkıntısı (silahın kendi ekseninde, +y uç)
const bicimOnbellek = new Map(), N = 24;
function bicim(w) {
  const L = []; w.traverse((o) => { if (o.isMesh && o.geometry && o.geometry.attributes.position && !o.userData.shell) L.push(o); }); if (!L.length) return null;
  const key = L.map((o) => o.geometry.uuid).join(), c0 = bicimOnbellek.get(key); if (c0) return c0;
  w.updateWorldMatrix(true, true); const inv = w.matrixWorld.clone().invert(), m = M4(), v = V(), P = [];
  for (const o of L) { m.multiplyMatrices(inv, o.matrixWorld); const a = o.geometry.attributes.position, s = Math.max(1, Math.floor(a.count / 5000)); for (let i = 0; i < a.count; i += s) { v.fromBufferAttribute(a, i).applyMatrix4(m); P.push(v.x, v.y, v.z); } }
  let y0 = 1e9, y1 = -1e9; for (let i = 1; i < P.length; i += 3) { y0 = Math.min(y0, P[i]); y1 = Math.max(y1, P[i]); }
  const alt = new Float32Array(N), ust = new Float32Array(N); for (let i = 0; i < P.length; i += 3) { const b = cl(Math.floor((P[i + 1] - y0) / (y1 - y0) * N), 0, N - 1); alt[b] = Math.min(alt[b], P[i + 2]); ust[b] = Math.max(ust[b], P[i + 2]); }
  const r = { y0, y1, alt, kal: Math.max(...ust) }; bicimOnbellek.set(key, r); return r;
}
// ---- bedenin sırt yüzeyi: sırt kemiğinin kendi uzayında nokta bulutu (kemik ne yaparsa yapsın aynı kalır)
const yuzeyOnbellek = new WeakMap();
function cerceve(p, sk, ci) {   // sırt kemiği uzayında karakterin sağı, yukarısı, arkası ve eklem yükseklikleri
  const ad = (re) => sk.bones.findIndex((b) => re.test(b.name)), C = sk.boneInverses[ci], yer = (i) => V().setFromMatrixPosition(sk.boneInverses[i].clone().invert()).applyMatrix4(C);
  const ix = [/Hips$/, /Neck$/, /LeftArm$/, /RightArm$/, /LeftFoot$/, /RightFoot$/].map(ad); if (ix.some((i) => i < 0)) return null;
  const [h, n, l, r, fl, fr] = ix.map(yer), U = n.clone().sub(h).normalize(), R = r.clone().sub(l); R.addScaledVector(U, -R.dot(U)).normalize(); const B = V().crossVectors(R, U).normalize();   // sağ × yukarı = arka (öne bakan -z değil +z ise de doğru)
  return { U, R, B, omuz: (l.dot(U) + r.dot(U)) / 2, kalca: h.dot(U), ayak: Math.min(fl.dot(U), fr.dot(U)), orta: (l.dot(R) + r.dot(R)) / 2 };
}
function yuzey(o, ci, F, birim) {   // birim: kemik uzayında 1 metre
  const g = o.geometry, c0 = yuzeyOnbellek.get(g); if (c0) return c0;
  const sk = o.skeleton, govde = sk.bones.map((b) => /Spine|Neck|Shoulder|Hips|spine3/.test(b.name) ? 1 : 0), m = sk.boneInverses[ci].clone().multiply(o.bindMatrix), a = g.attributes, ix = g.index, n = ix ? ix.count : a.position.count, adim = 3 * Math.max(1, Math.round(n / 3 / 30000)), v = V(), out = [];
  for (let i = 0; i < n; i += adim) {
    const k = ix ? ix.getX(i) : i; let w = 0; for (let q = 0; q < 4; q++) if (govde[a.skinIndex.getComponent(k, q)]) w += a.skinWeight.getComponent(k, q); if (w < 0.55) continue;
    v.fromBufferAttribute(a.position, k).applyMatrix4(m); const x = (v.dot(F.R) - F.orta) / birim, y = v.dot(F.U) / birim, z = v.dot(F.B) / birim; if (z > 0 && Math.abs(x) < 0.4) out.push(x, y, z);
  }
  const r = new Float32Array(out); yuzeyOnbellek.set(g, r); return r;
}
function derinlik(L, x, y) {   // o noktada sırtın ne kadar dışarıda olduğu (metre); uçuşan tek tük parça sayılmaz
  const z = []; for (const P of L) for (let i = 0; i < P.length; i += 3) { const dx = P[i] - x, dy = P[i + 1] - y; if (dx * dx + dy * dy < 0.0042) z.push(P[i + 2]); }
  if (z.length < 4) return null; z.sort((a, b) => a - b); return Math.min(0.25, z[Math.floor((z.length - 1) * 0.8)]);
}
// ---- silahın sırttaki yeri (sırt kemiğinin uzayında konum + dönüş); yon -1: sol elin silahı, ayna
function yerlestir(p, w, tip, yon, ekKalinlik) {
  const gov = kemik(p, /Spine2$/) || kemik(p, /Spine1$/) || kemik(p, /Spine$/), S = bicim(w); if (!gov || !S) return null;
  const L = []; let F = null, zirhli = false; p.model.traverse((o) => { if (o.isSkinnedMesh && o.userData.armor) zirhli = true; });   // zırh giyiliyse ölçü zırhtan: geriye kalan saç silahı uzaklaştırmasın
  gov.updateWorldMatrix(true, false); const cs = gov.getWorldScale(V()).x, birim = 1 / cs;
  p.model.traverse((o) => { if (!o.isSkinnedMesh || !o.visible || o.userData.outline || !o.geometry.attributes.skinIndex || (zirhli && !o.userData.armor)) return; const ci = o.skeleton.bones.indexOf(gov); if (ci < 0) return; F = F || cerceve(p, o.skeleton, ci); if (F) L.push(yuzey(o, ci, F, birim)); });
  if (!F) return null;
  const om = F.omuz / birim, yr = F.ayak / birim - 0.07, boy = S.y1 - S.y0, yukari = tip === 'uzun'; let th, gx, gy, dx, dy, tut;
  if (yukari) {   // asa, kargı, mızrak, yay: ortası sırtın ortasında, başı sağ omzun üstünde
    const yari = boy / 2, orta = (S.y0 + S.y1) / 2; let yc = om - (boy > 1.8 ? 0.3 : 0.18); th = Math.max(boy > 1.8 ? 0.66 : 0.52, Math.acos(cl((yc - yr - 0.18) / yari, 0.55, 1))); yc = Math.max(yc, yr + 0.18 + yari * Math.cos(th));
    dx = Math.sin(th); dy = Math.cos(th); gx = -dx * orta; gy = yc - dy * orta; tut = cl(orta + (om + 0.05 - yc) / dy, S.y0 + 0.1, S.y1 - 0.3);
  } else {   // kılıç, balta, çekiç, hançer: kabzası sağ omzun üstünde, ucu sol kalçaya iner
    gy = om + (boy < 0.95 ? -0.07 : 0.06); const inis = gy - yr - 0.26; th = Math.max(boy < 0.95 ? 0.72 : 0.6, Math.acos(cl(inis / S.y1, 0.45, 1))); gy = Math.max(gy, yr + 0.26 + S.y1 * Math.cos(th)); gy = Math.min(gy, om + 0.22);
    dx = -Math.sin(th); dy = -Math.cos(th); gx = cl(Math.tan(th) * (gy - om + 0.2), boy < 0.95 ? 0.15 : 0.1, 0.25); tut = 0;
  }
  gx *= yon; dx *= yon;
  // sırta yaslanma: silahın bedene değen her dilimi yüzeyin dışında kalır; eğim sırtın kendi eğimine uyar
  const nk = (s) => [gx + dx * s, gy + dy * s], ust = om - 0.04, al = om - 0.36, sAt = (y) => (y - gy) / dy, zU = derinlik(L, ...nk(sAt(ust))), zA = derinlik(L, ...nk(sAt(al))), egim = zU !== null && zA !== null ? cl((zU - zA) / (ust - al), -0.3, 0.3) : 0;
  let z0 = -1; for (let i = 0; i < N; i++) { const s = S.y0 + (i + 0.5) / N * boy, [x, y] = nk(s); if (y < om - 0.5 || y > om + 0.08) continue; const d = derinlik(L, x, y); if (d !== null) z0 = Math.max(z0, d - S.alt[i] - egim * (y - om)); }
  if (z0 < 0) z0 = 0.14 - S.alt.reduce((a, b) => Math.min(a, b), 0); z0 += 0.012 + ekKalinlik;
  const nokta = (x, y, z) => V().addScaledVector(F.R, x * birim + F.orta).addScaledVector(F.U, y * birim).addScaledVector(F.B, z * birim), y = V().addScaledVector(F.R, dx).addScaledVector(F.U, dy).addScaledVector(F.B, egim * dy).normalize(), z = F.B.clone().addScaledVector(y, -F.B.dot(y)).normalize(), x = V().crossVectors(y, z);
  return { gov, p: nokta(gx, gy, z0 + egim * (gy - om)), q: Q().setFromRotationMatrix(M4().makeBasis(x, y, z)), tut, yukari, kal: S.kal, cs };
}
const tipi = (w, def, spec) => (def && (def.type === 'staff' || def.type === 'bow')) || (spec && (spec.ikiel || (spec.len >= 1.75 && spec.grip >= 0.25))) ? 'uzun' : 'kilic';
function kayit(p, w, yon) {   // silah ele ilk takıldığında el yerini saklar
  if (!w) return null; if (w.userData.ready && !w.userData.bekle) { w.userData.bekle = true; w.userData.ready.then(() => { w.userData.hazir = true; }); }
  w.updateWorldMatrix(true, false); return { w, el: w.parent, p0: w.position.clone(), q0: w.quaternion.clone(), s0: w.scale.clone(), yon, sirt: null, ws: w.getWorldScale(V()).x };
}
const H = M4(), T1 = V(), T2 = V(), T3 = V(), f = V(), r = V(), u = new THREE.Vector3(0, 1, 0), qa = Q(), qb = Q(), qw = Q(), qn = Q(), bp = V(), bq = Q(), bs = V(), wp = V(), m1 = M4(), yx = V(), yy = V(), yz = V();
const eleTak = (k) => { if (k.w.parent !== k.el) k.el.add(k.w); k.w.position.copy(k.p0); k.w.quaternion.copy(k.q0); k.w.scale.copy(k.s0); };
const sirtaTak = (k) => { const s = k.sirt; if (k.w.parent !== s.gov) s.gov.add(k.w); k.w.position.copy(s.p); k.w.quaternion.copy(s.q); k.w.scale.setScalar(k.ws / s.cs); };

export const savasta = (p) => { if (p) p.savasZ = performance.now(); };   // vurdu, vuruldu ya da saldırı düğmesine bastı
// Kare başında, duruşlar hesaplanmadan: silahı ele geri koyar (hareket eldeki yerinden hesaplanır). Döner: silah elde mi (iki elle tutuş çalışsın mı)
export function sirtOnce(p) {
  const K = p.kin; if (!K || !K.L.length || K.w !== p.wMesh || K.wl !== p.wMeshL) return !K || K.t < 1;
  if (K.t > 0 && K.t < 1) for (const k of K.L) eleTak(k); return K.t < 1;
}
// Kare sonunda, bütün duruşlardan sonra
export function sirtGuncelle(p, dt, FACE, def, spec, yakin) {
  if (!p.wMesh || !p.wMesh.parent || !p.model || !p.bones || !p.bones.fore) { if (p.kin && p.kin.w !== p.wMesh) { p.kin.L = []; p.kin.w = null; } return; }
  const K = p.kin || (p.kin = { t: 1, L: [], w: null, wl: null, iz: '' }), simdi = performance.now();
  if (K.w !== p.wMesh || K.wl !== p.wMeshL) { K.w = p.wMesh; K.wl = p.wMeshL; K.L = [kayit(p, p.wMesh, 1), kayit(p, p.wMeshL, -1)].filter(Boolean); K.iz = ''; }   // silah değişti: eskisi applyLook ile kalktı
  const mesgul = p.swingT > 0 || p.atkT > 0 || p.castT > 0 || !!p.move; if (mesgul) p.savasZ = simdi;
  const savas = p.savasZ && simdi - p.savasZ < SAVAS_SN * 1000 && !p.dead, hedef = savas ? 0 : p.dead ? K.t : 1;
  if (K.t === 0 && hedef === 0) return;
  const iz = (p.bodyMesh ? p.bodyMesh.geometry.uuid : '') + p.equipMeshes.length + (p.wMesh.userData.hazir ? 'h' : '') + (p.wMeshL && p.wMeshL.userData.hazir ? 'h' : '');
  if (K.iz !== iz) { K.iz = iz; const tip = tipi(p.wMesh, def, spec); let ek = 0; for (const k of K.L) { const yeni = yerlestir(p, k.w, tip, k.yon, ek); if (yeni) { k.sirt = yeni; ek += yeni.kal + 0.02; } } if (K.t === 1 && K.L.every((k) => k.sirt)) K.L.forEach(sirtaTak); }   // zırh ya da silah modeli gelince yeniden ölçülür
  if (!K.L.every((k) => k.sirt)) { K.t = 0; return; }   // bilinmeyen iskelet: silah eskisi gibi elde kalır
  if (K.t === hedef) { if (K.t === 1 && p.wMesh.parent !== K.L[0].sirt.gov) K.L.forEach(sirtaTak); return; }
  const sure = hedef === 0 ? (mesgul ? CEK_HIZLI : CEK) : KOY; K.t = yakin ? cl(K.t + (hedef > K.t ? 1 : -1) * dt / sure, 0, 1) : hedef;
  if (K.t === 0) { for (const k of K.L) if (k.w.parent !== k.el) eleTak(k); return; }   // kare başında ele konmuştu; iki elle tutuşun verdiği açı bozulmaz
  if (K.t === 1) { K.L.forEach(sirtaTak); return; }
  // ---- geçiş: silah elden omuz üstünden dolanıp sırta iner; el, silahı tutarak götürür ve bırakıp döner
  const an = p.group.rotation.y - FACE, a = yum(K.t / 0.72), el = yum(K.t / 0.16) * (1 - yum((K.t - 0.74) / 0.26)), uzak = 1 - a; f.set(Math.sin(an), 0, Math.cos(an)); r.crossVectors(f, u); p.model.updateMatrixWorld(true);
  for (const k of K.L) {
    const s = k.sirt, sag = k.yon > 0, ust = sag ? p.bones.arm : p.bones.armL, alt = sag ? p.bones.fore : p.bones.foreL, yan = k.yon, tut = s.tut * a; if (!ust || !alt) { if (K.t > 0.5) sirtaTak(k); continue; }
    if (k.w.parent !== k.el) eleTak(k); k.w.updateWorldMatrix(true, false); H.copy(k.w.matrixWorld); H.decompose(T1, qa, bs);   // eldeki yeri (o anki animasyonla)
    s.gov.matrixWorld.decompose(bp, bq, bs); qb.copy(bq).multiply(s.q); T3.copy(s.p).applyMatrix4(s.gov.matrixWorld);   // sırttaki yeri
    T1.add(yy.set(0, tut, 0).applyQuaternion(qa)); T3.add(yy.set(0, tut, 0).applyQuaternion(qb));   // tutulan nokta
    ust.getWorldPosition(wp); wp.addScaledVector(r, 0.2 * yan).addScaledVector(u, 0.36).addScaledVector(f, -0.02);
    if (s.yukari) { yy.copy(u).addScaledVector(f, 0.15).addScaledVector(r, 0.25 * yan).normalize(); yz.copy(f).negate(); } else { yy.copy(u).multiplyScalar(0.75).addScaledVector(f, -0.6).addScaledVector(r, 0.15 * yan).normalize(); yz.copy(u).addScaledVector(f, 0.9); }
    yz.addScaledVector(yy, -yz.dot(yy)).normalize(); yx.crossVectors(yy, yz); qw.setFromRotationMatrix(m1.makeBasis(yx, yy, yz));
    T2.copy(wp).multiplyScalar(2).addScaledVector(T1, -0.5).addScaledVector(T3, -0.5); const P = V().addScaledVector(T1, uzak * uzak).addScaledVector(T2, 2 * a * uzak).addScaledVector(T3, a * a);   // omuz üstünden geçen yay
    qn.copy(qw); qa.slerp(qw, a); qn.slerp(qb, a); qa.slerp(qn, a);
    // kol: bilek, avuç silahın tutulan noktasına gelecek şekilde
    const hand = k.el, q0 = ust.quaternion.clone(), q1 = alt.quaternion.clone(); const dir = V().copy(u).multiplyScalar(-1 + 1.5 * a).addScaledVector(r, 0.75 * yan).addScaledVector(f, -0.5 + 0.9 * a);
    for (let i = 0; i < 2; i++) { hand.updateWorldMatrix(true, false); const avuc = V().copy(k.p0).applyMatrix4(hand.matrixWorld), bil = hand.getWorldPosition(V()); kol(ust, alt, hand, V().copy(P).sub(avuc).add(bil), dir); }
    if (el < 1) { ust.quaternion.copy(q0.slerp(ust.quaternion, el)); alt.quaternion.copy(q1.slerp(alt.quaternion, el)); ust.updateMatrixWorld(true); }
    P.addScaledVector(yy.set(0, 1, 0).applyQuaternion(qa), -tut);
    if (k.w.parent !== s.gov) s.gov.add(k.w); m1.copy(s.gov.matrixWorld).invert(); k.w.position.copy(P).applyMatrix4(m1); k.w.quaternion.copy(bq.invert().multiply(qa)); k.w.scale.setScalar(k.ws / s.cs);
  }
}
