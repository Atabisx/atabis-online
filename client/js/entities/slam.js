// Boss "yere vurma": iskelet üzerinde procedural animasyon (IK). Hazır klip gerekmez, modeli değiştirmez.
// Zincir: gövde (omurga) -> köprücük -> üst kol -> ön kol -> el. Her kare, mixer'dan SONRA çağrılır;
// önce omurgayı eğer/döndürür, sonra eli hedef noktaya götürmek için iki kemikli IK çözer (dünya uzayında).
import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion();
const wp = (o, v) => o.getWorldPosition(v);

// sağ kol adları: Mixamo, Bip001, bip01, Rigify (ORG/DEF), upper_arm.R vb.
const UPPER_L = [/^mixamorig:?LeftArm$/i, /^Bip001[-_ ]L[-_ ]?UpperArm$/i, /^bip01_l_upperarm$/i, /^(Devil1_)?LeftArm$/, /^upper_arm[._-]?L$/i];
const UPPER_R = [/^mixamorig:?RightArm$/i, /^Bip001[-_ ]R[-_ ]?UpperArm$/i, /^bip01_r_upperarm$/i, /^(Devil1_)?RightArm$/, /^upper_arm[._-]?R$/i];
const rx = (re) => (o) => o.isBone && re.test(o.name);
const firstChild = (b, re) => b.children.find((o) => o.isBone && re.test(o.name));

export function makeSlamRig(root, left) {
  const KEY = left ? '_slamRigL' : '_slamRig', UPPER = left ? UPPER_L : UPPER_R;
  if (root.userData[KEY] !== undefined) return root.userData[KEY];
  // yalnızca gerçekten deriye bağlı kemikler (bazı modellerde aynı adlı kılavuz kemikler de bulunur)
  const set = new Set(); root.traverse((o) => { if (o.isSkinnedMesh && o.skeleton) o.skeleton.bones.forEach((b) => set.add(b)); });
  const bones = [...set]; if (!bones.length) root.traverse((o) => { if (o.isBone) bones.push(o); });
  let up = null, fore = null, hand = null;
  for (const b of bones) {   // adı uyan ve altında ön kol + el zinciri olan ilk kemik
    if (!UPPER.some((re) => re.test(b.name))) continue;
    const f2 = firstChild(b, /fore|lower/i), h2 = f2 && firstChild(f2, /hand/i);
    if (f2 && h2) { up = b; fore = f2; hand = h2; break; }
  }
  if (!up) return (root.userData[KEY] = null);
  // omurga: köprücükten (varsa) yukarı doğru en fazla 3 kemik; kök/armature atlanır
  const spine = []; let p = up.parent;
  while (p && p.isBone && spine.length < 3) { if (/hip|pelvis/i.test(p.name)) break; if (/spine|chest|torso|abdomen/i.test(p.name)) spine.push(p); p = p.parent; }
  // bacaklar: uyluk -> kaval -> ayak (diz bükerek çömelme için); bulunamazsa çömelme küçük kalır
  const legs = [];
  for (const b of bones) {
    if (!/upleg|thigh|upper_?leg/i.test(b.name) || /twist|end$/i.test(b.name)) continue;
    const sh = b.children.find((o) => o.isBone && /calf|shin|lower_?leg|^.*leg$/i.test(o.name) && !/up|thigh|twist/i.test(o.name));
    const ft = sh && firstChild(sh, /foot/i);
    if (sh && ft) legs.push({ th: b, sh, ft });
  }
  const rig = { up, fore, hand, spine, legs: legs.slice(0, 2), L1: 0, L2: 0 };
  root.userData[KEY] = rig; return rig;
}

