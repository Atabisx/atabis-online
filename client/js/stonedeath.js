// Metin taşı yok edilince oynayan büyük efekt (tek seferlik):
//  1) taşta lav çatlakları parlar ve titrer, 2) taş patlar, içinden ateşten, yarı saydam dev ejderha kafası yükselir (gözleri parlar),
//  3) ağzında enerji birikir, 4) hacimli alev püskürtür (kıvılcım, köz, duman), 5) kafa havada kalır ve ateş zerrelerine dönüşüp kaybolur,
//  6) zeminde kızıl patlama ve büyülü enerji halkası oluşur.
// Ejderha kafası ejder_kafa.glb'nin geometrisidir (ek model yok); yüzeyi ışıldayan ateş gölgelendiricisiyle kaplanır. Mobilde parçacıklar azalır.
import * as THREE from 'three';
import * as fx from './fx.js';

const LOW = fx.LOW;
const T_CRACK = 0.95;                 // çatlak evresi (sn)
const D_RISE = 0.9, D_BREATH1 = 2.2, D_BREATH2 = 3.4, D_DISSOLVE = 4.6, D_END = 5.6;   // ejderha evresi zamanları
const MOUTH = new THREE.Vector3(0, 0.43, 0.62), EYE = [[-0.15, 0.62, 0.29], [0.15, 0.62, 0.29]];

const VS = 'varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = -mv.xyz; vP = position; gl_Position = projectionMatrix * mv; }';
const FS = `varying vec3 vN; varying vec3 vV; varying vec3 vP; uniform float uTime; uniform float uOp;
void main(){
  vec3 n = normalize(vN), v = normalize(vV);
  float ndv = abs(dot(n, v)), rim = pow(1.0 - ndv, 2.2);
  float lit = clamp(dot(n, normalize(vec3(-0.35, 0.7, 0.6))) * 0.5 + 0.5, 0.0, 1.0);
  float sc = abs(sin(vP.x * 150.0 + sin(vP.y * 20.0)) * sin(vP.y * 140.0 + vP.z * 100.0));         // pul deseni
  float v1 = sin(vP.x * 23.0 + vP.y * 14.0 + sin(vP.z * 19.0 + vP.y * 7.0) * 2.2 + uTime * 1.3) * 0.5 + 0.5, v2 = sin(vP.y * 29.0 - vP.z * 17.0 + sin(vP.x * 21.0) * 2.0) * 0.5 + 0.5;
  float vein = smoothstep(0.9, 0.99, v1) + smoothstep(0.93, 0.995, v2) * 0.8;
  float pulse = 0.75 + 0.25 * sin(uTime * 5.0 + vP.y * 9.0);
  vec3 base = vec3(0.20, 0.045, 0.02) * (0.45 + lit) * (0.6 + 0.5 * sc);
  vec3 c = base + vec3(1.0, 0.42, 0.04) * (vein * 1.7 * pulse + rim * 1.1) + vec3(1.0, 0.7, 0.2) * pow(rim, 4.0);
  gl_FragColor = vec4(c, uOp);
}`;

