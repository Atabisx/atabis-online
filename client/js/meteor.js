// Gökyüzünden Gelen Felaket (meteor etkinliği) istemcisi.
// Sunucu zamanı, konumu, yaratıkları, hasarı ve ödülü yönetir; burada yalnız gösterilir: gökyüzü/meteor, düşüş, patlama, krater,
// parçalanma, doğuş efektleri, Meteor Lord saldırı uyarıları, panel, boss barı. Mobilde efekt kalitesi otomatik düşer.
import * as THREE from 'three';

const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const FAR = 190;                       // kamera uzak düzlemi 220: gökteki cisimler bu uzaklığa izdüşürülür
const U = new THREE.Vector3(0.874, 0.27, 0.486).normalize();
const TAIL = new THREE.Vector3(0.874 * 0.55, 0.85, 0.486 * 0.55).normalize();   // kuyruk: yoldan geriye ve yukarı savrulan ateş sütunu (her açıdan görünür)      // meteorun geldiği yön (çarpma noktasından göğe doğru)
const UH = new THREE.Vector2(U.x, U.z).normalize();
const FALL_MS = 4500;

const NOISE = `
float h(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n3(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return s;}`;

export function initMeteor(A) {
  const { socket, fx, scene, camera, mobs, renderer } = A;
  let st = { phase: 'off' };
  let srvOff = 0;                                   // sunucu saati - istemci saati
  let sameZone = false, lastSame = false, lastPhase = 'off', lastRun = 0;
  let k = 0;                                        // atmosfer (gökyüzü kızıllığı) 0..1
  let Q = A.isTouch ? 0.55 : 1;                     // efekt kalitesi (otomatik düşer)
  try { const q = parseFloat(localStorage.getItem('metQ')); if (q > 0) Q = clamp(q, 0.25, 1); } catch (e) {}
  let slowT = 0, fastT = 0;
  const anims = [];                                 // { t, dur, update(k), done() }
  const uTime = { value: 0 };

  // ---------- DOM ----------
  const css = document.createElement('style');
  css.textContent = `
#metHud{position:fixed;right:70px;top:86px;z-index:6;min-width:184px;max-width:236px;padding:7px 10px;border-radius:8px;background:linear-gradient(180deg,rgba(48,12,6,.9),rgba(22,6,4,.9));border:1px solid #ff6a3d;color:#ffe9dc;font-size:12px;line-height:1.5;display:none;box-shadow:0 0 14px rgba(255,80,30,.35)}
#metHud b{color:#ffb089;font-size:12.5px}#metHud .mt{float:right;color:#ffe08a;font-weight:800}
#metHud .bar{height:9px;border-radius:5px;background:#1a0806;border:1px solid #8a2a14;margin:3px 0;overflow:hidden}#metHud .bar i{display:block;height:100%;background:linear-gradient(90deg,#8a1a0a,#ff4a1a 60%,#ffb347);transition:width .4s}
#metHud .ar{display:inline-block;transition:transform .1s;color:#ffd08a;font-size:15px;vertical-align:-1px}
#metBoss{position:fixed;top:46px;left:50%;transform:translateX(-50%);width:min(500px,58vw);z-index:6;display:none;pointer-events:none;text-shadow:0 2px 6px #000}
#metBoss .nm{display:flex;justify-content:space-between;align-items:baseline;gap:8px}#metBoss .nm b{color:#ffb089;font-size:15px;letter-spacing:.05em}#metBoss .nm small{color:#fff;font-size:12px;font-weight:700}
#metBoss .bar{position:relative;height:18px;border-radius:9px;background:rgba(20,5,3,.9);border:2px solid #ff6a3d;overflow:hidden;box-shadow:0 0 14px rgba(255,90,40,.6)}
#metBoss .bar i{position:absolute;left:0;top:0;bottom:0;background:linear-gradient(90deg,#8a1a0a,#ff4a1a 60%,#ffb347);transition:width .35s}
#metBoss .bar span{position:absolute;inset:0;text-align:center;font-size:11px;font-weight:800;line-height:17px;color:#fff;text-shadow:0 1px 3px #000}
#metBoss.rage .bar{border-color:#ffd24a;box-shadow:0 0 18px rgba(255,200,60,.85)}
#metFlash{position:fixed;inset:0;z-index:8;pointer-events:none;background:radial-gradient(circle,rgba(255,200,120,.95),rgba(255,80,20,.8) 60%,rgba(120,10,0,.7));opacity:0}
#metBig{position:fixed;left:50%;top:26%;transform:translate(-50%,-50%);z-index:9;pointer-events:none;font-weight:900;color:#ffb089;text-shadow:0 0 18px #ff3a1a,0 3px 8px #000;font-size:min(22vw,120px);opacity:0;transition:opacity .15s}
#metRew{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:30;width:min(360px,92vw);padding:12px;border:3px solid #ff6a3d;border-radius:8px;background:linear-gradient(180deg,#3a1208,#1c0a06);color:#ffe9dc;display:none;box-shadow:0 0 30px rgba(255,80,30,.6)}
#metRew h3{margin:0 0 6px;color:#ffd08a;text-align:center}#metRew li{margin:3px 0}#metRew button{display:block;margin:10px auto 0;padding:6px 18px;background:#6a2a1a;border:1px solid #ffb089;color:#fff;border-radius:4px;font-weight:800}
body.metWarn #metVig{opacity:1}
#metVig{position:fixed;inset:0;z-index:5;pointer-events:none;opacity:0;transition:opacity .6s;background:radial-gradient(circle,rgba(0,0,0,0) 55%,rgba(140,20,0,.42))}`;
  document.head.appendChild(css);
  const mk = (id) => { const e = document.createElement('div'); e.id = id; document.body.appendChild(e); return e; };
  const hud = mk('metHud'), flashEl = mk('metFlash'), bigEl = mk('metBig'), rewEl = mk('metRew'), vig = mk('metVig');
  const bossEl = mk('metBoss');
  bossEl.innerHTML = '<div class="nm"><b>☄ METEOR LORD – KIZIL FELAKET</b><small></small></div><div class="bar"><i></i><span></span></div>';
  rewEl.addEventListener('click', (e) => { if (e.target.closest('button')) rewEl.style.display = 'none'; });

  const fmt = (n) => Math.floor(n).toLocaleString('tr-TR');
  const nowS = () => Date.now() + srvOff;
  const leftMs = () => Math.max(0, (st.impactAt || 0) - nowS());
  const mmss = (ms) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const flash = (a, ms = 700) => { flashEl.style.transition = 'none'; flashEl.style.opacity = a; void flashEl.offsetWidth; flashEl.style.transition = `opacity ${ms}ms ease-out`; flashEl.style.opacity = 0; };
  const big = (txt, ms = 700) => { bigEl.textContent = txt; bigEl.style.opacity = 1; setTimeout(() => { bigEl.style.opacity = 0; }, ms); };
  const cam = () => camera.position;

  // ---------- malzemeler ----------
  const lavaU = { uTime, uL: { value: new THREE.Vector3(-0.35, 0.6, 0.72).normalize() } };
  function lavaMat(heat) {
    return new THREE.ShaderMaterial({
      uniforms: { ...lavaU, uHeat: { value: heat } },
      vertexShader: `varying vec3 vP;varying vec3 vN;varying vec3 vV;void main(){vP=position;vN=normalize(normalMatrix*normal);vec4 mv=modelViewMatrix*vec4(position,1.);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `varying vec3 vP;varying vec3 vN;varying vec3 vV;uniform float uTime,uHeat;uniform vec3 uL;${NOISE}
void main(){vec3 p=vP*1.5;float n=fbm(p);float ridge=1.-abs(2.*fbm(p*1.35+4.)-1.);float crack=smoothstep(.885,.975,ridge);
float pulse=.78+.22*sin(uTime*2.2+n*9.);vec3 rock=mix(vec3(.045,.04,.045),vec3(.17,.135,.12),n);
vec3 N=normalize(vN);float l=max(dot(N,normalize(uL)),0.)*.85+.18;float rim=pow(1.-max(dot(N,normalize(vV)),0.),2.4);
vec3 lava=mix(vec3(1.,.25,.04),vec3(1.,.82,.32),crack*pulse);
vec3 col=rock*l*(.55+uHeat*.5)+lava*crack*uHeat*(1.7*pulse)+vec3(1.,.28,.05)*rim*uHeat*.6;
gl_FragColor=vec4(col,1.);}`,
    });
  }
  const bigLava = lavaMat(0.75);            // gökteki / düşen meteor
  const coreLava = lavaMat(1.6);            // kraterdeki çekirdek
  const smallLava = lavaMat(1.0);           // göktaşı yağmuru
  const rockStd = new THREE.MeshStandardMaterial({ color: '#241c1a', roughness: 1, metalness: 0, flatShading: true });
  function lumpy(radius, detail, seed, amp = 0.2) {
    const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const n = Math.sin(v.x * 2.3 + seed) * Math.cos(v.z * 2.1 - seed * 0.7) + 0.5 * Math.sin(v.y * 4.1 + v.x * 3.3 + seed * 1.3) + 0.25 * Math.sin(v.z * 7.7 + v.y * 6.1 - seed);
      const r = radius * (1 + amp * n * 0.7 + 0.04 * Math.sin(v.x * 17 + v.y * 13 + v.z * 11 + seed));
      p.setXYZ(i, v.x * r, v.y * r * 0.92, v.z * r);
    }
    g.computeVertexNormals();
    return g;
  }
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,240,200,1)'); gr.addColorStop(0.25, 'rgba(255,150,60,.85)'); gr.addColorStop(0.6, 'rgba(255,60,10,.3)'); gr.addColorStop(1, 'rgba(255,40,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); return t; })();
  const mkGlow = (col = '#ffffff') => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); s.renderOrder = 5; return s; };

  // ---------- parçacık havuzu (ateş, kıvılcım, duman) ----------
  function makePool(max, additive) {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(max * 3), col = new Float32Array(max * 3), siz = new Float32Array(max), alp = new Float32Array(max);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('size', new THREE.BufferAttribute(siz, 1)); geo.setAttribute('alpha', new THREE.BufferAttribute(alp, 1));
    const uS = { value: 800 };
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uS },
      vertexShader: `attribute float size;attribute float alpha;attribute vec3 color;varying vec3 vC;varying float vA;uniform float uS;void main(){vC=color;vA=alpha;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=min(size*uS/max(-mv.z,.5),300.);gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `varying vec3 vC;varying float vA;void main(){float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,0.,d);a*=a;if(a<.01)discard;gl_FragColor=vec4(vC,a*vA);}` });
    const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = additive ? 4 : 3; scene.add(pts);
    const P = [];
    return {
      pts, uS, max,
      add(o) { if (P.length < max) P.push(o); else P[(Math.random() * max) | 0] = o; },
      update(dt) {
        let n = 0;
        for (let i = P.length - 1; i >= 0; i--) {
          const p = P[i]; p.age += dt;
          if (p.age >= p.life) { P[i] = P[P.length - 1]; P.pop(); continue; }
        }
        for (let i = 0; i < P.length && n < max; i++) {
          const p = P[i], u = p.age / p.life;
          p.vy -= (p.g || 0) * dt; const dr = Math.exp(-(p.drag || 0) * dt);
          p.vx *= dr; p.vy *= dr; p.vz *= dr;
          p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
          pos[n * 3] = p.x; pos[n * 3 + 1] = p.y; pos[n * 3 + 2] = p.z;
          const m = clamp(u * 1.4);   // ısınan renkten sönen renge
          col[n * 3] = p.c0[0] + (p.c1[0] - p.c0[0]) * m; col[n * 3 + 1] = p.c0[1] + (p.c1[1] - p.c0[1]) * m; col[n * 3 + 2] = p.c0[2] + (p.c1[2] - p.c0[2]) * m;
          siz[n] = (p.s0 + (p.s1 - p.s0) * u) * (p.k || 1);
          alp[n] = p.a * (u < 0.12 ? u / 0.12 : 1 - ss(0.35, 1, u));
          n++;
        }
        geo.setDrawRange(0, n);
        for (const a of ['position', 'color', 'size', 'alpha']) geo.attributes[a].needsUpdate = true;
      },
      count: () => P.length,
    };
  }
  const fire = makePool(1100, true), smoke = makePool(700, false);
  const hex = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
  const C = { hot: hex('#fff0b0'), orange: hex('#ff7a1a'), red: hex('#c01a05'), ember: hex('#ff5a10'), dark: hex('#050202'), smk: hex('#2a2422'), smk2: hex('#0c0a0a'), dust: hex('#6a5646'), dust2: hex('#2a2220') };
  const F = (x, y, z, vx, vy, vz, life, s0, s1, c0, c1, o = {}) => fire.add({ x, y, z, vx, vy, vz, age: 0, life, s0, s1, c0, c1, a: o.a == null ? 1 : o.a, g: o.g || 0, drag: o.drag || 0, k: o.k });
  const SM = (x, y, z, vx, vy, vz, life, s0, s1, c0, c1, o = {}) => smoke.add({ x, y, z, vx, vy, vz, age: 0, life, s0, s1, c0, c1, a: o.a == null ? 0.75 : o.a, g: o.g || 0, drag: o.drag == null ? 0.5 : o.drag, k: o.k });

  // ---------- gökteki meteor ----------
  const body = new THREE.Group(); body.visible = false; scene.add(body);
  const bodyRock = new THREE.Mesh(lumpy(1, 5, 3.1, 0.34), bigLava); body.add(bodyRock);
  const bodyGlow = mkGlow('#ff9a5a'); body.add(bodyGlow);
  const sunLight = new THREE.DirectionalLight('#ff4a1a', 0); sunLight.position.set(0, 1, 0); scene.add(sunLight, sunLight.target);
  const impactLight = new THREE.PointLight('#ff8a3a', 0, 120, 1.6); scene.add(impactLight);
  const coreLight = new THREE.PointLight('#ff4a1a', 0, 45, 1.8); scene.add(coreLight);
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  function proj(P, out) { out.copy(P).sub(cam()); const d = out.length(), s = Math.min(1, FAR / Math.max(d, 1)); out.multiplyScalar(s).add(cam()); return s; }
  const gnd = (x, z) => (A.groundH ? A.groundH(x, z) : 0);
  const anchor = () => {
    if (sameZone) return tmp2.set(st.x, gnd(st.x, st.z), st.z);
    return tmp2.set(cam().x + UH.x * 300, 0, cam().z + UH.y * 300);
  };
  // sunucuya göre meteorun şu anki konumu / yarıçapı / ısısı (warn ve fall evrelerinde)
  function meteorState() {
    const total = Math.max(5000, st.total || 300000);
    if (st.phase === 'warn') {
      const q = clamp(1 - leftMs() / total);
      return { L: 3000 * Math.pow(1 - q, 1.55) + 380, R: 40 + 18 * q, heat: 0.5 + 0.5 * q, q, fall: 0 };
    }
    if (st.phase === 'fall') {
      const f = clamp(1 - leftMs() / FALL_MS);
      return { L: 380 * (1 - Math.pow(f, 2.1)), R: 58 - 50 * ss(0.15, 1, f), heat: 1.2, q: 1, fall: f };
    }
    return null;
  }
  let fallDone = false;
  function updateMeteor(dt) {
    const ms = meteorState();
    if (!ms) { body.visible = bodyVisibleRemnant(); return; }
    const A0 = anchor().clone();
    const W = A0.clone().addScaledVector(U, ms.L);
    // zemine yakınken gerçek konum, uzakta kameraya göre izdüşüm
    const s = proj(W, tmp);
    body.visible = true; body.position.copy(tmp); bodyRock.scale.setScalar(ms.R * s);
    bodyRock.rotation.y += dt * 0.12; bodyRock.rotation.x += dt * 0.05;
    bigLava.uniforms.uHeat.value = ms.heat;
    const gs = ms.R * s * (ms.fall ? 4.5 : 3.4 + (1 - ms.q) * 6);
    bodyGlow.scale.setScalar(gs); bodyGlow.material.opacity = 0.85 + 0.15 * Math.sin(uTime.value * 7);
    // uzun ateş ve duman kuyruğu
    const rate = (ms.fall ? 170 : 70) * Q, n = rate * dt + (Math.random() < (rate * dt) % 1 ? 1 : 0);
    const tailLen = ms.R * (ms.fall ? 8 : 6.5);
    for (let i = 0; i < n; i++) {
      const t = Math.pow(Math.random(), 1.4) * tailLen;
      const Wp = W.clone().addScaledVector(TAIL, t + ms.R * 0.5).add(tmp2.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(ms.R * (0.25 + t / tailLen * 0.55)));
      const P0 = new THREE.Vector3(); const sc = proj(Wp, P0);
      const base = ms.R * sc * (0.55 + (t / tailLen) * 0.5);
      F(P0.x, P0.y, P0.z, 0, 0, 0, rnd(0.9, 1.8) + (ms.fall ? 0.2 : 0.8), base, base * 1.6, t < tailLen * 0.4 ? C.hot : C.orange, C.red, { a: 0.9 });
      if (Math.random() < 0.45) SM(P0.x, P0.y, P0.z, 0, 0.6, 0, rnd(1.4, 2.4), base * 0.9, base * 2.2, C.smk, C.smk2, { a: 0.5, drag: 0.2 });
    }
    if (ms.fall > 0.55 && sameZone) {   // yere yaklaşırken yakındaki oyuncuya sarsıntı ve ısı ışığı
      const near = Math.hypot(st.x - cam().x, st.z - cam().z);
      if (Math.random() < dt * 8) fx.camShake(0.5 + ms.fall, 0.25, st.x, st.z);
      impactLight.position.copy(body.position); impactLight.intensity = 60 * (ms.fall - 0.4);
    }
  }
  function bodyVisibleRemnant() { return false; }

  // ---------- krater (yalnız çarpma haritasında) ----------
  let crater = null;
  const debris = [];
  function buildCrater(instant) {
    if (crater || !sameZone || !st.x) return;
    const R = st.craterR || 13, cx = st.x, cz = st.z;
    const g = new THREE.Group(); g.position.set(cx, 0, cz); scene.add(g);
    // yer: kenarı yükselmiş yanık halka (iç eğim aydınlatma ile çukur hissi verir)
    const rings = 26, segs = 72, R2 = R + 6, verts = [], cols = [], idx = [];
    const gh0 = gnd(cx, cz);
    const prof = (r, a) => {
      const wob = 1 + 0.12 * Math.sin(a * 5 + 1.3) + 0.07 * Math.sin(a * 11);
      const rr = r / wob;
      const rim = 1.25 * Math.exp(-Math.pow((rr - R * 0.86) / 2.4, 2));
      const floor = 0.16 * (1 - ss(R * 0.55, R * 0.86, rr));
      return Math.max(rim, floor) * (1 - ss(R2 - 3, R2, r));
    };
    for (let i = 0; i <= rings; i++) for (let j = 0; j < segs; j++) {
      const r = (i / rings) * R2, a = (j / segs) * Math.PI * 2, wx = cx + Math.cos(a) * r, wz = cz + Math.sin(a) * r;
      const y = gnd(wx, wz) + prof(r, a) + 0.05;
      verts.push(Math.cos(a) * r, y, Math.sin(a) * r);
      const burn = 1 - ss(R * 0.9, R2, r), d = 0.05 + 0.1 * Math.abs(Math.sin(a * 7 + r)), cc = (0.05 + d * (1 - burn) + 0.03 * burn) * 0.32;
      cols.push(cc * 1.2, cc, cc * 0.9);
    }
    for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) { const a = i * segs + j, b = i * segs + (j + 1) % segs, c = (i + 1) * segs + j, d = (i + 1) * segs + (j + 1) % segs; idx.push(a, b, c, b, d, c); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    const floor = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, transparent: true, opacity: 1 }));
    // eğim yukarı bakmasın diye normali yukarı karıştır (gölgesiz yumuşak ışık)
    g.add(floor);
    // lav çatlakları (ışıldayan, toprak üstünde)
    const crackMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime, uHeat: { value: 1 }, uR: { value: R } },
      vertexShader: `varying vec2 vXZ;void main(){vXZ=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 vXZ;uniform float uTime,uHeat,uR;${NOISE}
void main(){float r=length(vXZ)/uR;float f=1.-smoothstep(.55,1.02,r);vec3 p=vec3(vXZ*.42,0.);float ridge=1.-abs(2.*fbm(p)-1.);float c=smoothstep(.82,.96,ridge);
float pulse=.75+.25*sin(uTime*1.7+fbm(p*2.)*8.);float core=smoothstep(.34,.0,r)*.5;float a=(c*f*pulse+core*pulse)*uHeat;if(a<.02)discard;gl_FragColor=vec4(mix(vec3(1.,.28,.05),vec3(1.,.8,.35),c)*a*1.6,a);}` });
    const crackGeo = new THREE.CircleGeometry(R * 1.05, 64); crackGeo.rotateX(-Math.PI / 2);
    const cracks = new THREE.Mesh(crackGeo, crackMat); cracks.position.y = gh0 + 0.42; g.add(cracks);
    // kenar kayaları
    const rim = [];
    for (let i = 0; i < Math.round(16 * (0.5 + Q * 0.5)); i++) {
      const a = (i / 16) * Math.PI * 2 + rnd(-0.2, 0.2), r = R * rnd(0.78, 1.0), s = rnd(0.7, 2.0);
      const m = new THREE.Mesh(lumpy(s, 1, i * 3.7, 0.35), rockStd); const wx = cx + Math.cos(a) * r, wz = cz + Math.sin(a) * r;
      m.position.set(Math.cos(a) * r, gnd(wx, wz) + s * 0.3 + 0.5, Math.sin(a) * r); m.rotation.set(rnd(0, 3), rnd(0, 6), rnd(0, 3)); g.add(m); rim.push(m);
    }
    // kraterin ortasındaki meteor kalıntısı / çekirdek
    const rem = new THREE.Mesh(lumpy(1, 4, 7.7, 0.38), coreLava); rem.position.set(0, gh0 + 0.4, 0); rem.scale.setScalar(3.4); g.add(rem);
    const glow = mkGlow('#ff7a3a'); glow.position.set(0, gh0 + 2.2, 0); glow.scale.setScalar(14); g.add(glow);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.2, 60, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#ff4a1a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.set(0, gh0 + 30, 0); g.add(beam);
    crater = { g, floor, cracks, crackMat, rim, rem, glow, beam, gh0, chunks: [], fade: 1, core: 0, boom: instant ? 1 : 0 };
    if (instant) g.scale.set(1, 1, 1); else { g.scale.set(0.2, 1, 0.2); }
    coreLight.position.set(cx, gh0 + 3, cz);
    // parçalanma sonrası: büyük parçalar etrafta
    if (instant && ['minions', 'boss', 'done'].includes(st.phase)) spreadChunks(true);
  }
  function destroyCrater() {
    if (!crater) return;
    scene.remove(crater.g); crater.g.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    crater = null; coreLight.intensity = 0;
  }
  function spreadChunks(instant) {
    if (!crater) return;
    crater.rem.scale.setScalar(1.7); crater.rem.position.y = crater.gh0 + 1.0;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + rnd(-0.3, 0.3), r = rnd(3.5, 7.5), s = rnd(1.0, 2.0);
      const m = new THREE.Mesh(lumpy(s, 2, i * 5.3, 0.4), instant ? coreLava : coreLava); m.scale.set(1, 1, 1);
      const tx = Math.cos(a) * r, tz = Math.sin(a) * r, wx = st.x + tx, wz = st.z + tz;
      m.position.set(tx, gnd(wx, wz) + s * 0.4, tz); m.rotation.set(rnd(0, 3), rnd(0, 6), rnd(0, 3));
      m.userData = { fly: instant ? 1 : 0, from: new THREE.Vector3(0, crater.gh0 + 1.5, 0), to: m.position.clone(), t: instant ? 1 : 0, h: rnd(6, 12), s };
      if (!instant) m.position.copy(m.userData.from);
      crater.g.add(m); crater.chunks.push(m);
    }
  }

  // ---------- olaylar ----------
  function explosion(x, z, big = true) {
    const y = gnd(x, z), n = (n0) => Math.round(n0 * Q);
    for (let i = 0; i < n(170); i++) { const a = rnd(0, 6.283), v = rnd(4, 38), up = rnd(0.2, 1);
      F(x, y + 1, z, Math.cos(a) * v * (1 - up * 0.5), rnd(6, 34) * up + 4, Math.sin(a) * v * (1 - up * 0.5), rnd(0.7, 1.6), rnd(1.6, 3.2), rnd(0.8, 2), i % 5 ? C.orange : C.hot, C.red, { g: 8, drag: 0.7 }); }
    for (let i = 0; i < n(130); i++) { const a = rnd(0, 6.283), v = rnd(6, 45);
      F(x, y + 0.6, z, Math.cos(a) * v, rnd(8, 40), Math.sin(a) * v, rnd(0.8, 2.2), rnd(0.25, 0.6), 0.1, C.hot, C.ember, { g: 22, drag: 0.15 }); }
    for (let i = 0; i < n(110); i++) { const a = rnd(0, 6.283), v = rnd(2, 20);
      SM(x + Math.cos(a) * rnd(0, 6), y + rnd(0.5, 5), z + Math.sin(a) * rnd(0, 6), Math.cos(a) * v * 0.6, rnd(3, 14), Math.sin(a) * v * 0.6, rnd(6, 11), rnd(3, 6), rnd(12, 22), C.smk, C.smk2, { a: 0.8, drag: 0.55 }); }
    for (let i = 0; i < n(90); i++) { const a = (i / n(90)) * 6.283 + rnd(-0.05, 0.05), v = rnd(24, 36);   // toz halkası
      SM(x, y + 0.5, z, Math.cos(a) * v, rnd(0.5, 3), Math.sin(a) * v, rnd(2.5, 4.5), rnd(2, 4), rnd(8, 14), C.dust, C.dust2, { a: 0.55, drag: 1.0 }); }
    // uçan kaya parçaları
    for (let i = 0; i < Math.round(18 * (0.4 + Q * 0.6)); i++) {
      const a = rnd(0, 6.283), v = rnd(8, 26), s = rnd(0.3, 1.3), m = new THREE.Mesh(lumpy(s, 1, i * 2.9, 0.4), i % 3 ? rockStd : smallLava);
      m.position.set(x, y + 1.2, z); m.rotation.set(rnd(0, 3), rnd(0, 6), 0); scene.add(m);
      debris.push({ m, vx: Math.cos(a) * v, vy: rnd(14, 34), vz: Math.sin(a) * v, rx: rnd(-6, 6), rz: rnd(-6, 6), life: rnd(5, 9), age: 0, s });
    }
    // genişleyen şok halkaları
    fx.shockwave(x, z, 46, '#ffb36b', 0.9); fx.shockwave(x, z, 30, '#ff5a1f', 0.7); fx.shockwave(x, z, 16, '#ffffff', 0.45);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.0, 72), new THREE.MeshBasicMaterial({ color: '#ffb070', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(x, y + 0.4, z); scene.add(ring);
    anims.push({ t: 0, dur: 1.6, update(u) { const r = 3 + u * 70; ring.scale.set(r, r, r); ring.material.opacity = 0.8 * (1 - u); }, done() { scene.remove(ring); ring.geometry.dispose(); ring.material.dispose(); } });
    impactLight.position.set(x, y + 6, z); impactLight.intensity = 140;
    anims.push({ t: 0, dur: 2.4, update(u) { impactLight.intensity = 140 * Math.pow(1 - u, 2); } });
  }
  const dist2me = (x, z) => Math.hypot(x - cam().x, z - cam().z);
  function onImpact({ x, z }) {
    const d = sameZone ? dist2me(x, z) : 999;
    flash(sameZone ? clamp(1.2 - d / 140, 0.35, 1) : 0.55, 1400);
    fx.camShake(sameZone ? 3.0 : 0.9, 1.6, sameZone ? x : cam().x, sameZone ? z : cam().z);
    try { if (A.sfx && A.sfx.dragonRoar) A.sfx.dragonRoar(cam()); } catch (e) {}
    body.visible = false;
    if (sameZone) { buildCrater(false); explosion(x, z); }
  }
  function onBreak({ x, z }) {
    if (!sameZone) return;
    buildCrater(true);
    if (!crater) return;
    const y = crater.gh0;
    fx.shockwave(x, z, 14, '#ff3a1a', 0.8); fx.camShake(1.4, 1.0, x, z);
    fx.flash(x, y + 3, z, '#ff6a2a', 400, 1.0);
    spreadChunks(false);
    for (let i = 0; i < Math.round(80 * Q); i++) { const a = rnd(0, 6.283), v = rnd(2, 12); F(x, y + 1.5, z, Math.cos(a) * v, rnd(8, 26), Math.sin(a) * v, rnd(1, 2.2), rnd(0.7, 1.4), 0.2, C.hot, C.red, { g: 6, drag: 0.4 }); }
    // kızıl enerji yükselir
    crater.beam.material.opacity = 0.45;
    anims.push({ t: 0, dur: 3.0, update(u) { if (crater) crater.beam.material.opacity = 0.45 * (1 - u); } });
  }
  function riseIn(m, ms) {   // yaratık yerden/enerjiden doğar: büyüyerek belirir
    if (!m) return;
    const sc = m.v.root.scale.clone();
    m.v.root.scale.multiplyScalar(0.05);
    anims.push({ t: 0, dur: ms / 1000, update(u) { const e = 1 - Math.pow(1 - u, 3); m.v.root.scale.copy(sc).multiplyScalar(0.05 + 0.95 * e); }, done() { m.v.root.scale.copy(sc); } });
  }
  function spawnFxAt(x, z, big2, key) {
    const y = gnd(x, z);
    fx.shockwave(x, z, big2 ? 9 : 4, '#ff5a1f', 0.7);
    for (let i = 0; i < Math.round((big2 ? 70 : 26) * Q); i++) { const a = rnd(0, 6.283), v = rnd(1, big2 ? 9 : 5); F(x, y + 0.3, z, Math.cos(a) * v, rnd(3, big2 ? 18 : 12), Math.sin(a) * v, rnd(0.6, 1.4), rnd(0.4, 1.0), 0.1, C.hot, C.red, { g: 8, drag: 0.5 }); }
    for (let i = 0; i < Math.round(10 * Q); i++) SM(x + rnd(-1, 1), y + 0.4, z + rnd(-1, 1), rnd(-1, 1), rnd(1, 3), rnd(-1, 1), rnd(2, 3.5), 1.4, 5, C.smk, C.smk2, { a: 0.6 });
    // yerde parlayan çatlak halkası + yükselen kızıl enerji sütunu
    const col = new THREE.Mesh(new THREE.CylinderGeometry(big2 ? 2.4 : 1.1, big2 ? 3 : 1.4, big2 ? 14 : 7, 14, 1, true), new THREE.MeshBasicMaterial({ color: '#ff4a1a', transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    col.position.set(x, y + (big2 ? 7 : 3.5), z); scene.add(col);
    anims.push({ t: 0, dur: 1.2, update(u) { col.material.opacity = 0.7 * (1 - u); col.scale.set(1 + u * 0.6, 1 + u * 0.4, 1 + u * 0.6); }, done() { scene.remove(col); col.geometry.dispose(); col.material.dispose(); } });
    if (big2) fx.camShake(0.8, 0.5, x, z);
  }
  function onSpawn({ id, x, z, key }) {
    spawnFxAt(x, z, key === 'meteor_muhafiz', key);
    const m = mobs[id]; if (!m) return;
    riseIn(m, key === 'meteor_parazit' ? 600 : 1100);
    if (key !== 'meteor_parazit') setTimeout(() => { const mm = mobs[id]; if (mm && mm.v.roar) mm.v.roar(); }, 250);
  }
  function onCore({ x, z }) {
    if (!sameZone) { toast2('Meteor çekirdeği parlıyor!'); return; }
    buildCrater(true);
    if (!crater) return;
    anims.push({ t: 0, dur: 5.5, update(u) {
      crater.core = ss(0, 0.9, u);
      crater.rem.scale.setScalar(1.7 + 0.5 * Math.sin(u * 60) * u + u * 0.8);
      crater.glow.scale.setScalar(14 + 16 * u + 2 * Math.sin(u * 50));
      crater.beam.material.opacity = 0.15 + 0.5 * u;
      coreLight.intensity = 60 * u + 8 * Math.sin(u * 40) * u;
      if (Math.random() < 0.5) fx.camShake(0.2 + u * 0.7, 0.2, x, z);
      if (Math.random() < Q * 0.9) F(x + rnd(-2, 2), crater.gh0 + 2, z + rnd(-2, 2), rnd(-2, 2), rnd(10, 26) * u + 4, rnd(-2, 2), rnd(0.8, 1.6), rnd(0.5, 1.2), 0.1, C.hot, C.red, { drag: 0.3 });
    } });
  }
  function onBossSpawn({ id, x, z }) {
    spawnFxAt(x, z, true, 'meteor_lord');
    fx.shockwave(x, z, 24, '#ff3a1a', 1.0); fx.camShake(2.2, 1.2, x, z); flash(sameZone ? 0.5 : 0.25, 900);
    if (crater) { crater.rem.visible = false; crater.glow.scale.setScalar(6); coreLight.intensity = 20; crater.beam.material.opacity = 0; }
    const m = mobs[id]; if (m) { riseIn(m, 1800); setTimeout(() => { const mm = mobs[id]; if (mm && mm.v.roar) mm.v.roar(); fx.camShake(1.5, 1.0, x, z); }, 600); }
    big('☄', 900);
  }
  function onBossDie({ x, z }) {
    for (let i = 0; i < 5; i++) fx.later(() => { fx.shockwave(x, z, 8 + i * 6, i % 2 ? '#ffd08a' : '#ff4a1a', 0.9); fx.flash(x, 3 + i, z, '#ff7a3a', 260, 1.0); fx.camShake(1.6, 0.8, x, z); }, i * 220);
    const y = gnd(x, z);
    for (let i = 0; i < Math.round(160 * Q); i++) { const a = rnd(0, 6.283), v = rnd(2, 24); F(x, y + 3, z, Math.cos(a) * v, rnd(6, 34), Math.sin(a) * v, rnd(1.2, 2.8), rnd(0.8, 2.0), 0.2, C.hot, C.red, { g: 8, drag: 0.5 }); }
    for (let i = 0; i < Math.round(60 * Q); i++) SM(x + rnd(-4, 4), y + 2, z + rnd(-4, 4), rnd(-3, 3), rnd(4, 12), rnd(-3, 3), rnd(5, 9), 3, 14, C.smk, C.smk2, { a: 0.7 });
    flash(0.7, 1200); big('☄ ZAFER', 1600);
    if (crater) { anims.push({ t: 0, dur: 6, update(u) { coreLight.intensity = 20 * (1 - u); crater.glow.material.opacity = 1 - u; } }); }
  }
  function onEnrage({ id }) {
    const m = mobs[id]; if (!m) return;
    m.metRage = true; if (m.v.roar) m.v.roar();
    const p = m.v.root.position; fx.shockwave(p.x, p.z, 16, '#ffd24a', 0.9); fx.camShake(1.6, 1.0, p.x, p.z); flash(0.25, 600);
    A.toast('Meteor Lord öfkelendi! Çekirdeği altın renge büründü!');
  }

  // Meteor Lord saldırıları: önce yerde kırmızı uyarı alanı, sonra animasyon + hasar anı
  function windup(m, delay) { if (!m) return; setTimeout(() => { const mm = mobs[m.id]; if (mm) mm.atkT = 0.4; }, Math.max(0, delay - 400)); }
  function roarAt(m, delay) { if (!m || !m.v.roar) return; setTimeout(() => { const mm = mobs[m.id]; if (mm && mm.v.roar) mm.v.roar(); }, Math.max(0, delay - 1100)); }
  function rockBurst(x, z, n, sp, big2) {
    const y = gnd(x, z);
    for (let i = 0; i < Math.round(n * Q); i++) { const a = rnd(0, 6.283), v = rnd(2, sp); F(x, y + 0.4, z, Math.cos(a) * v, rnd(3, sp * 0.9), Math.sin(a) * v, rnd(0.5, 1.2), rnd(0.35, 0.9), 0.1, C.hot, C.red, { g: 14, drag: 0.4 }); }
    for (let i = 0; i < Math.round((big2 ? 14 : 6) * Q); i++) SM(x + rnd(-1, 1), y + 0.3, z + rnd(-1, 1), rnd(-2, 2), rnd(1, 4), rnd(-2, 2), rnd(1.5, 3), 1.2, 4.5, C.dust, C.dust2, { a: 0.5 });
  }
  function onCast(c) {
    const m = mobs[c.id];
    if (c.kind === 'punch') {
      if (m) { const mp = m.v.root.position; m.ry = Math.atan2(c.x - mp.x, c.z - mp.z); }
      windup(m, c.delay);
      A.teleDisc(c.x, c.z, c.r, c.delay, () => {
        rockBurst(c.x, c.z, 90, 22, true); fx.shockwave(c.x, c.z, c.r * 1.5, '#ff3a1a', 0.7); fx.shockwave(c.x, c.z, c.r * 0.8, '#ffd08a', 0.45); fx.camShake(1.6, 0.6, c.x, c.z);
        fx.flash(c.x, 1.5, c.z, '#ff6a2a', 200, 1.0);
        for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + 0.3; A.spikeFx && A.spikeFx(c.x + Math.cos(a) * c.r * 0.7, c.z + Math.sin(a) * c.r * 0.7, rnd(1.2, 2.4), rnd(0.25, 0.5), '#3a2018', 900, 0, 0, i * 0.02); }
      }, '#ff3a1a');
    } else if (c.kind === 'blast') {
      roarAt(m, c.delay);
      A.teleDisc(c.x, c.z, c.r, c.delay, () => {
        const y = gnd(c.x, c.z);
        fx.shockwave(c.x, c.z, c.r * 1.2, '#ff3a1a', 0.9); fx.shockwave(c.x, c.z, c.r * 0.7, '#ffd08a', 0.6); fx.shockwave(c.x, c.z, c.r * 0.35, '#ffffff', 0.4);
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.88, 1.0, 72), new THREE.MeshBasicMaterial({ color: '#ff5a2a', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
        ring.rotation.x = -Math.PI / 2; ring.position.set(c.x, y + 0.5, c.z); scene.add(ring);
        anims.push({ t: 0, dur: 0.9, update(u) { const r = 1 + u * c.r * 1.15; ring.scale.set(r, r, r); ring.material.opacity = 0.9 * (1 - u); }, done() { scene.remove(ring); ring.geometry.dispose(); ring.material.dispose(); } });
        for (let i = 0; i < Math.round(120 * Q); i++) { const a = i / (120 * Q) * 6.283, v = rnd(12, 26); F(c.x, y + 1.2, c.z, Math.cos(a) * v, rnd(0.5, 5), Math.sin(a) * v, rnd(0.6, 1.2), rnd(0.8, 1.8), 0.2, C.hot, C.red, { drag: 0.8 }); }
        fx.camShake(2.4, 0.9, c.x, c.z); flash(sameZone ? 0.3 : 0, 400);
      }, '#ff2a0a');
      // çekirdek parlaması: geri sayım boyunca göğüsteki ışık büyür
      if (m) {
        const glow = mkGlow('#ffb070'); glow.position.set(0, (m.height || 6) * 0.62, 0.8); m.v.root.add(glow);
        const sc = m.v.root.scale.x || 1;
        anims.push({ t: 0, dur: c.delay / 1000 + 0.3, update(u) { glow.scale.setScalar((1.5 + 6 * ss(0, 0.95, u) + 0.4 * Math.sin(u * 70)) / sc * 1.8); }, done() { m.v.root.remove(glow); glow.material.dispose(); } });
      }
    } else if (c.kind === 'rain') {
      roarAt(m, c.delay);
      const near = (c.list || []).filter((q) => dist2me(q.x, q.z) < 90);
      for (const q of c.list || []) {
        A.teleDisc(q.x, q.z, q.r, q.delay, () => {
          rockBurst(q.x, q.z, 26, 14, false); fx.shockwave(q.x, q.z, q.r * 1.4, '#ff7a2a', 0.45); fx.flash(q.x, 1, q.z, '#ff8a3a', 140, 0.8);
          if (dist2me(q.x, q.z) < 14) fx.camShake(0.7, 0.35, q.x, q.z);
        }, '#ff3a1a');
      }
      for (const q of (Q > 0.6 ? c.list : near.slice(0, 8)) || []) {   // gökten küçük meteorlar iner (uyarı diskine tam süresinde ulaşır)
        const mesh = new THREE.Mesh(lumpy(rnd(0.7, 1.2), 2, q.x, 0.4), smallLava), y = gnd(q.x, q.z);
        const sx = q.x + 16, sz = q.z + 10; mesh.position.set(sx, y + 60, sz); scene.add(mesh);
        const gl = mkGlow('#ff8a4a'); gl.scale.setScalar(5); mesh.add(gl);
        anims.push({ t: 0, dur: q.delay / 1000, update(u) {
          const e = u * u; mesh.position.set(sx + (q.x - sx) * e, y + 60 * (1 - e) + 0.5, sz + (q.z - sz) * e); mesh.rotation.x += 0.1;
          if (Math.random() < Q) { const p = mesh.position; F(p.x + 1.1, p.y + 1.2, p.z + 0.7, 0, 0.5, 0, rnd(0.35, 0.7), 0.9, 0.2, C.orange, C.red, { a: 0.9 }); if (Math.random() < 0.4) SM(p.x + 1.4, p.y + 1.6, p.z + 0.9, 0, 0.3, 0, 1.2, 0.8, 2.2, C.smk, C.smk2, { a: 0.4 }); }
        }, done() { scene.remove(mesh); mesh.geometry.dispose(); } });
      }
    }
  }

  // ---------- soket ----------
  const toast2 = (t) => { try { A.toast(t); } catch (e) {} };
  socket.on('metState', (s) => {
    srvOff = (s.now || Date.now()) - Date.now();
    const prev = st; st = s;
    if (s.phase === 'off') { cleanup(); return; }
    if (s.run && s.run !== lastRun) { lastRun = s.run; }
  });
  socket.on('metWarn', ({ sec }) => {
    document.body.classList.add('metWarn'); vig.style.opacity = 1;
    if (sec <= 30) { fx.camShake(0.25 + (30 - sec) * 0.02, 0.5, cam().x, cam().z); flash(0.12 + (30 - sec) * 0.012, 500); }
    if (sec <= 10) big(String(sec), 800);
    if (sec === 60 || sec === 30) { try { if (A.sfx && A.sfx.dragonRoar) A.sfx.dragonRoar(cam()); } catch (e) {} }
  });
  socket.on('metFall', () => { fallDone = false; flash(0.2, 600); big('☄', 1000); });
  socket.on('metImpact', (d) => { onImpact(d); });
  socket.on('metBreak', onBreak);
  socket.on('metSpawn', onSpawn);
  socket.on('metCore', onCore);
  socket.on('metBossSpawn', onBossSpawn);
  socket.on('metBossDie', onBossDie);
  socket.on('metEnrage', onEnrage);
  socket.on('metCast', onCast);
  socket.on('metEnd', () => { cleanup(); });
  socket.on('metReward', ({ items, share, rank }) => {
    rewEl.innerHTML = `<h3>☄ METEOR LORD YENİLDİ</h3><p style="text-align:center;margin:0 0 6px">Katkın: <b>%${share}</b> · Sıran: <b>#${rank}</b></p><ul style="padding-left:18px;margin:0">${items.map((i) => `<li>${i}</li>`).join('')}</ul><button>Tamam</button>`;
    rewEl.style.display = 'block';
  });
  function cleanup() {
    destroyCrater(); body.visible = false; document.body.classList.remove('metWarn'); vig.style.opacity = 0;
    hud.style.display = 'none'; bossEl.style.display = 'none'; impactLight.intensity = 0; coreLight.intensity = 0; sunLight.intensity = 0;
    st = { phase: 'off' };
  }

  // ---------- panel ----------
  let lastHud = '';
  function renderHud() {
    if (!st || st.phase === 'off') { hud.style.display = 'none'; bossEl.style.display = 'none'; return; }
    const ph = st.phase;
    let title = '', line = '';
    if (ph === 'warn') { title = 'GERİ SAYIM'; line = `<span class="mt">${mmss(leftMs())}</span>`; }
    else if (ph === 'fall') { title = 'METEOR DÜŞÜYOR!'; line = ''; }
    else if (ph === 'impact') { title = 'METEOR DÜŞTÜ'; line = ''; }
    else if (ph === 'minions') { title = 'KRATER YARATIKLARI'; line = `<span class="mt">${st.minLeft} kaldı</span>`; }
    else if (ph === 'boss') { title = 'METEOR LORD'; line = ''; }
    else { title = 'FELAKET SONA ERDİ'; line = ''; }
    let loc = `📍 ${st.zone || '?'}`, arrow = '';
    if (sameZone) {
      const d = Math.hypot(st.x - cam().x, st.z - cam().z);
      const yaw = A.getYaw ? A.getYaw() : 0;
      const ang = Math.atan2(st.x - cam().x, st.z - cam().z);
      arrow = ` <span class="ar" id="metAr" style="transform:rotate(${((Math.PI - ang + yaw) * 180 / Math.PI).toFixed(0)}deg)">➤</span> ${Math.round(d)} m`;
    }
    const bossPc = st.boss ? clamp(st.boss.hp / Math.max(1, st.boss.max)) : 0;
    const html = `<b>☄ GÖKYÜZÜNDEN GELEN FELAKET</b><br><b style="color:#fff">${title}</b> ${line}<br>${loc}${arrow}` +
      (st.boss && (ph === 'boss' || ph === 'done') ? `<div class="bar"><i style="width:${(bossPc * 100).toFixed(1)}%"></i></div>Boss: <b style="color:#fff">${fmt(st.boss.hp)}</b> / ${fmt(st.boss.max)}` : '') +
      `<br>Katılan: <b style="color:#ffe08a">${st.part || 0}</b>`;
    if (html !== lastHud) { hud.innerHTML = html; lastHud = html; }
    hud.style.display = 'block';
    // boss barı (yalnız etkinlik haritasında)
    let b = null; for (const m of Object.values(mobs)) if (m.key === 'meteor_lord') { b = m; break; }
    if (b && sameZone) {
      bossEl.style.display = 'block';
      bossEl.querySelector('i').style.width = Math.max(0, b.hp / b.max * 100) + '%';
      bossEl.querySelector('span').textContent = `${fmt(b.hp)} / ${fmt(b.max)}`;
      bossEl.querySelector('small').textContent = `Sv. ${b.def.lv}`;
      bossEl.classList.toggle('rage', !!b.metRage);
    } else bossEl.style.display = 'none';
  }
  hud.addEventListener('click', () => {});
  setInterval(() => { try { renderHud(); } catch (e) {} }, 300);

  // ---------- atmosfer ----------
  let ownBg = null, baseBg = null, lastFog = null, baseFog = null, hemiD = 0, sunD = 0;
  function atmos(dt) {
    let target = 0;
    const ph = st.phase;
    if (ph === 'warn') { const q = clamp(1 - leftMs() / Math.max(5000, st.total || 300000)); target = 0.85 * ss(0.25, 1, q); }
    else if (ph === 'fall' || ph === 'impact') target = 0.9;
    else if (ph === 'minions') target = 0.65;
    else if (ph === 'boss') target = 0.75;
    else if (ph === 'done') target = 0.2;
    if (!sameZone && (ph === 'minions' || ph === 'boss' || ph === 'done' || ph === 'impact')) target *= 0.3;
    k += (target - k) * Math.min(1, dt * 0.9);
    if (k < 0.004 && target === 0) k = 0;
    const bg = scene.background;
    if (k > 0 && bg && bg.isColor) {
      if (bg !== ownBg) { baseBg = bg.clone(); ownBg = new THREE.Color(); scene.background = ownBg; }
      ownBg.copy(baseBg).multiplyScalar(1 - 0.72 * k).lerp(new THREE.Color('#3a0c05'), k * 0.55);
    } else if (ownBg && bg === ownBg && k === 0) { scene.background = baseBg.clone(); ownBg = null; }
    if (k > 0 && scene.fog) {
      if (scene.fog !== lastFog) { lastFog = scene.fog; baseFog = scene.fog.color.clone(); }
      scene.fog.color.copy(baseFog).multiplyScalar(1 - 0.7 * k).lerp(new THREE.Color('#3a0c05'), k * 0.5);
    } else if (lastFog && baseFog && k === 0) { lastFog.color.copy(baseFog); lastFog = null; }
    const hT = -0.45 * k, sT = -1.0 * k;
    if (A.hemi) { A.hemi.intensity += hT - hemiD; hemiD = hT; }
    if (A.sun) { A.sun.intensity += sT - sunD; sunD = sT; }
    // kızıl ışık meteor yönünden vurur: çevre kırmızı yansır
    sunLight.intensity = 2.0 * k;
    sunLight.position.copy(cam()).addScaledVector(U, 60); sunLight.target.position.copy(cam());
    // göğün kızıllığı: ufukta kızıl parıltı
  }

  // ---------- ana güncelleme ----------
  function update(dt) {
    if (!st || st.phase === 'off') { if (k > 0) atmos(dt); anims.length && stepAnims(dt); fire.update(dt); smoke.update(dt); return; }
    uTime.value += dt;
    // kalite otomatik ayarı: ortalama kare süresi uzarsa efekt azalır
    if (dt > 0.036) { slowT += dt; fastT = 0; } else { fastT += dt; if (fastT > 4) slowT = 0; }
    if (slowT > 2.5 && Q > 0.3) { Q = Math.max(0.3, Q - 0.12); slowT = 0; try { localStorage.setItem('metQ', Q.toFixed(2)); } catch (e) {} }
    const hpx = (renderer.domElement.height || 800) * 1.2;
    fire.uS.value = smoke.uS.value = hpx;
    sameZone = A.getMapName() === st.zone;
    if (sameZone !== lastSame) { lastSame = sameZone; if (!sameZone) destroyCrater(); }
    if (sameZone && !crater && ['impact', 'minions', 'boss', 'done'].includes(st.phase)) buildCrater(Date.now() - (st.impactAt || 0) > 800);
    lastPhase = st.phase;
    atmos(dt);
    updateMeteor(dt);
    stepAnims(dt);
    if (crater) updateCrater(dt);
    updateDebris(dt);
    fire.update(dt); smoke.update(dt);
  }
  function stepAnims(dt) {
    for (let i = anims.length - 1; i >= 0; i--) { const a = anims[i]; a.t += dt; const u = Math.min(1, a.t / a.dur); a.update(u); if (u >= 1) { if (a.done) a.done(); anims.splice(i, 1); } }
  }
  function updateCrater(dt) {
    const c = crater, ph = st.phase;
    if (c.g.scale.x < 1) { const s = Math.min(1, c.g.scale.x + dt * 3.2); c.g.scale.set(s, 1, s); }
    c.crackMat.uniforms.uHeat.value = ph === 'done' ? 0.45 : 1;
    // parçalanan kayalar fırlar ve yere konar
    for (const m of c.chunks) { const u = m.userData; if (u.t < 1) { u.t = Math.min(1, u.t + dt / 0.9); const e = u.t; m.position.lerpVectors(u.from, u.to, e); m.position.y += Math.sin(e * Math.PI) * u.h; m.rotation.x += dt * 5; } }
    // kraterden sürekli duman, kıvılcım, kor
    const d = dist2me(st.x, st.z);
    if (d < 170) {
      const rate = (ph === 'done' ? 7 : 16) * Q * dt, n = rate + (Math.random() < rate % 1 ? 1 : 0);
      for (let i = 0; i < n; i++) {
        const a = rnd(0, 6.283), r = Math.sqrt(Math.random()) * 8, x = st.x + Math.cos(a) * r, z = st.z + Math.sin(a) * r, y = c.gh0 + 0.4;
        SM(x, y, z, rnd(-0.6, 0.6) + 1.2, rnd(2.5, 5), rnd(-0.6, 0.6), rnd(4, 7), 1.8, 7, C.smk, C.smk2, { a: 0.5, drag: 0.15 });
        if (Math.random() < 0.55) F(x, y, z, rnd(-1.5, 1.5), rnd(4, 11), rnd(-1.5, 1.5), rnd(1.2, 2.4), 0.28, 0.08, C.hot, C.ember, { drag: 0.2, g: -2 });
      }
    }
    c.glow.material.opacity = 0.7 + 0.3 * Math.sin(uTime.value * 3);
    if (ph === 'minions') { coreLight.intensity = 10 + 3 * Math.sin(uTime.value * 3); coreLight.position.set(st.x, c.gh0 + 3, st.z); }
  }
  function updateDebris(dt) {
    for (let i = debris.length - 1; i >= 0; i--) {
      const d = debris[i]; d.age += dt;
      d.vy -= 30 * dt; d.m.position.x += d.vx * dt; d.m.position.y += d.vy * dt; d.m.position.z += d.vz * dt;
      d.m.rotation.x += d.rx * dt; d.m.rotation.z += d.rz * dt;
      const gy = gnd(d.m.position.x, d.m.position.z) + d.s * 0.3;
      if (d.m.position.y < gy) { d.m.position.y = gy; if (Math.abs(d.vy) > 6) { d.vy = -d.vy * 0.28; d.vx *= 0.55; d.vz *= 0.55; if (Math.random() < Q) SM(d.m.position.x, gy, d.m.position.z, 0, 1.5, 0, 1.5, 0.8, 3, C.dust, C.dust2, { a: 0.5 }); } else { d.vy = 0; d.vx *= 0.8; d.vz *= 0.8; d.rx *= 0.8; d.rz *= 0.8; } }
      if (d.age < 2.5 && Math.random() < 0.5 * Q) F(d.m.position.x, d.m.position.y, d.m.position.z, 0, 0.5, 0, 0.5, 0.8, 0.1, C.orange, C.red, { a: 0.8 });
      if (d.age > d.life) { scene.remove(d.m); d.m.geometry.dispose(); debris.splice(i, 1); }
    }
  }

  return { update, isActive: () => st.phase !== 'off', state: () => st, setQuality: (q) => { Q = clamp(q, 0.25, 1); } };
}
