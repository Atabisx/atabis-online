// Dünya atmosferi: gerçekçi zemin materyali, ufuk dağları, ortam kararması (AO), bitki örtüsü, yumuşak yol, ışık havası.
// map.js loadMap'ten çağrılır; koordinatlara, çarpışmaya ve karakterlere dokunmaz.
import * as THREE from 'three';
import { groundTex } from './textures.js';

const fr = (v) => v - Math.floor(v);
const hsh = (a, b, k) => fr(Math.sin(a * 127.1 + b * 311.7 + k * 74.7) * 43758.5453);

// ---------- taş zemin karoları (kullanıcının getirdiği zemin modelleri; tools/zemin) ----------
// Karo dünya konumuna göre döşenir; her karo rastgele çeyrek tur döner, tekrar göze batmaz.
const TILES = { kizil_harabe: { size: 13, tint: '#3a181b' }, koy_tas: { size: 8.5, tint: '#4c4a47' },
  ocak_tas: { size: 6.5, tint: '#5a5f68', sat: 0.9 },   // Taş Ocağı: kullanıcının kaldırımı
  bosluk_kaya: { size: 24, tint: '#26222e', rot: 0, sat: 1, glow: 1.0 } };   // rot 0: kenarları dikilmiş doku, döndürülmez; glow: renkli damarlar ışır
const tileCache = {};
export function tileGroundMaterial(name, vcol, ao, mobile) {
  const T = TILES[name], key = name + (mobile ? '_k' : '');
  const px = (c, srgb) => { const t = new THREE.DataTexture(new Uint8Array(c), 1, 1); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  if (!tileCache[key]) {   // dokular bir kez iner; haritaya her girişte aynısı kullanılır
    const tc = new THREE.Color(T.tint).getHex(THREE.SRGBColorSpace), ld = new THREE.TextureLoader();
    const C = tileCache[key] = { uC: { value: px([tc >> 16, tc >> 8 & 255, tc & 255, 255], true) }, uN: { value: px([128, 128, 200, 255]) } };   // inene kadar düz renk
    const get = (file, u, srgb) => ld.load('img/zemin/' + name + file, (t) => {
      t.wrapS = t.wrapT = T.rot === 0 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = mobile ? 4 : 8;
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      const old = u.value; u.value = t; old.dispose();
    }, undefined, () => { delete tileCache[key]; });
    get(mobile ? '_k.webp' : '.webp', C.uC, true); get('_n.jpg', C.uN, false);
  }
  const { uC, uN } = tileCache[key];
  const m = new THREE.MeshStandardMaterial({ vertexColors: vcol, roughness: 1, metalness: 0 });
  m.customProgramCacheKey = () => 'karo';
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uC, uN, uAO: { value: ao.tex }, uAOr: { value: new THREE.Vector3(ao.cx, ao.cz, ao.size) }, uTS: { value: T.size }, uOpt: { value: new THREE.Vector3(T.rot === 0 ? 0 : 1, T.sat === undefined ? 0.6 : T.sat, T.glow || 0) } });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWP; uniform sampler2D uC, uN, uAO; uniform vec3 uAOr, uOpt; uniform float uTS;
        float eh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float en(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
          return mix(mix(eh(i), eh(i+vec2(1,0)), f.x), mix(eh(i+vec2(0,1)), eh(i+vec2(1,1)), f.x), f.y); }`)
      .replace('#include <map_fragment>', `
        vec2 tp = vec2(vWP.x, -vWP.z) / uTS, ti = floor(tp);
        float tq = floor(eh(mod(ti, 61.0) + 3.7) * 3.999);
        vec2 tcs = uOpt.x < 0.5 || tq < 0.5 ? vec2(1.0, 0.0) : tq < 1.5 ? vec2(0.0, 1.0) : tq < 2.5 ? vec2(-1.0, 0.0) : vec2(0.0, -1.0);
        mat2 tR = mat2(tcs.x, tcs.y, -tcs.y, tcs.x);
        vec2 tuv = uOpt.x < 0.5 ? tp : tR * (tp - ti - 0.5) + 0.5, tdx = tR * dFdx(tp), tdy = tR * dFdy(tp);
        vec3 sc = textureGrad(uC, tuv, tdx, tdy).rgb, tn = textureGrad(uN, tuv, tdx, tdy).rgb;
        vec3 tgl = sc * smoothstep(0.06, 0.3, max(sc.r, sc.b) - sc.g) * uOpt.z;
        sc = mix(vec3(dot(sc, vec3(0.299, 0.587, 0.114))), sc, uOpt.y);   // haritanın kızıl ışığı üstüne biner: doygunluk alınır
        sc *= 0.72 + 0.5 * en(vWP.xz * 0.045 + 7.0);
        sc *= mix(0.5, 1.0, texture2D(uAO, (vWP.xz - uAOr.xy) / uAOr.z + 0.5).r);
        diffuseColor.rgb *= sc;`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += tgl;')
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
        #if defined( USE_ENVMAP ) && defined( STANDARD )
          iblIrradiance *= 0.35; radiance *= 0.25;   // ortam ışığı kısık: karakter gölgeleri belli olsun, taş parlamasın
        #endif`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(tn.b * 0.8 + 0.34, 0.5, 1.0);')
      .replace('#include <normal_fragment_maps>', `
        vec2 tnx = (tn.rg * 2.0 - 1.0) * tR * 1.3;   // tR'nin tersi: dünya eksenine döner
        vec3 tT = normalize((viewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz - normal * dot(normal, (viewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz));
        vec3 tB = cross(normal, tT);
        normal = normalize(tT * tnx.x + tB * tnx.y + normal * sqrt(max(0.05, 1.0 - min(0.95, dot(tnx, tnx)))));`);
  };
  return m;
}