let crackTex = null, circleTex = null;
function glowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 1, 32, 32, 30); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.65)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
let GLOW = null;
// lav çatlakları: siyah zemin üzerine dallanan parlak çizgiler (taşın emissive haritası olur)
function makeCrackTex() {
  if (crackTex) return crackTex;
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, 256, 256); x.lineCap = 'round'; x.lineJoin = 'round';
  const rnd = (a, b) => a + Math.random() * (b - a);
  const bolt = (px, py, ang, len, w, depth) => {
    x.beginPath(); x.moveTo(px, py);
    let n = 0;
    while (n < len) { const st = rnd(8, 18); ang += rnd(-0.55, 0.55); px += Math.cos(ang) * st; py += Math.sin(ang) * st; x.lineTo(px, py); n += st; if (depth < 2 && Math.random() < 0.22) bolt(px, py, ang + rnd(-1, 1), len * 0.5, w * 0.6, depth + 1); }
    x.lineWidth = w; x.stroke();
  };
  x.shadowColor = '#ff8a30'; x.shadowBlur = 8;
  for (let pass = 0; pass < 2; pass++) {
    x.strokeStyle = pass ? '#fff2b0' : '#ff7a20';
    for (let i = 0; i < 9; i++) bolt(rnd(30, 226), rnd(30, 226), rnd(0, 6.28), rnd(70, 140), pass ? 1.6 : 4, 0);
  }
  crackTex = new THREE.CanvasTexture(c); crackTex.colorSpace = THREE.SRGBColorSpace; crackTex.wrapS = crackTex.wrapT = THREE.RepeatWrapping; return crackTex;
}
// büyülü enerji halkası: iç içe çemberler, yıldız ve rün çentikleri
function makeCircleTex() {
  if (circleTex) return circleTex;
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.translate(128, 128); x.strokeStyle = '#ff8a30'; x.shadowColor = '#ff5a10'; x.shadowBlur = 6; x.lineWidth = 3;
  for (const r of [120, 104, 70]) { x.beginPath(); x.arc(0, 0, r, 0, 6.2832); x.stroke(); }
  x.lineWidth = 2; x.beginPath();
  for (let i = 0; i <= 8; i++) { const a = (i * 3 / 8) * 6.2832 * (i % 8 === 0 && i ? 1 : 1) - 1.5708, r = 104; const px = Math.cos(a) * r, py = Math.sin(a) * r; i ? x.lineTo(px, py) : x.moveTo(px, py); }
  x.stroke();
  x.beginPath(); for (let i = 0; i < 5; i++) { const a = i * 2 * 6.2832 / 5 - 1.5708; x.lineTo(Math.cos(a) * 100, Math.sin(a) * 100); } x.closePath(); x.stroke();
  x.lineWidth = 3;
  for (let i = 0; i < 36; i++) { const a = i / 36 * 6.2832; x.beginPath(); x.moveTo(Math.cos(a) * 106, Math.sin(a) * 106); x.lineTo(Math.cos(a) * (i % 3 ? 114 : 119), Math.sin(a) * (i % 3 ? 114 : 119)); x.stroke(); }
  circleTex = new THREE.CanvasTexture(c); circleTex.colorSpace = THREE.SRGBColorSpace; return circleTex;
}
const ease = (u) => 1 - Math.pow(1 - Math.min(1, Math.max(0, u)), 3);
const rr = (a, b) => a + Math.random() * (b - a);

