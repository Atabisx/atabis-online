// Treant (devasa ağaç boss): GLB'nin iskeleti/animasyonu yok, bu yüzden tek parça ağ üçgen merkezlerine göre
// gövde + iki kola bölünür (köşe verisi paylaşılır, yalnız indeks farklı) ve kodla oynatılır.
import * as THREE from 'three';

const SHOULDER = 2.0, SH_X = 0.95;       // omuz yüksekliği / yanal uzaklığı (model uzayı, 3,9 m boy)
const HIP = 1.1;

function glowTex(rgb) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  if (x && x.createRadialGradient) { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, `rgba(${rgb},1)`); g.addColorStop(0.35, `rgba(${rgb},0.4)`); g.addColorStop(1, `rgba(${rgb},0)`); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// opts: arms (kollar ayrılsın mı), armX/armY0/armY1/shX/shY (kol bölme ve omuz), hip (gövde eğilme ekseni),
// eyeY/eyeZ/eyeX/chestY/chestZ, chestRgb, eyeRgb, rageMix (öfkede kırmızıya karışma)
export function treantInstance(scene, size = 8, opts = {}) {
  const O = Object.assign({ arms: true, armX: SH_X + 0.1, armY0: 1.05, armY1: 3.0, shX: SH_X, shY: SHOULDER, hip: HIP, eyeX: 0.2, eyeY: 2.78, eyeZ: 0.62, chestY: 1.95, chestZ: 0.8, chestRgb: '120,255,90', eyeRgb: '255,40,20', rageMix: 0.18, eyeS: 0.34, armScale: 1, legsY: 0, fistX: 0.95, fistY0: 0.4, fistY1: 1.4 }, opts);
  let mesh = null; scene.traverse((o) => { if (o.isMesh && !mesh) mesh = o; });
  scene.updateMatrixWorld(true);
  const geo = mesh.geometry.clone(); geo.applyMatrix4(mesh.matrixWorld);
  geo.computeBoundingBox(); const bb = geo.boundingBox, H = bb.max.y - bb.min.y;
  geo.translate(-(bb.max.x + bb.min.x) / 2, -bb.min.y, -(bb.max.z + bb.min.z) / 2);
  const P = geo.attributes.position;
  const idx = geo.index ? geo.index.array : (() => { const a = new Uint32Array(P.count); for (let i = 0; i < a.length; i++) a[i] = i; return a; })();
  const body = [], armA = [], armB = [], legs = [];
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i], b = idx[i + 1], c = idx[i + 2];
    const x = (P.getX(a) + P.getX(b) + P.getX(c)) / 3, y = (P.getY(a) + P.getY(b) + P.getY(c)) / 3;
    const arm = O.arms && Math.abs(x) > O.armX && y > O.armY0 && y < O.armY1;
    (arm ? (x > 0 ? armA : armB) : (O.legsY && y < O.legsY ? legs : body)).push(a, b, c);
  }
  const armVerts = [new Set(), new Set()];
  for (const [si, arr] of [armA, armB].entries()) for (const v of arr) armVerts[si].add(v);
  const mat = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material).clone();
  mat.emissive = new THREE.Color('#000000');
  const mk = (arr) => { const g = new THREE.BufferGeometry(); for (const k of Object.keys(geo.attributes)) g.setAttribute(k, geo.attributes[k]); g.setIndex(new THREE.BufferAttribute(arr.length > 65535 * 3 || P.count > 65535 ? new Uint32Array(arr) : new Uint16Array(arr), 1)); g.userData = { shared: true }; return g; };
  const holder = new THREE.Group(), tilt = new THREE.Group(), inner = new THREE.Group();
  tilt.position.y = O.hip; inner.position.y = -O.hip; holder.add(tilt); tilt.add(inner);
  const bm = new THREE.Mesh(mk(body), mat); inner.add(bm);
  if (legs.length) holder.add(new THREE.Mesh(mk(legs), mat));   // ayaklar/kökler yerinde kalır, gövde eğilirken zemine batmaz
  const pivA = new THREE.Group(), pivB = new THREE.Group();
  pivA.position.set(O.shX, O.shY, 0); pivB.position.set(-O.shX, O.shY, 0);
  for (const [piv, arr] of [[pivA, armA], [pivB, armB]]) { const m = new THREE.Mesh(mk(arr), mat); m.position.set(-piv.position.x, -piv.position.y, 0); piv.add(m); inner.add(piv); }
  pivA.scale.setScalar(O.armScale); pivB.scale.setScalar(O.armScale);
  const k = size / H; if (!O.arms) { pivA.visible = pivB.visible = false; } holder.scale.setScalar(k);
  // öfke gözleri ve göğüs enerjisi
  const eyeT = glowTex(O.eyeRgb), chestT = glowTex(O.chestRgb);
  const eyes = [-1, 1].map((s) => { const e = new THREE.Sprite(new THREE.SpriteMaterial({ map: eyeT, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false })); e.scale.setScalar(O.eyeS); e.position.set(s * O.eyeX, O.eyeY, O.eyeZ); e.renderOrder = 10; inner.add(e); return e; });
  const chest = new THREE.Sprite(new THREE.SpriteMaterial({ map: chestT, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); chest.position.set(0, O.chestY, O.chestZ); inner.add(chest);
  const ctl = { noArms: !O.arms, lean: 0, aA: 0, aB: 0, zA: 0, zB: 0, glow: 0, rage: 0, shake: 0 };
  const cur = { lean: 0, aA: 0, aB: 0, zA: 0, zB: 0 };
  let tt = Math.random() * 10; const red = new THREE.Color('#ff5a3a'), base = mat.color.clone();
  function update(t, moving, atk, dt) {
    dt = dt || 0.016; tt += dt;
    const kk = 1 - Math.exp(-(ctl.speed || 10) * dt);
    for (const key of ['lean', 'aA', 'aB', 'zA', 'zB']) cur[key] += (ctl[key] - cur[key]) * kk;
    const sway = moving ? Math.sin(tt * 3.2) : 0, br = Math.sin(tt * 1.6);
    tilt.rotation.x = cur.lean + (moving ? 0.06 : 0) + br * 0.012;
    tilt.rotation.z = sway * 0.035;
    holder.position.y = moving ? Math.abs(Math.sin(tt * 3.2)) * 0.06 * size / 8 : 0;
    const sh = ctl.shake ? (Math.random() - 0.5) * 0.05 * ctl.shake : 0; inner.position.x = sh;
    pivA.rotation.set(cur.aA + (moving ? Math.sin(tt * 3.2) * 0.25 : br * 0.03), 0, cur.zA);
    pivB.rotation.set(cur.aB + (moving ? -Math.sin(tt * 3.2) * 0.25 : -br * 0.03), 0, cur.zB);
    for (const e of eyes) e.material.opacity = ctl.rage * (0.8 + 0.2 * Math.sin(tt * 12));
    mat.color.copy(base).lerp(red, ctl.rage * O.rageMix); mat.emissive.setRGB(0.08 * ctl.rage * (0.8 + 0.2 * Math.sin(tt * 9)), 0.02 * ctl.rage, 0);
    chest.material.opacity = Math.min(0.75, ctl.glow); chest.scale.setScalar(0.3 + ctl.glow * 2.0 + Math.sin(tt * 25) * 0.1 * ctl.glow);
  }
  // yumrukların yere değdiği noktalar (dünya uzayı): her kolun en alçak köşelerinin ortalaması
  const _v = new THREE.Vector3();
  function fists() {
    holder.updateWorldMatrix(true, true);
    const res = [];
    if (!O.arms) {   // kolsuz modeller (Magma): yumruk bölgesindeki (yanlarda, elde yüksekliğinde) köşelerin en alçakları
      const mm = bm.matrixWorld;
      for (const sg of [1, -1]) {
        let minY = 1e9; const hit = [];
        for (let i = 0; i < P.count; i++) {
          const x = P.getX(i), y = P.getY(i); if (x * sg < O.fistX || y < O.fistY0 || y > O.fistY1) continue;
          _v.fromBufferAttribute(P, i).applyMatrix4(mm); hit.push(_v.x, _v.y, _v.z); if (_v.y < minY) minY = _v.y;
        }
        let sx = 0, sz = 0, n = 0;
        for (let i = 0; i < hit.length; i += 3) if (hit[i + 1] < minY + 0.35) { sx += hit[i]; sz += hit[i + 2]; n++; }
        res.push({ x: sx / Math.max(1, n), z: sz / Math.max(1, n), y: minY });
      }
      return res;
    }
    for (const [i, piv] of [pivA, pivB].entries()) {
      const mm = piv.children[0].matrixWorld, ids = [...armVerts[i]]; let minY = 1e9;
      const ys = new Float32Array(ids.length);
      ids.forEach((id, j) => { _v.fromBufferAttribute(P, id).applyMatrix4(mm); ys[j] = _v.y; if (_v.y < minY) minY = _v.y; });
      let sx = 0, sz = 0, n = 0;
      ids.forEach((id, j) => { if (ys[j] < minY + 0.35) { _v.fromBufferAttribute(P, id).applyMatrix4(mm); sx += _v.x; sz += _v.z; n++; } });
      res.push({ x: sx / Math.max(1, n), z: sz / Math.max(1, n), y: minY });
    }
    return res;
  }
  return { holder, update, ctl, fists, height: size };
}