// ---------- tema sınıfları ----------
export function kindOf(def, th) {
  const t = def.theme;
  if (th.snow) return 'snow';
  if (/^desert|^col_|^kizil_enginlik/.test(t)) return 'desert';
  if (['volcanic', 'demon', 'kabak'].includes(t)) return 'dark';
  if (t === 'golge_kalesi') return 'golge';
  if (t === 'mor_hisar') return 'mor';
  if (['rocky', 'ruins', 'castle', 'dragon_valley'].includes(t)) return 'rock';
  if (t === 'swamp') return 'swamp';
  if (['dungeon', 'crimson_arena', 'dark_throne'].includes(t)) return 'none';
  return 'green';
}

// ---------- ışık havası (köy/doğa/çöl/kızıl) ----------
export function moodFor(def, th) {
  const k = kindOf(def, th);
  if (def.theme === 'arena' || k === 'none') return null;
  const M = {
    snow: { sky: '#cfe0ff', gr: '#7f93a8', hi: 0.82, sun: '#ffeccf', si: 1.65, ex: 0.94 },
    green: { sky: '#d6ecff', gr: '#566e36', hi: 0.85, sun: '#ffe9c0', si: 2.1, ex: 0.97 },
    desert: { sky: '#fff0d0', gr: '#8a6a3a', hi: 0.9, sun: '#ffd9a0', si: 2.2, ex: 0.95 },
    dark: { sky: '#ffa070', gr: '#5a2214', hi: 1.75, sun: '#ff9a5a', si: 2.1, ex: 1.05 },
    golge: { sky: '#c8a4ff', gr: '#8a3018', hi: 1.45, sun: '#e0c4ff', si: 1.9, ex: 1.05 },   // mor gök, alttan lav kızılı
    mor: { sky: '#c0b0ff', gr: '#4a3a6a', hi: 1.3, sun: '#e6dcff', si: 2.0, ex: 1.05 },
    rock: { sky: '#d2dcec', gr: '#5e564a', hi: 1.0, sun: '#fff0d8', si: 2.0, ex: 0.98 },
    swamp: { sky: '#c8dcc0', gr: '#3e4a2a', hi: 0.9, sun: '#f0f0c0', si: 1.6, ex: 0.98 },
  }[k];
  if (def.theme === 'ruins') { M.hi = 1.2; M.si = 2.1; }
  return M;
}