// dünya uzayında: bone'un child'a bakan yönünü hedef yöne çevirir
function aim(bone, child, target) {
  bone.updateWorldMatrix(true, false);
  wp(bone, _a); wp(child, _b);
  _b.sub(_a); if (_b.lengthSq() < 1e-10) return;
  _c.copy(target).sub(_a); if (_c.lengthSq() < 1e-10) return;
  _q.setFromUnitVectors(_b.normalize(), _c.normalize());
  bone.getWorldQuaternion(_q2); _q2.premultiply(_q);
  bone.parent.getWorldQuaternion(_q3).invert();
  bone.quaternion.copy(_q3.multiply(_q2));
  bone.updateMatrixWorld(true);
}
// dünya ekseni etrafında kemiği döndürür (omurga eğimi / burulması)
function rotW(bone, axis, ang) {
  if (!ang) return;
  bone.getWorldQuaternion(_q2); _q.setFromAxisAngle(axis, ang); _q2.premultiply(_q);
  bone.parent.getWorldQuaternion(_q3).invert();
  bone.quaternion.copy(_q3.multiply(_q2)); bone.updateMatrixWorld(true);
}
const ease = (k) => 1 - (1 - k) * (1 - k), ss = (k) => k * k * (3 - 2 * k), cl = (k) => Math.min(1, Math.max(0, k));

// diz bükülünce kalçanın ne kadar alçaldığı (ayak aynı noktada kalacak şekilde kaval açısı hesaplanır)
function kneeDrop(rig, th) {
  const a = rig.la, b = rig.lb, sp = Math.min(1, (a / b) * Math.sin(th)), ph = Math.asin(sp);
  return Math.max(0, a + b - (a * Math.cos(th) + b * Math.cos(ph)));
}
// ilk çağrıda kol uzunluklarını (dünya ölçeğinde) ölç
function measure(rig, root) {
  root.updateMatrixWorld(true);
  wp(rig.up, _a); wp(rig.fore, _b); wp(rig.hand, _c);
  rig.L1 = _a.distanceTo(_b); rig.L2 = _b.distanceTo(_c); rig.sc0 = rig.up.scale.clone();
  // gövde: omuzun kalçadan uzaklığı ve dikeyden açısı (yere uzanmak için ne kadar eğilmesi gerektiğini bulmakta kullanılır)
  const hipB = rig.spine.length ? rig.spine[rig.spine.length - 1].parent : null, H = hipB ? wp(hipB, new THREE.Vector3()) : wp(root, new THREE.Vector3());
  if (rig.legs.length) { const l = rig.legs[0]; wp(l.th, _a); wp(l.sh, _b); wp(l.ft, _c); rig.la = rig.legs[0].a = _a.distanceTo(_b); rig.lb = _b.distanceTo(_c); }
  rig.kneeMax = 0.6; rig.dropMax = rig.legs.length ? kneeDrop(rig, 0.6) : 0.06 * Math.abs(wp(rig.up, _a).y - wp(root, _b).y);
  wp(rig.up, _a); rig.hipY = H.y; rig.Ls = Math.max(0.2, _a.distanceTo(H)); rig.phi0 = Math.acos(Math.min(1, Math.max(-1, (_a.y - H.y) / rig.Ls)));
}