// ctx: { scene, groundH, headSrc, onBreak(), roar() }  — s: taşın kayıt nesnesi (game.js'teki stones[id])
export function startStoneDeath(ctx, s, toward) {
  if (!GLOW) GLOW = glowTex();
  const k = s.big ? 1.25 : 1, HH = 4.6 * k;
  const yaw = toward ? Math.atan2(toward.x - s.x, toward.z - s.z) : Math.random() * 6.28;
  const fwd = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), side = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  const gy = () => ctx.groundH(s.x, s.z);
  // taş: yarı çatlak evresi için eski görünümü bozmadan yalnızca emissive'i değiştir
  s.dying = true; s.drT = 1e9;
  if (s.dr) { ctx.scene.remove(s.dr.g); s.dr.mats.forEach((m) => m.dispose()); s.dr = null; }
  if (s.hd) { s.hd.t = -1; s.hd.g.visible = false; s.hd.neck.visible = false; }
  if (s.mat && !s.egg) { s.mat.emissiveMap = makeCrackTex(); s.mat.emissive.set('#ff6a1a'); }
  // ---- ejderha grubu (taş kırılana dek gizli) ----
  const G = new THREE.Group(); G.visible = false; G.position.set(s.x, gy(), s.z); ctx.scene.add(G);
  const headMat = new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 }, uOp: { value: 0 } }, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: true });
  const pivot = new THREE.Group(), model = ctx.headSrc.clone(true);
  model.traverse((o) => { if (o.isMesh) { o.material = headMat; o.frustumCulled = false; o.castShadow = false; } });
  pivot.add(model); pivot.scale.setScalar(HH); G.add(pivot);
  const mkSpr = (color, op = 1) => new THREE.SpriteMaterial({ map: GLOW, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: op });
  const bodyMats = [mkSpr('#ff2a08'), mkSpr('#ff6a14'), mkSpr('#ffb030')];
  const NB = LOW ? 14 : 22, body = [], halo = [], segGeo = new THREE.SphereGeometry(1, LOW ? 8 : 12, LOW ? 6 : 9);
  for (let i = 0; i < NB; i++) { const sg = new THREE.Mesh(segGeo, headMat); sg.frustumCulled = false; G.add(sg); body.push(sg); const sp = new THREE.Sprite(bodyMats[i % 3]); G.add(sp); halo.push(sp); }
  // uçan kaya parçaları ve havada dönen rün halkaları
  const NS = LOW ? 5 : 9, shardGeo = new THREE.DodecahedronGeometry(0.28, 0), rockCol = s.rock || '#5a4a42';
  const shardMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(rockCol).multiplyScalar(0.45), roughness: 0.95, emissive: '#ff3a08', emissiveIntensity: 0.35, transparent: true });
  const shards = [];
  for (let i = 0; i < NS; i++) { const m = new THREE.Mesh(shardGeo, shardMat); m.userData = { a: rr(0, 6.28), r: rr(1.2, 2.6) * k, h: rr(0.6, 3.4) * k, w: rr(0.4, 1.0) * (i % 2 ? 1 : -1), sz: rr(0.6, 1.6) * k, ph: rr(0, 6.28) }; m.visible = false; G.add(m); shards.push(m); }
  const ringMats = [0, 1].map(() => new THREE.MeshBasicMaterial({ map: makeCircleTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, side: THREE.DoubleSide }));
  const rings = ringMats.map((m) => { const r = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m); G.add(r); return r; });
  // hacimli alev: ağızdan uzayan büyük, birbirine geçen sıcak küreler
  const NF = LOW ? 5 : 8, flameMats = [mkSpr('#ff3a08'), mkSpr('#ff8a1a'), mkSpr('#ffd060')], flames = [];
  for (let i = 0; i < NF; i++) { const f = new THREE.Sprite(flameMats[i % 3]); f.visible = false; G.add(f); flames.push(f); }
  const eyeMat = mkSpr('#ffe45a'), coreMat = mkSpr('#ffffff'), mouthMat = mkSpr('#ffa028'), mouthCore = mkSpr('#ffd870'), flareMat = mkSpr('#ff4a10', 0);
  const eyes = EYE.map((p) => { const e = new THREE.Sprite(eyeMat); e.position.set(...p); e.scale.setScalar(0.3); pivot.add(e); const c = new THREE.Sprite(coreMat); c.position.set(...p); c.scale.setScalar(0.1); pivot.add(c); return e; });
  const mouth = new THREE.Sprite(mouthMat); mouth.position.copy(MOUTH); mouth.scale.setScalar(0.01); pivot.add(mouth);
  const mcore = new THREE.Sprite(mouthCore); mcore.position.copy(MOUTH); mcore.scale.setScalar(0.01); pivot.add(mcore);
  const flare = new THREE.Sprite(flareMat); flare.scale.setScalar(HH * 1.8); flare.position.y = 0.3; G.add(flare);
  const circle = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: makeCircleTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, side: THREE.DoubleSide }));
  circle.rotation.x = -Math.PI / 2; circle.position.y = 0.14; G.add(circle);
  const mouthW = new THREE.Vector3(), dirW = new THREE.Vector3(), qW = new THREE.Quaternion(), tmp = new THREE.Vector3();
  let c = 0, d = -1, broke = false, b1 = false, b2 = false, roared = false, dead = false;

  function emitFromHead(n, up, col, size, life) {
    for (let i = 0; i < n; i++) {
      tmp.set(rr(-0.3, 0.3), rr(0.05, 0.95), rr(-0.55, 0.6)); pivot.localToWorld(tmp);
      fx.emit(tmp.x, tmp.y - gy(), tmp.z, { vx: rr(-0.6, 0.6), vy: up * rr(0.6, 1.3), vz: rr(-0.6, 0.6), color: col[(Math.random() * col.length) | 0], size: size * rr(0.6, 1.3), life: life * rr(0.7, 1.2), drag: 0.6, grow: 0.5 });
    }
  }
  function update(dt) {
    if (dead) return false;
    // ---- 1) lav çatlakları ----
    if (!broke) {
      c += dt; const u = Math.min(1, c / T_CRACK);
      s.flash = 0.5 + u * 2.2; s.shake = 0.2;
      if (s.mat) s.mat.emissiveIntensity = 2 + u * 7;
      const n = LOW ? 2 : 4;
      for (let i = 0; i < n; i++) { const a = rr(0, 6.28), r = rr(0.2, 1.0); fx.emit(s.x + Math.cos(a) * r, rr(0.3, 2.4) * k, s.z + Math.sin(a) * r, { vx: rr(-0.4, 0.4), vy: rr(2, 4.5), vz: rr(-0.4, 0.4), color: ['#ff5a14', '#ffb040', '#ffe08a'][i % 3], size: rr(0.15, 0.3), life: rr(0.5, 0.9), drag: 0.5 }); }
      if (c >= T_CRACK) { broke = true; d = 0; G.visible = true; headMat.uniforms.uOp.value = 0; ctx.onBreak(); G.position.y = gy(); if (!LOW) fx.stoneDeathBurst({ x: s.x, z: s.z }); }
      return true;
    }
    d += dt; G.position.y = gy();
    const rise = ease(d / D_RISE), fade = d < D_DISSOLVE ? 1 : Math.max(0, 1 - (d - D_DISSOLVE) / (D_END - D_DISSOLVE));
    headMat.uniforms.uTime.value = d; headMat.uniforms.uOp.value = Math.min(1, d / 0.5) * fade;
    // baş konumu / yönü: yükselir, hazırlanırken geri yaslanır, püskürtürken öne atılır
    const charge = Math.min(1, Math.max(0, (d - D_RISE) / (D_BREATH1 - D_RISE))), thrust = d > D_BREATH1 ? 1 : 0;
    const pitch = -0.1 - 0.38 * charge * (1 - thrust) + (d > D_BREATH1 ? -0.1 + Math.sin(d * 2.2) * 0.04 : 0);
    pivot.rotation.set(pitch, yaw + Math.sin(d * 1.7) * 0.1, Math.sin(d * 2.9) * 0.04, 'YXZ');
    const hy = -0.25 * HH + rise * 0.85 * HH + Math.sin(d * 1.8) * 0.06 * HH - charge * 0.1 * HH * (1 - thrust);
    pivot.position.set(fwd.x * (0.28 + 0.1 * thrust) * HH * rise, hy, fwd.z * (0.28 + 0.1 * thrust) * HH * rise);
    pivot.scale.setScalar(HH * (0.85 + 0.15 * rise + (d > D_DISSOLVE ? (d - D_DISSOLVE) * 0.12 : 0)));
    // gövde: taşın arkasından/çevresinden halka halka kıvrılıp boyna ulaşan pullu ejderha gövdesi
    const nx = pivot.position.x - fwd.x * 0.1 * HH, nz = pivot.position.z - fwd.z * 0.1 * HH, ny = pivot.position.y - 0.28 * HH;
    for (let i = 0; i < NB; i++) {
      const u = i / (NB - 1), sg = body[i], hl = halo[i];
      const th = yaw + Math.PI * 0.55 + u * Math.PI * 3.1 - (1 - rise) * 1.5, R = (2.7 - 1.0 * u) * k * (0.5 + 0.5 * rise);
      const cx = Math.cos(th) * R, cz = Math.sin(th) * R, cy = 0.35 * k + u * 0.8 * HH * rise + Math.sin(u * 14 + d * 2.4) * 0.05 * HH;
      const w = Math.min(1, Math.max(0, (u - 0.7) / 0.3)), ws = w * w * (3 - 2 * w);
      sg.position.set(cx * (1 - ws) + nx * ws, cy * (1 - ws) + ny * ws, cz * (1 - ws) + nz * ws);
      const rad = HH * (0.05 + 0.1 * Math.sqrt(u)) * (0.92 + 0.08 * Math.sin(d * 5 + i)) * Math.min(1, rise * 1.4);
      sg.scale.set(rad * 1.15, rad, rad * 1.15); hl.position.copy(sg.position); hl.scale.setScalar(rad * 3.2);
    }
    const op = fade * (0.7 + 0.1 * Math.sin(d * 12)); bodyMats.forEach((m, i) => { m.opacity = op * (i === 2 ? 0.16 : 0.28); });
    flareMat.opacity = Math.min(1, d * 2) * 0.3 * fade;
    eyeMat.opacity = coreMat.opacity = fade * (0.85 + 0.15 * Math.sin(d * 14)); eyes.forEach((e) => e.scale.setScalar(0.26 + 0.06 * Math.sin(d * 10) + 0.14 * charge));
    // uçan kaya parçaları: taş kırılınca etrafta yavaşça süzülür
    shardMat.opacity = fade; shardMat.emissiveIntensity = 0.4 + 0.3 * Math.sin(d * 4);
    for (const m of shards) { const ud = m.userData; m.visible = true; ud.a += ud.w * dt; const e = ease(d / 1.1);
      m.position.set(Math.cos(ud.a) * ud.r * e, 0.4 + ud.h * e + Math.sin(d * 1.3 + ud.ph) * 0.25, Math.sin(ud.a) * ud.r * e); m.rotation.set(d * ud.w, d * 0.7 + ud.ph, 0); m.scale.setScalar(ud.sz * (0.6 + 0.4 * e)); }
    // dönen rün halkaları: baş çevresinde eğik, ters yönde döner
    rings.forEach((r, i) => { r.position.set(pivot.position.x, pivot.position.y * (0.55 + 0.35 * i), pivot.position.z); r.rotation.set(-Math.PI / 2 + (i ? -0.4 : 0.4), 0, d * (i ? -0.9 : 0.8)); r.scale.setScalar(Math.max(0.01, HH * (1.0 + 0.45 * i) * ease(d / 1.0)));
      ringMats[i].opacity = 0.55 * Math.min(1, d * 2) * fade; });
    // büyülü halka: yükselirken açılır, sonunda parlayıp söner
    const cs = HH * 1.5 * ease(d / 0.7) * (1 + (d > D_DISSOLVE ? (d - D_DISSOLVE) * 0.5 : 0)); circle.scale.setScalar(Math.max(0.01, cs)); circle.rotation.z = d * 0.7; circle.material.opacity = 0.85 * Math.min(1, d * 3) * fade;
    if (!roared && d > 0.35) { roared = true; ctx.roar(); }
    // ağız: enerji biriker
    pivot.updateWorldMatrix(true, false); mouthW.copy(MOUTH); pivot.localToWorld(mouthW);
    pivot.getWorldQuaternion(qW); dirW.set(0, 0.05, 1).applyQuaternion(qW).normalize();
    const mg = charge * (1 - thrust) + (thrust && d < D_BREATH2 + 0.9 ? 0.7 : 0);
    mouthMat.opacity = Math.min(1, mg * 1.3) * fade; mouthCore.opacity = mouthMat.opacity; const pulse = 1 + 0.12 * Math.sin(d * 25);
    mouth.scale.setScalar(Math.max(0.01, mg * 0.34 * pulse)); mcore.scale.setScalar(Math.max(0.01, mg * 0.13 * pulse));
    if (d > D_RISE && d < D_BREATH1) {       // dışarıdan ağza çekilen kıvılcımlar
      for (let i = 0; i < (LOW ? 2 : 4); i++) {
        tmp.set(rr(-1, 1), rr(-1, 1), rr(-0.3, 1)).normalize().multiplyScalar(HH * rr(0.5, 1.0)).add(mouthW);
        const L = 0.35; fx.emit(tmp.x, tmp.y - gy(), tmp.z, { vx: (mouthW.x - tmp.x) / L, vy: (mouthW.y - tmp.y) / L, vz: (mouthW.z - tmp.z) / L, color: ['#ffb030', '#ff5a14', '#fff2b0'][i % 3], size: 0.26, life: L, drag: 0 });
      }
    }
    const my = mouthW.y - gy();
    if (!b1 && d >= D_BREATH1) { b1 = true; fx.stoneBreath({ x: mouthW.x, y: my, z: mouthW.z }, { x: dirW.x, y: dirW.y, z: dirW.z }, '#ff5a14', 1.7, 3.0); }
    if (!b2 && d >= D_BREATH2) { b2 = true; fx.stoneBreath({ x: mouthW.x, y: my, z: mouthW.z }, { x: dirW.x, y: dirW.y, z: dirW.z }, '#ff7a1a', 1.5, 2.6); }
    // hacimli alev gövdesi: ağızdan öne uzanan, büyüyüp sönen sıcak küreler
    const bT = d >= D_BREATH2 ? d - D_BREATH2 : d >= D_BREATH1 ? d - D_BREATH1 : -1, bDur = d >= D_BREATH2 ? 1.5 : 1.7;
    for (let i = 0; i < NF; i++) { const f = flames[i];
      if (bT < 0 || bT > bDur) { f.visible = false; continue; }
      const ph = Math.min(1, bT / 0.3), lf = 1 - bT / bDur, dist = (i + 0.6) * 1.35 * ph * (d >= D_BREATH2 ? 0.9 : 1);
      f.visible = true; f.position.set(mouthW.x + dirW.x * dist - G.position.x, mouthW.y + dirW.y * dist - G.position.y + dist * 0.06 + Math.sin(d * 9 + i) * 0.12, mouthW.z + dirW.z * dist - G.position.z);
      f.scale.setScalar((1.4 + i * 0.85) * (0.6 + 0.4 * ph) * (0.8 + 0.2 * Math.sin(d * 17 + i * 2))); f.material.opacity = Math.max(0, Math.min(1, lf * 2)) * 0.8 * fade; }
    // köz ve duman: baştan yükselir
    if (d > 0.4 && d < D_DISSOLVE) { emitFromHead(LOW ? 1 : 2, 1, ['#ff8a30', '#ffc860'], 0.2, 1.3); if (Math.random() < (LOW ? 0.2 : 0.5)) emitFromHead(1, 0.7, ['#2a1410'], 0.7, 1.6); }
    // dağılma: baş ateş zerrelerine dönüşür
    if (d >= D_DISSOLVE) emitFromHead(LOW ? 5 : 11, 2.2, ['#ff5a14', '#ff9a20', '#ffd860', '#ffffff'], 0.3, 0.9);
    if (d >= D_END) { fx.stoneDeathBurst({ x: s.x, z: s.z }); dispose(); return false; }
    return true;
  }
  function dispose() {
    dead = true; ctx.scene.remove(G);
    headMat.dispose(); segGeo.dispose(); shardGeo.dispose(); shardMat.dispose(); ringMats.forEach((m) => m.dispose()); flameMats.forEach((m) => m.dispose()); bodyMats.forEach((m) => m.dispose()); [eyeMat, coreMat, mouthMat, mouthCore, flareMat].forEach((m) => m.dispose());
    circle.geometry.dispose(); circle.material.dispose();
  }
  return { update, dispose };
}