// ---------- ortam kararması (AO): yapı ve ağaç diplerine yumuşak gölge ----------
export function bakeAO(circles, colliders, cx, cz, size) {
  const N = 1024, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'), k = N / size;
  g.fillStyle = '#fff'; g.fillRect(0, 0, N, N);
  const P = (x, z) => [(x - cx) / size * N + N / 2, (z - cz) / size * N + N / 2];
  for (const ci of circles) {
    const [px, py] = P(ci.x, ci.z), r = Math.max(1, ci.r * k);
    const gr = g.createRadialGradient(px, py, r * 0.3, px, py, r * 2.3);
    gr.addColorStop(0, 'rgba(0,0,0,0.5)'); gr.addColorStop(0.45, 'rgba(0,0,0,0.28)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(px - r * 2.3, py - r * 2.3, r * 4.6, r * 4.6);
  }
  for (const b of colliders) {
    const [x0, y0] = P(b.x0, b.z0), [x1, y1] = P(b.x1, b.z1);
    if (x1 - x0 > N * 0.6 || y1 - y0 > N * 0.6) continue;
    for (let s = 0; s < 5; s++) { const e = s * 1.6 * k * 0.5 + 1; g.fillStyle = 'rgba(0,0,0,0.11)'; g.fillRect(x0 - e, y0 - e, x1 - x0 + 2 * e, y1 - y0 + 2 * e); }
  }
  const t = new THREE.CanvasTexture(c);
  t.flipY = false; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  return { tex: t, cx, cz, size };
}

// ---------- zemin materyali: tekrar kırıcı, renk lekeli, AO'lu PBR ----------
export function groundMaterial(tex, th, vcol, ao) {
  const m = new THREE.MeshStandardMaterial({ map: tex, vertexColors: vcol, roughness: 0.94, metalness: 0 });
  const sat = th.snow ? 0.96 : 0.82;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uAO = { value: ao.tex };
    sh.uniforms.uAOr = { value: new THREE.Vector3(ao.cx, ao.cz, ao.size) };
    sh.uniforms.uSat = { value: sat };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWP; uniform sampler2D uAO; uniform vec3 uAOr; uniform float uSat;
        float eh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float en(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
          return mix(mix(eh(i), eh(i+vec2(1,0)), f.x), mix(eh(i+vec2(0,1)), eh(i+vec2(1,1)), f.x), f.y); }
        float ef(vec2 p){ return en(p)*0.55 + en(p*2.1+3.7)*0.3 + en(p*4.3+9.1)*0.15; }`)
      .replace('#include <map_fragment>', `
        #ifdef USE_MAP
          vec2 wuv = vMapUv;
          vec4 s1 = texture2D(map, wuv);
          vec4 s2 = texture2D(map, mat2(0.8, -0.6, 0.6, 0.8) * wuv * 0.37 + 0.5);
          vec4 s3 = texture2D(map, mat2(0.6, 0.8, -0.8, 0.6) * wuv * 0.23 + 0.21);
          float w1 = smoothstep(0.3, 0.7, ef(vWP.xz * 0.05));
          float w2 = smoothstep(0.35, 0.65, ef(vWP.xz * 0.037 + 11.0));
          vec4 sc = mix(mix(s1, s2, w1), s3, w2 * 0.5);
          float mv = ef(vWP.xz * 0.016 + 7.0), dv = en(vWP.xz * 0.18);
          sc.rgb *= 0.8 + 0.4 * mv;
          sc.rgb *= 0.94 + 0.12 * dv;
          sc.rgb = mix(vec3(dot(sc.rgb, vec3(0.299, 0.587, 0.114))), sc.rgb, uSat);
          vec2 auv = (vWP.xz - uAOr.xy) / uAOr.z + 0.5;
          float aoV = texture2D(uAO, auv).r;
          sc.rgb *= mix(0.5, 1.0, aoV);
          diffuseColor *= sc;
        #endif`);
  };
  return m;
}