// m.slam = { t0, D, gx, gz, fw (zorunlu uzaklık), onHit } ; D: temas anı (ms)
export function slamAnimate(m, groundH) {
  const s = m.slam; if (!s) return;
  const t = performance.now() - s.t0, T_END = s.D + 700;
  const root = m.v.root, rig = makeSlamRig(root, s.left); if (!rig) { m.slam = null; return; }
  if (!rig.L1) measure(rig, root);
  if (t > T_END) { rig.up.scale.copy(rig.sc0); m.slam = null; return; }
  rig.up.scale.copy(rig.sc0);   // her kare başlangıç ölçeğinden başla (mixer ölçeği sıfırlamayabilir)
  root.updateMatrixWorld(true);
  // yön vektörleri (dünya): ileri = kökün +Z'si; yan = omuzun gövdeye göre tarafı
  const f = new THREE.Vector3(0, 0, 1).applyQuaternion(root.getWorldQuaternion(new THREE.Quaternion())); f.y = 0; f.normalize();
  const S0 = wp(rig.up, new THREE.Vector3()), R0 = wp(root, new THREE.Vector3());
  const side = new THREE.Vector3().copy(S0).sub(R0); side.y = 0; side.addScaledVector(f, -side.dot(f));
  if (side.lengthSq() < 1e-6) side.crossVectors(f, UP); side.normalize();
  const back = f.clone().negate(), L = rig.L1 + rig.L2;
  if (s.lunge === undefined) {   // ilk karede: hedef kolun erişiminden uzaksa gövde öne atılır (en çok 2,2 m)
    const g0 = groundH(s.gx, s.gz), dy0 = S0.y - g0, hm = Math.sqrt(Math.max(0.01, (L * 0.9) ** 2 - dy0 * dy0));
    s.lunge = Math.min(2.2, Math.max(0, Math.hypot(s.gx - S0.x, s.gz - S0.z) - hm));
  }

  // zaman çizelgesi: 0..W hazırlık (geri yaslan + kol kalkar), W..D-STRIKE tepe (titreme), D-STRIKE..D iniş, D..D+120 bekle, sonra toparlan
  const STRIKE = s.hard ? 120 : 190, W = Math.max(300, s.D - STRIKE - 120);
  let raise = 0, strike = 0, rec = 0;
  if (t < s.D - STRIKE) raise = ease(cl(t / W)); else raise = 1;
  if (t >= s.D - STRIKE) strike = Math.pow(cl((t - (s.D - STRIKE)) / STRIKE), 2.2);   // hızlanarak iner
  if (t > s.D + 120) rec = ss(cl((t - s.D - 120) / 580));
  const lift = raise * (1 - strike), body = (1 - rec);
  // kollar kısa ise omuz yere yaklaşsın diye gövde daha çok öne eğilir (0,6 - 1,3 rad)
  const gyG = groundH(s.gx, s.gz), hold0 = L * 0.97;
  if (s.sl === undefined) { const cn = (hold0 * 0.9 + gyG - (rig.hipY - rig.dropMax)) / rig.Ls; s.sl = Math.min(0.9, Math.max(0.45, Math.acos(Math.min(1, Math.max(-1, cn))) - rig.phi0)); }
  const lean = (-0.30 * lift + s.sl * strike) * body;          // gövde: önce geri, sonra öne çök
  const twist = (-0.45 * lift + 0.30 * strike) * body * (s.left ? -1 : 1);         // omuzlar: geri döner, sonra ileri
  const shake = (t > W * 0.7 && t < s.D - STRIKE ? Math.sin(t * 0.09) * 0.02 : 0);

  // gövde: omurga kemiklerine eşit dağıt (dünya yan ekseni = pitch, dikey eksen = burulma)
  const pitchAxis = new THREE.Vector3().crossVectors(UP, f);   // + açı = öne eğilme
  if (rig.spine.length) {
    const n = rig.spine.length;
    // eğim ağırlıklı olarak en alt omurgadan (kalça yakını) yapılır; üst omurgalar eğriyi yumuşatır
    const wts = n === 1 ? [1] : n === 2 ? [0.3, 0.7] : [0.15, 0.25, 0.6];   // spine[0] = omuza en yakın
    rig.spine.forEach((b, i) => { rotW(b, pitchAxis, (lean + shake) * wts[i]); rotW(b, UP, twist * wts[i]); });
  }
  // ileri atılma: kök biraz öne kayar (erişim yetmiyorsa) ve çömelir
  const stepK = ss(cl((t - W * 0.25) / Math.max(1, s.D - STRIKE - W * 0.25)));
  const lunge = (s.lunge || 0) * (0.55 * stepK + 0.45 * strike) * body, kn = (0.3 * lift + strike) * body;
  let crouch = 0;
  if (rig.legs.length) {
    const th = rig.kneeMax * kn, a = rig.la, b = rig.lb, ph = Math.asin(Math.min(1, (a / b) * Math.sin(th)));
    crouch = kneeDrop(rig, th);
    for (const l of rig.legs) { rotW(l.th, pitchAxis, th); rotW(l.sh, pitchAxis, -(th + ph)); }
  } else crouch = rig.dropMax * kn;
  root.position.x += f.x * lunge; root.position.z += f.z * lunge; root.position.y -= crouch;
  // vuruş anında kol hafifçe uzar (en çok %40): kısa kollu devlerin eli de yere yetişir (yumruk iri görünür)
  const sc = 1 + (s.hard ? 0.6 : 0.5) * strike * body; if (sc > 1.001) rig.up.scale.copy(rig.sc0).multiplyScalar(sc);
  root.updateMatrixWorld(true);
  const Le = L * sc, L1e = rig.L1 * sc, L2e = rig.L2 * sc;

  // el hedefi: kalkış = omuz üstü/arkası, iniş = yerde temas noktası
  const S = wp(rig.up, new THREE.Vector3());
  const gy = groundH(s.gx, s.gz);
  const hold = Le * 0.97;
  if (strike > 0.5 && rig.Ls) { const err = S.y - (gy + hold * 0.9); s.sl = Math.min(0.9, Math.max(0.45, s.sl + Math.min(0.12, Math.max(-0.12, err / rig.Ls)))); }   // omuz yere yetişecek kadar alçalana dek eğimi ayarla
  const raised = S.clone().addScaledVector(UP, Le * 0.92).addScaledVector(back, Le * 0.22).addScaledVector(side, Le * 0.12);
  const rest = S.clone().addScaledVector(UP, -Le * 0.15).addScaledVector(side, Le * 0.35).addScaledVector(f, Le * 0.1);
  const G = new THREE.Vector3(s.gx, gy + 0.08, s.gz);
  // erişimi sınırla: yatay uzaklık omuzdan en çok sqrt(L² - dy²)
  const dy = S.y - G.y, hmax = Math.sqrt(Math.max(0.01, hold * hold - dy * dy));
  const dh = Math.hypot(G.x - S.x, G.z - S.z); if (dh > hmax) { G.x = S.x + (G.x - S.x) * hmax / dh; G.z = S.z + (G.z - S.z) * hmax / dh; }
  const T = new THREE.Vector3();
  if (strike > 0) { T.lerpVectors(raised, G, strike); T.y += Math.sin(strike * Math.PI) * Le * 0.12; }
  else T.lerpVectors(rest, raised, raise);
  if (t > s.D) T.lerpVectors(G, rest, rec);
  T.y = Math.max(T.y, gy + 0.05);   // el zemine girmez

  // iki kemikli IK: dirsek kutup noktasına doğru bükülür
  const pole = new THREE.Vector3().copy(side).multiplyScalar(0.9).addScaledVector(UP, -0.35 + 0.9 * strike).addScaledVector(back, 0.25 * lift);
  const d0 = T.clone().sub(S), dist = Math.min(Math.max(d0.length(), Math.abs(L1e - L2e) + 0.02), hold);
  const dir = d0.normalize(), a = (L1e * L1e - L2e * L2e + dist * dist) / (2 * dist), h = Math.sqrt(Math.max(0, L1e * L1e - a * a));
  pole.addScaledVector(dir, -pole.dot(dir)).normalize();
  const E = S.clone().addScaledVector(dir, a).addScaledVector(pole, h);
  E.y = Math.max(E.y, gy + 0.15);   // dirsek de zemine girmez
  const Tc = S.clone().addScaledVector(dir, dist);
  aim(rig.up, rig.fore, E);
  aim(rig.fore, rig.hand, Tc);
  // temas anı: etki bir kez tetiklenir (el gerçekten yere değdiğinde)
  if (!s.hit && t >= s.D) { s.hit = true; const hp = wp(rig.hand, new THREE.Vector3()); s.onHit && s.onHit(hp.x, hp.z, Tc); }
}
