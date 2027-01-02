// Uzun saplı silahlar (kargı, teber): iki elle tutulur, dururken ve koşarken başı yerde sürünür; vuruşta sol el sapta kalır.
// Silahın yerel +y'si başa, +x'i namlunun ağzına bakar; kökeni sağ elin kavradığı yerdir (models.js grip).
import * as THREE from 'three';
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const f = V(), r = V(), u = new THREE.Vector3(0, 1, 0), d = V(), G = V(), a = V(), b = V(), c = V(), e = V(), t = V(), x = V(), z = V(), o = V(), q = Q(), q2 = Q(), m = new THREE.Matrix4();
const bul = (p, ad) => { p.elK = p.elK || {}; if (p.elK[ad] === undefined) p.elK[ad] = Object.values(p.boneMap).find((k) => k.isBone && k.name.endsWith(ad)) || null; return p.elK[ad]; };
function yonelt(bone, child, yon) {
  bone.updateWorldMatrix(true, true); bone.getWorldPosition(a); child.getWorldPosition(b).sub(a); if (b.lengthSq() < 1e-9) return;
  q.setFromUnitVectors(b.normalize(), yon); bone.parent.getWorldQuaternion(q2); bone.quaternion.premultiply(q2.clone().invert().multiply(q).multiply(q2)); bone.updateMatrixWorld(true);
}
// iki kemikli kol: bilek hedefe gider, dirsek verilen yöne bükülür
export function kol(ust, alt, el, hedef, dirsek) {
  const S = V(), E = V(), W = V(); ust.getWorldPosition(S); alt.getWorldPosition(E); el.getWorldPosition(W);
  const l1 = S.distanceTo(E), l2 = E.distanceTo(W), y = V().subVectors(hedef, S), D = Math.min(y.length(), (l1 + l2) * 0.995); y.normalize();
  const k = Math.max(-1, Math.min(1, (l1 * l1 + D * D - l2 * l2) / (2 * l1 * D))), yan = V().copy(dirsek).addScaledVector(y, -dirsek.dot(y)).normalize();
  E.copy(S).addScaledVector(y, l1 * k).addScaledVector(yan, l1 * Math.sqrt(1 - k * k)); W.copy(S).addScaledVector(y, D);
  yonelt(ust, alt, V().subVectors(E, S).normalize()); alt.getWorldPosition(E); yonelt(alt, el, V().subVectors(W, E).normalize());
}
// sol eli saptaki noktaya götürür; s: sağ elden geriye uzaklık (m)
function solEl(p, w, s, k) {
  const B = p.bones, el = bul(p, 'LeftHand'); if (!el || !B.armL || !B.foreL) return;
  const q0 = B.armL.quaternion.clone(), q1 = B.foreL.quaternion.clone(); w.updateWorldMatrix(true, false); G.set(0, -s, 0); w.localToWorld(G); el.getWorldPosition(o); B.foreL.getWorldPosition(c);
  G.addScaledVector(t.subVectors(G, c).normalize(), -0.07);   // bilek saptan bir avuç geride
  kol(B.armL, B.foreL, el, G, e.copy(u).multiplyScalar(-1).addScaledVector(r, -0.7));
  if (k < 1) { B.armL.quaternion.copy(q0.slerp(B.armL.quaternion, k)); B.foreL.quaternion.copy(q1.slerp(B.foreL.quaternion, k)); B.armL.updateMatrixWorld(true); }
}
export function ikiElle(p, dt, T, FACE, spec) {
  const w = p.wMesh, B = p.bones, el = bul(p, 'RightHand'); if (!w || !w.parent || !B || !B.arm || !B.fore || !el) return;
  if (!w.userData.q0) w.userData.q0 = w.quaternion.clone();
  const binek = !!p.mounted, bos = !p.dead && !binek && !p.rod && !(p.swingT > 0) && !(p.atkT > 0) && !(p.castT > 0) && !p.move;
  p.ikiK = (p.ikiK || 0) + ((bos ? 1 : 0) - (p.ikiK || 0)) * Math.min(1, dt * (bos ? 9 : 16)); p.kosK = (p.kosK || 0) + ((p.moving ? 1 : 0) - (p.kosK || 0)) * Math.min(1, dt * 8);
  w.quaternion.copy(w.userData.q0); const an = p.group.rotation.y - FACE, k = p.ikiK, K = p.kosK; f.set(Math.sin(an), 0, Math.cos(an)); r.crossVectors(f, u); p.model.updateMatrixWorld(true);
  if (k > 0.01) {
    const Y = p.group.getWorldPosition(V()).y, om = B.arm.getWorldPosition(V()), oL = B.armL.getWorldPosition(V()), s = Math.max(0.75, Math.min(1.5, (om.y + oL.y) / 2 - Y)) / 1.42, uc = spec.len * (1 - spec.grip) - 0.04;
    const qa = B.arm.quaternion.clone(), qb = B.fore.quaternion.clone(), qw = w.quaternion.clone(), orta = om.add(oL).multiplyScalar(0.5);
    G.copy(orta).setY(Y + (0.9 + 0.02 * Math.sin(T * 1.9)) * s).addScaledVector(r, 0.25 * s).addScaledVector(f, (0.36 - 0.06 * K) * s);   // sağ el: kalçanın önünde
    const yer = 0.03 + K * (0.05 + 0.04 * Math.abs(Math.sin(T * 9))), sn = Math.max(-0.95, Math.min(0.95, (G.y - Y - yer) / uc)), cs = Math.sqrt(1 - sn * sn), th = 1.13 + 0.12 * K; d.copy(u).multiplyScalar(-sn).addScaledVector(r, cs * Math.sin(th)).addScaledVector(f, cs * Math.cos(th));
    const hedef = G.clone();
    for (let i = 0; i < 2; i++) { el.updateWorldMatrix(true, false); w.updateWorldMatrix(true, false); w.getWorldPosition(o); el.getWorldPosition(c); kol(B.arm, B.fore, el, x.copy(hedef).sub(o).add(c).clone(), e.copy(u).multiplyScalar(-1).addScaledVector(r, 0.6).addScaledVector(f, -0.5).clone()); }
    if (k < 1) { B.arm.quaternion.copy(qa.slerp(B.arm.quaternion, k)); B.fore.quaternion.copy(qb.slerp(B.fore.quaternion, k)); B.arm.updateMatrixWorld(true); }
    x.copy(u).multiplyScalar(-1).addScaledVector(d, d.y).normalize(); z.crossVectors(x, d); m.makeBasis(x, d, z); q.setFromRotationMatrix(m); w.parent.getWorldQuaternion(q2);   // ağız yere bakar
    w.quaternion.copy(qw.slerp(q2.invert().multiply(q), k));
    w.updateWorldMatrix(true, false); w.getWorldPosition(o); const fazla = (o.y + d.y * uc * w.getWorldScale(c).y) - (Y + yer); if (k > 0.3) { const s2 = Math.max(-0.95, Math.min(0.95, (o.y - Y - yer) / (uc * c.y))), c2 = Math.sqrt(1 - s2 * s2); d.copy(u).multiplyScalar(-s2).addScaledVector(r, c2 * Math.sin(th)).addScaledVector(f, c2 * Math.cos(th)); x.copy(u).multiplyScalar(-1).addScaledVector(d, d.y).normalize(); z.crossVectors(x, d); m.makeBasis(x, d, z); q.setFromRotationMatrix(m); w.parent.getWorldQuaternion(q2); const dz = Math.min(1, (k - 0.3) / 0.65) * Math.min(1, Math.abs(fazla) / 0.02); w.quaternion.slerp(q2.invert().multiply(q), dz * dz * (3 - 2 * dz)); }   // kademeli: silah birden sıçramaz. kol yetişmediyse baş yine yere iner
  }
  const vurus = !binek && !p.dead && !p.move && !(p.castT > 0) && (p.swingT > 0 || p.atkT > 0) ? 1 : 0; if (k > 0.01 || vurus) solEl(p, w, spec.sol || 0.44, Math.max(k, vurus));
}