// ---------- uzak zemin (harita sınırının ötesi, sisle gökyüzüne karışır) ----------
export function farGround(th, mid) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800), new THREE.MeshLambertMaterial({ color: new THREE.Color(th.ground2).multiplyScalar(0.85) }));
  m.rotation.x = -Math.PI / 2; m.position.set(mid, -0.12, mid); m.userData.far = true;
  return m;
}

// ---------- ufuk dağları: 3 katman, kameraya bağlı (sonsuz uzaklık hissi) ----------
export function buildHorizon(def, th, rnd) {
  const kind = kindOf(def, th);
  if (kind === 'none' || def.model || ['ice_cave', 'kabak', 'arena'].includes(def.theme)) return null;
  const pal = {
    snow: ['#6b84aa', '#eef5fc', true], green: ['#4c6a58', '#8aa090', false], desert: ['#a87c52', '#d9b080', false],
    dark: ['#3a1e1a', '#6a3226', false], rock: ['#6e6a62', '#a49c90', false], swamp: ['#46583e', '#7a8a6a', false],
  }[kind];
  const sky = new THREE.Color(th.sky), rock = new THREE.Color(pal[0]), top = new THREE.Color(pal[1]);
  const g = new THREE.Group(); g.userData.horizon = true;
  const layers = [{ R: 170, H: [55, 105], hz: 0.2 }, { R: 215, H: [85, 160], hz: 0.38 }, { R: 265, H: [120, 215], hz: 0.56 }];
  const SEG = 192, ROWS = 6;
  const ks = [2, 3, 5, 8, 13, 21, 34], tmp = new THREE.Color();
  layers.forEach((L, li) => {
    const ph = ks.map(() => rnd() * 6.283), amp = ks.map((_, i) => 1 / (1 + i * 0.75));
    const asum = amp.reduce((a, b) => a + b, 0);
    const pos = [], col = [], idx = [];
    for (let i = 0; i <= SEG; i++) {
      const th2 = (i / SEG) * Math.PI * 2;
      let v = 0; ks.forEach((k, j) => { v += Math.sin(k * th2 + ph[j] + li) * amp[j]; });
      let r = Math.pow(Math.max(0, 0.5 + 0.5 * v / asum * 1.5), 1.6);
      r = Math.min(1, r);
      const H = L.H[0] + (L.H[1] - L.H[0]) * r;
      const sunLit = 0.8 + 0.25 * Math.cos(th2 - 0.9);
      for (let j = 0; j <= ROWS; j++) {
        const t = j / ROWS, rad = L.R * (1 - 0.16 * t) , y = -22 + t * (H + 22);
        pos.push(Math.cos(th2) * rad, y, Math.sin(th2) * rad);
        const n = 0.85 + 0.3 * hsh(i * 0.5, j, li);
        tmp.copy(rock).lerp(top, Math.max(0, (t - 0.55) / 0.45) * (pal[2] ? 1 : 0.55));
        tmp.multiplyScalar(n * sunLit * (0.7 + 0.5 * t));
        tmp.lerp(sky, L.hz + (1 - t) * 0.5 * (1 - L.hz));
        if (y < 6) tmp.lerp(sky, Math.min(1, (6 - y) / 16));
        col.push(tmp.r, tmp.g, tmp.b);
      }
    }
    for (let i = 0; i < SEG; i++) for (let j = 0; j < ROWS; j++) {
      const a = i * (ROWS + 1) + j, b = a + ROWS + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }));
    m.frustumCulled = false; m.renderOrder = -2 + li * 0;
    g.add(m);
  });
  g.userData.far = 420;
  return g;
}

