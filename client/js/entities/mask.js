// Yüz maskesi: karakterin 'Head' kemiğine bağlanır; kafanın gerçek ölçüsü (deri uygulanmış köşelerden) ölçülüp maske ona göre
// büyütülür ve yüzün önüne oturtulur. Ölçüm modelin kendi eksenlerinde yapılır (model +z'ye bakar, +y yukarı).
import * as THREE from 'three';

const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();

function findBone(model, re) { let b = null; model.traverse((o) => { if (!b && o.isBone && re.test(o.name)) b = o; }); return b; }

// Baş çevresindeki köşeleri (deri uygulanmış, modelin eksenlerinde, baş kemiğinden başlayarak) toplar
function sampleHead(model, head, A) {
  const top = findBone(model, /HeadTop_End$/);
  A.updateWorldMatrix(true, false);
  const inv = new THREE.Matrix4().copy(A.matrixWorld).invert();
  const toA = (w) => w.clone().applyMatrix4(inv);
  const hp = toA(head.getWorldPosition(new THREE.Vector3()));
  const tp = top ? toA(top.getWorldPosition(new THREE.Vector3())) : null;
  const h = Math.max(1e-4, tp ? tp.distanceTo(hp) : 0.2);
  const c = tp ? hp.clone().add(tp).multiplyScalar(0.5) : new THREE.Vector3(hp.x, hp.y + h * 0.5, hp.z), R = h * 0.78;
  const xs = [], ys = [], zs = [];
  const mw = new THREE.Matrix4();
  model.traverse((o) => {
    if (!o.isMesh || o.userData.outline || o.userData.maskPart || !o.geometry.attributes.position) return;
    const pos = o.geometry.attributes.position; o.updateWorldMatrix(true, false);
    mw.multiplyMatrices(inv, o.matrixWorld);
    const step = pos.count > 80000 ? 2 : 1;
    for (let i = 0; i < pos.count; i += step) {
      _v.fromBufferAttribute(pos, i);
      if (o.isSkinnedMesh) { o.applyBoneTransform(i, _v); }
      _v.applyMatrix4(mw);
      if (_v.distanceToSquared(c) > R * R) continue;
      xs.push(_v.x); ys.push(_v.y); zs.push(_v.z);
    }
  });
  return { xs, ys, zs, hp, h, c, R };
}

// sınıfa özel ince ayar (ölçü çarpanı k, dikey kayma dy: yüz yüksekliğine oranla, + yukarı)
export const MASK_FIT = {};   // varsayılan ölçü tüm sınıflarda yüzü kaş-çene arası tam kaplar (headless testle doğrulandı)

// maskScene: models/masks/*.glb sahnesi (genişlik 1, yüz +z, orta orijinde); dims=[1, yükseklik, derinlik]
// Ölçüm bağlama (rest) duruşunda yapılır: animasyonun anlık duruşu maskenin eğimini bozmasın. Sonra kemikler eski hâline döner.
export function fitMask(model, head, maskScene, dims, opt = {}) {
  const saved = [], skels = new Set();
  model.traverse((o) => { if (o.isSkinnedMesh && o.skeleton) skels.add(o.skeleton); });
  for (const sk of skels) for (const b of sk.bones) saved.push([b, b.position.clone(), b.quaternion.clone(), b.scale.clone()]);
  for (const sk of skels) sk.pose();
  try { return fitMaskRest(model, head, maskScene, dims, opt); }
  finally { for (const [b, p, q, sc] of saved) { b.position.copy(p); b.quaternion.copy(q); b.scale.copy(sc); } model.updateMatrixWorld(true); }
}

function fitMaskRest(model, head, maskScene, dims, opt) {
  model.updateMatrixWorld(true); head.updateWorldMatrix(true, false);
  const A = new THREE.Group(); A.name = 'maskFrame'; A.userData.maskPart = true;
  head.getWorldQuaternion(_q); model.getWorldQuaternion(_q2); A.quaternion.copy(_q).invert().multiply(_q2);
  head.add(A);
  const S = sampleHead(model, head, A);
  const n = S.xs.length;
  if (n < 30) { console.warn('maske: baş köşesi bulunamadı', S.h, S.R, S.c.toArray()); head.remove(A); return null; }
  const srt = (a) => Float32Array.from(a).sort(); const sx = srt(S.xs), sy = srt(S.ys), sz = srt(S.zs);
  const pc = (a, f) => a[Math.min(a.length - 1, Math.max(0, Math.floor(a.length * f)))];
  const z1 = pc(sz, 0.995), z0 = pc(sz, 0.01), slab = (z1 - z0) * (opt.slab != null ? opt.slab : 0.3);
  const fx = [], fy = [];
  for (let i = 0; i < n; i++) if (S.zs[i] > z1 - slab && S.ys[i] > S.hp.y + S.h * 0.18) { fx.push(S.xs[i]); fy.push(S.ys[i]); }
  fx.sort((a, b) => a - b); fy.sort((a, b) => a - b);
  const ok = fx.length > 20;
  const W = ok ? pc(fx, 0.97) - pc(fx, 0.03) : pc(sx, 0.97) - pc(sx, 0.03), xc = ok ? (pc(fx, 0.97) + pc(fx, 0.03)) / 2 : (pc(sx, 0.97) + pc(sx, 0.03)) / 2;
  const Hf = ok ? pc(fy, 0.97) - pc(fy, 0.03) : S.h, yc = ok ? (pc(fy, 0.97) + pc(fy, 0.03)) / 2 : S.hp.y + S.h * 0.5;
  const s = Math.min(W * (opt.w != null ? opt.w : 1.05), Hf * (opt.h != null ? opt.h : 1.35) / dims[1]) * (opt.k || 1.02);
  const mask = maskScene.clone(true);
  const holder = new THREE.Group(); holder.name = 'maskHolder'; holder.userData.maskPart = true;
  mask.traverse((o) => { if (o.isMesh) { o.userData.maskPart = true; o.castShadow = false; o.frustumCulled = false; } });
  holder.add(mask); holder.scale.setScalar(s);
  holder.position.set(xc, yc - dims[1] * s * (opt.down != null ? opt.down : 0.3) + (opt.dy || 0) * Hf, z1 - dims[2] * s * (0.5 - (opt.fwd != null ? opt.fwd : 0.46)));
  A.add(holder);
  return { holder, frame: A, info: { n, W, Hf, xc, yc, z1, s, h: S.h } };
}

export function removeMask(m) { if (!m) return; m.frame.removeFromParent(); m.frame.traverse((o) => { if (o.isMesh && !o.userData.shared) { /* geometri paylaşımlı (klon): bırak */ } }); }