// ---------- yumuşak kenarlı yol ----------
export function softRoad(th, x0, x1, z0, z1, y) {
  const W = z1 - z0, L = x1 - x0;
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d'), im = g.createImageData(256, 64);
  const e = (u, s) => Math.sin(u * 6.283 * 3 + s) * 0.05 + Math.sin(u * 6.283 * 7 + s * 2.1) * 0.03 + Math.sin(u * 6.283 * 13 + s * 3.3) * 0.015;
  for (let x = 0; x < 256; x++) {
    const u = x / 256, a = 0.14 + e(u, 1.3), b = 0.86 + e(u, 4.1);
    for (let yv = 0; yv < 64; yv++) {
      const v = yv / 63, w = 0.1;
      let al = Math.min(1, Math.max(0, (v - a) / w)) * Math.min(1, Math.max(0, (b - v) / w));
      const o = (yv * 256 + x) * 4; im.data[o] = im.data[o + 1] = im.data[o + 2] = 255; im.data[o + 3] = 255;
      im.data[o] = im.data[o + 1] = im.data[o + 2] = Math.round(al * 255);
    }
  }
  g.putImageData(im, 0, 0);
  const alpha = new THREE.CanvasTexture(c); alpha.wrapS = THREE.RepeatWrapping; alpha.wrapT = THREE.ClampToEdgeWrapping;
  alpha.repeat.set(1 / 16, 1 / W); alpha.colorSpace = THREE.NoColorSpace;
  const geo = new THREE.PlaneGeometry(L, W), uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * L, uv.getY(i) * W);
  const col = new THREE.Color(th.path);
  const mt = new THREE.MeshStandardMaterial({ map: groundTex(th.path, '#' + col.clone().multiplyScalar(0.85).getHexString(), !!th.snow), alphaMap: alpha, transparent: true, depthWrite: false,
    roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  mt.alphaTest = 0.02;
  const m = new THREE.Mesh(geo, mt);
  m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); m.receiveShadow = true; m.renderOrder = 1;
  return m;
}

// ---------- bitki örtüsü / çakıl: oyuncunun çevresinde yeniden dizilen InstancedMesh ----------
function tuftGeo() {
  const pos = [], col = [], nor = [];
  const blades = 9;
  for (let b = 0; b < blades; b++) {
    const a = (b / blades) * Math.PI * 2 + b * 0.7, ca = Math.cos(a), sa = Math.sin(a), h = 0.2 + (b % 4) * 0.07, w = 0.028;
    const ox = Math.cos(b * 2.4) * 0.09, oz = Math.sin(b * 2.4) * 0.09, lean = 0.05 + (b % 3) * 0.04;
    const v = [[-w, 0], [w, 0], [lean, h]];
    const P = v.map(([x, y]) => [x * ca + ox + (y > 0 ? lean * 0.0 : 0) + (y > 0 ? sa * 0.05 : 0), y, x * sa + oz - (y > 0 ? ca * 0.05 : 0)]);
    for (const order of [[0, 1, 2], [0, 2, 1]]) for (const k of order) { const [x, y, z] = P[k]; pos.push(x, y, z); const t = y / h; col.push(0.5 + 0.6 * t, 0.55 + 0.6 * t, 0.42 + 0.4 * t); nor.push(0, 1, 0); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

export function buildScatter(def, th, opts) {
  const kind = kindOf(def, th);
  if (kind === 'none' || kind === 'snow' && def.village || def.model || def.theme === 'arena') return null;
  const { groundH, blocked, bmin, bmax, mobile } = opts;
  const grass = !def.zemin && (kind === 'green' || kind === 'swamp'), dry = !def.zemin && (kind === 'desert' || kind === 'rock');   // taş/kaya döşeli haritada ot bitmez
  const CELL = 6, RAD = 8, maxT = mobile ? 1700 : 4200, maxP = mobile ? 700 : 1600, maxF = mobile ? 250 : 700;
  const grp = new THREE.Group(); grp.userData.scatter = true;
  const base = new THREE.Color(th.ground);
  const hsl = {}; base.getHSL(hsl);
  const tuftBase = new THREE.Color().setHSL(hsl.h, Math.min(0.55, hsl.s * 0.9 + 0.1), Math.min(0.5, Math.max(0.2, hsl.l * (dry ? 1.0 : 0.85))));
  let tufts = null, pebs = null, flw = null;
  if (grass || dry) {
    tufts = new THREE.InstancedMesh(tuftGeo(), new THREE.MeshLambertMaterial({ vertexColors: true }), maxT);
    tufts.frustumCulled = false; tufts.instanceMatrix.setUsage(THREE.DynamicDrawUsage); grp.add(tufts);
  }
  if (kind !== 'snow') {
    pebs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ flatShading: true }), maxP);
    pebs.frustumCulled = false; pebs.instanceMatrix.setUsage(THREE.DynamicDrawUsage); grp.add(pebs);
  }
  if (kind === 'green') {
    flw = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.075, 0), new THREE.MeshLambertMaterial({ flatShading: true }), maxF);
    flw.frustumCulled = false; flw.instanceMatrix.setUsage(THREE.DynamicDrawUsage); grp.add(flw);
  }
  const FL = ['#ffffff', '#ffe45a', '#ff8fb8', '#9ec4ff', '#ffb04a'].map((c) => new THREE.Color(c));
  const pebCol = kind === 'dark' ? ['#2a2420', '#3a2c26', '#4a3a30'] : kind === 'desert' ? ['#c9a46a', '#b89058', '#a8855a'] : kind === 'snow' ? ['#b8c4d0', '#cfd8e2'] : ['#8a8274', '#7a7468', '#9a9284'];
  const PC = pebCol.map((c) => new THREE.Color(c));
  const D = new THREE.Object3D(), C = new THREE.Color();
  const nz = (x, z) => 0.5 + 0.5 * Math.sin(x * 0.045 + Math.sin(z * 0.031) * 2.1) * Math.sin(z * 0.052 + Math.sin(x * 0.027) * 1.7);
  let lx = 1e9, lz = 1e9;
  const nT = Math.max(2, Math.round(maxT / (Math.PI * RAD * RAD))), nP = Math.max(1, Math.round(maxP / (Math.PI * RAD * RAD))), nF = Math.max(1, Math.round(maxF / (Math.PI * RAD * RAD)));
  function update(px, pz, force) {
    if (!force && Math.abs(px - lx) < 5 && Math.abs(pz - lz) < 5) return;
    lx = px; lz = pz;
    const ci = Math.floor(px / CELL), cj = Math.floor(pz / CELL);
    let ti = 0, pi = 0, fi = 0;
    for (let di = -RAD; di <= RAD; di++) for (let dj = -RAD; dj <= RAD; dj++) {
      if (di * di + dj * dj > RAD * RAD) continue;
      const cx = ci + di, cz = cj + dj;
      if (tufts) for (let j = 0; j < nT * 1.6 && ti < maxT; j++) {
        const x = (cx + hsh(cx, cz, j * 3 + 1)) * CELL, z = (cz + hsh(cx, cz, j * 3 + 2)) * CELL;
        const d = nz(x, z); if (hsh(cx, cz, j * 3 + 3) > d * 1.25 - 0.1) continue;
        if (x < bmin - 4 || x > bmax + 4 || z < bmin - 4 || z > bmax + 4 || Math.abs(z - 25) < 3.4 || blocked(x, z)) continue;
        const s = 0.9 + hsh(cx, cz, j + 9) * 0.9 + d * 0.5;
        D.position.set(x, groundH(x, z) - 0.02, z); D.rotation.set(0, hsh(cx, cz, j + 5) * 6.28, 0); D.scale.set(s, s * (0.8 + hsh(cx, cz, j + 7) * 0.7), s); D.updateMatrix();
        tufts.setMatrixAt(ti, D.matrix);
        const v = 0.78 + hsh(cx, cz, j + 11) * 0.55;
        C.copy(tuftBase).multiplyScalar(v); if (dry) C.offsetHSL(0.02 * (hsh(cx, cz, j) - 0.5), 0, 0); else C.offsetHSL((hsh(cx, cz, j + 2) - 0.5) * 0.05, 0, 0);
        tufts.setColorAt(ti, C); ti++;
      }
      if (pebs) for (let j = 0; j < (def.zemin ? +(hsh(cx, cz, 91) < 0.4) : nP) && pi < maxP; j++) {   // taş döşeli zeminde seyrek çakıl
        const x = (cx + hsh(cx, cz, j * 5 + 21)) * CELL, z = (cz + hsh(cx, cz, j * 5 + 22)) * CELL;
        if (x < bmin - 4 || x > bmax + 4 || z < bmin - 4 || z > bmax + 4 || blocked(x, z)) continue;
        const s = 0.07 + hsh(cx, cz, j + 31) * 0.2;
        D.position.set(x, groundH(x, z) + s * 0.25, z); D.rotation.set(hsh(cx, cz, j + 33) * 3, hsh(cx, cz, j + 34) * 6, 0); D.scale.set(s * 1.4, s * 0.7, s); D.updateMatrix();
        pebs.setMatrixAt(pi, D.matrix); pebs.setColorAt(pi, C.copy(PC[Math.floor(hsh(cx, cz, j + 35) * PC.length)]).multiplyScalar(0.8 + hsh(cx, cz, j) * 0.4)); pi++;
      }
      if (flw && hsh(cx, cz, 77) > 0.55) for (let j = 0; j < nF * 2 && fi < maxF; j++) {
        const cxx = (cx + hsh(cx, cz, 78)) * CELL, czz = (cz + hsh(cx, cz, 79)) * CELL, fc = FL[Math.floor(hsh(cx, cz, 80) * FL.length)];
        const x = cxx + (hsh(cx, cz, j + 81) - 0.5) * 3, z = czz + (hsh(cx, cz, j + 82) - 0.5) * 3;
        if (x < bmin - 4 || x > bmax + 4 || z < bmin - 4 || z > bmax + 4 || Math.abs(z - 25) < 3.4 || blocked(x, z)) continue;
        D.position.set(x, groundH(x, z) + 0.3 + hsh(cx, cz, j) * 0.12, z); D.rotation.set(0, 0, 0); D.scale.setScalar(0.8 + hsh(cx, cz, j + 3) * 0.7); D.updateMatrix();
        flw.setMatrixAt(fi, D.matrix); flw.setColorAt(fi, fc); fi++;
      }
    }
    if (tufts) { tufts.count = ti; tufts.instanceMatrix.needsUpdate = true; if (tufts.instanceColor) tufts.instanceColor.needsUpdate = true; }
    if (pebs) { pebs.count = pi; pebs.instanceMatrix.needsUpdate = true; if (pebs.instanceColor) pebs.instanceColor.needsUpdate = true; }
    if (flw) { flw.count = fi; flw.instanceMatrix.needsUpdate = true; if (flw.instanceColor) flw.instanceColor.needsUpdate = true; }
  }
  return { group: grp, update };
}

// ---------- canavar bölgesi: yanık rün çemberi ----------
export function zoneDecal(runeTex, x, z, r, color, y) {
  const g = new THREE.Group();
  const dark = document.createElement('canvas'); dark.width = dark.height = 128;
  const c = dark.getContext('2d'), gr = c.createRadialGradient(64, 64, 8, 64, 64, 64);
  gr.addColorStop(0, 'rgba(10,6,4,0.55)'); gr.addColorStop(0.6, 'rgba(10,6,4,0.35)'); gr.addColorStop(1, 'rgba(10,6,4,0)');
  c.fillStyle = gr; c.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(dark);
  const burn = new THREE.Mesh(new THREE.PlaneGeometry(r * 2.2, r * 2.2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  burn.rotation.x = -Math.PI / 2;
  const rune = new THREE.Mesh(new THREE.PlaneGeometry(r * 1.7, r * 1.7), new THREE.MeshBasicMaterial({ map: runeTex, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  rune.rotation.x = -Math.PI / 2; rune.position.y = 0.03;
  g.add(burn, rune); g.position.set(x, y, z); g.userData.rune = rune;
  return g;
}
