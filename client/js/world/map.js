// Harita oluşturucu: tema, zemin, köy binaları, doğa, geçitler.
// Her harita tohumlu rastgele sayıyla kurulur, yani herkes aynı haritayı görür.
import * as THREE from 'three';
import { mat, glowMat, seededRandom } from '../util.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { loadModel } from '../entities/models.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { MapStreamer, loadManifest, setTexLow } from './mapstream.js';
import { groundMaterial, tileGroundMaterial, bakeAO, farGround, buildHorizon, softRoad, buildScatter, zoneDecal, moodFor as envMood } from './env.js';
import { groundTex, cobbleTex, plasterTex, woodTex, roofTex, stoneTex, boxGeo, planeGeo, texMat } from './textures.js';

const S = 2.5;
const u = (v) => v * S;
export const BOUNDS = { min: -15, max: 65 };   // loadMap her haritada günceller
export const colliders = [];   // {x0,z0,x1,z1}
export const circles = [];     // {x,z,r}

// ---------- temalar ----------
const THEMES = {
  // tek köy: karlı kış köyü, üzerine kar yağar
  village_winter: { ground: '#dde8f1', ground2: '#d3e0ec', path: '#b9c3cc', plaza: '#cfd8df', sky: '#b4cfe8', fog: [60, 165], snow: true,
    village: { wall: '#f0e8d6', roofs: ['#8c3a2b', '#3b4650', '#6e3b2a'], snowRoof: true, asian: true }, props: { snowpine: 12, rock: 5, snowman: 1, snowpile: 8 } },
  pine_forest: { ground: '#5e8a45', ground2: '#5a8642', path: '#8a7a55', sky: '#a8c8dc', fog: [35, 95], props: { m_kaya_tas: 8, m_kafes_cit: 2, m_orman_hani: 1, rockcl: 7, flowers: 10, fern: 16, stump: 7, glowshroom: 5, pine: 70, tree: 12, rock: 14, mushroom: 14, log: 10, m_totem: 2, m_c_yesil: 3, m_s_sarmasik: 2 } },
  // iki ayrı çöl: sarı kum tepeleri ve kızıl kanyon
  desert_dunes: { ground: '#e6c27a', ground2: '#e0bc74', path: '#cfa860', sky: '#f6e3b4', fog: [50, 125], props: { rockcl: 8, dune: 26, cactus: 34, bones: 14, sandrock: 10, palm: 6, m_boynuz: 8, m_s_isik: 4, m_c_catlak: 3 } },
  // Kum Denizi: geniş tepeler, kayalık dağlar, tapınaklar, köy, vaha (buildDesertRealm)
  desert_realm: { ground: '#e3bd78', ground2: '#dcb46c', path: '#c9a05a', sky: '#f3dfb0', fog: [55, 135], props: { rockcl: 8, dune: 34, cactus: 20, bones: 10, sandrock: 14, palm: 3, deadbush: 16, m_boynuz: 5, m_c_catlak: 2 } },
  desert_canyon: { ground: '#b5562f', ground2: '#ae512c', path: '#8f4426', sky: '#e8a070', fog: [35, 100], props: { rockcl: 10, mesa: 20, canyonrock: 32, deadbush: 22, bones: 8, m_tezgah: 4, m_totem: 4, m_pano: 3, m_boynuz: 5, m_s_isik: 3, m_c_catlak: 3, m_c_kor: 2 } },
  castle: { ground: '#5a5044', ground2: '#52493e', path: '#7a7165', sky: '#4a3438', fog: [30, 105], props: { scorch: 16, rockcl: 8, rock: 12, spears: 14, torchpost: 38, brazier: 8, dragonstatue: 4, warriorstatue: 12, chariot: 8, kingbanner: 10, mystic: 6, dead: 10, wallseg: 6, m_s_isik: 2, m_s_nobetci: 3 } },
  ada: { ground: '#6f9a4c', ground2: '#678f46', path: '#b8996a', sky: '#a9cfe8', fog: [70, 170], props: { m_kaya_tas: 4, m_kafes_cit: 3, flowers: 18, rockcl: 5, fern: 8, stump: 4, tree: 26, pine: 18, rock: 8 } },
  pagoda: { ground: '#5d7d4e', ground2: '#587849', path: '#a39a86', sky: '#8eaed6', fog: [80, 190], props: { m_kaya_tas: 3, m_kafes_cit: 3, flowers: 14, rockcl: 4, fern: 8, stump: 3, tree: 18, pine: 16, rock: 6 } },
  dungeon: { ground: '#25211d', ground2: '#221e1a', path: '#2a2622', sky: '#0a0810', fog: [30, 90], props: {} },
  crimson_arena: { ground: '#1a0d0d', ground2: '#160a0a', path: '#2a1210', sky: '#2a0a0c', fog: [70, 320], props: {} },
  arena: { ground: '#5f7a48', ground2: '#5a7444', path: '#9a978e', sky: '#9fb4c8', fog: [60, 140], props: {} },
  forge_village: { ground: '#a39656', ground2: '#9a8d50', path: '#8a7a5a', sky: '#b4cadc', fog: [45, 100], props: { m_kuru_ot: 50, m_cicek_tarla: 24, m_sonbahar_hus: 16 } },
  village_green: { ground: '#6c9b4b', ground2: '#689748', path: '#b8996a', sky: '#9cc6e4', fog: [45, 95], village: { wall: '#e6d7b6', roofs: ['#3d5a80', '#a8452f'] }, props: { m_kaya_tas: 4, m_kafes_cit: 3, flowers: 14, rockcl: 4, fern: 8, stump: 3, tree: 14, pine: 10, rock: 6 } },
  village_pine: { ground: '#5e8a45', ground2: '#5a8642', path: '#a8895a', sky: '#a8c8dc', fog: [40, 90], village: { wall: '#d9c39a', roofs: ['#7d2f20', '#5a3d24'] }, props: { m_kaya_tas: 4, m_kafes_cit: 3, flowers: 8, rockcl: 4, fern: 12, stump: 4, pine: 30, tree: 6, rock: 8 } },
  forest_mist: { ground: '#4f7a40', ground2: '#4b763c', path: '#7a6a4a', sky: '#b8c4c8', fog: [18, 60], props: { m_kaya_tas: 8, m_kafes_cit: 2, m_orman_hani: 1, rockcl: 6, glowshroom: 16, fern: 18, stump: 7, tree: 45, pine: 25, rock: 10, mushroom: 15, m_kokler: 8, m_diken: 6, m_s_sarmasik: 5, m_c_yesil: 4 } },
  rocky: { ground: '#8a8070', ground2: '#857b6b', path: '#a89a80', sky: '#b8c8d8', fog: [40, 100], props: { m_kaya_tas: 6, rockcl: 14, boulder: 40, rock: 30, dead: 8, m_totem: 3, m_pano: 3, m_tezgah: 2, m_s_isik: 3, m_c_element: 3 } },
  desert: { ground: '#d9b56a', ground2: '#d4b065', path: '#c9a35a', sky: '#f0d9a8', fog: [45, 110], props: { rockcl: 8, cactus: 30, sandrock: 25, bones: 6 } },
  col_ovasi: { ground: '#e8a550', ground2: '#e0a04a', path: '#c9954a', sky: '#f2c98f', fog: [45, 120], props: { m_col_agac1: 12, m_col_agac2: 10, m_col_agac3: 8, m_col_agac4: 10, bones: 4 } },
  desert_village: { ground: '#d4b06a', ground2: '#cfab65', path: '#b8955a', sky: '#f0d9a8', fog: [45, 110], village: { wall: '#e0c89a', roofs: ['#8a6440', '#c9a35a'] }, props: { rockcl: 5, cactus: 18, sandrock: 15, palm: 10 } },
  swamp: { ground: '#4a5a35', ground2: '#465631', path: '#5a4a35', sky: '#8a9a7a', fog: [15, 55], props: { glowshroom: 14, fern: 14, stump: 7, rockcl: 3, dead: 30, pool: 14, reed: 30, mushroom: 10, m_balcik: 10, m_kokler: 10, m_diken: 6, m_totem: 3, m_s_sarmasik: 4, m_c_yesil: 4, m_c_nekro: 2 } },
  kis_ovasi: { ground: '#eff4fb', ground2: '#e6edf6', path: '#c8d0d8', sky: '#cfdcea', fog: [55, 200], snow: true, props: { rockcl: 6, m_kar_cami: 30, rock: 6, snowpile: 10 } },
  snow: { ground: '#e8eef2', ground2: '#e2e9ee', path: '#c8d0d8', sky: '#d8e4ee', fog: [30, 85], snow: true, props: { rockcl: 8, snowpine: 55, rock: 20, snowpile: 16, m_boynuz: 4, m_s_isik: 3, m_c_element: 4 } },
  ice_cave: { ground: '#c8dce8', ground2: '#c2d6e2', path: '#a8c0d0', sky: '#4a6a88', fog: [22, 70], snow: true, props: { glowshroom: 12, rockcl: 6, crystal: 50, icerock: 30, m_s_isik: 3, m_c_element: 4 } },
  volcanic: { ground: '#3a2a24', ground2: '#362620', path: '#4a3a30', sky: '#5a3a30', fog: [25, 75], props: { rockcl: 10, lava: 14, lavarock: 35, dead: 10, m_kokler: 5, m_s_taht: 3, m_c_kor: 4, m_s_nobetci: 2 } },
  castle_town: { ground: '#6a8a50', ground2: '#66864c', path: '#9a978e', sky: '#a8b8c8', fog: [40, 95], village: { wall: '#b8b4aa', roofs: ['#2f4766', '#4a5060'] }, props: { m_kaya_tas: 3, m_kafes_cit: 3, m_orman_hani: 1, flowers: 8, rockcl: 4, stump: 3, tree: 10, tower: 6, pine: 8 } },
  ruins: { ground: '#6a6a5a', ground2: '#666656', path: '#8a8a7a', sky: '#8a8a9a', fog: [25, 75], props: { m_kaya_tas: 5, m_kafes_cit: 4, m_buyucu_kulesi: 2, rockcl: 8, glowshroom: 4, pillar: 30, dead: 20, rock: 15, m_harabe_kapi: 5, m_ejder_heykeli: 3, m_diken: 6, m_kokler: 5, m_s_kafatasi: 4, m_c_catlak: 3, m_c_nekro: 4 } },
  demon: { ground: '#3a1a1a', ground2: '#361818', path: '#4a2a2a', sky: '#2a0a0a', fog: [20, 65], props: { m_parlak_mantar: 16, m_buyucu_kulesi: 2, rockcl: 8, spike: 35, lavarock: 15, m_diken: 10, m_harabe_kapi: 3, m_kokler: 6, m_s_nobetci: 5, m_s_taht: 3, m_c_kizil: 5, m_c_kor: 3 } },
  dragon_valley: { ground: '#7a8a5a', ground2: '#768656', path: '#9a8a6a', sky: '#c8b8a8', fog: [35, 95], props: { m_parlak_mantar: 16, m_kaya_tas: 4, rockcl: 10, glowshroom: 3, boulder: 30, bones: 15, tree: 10, m_ejder_heykeli: 6, m_boynuz: 8, m_totem: 3, m_s_taht: 4, m_s_isik: 3, m_c_kor: 3 } },
  lake: { ground: '#6c9b4b', ground2: '#689748', path: '#b8996a', sky: '#a8d0e8', fog: [45, 110], props: { m_kaya_tas: 4, m_kafes_cit: 2, flowers: 14, rockcl: 5, fern: 8, stump: 3, tree: 16, pine: 12, reed: 25, rock: 8, m_s_isik: 2 } },
  slavica: { ground: '#6f9a4a', ground2: '#6a9546', path: '#a08a62', sky: '#a9c9e0', fog: [45, 120], props: {} },
  sakura_tapinak: { ground: '#3a2a30', ground2: '#35262c', path: '#5a4048', sky: '#d9a3b4', fog: [50, 150], props: { pine: 40, rockcl: 14, boulder: 12, tree: 14 } },   // Sakura İblis Tapınağı: pembe alacakaranlık, aşağıda karanlık orman
  dag_konagi: { ground: '#6d8f58', ground2: '#678852', path: '#b3aca0', sky: '#bccad3', fog: [45, 125], props: { pine: 34, rockcl: 8, rock: 8, flowers: 10, fern: 10 } },   // Dağ Konağı Köyü (kullanıcının Meshy modeli): sisli dağ havası
  golge_kalesi: { ground: '#1d1519', ground2: '#191216', path: '#2a2024', sky: '#2a1626', fog: [70, 200], props: {} },   // Gölge Kalesi (Fortress of Shadows): zindan girişi
  mor_hisar: { ground: '#1c1826', ground2: '#181422', path: '#2a2436', sky: '#2a1c44', fog: [60, 180], props: {} },   // Mor Muhafızlar Hisarı (Citadel of the Violet Wardens)
  kizil_enginlik: { ground: '#c98850', ground2: '#c17f48', path: '#d8b080', sky: '#ecc9a0', fog: [70, 190], props: {} },   // Kızıl Enginlik (kullanıcının Crimson Expanse modeli)
  orman_koyu: { ground: '#7f8a78', ground2: '#7a8573', path: '#a59c88', sky: '#a9c9e0', fog: [50, 130], props: {} },   // Orman Köyü (kullanıcının Meshy haritası)
  kabak: { ground: '#1c0f0d', ground2: '#190d0b', path: '#2e1812', sky: '#1a0604', fog: [18, 62], props: { rockcl: 8, lava: 22, lavarock: 28, spike: 16, dead: 12, m_diken: 8, m_kokler: 7, m_s_nobetci: 3, m_c_kizil: 5, m_c_kor: 4, m_hw_balkabagi1: 14, m_hw_balkabagi2: 14, m_hw_balkabagi3: 14, m_hw_mumlu_kabak1: 10, m_hw_mumlu_kabak2: 10, m_hw_mum1: 9, m_hw_mum2: 9 } },
  dark_throne: { ground: '#15141a', ground2: '#131218', path: '#24222c', sky: '#08060e', fog: [16, 60], props: { m_buyucu_kulesi: 3, glowshroom: 10, rockcl: 5, pillar: 25, darkcrystal: 30, spike: 10, m_harabe_kapi: 4, m_diken: 8, m_kokler: 6, m_s_kafatasi: 5, m_s_nobetci: 4, m_c_nekro: 6 } },
};

let group = null;
let MQ = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) ? 0 : 1;   // 0 düşük (telefon): hafif model ve az efekt
export function setMapQuality(q) { MQ = q; setTexLow(q === 0 || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)); }
export const themeOf = (def) => THEMES[def.theme] || THEMES.village_green;
let arenaTick = null;
let streamer = null;   // parça parça yüklenen büyük harita (mapstream.js)
// oyuncunun dünya konumu: yakın parçaları yükler, uzakları bellekten siler
let envFx = null;
export const moodFor = (def) => envMood(def, THEMES[def.theme] || THEMES.village_green);
export function horizonFar() { return envFx && envFx.far ? envFx.far : 0; }
export function streamFocus(x, z, dt) {
  if (streamer) streamer.focus(x, z, dt);
  if (envFx) { if (envFx.horizon) envFx.horizon.position.set(x, 0, z); if (envFx.scatter) envFx.scatter.update(x, z); if (envFx.rune) envFx.rune.rotation.z += dt * 0.12; }
}
export function streamStats() { return streamer ? { ...streamer.stats, chunks: streamer.m.chunks.length } : null; }
// ---------- model haritaları (köy adası, arena): zemin yüksekliği ve engel ızgarası ----------
// tools/mapglb.py üretir: h (dm), engel ve modelin kendi yüzeyi (core) RLE; ızgara model merkezine göre metre
let HM = null;
function unRle(r, n) {
  const a = new Uint8Array(n); let i = 0, v = r.start ? 1 : 0;
  for (const k of r.runs) { if (v) a.fill(1, i, i + k); i += k; v ^= 1; }
  return a;
}
function hmCell(x, z) {
  if (!HM) return -1;
  const i = Math.floor((x - HM.cx - HM.x0) / HM.cell), j = Math.floor((z - HM.cz - HM.z0) / HM.cell);
  return i < 0 || j < 0 || i >= HM.nx || j >= HM.nz ? -1 : i * HM.nz + j;
}
// yürünen zeminin yüksekliği (model haritası yoksa ya da ızgara dışında 0)
// karakter seçme sahnesi açıkken kapalı (sahne haritanın ortasında durur, yükseklik onu etkilemesin)
let GROUND_ON = true;
export function setGroundEnabled(on) { GROUND_ON = !!on; }
export function groundH(x, z) {
  if (!HM || !GROUND_ON) return 0;
  const fx = (x - HM.cx - HM.x0) / HM.cell - 0.5, fz = (z - HM.cz - HM.z0) / HM.cell - 0.5;
  const i = Math.floor(fx), j = Math.floor(fz);
  if (i < 0 || j < 0 || i >= HM.nx - 1 || j >= HM.nz - 1) return 0;
  const tx = fx - i, tz = fz - j, h = HM.h, n = HM.nz;
  const a = h[i * n + j], b = h[(i + 1) * n + j], c = h[i * n + j + 1], d = h[(i + 1) * n + j + 1];
  return ((a * (1 - tx) + b * tx) * (1 - tz) + (c * (1 - tx) + d * tx) * tz) * HM.hScale;
}
// bu haritada yükseklik verisi var mı (yoksa yer düz, y'ye dokunulmaz)
export function hasGround() { return !!HM && GROUND_ON; }
// ev, ağaç, uçurum gibi içine yürünmeyen hücre
export function blockedAt(x, z) { const k = GROUND_ON ? hmCell(x, z) : -1; return k >= 0 && HM.block[k] === 1; }
function add(mesh, x, y, z, cast = true) {
  mesh.position.set(x, y, z);
  mesh.castShadow = cast; mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}
function box(w, h, d, color, x, y, z, cast = true) {
  return add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color)), x, y, z, cast);
}
function plane(x0, z0, x1, z1, color, y, material = null) {
  const m = new THREE.Mesh(material ? planeGeo(x1 - x0, z1 - z0) : new THREE.PlaneGeometry(x1 - x0, z1 - z0), material || mat(color));
  m.rotation.x = -Math.PI / 2;
  add(m, (x0 + x1) / 2, y, (z0 + z1) / 2, false);
  return m;
}
const area = (x0, z0, x1, z1, color, y, material) => plane(u(x0), u(z0), u(x1), u(z1), color, y, material);

function roofPrism(len, depth, rh, color) {
  const sh = new THREE.Shape();
  sh.moveTo(-depth / 2, 0); sh.lineTo(depth / 2, 0); sh.lineTo(0, rh); sh.lineTo(-depth / 2, 0);
  const g = new THREE.ExtrudeGeometry(sh, { depth: len, bevelEnabled: false });
  g.rotateY(Math.PI / 2);
  return new THREE.Mesh(g, mat(color));
}
const darker = (hex, k = 0.75) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString();

// ---------- köy yapıları ----------
// dokulu kutu (UV metre cinsinden)
function tbox(w, h, d, material, x, y, z, cast = true) {
  return add(new THREE.Mesh(boxGeo(w, h, d), material), x, y, z, cast);
}
const WOOD = () => texMat(woodTex('#5a3d24', 2));
const WINDOW_GLASS = () => glowMat('#ffcf7a', 0.55);
// pencere: çerçeve, ışıklı cam, kayıt, panjur ve çiçeklik; nx/nz: duvarın dışa bakan yönü
function windowAt(x, y, z, nx, nz, shutter, snow) {
  const rot = Math.atan2(nx, nz), g = new THREE.Group();
  g.position.set(x, y, z); g.rotation.y = rot; group.add(g);
  const put = (m, px, py, pz) => { m.position.set(px, py, pz); m.castShadow = false; m.receiveShadow = true; g.add(m); return m; };
  put(new THREE.Mesh(boxGeo(1.05, 1.25, 0.14), WOOD()), 0, 0, 0.02);
  put(new THREE.Mesh(new THREE.BoxGeometry(0.82, 1.02, 0.06), WINDOW_GLASS()), 0, 0, 0.07);
  put(new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.02, 0.08), WOOD()), 0, 0, 0.1);
  put(new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.07, 0.08), WOOD()), 0, 0.05, 0.1);
  const sh = texMat(woodTex(shutter, 3));
  for (const sx of [-1, 1]) { const m = put(new THREE.Mesh(boxGeo(0.45, 1.2, 0.06), sh), sx * 0.78, 0, 0.08); m.rotation.y = sx * 0.25; }
  put(new THREE.Mesh(boxGeo(1.15, 0.22, 0.32), WOOD()), 0, -0.72, 0.18);
  if (snow) put(new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.08, 0.34), mat('#f4f8fb')), 0, -0.57, 0.18);
  else for (let k = 0; k < 4; k++) put(new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 5), mat(['#d9534f', '#f2c14e', '#e86aa6'][k % 3])), -0.4 + k * 0.27, -0.55, 0.2);
}
// eğik çatı: iki dokulu levha + üçgen alınlıklar + mahya + baca
function roofOn(X, Z, W, D, baseY, RH, roofColor, wall, snow, rnd) {
  const o = 0.7, half = D / 2 + o, sw = Math.hypot(half, RH) + 0.1, ang = Math.atan2(RH, half), L = W + 2 * o;
  const rm = texMat(roofTex(roofColor, snow));
  for (const sgn of [1, -1]) {
    const slab = tbox(L, 0.2, sw, rm, X + W / 2, baseY + RH / 2 + 0.05, Z + D / 2 + sgn * half / 2);
    slab.rotation.x = sgn * ang;
    // saçak tahtası
    const fas = tbox(L, 0.28, 0.12, WOOD(), X + W / 2, baseY - 0.05, Z + D / 2 + sgn * (half - 0.02), false);
    void fas;
  }
  tbox(L + 0.1, 0.26, 0.3, snow ? mat('#f4f8fb') : WOOD(), X + W / 2, baseY + RH + 0.1, Z + D / 2);
  // alınlıklar (sıva + çapraz kiriş)
  const tri = new THREE.Shape(); tri.moveTo(-D / 2, 0); tri.lineTo(D / 2, 0); tri.lineTo(0, RH); tri.lineTo(-D / 2, 0);
  const tg = new THREE.ExtrudeGeometry(tri, { depth: 0.2, bevelEnabled: false });
  for (const ex of [X, X + W - 0.2]) {
    const m = add(new THREE.Mesh(tg, texMat(plasterTex(wall))), ex, baseY, Z + D / 2);
    m.rotation.y = Math.PI / 2;
    const beam = tbox(0.16, RH * 0.9, 0.16, WOOD(), ex + 0.1 + (ex === X ? -0.05 : 0.15), baseY + RH * 0.45, Z + D / 2, false);
    void beam;
  }
  // baca
  const cx = X + W * (rnd() < 0.5 ? 0.22 : 0.78), cz = Z + D / 2 - half * 0.35;
  tbox(0.75, RH + 1.2, 0.75, texMat(stoneTex('#8a8278')), cx, baseY + (RH + 1.2) / 2 + 0.2, cz);
  tbox(0.95, 0.15, 0.95, mat(snow ? '#f4f8fb' : '#5a5650'), cx, baseY + RH + 1.45, cz);
}

// ---------- Metin2 (Joan) tarzı yapılar: kırmızı sütunlu, kıvrık kiremit çatılı saray evleri ----------
let ASIAN = false;
const RED = '#9a2a20', RED2 = '#7a1f18', GOLD = '#d9a93a', DARKW = '#3a2a22';
// kıvrık kalçalı (hip) çatı: eğri yamaçlar, köşelerde yukarı kalkık saçaklar. L x Dd saçak dikdörtgeni, RH yükseklik, rl mahya boyu
function curvedRoof(L, Dd, RH, rl, up, material) {
  const pos = [], uv = [], idx = [], nu = 10, nv = 5;
  const face = (fn, fl, sl) => {
    const b = pos.length / 3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const sU = i / nu, r = j / nv, [x, z] = fn(sU, r);
      const lip = Math.pow(Math.abs(2 * sU - 1), 2.2), y = RH * Math.pow(r, 1.55) + up * lip * Math.pow(1 - r, 2.5);
      pos.push(x, y, z); uv.push(sU * fl, r * sl);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b + j * (nu + 1) + i, c = a + nu + 1; idx.push(a, c, a + 1, a + 1, c, c + 1); }
  };
  const lerp = (a, b, t) => a + (b - a) * t, sl1 = Math.hypot(Dd / 2, RH), sl2 = Math.hypot(L / 2 - rl / 2, RH);
  for (const sg of [1, -1]) {
    face((sU, r) => [lerp(-L / 2 + L * sU, -rl / 2 + rl * sU, r), sg * lerp(Dd / 2, 0, r)], L, sl1);
    face((sU, r) => [sg * lerp(L / 2, rl / 2, r), lerp(-Dd / 2 + Dd * sU, 0, r)], Dd, sl2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return new THREE.Mesh(g, material);
}
function latticeWindow(x, y, z, nx, nz, w = 1.1, h = 1.3) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = Math.atan2(nx, nz); group.add(g);
  const put = (m, px, py, pz) => { m.position.set(px, py, pz); m.castShadow = false; g.add(m); return m; };
  put(new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, h + 0.2, 0.12), mat(RED2)), 0, 0, 0.02);
  put(new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.06), glowMat('#ffd88a', 0.55)), 0, 0, 0.07);
  for (let i = 1; i < 3; i++) { put(new THREE.Mesh(new THREE.BoxGeometry(0.05, h, 0.08), mat(DARKW)), -w / 2 + w * i / 3, 0, 0.1); put(new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, 0.08), mat(DARKW)), 0, -h / 2 + h * i / 3, 0.1); }
}
function asianHouse(x, z, w, d, h, rh, roof, wall, opts = {}) {
  const X = u(x), Z = u(z), W = u(w), D = u(d), H = Math.min(u(h) * 1.1, 3.6);
  const rnd = opts.rnd || Math.random, snow = !!opts.snow;
  const stoneM = texMat(stoneTex('#8f8c85')), plaster = texMat(plasterTex(wall));
  const F = 0.8;                                                   // taş kaide
  tbox(W + 1.2, F, D + 1.2, stoneM, X + W / 2, F / 2, Z + D / 2);
  tbox(W + 1.4, 0.12, D + 1.4, snow ? mat('#f4f8fb') : stoneM, X + W / 2, F + 0.02, Z + D / 2, false);
  tbox(W, H, D, plaster, X + W / 2, F + H / 2, Z + D / 2);
  // kırmızı lake sütunlar ve kirişler
  const posts = Math.max(2, Math.round(W / 2.4));
  for (const zz of [Z - 0.05, Z + D + 0.05]) for (let i = 0; i <= posts; i++) {
    const c = add(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, H, 8), mat(RED)), X + (W * i) / posts, F + H / 2, zz, false);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.12, 8), mat('#3a3633')), X + (W * i) / posts, F + 0.06, zz, false); void c;
  }
  for (const xx of [X - 0.05, X + W + 0.05]) for (const zz of [Z, Z + D]) add(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, H, 8), mat(RED)), xx, F + H / 2, zz, false);
  const top = F + H;
  for (const zz of [Z - 0.05, Z + D + 0.05]) { tbox(W + 0.5, 0.26, 0.3, mat(RED2) && texMat(woodTex(RED2, 2)), X + W / 2, top - 0.14, zz, false); }
  for (const xx of [X - 0.05, X + W + 0.05]) tbox(0.3, 0.26, D + 0.4, texMat(woodTex(RED2, 2)), xx, top - 0.14, Z + D / 2, false);
  // konsol (dougong) sırası: altın-yeşil küçük kutular
  for (const zz of [Z - 0.35, Z + D + 0.35]) for (let i = 0; i <= posts * 2; i++) add(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.4), mat(i % 2 ? '#2f7a6a' : GOLD)), X + (W * i) / (posts * 2), top + 0.04, zz, false);
  // kapı: çift kanatlı kırmızı, altın çiviler, taş basamaklar
  const dx = X + W / 2;
  tbox(1.9, 2.45, 0.16, texMat(woodTex(RED2, 2)), dx, F + 1.22, Z + D + 0.07, false);
  for (const sg of [-1, 1]) {
    tbox(0.85, 2.2, 0.1, texMat(woodTex(RED, 3)), dx + sg * 0.46, F + 1.1, Z + D + 0.14, false);
    add(new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), mat(GOLD)), dx + sg * 0.12, F + 1.1, Z + D + 0.22, false);
  }
  tbox(2.6, 0.25, 0.9, stoneM, dx, F - 0.12, Z + D + 0.85); tbox(2.2, 0.25, 0.9, stoneM, dx, F - 0.25, Z + D + 1.3);
  add(new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), glowMat('#ff6a3a', 0.95)), dx - 1.5, F + 2.3, Z + D + 0.5, false);
  add(new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), glowMat('#ff6a3a', 0.95)), dx + 1.5, F + 2.3, Z + D + 0.5, false);
  // pencereler (kafesli, ışıklı kağıt)
  const nw = Math.max(0, Math.floor((W - 3.2) / 2.4));
  for (let i = 0; i < nw; i++) for (const sg of [-1, 1]) latticeWindow(dx + sg * (1.9 + i * 1.8), F + H * 0.55, Z + D + 0.12, 0, 1, 0.9, 1.1);
  for (const zz of [Z - 0.12]) latticeWindow(X + W / 2, F + H * 0.55, zz, 0, -1);
  latticeWindow(X + W + 0.1, F + H * 0.55, Z + D / 2, 1, 0); latticeWindow(X - 0.1, F + H * 0.55, Z + D / 2, -1, 0);
  // kıvrık çatı: büyük evlerde çift katlı (üst köşk + ikinci çatı)
  const rmat = texMat(roofTex(roof, snow)); rmat.side = THREE.DoubleSide;
  const RH = Math.max(1.6, u(rh) * 0.95), o = 1.15, L = W + 2 * o, Dd = D + 2 * o;
  const rf = curvedRoof(L, Dd, RH, Math.max(0.8, L - Dd * 0.9), 0.55, rmat); rf.position.set(X + W / 2, top + 0.2, Z + D / 2); rf.castShadow = true; group.add(rf);
  let ridgeY = top + 0.2 + RH, rl = Math.max(0.8, L - Dd * 0.9), pavil = W >= 6 && D >= 4.4;
  if (pavil) {
    const W2 = W * 0.52, D2 = D * 0.5, H2 = 1.9, y0 = top + 0.2 + RH * 0.55;
    tbox(W2, H2, D2, plaster, X + W / 2, y0 + H2 / 2, Z + D / 2);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, H2, 8), mat(RED)), X + W / 2 + sx * W2 / 2, y0 + H2 / 2, Z + D / 2 + sz * D2 / 2, false);
    latticeWindow(X + W / 2, y0 + H2 / 2, Z + D / 2 + D2 / 2 + 0.06, 0, 1, 1.3, 1.0);
    const L2 = W2 + 2.1, D3 = D2 + 2.1, RH2 = RH * 0.8, rl2 = Math.max(0.6, L2 - D3 * 0.9);
    const r2 = curvedRoof(L2, D3, RH2, rl2, 0.5, rmat); r2.position.set(X + W / 2, y0 + H2, Z + D / 2); r2.castShadow = true; group.add(r2);
    ridgeY = y0 + H2 + RH2; rl = rl2;
  }
  // mahya ve uç süsleri
  tbox(rl + 0.8, 0.34, 0.42, texMat(woodTex(RED2, 2)), X + W / 2, ridgeY + 0.1, Z + D / 2, false);
  for (const sg of [-1, 1]) { const c = add(new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.7, 6), mat(GOLD)), X + W / 2 + sg * (rl / 2 + 0.55), ridgeY + 0.5, Z + D / 2, false); c.rotation.z = -sg * 0.35; }
  if (snow) tbox(rl + 0.7, 0.14, 0.56, mat('#f4f8fb'), X + W / 2, ridgeY + 0.34, Z + D / 2, false);
  // Japon dokunuşları: ahşap veranda (engawa) + korkuluk, kapı perdesi (noren), saçak altında kâğıt fenerler (chochin)
  const deck = texMat(woodTex('#6b4a2c', 2));
  tbox(W + 0.6, 0.14, 1.5, deck, X + W / 2, F + 0.05, Z + D + 0.95, false);
  for (let i = 0; i <= posts; i++) tbox(0.1, 0.55, 0.1, deck, X + (W * i) / posts, F + 0.42, Z + D + 1.62, false);
  tbox(W + 0.5, 0.08, 0.1, deck, X + W / 2, F + 0.72, Z + D + 1.62, false);
  tbox(1.5, 0.9, 0.05, mat('#1f3558'), dx, F + 2.0, Z + D + 0.28, false);
  tbox(1.6, 0.1, 0.1, mat('#1a1a1a'), dx, F + 2.5, Z + D + 0.28, false);
  for (let i = 0; i < Math.max(2, posts); i++) {
    const lx = X + W * (i + 0.5) / Math.max(2, posts), c = add(new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), glowMat(i % 2 ? '#ff5a3a' : '#ffd9a0', 0.95)), lx, top - 0.55, Z + D + 0.5, false);
    c.scale.y = 1.25; add(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.07, 6), mat('#1a1a1a')), lx, top - 0.3, Z + D + 0.5, false);
  }
  colliders.push({ x0: X - 0.9, z0: Z - 0.9, x1: X + W + 0.9, z1: Z + D + 0.9 });
}
function stoneLantern(X, Z, snow) {
  const st = mat('#8a867e');
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, 0.3, 8), st), X, 0.15, Z);
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.5, 8), st), X, 1.0, Z);
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.3, 0.2, 8), st), X, 1.8, Z);
  add(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.5, 0.46), glowMat('#ffb347', 1)), X, 2.15, Z, false);
  const cap = add(new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.42, 4), st), X, 2.6, Z); cap.rotation.y = Math.PI / 4;
  if (snow) { const sc = add(new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.22, 4), mat('#f4f8fb')), X, 2.74, Z, false); sc.rotation.y = Math.PI / 4; }
  add(new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 5), st), X, 2.9, Z, false);
  circles.push({ x: X, z: Z, r: 0.45 });
}
// iki katlı yarı ahşap ev: taş temel, sıvalı duvar, ahşap kirişler, ışıklı pencereler, kapı, karlı/kiremitli çatı
function house(x, z, w, d, h, rh, roof, wall, opts = {}) {
  if (ASIAN) return asianHouse(x, z, w, d, h, rh, roof, wall, opts);
  const X = u(x), Z = u(z), W = u(w), D = u(d), H = u(h) * 1.25, RH = u(rh) * 0.95;
  const rnd = opts.rnd || Math.random, snow = !!opts.snow, shutter = opts.shutter || '#3d6a4a';
  const plaster = texMat(plasterTex(wall)), wood = WOOD(), stoneM = texMat(stoneTex('#8d8a82'));
  const F = 0.7;                               // temel yüksekliği
  tbox(W + 0.4, F, D + 0.4, stoneM, X + W / 2, F / 2, Z + D / 2);
  const two = H >= 3.2, h1 = two ? H * 0.52 : H, h2 = H - h1, jet = two ? 0.25 : 0;
  tbox(W, h1, D, plaster, X + W / 2, F + h1 / 2, Z + D / 2);
  if (two) tbox(W, h2, D + jet * 2, plaster, X + W / 2, F + h1 + h2 / 2, Z + D / 2);
  const top = F + H;
  // kirişler: köşe dikmeleri, kat ve üst kuşak, ön ve arka yüzde çaprazlar
  const posts = Math.max(2, Math.round(W / 2.2));
  for (const zz of [Z - 0.02 - jet * 0, Z + D + 0.02]) {
    for (let i = 0; i <= posts; i++) tbox(0.2, h1, 0.12, wood, X + (W * i) / posts, F + h1 / 2, zz, false);
    tbox(W + 0.1, 0.22, 0.14, wood, X + W / 2, F + h1, zz + (zz > Z ? jet : -jet), false);
    if (two) {
      for (let i = 0; i <= posts; i++) tbox(0.2, h2, 0.12, wood, X + (W * i) / posts, F + h1 + h2 / 2, zz + (zz > Z ? jet + 0.02 : -jet - 0.02), false);
      for (let i = 0; i < posts; i += 2) {
        const bw = W / posts, br = tbox(0.14, Math.hypot(bw, h2) * 0.9, 0.1, wood, X + bw * (i + 0.5), F + h1 + h2 / 2, zz + (zz > Z ? jet + 0.03 : -jet - 0.03), false);
        br.rotation.z = Math.atan2(bw, h2) * (i % 4 ? -1 : 1);
      }
    }
  }
  for (const xx of [X - 0.02, X + W + 0.02]) for (const zz of [Z, Z + D]) tbox(0.16, H, 0.16, wood, xx, F + H / 2, zz, false);
  tbox(W + 0.2, 0.22, D + jet * 2 + 0.2, wood, X + W / 2, top - 0.1, Z + D / 2, false);
  // ön kapı: çerçeve, kapı, basamak, kapı feneri
  const doorX = X + Math.min(W * 0.28, 1.6);
  tbox(1.5, 2.45, 0.16, wood, doorX, F + 1.2, Z + D + 0.06, false);
  tbox(1.2, 2.2, 0.12, texMat(woodTex('#7a4a2a', 3)), doorX, F + 1.1, Z + D + 0.12, false);
  tbox(1.7, 0.25, 0.8, stoneM, doorX, F - 0.12, Z + D + 0.55);
  add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.4, 0.3), glowMat('#ffb347', 0.9)), doorX + 1.0, F + 2.3, Z + D + 0.25, false);
  // pencereler
  const nwin = Math.max(1, Math.floor((W - 2.4) / 2.2));
  for (let i = 0; i < nwin; i++) windowAt(X + 2.6 + i * 2.2 + 0.4, F + h1 * 0.55, Z + D + 0.08, 0, 1, shutter, snow);
  if (two) {
    const n2 = Math.max(1, Math.floor(W / 2.3));
    for (let i = 0; i < n2; i++) windowAt(X + W * (i + 0.5) / n2, F + h1 + h2 * 0.5, Z + D + jet + 0.08, 0, 1, shutter, snow);
    for (let i = 0; i < n2; i++) windowAt(X + W * (i + 0.5) / n2, F + h1 + h2 * 0.5, Z - jet - 0.08, 0, -1, shutter, snow);
  }
  windowAt(X + W + 0.08, F + h1 * 0.55, Z + D / 2, 1, 0, shutter, snow);
  windowAt(X - 0.08, F + h1 * 0.55, Z + D / 2, -1, 0, shutter, snow);
  roofOn(X, Z - jet, W, D + jet * 2, top, RH, roof, wall, snow, rnd);
  colliders.push({ x0: X - 0.5, z0: Z - 0.5, x1: X + W + 0.5, z1: Z + D + 0.5 });
}
// sokak süsleri
function barrel(X, Z, snow) {
  const m = add(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.0, 12), texMat(woodTex('#7a5232', 6))), X, 0.5, Z);
  for (const y of [0.18, 0.82]) add(new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.07, 12), mat('#3a3a3a')), X, y, Z, false);
  if (snow) add(new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.42, 0.08, 12), mat('#f4f8fb')), X, 1.04, Z, false);
  circles.push({ x: X, z: Z, r: 0.55 }); return m;
}
function crate(X, Z, s, snow) {
  tbox(s, s, s, texMat(woodTex('#8a6440', 4)), X, s / 2, Z);
  if (snow) box(s, 0.06, s, '#f4f8fb', X, s + 0.03, Z, false);
  circles.push({ x: X, z: Z, r: s * 0.7 });
}
function cart(X, Z, rot) {
  const g = new THREE.Group(); g.position.set(X, 0, Z); g.rotation.y = rot; group.add(g);
  const put = (m, px, py, pz) => { m.position.set(px, py, pz); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
  const wd = texMat(woodTex('#7a5232', 5));
  put(new THREE.Mesh(boxGeo(2.4, 0.15, 1.3), wd), 0, 0.85, 0);
  for (const sz of [-1, 1]) put(new THREE.Mesh(boxGeo(2.4, 0.45, 0.08), wd), 0, 1.1, sz * 0.62);
  for (const sx of [-1, 1]) put(new THREE.Mesh(boxGeo(0.08, 0.45, 1.3), wd), sx * 1.18, 1.1, 0);
  for (const sz of [-1, 1]) { const w = put(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.1, 14), texMat(woodTex('#5a3d24', 8))), 0.3, 0.5, sz * 0.72); w.rotation.x = Math.PI / 2; }
  const shaft = put(new THREE.Mesh(boxGeo(1.8, 0.1, 0.1), wd), 2.0, 0.75, 0.3); shaft.rotation.z = 0.2;
  const shaft2 = put(new THREE.Mesh(boxGeo(1.8, 0.1, 0.1), wd), 2.0, 0.75, -0.3); shaft2.rotation.z = 0.2;
  for (let k = 0; k < 3; k++) put(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.5, 8), mat('#d9b55a')), -0.6 + k * 0.6, 1.15, 0).rotation.x = Math.PI / 2;
  circles.push({ x: X, z: Z, r: 1.4 });
}
function bench(X, Z, rot, snow) {
  const g = new THREE.Group(); g.position.set(X, 0, Z); g.rotation.y = rot; group.add(g);
  const wd = texMat(woodTex('#6b4a2e', 3));
  const seat = new THREE.Mesh(boxGeo(2.0, 0.1, 0.5), wd); seat.position.y = 0.5; g.add(seat);
  const back = new THREE.Mesh(boxGeo(2.0, 0.5, 0.08), wd); back.position.set(0, 0.85, -0.22); g.add(back);
  for (const sx of [-0.85, 0.85]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 0.45), mat('#3a3a3a')); l.position.set(sx, 0.25, 0); g.add(l); }
  if (snow) { const c = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.06, 0.5), mat('#f4f8fb')); c.position.y = 0.58; g.add(c); }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  circles.push({ x: X, z: Z, r: 1.0 });
}
// ---------- Türk bayrağı (2893 sayılı Kanun oranları: en G, boy 1,5G; hilal dış çember G/2, iç çember 2/5 G,
// merkezler arası G/16; yıldız çemberi G/4, bir ucu göndere bakar) ----------
let flagTex = null;
function turkFlagTex() {
  if (flagTex) return flagTex;
  const G = 512, c = document.createElement('canvas'); c.width = G * 1.5; c.height = G;
  const x = c.getContext('2d');
  x.fillStyle = '#E30A17'; x.fillRect(0, 0, c.width, G);
  const cx = G * 0.5 + G / 30, cy = G / 2;                          // dış çember merkezi: gönder tarafından G/2 (+ uçkurluk)
  x.fillStyle = '#ffffff'; x.beginPath(); x.arc(cx, cy, G / 4, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#E30A17'; x.beginPath(); x.arc(cx + G / 16, cy, G / 5, 0, Math.PI * 2); x.fill();
  const sx = cx + G / 16 - G / 5 + G / 3, R = G / 8, r = R * 0.382;   // yıldız merkezi: iç çemberin gönder tarafı kenarından G/3
  x.fillStyle = '#ffffff'; x.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI + i * Math.PI / 5, rr = i % 2 ? r : R;   // ilk uç sola (göndere) bakar
    const px = sx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr;
    i ? x.lineTo(px, py) : x.moveTo(px, py);
  }
  x.closePath(); x.fill();
  flagTex = new THREE.CanvasTexture(c); flagTex.colorSpace = THREE.SRGBColorSpace; flagTex.anisotropy = 4;
  return flagTex;
}
// dalgalanan bayraklar: harita her karede updateMap ile çağırır
const wavers = [];
const plantMixers = [];   // animasyonlu Dokunaçlı Bitkiler {mx}
let plantT = 0;
const sways = [];    // rüzgârda sallanan ağaç tepeleri/çiçekler {m, ph, a, rz0}
const pulses = [];   // parlayan kristal, lav, mantar: {m, base, amp, sp, ph}
function pulse(m, base, amp, sp) { if (m.userData.pulsing) return; m.userData.pulsing = true; pulses.push({ m, base, amp, sp, ph: pulses.length * 1.7, emi: true }); }
let dynamic = [];          // köy birleştirilmeden önce ayrı tutulan hareketli parçalar
function wavingFlag(X, Y, Z, W, ry = 0) {
  const geo = new THREE.PlaneGeometry(W, W / 1.5, 28, 14);
  geo.translate(W / 2, 0, 0);                                         // gönder kenarı x=0
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: turkFlagTex(), side: THREE.DoubleSide }));
  m.position.set(X, Y, Z); m.rotation.y = ry; m.castShadow = true;
  wavers.push({ m, base: Float32Array.from(geo.attributes.position.array), W, ph: Math.random() * 6 });
  dynamic.push(m);
  return m;
}
export function updateMap(t) {
  { const dt = Math.min(0.1, Math.max(0, t - plantT)); plantT = t; for (const pm of plantMixers) pm.update(dt); }
  if (XMAS.mats.length) updateXmas(t);
  if (flames.length) updateWar(t);
  waveU.value = t;
  if (portalFx.length) updatePortalFx(t);
  if (voidFx.length) updateVoidFx(t);
  for (const f of gateFx) f.sw.material.uniforms.t.value = t;
  for (const w of waters) { w.t.offset.x = t * w.flow[0]; w.t.offset.y = t * w.flow[1]; }
  for (const w of sways) { const k = Math.sin(t * w.sp + w.ph); w.m.rotation.z = w.rz0 + k * w.a; w.m.rotation.x = w.rx0 + Math.cos(t * w.sp * 0.8 + w.ph) * w.a * 0.7; }
  for (const p of pulses) { const v = p.base + Math.sin(t * p.sp + p.ph) * p.amp + Math.sin(t * p.sp * 2.7 + p.ph * 1.7) * p.amp * 0.35; if (p.m.emissiveIntensity !== undefined && p.emi) p.m.emissiveIntensity = v; else p.m.opacity = Math.min(1, v); }
  if (arenaTick) arenaTick(t);
  for (const f of wavers) {
    const pos = f.m.geometry.attributes.position, b = f.base, W = f.W;
    for (let i = 0; i < pos.count; i++) {
      const x = b[i * 3], y = b[i * 3 + 1], k = x / W;                // gönderden uzaklaştıkça dalga büyür
      pos.array[i * 3 + 2] = Math.sin(x * 2.2 - t * 4.2 + f.ph + y * 0.35) * 0.32 * k + Math.sin(x * 4.1 - t * 6.3 + f.ph) * 0.08 * k;
      pos.array[i * 3 + 1] = y - k * k * 0.12 + Math.sin(x * 1.7 - t * 3.1 + f.ph) * 0.05 * k;
    }
    pos.needsUpdate = true; f.m.geometry.computeVertexNormals();
  }
}
// meydan: basamaklı taş kaide, gönder, altın alem ve dalgalanan bayrak
// meydandaki anıt panosu: çerçeveli portre (client/img/ataturk.jpg) ve künye levhası
function portraitBoard(X, Z, ry) {
  const g = new THREE.Group(), W = 1.7, Hh = W * 773 / 560;
  const tex = new THREE.TextureLoader().load('img/ataturk.jpg');
  tex.colorSpace = THREE.SRGBColorSpace;
  const gold = new THREE.MeshStandardMaterial({ color: '#d9a83e', metalness: 0.75, roughness: 0.35 }), stone = texMat(stoneTex('#9a958c'));
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.5, 1.0), stone); base.position.y = 0.25; g.add(base);
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.6, 0.16), gold); post.position.y = 0.8; g.add(post);
  const cy = 1.1 + Hh / 2 + 0.2;
  const fr = new THREE.Mesh(new THREE.BoxGeometry(W + 0.3, Hh + 0.3, 0.1), gold); fr.position.set(0, cy, 0); g.add(fr);
  for (const [sz, rot] of [[0.056, 0], [-0.056, Math.PI]]) {
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(W, Hh), new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: '#ffffff', emissiveIntensity: 0.55, roughness: 0.7 }));
    pic.position.set(0, cy, sz); pic.rotation.y = rot; g.add(pic);
  }
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
  const c = cv.getContext('2d'); c.fillStyle = '#1c1a17'; c.fillRect(0, 0, 512, 128);
  c.strokeStyle = '#d9a83e'; c.lineWidth = 4; c.strokeRect(6, 6, 500, 116);
  c.fillStyle = '#f2d98a'; c.textAlign = 'center'; c.font = 'bold 44px serif'; c.fillText('Mustafa Kemal Atatürk', 256, 60);
  c.font = '30px serif'; c.fillText('1881 – 1938', 256, 104);
  const ct = new THREE.CanvasTexture(cv); ct.colorSpace = THREE.SRGBColorSpace;
  for (const [sz, rot] of [[0.51, 0], [-0.51, Math.PI]]) {
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.5), new THREE.MeshBasicMaterial({ map: ct }));
    pl.position.set(0, 0.28, sz); pl.rotation.y = rot; g.add(pl);
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
  g.position.set(X, 0, Z); g.rotation.y = ry; group.add(g);
  circles.push({ x: X, z: Z, r: 1.3 });
}
function flagMonument(X, Z, snow) {
  const st = texMat(stoneTex('#9a958c'));
  [[2.3, 0.35], [1.75, 0.35], [1.2, 0.4]].reduce((y, [r, h]) => {
    add(new THREE.Mesh(new THREE.CylinderGeometry(r, r + 0.08, h, 24), st), X, y + h / 2, Z);
    if (snow) add(new THREE.Mesh(new THREE.TorusGeometry(r - 0.05, 0.07, 5, 24), mat('#f4f8fb')), X, y + h, Z, false).rotation.x = Math.PI / 2;
    return y + h;
  }, 0);
  const H = 8.5;
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, H, 12), new THREE.MeshStandardMaterial({ color: '#d8dbe0', metalness: 0.7, roughness: 0.35 })), X, 1.1 + H / 2, Z);
  add(new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), new THREE.MeshStandardMaterial({ color: '#e8b54a', metalness: 0.8, roughness: 0.3 })), X, 1.1 + H + 0.15, Z);
  wavingFlag(X + 0.1, 1.1 + H - 1.5, Z, 4.2);
  circles.push({ x: X, z: Z, r: 2.4 });
  return 1.1 + H;
}
// süs ipi: sarkık ip üzerinde kırmızı-beyaz üçgen flamalar
let PENNANT = null;
let NO_BUNTING = false;
function bunting(x0, y0, z0, x1, y1, z1, sag = 0.9) {
  if (NO_BUNTING) return;
  if (!PENNANT) {
    PENNANT = new THREE.BufferGeometry();
    PENNANT.setAttribute('position', new THREE.Float32BufferAttribute([-0.22, 0, 0, 0.22, 0, 0, 0, -0.5, 0], 3));
    PENNANT.computeVertexNormals();
  }
  const len = Math.hypot(x1 - x0, y1 - y0, z1 - z0), n = Math.max(4, Math.round(len / 0.75));
  const pt = (t) => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - Math.sin(t * Math.PI) * sag, z0 + (z1 - z0) * t];
  const UP = new THREE.Vector3(0, 1, 0);
  const rope = mat('#3a2a1c'), red = new THREE.MeshLambertMaterial({ color: '#E30A17', side: THREE.DoubleSide }), white = new THREE.MeshLambertMaterial({ color: '#f6f2ea', side: THREE.DoubleSide });
  const ry = -Math.atan2(z1 - z0, x1 - x0);
  for (let i = 0; i < n; i++) {
    const a = pt(i / n), b = pt((i + 1) / n), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d);
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, l, 4), rope);
    seg.quaternion.setFromUnitVectors(UP, new THREE.Vector3(d[0] / l, d[1] / l, d[2] / l));
    add(seg, mid[0], mid[1], mid[2], false);
    const p = new THREE.Mesh(PENNANT, i % 2 ? white : red); p.rotation.y = ry; add(p, mid[0], mid[1], mid[2], false);
  }
}
function stall() { /* köy tezgâhları kaldırıldı */ }
function stall_old(X, Z, c1, c2, goods) {
  tbox(3.5, 1.75, 2.2, texMat(woodTex('#8a6440', 5)), X + 1.75, 0.875, Z + 1.1);
  tbox(3.7, 0.12, 2.4, WOOD(), X + 1.75, 1.8, Z + 1.1);
  for (const [dx, dz] of [[0.1, 0.1], [3.4, 0.1], [0.1, 2.1], [3.4, 2.1]]) tbox(0.22, 4, 0.22, WOOD(), X + dx, 2, Z + dz);
  for (let k = 0; k < 5; k++) {
    const s = box(0.8, 0.12, 3.2, k % 2 ? c2 : c1, X + 0.25 + k * 0.85, 4.05, Z + 1.1);
    s.rotation.x = -0.25;
  }
  goods.forEach((c, i) => add(new THREE.Mesh(new THREE.SphereGeometry(0.28, 6, 5), mat(c)), X + 0.8 + i * 0.95, 1.95, Z + 1.1));
  colliders.push({ x0: X - 0.3, z0: Z - 0.3, x1: X + 3.8, z1: Z + 2.5 });
}
function lantern(X, Z) {
  if (ASIAN) return stoneLantern(X, Z, true);
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 3.4, 8), mat('#2a2a2e')), X, 1.7, Z);
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.25, 8), mat('#2a2a2e')), X, 0.12, Z);
  add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 0.5), glowMat('#ffb347', 1)), X, 3.65, Z, false);
  add(new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.4, 4), mat('#2a2a2e')), X, 4.15, Z).rotation.y = Math.PI / 4;
  circles.push({ x: X, z: Z, r: 0.35 });
}
function obelisk(X, Z) {
  add(new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.8, 0.4, 8), mat('#5a5e6a')), X, 0.2, Z);
  const o = add(new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), glowMat('#7fb3ff', 1)), X, 3.2, Z);
  o.scale.set(0.8, 1.8, 0.8);
  box(0.5, 2.2, 0.5, '#4a4e5a', X, 1.3, Z);
  circles.push({ x: X, z: Z, r: 1.8 });
}

// köy: ev, kuyu, dükkân tezgâhları, fenerler, ışınlayıcı
// NPC'ler dış halkadaki boş evlerin önüne, birbirinden ≥ 19 birim uzağa dağıtıldı (ışınlayıcı meydanda kalır)
export const NPC_SPOTS = {
  // satıcılar: Çin salonlarında aralarında ~5,5 m boşlukla; Simyacı ve Demirci açık alanda kendi araçlarının önünde
  market: { x: 12.4, z: 16.8, name: 'Market (İksir)', kind: 'potions' },
  weapons: { x: 17.9, z: 16.8, name: 'Silahçı', kind: 'weapons' },
  armor: { x: 46, z: 16.8, name: 'Zırhçı', kind: 'armor' },
  teleport: { x: 28.5, z: 33.8, name: 'Işınlayıcı', kind: 'teleport' },
  stable: { x: 50.4, z: 33.2, name: 'Silahçı', kind: 'stable' },
  blacksmith: { x: 34.5, z: 17.0, name: 'Demirci', kind: 'blacksmith' },
  depot: { x: 41.6, z: 33.2, name: 'Depo', kind: 'depot' },
  oracle: { x: 15, z: 33.2, name: 'Kâhin', kind: 'oracle' },
  alchemist: { x: 34.5, z: 33.3, name: 'Simyacı', kind: 'alchemist' },
  guide: { x: 25, z: 25, name: 'Rehber', kind: 'guide' },
  kis: { x: 19.5, z: 25.5, name: 'Kış Etkinliği Görevlisi', kind: 'kis' },
};
const LAKE_NPCS = [
  { x: 31, z: 21, name: 'Işınlayıcı', kind: 'teleport' },
  { x: 19, z: 21, name: 'Balıkçı', kind: 'fisher' },
];
// demirci köşesi: örs, yanan ocak ve kılıç askısı
function forge(x, z) {
  const iron = mat('#4a4d52'), stoneM = mat('#6d665c'), woodM = mat('#5a3d24');
  box(0.9, 0.5, 0.5, '#3a3d42', x + 1.2, 0.75, z + 0.9);                     // örs gövdesi
  box(1.2, 0.18, 0.45, '#5a5e64', x + 1.2, 1.08, z + 0.9);                   // örs yüzü
  box(0.5, 0.5, 0.5, '#5a3d24', x + 1.2, 0.25, z + 0.9);                     // kütük
  const hearth = add(new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 1.0, 8), stoneM), x - 0.4, 0.5, z - 0.6);
  void hearth;
  const coal = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.1, 8), new THREE.MeshBasicMaterial({ color: '#ff6a1f' }));
  coal.position.set(x - 0.4, 1.02, z - 0.6); group.add(coal);
  const fire = new THREE.PointLight('#ff7a2a', 6, 9, 1.8); fire.position.set(x - 0.4, 1.8, z - 0.6); group.add(fire);
  box(0.25, 2.2, 0.25, '#3a3d42', x - 0.4, 2.1, z - 0.6);                    // baca
  box(1.6, 0.12, 0.1, '#5a3d24', x + 2.6, 1.7, z - 0.4);                     // askı
  for (let i = 0; i < 3; i++) box(0.08, 1.0, 0.03, '#c9d1d9', x + 2.1 + i * 0.5, 1.15, z - 0.35);
  void iron; void woodM;
  circles.push({ x: x - 0.4, z: z - 0.6, r: 1.2 }, { x: x + 1.2, z: z + 0.9, r: 0.8 });
}
function buildVillage(th, rnd) {
  const v = th.village; ASIAN = !!v.asian;
  const snow = !!v.snowRoof, cob = texMat(cobbleTex('#9a948a', snow));
  area(6.5, 6.5, 13.5, 13.5, '#9a948a', 0.03, cob);
  area(9.2, 13, 10.8, 26, th.path, 0.02, cob); area(9.2, -6, 10.8, 7, th.path, 0.02, cob);
  area(-6, 9.2, 6.5, 10.8, th.path, 0.02, cob); area(13.5, 9.2, 26, 10.8, th.path, 0.02, cob);
  const r = (i) => v.roofs[i % v.roofs.length];
  const SH = ['#3d6a4a', '#7a2f2a', '#2f4f7a'], o = (i) => ({ rnd, snow, shutter: SH[i % SH.length] });
  void r; void o;   // meydandaki küçük evler kaldırıldı; yerine iki han var
  // meydanın tam ortasında Türk bayrağı; meydan ve sokaklar süs ipleriyle süslü
  const SADE = NO_BUNTING;   // 1. köyde ağaç yok (9.423)
  if (!SADE) modelProp('xmas_tree', u(13.6), u(12.4), rnd, 0.6);   // meydandaki tek yılbaşı ağacı
  modelProp('kar_kizi', u(14.2), u(11.4), rnd, 3.9);   // ağacın yanında eşarplı kar kızı
  // meydan kalabalık olmasın: tek yılbaşı ağacı merkezde; kızak ve öbür çamlar köyün dış kısmında
  for (const [n, deg, rad, rot] of [['kizak', 215, 50, -0.5], ...(SADE ? [] : [['xmas_tree_dec', 100, 52, 0.3], ['xmas_tree_small', 305, 55, 1.2]])]) { const a = deg * Math.PI / 180; modelProp(n, 25 + Math.cos(a) * rad, 25 + Math.sin(a) * rad, rnd, rot); }
  // meydanın dört köşesinde altın parıltılı çağırıcı dikilitaşları
  for (const [x, z] of [[5.6, 5.6], [14.4, 5.6], [14.6, 14.8], [5.9, 14.6]]) modelProp('s_isik', u(x), u(z), rnd);
  const corners = [[6.7, 6.7], [13.3, 6.7], [13.3, 13.3], [6.7, 13.3]];
  corners.forEach(([x, z], i) => { const [x2, z2] = corners[(i + 1) % 4]; bunting(u(x), 4.1, u(z), u(x2), 4.1, u(z2), 0.8); });

  // ana sokaklar boyunca karşılıklı süs ipleri
  for (const t of [3.5, 16.5]) { bunting(u(9.0), 3.6, u(t), u(11.0), 3.6, u(t), 0.5); bunting(u(t), 3.6, u(9.0), u(t), 3.6, u(11.0), 0.5); }
  // sokak süsleri: fıçılar, sandıklar, araba, banklar
  for (const [x, z] of [[6.2, 5.6], [13.9, 11.6]]) barrel(u(x), u(z), snow);
  for (const [x, z, s2] of [[13.6, 6.0, 0.9]]) crate(u(x), u(z), s2, snow);

  // köy içi ağaçlar ve kar yığınları (meydanı boğmadan)
  // (köy içi ağaçlar kaldırıldı)
  if (snow) for (const [x, z, s2] of [[5.6, 6.2, 1.2], [14.6, 14.0, 1.0]]) snowpile(u(x), u(z), s2);
  obelisk(u(11.4), u(12.6));
  forge(10.2, 17.2);
  for (const [x, z] of [[6.7, 6.7], [13.3, 6.7], [6.7, 13.3], [13.3, 13.3]]) lantern(u(x), u(z));
  if (v.snowRoof) {
    // köy meydanında kardan adamlar ve kar yığınları, evlerin önünde odun yığını

  }
}

// ---------- obsidyen sur (def.sur): kullanıcının duvar parçası çember boyunca dizilir, dört kapının iki yanında rünlü sütun durur ----------
// Her çeyrek tek InstancedMesh: görünmeyen çeyrek çizilmez.
function buildSur(R) {
  const G = group, Q = Math.PI / 2, gate = 0.12, N = 7, H = 6.3, PH = 8.6;
  const tri = { wall: [], post: [] };
  for (let q = 0; q < 4; q++) {
    const a0 = q * Q + gate, a1 = (q + 1) * Q - gate, W = [];
    for (let i = 0; i < N; i++) {
      const b0 = a0 + (a1 - a0) * i / N, b1 = a0 + (a1 - a0) * (i + 1) / N;
      const x0 = VC + Math.cos(b0) * R, z0 = VC + Math.sin(b0) * R, x1 = VC + Math.cos(b1) * R, z1 = VC + Math.sin(b1) * R;
      const len = Math.hypot(x1 - x0, z1 - z0);
      W.push([(x0 + x1) / 2, (z0 + z1) / 2, -Math.atan2(z1 - z0, x1 - x0), len + 0.35]);
      const m = Math.ceil(len / 1.7); for (let k = 0; k < m; k++) { const t = (k + 0.5) / m; circles.push({ x: x0 + (x1 - x0) * t, z: z0 + (z1 - z0) * t, r: 1.5 }); }
    }
    tri.wall.push(W);
    tri.post.push([a0, a1].map((a) => [VC + Math.cos(a) * R, VC + Math.sin(a) * R, Math.PI / 2 - a]));
    for (const p of tri.post[q]) circles.push({ x: p[0], z: p[1], r: 2.3 });
  }
  const M4 = new THREE.Matrix4(), QT = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
  const lay = (file, rows, mk) => loadModel(`models/props/${file}.glb`).then((src) => {
    src.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(src), sz = bb.getSize(new THREE.Vector3());
    src.traverse((o) => {
      if (!o.isMesh) return;
      const base = new THREE.Matrix4().makeTranslation(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2).multiply(o.matrixWorld);
      for (const R_ of rows) {
        const im = new THREE.InstancedMesh(o.geometry, o.material, R_.length); im.userData.shared = true; im.castShadow = im.receiveShadow = true;
        R_.forEach((r, i) => im.setMatrixAt(i, M4.compose(new THREE.Vector3(r[0], -0.12, r[1]), QT.setFromAxisAngle(UP, r[2]), mk(r, sz)).multiply(base)));
        im.computeBoundingSphere(); G.add(im);
      }
    });
  }).catch((e) => console.warn('Sur yüklenemedi:', file, e));
  lay('obsidyen_sur', tri.wall, (r, s) => new THREE.Vector3(r[3] / s.x, H / s.y, H / s.y));
  lay('run_sutun', tri.post, (r, s) => new THREE.Vector3(PH / s.y, PH / s.y, PH / s.y));
}

// ---------- büyük köy: dış ev halkası ve dört kapılı ahşap çit (Metin2 köyleri gibi geniş) ----------
const VC = 25;   // köy merkezi
function buildOuterVillage(th, rnd, R, def = {}) {
  const v = th.village; ASIAN = !!v.asian;
  const roof = (i) => v.roofs[i % v.roofs.length];
  // dış halka evleri: yollara (doğu-batı, kuzey-güney) denk gelmeyen açılarda
  const ring = [[28, 36], [52, 40], [75, 44], [118, 38], [145, 42], [205, 40], [232, 44], [256, 38], [300, 42], [328, 38]];
  ring.forEach(([deg, rad], i) => {
    if (i !== 1 && i !== 6) return;   // küçük evlerin çoğu kaldırıldı; yalnız iki tane kalır
    const a = deg * Math.PI / 180, cx = VC + Math.cos(a) * rad, cz = VC + Math.sin(a) * rad;
    if (!def.noHouse) { modelProp('cin_salon', cx, cz, rnd, Math.atan2(VC - cx, VC - cz)); circles.push({ x: cx, z: cz, r: 3.6 }); return; }   // iki katlı taş-ahşap ev (balkonlu), kapısı meydana bakar
    const w = 2.6 + rnd() * 0.8, d = 2.0 + rnd() * 0.4;
    house(cx / S - w / 2, cz / S - d / 2, w, d, 1.2 + rnd() * 0.3, 1.0, roof(i), v.wall, { rnd, snow: !!v.snowRoof, shutter: ['#3d6a4a', '#7a2f2a', '#2f4f7a'][i % 3] });
    if (i % 2 === 0) barrel(cx + w * S * 0.5 + 1.2, cz + d * S * 0.5 + 1.5, !!v.snowRoof);
    if (i % 3 === 1) crate(cx - w * S * 0.5 - 1.0, cz + d * S * 0.5 + 1.2, 0.9, !!v.snowRoof);
  });
  // köy yapıları: kuzey-batıda mavi kubbeli köşk, kuzey yolunun iki yanında Mısır sütunları
  if (!def.noHouse) { modelProp('kosk_kubbe', 8, 9, rnd, 0.4); modelProp('misir_sutun', 21.6, 3, rnd, 0); modelProp('misir_sutun', 28.4, 3, rnd, 0); }
  // tarlalar ve çit içi süsler
  for (const [deg, rad] of [[10, 50], [170, 52], [260, 50], [350, 52]]) {
    const a = deg * Math.PI / 180;
  }
  for (const [deg, rad] of [[60, 28], [120, 30], [240, 28], [300, 30], [9, 33], [189, 33]]) {
    const a = deg * Math.PI / 180; lantern(VC + Math.cos(a) * rad, VC + Math.sin(a) * rad);
  }
  if (def.sur) return;   // taş surlu köy: buildSur
  // ahşap çit: dört yolda kapı boşluğu, kapılarda kule
  const n = 64, gate = 0.12, wood = '#6b4a2e', dark = '#4a3220';
  const gates = [0, Math.PI / 2, Math.PI, Math.PI * 1.5];
  const nearGate = (a) => gates.some((g) => Math.abs(Math.atan2(Math.sin(a - g), Math.cos(a - g))) < gate);
  for (let i = 0; i < n; i++) {
    const a0 = i / n * Math.PI * 2, a1 = (i + 1) / n * Math.PI * 2, am = (a0 + a1) / 2;
    if (nearGate(am)) continue;
    const x0 = VC + Math.cos(a0) * R, z0 = VC + Math.sin(a0) * R, x1 = VC + Math.cos(a1) * R, z1 = VC + Math.sin(a1) * R;
    const len = Math.hypot(x1 - x0, z1 - z0) + 0.2;
    const seg = tbox(len, 2.6, 0.45, texMat(woodTex(i % 2 ? wood : dark, 6)), (x0 + x1) / 2, 1.3, (z0 + z1) / 2);
    seg.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
    const post = add(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 3.4, 6), mat(dark)), x0, 1.7, z0);
    if (th.snow) { const cap = box(len, 0.18, 0.6, '#f4f8fb', (x0 + x1) / 2, 2.68, (z0 + z1) / 2, false); cap.rotation.y = seg.rotation.y; }
    for (let k = 0; k <= 3; k++) { const t = k / 3; circles.push({ x: x0 + (x1 - x0) * t, z: z0 + (z1 - z0) * t, r: 0.9 }); }
    void post;
  }
  ASIAN = !!v.asian;
  if (ASIAN) for (const g of gates) {
    // paifang kapısı: iki kırmızı sütun kulesi, üstte kıvrık çatılı levha ve köy adı
    const pts = [-1, 1].map((sg) => { const a = g + sg * gate; return [VC + Math.cos(a) * R, VC + Math.sin(a) * R]; });
    const [mx, mz] = [(pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2], rot = -Math.atan2(pts[1][1] - pts[0][1], pts[1][0] - pts[0][0]);
    const gw = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]);
    const rmat = texMat(roofTex(v.roofs[0], !!v.snowRoof)); rmat.side = THREE.DoubleSide;
    for (const [tx, tz] of pts) {
      tbox(3.0, 1.0, 3.0, texMat(stoneTex('#8a857c')), tx, 0.5, tz);
      for (const dx of [-0.8, 0.8]) for (const dz of [-0.8, 0.8]) add(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 6.2, 8), mat(RED)), tx + dx, 4.1, tz + dz);
      tbox(2.4, 0.5, 2.4, texMat(woodTex(RED2, 2)), tx, 7.1, tz);
      const rf = curvedRoof(5.2, 4.8, 1.9, 1.4, 0.8, rmat); rf.position.set(tx, 7.35, tz); rf.castShadow = true; group.add(rf);
      add(new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.9, 6), mat(GOLD)), tx, 9.7, tz, false);
      circles.push({ x: tx, z: tz, r: 1.9 });
    }
    const beam = tbox(gw, 0.7, 0.7, texMat(woodTex(RED, 2)), mx, 6.4, mz); beam.rotation.y = rot;
    const sign = new THREE.Mesh(new THREE.BoxGeometry(Math.min(gw * 0.5, 7), 1.5, 0.2), new THREE.MeshLambertMaterial({ map: signTex('ATABİS KÖYÜ', '#6e1c14', '#ffd977') }));
    if (def.id !== 0) add(sign, mx, 7.3, mz, false).rotation.y = rot;   // 1. köyde kapı yazısı yok

  }
  else for (const g of gates) for (const s of [-1, 1]) {
    const a = g + s * gate;
    const tx = VC + Math.cos(a) * R, tz = VC + Math.sin(a) * R;
    tbox(2.6, 2.4, 2.6, texMat(stoneTex('#8a857c')), tx, 1.2, tz);
    tbox(2.2, 3.8, 2.2, texMat(woodTex(dark, 4)), tx, 4.3, tz);
    for (const sg of [1, -1]) { const sl = tbox(3.0, 0.16, 1.9, texMat(roofTex(v.roofs[0], !!v.snowRoof)), tx, 6.75, tz + sg * 0.7); sl.rotation.x = sg * 0.75; }
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.2, 6), mat('#c9ccd2')), tx, 7.8, tz, false);

    circles.push({ x: tx, z: tz, r: 1.6 });
  }
}


// ---------- ZİNDAN: kapalı taş avlu — tuğla duvarlar, meşaleli payandalar, sütun sıraları, hücreler, kemikler, ağlar ve boss sunağı ----------
function brickTex(base) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  if (g && g.fillRect) {
    g.fillStyle = '#17120e'; g.fillRect(0, 0, 256, 256);
    const col = new THREE.Color(base);
    for (let r = 0; r < 8; r++) for (let i = -1; i < 4; i++) {
      const o = r % 2 ? 32 : 0, v = (Math.random() - 0.5) * 0.12, cc = col.clone().offsetHSL(0, 0, v);
      g.fillStyle = '#' + cc.getHexString(); g.fillRect(o + i * 64 + 2, r * 32 + 2, 60, 28);
      g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(o + i * 64 + 2, r * 32 + 22, 60, 8);
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(10, 1.4); return t;
}
function runeDecal(color) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  if (g && g.fillRect) {
    g.strokeStyle = color; g.lineWidth = 5; g.beginPath(); g.arc(128, 128, 118, 0, 6.283); g.stroke(); g.lineWidth = 3; g.beginPath(); g.arc(128, 128, 92, 0, 6.283); g.stroke();
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; g.beginPath(); g.moveTo(128 + Math.cos(a) * 92, 128 + Math.sin(a) * 92); g.lineTo(128 + Math.cos(a + 2.09) * 92, 128 + Math.sin(a + 2.09) * 92); g.stroke(); }
    g.lineWidth = 2; for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; g.beginPath(); g.moveTo(128 + Math.cos(a) * 102, 128 + Math.sin(a) * 102); g.lineTo(128 + Math.cos(a) * 112, 128 + Math.sin(a) * 112); g.stroke(); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function buildDungeon(th, rnd, def) {
  const [b0, b1] = def.bounds, W = b1 - b0, cx = (b0 + b1) / 2, H = 9;
  const stone = texMat(stoneTex('#7a736a')), wall = texMat(brickTex('#6a5a4c')), dark = mat('#2a2420'), iron = new THREE.MeshStandardMaterial({ color: '#3a3d42', metalness: 0.8, roughness: 0.45 });
  const boneM = mat('#cfc6ad');
  plane(b0, b0, b1, b1, '#7a736a', 0.03, stone);
  // dış duvarlar
  const wl = (w, d, x, z) => { tbox(w, H, d, wall, x, H / 2, z); colliders.push({ x0: x - w / 2, z0: z - d / 2, x1: x + w / 2, z1: z + d / 2 }); };
  wl(W + 4, 2, cx, b0 - 1); wl(W + 4, 2, cx, b1 + 1); wl(2, W + 4, b0 - 1, cx); wl(2, W + 4, b1 + 1, cx);
  // payandalar + meşaleler (duvar boyunca her 10 birimde); sadece birkaçında gerçek ışık
  let lights = 0;
  const torch = (x, y, z, real) => {
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.7, 6), iron), x, y, z, false);
    add(new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.6, 7), glowMat('#ff8a2a', 1)), x, y + 0.6, z, false);
    if (real && lights < 14) { lights++; const l = new THREE.PointLight('#ff9a4a', 22, 30, 1.5); l.position.set(x, y + 0.9, z); group.add(l); }
  };
  for (let k = 0; k <= 8; k++) {
    const p = b0 + k * (W / 8);
    for (const [x, z, tx, tz] of [[p, b0 + 0.6, p, b0 + 1.4], [p, b1 - 0.6, p, b1 - 1.4], [b0 + 0.6, p, b0 + 1.4, p], [b1 - 0.6, p, b1 - 1.4, p]]) {
      tbox(1.4, H, 1.4, texMat(stoneTex('#3f3a35')), x, H / 2, z);
      tbox(1.8, 0.5, 1.8, dark, x, H - 0.25, z);
      torch(tx, 3.6, tz, k % 2 === 1);
    }
  }
  // sütun sıraları: orta yolu açık bırakır (savaş alanı serbest)
  for (const x of [b0 + 14, b1 - 14]) for (let z = 4; z <= 40; z += 9) {
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.0, H, 10), texMat(stoneTex('#5a544c'))), x, H / 2, z);
    add(new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.5, 10), dark), x, 0.25, z, false);
    add(new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.0, 0.6, 10), dark), x, H - 0.3, z, false);
    circles.push({ x, z, r: 1.1 });
  }
  // batı duvarı: demir parmaklıklı hücreler, içlerinde kemikler
  for (let z = 8; z <= 36; z += 14) {
    for (let i = -3; i <= 3; i++) add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.6, 5), iron), b0 + 6, 2.3, z + i * 0.9, false);
    tbox(0.2, 0.2, 6.6, iron, b0 + 6, 4.6, z, false); tbox(0.2, 0.2, 6.6, iron, b0 + 6, 0.2, z, false);
    colliders.push({ x0: b0 + 5.8, z0: z - 3.4, x1: b0 + 6.2, z1: z + 3.4 });
    for (let k = 0; k < 7; k++) { const b = box(rnd(0.4, 0.9), 0.1, 0.12, '#cfc6ad', b0 + rnd(1.5, 4.5), 0.1, z + rnd(-2.5, 2.5), false); b.rotation.y = rnd(0, 6.28); }
    add(new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), boneM), b0 + 3, 0.28, z + rnd(-1, 1), false);
  }
  // doğu duvarı: fıçılar, sandıklar, silah rafları
  for (let z = 6; z <= 40; z += 8) {
    if (rnd(0, 1) < 0.6) barrel(b1 - 2, z, false); else crate(b1 - 2.2, z, 1.1, false);
    if (rnd(0, 1) < 0.5) barrel(b1 - 3.4, z + 1.5, false);
  }
  for (let z = 10; z <= 34; z += 12) { tbox(0.5, 3, 5, texMat(woodTex('#5a3d24', 3)), b1 - 1.4, 2.0, z); for (let i = -2; i <= 2; i++) box(0.08, 2.4, 0.08, '#8a8f99', b1 - 1.7, 2.2, z + i * 0.9, false); }
  // asılı zincirler
  for (let i = 0; i < 14; i++) { const x = b0 + 6 + rnd(0, W - 12), z = b0 + 3 + rnd(0, W - 6); if (Math.abs(x - cx) < 5 && z > 38) continue; add(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, rnd(2, 4), 4), iron), x, H - 1.5, z, false); }
  // kemik ve kafatası yığınları (yürüyüşü engellemez)
  for (let i = 0; i < 70; i++) {
    const x = rnd(b0 + 2, b1 - 2), z = rnd(b0 + 2, b1 - 2);
    if (Math.hypot(x - def.spawn[0], z - def.spawn[1]) < 5) continue;
    if (rnd(0, 1) < 0.35) add(new THREE.Mesh(new THREE.SphereGeometry(0.22, 7, 6), boneM), x, 0.22, z, false);
    else { const b = box(rnd(0.4, 0.8), 0.08, 0.1, '#cfc6ad', x, 0.07, z, false); b.rotation.y = rnd(0, 6.28); }
  }
  // örümcek ağları: köşelerde yarı saydam üçgenler
  const webM = new THREE.MeshBasicMaterial({ color: '#e8e8f0', transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false });
  for (const [x, z, a] of [[b0 + 0.3, b0 + 0.3, 0], [b1 - 0.3, b0 + 0.3, 1], [b0 + 0.3, b1 - 0.3, 3], [b1 - 0.3, b1 - 0.3, 2]]) {
    const tri = new THREE.Mesh(new THREE.CircleGeometry(4.6, 3), webM); tri.position.set(x, H - 3, z); tri.rotation.set(0.3, a * Math.PI / 2 + Math.PI / 4, 0.1); group.add(tri);
  }
  // boss sunağı: mor rünlü çember, dört mangal
  const bx = cx, bz = 44;
  const decal = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), new THREE.MeshBasicMaterial({ map: runeDecal('#c03aff'), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
  decal.rotation.x = -Math.PI / 2; add(decal, bx, 0.06, bz, false);
  for (const [dx, dz] of [[-10, -9], [10, -9], [-10, 9], [10, 9]]) {
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 1.6, 8), iron), bx + dx, 0.8, bz + dz);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.4, 0.5, 10), iron), bx + dx, 1.8, bz + dz, false);
    add(new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.2, 8), glowMat('#b45aff', 1)), bx + dx, 2.5, bz + dz, false);
    circles.push({ x: bx + dx, z: bz + dz, r: 0.7 });
    if (lights < 12) { lights++; const l = new THREE.PointLight('#a040ff', 10, 18, 1.8); l.position.set(bx + dx, 3, bz + dz); group.add(l); }
  }
  // giriş kapısı (güney): demir kapı kemeri
  for (const dx of [-3.5, 3.5]) { tbox(1.2, 7, 1.2, wall, def.spawn[0] + dx, 3.5, b0 + 1.2); }
  tbox(9, 1.2, 1.2, wall, def.spawn[0], 7, b0 + 1.2);
}

// ---------- Pazar Yeri: köyün batısında ayrı, taş döşeli meydan; oyuncu tezgâhları sadece buradaki yuvalara kurulur ----------
function signTex(text, bg = '#3a2414', fg = '#ffd977') {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
  if (g && g.fillRect) {
    g.fillStyle = bg; g.fillRect(0, 0, 512, 128); g.strokeStyle = '#c9a14a'; g.lineWidth = 8; g.strokeRect(6, 6, 500, 116);
    g.fillStyle = fg; g.font = 'bold 64px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 68);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function fountain(X, Z, snow) {
  const stoneM = texMat(stoneTex('#9a958b'));
  add(new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.5, 0.9, 20), stoneM), X, 0.45, Z);
  add(new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.8, 0.1, 20), new THREE.MeshStandardMaterial({ color: snow ? '#7fb3d0' : '#3d86b0', roughness: 0.1, metalness: 0.3 })), X, 0.86, Z, false);
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, 2.6, 10), stoneM), X, 1.8, Z);
  add(new THREE.Mesh(new THREE.CylinderGeometry(1.4, 0.7, 0.5, 14), stoneM), X, 3.0, Z);
  add(new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), glowMat('#9fd8ff', 1)), X, 3.55, Z, false);
  const pl = new THREE.PointLight('#9fd8ff', 3.5, 11, 1.8); pl.position.set(X, 3.8, Z); group.add(pl);
  circles.push({ x: X, z: Z, r: 3.6 });
}
function buildMarket(th, rnd, MK, noPool) {
  if (noPool) return;   // 1. köyde pazar alanı (taş zemin, tezgâh yuvaları, bordür) yok
  const snow = !!th.snow, X = MK.x, Z = MK.z, h = MK.r + 1;
  const cob = texMat(cobbleTex('#9a948a', snow));
  plane(X - h, Z - h, X + h, Z + h, '#9a948a', 0.03, cob);
  // süslü iç halka: koyu taş çerçeve ve altın şerit
  const ring = new THREE.Mesh(new THREE.RingGeometry(4.3, 4.6, 40), mat('#c9a14a')); ring.rotation.x = -Math.PI / 2; add(ring, X, 0.05, Z, false);
  if (!noPool) fountain(X, Z, snow);   // 1. köyde havuz yok
  // kenar bordürü: doğu ve kuzey yönünde girişler
  const curb = (x0, z0, x1, z1) => { const w = Math.abs(x1 - x0) || 0.6, d = Math.abs(z1 - z0) || 0.6; tbox(w, 0.5, d, texMat(stoneTex('#7d7970')), (x0 + x1) / 2, 0.25, (z0 + z1) / 2); };
  curb(X - h, Z - h, X + h, Z - h + 0.6); curb(X - h, Z + h - 0.6, X + h, Z + h);
  curb(X - h, Z - h, X - h + 0.6, Z + h);
  curb(X + h - 0.6, Z - h, X + h, Z - 2.6); curb(X + h - 0.6, Z + 2.6, X + h, Z + h);
  colliders.push({ x0: X - h, z0: Z - h, x1: X + h, z1: Z - h + 0.7 }, { x0: X - h, z0: Z + h - 0.7, x1: X + h, z1: Z + h }, { x0: X - h, z0: Z - h, x1: X - h + 0.7, z1: Z + h },
    { x0: X + h - 0.7, z0: Z - h, x1: X + h, z1: Z - 2.6 }, { x0: X + h - 0.7, z0: Z + 2.6, x1: X + h, z1: Z + h });
  // tezgâh yuvaları: kuzey ve güney sıra; altın çerçeveli koyu taş zemin, arkada direk ve fener
  const lamps = [];
  for (const [sx, sz] of MK.slots) {
    plane(sx - 1.5, sz - 1.2, sx + 1.5, sz + 1.2, '#4a443c', 0.045);
    for (const [bx, bz, bw, bd] of [[0, -1.2, 3, 0.12], [0, 1.2, 3, 0.12], [-1.5, 0, 0.12, 2.4], [1.5, 0, 0.12, 2.4]]) box(bw, 0.06, bd, '#c9a14a', sx + bx, 0.07, sz + bz, false);
  }
  for (const rowZ of [Z - 7 - 2.4, Z + 7 + 2.4]) {
    const dir = rowZ < Z ? 1 : -1;
    for (let k = 0; k <= 6; k++) {
      const px = X - 9 + k * 3;
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 3.6, 8), mat('#5a3d24')), px, 1.8, rowZ);
      add(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.55, 0.42), glowMat('#ff8a3c', 1)), px, 3.4, rowZ + dir * 0.3, false);
      lamps.push([px, rowZ]);
      circles.push({ x: px, z: rowZ, r: 0.3 });
    }
    // sırt çit ve renkli sancaklar
    tbox(18, 1.2, 0.3, texMat(woodTex('#6b4a2e', 6)), X, 0.6, rowZ - dir * 0.6);
    colliders.push({ x0: X - 9.2, z0: rowZ - dir * 0.6 - 0.2, x1: X + 9.2, z1: rowZ - dir * 0.6 + 0.2 });
    for (let k = 0; k < 6; k++) { const bn = box(1.4, 2.2, 0.06, ['#b2312a', '#2a5a9a', '#c9a14a'][k % 3], X - 7.5 + k * 3, 2.6, rowZ - dir * 0.9, false); bn.rotation.y = 0; }
  }
  for (const rowZ of [Z - 9.4, Z + 9.4]) bunting(X - 9, 3.8, rowZ, X + 9, 3.8, rowZ, 0.7);
  for (const pz of [Z - 9.4, Z + 9.4]) for (const px of [X - 9, X + 9]) void pz, px;
  // doğu giriş kapısı: iki kalın direk, kiriş ve "PAZAR YERİ" tabelası
  const gx = X + h + 0.4;
  for (const dz of [-3.4, 3.4]) { add(new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 6.2, 10), mat('#a8322a')), gx, 3.1, Z + dz); circles.push({ x: gx, z: Z + dz, r: 0.6 }); }
  tbox(0.8, 0.5, 8.6, mat('#3a2a22'), gx, 6.2, Z);
  tbox(0.8, 0.35, 7.2, mat('#a8322a'), gx, 5.5, Z);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.3), new THREE.MeshBasicMaterial({ map: signTex('PAZAR YERİ'), side: THREE.DoubleSide }));
  add(sign, gx, 4.6, Z, false); sign.rotation.y = Math.PI / 2;
  for (const dz of [-2.4, 2.4]) add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.65, 0.5), glowMat('#ffb347', 1)), gx, 4.9, Z + dz, false);
  // köşe ağaçları, bankler, fıçı ve sandıklar
  bench(X - 3.2, Z - 3.6, 0, snow); bench(X + 3.2, Z + 3.6, Math.PI, snow); bench(X - 3.6, Z + 3.2, Math.PI / 2, snow); bench(X + 3.6, Z - 3.2, -Math.PI / 2, snow);
  barrel(X - h + 1.6, Z - 1.4, snow); barrel(X - h + 2.1, Z - 0.7, snow); crate(X - h + 1.7, Z + 1.6, 0.9, snow);
  if (snow) for (const [dx, dz, s2] of [[-h + 0.2, -3, 1.2], [3, -h + 0.5, 1.0], [-6, h - 0.6, 1.1]]) snowpile(X + dx, Z + dz, s2);
}
// ---------- tapınak köşesi: kuzey-batıda üç katlı pagoda, torii kapısı, taş fenerler ----------
function buildShrine(th, rnd, SX, SZ) {
  const snow = !!th.snow, stoneM = texMat(stoneTex('#8d8a82')), wood = mat('#a8322a'), dark = mat('#3a2a22');
  const roofM = texMat(roofTex('#2f3a4a', snow));
  tbox(10, 0.5, 10, stoneM, SX, 0.25, SZ); tbox(8.4, 0.4, 8.4, stoneM, SX, 0.7, SZ);
  let y = 0.9, w = 5.6;
  for (let i = 0; i < 3; i++) {
    tbox(w, 3.0, w, wood, SX, y + 1.5, SZ);
    for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) tbox(0.35, 3.0, 0.35, dark, SX + dx * w / 2, y + 1.5, SZ + dz * w / 2, false);
    tbox(w + 0.2, 0.28, w + 0.2, dark, SX, y + 3.0, SZ, false);
    for (const sg of [-1, 1]) { const win = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.4), new THREE.MeshBasicMaterial({ color: '#ffb35a' })); add(win, SX, y + 1.6, SZ + sg * (w / 2 + 0.02), false); win.rotation.y = sg > 0 ? 0 : Math.PI; }
    const roof = add(new THREE.Mesh(new THREE.ConeGeometry(w * 0.95, 1.7, 4), roofM), SX, y + 3.0 + 0.85 + 0.15, SZ); roof.rotation.y = Math.PI / 4;
    if (snow) { const sc = add(new THREE.Mesh(new THREE.ConeGeometry(w * 0.7, 0.5, 4), mat('#f4f8fb')), SX, y + 3.0 + 1.6, SZ, false); sc.rotation.y = Math.PI / 4; }
    y += 3.7; w *= 0.78;
  }
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, 3.2, 8), mat('#c9a14a')), SX, y + 1.2, SZ);
  colliders.push({ x0: SX - 5, z0: SZ - 5, x1: SX + 5, z1: SZ + 5 });
  // güneydeki torii (taş yola bakar)
  const tz = SZ + 9;
  for (const dx of [-3, 3]) { add(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.38, 5.4, 10), wood), SX + dx, 2.7, tz); circles.push({ x: SX + dx, z: tz, r: 0.5 }); }
  tbox(8.4, 0.5, 0.7, dark, SX, 5.5, tz); tbox(7.0, 0.32, 0.5, wood, SX, 4.5, tz);
  plane(SX - 1.4, SZ + 5, SX + 1.4, tz + 5, '#8a867c', 0.04, texMat(cobbleTex('#9a948a', snow)));
  for (const dx of [-2.4, 2.4]) for (const dz of [2, 6.5]) { lantern(SX + dx, SZ + 5 + dz); }
}
// ---------- ana yollar boyunca fener direkleri ----------
const inKeep = (def, x, z) => !!def.keepOut && def.keepOut.some(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1);
function lampRoads(R, skip) {
  for (let r = 24; r < R - 4; r += 11) {
    for (const [dx, dz, sd] of [[1, 0, 1], [-1, 0, -1], [0, 1, 1], [0, -1, -1]]) {
      const x = VC + dx * r + (dz ? 3.3 * sd : 0), z = VC + dz * r + (dx ? 3.3 * sd : 0);
      if (skip(x, z)) continue;
      lantern(x, z);
    }
  }
}
// köprülü nehir (kışın buzlu): köprü ana yolun üstünde
function buildRiver(rv, th, bmin, bmax) {
  const x0 = rv.x - rv.w / 2, x1 = rv.x + rv.w / 2, [b0, b1] = rv.bridge;
  const len = bmax - bmin + 40;
  const water = new THREE.Mesh(new THREE.PlaneGeometry(rv.w, len), waterMat(th.snow ? '#3f6f8f' : '#1f5878', [rv.w / 4, len / 8], [0, 0.05]));
  water.rotation.x = -Math.PI / 2; water.position.set(rv.x, 0.04, (bmin + bmax) / 2); group.add(water);
  // kıyılar
  for (const x of [x0 - 0.6, x1 + 0.6]) box(1.4, 0.5, len, th.snow ? '#dfe8ee' : '#7a6a52', x, 0.22, (bmin + bmax) / 2, false);
  // buz parçaları
  if (th.snow) for (let i = 0; i < 40; i++) {
    const z = bmin + Math.random() * (bmax - bmin);
    if (z > b0 - 3 && z < b1 + 3) continue;
    const ice = box(1 + Math.random() * 2, 0.12, 0.8 + Math.random() * 1.5, '#e8f4ff', rv.x + (Math.random() - 0.5) * (rv.w - 3), 0.08, z, false);
    ice.rotation.y = Math.random() * 3;
  }
  // köprü: tahta döşeme, korkuluk, direkler
  const deckW = b1 - b0, deckL = rv.w + 4;
  box(deckL, 0.4, deckW, '#7a5634', rv.x, 0.45, (b0 + b1) / 2);
  for (let k = 0; k < 8; k++) box(0.15, 0.06, deckW - 0.2, '#5a3d24', rv.x - deckL / 2 + 0.8 + k * (deckL - 1.6) / 7, 0.68, (b0 + b1) / 2, false);
  for (const z of [b0 + 0.3, b1 - 0.3]) {
    box(deckL, 0.18, 0.18, '#5a3d24', rv.x, 1.5, z);
    for (let k = 0; k <= 4; k++) box(0.25, 1.3, 0.25, '#4a3220', rv.x - deckL / 2 + k * deckL / 4, 0.95, z);
  }
  // suya girilmez (köprü hariç)
  colliders.push({ x0, z0: bmin - 30, x1, z1: b0 });
  colliders.push({ x0, z0: b1, x1, z1: bmax + 30 });
}

// ---------- doğa ----------
const rh = (x, z, k) => { const v = Math.sin(x * 127.1 + z * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); };
// organik yaprak topağı: vertex gürültüsüyle bozulmuş, alttan üste açılan renk geçişli (tek ortak materyal)
const leafMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
function leafGeo(r, seed, cLow, cHigh) {
  const g = new THREE.IcosahedronGeometry(r, 1), P = g.attributes.position, col = new Float32Array(P.count * 3), t = new THREE.Color();
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    const n = 1 + 0.2 * Math.sin(x * 3.1 + seed) * Math.cos(z * 2.7 + seed * 1.7) + 0.12 * Math.sin(y * 4.3 + seed * 2.3);
    P.setXYZ(i, x * n, y * n * 0.92, z * n);
    const h = Math.min(1, Math.max(0, (y / r + 1) / 2)), v = 0.9 + 0.2 * Math.sin(x * 5 + z * 4 + seed);
    t.copy(cLow).lerp(cHigh, h).multiplyScalar(v);
    col[i * 3] = t.r; col[i * 3 + 1] = t.g; col[i * 3 + 2] = t.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  return g;
}
function coneLeafGeo(r, h, seed, cLow, cHigh) {
  const g = new THREE.ConeGeometry(r, h, 9, 2), P = g.attributes.position, col = new Float32Array(P.count * 3), t = new THREE.Color();
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = Math.atan2(z, x), edge = y < -h * 0.2;
    const k = edge ? 1 + 0.16 * Math.sin(a * 9 + seed) + 0.08 * Math.sin(a * 5 + seed * 2) : 1;
    P.setXYZ(i, x * k, y + (edge ? -0.12 * Math.abs(Math.sin(a * 9 + seed)) : 0), z * k);
    const hh = (y / h + 0.5), v = 0.92 + 0.16 * Math.sin(a * 3 + seed);
    t.copy(cLow).lerp(cHigh, hh).multiplyScalar(v);
    col[i * 3] = t.r; col[i * 3 + 1] = t.g; col[i * 3 + 2] = t.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  return g;
}
function tree(X, Z, c1 = '#2f5a2a', c2 = '#3f7535') {
  const sc = 0.8 + rh(X, Z, 1) * 0.7, lean = (rh(X, Z, 2) - 0.5) * 0.12;
  const hue = 0.9 + rh(X, Z, 3) * 0.25;
  const A = new THREE.Color(c1).multiplyScalar(hue), B = new THREE.Color(c2).multiplyScalar(hue * 1.05);
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.42, 3.0, 7), mat('#5a3d24')); trunk.position.y = 1.5; trunk.castShadow = true; g.add(trunk);
  for (const [dx, dy, dz, r, c] of [[0, 3.6, 0, 1.9, A], [-0.9, 3.2, 0.5, 1.3, A], [0.9, 3.4, -0.4, 1.4, B], [0.1, 4.7, 0.2, 1.4, B], [-0.3, 4.1, -1.0, 1.1, A]]) {
    const lo = c.clone().multiplyScalar(0.62), hi = c.clone().multiplyScalar(1.28).lerp(new THREE.Color('#d8e890'), 0.1);
    const m = new THREE.Mesh(leafGeo(r, X * 0.7 + Z * 0.3 + dy, lo, hi), leafMat);
    m.position.set(dx, dy, dz); m.castShadow = true; g.add(m);
    sways.push({ m, ph: X * 0.37 + Z * 0.21 + dy, sp: 0.9 + dy * 0.05, a: 0.02, rz0: 0, rx0: 0 });
  }
  g.scale.setScalar(sc); g.rotation.set(lean, rh(X, Z, 4) * 6.28, lean);
  add(g, X, 0, Z, false);
  circles.push({ x: X, z: Z, r: 0.9 * sc });
}
function pine(X, Z, color = '#264b2a', snow = false) {
  const sc = 0.75 + rh(X, Z, 5) * 0.9, hue = 0.88 + rh(X, Z, 6) * 0.3;
  const C = new THREE.Color(color).multiplyScalar(hue), cc = '#' + C.getHexString();
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.34, 2.2, 6), mat('#4e3520')); trunk.position.y = 1.1; trunk.castShadow = true; g.add(trunk);
  [[2.1, 1.2, 2.0], [1.8, 2.3, 1.9], [1.5, 3.4, 1.8], [1.15, 4.4, 1.7], [0.8, 5.3, 1.6]].forEach(([r, y, h], i) => {
    const cone = new THREE.Mesh(coneLeafGeo(r, h, X * 0.5 + Z * 0.2 + y, C.clone().multiplyScalar(0.6), C.clone().multiplyScalar(1.25)), leafMat); cone.position.y = y + h / 2 - 0.2; cone.castShadow = true; g.add(cone);
    sways.push({ m: cone, ph: X * 0.31 + Z * 0.17 + y * 0.4, sp: 0.8 + y * 0.1, a: 0.01 + y * 0.006, rz0: 0, rx0: 0 });
    if (snow) { const sn = new THREE.Mesh(new THREE.ConeGeometry(r * 0.62, h * 0.5, 8), mat('#f4f8fb')); sn.position.y = y + h * 0.75 - 0.2; g.add(sn); }
  });
  g.scale.setScalar(sc); g.rotation.y = rh(X, Z, 7) * 6.28;
  add(g, X, 0, Z, false);
  circles.push({ x: X, z: Z, r: 0.8 * sc });
}
function deadTree(X, Z, color = '#4a3a2a') {
  box(0.45, 3.4, 0.45, color, X, 1.7, Z);
  const b1 = box(0.25, 1.6, 0.25, color, X + 0.5, 3, Z); b1.rotation.z = -0.7;
  const b2 = box(0.22, 1.3, 0.22, color, X - 0.45, 2.5, Z + 0.2); b2.rotation.z = 0.8;
  circles.push({ x: X, z: Z, r: 0.6 });
}
// taş: kullanıcının Rock modeli (rock1.glb, ~500 üçgen), renge göre gruplanıp tek çizimde basılır (InstancedMesh)
let rockGeoP = null;
const rockQ = [];
function rockGeom() {
  if (!rockGeoP) rockGeoP = loadModel('models/props/rock1.glb').then((src) => { let g = null; src.traverse((o) => { if (o.isMesh && !g) g = o.geometry; }); return g; }).catch(() => null);
  return rockGeoP;
}
const hash2 = (x, z, k) => { const v = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453; return v - Math.floor(v); };
let rockMat = null;
function flushRocks() {
  const list = rockQ.splice(0);
  if (!list.length) return;
  rockGeom().then((geo) => {
    if (!geo) return;
    if (!rockMat) rockMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95, metalness: 0, side: THREE.DoubleSide });
    const buckets = new Map();
    for (const r of list) { const k = r.g.id + r.color; if (!buckets.has(k)) buckets.set(k, []); buckets.get(k).push(r); }
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), col = new THREE.Color();
    for (const arr of buckets.values()) {
      const im = new THREE.InstancedMesh(geo, rockMat, arr.length);
      arr.forEach((r, i) => {
        const wide = 0.9 + hash2(r.X, r.Z, 1) * 0.5, tall = 0.75 + hash2(r.X, r.Z, 2) * 0.55;
        e.set((hash2(r.X, r.Z, 3) - 0.5) * 0.25, hash2(r.X, r.Z, 4) * 6.283, (hash2(r.X, r.Z, 5) - 0.5) * 0.25);
        q.setFromEuler(e); sc.set(r.s * wide, r.s * tall * 1.1, r.s * wide); ps.set(r.X, -0.12 * r.s, r.Z);
        m4.compose(ps, q, sc); im.setMatrixAt(i, m4);
        col.set(r.color).multiplyScalar(0.85 + hash2(r.X, r.Z, 6) * 0.3); im.setColorAt(i, col);
      });
      im.castShadow = true; im.receiveShadow = true; im.userData.shared = true; im.frustumCulled = false;
      arr[0].g.add(im);
    }
  });
}
function rock(X, Z, s, color) {
  rockQ.push({ g: group, X, Z, s: s * 1.05, color });
  if (rockQ.length === 1) queueMicrotask(flushRocks);
  if (s > 0.9) circles.push({ x: X, z: Z, r: s * 0.9 });
}
function cactus(X, Z) {
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 3, 7), mat('#4f8a3a')), X, 1.5, Z);
  const a = add(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.2, 6), mat('#4f8a3a')), X + 0.55, 2, Z); a.rotation.z = 0.2;
  circles.push({ x: X, z: Z, r: 0.6 });
}
function palm(X, Z) {
  const t = add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 4.5, 6), mat('#8a6440')), X, 2.25, Z); t.rotation.z = 0.08;
  for (let i = 0; i < 6; i++) {
    const l = add(new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 0.5), mat('#4f8a3a')), X + Math.cos(i) * 0.9, 4.4, Z + Math.sin(i) * 0.9);
    l.rotation.y = -i; l.rotation.z = -0.35;
  }
  circles.push({ x: X, z: Z, r: 0.5 });
}
function crystal(X, Z, color, s = 1) {
  for (let i = 0; i < 3; i++) {
    const c = add(new THREE.Mesh(new THREE.OctahedronGeometry(0.5 * s, 0), glowMat(color, 0.5)), X + (i - 1) * 0.5 * s, 0.9 * s, Z + (i % 2) * 0.4 * s);
    c.scale.y = 2.2 - i * 0.4; c.rotation.z = (i - 1) * 0.3;
    pulse(c.material, 0.55, 0.25, 1.7);
  }
  circles.push({ x: X, z: Z, r: 0.9 * s });
}
// gerçekçi su: koyu derin renk, yumuşak yansıma çizgileri, akan dalga dokusu
const waters = []; let rippleTex = null;
function ripples() {
  if (rippleTex) return rippleTex;
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#808080'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 90; i++) {
    const px = Math.random() * 256, py = Math.random() * 256, w = 20 + Math.random() * 50, l = Math.random() > 0.5;
    for (const o of [-256, 0, 256]) { x.strokeStyle = l ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.16)'; x.lineWidth = 1.5 + Math.random() * 2; x.beginPath(); x.moveTo(px + o, py); x.quadraticCurveTo(px + o + w / 2, py - 5, px + o + w, py); x.stroke(); }
  }
  rippleTex = new THREE.CanvasTexture(c); rippleTex.wrapS = rippleTex.wrapT = THREE.RepeatWrapping; rippleTex.colorSpace = THREE.NoColorSpace;
  return rippleTex;
}
function waterMat(color, rep, flow = [0.02, 0.012]) {
  const t = ripples().clone(); t.needsUpdate = true; t.repeat.set(rep[0], rep[1]);
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.12, metalness: 0.35, transparent: true, opacity: 0.9, bumpMap: t, bumpScale: 0.6, emissive: color, emissiveIntensity: 0.12 });
  waters.push({ t, flow });
  return m;
}
// dalgalı göl: kıyısı girintili çıkıntılı kutupsal ızgara; su yüzeyi köşe gölgelendiricisinde dalgalanır
const waveU = { value: 0 };
const shoreF = (a) => 1 + 0.045 * Math.sin(3 * a + 1.3) + 0.03 * Math.sin(5 * a + 0.4) + 0.02 * Math.sin(9 * a + 2.2);
function blobGeo(R, rings, segs, grow = 1) {
  const pos = [], uv = [], edge = [], idx = [];
  pos.push(0, 0, 0); uv.push(0.5, 0.5); edge.push(0);
  for (let r = 1; r <= rings; r++) for (let i = 0; i <= segs; i++) {
    const a = i / segs * Math.PI * 2, k = r / rings, rr = R * k * (1 + (shoreF(a) - 1) * k) * grow;
    pos.push(Math.cos(a) * rr, 0, Math.sin(a) * rr); uv.push(0.5 + Math.cos(a) * k * 0.5, 0.5 + Math.sin(a) * k * 0.5); edge.push(k);
  }
  const at = (r, i) => 1 + (r - 1) * (segs + 1) + i;
  for (let i = 0; i < segs; i++) idx.push(0, at(1, i + 1), at(1, i));
  for (let r = 1; r < rings; r++) for (let i = 0; i < segs; i++) { const a = at(r, i), b = at(r, i + 1), c = at(r + 1, i), d = at(r + 1, i + 1); idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('edge', new THREE.Float32BufferAttribute(edge, 1));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
function waveMat(color, rep) {
  const m = waterMat(color, rep, [0.03, 0.02]); m.bumpScale = 1.4; m.opacity = 0.92;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uWave = waveU;
    sh.vertexShader = 'uniform float uWave;\nattribute float edge;\n' + sh.vertexShader.replace('#include <begin_vertex>',
      `vec3 transformed = vec3(position);
       float amp = 1.0 - smoothstep(0.78, 1.0, edge);
       transformed.y += amp * (sin(position.x * 0.45 + uWave * 1.5) * 0.055 + sin(position.z * 0.62 - uWave * 1.2) * 0.05 + sin((position.x + position.z) * 0.9 + uWave * 2.3) * 0.022);`);
  };
  return m;
}
function lilies(X, Z, r, n, rnd, Y = 0.1) {
  for (let i = 0; i < n; i++) {
    const a = rnd() * 6.283, d = r * (0.3 + rnd() * 0.6), s = 0.25 + rnd() * 0.3;
    const pad = new THREE.Mesh(new THREE.CircleGeometry(s, 8, 0.4, 5.6), mat('#2f6b34')); pad.rotation.x = -Math.PI / 2;
    add(pad, X + Math.cos(a) * d, Y, Z + Math.sin(a) * d, false);
    if (rnd() > 0.7) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 4), mat('#f6c6d8')); add(f, X + Math.cos(a) * d, Y + 0.06, Z + Math.sin(a) * d, false); }
  }
}
function pool(X, Z, r, color, glow) {
  if (!glow) {
    const rim = new THREE.Mesh(new THREE.CircleGeometry(r * 1.25, 20), mat('#3b2f20')); rim.rotation.x = -Math.PI / 2; add(rim, X, 0.04, Z, false);
    const w = new THREE.Mesh(new THREE.CircleGeometry(r, 24), waterMat('#1c3a2c', [r / 3, r / 3], [0.006, 0.004])); w.rotation.x = -Math.PI / 2; add(w, X, 0.07, Z, false);
    let sd = Math.floor(X * 31 + Z * 17); const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647); lilies(X, Z, r, Math.round(r * 2), rnd);
    return;
  }
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 16), glow ? glowMat(color, 0.9) : mat(color));
  if (glow) pulse(m.material, 0.95, 0.2, 1.2);
  m.rotation.x = -Math.PI / 2;
  add(m, X, 0.05, Z, false);
}
function pillar(X, Z, color, broken) {
  const h = broken ? 1.5 + (X * 7 % 2.5) : 5;
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, h, 8), mat(color)), X, h / 2, Z);
  box(1.6, 0.4, 1.6, darker(color), X, 0.2, Z);
  circles.push({ x: X, z: Z, r: 0.9 });
}
function spike(X, Z, color) {
  const s = add(new THREE.Mesh(new THREE.ConeGeometry(0.6, 3.2, 5), mat(color)), X, 1.6, Z);
  s.rotation.z = (X % 1) * 0.3;
  circles.push({ x: X, z: Z, r: 0.6 });
}
function tower(X, Z) {
  add(new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2, 8, 10), mat('#9a978e')), X, 4, Z);
  add(new THREE.Mesh(new THREE.ConeGeometry(2.4, 3, 10), mat('#2f4766')), X, 9.5, Z);
  circles.push({ x: X, z: Z, r: 2.2 });
}
function bones(X, Z) {
  for (let i = 0; i < 3; i++) {
    const b = add(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.2, 5), mat('#e8e2d0')), X + i * 0.3, 0.1, Z + (i % 2) * 0.4);
    b.rotation.z = Math.PI / 2; b.rotation.y = i;
  }
}
function mushroom(X, Z) {
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.6, 6), mat('#e8e2d0')), X, 0.3, Z);
  add(new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), mat('#b0362b')), X, 0.55, Z);
}
// ---- yeni süsler: taş öbeği, çiçek tarlası, parlayan mantar, kütük, eğrelti ----
function rockColorOf(th) {
  if (th.snow) return '#aeb8c2';
  if (th.ground === '#3a2a24' || th.ground === '#1c0f0d' || th.ground === '#3a1a1a') return '#3a2a24';
  if (th.ground === '#c8dce8') return '#a8c8dc';
  if (/^#(e|d)/.test(th.ground)) return '#c2a066';
  return '#8d8a82';
}
function rockCluster(X, Z, th, rnd) {
  const c = rockColorOf(th), n = 3 + Math.floor(rnd() * 4);
  rock(X, Z, 1.0 + rnd() * 1.0, c);
  for (let i = 0; i < n; i++) { const a = rnd() * 6.283, d = 1.1 + rnd() * 1.6; rock(X + Math.cos(a) * d, Z + Math.sin(a) * d, 0.35 + rnd() * 0.55, c); }
}
const FLOWER_COLS = ['#ff6a8a', '#ffd23f', '#ffffff', '#b06bff', '#ff9a3a', '#6ab8ff'];
function flowers(X, Z, th, rnd) {
  const n = MQ ? 16 : 8, pal = th.snow ? ['#cfe8ff', '#ffffff', '#b8d8ff'] : FLOWER_COLS;
  const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 6, 5), new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.12 }), n);
  const stems = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.012, 0.016, 0.5, 4), mat('#3f7a35'), n);
  const m4 = new THREE.Matrix4(), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const a = rnd() * 6.283, d = Math.sqrt(rnd()) * 1.7, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 0.4 + rnd() * 0.3;
    m4.makeTranslation(x, h, z); heads.setMatrixAt(i, m4);
    m4.makeScale(1, h / 0.5, 1).setPosition(x, h / 2, z); stems.setMatrixAt(i, m4);
    c.set(pal[Math.floor(rnd() * pal.length)]); heads.setColorAt(i, c);
  }
  const g = new THREE.Group(); g.add(heads, stems); g.position.set(X, 0, Z);
  group.add(g);
  sways.push({ m: g, ph: X * 0.5 + Z * 0.3, sp: 1.3, a: 0.035, rz0: 0, rx0: 0 });
}
function glowShroom(X, Z, th, rnd) {
  const col = th.snow || th.ground === '#c8dce8' ? '#7fe0ff' : '#6affc8';   // mor mantarlar kaldırıldı
  const n = 3 + Math.floor(rnd() * 3);
  for (let i = 0; i < n; i++) {
    const x = X + (rnd() - 0.5) * 1.4, z = Z + (rnd() - 0.5) * 1.4, s = 0.6 + rnd() * 0.9;
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.07 * s, 0.1 * s, 0.5 * s, 6), mat('#d8d4e8')), x, 0.25 * s, z, false);
    add(new THREE.Mesh(new THREE.SphereGeometry(0.32 * s, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), glowMat(col, 0.7)), x, 0.5 * s, z, false);
  }
  pulse(glowMat(col, 0.7), 0.75, 0.3, 1.4);
}
function stump(X, Z, th, rnd) {
  const s = 0.7 + rnd() * 0.6;
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.45 * s, 0.6 * s, 0.7 * s, 8), mat('#5a3d24')), X, 0.35 * s, Z);
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.4 * s, 0.4 * s, 0.04, 8), mat('#b8935a')), X, 0.7 * s + 0.02, Z, false);
  if (!th.snow) add(new THREE.Mesh(new THREE.SphereGeometry(0.3 * s, 6, 4, 0, Math.PI * 2, 0, Math.PI / 2), mat('#4f7a3a')), X + 0.2 * s, 0.68 * s, Z - 0.1 * s, false);
  circles.push({ x: X, z: Z, r: 0.5 * s });
}
function fern(X, Z, th, rnd) {
  const col = th.snow ? '#9ab8a8' : '#3f7a35';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * 6.283, l = add(new THREE.Mesh(new THREE.ConeGeometry(0.11, 1.0, 4), mat(col)), X + Math.cos(a) * 0.25, 0.4, Z + Math.sin(a) * 0.25, false);
    l.rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9);
    sways.push({ m: l, ph: X + i, sp: 1.2, a: 0.05, rz0: l.rotation.z, rx0: l.rotation.x });
  }
}
function reed(X, Z) {
  for (let i = 0; i < 4; i++) {
    const r = add(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.6, 4), mat('#6a7a40')), X + i * 0.15, 0.8, Z + (i % 2) * 0.15, false);
    r.rotation.z = (i - 1.5) * 0.12;
  }
}

function snowman(X, Z) {
  const w = mat('#f7fafc');
  add(new THREE.Mesh(new THREE.SphereGeometry(0.75, 10, 8), w), X, 0.65, Z);
  add(new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), w), X, 1.6, Z);
  add(new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), w), X, 2.3, Z);
  const nose = add(new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.35, 6), mat('#e67e22')), X, 2.3, Z + 0.45); nose.rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) add(new THREE.Mesh(new THREE.SphereGeometry(0.05, 5, 4), mat('#1a1a1a')), X + s * 0.12, 2.42, Z + 0.3);
  box(0.75, 0.08, 0.75, '#2a2a2a', X, 2.62, Z); box(0.45, 0.4, 0.45, '#2a2a2a', X, 2.84, Z);
  box(0.9, 0.12, 0.12, '#b0362b', X, 1.98, Z + 0.1);
  circles.push({ x: X, z: Z, r: 0.8 });
}
function snowpile(X, Z, s) {
  const m = add(new THREE.Mesh(new THREE.SphereGeometry(s, 9, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat('#f4f8fb')), X, 0, Z, false);
  m.scale.y = 0.45;
}
function logPile(X, Z) {
  for (let i = 0; i < 3; i++) {
    const l = add(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.8, 7), mat('#6b4a2e')), X, 0.22 + (i === 2 ? 0.38 : 0), Z + (i === 2 ? 0 : (i - 0.5) * 0.46));
    l.rotation.x = Math.PI / 2; l.rotation.z = Math.PI / 2;
  }
  box(1.9, 0.12, 1.1, '#f4f8fb', X, 0.82, Z, false);
}
function fallenLog(X, Z, rnd) {
  const l = add(new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 3.5, 8), mat('#5a3d24')), X, 0.35, Z);
  l.rotation.z = Math.PI / 2; l.rotation.y = rnd() * Math.PI;
  circles.push({ x: X, z: Z, r: 1.2 });
}
function dune(X, Z, s, color) {
  const m = add(new THREE.Mesh(new THREE.SphereGeometry(s, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(color)), X, 0, Z, false);
  m.scale.set(1.6, 0.22, 1); m.rotation.y = X * 0.21;
}
// kanyon kayalığı: üst üste binmiş, yukarı doğru daralan katmanlar
function mesa(X, Z, s, rnd) {
  const cols = ['#9a4628', '#b55a33', '#8a3d22', '#c4683f'];
  let y = 0, r = s;
  const layers = 3 + Math.floor(rnd() * 2);
  for (let i = 0; i < layers; i++) {
    const h = 1.6 + rnd() * 1.6;
    const m = add(new THREE.Mesh(new THREE.CylinderGeometry(r * 0.92, r, h, 7), mat(cols[i % cols.length])), X, y + h / 2, Z);
    m.rotation.y = rnd() * 3;
    y += h; r *= 0.82;
  }
  circles.push({ x: X, z: Z, r: s * 0.95 });
}
function deadBush(X, Z) {
  for (let i = 0; i < 5; i++) {
    const b = add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 1.1, 4), mat('#5a3a22')), X, 0.45, Z, false);
    b.rotation.z = (i - 2) * 0.35; b.rotation.y = i * 1.3;
  }
}
// kale duvarı parçası (mazgallı)
function wallSeg(X, Z, rnd) {
  const g = new THREE.Group();
  const len = 6 + rnd() * 6, c = mat('#8f8b82');
  const w = new THREE.Mesh(new THREE.BoxGeometry(len, 3.6, 1.2), c); w.position.y = 1.8; w.castShadow = w.receiveShadow = true; g.add(w);
  for (let x = -len / 2 + 0.5; x < len / 2; x += 1.2) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.7, 1.2), c); m.position.set(x, 3.95, 0); m.castShadow = true; g.add(m); }
  const ang = rnd() < 0.5 ? 0 : Math.PI / 2;
  g.rotation.y = ang; g.position.set(X, 0, Z); group.add(g);
  const hx = ang ? 0.8 : len / 2 + 0.3, hz = ang ? len / 2 + 0.3 : 0.8;
  colliders.push({ x0: X - hx, z0: Z - hz, x1: X + hx, z1: Z + hz });
}
function banner(X, Z, rnd) {
  box(0.15, 5, 0.15, '#3a2a1c', X, 2.5, Z);
  const f = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.8), new THREE.MeshLambertMaterial({ color: rnd() < 0.5 ? '#8e2a21' : '#2f4766', side: THREE.DoubleSide }));
  f.position.set(X + 0.6, 4.0, Z); group.add(f);
  add(new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.3, 4), mat('#e8b54a')), X, 5.15, Z);
}

// kullanıcının getirdiği dokulu süs modelleri: boy (m), çarpışma yarıçapı oranı (0: içinden geçilir), boy oynaması
const MODEL_PROPS = {
  karli_dag: { h: 34, r: 0, v: 0, sink: 1.6 }, karli_dag_b: { f: 'karli_dag', h: 44, r: 0, v: 0, sink: 2.2 },   // Kış Ovası'nın çevresindeki karlı dağlar (oyun alanının dışında, çarpışma gerekmez)
  kar_cami: { h: 8.6, r: 0.085, v: 0.5, sink: 0.1 },   // Karlı Çam (Snowcrowned Pine): Kış Ovası'nın çamları, tools/dilim.py katmanlı
  buz_asasi: { h: 9.5, r: 0.12, v: 0, sink: 0.5 },   // Ayaz Tüyü Asası (Frostfeather Scepter): kara saplanmış dev asa
  buz_yuvasi: { h: 2.7, r: 0.72, v: 0.2, sink: 0.05 },   // Buz Yuvası (Frostwoven Nest): 14 katmanlı dal yığını, tools/dilim.py
  aci_kayasi: { h: 27, r: 0.29, v: 0, sink: 0.35 },   // Acılar Kayası (Lanetli Metin Harabesi): yüzlü dev kaya, eteğinde ve tepesinde tapınak
  carkci_atolyesi: { h: 15, r: 0, v: 0, sink: 0.12, box: [9.4, 5.2, -1.2] },   // Çarkçı Atölyesi (Cogsmith's Workshop), önü +z: box = yarı en, yarı boy, z kayması (dönmeden kullanılır)
  kara_pagoda: { h: 26, r: 0, v: 0, sink: 0.1, box: [6.6, 6.6, 0] },   // Kara Pagoda (Classic Dark Pagoda): meydanın güneydoğusu
  kor_fener_kulesi: { h: 17, r: 0.16, v: 0, sink: 0.15 },   // Kor Feneri Kulesi (Ember Crown): köy surunun dört köşesi
  kafatasi_ayna: { h: 3.6, r: 0.24, v: 0, sink: 0.05 },   // Lanetli Ayna (Zindan Portalı'nın iki yanı)
  ametist_agac: { h: 8.5, r: 0.13, v: 0.4, sink: 0.35, glow: 'kristal' },   // Ametist Kristal Ağaç (Boss Vadisi): kristalleri yavaşça parlayıp söner
  col_agac1: { h: 3.2, r: 0.05, v: 0.3 }, col_agac2: { h: 3.8, r: 0.05, v: 0.3 }, col_agac3: { h: 4.0, r: 0.05, v: 0.3 }, col_agac4: { h: 2.7, r: 0.06, v: 0.3 },   // Kum Denizi: kuru çöl ağaçları
  koy_evi: { h: 7.5, r: 0.5, v: 0 },
  cin_salon: { h: 6.4, r: 0, v: 0 },
  iksir_makinesi: { h: 3.4, r: 0.3, v: 0 },   // kütük gövdeli iksir dağıtıcı: Simyacı'nın arkasında   // Çin salonu (iki katlı, kırmızı sütunlu): köydeki NPC evleri
  sonbahar_hus: { h: 7, r: 0.03, v: 0.25 },   // yüklenen ağaçlar: sonbahar huş, ayakta ölü ağaç
  demirci_ocagi: { h: 3.4, r: 0.55, v: 0 }, cicek_tarla: { h: 0.7, r: 0, v: 0.3 }, kuru_ot: { h: 0.55, r: 0, v: 0.3 },   // yeni Demirci Köyü: ocak, tarla çiçeği, kuru ot öbeği
  kafes_cit: { h: 1.6, r: 0.5, v: 0.1 }, kaya_tas: { h: 0.5, r: 0, v: 0.35 },   // Whisperwind köyünden: kafes çit paneli (3.9 m uzun) ve yassı kaya
  kosk_kubbe: { h: 6.5, r: 0, v: 0 }, misir_sutun: { h: 6.0, r: 0.07, v: 0.05 },   // mavi kubbeli köşk (içinden geçilir) ve Mısır sütunları   // iki katlı taş-ahşap köy evi (Blender, 4 doku)
  xmas_tree: { h: 5.4, r: 0.09, v: 0 }, kar_kizi: { h: 2.1, r: 0.25, v: 0 },
  xmas_tree_dec: { h: 6.2, r: 0.07, v: 0 }, xmas_tree_small: { h: 3.0, r: 0.1, v: 0 }, kizak: { h: 1.7, r: 0.35, v: 0 },   // yılbaşı süsleri: süslü ağaç, küçük ağaç, hediyeli kızak   // yılbaşı ağacı (hediye kutuları dahil), köy meydanında
  diken: { h: 1.3, r: 0.35, v: 0.3 }, balcik: { h: 1.0, r: 0, v: 0.3 }, harabe_kapi: { h: 4.6, r: 0.4, v: 0.15 },
  parlak_mantar: { h: 1.8, r: 0.12, v: 0.7 },   // parlayan mantar (Boss Vadileri)
  ejder_heykeli: { h: 3.8, r: 0.35, v: 0.15 }, kokler: { h: 1.6, r: 0, v: 0.3 }, tezgah: { h: 1.2, r: 0.45, v: 0.1 },
  totem: { h: 2.6, r: 0.15, v: 0.15 }, pano: { h: 1.9, r: 0.3, v: 0.1 }, boynuz: { h: 1.0, r: 0, v: 0.3 },
  // çağırıcı (summoner) yapıları: dokusuz, yükseklik/yer boyutuna göre boyanır. tint: [taş, parıltı]
  s_nobetci: { f: 's_crimson-obsidian-sentinel', h: 3.6, r: 0.3, v: 0.2, tint: ['#2a2328', '#e0342a'] },
  s_taht: { f: 's_emberstone-throne', h: 3.4, r: 0.35, v: 0.15, tint: ['#3a2a24', '#ff7a1c'] },
  s_isik: { f: 's_radiant-obelisk', h: 3.8, r: 0.25, v: 0.2, tint: ['#8a8478', '#ffd86a'] },
  s_kafatasi: { f: 's_skullbound-obelisk', h: 3.6, r: 0.3, v: 0.2, tint: ['#4a4650', '#c9b8ff'] },
  s_sarmasik: { f: 's_verdant-spiral-obelisk', h: 3.6, r: 0.25, v: 0.2, tint: ['#4a5a44', '#5cff7a'] },
  c_kor: { f: 's_runic-ember-circle', w: 7, r: 0, v: 0.2, tint: ['#3a2a26', '#ff8a2a'] },
  c_catlak: { f: 's_cracked-runic-circle', w: 8, r: 0, v: 0.2, tint: ['#5a544c', '#ffb04a'] },
  c_nekro: { f: 's_necropolis-circle', w: 8, r: 0, v: 0.2, tint: ['#3a3640', '#b07aff'] },
  c_element: { f: 's_elemental-runic-circle', w: 8, r: 0, v: 0.2, tint: ['#5a6068', '#5ad8ff'] },
  c_yesil: { f: 's_verdant-runic-circle', w: 7, r: 0, v: 0.2, tint: ['#3e4a38', '#6aff6a'] },
  buz_kapi: { h: 7.4, r: 0, v: 0 },   // Frostwood Gate: karlı köy kapısı
  dev_agac: { h: 35, r: 0.1, v: 0 },
  buyucu_kulesi: { h: 11, r: 0.17, v: 0.1 }, orman_hani: { h: 6.5, r: 0.35, v: 0.05 },   // kullanıcının büyücü kulesi ve büyük ahşap han modelleri
  agac_banyan: { h: 9, r: 0.06, v: 0.1 }, cali_genis: { h: 1.9, r: 0.2, v: 0.3 },
  // Japon tapınak seti (kullanıcının modelleri; dokulu, ~250 KB'a kadar)
  j_tori_gate: { h: 7, r: 0, v: 0 }, j_small_temple: { h: 6.5, r: 0.28, v: 0 }, j_home_1: { h: 7.5, r: 0.7, v: 0.05 },
  j_lamp_1: { h: 2.6, r: 0.1, v: 0.1 }, j_lighting: { h: 2.2, r: 0.12, v: 0.1 }, j_bench: { h: 1.0, r: 0.5, v: 0 },
  j_bamboo_1: { h: 7, r: 0, v: 0.35 }, j_bamboo_3: { h: 6, r: 0, v: 0.3 }, j_ema_1_stand: { h: 2.8, r: 0.3, v: 0.05 },
  j_straw_1_basket: { h: 0.9, r: 0.3, v: 0.2 }, j_shed: { h: 3.4, r: 0.6, v: 0.05 }, j_entrance_wall: { h: 4.2, r: 0.25, v: 0 },
  j_maple: { h: 7, r: 0.05, v: 0.45 },
  // Slavica köy seti (kullanıcının modelleri; palet dokulu, yarı yarıya gerçek boyutta)
  slv_hut_a: { h: 5.2, r: 0.85, v: 0 }, slv_hut_b: { h: 5.5, r: 0.85, v: 0 }, slv_tower: { h: 9, r: 0.4, v: 0.05 }, slv_cubby: { h: 5, r: 0.45, v: 0 },
  slv_penthouse: { h: 5.4, r: 0.45, v: 0 }, slv_shed: { h: 4.8, r: 0.5, v: 0 }, slv_woodroof: { h: 3.4, r: 0.45, v: 0 }, slv_hovel: { h: 2.2, r: 0.5, v: 0 }, slv_privy: { h: 3, r: 0.4, v: 0 },
  slv_fence: { h: 2.2, r: 0, v: 0 }, slv_gate: { h: 4, r: 0, v: 0 }, slv_tree1: { h: 10, r: 0.04, v: 0.3 }, slv_tree2: { h: 11, r: 0.04, v: 0.3 }, slv_tree5: { h: 11, r: 0.05, v: 0.3 }, slv_tree6: { h: 14, r: 0.04, v: 0.25 },
  slv_bush1: { h: 2.6, r: 0.2, v: 0.4 }, slv_bush2: { h: 2.6, r: 0.2, v: 0.4 }, slv_rock: { h: 3, r: 1.4, v: 0.3 },
  slv_barrel: { h: 1.0, r: 0.4, v: 0 }, slv_crate1: { h: 0.8, r: 0.5, v: 0.1 }, slv_crate2: { h: 1.1, r: 0.5, v: 0.1 }, slv_basket: { h: 0.8, r: 0.4, v: 0.1 }, slv_bale: { h: 0.7, r: 0.5, v: 0.1 },
  slv_imparatorice: { h: 2.1, r: 0.15, v: 0 }, slv_iblis: { h: 2.6, r: 0.25, v: 0 },   // kullanıcının iki yeni karakteri (duruş pozunda, hareketsiz)
  slv_chest: { h: 0.9, r: 0.8, v: 0 }, slv_table: { h: 1.1, r: 0.9, v: 0 }, slv_bench: { h: 0.8, r: 0.9, v: 0 }, slv_wheel: { h: 4.2, r: 0.5, v: 0 }, slv_sign: { h: 3.2, r: 0.2, v: 0 }, slv_platform: { h: 0.5, r: 0, v: 0 }, slv_vfence: { h: 1.6, r: 0, v: 0 }, slv_forester: { h: 0.9, r: 0.6, v: 0 },
  // Halloween paketi (EmaceArt; palet dokulu, düşük poligon): Kabak Diyarı süsleri
  hw_balkabagi1: { h: 1.5, r: 0.35, v: 0.5 }, hw_balkabagi2: { h: 1.4, r: 0.35, v: 0.5 }, hw_balkabagi3: { h: 1.6, r: 0.35, v: 0.5 },
  hw_mumlu_kabak1: { h: 1.4, r: 0.35, v: 0.4 }, hw_mumlu_kabak2: { h: 1.2, r: 0.35, v: 0.4 }, hw_mum1: { h: 1.0, r: 0.15, v: 0.4 }, hw_mum2: { h: 1.0, r: 0.15, v: 0.4 },
  japon_kale: { h: 22, r: 0.36, v: 0 },   // Japon kalesi (kullanıcının modeli): köyün kuzeybatı köşesinde simge yapı
  j_fence_1: { h: 1.2, r: 0, v: 0 }, j_fence_1_column: { h: 1.4, r: 0.2, v: 0 },
  c_kizil: { f: 's_crimson-runed-circle', w: 7, r: 0, v: 0.2, tint: ['#352a2c', '#ff3a3a'] },
};
const SUM_MATS = new Map();
function paintSummon(m, cfg, key) {
  // dikey/yatay konuma göre taş + parıltı köşe renkleri; bir kez boyanır, tüm kopyalar paylaşır
  if (!SUM_MATS.has(key)) {
    SUM_MATS.set(key, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.1, emissive: new THREE.Color(cfg.tint[1]), emissiveIntensity: 0.18 }));
  }
  const mat = SUM_MATS.get(key), A = new THREE.Color(cfg.tint[0]), B = new THREE.Color(cfg.tint[1]), c = new THREE.Color();
  m.traverse((o) => {
    if (!o.isMesh) return;
    o.material = mat;
    const g = o.geometry; if (g.userData.painted || !g.attributes.position) return;
    g.userData.painted = true;
    g.computeBoundingBox(); const bb = g.boundingBox, P = g.attributes.position, n = P.count, col = new Float32Array(n * 3);
    const H = Math.max(bb.max.y - bb.min.y, 1e-3), cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2, R = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) / 2 || 1;
    for (let i = 0; i < n; i++) {
      const h = (P.getY(i) - bb.min.y) / H, r = Math.hypot(P.getX(i) - cx, P.getZ(i) - cz) / R;
      let k = cfg.w ? Math.min(1, Math.max(0, (h - 0.35) / 0.5)) : Math.min(1, Math.max(0, (r - 0.55) / 0.35)) * 0.8 + Math.min(1, Math.max(0, (h - 0.55) / 0.4)) * 0.35;
      k = Math.min(1, k); c.copy(A).multiplyScalar(0.7 + 0.5 * h).lerp(B, k * 0.85);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  });
}
function modelProp(name, x, z, rnd, rot) {
  if (/^s_/.test(name) || name === 'slv_imparatorice' || name === 'slv_iblis' || /^c_/.test(name) || name === 'slv_platform') return;   // sarı/mor çağırıcı çemberleri tüm haritalardan kaldırıldı
  if (false) return;   // dokusuz, renksiz çağırıcı heykelleri/dikilitaşları tüm haritalardan kaldırıldı
  const cfg = MODEL_PROPS[name], holder = new THREE.Group();
  holder.userData.prop = name;
  holder.rotation.y = rot !== undefined ? rot : rnd() * Math.PI * 2;
  const H = (cfg.h || cfg.w) * (1 - cfg.v / 2 + rnd() * cfg.v);
  add(holder, x, 0, z, false);
  loadModel(`models/props/${cfg.f || name}.glb`).then((src) => {
    const m = src.clone(true);
    if (cfg.tint) paintSummon(m, cfg, name);
    if (cfg.glow) src.traverse((o) => { if (o.isMesh && o.material && o.material.emissiveMap && !pulses.some((q) => q.m === o.material)) pulses.push({ m: o.material, emi: true, base: 1.5, amp: 0.55, sp: 0.9, ph: 0 }); });
    const bb = new THREE.Box3().setFromObject(m), size = bb.getSize(new THREE.Vector3());
    const s = H / Math.max(cfg.w ? Math.max(size.x, size.z) : size.y, 1e-3);
    m.scale.setScalar(s);
    m.position.set(-(bb.min.x + bb.max.x) / 2 * s, -bb.min.y * s, -(bb.min.z + bb.max.z) / 2 * s);
    m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.userData.shared = true; } });
    holder.add(m);
  }).catch((e) => console.warn('Süs modeli yüklenemedi:', name, e));
  // çarpışma: modelin boyuna göre tahmini yarıçap (yükleme beklenmeden)
  if (cfg.r) circles.push({ x, z, r: (cfg.h || cfg.w) * cfg.r });
  if (cfg.box) colliders.push({ x0: x - cfg.box[0], x1: x + cfg.box[0], z0: z + cfg.box[2] - cfg.box[1], z1: z + cfg.box[2] + cfg.box[1] });
}

// Çin salonu NPC evi: önü (merdiven) +z'ye bakar, rot 0/π/±π/2; arka ve yan duvarlar çarpışır, ön açık kalır (NPC'ler önde/içinde durur)
const REDLAMP = new THREE.MeshStandardMaterial({ color: '#c8281c', emissive: '#ff5a22', emissiveIntensity: 0.9, roughness: 0.6, metalness: 0 });
const REDLAMP_GEO = new THREE.SphereGeometry(0.24, 10, 8);
const DRIFT_GEO = new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), DRIFT_MAT = new THREE.MeshStandardMaterial({ color: '#eef4fa', roughness: 0.95, metalness: 0 });
function drift(X, Z, s, rnd) {   // yumuşak, yassı kar birikintisi (kenarları zemine karışır); taş yol/meydan bandına girmez
  if (Math.abs(X - 25) < 6.2 || Math.abs(Z - 25) < 6.2) return;
  const m = new THREE.Mesh(DRIFT_GEO, DRIFT_MAT); m.scale.set(s * (1.2 + rnd() * 0.6), s * 0.28, s * (0.8 + rnd() * 0.4)); m.rotation.y = rnd() * 3.14; m.position.set(X, -0.02, Z); m.receiveShadow = true; group.add(m);
}
function hallDetails(x, z, rot, rnd) {
  const c = Math.cos(rot), sn = Math.sin(rot), W = 13.4 / 2, D = 8.9 / 2, W2 = (a, b) => [x + a * c + b * sn, z - a * sn + b * c];
  // saçaklardan sarkan kırmızı kâğıt fenerler (titreşen sıcak ışık; ışık kaynağı yok, ucuz)
  for (const a of [-W + 0.9, -W / 2, 0, W / 2, W - 0.9]) {
    const [px, pz] = W2(a, D + 0.55), l = new THREE.Mesh(REDLAMP_GEO, REDLAMP); l.scale.y = 1.2; l.position.set(px, 3.15, pz); l.castShadow = false; group.add(l);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 4), mat('#3a2a1c')); cord.position.set(px, 3.65, pz); group.add(cord);
  }
  pulse(REDLAMP, 0.85, 0.25, 3.1);
  // bina diplerinde kar birikintileri (sert beyaz küre değil, yassı yumuşak yığınlar)
  for (let i = 0; i < 7; i++) {
    const a = -W + 0.6 + i * (2 * W - 1.2) / 6 + (rnd() - 0.5) * 0.8, [px, pz] = W2(a, D + 0.5 + rnd() * 1.1);
    drift(px, pz, 0.6 + rnd() * 0.5, rnd);
  }
  for (const sd of [-1, 1]) { const [px, pz] = W2(sd * (W + 0.7), -D * 0.2 + rnd()); drift(px, pz, 1.0 + rnd() * 0.5, rnd); }
}
function chinaHall(x, z, rot, rnd) {
  modelProp('cin_salon', x, z, rnd, rot); hallDetails(x, z, rot, rnd);
  const W = 13.4 / 2, D = 8.9 / 2, c = Math.cos(rot), sn = Math.sin(rot);
  for (const [x0, z0, x1, z1] of [[-W, -D, W, -D + 1.0], [-W, -D, -W + 0.9, D - 1.5], [W - 0.9, -D, W, D - 1.5]]) {
    const pts = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([a, b]) => [x + a * c + b * sn, z - a * sn + b * c]);
    colliders.push({ x0: Math.min(...pts.map((q) => q[0])), z0: Math.min(...pts.map((q) => q[1])), x1: Math.max(...pts.map((q) => q[0])), z1: Math.max(...pts.map((q) => q[1])) });
  }
}

// Japon tapınak seti: köy meydanı, yol girişleri, tapınak ve ev öbekleri (dünya koordinatları, merkez VC=25)
let flowerCount = 0;
function buildJapanese(rnd, def = {}) {
  const P = (n, x, z, rot) => modelProp(n, x, z, rnd, rot);
  const H = Math.PI / 2;
  // dört yolda torii kapısı (kuzey/güney yolu Z boyunca, doğu/batı yolu X boyunca)
  if (!def.dungeonGate && !def.sade) P('buz_kapi', 25, -16, 0); if (!def.building && !def.sade) P('buz_kapi', 25, 66, Math.PI); P('buz_kapi', 66, 25, -H); P('buz_kapi', -16, 25, H);   // karlı köy kapıları (kullanıcının Frostwood Gate modeli), fenerli yüzleri meydana bakar
  // meydan: bankları ve fenerler
  // bankalar kaldırıldı
  for (const [x, z] of [[21.5, -2], [28.5, -2], ...(def.building ? [[21.5, 43], [28.5, 43]] : [[21.5, 52], [28.5, 52]]), [54, 21.5], [54, 28.5], [-4, 21.5], [-4, 28.5]]) P('j_lamp_1', x, z, 0);
  // küçük tapınak ve çevresi (güney)
  // batı yolunun iki yanında karşılıklı iki han (doğudaki çiftin aynısı, düz hizalı): kuzeydeki Market + Silahçı, güneydeki Kâhin + Simyacı
  chinaHall(15, 13.3, 0, rnd); chinaHall(15, 36.7, Math.PI, rnd);   // NPC evleri: iki Çin salonu (Market+Silahçı | Kâhin), önleri meydana bakar
  // iki geleneksel ev: batı ve kuzey-doğu
  modelProp('iksir_makinesi', 34.5, 37.2, rnd, Math.PI);
  // sokak ve NPC alanı süsleri: fıçı, sandık, odun yığını, bayrak (NPC'lerden >= 2,5 m uzak)
  for (const [bx, bz] of [[31.4, 37.4], [37.6, 36.6], [31.2, 13.6], [37.8, 14.0], [9.0, 19.6], [52.6, 19.4], [9.2, 30.6], [52.4, 30.2]]) barrel(bx, bz, true);
  for (const [cx2, cz2, cs] of [[37.8, 38.7, 1.0], [31.3, 11.9, 1.1], [10.4, 20.6, 0.9], [51.2, 20.5, 1.0], [10.4, 29.4, 1.0]]) crate(cx2, cz2, cs, true);
  logPile(38.4, 11.6); logPile(30.6, 39.6);
  for (const [bx, bz] of [[20.0, 5.5], [30.0, 5.5], ...(def.building ? [] : [[20.0, 44.5], [30.0, 44.5]])]) banner(bx, bz, rnd);   // kuzey/güney giriş yollarının iki yanında bayraklar
   // Simyacı açık alanda (güney yol kenarı), arkasında iksir dağıtıcı
  chinaHall(46, 13.3, 0, rnd); chinaHall(46, 36.7, Math.PI, rnd);   // doğuda iki Çin salonu (Zırhçı | Depo, Demirci, Seyis)   // iki büyük ahşap han karşılıklı; avluları doğu yoluna bakar, satıcılar avlularda
  if (!def.sade) P('japon_kale', -2, -3, 0.77);   // Japon kalesi: kuzeybatı köşede, köy meydanına bakar
  P('j_shed', 52, -22, -0.4); P('j_straw_1_basket', 44, -14, 0);
  // her yana akçaağaç ve çiçek: yol, meydan, NPC ve kapı çevresi boş bırakılır
  const VR = 58, free = (x, z, m) => {
    if (Math.hypot(x - VC, z - VC) > VR - m || Math.hypot(x - VC, z - VC) < 19 + m) return false;
    if (Math.abs(x - VC) < 4 + m || Math.abs(z - VC) < 4 + m) return false;
    for (const n of Object.values(NPC_SPOTS)) if (Math.hypot(x - n.x, z - n.z) < 5 + m) return false;
    for (const [px, pz, r] of [[13, 13.3, 15], [13, 36.7, 15], [52, -22, 6], [45, 13.3, 15], [45, 36.7, 15], [-2, 34, 12], [4, 10, 8]]) if (Math.hypot(x - px, z - pz) < r + m) return false;
    for (let d = 0; d < 10; d++) { const a = [28, 52, 75, 118, 145, 205, 232, 256, 300, 328][d] * Math.PI / 180; if (Math.hypot(x - (VC + Math.cos(a) * 40), z - (VC + Math.sin(a) * 40)) < 7 + m) return false; }
    return true;
  };
  const trees = [];
  for (let t = 0; t < 900 && trees.length < 0; t++) {   // 1. köyde akçaağaç yok, sadece çamlar kalır
    const a = rnd() * Math.PI * 2, r = 22 + rnd() * 34, x = VC + Math.cos(a) * r, z = VC + Math.sin(a) * r;
    if (!free(x, z, 1.5) || trees.some(([qx, qz]) => Math.hypot(qx - x, qz - z) < 8)) continue;
    trees.push([x, z]); P('j_maple', x, z);
  }
  // çiçek tarlaları: küçük kümeler, her kümede 10-16 çiçek (tek çizim çağrısıyla)
  const pal = ['#ff6fa5', '#ffd23f', '#ffffff', '#c58bff', '#ff5a4d', '#6fc7ff'], fl = [];
  for (let c = 0, tries = 0; c < 0 && tries < 0; tries++) {
    const a = rnd() * Math.PI * 2, r = 20 + rnd() * 37, cx = VC + Math.cos(a) * r, cz = VC + Math.sin(a) * r;
    if (!free(cx, cz, 1)) continue; c++;
    const col = pal[(rnd() * pal.length) | 0], n = 10 + ((rnd() * 7) | 0);
    for (let k = 0; k < n; k++) { const fa = rnd() * 6.28, fr = rnd() * 1.8, x = cx + Math.cos(fa) * fr, z = cz + Math.sin(fa) * fr; if (free(x, z, 0.3)) fl.push([x, z, rnd() < 0.8 ? col : pal[(rnd() * pal.length) | 0], 0.35 + rnd() * 0.3]); }
  }
  if (fl.length) {
    const stem = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.02, 0.03, 1, 4), new THREE.MeshLambertMaterial({ color: '#3f7a3a' }), fl.length);
    const head = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.13, 0), new THREE.MeshLambertMaterial({ color: '#ffffff' }), fl.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), cc = new THREE.Color();
    fl.forEach(([x, z, col, h], i) => {
      ps.set(x, h / 2, z); sc.set(1, h, 1); m4.compose(ps, q, sc); stem.setMatrixAt(i, m4);
      ps.set(x, h, z); sc.set(1, 0.8, 1); m4.compose(ps, q, sc); head.setMatrixAt(i, m4); head.setColorAt(i, cc.set(col));
    });
    stem.frustumCulled = false; head.frustumCulled = false;
    stem.receiveShadow = false; group.add(stem); group.add(head);
    flowerCount = fl.length;
  }
}

// Slavica köyü (test haritası): palet dokulu ahşap kütük kulübeler, ağıl, kule ve bol doğa
function buildSlavica(rnd) {
  // sadeleştirildi: köy yapıları, ağaçlar ve çalılar kaldırıldı; yalnız zemin (ot, çiçek) ve kayalar kalır
  for (const [x, z] of [[-4, 52], [62, -2], [60, 54], [-6, -2], [10, 25], [40, 26], [25, 8], [25, 44]]) modelProp('slv_rock', x, z, rnd);
}

// ---------- yılbaşı süsü (kış köyü) ----------
const XMAS = { mats: [], ph: [] };
function buildXmas(rnd, pts) {
  const g = new THREE.Group(); const prev = group; group = g;
  const cols = ['#ff3b3b', '#ffd34a', '#46d6ff', '#7dff6a'];
  const bulbGeo = new THREE.SphereGeometry(0.07, 6, 5);
  const lists = cols.map(() => []);
  const addBulb = (x, y, z) => lists[(Math.random() * cols.length) | 0].push([x, y, z]);
  const tree = (x, z, h) => {
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.5, 6), mat('#5a3d24')), x, 0.25, z);
    for (let i = 0; i < 4; i++) {
      const r = (1.15 - i * 0.24) * h / 3, y = 0.5 + i * h * 0.2;
      add(new THREE.Mesh(new THREE.ConeGeometry(r, h * 0.34, 9), mat(i % 2 ? '#1f5a35' : '#2a6b3f')), x, y + h * 0.17, z);
      add(new THREE.Mesh(new THREE.TorusGeometry(r * 0.78, 0.03, 4, 14), mat('#ffd34a')), x, y + h * 0.05, z).rotation.x = Math.PI / 2;
      for (let k = 0; k < 7; k++) { const a = k / 7 * 6.28 + i, rr = r * 0.8 * (1 - 0.1 * i); addBulb(x + Math.cos(a) * rr, y + h * 0.08, z + Math.sin(a) * rr); }
    }
    const star = add(new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), new THREE.MeshBasicMaterial({ color: '#ffe27a' })), x, h + 0.55, z, false);
    star.scale.set(1, 1.3, 0.5); XMAS.star = XMAS.star || []; XMAS.star.push(star);
    for (let i = 0; i < 3; i++) { // hediye kutuları
      const a = i * 2.1 + 0.4, gx = x + Math.cos(a) * 1.3, gz = z + Math.sin(a) * 1.3, w = 0.35 + (i % 2) * 0.15;
      const gc = ['#c42a2a', '#2a5ec4', '#2aa44a'][i];
      box(w, w, w, gc, gx, w / 2, gz); box(w + 0.02, 0.06, 0.1, '#ffd34a', gx, w / 2 + 0.01, gz); box(0.1, 0.06, w + 0.02, '#ffd34a', gx, w / 2 + 0.01, gz);
    }
    circles.push({ x, z, r: 0.7 });
  };
  for (const [x, z, h] of pts.trees) tree(x, z, h);
  // ışık iplikleri: iki nokta arası sarkık eğri
  for (const [a, b] of pts.strings) {
    const n = 14, line = [];
    for (let i = 0; i <= n; i++) { const t = i / n; line.push(new THREE.Vector3(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * 0.45, a[2] + (b[2] - a[2]) * t)); }
    { const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(line.flatMap((q) => [q.x, q.y, q.z]), 3)); group.add(new THREE.Line(lg, new THREE.LineBasicMaterial({ color: '#2a2a2a' }))); }
    for (let i = 1; i < n; i++) addBulb(line[i].x, line[i].y - 0.06, line[i].z);
  }
  for (const [x, y, z] of pts.free || []) addBulb(x, y, z);
  cols.forEach((c, i) => {
    if (!lists[i].length) return;
    const m = new THREE.MeshBasicMaterial({ color: c }); XMAS.mats.push({ m, c: new THREE.Color(c), ph: i * 1.7 });
    const im = new THREE.InstancedMesh(bulbGeo, m, lists[i].length), d = new THREE.Object3D();
    lists[i].forEach((p, k) => { d.position.set(p[0], p[1], p[2]); d.updateMatrix(); im.setMatrixAt(k, d.matrix); });
    group.add(im);
  });
  group = prev;
  return g;
}
export function updateXmas(t) {
  for (const o of XMAS.mats) o.m.color.copy(o.c).multiplyScalar(0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 3 + o.ph)));
  if (XMAS.star) for (const s of XMAS.star) { s.rotation.y = t * 1.2; }
}
// kaldırılan süsler: duvar parçaları, otlar/eğrelti, ne olduğu belirsiz küçük cisimler
const HIDE_PROPS = new Set(['fern', 'deadbush', 'bones', 'reed', 'banner', 'spike', 'log', 'snowpile']);

// ======================= SAVAŞ MEYDANI SÜSLERİ (kale metin meydanı) =======================
// hafif: paylaşılan geometri/malzeme, birkaç gerçek ışık, alev = tek paylaşılan sprite malzemesi
const flames = []; const WG = new Map(); let flameMat = null, bannerTexW = null;
function wg(key, make) { let g = WG.get(key); if (!g) { g = make(); g.userData.shared = true; WG.set(key, g); } return g; }
const STONE = '#6e6a63', STONE_D = '#4a4741';
function sm(geo, color, x, y, z, parent, rx = 0, ry = 0, rz = 0) { const m = new THREE.Mesh(geo, mat(color)); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; parent.add(m); return m; }
function flameSprite() {
  if (flameMat) return flameMat;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 40, 2, 32, 36, 28); g.addColorStop(0, 'rgba(255,250,200,1)'); g.addColorStop(0.3, 'rgba(255,170,50,0.95)'); g.addColorStop(0.7, 'rgba(220,60,10,0.45)'); g.addColorStop(1, 'rgba(120,20,0,0)');
  x.fillStyle = g; x.beginPath(); x.moveTo(32, 2); x.bezierCurveTo(56, 30, 60, 46, 32, 62); x.bezierCurveTo(4, 46, 8, 30, 32, 2); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  flameMat = new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true });
  return flameMat;
}
function flame(parent, x, y, z, size) {
  const sp = new THREE.Sprite(flameSprite()); sp.position.set(x, y + size * 0.5, z); sp.scale.set(size, size * 1.5, 1);
  parent.add(sp); flames.push({ sp, size, ph: x * 3.1 + z * 1.7 + y, base: y + size * 0.5 });
  return sp;
}
let warLights = 0;
function warLight(x, y, z, color, I, d) { if (warLights >= 9) return; warLights++; const l = new THREE.PointLight(color, I, d, 1.8); l.position.set(x, y, z); group.add(l); }
function warTorch(X, Z, rnd) {
  const g = new THREE.Group();
  sm(wg('tpole', () => new THREE.CylinderGeometry(0.1, 0.16, 3.4, 6)), '#3a2a1c', 0, 1.7, 0, g);
  sm(wg('tbowl', () => new THREE.CylinderGeometry(0.42, 0.22, 0.4, 8)), '#2a2623', 0, 3.5, 0, g);
  sm(wg('tbase', () => new THREE.CylinderGeometry(0.4, 0.5, 0.3, 8)), STONE_D, 0, 0.15, 0, g);
  flame(g, 0, 3.6, 0, 1.3);
  g.position.set(X, 0, Z); group.add(g);
  if (rnd() < 0.3) warLight(X, 4.2, Z, '#ff8a3a', 9, 22);
  circles.push({ x: X, z: Z, r: 0.5 });
}
function warBrazier(X, Z) {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) { const a = i * 2.094; sm(wg('bleg', () => new THREE.CylinderGeometry(0.07, 0.07, 1.3, 5)), '#2a2623', Math.cos(a) * 0.5, 0.6, Math.sin(a) * 0.5, g, Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25); }
  sm(wg('bbowl', () => new THREE.CylinderGeometry(1.0, 0.55, 0.6, 10)), '#2a2623', 0, 1.4, 0, g);
  flame(g, 0, 1.6, 0, 2.0); flame(g, 0.35, 1.5, 0.2, 1.3);
  g.position.set(X, 0, Z); group.add(g); warLight(X, 2.6, Z, '#ff7a2a', 14, 26);
  circles.push({ x: X, z: Z, r: 1.0 });
}
function dragonStatue(X, Z, rnd) {
  const g = new THREE.Group(), c = STONE;
  sm(wg('dped', () => new THREE.BoxGeometry(5, 1.2, 3.6)), STONE_D, 0, 0.6, 0, g);
  sm(wg('dped2', () => new THREE.BoxGeometry(4.2, 0.5, 3)), c, 0, 1.45, 0, g);
  sm(wg('dbody', () => new THREE.SphereGeometry(1.5, 8, 6)), c, 0, 2.9, 0, g).scale.set(1.3, 0.9, 0.9);
  sm(wg('dneck', () => new THREE.CylinderGeometry(0.45, 0.7, 2.6, 7)), c, 1.7, 4.2, 0, g, 0, 0, -0.5);
  const head = sm(wg('dhead', () => new THREE.ConeGeometry(0.55, 1.5, 6)), c, 3.0, 5.6, 0, g, 0, 0, -1.9); head.scale.set(1, 1, 0.8);
  sm(wg('djaw', () => new THREE.BoxGeometry(1.1, 0.18, 0.5)), c, 3.2, 5.2, 0, g, 0, 0, -0.1);
  for (const sgn of [-1, 1]) {
    sm(wg('dhorn', () => new THREE.ConeGeometry(0.12, 1.1, 5)), c, 2.6, 6.25, sgn * 0.3, g, sgn * 0.5, 0, 0.9);
    const eye = new THREE.Mesh(wg('deye', () => new THREE.SphereGeometry(0.09, 5, 4)), glowMat('#ff3a1a', 1.5)); eye.position.set(3.05, 5.75, sgn * 0.26); g.add(eye); pulse(eye.material, 1.4, 0.4, 2);
    const wing = new THREE.Mesh(wg('dwing', () => { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(-1.2, 4.2); sh.lineTo(-2.2, 3.0); sh.lineTo(-2.6, 3.8); sh.lineTo(-3.4, 1.8); sh.lineTo(-3.8, 2.3); sh.lineTo(-3.8, 0); sh.lineTo(0, 0.3); return new THREE.ExtrudeGeometry(sh, { depth: 0.16, bevelEnabled: false }); }), mat('#58544e'));
    wing.position.set(-0.4, 3.4, sgn * 0.9); wing.rotation.set(sgn * 0.35, 0, 0.2); wing.scale.z = sgn; wing.castShadow = true; g.add(wing);
    sm(wg('dleg', () => new THREE.BoxGeometry(0.7, 1.6, 0.7)), c, 0.8, 2.0, sgn * 0.8, g);
    sm(wg('dleg', () => new THREE.BoxGeometry(0.7, 1.6, 0.7)), c, -0.9, 2.0, sgn * 0.8, g);
  }
  for (let i = 0; i < 4; i++) sm(wg('dtail', () => new THREE.ConeGeometry(0.5 - 0.08, 1.4, 6)), c, -2.0 - i * 1.0, 2.6 - i * 0.28, Math.sin(i) * 0.3, g, 0, 0, Math.PI / 2 + 0.25).scale.setScalar(1 - i * 0.18);
  for (let i = 0; i < 6; i++) sm(wg('dspine', () => new THREE.ConeGeometry(0.14, 0.5, 4)), STONE_D, -1.2 + i * 0.5, 4.0 - Math.abs(i - 2) * 0.1, 0, g);
  g.scale.setScalar(1.15); g.rotation.y = rnd() * 6.283; g.position.set(X, 0, Z); group.add(g);
  warLight(X, 2.5, Z, '#ff4a2a', 6, 16);
  circles.push({ x: X, z: Z, r: 3.4 });
}
function warriorStatue(X, Z, rnd) {
  const g = new THREE.Group(), c = STONE;
  sm(wg('wped', () => new THREE.BoxGeometry(2.2, 1.0, 2.2)), STONE_D, 0, 0.5, 0, g);
  sm(wg('wleg', () => new THREE.BoxGeometry(0.5, 1.9, 0.55)), c, -0.35, 1.95, 0, g); sm(wg('wleg', () => new THREE.BoxGeometry(0.5, 1.9, 0.55)), c, 0.35, 1.95, 0, g);
  sm(wg('wtor', () => new THREE.BoxGeometry(1.3, 1.6, 0.8)), c, 0, 3.7, 0, g);
  sm(wg('whead', () => new THREE.SphereGeometry(0.42, 7, 6)), c, 0, 4.8, 0, g);
  sm(wg('whelm', () => new THREE.ConeGeometry(0.2, 0.6, 5)), STONE_D, 0, 5.4, 0, g);
  sm(wg('warm', () => new THREE.BoxGeometry(0.38, 1.4, 0.38)), c, 0.85, 3.9, 0, g, 0, 0, -0.2);
  sm(wg('wsword', () => new THREE.BoxGeometry(0.16, 3.6, 0.07)), '#8d9099', 1.15, 4.9, 0, g, 0, 0, -0.05);
  sm(wg('wguard', () => new THREE.BoxGeometry(0.8, 0.14, 0.14)), '#8d9099', 1.2, 3.15, 0, g);
  sm(wg('wshield', () => new THREE.BoxGeometry(0.2, 1.5, 1.0)), STONE_D, -0.95, 3.7, 0.1, g);
  g.rotation.y = rnd() * 6.283; g.scale.setScalar(1.05); g.position.set(X, 0, Z); group.add(g);
  circles.push({ x: X, z: Z, r: 1.3 });
}
function warChariot(X, Z, rnd) {
  const g = new THREE.Group(), wood = '#4a3422', burnt = '#241a14';
  sm(wg('cbed', () => new THREE.BoxGeometry(3.2, 0.25, 2.0)), wood, 0, 0.9, 0, g, 0.05, 0, 0.16);
  sm(wg('cside', () => new THREE.BoxGeometry(3.2, 0.9, 0.18)), wood, 0.1, 1.4, 1.0, g, 0.05, 0, 0.16);
  sm(wg('cside', () => new THREE.BoxGeometry(3.2, 0.9, 0.18)), burnt, 0.1, 1.2, -1.0, g, -0.2, 0, 0.16);
  sm(wg('cpole', () => new THREE.CylinderGeometry(0.1, 0.12, 4.2, 6)), wood, 3.6, 0.7, 0.2, g, 0, 0.2, 1.42);
  const wheel = (x, z, tilt) => {
    const w = new THREE.Group(); sm(wg('wrim', () => new THREE.TorusGeometry(0.95, 0.12, 5, 12)), '#2a2018', 0, 0, 0, w);
    sm(wg('whub', () => new THREE.CylinderGeometry(0.18, 0.18, 0.3, 6)), '#2a2018', 0, 0, 0, w, Math.PI / 2, 0, 0);
    for (let i = 0; i < 4; i++) sm(wg('wspk', () => new THREE.BoxGeometry(1.8, 0.1, 0.1)), wood, 0, 0, 0, w, 0, 0, i * 0.785);
    w.position.set(x, 0.95, z); w.rotation.set(tilt[0], tilt[1], tilt[2]); g.add(w);
  };
  wheel(-0.6, 1.2, [0, 0, 0.08]); wheel(2.6, -1.9, [1.35, 0.4, 0.2]);
  for (let i = 0; i < 4; i++) sm(wg('arrow', () => new THREE.CylinderGeometry(0.025, 0.025, 1.3, 4)), '#6a5a40', -0.8 + i * 0.7, 1.9 + (i % 2) * 0.3, 0.5 - i * 0.3, g, 0.2 * i, 0, 0.6 + i * 0.15);
  g.rotation.y = rnd() * 6.283; g.position.set(X, 0, Z); group.add(g);
  colliders.push({ x0: X - 1.8, z0: Z - 1.8, x1: X + 1.8, z1: Z + 1.8 });
}
function kingBanner(X, Z, rnd) {
  sm(wg('kpole', () => new THREE.CylinderGeometry(0.14, 0.2, 11, 6)), '#2e2018', X, 5.5, Z, group);
  sm(wg('kcap', () => new THREE.ConeGeometry(0.28, 0.8, 5)), '#e8b54a', X, 11.3, Z, group);
  sm(wg('kbar', () => new THREE.BoxGeometry(0.12, 0.12, 3.4)), '#2e2018', X, 10.3, Z, group);
  if (!bannerTexW) { const c = document.createElement('canvas'); c.width = 128; c.height = 192; const x = c.getContext('2d');
    x.fillStyle = '#7e1519'; x.fillRect(0, 0, 128, 192); x.strokeStyle = '#d9a437'; x.lineWidth = 6; x.strokeRect(8, 8, 112, 176);
    x.fillStyle = '#d9a437'; x.beginPath(); x.moveTo(64, 40); x.lineTo(92, 90); x.lineTo(64, 78); x.lineTo(36, 90); x.fill();
    x.beginPath(); x.arc(64, 118, 18, 0, 6.3); x.fill(); x.fillStyle = '#7e1519'; x.beginPath(); x.arc(64, 118, 9, 0, 6.3); x.fill();
    x.fillStyle = '#d9a437'; x.fillRect(30, 150, 68, 8); bannerTexW = new THREE.CanvasTexture(c); bannerTexW.colorSpace = THREE.SRGBColorSpace; }
  const W = 3.2, geo = new THREE.PlaneGeometry(W, 4.8, 12, 12); geo.translate(W / 2, -2.4, 0);
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: bannerTexW, side: THREE.DoubleSide }));
  m.position.set(X, 10.2, Z + 0.1 + 0.0); m.rotation.y = Math.PI / 2; m.castShadow = true; group.add(m);
  wavers.push({ m, base: Float32Array.from(geo.attributes.position.array), W, ph: rnd() * 6 });
  circles.push({ x: X, z: Z, r: 0.5 });
}
function mysticStone(X, Z, rnd) {
  const g = new THREE.Group(), col = rnd() < 0.5 ? '#6ab8ff' : '#b06aff';
  const ring = new THREE.Mesh(wg('mring', () => new THREE.RingGeometry(1.6, 2.2, 24)), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.08; g.add(ring);
  for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.4; sm(wg('mmen', () => new THREE.BoxGeometry(0.9, 3.6, 0.7)), STONE_D, Math.cos(a) * 1.9, 1.7, Math.sin(a) * 1.9, g, (i % 2 ? 1 : -1) * 0.08, a, 0).scale.y = 0.8 + (i % 3) * 0.2; }
  const core = new THREE.Mesh(wg('mcore', () => new THREE.OctahedronGeometry(0.7, 0)), glowMat(col, 1.6)); core.position.y = 2.6; core.scale.set(0.8, 1.5, 0.8); g.add(core); pulse(core.material, 1.4, 0.5, 1.6);
  sways.push({ m: core, ph: X, sp: 1.2, a: 0.2, rz0: 0, rx0: 0 });
  g.position.set(X, 0, Z); group.add(g); warLight(X, 2.8, Z, col, 8, 18);
  circles.push({ x: X, z: Z, r: 2.4 });
}
function spearCluster(X, Z, rnd) {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) { const a = rnd() * 6.283, d = rnd() * 1.2;
    sm(wg('spear', () => new THREE.CylinderGeometry(0.04, 0.04, 3.2, 4)), '#5a4630', Math.cos(a) * d, 1.4, Math.sin(a) * d, g, (rnd() - 0.5) * 0.5, 0, (rnd() - 0.5) * 0.5);
    sm(wg('spearhead', () => new THREE.ConeGeometry(0.1, 0.42, 4)), '#9aa0aa', Math.cos(a) * d, 3.1, Math.sin(a) * d, g); }
  sm(wg('shieldb', () => new THREE.CylinderGeometry(0.7, 0.7, 0.1, 8)), '#6a2020', 0.8, 0.5, 0.6, g, 1.2, 0.3, 0.2);
  g.position.set(X, 0, Z); group.add(g);
}
function scorch(X, Z, rnd) {
  const r = 1.6 + rnd() * 2.2, m = new THREE.Mesh(wg('scorch' + Math.round(r), () => new THREE.CircleGeometry(r, 12)), new THREE.MeshBasicMaterial({ color: '#0c0a09', transparent: true, opacity: 0.55, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; add(m, X, 0.06, Z, false);
}
function updateWar(t) {
  for (const f of flames) { const k = 1 + Math.sin(t * 11 + f.ph) * 0.12 + Math.sin(t * 17.3 + f.ph * 2) * 0.08; f.sp.scale.set(f.size * (0.92 + 0.08 * k), f.size * 1.5 * k, 1); f.sp.position.y = f.base + (k - 1) * f.size * 0.3; }
}
const PROP_BUILDERS = {
  ...Object.fromEntries(Object.keys(MODEL_PROPS).map((n) => ['m_' + n, (x, z, th, rnd) => modelProp(n, x, z, rnd)])),
  snowman: (x, z) => snowman(x, z),
  snowpile: (x, z, th, rnd) => snowpile(x, z, 0.9 + rnd() * 1.4),
  log: (x, z, th, rnd) => fallenLog(x, z, rnd),
  dune: (x, z, th, rnd) => dune(x, z, 4 + rnd() * 5, th.ground2),
  mesa: (x, z, th, rnd) => mesa(x, z, 2.4 + rnd() * 2.6, rnd),
  canyonrock: (x, z, th, rnd) => rock(x, z, 0.6 + rnd() * 1.5, '#8a3d22'),
  deadbush: (x, z) => deadBush(x, z),
  wallseg: (x, z, th, rnd) => wallSeg(x, z, rnd),
  banner: (x, z, th, rnd) => banner(x, z, rnd),
  torchpost: (x, z, th, rnd) => warTorch(x, z, rnd),
  brazier: (x, z) => warBrazier(x, z),
  dragonstatue: (x, z, th, rnd) => dragonStatue(x, z, rnd),
  warriorstatue: (x, z, th, rnd) => warriorStatue(x, z, rnd),
  chariot: (x, z, th, rnd) => warChariot(x, z, rnd),
  kingbanner: (x, z, th, rnd) => kingBanner(x, z, rnd),
  mystic: (x, z, th, rnd) => mysticStone(x, z, rnd),
  spears: (x, z, th, rnd) => spearCluster(x, z, rnd),
  scorch: (x, z, th, rnd) => scorch(x, z, rnd),
  tree: (x, z) => tree(x, z),
  pine: (x, z) => pine(x, z),
  snowpine: (x, z) => pine(x, z, '#2f4a3a', true),
  dead: (x, z, th) => deadTree(x, z, th.ground === '#3a2a24' ? '#2a1a14' : '#4a3a2a'),
  rock: (x, z, th, rnd) => rock(x, z, 0.5 + rnd() * 0.9, '#8d8a82'),
  boulder: (x, z, th, rnd) => rock(x, z, 1.2 + rnd() * 1.6, '#7d776a'),
  sandrock: (x, z, th, rnd) => rock(x, z, 0.8 + rnd() * 1.4, '#c9a35a'),
  icerock: (x, z, th, rnd) => rock(x, z, 0.8 + rnd() * 1.2, '#a8c8dc'),
  lavarock: (x, z, th, rnd) => rock(x, z, 0.7 + rnd() * 1.3, '#2a1a14'),
  cactus: (x, z) => cactus(x, z),
  palm: (x, z) => palm(x, z),
  crystal: (x, z, th, rnd) => crystal(x, z, '#9fd8ff', 0.8 + rnd() * 0.8),
  darkcrystal: () => {},   // mor kristaller kaldırıldı
  lava: (x, z, th, rnd) => pool(x, z, 1.5 + rnd() * 2.5, '#ff5a1f', true),
  pool: (x, z, th, rnd) => pool(x, z, 1.5 + rnd() * 3, '#3a4a30', false),
  pillar: (x, z, th, rnd) => pillar(x, z, th.ground === '#1a1a22' ? '#2a2a35' : '#b8b4a6', rnd() < 0.6),
  spike: (x, z) => spike(x, z, '#2a0a0a'),
  tower: (x, z) => tower(x, z),
  bones: (x, z) => bones(x, z),
  mushroom: (x, z) => mushroom(x, z),
  reed: (x, z) => reed(x, z),
  rockcl: (x, z, th, rnd) => rockCluster(x, z, th, rnd),
  flowers: (x, z, th, rnd) => flowers(x, z, th, rnd),
  glowshroom: (x, z, th, rnd) => glowShroom(x, z, th, rnd),
  stump: (x, z, th, rnd) => stump(x, z, th, rnd),
  fern: (x, z, th, rnd) => fern(x, z, th, rnd),
};

// ---------- geçitler ----------
// ---------- Kum Denizi: çöl haritası ----------
// geniş kum tepeleri (makeHills), kayalık dağlar, antik tapınaklar, çöl köyü, vaha, mağara girişi, boss alanı ve haydut kampı.
// Düz alanlar makeHills'te korunur; yapılar birleştirilir (telefonda az çizim), modeller sonradan yüklenir.
function sandMountain(X, Z, s, rnd) {
  const cols = ['#b98d58', '#a97b4b', '#c9a06a', '#98693e'];
  let y = 0, r = s;
  const layers = 4 + Math.floor(rnd() * 2);
  for (let i = 0; i < layers; i++) {
    const h = s * (0.26 + rnd() * 0.1);
    const m = add(new THREE.Mesh(new THREE.CylinderGeometry(r * 0.78, r, h, 7 + (i % 2)), mat(cols[i % 4])), X + (rnd() - 0.5) * s * 0.12, y + h / 2, Z + (rnd() - 0.5) * s * 0.12);
    m.rotation.y = rnd() * 3; y += h; r *= 0.74;
  }
  for (let i = 0; i < 3; i++) {
    const a = rnd() * 6.28, d = s * 0.78, q = s * (0.26 + rnd() * 0.16);
    const m = add(new THREE.Mesh(new THREE.DodecahedronGeometry(q, 0), mat(cols[(i + 1) % 4])), X + Math.cos(a) * d, q * 0.7, Z + Math.sin(a) * d);
    m.scale.y = 1.35; m.rotation.y = rnd() * 3;
    circles.push({ x: X + Math.cos(a) * d, z: Z + Math.sin(a) * d, r: q * 0.8 });
  }
  circles.push({ x: X, z: Z, r: s * 0.92 });
}
function templeColumn(X, Z, h, color) {
  box(1.8, 0.35, 1.8, darker(color, 0.88), X, 0.17, Z);
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.64, h, 9), mat(color)), X, 0.35 + h / 2, Z);
  if (h > 4) box(1.5, 0.35, 1.5, darker(color, 0.92), X, 0.35 + h + 0.17, Z);
  circles.push({ x: X, z: Z, r: 0.95 });
}
function adobe(X, Z, w, d, h, wall, roof) {
  box(w, h, d, wall, X, h / 2, Z);
  box(w + 0.6, 0.38, d + 0.6, roof, X, h + 0.19, Z);
  box(w * 0.82, 0.3, 0.25, darker(wall, 0.92), X, h + 0.5, Z - d / 2 - 0.2);
  const f = Z < 25 ? 1 : -1;                            // kapı yola (z=25) bakar
  box(1.35, 2.3, 0.14, '#4a2f1c', X + w * 0.12, 1.15, Z + f * (d / 2 + 0.03));
  box(0.9, 0.8, 0.12, '#2a1a10', X - w * 0.28, h * 0.62, Z + f * (d / 2 + 0.03));
  const aw = box(2.1, 0.1, 1.3, '#b0432f', X + w * 0.12, 2.75, Z + f * (d / 2 + 0.6)); aw.rotation.x = f * 0.28;
  colliders.push({ x0: X - w / 2 - 0.2, z0: Z - d / 2 - 0.2, x1: X + w / 2 + 0.2, z1: Z + d / 2 + 0.2 });
}
function torchPost(X, Z) {
  box(0.2, 2.6, 0.2, '#4a2f1c', X, 1.3, Z);
  add(new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.6, 6), glowMat('#ffa13a', 1)), X, 2.9, Z, false);
  circles.push({ x: X, z: Z, r: 0.3 });
}
function brazier(X, Z) {
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.4, 0.7, 8), mat('#3a3330')), X, 1.15, Z);
  box(0.25, 0.8, 0.25, '#3a3330', X, 0.4, Z);
  add(new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.3, 7), glowMat('#ff8a2a', 1)), X, 2.0, Z, false);
  circles.push({ x: X, z: Z, r: 0.6 });
}
function tent(X, Z, rnd) {
  const m = add(new THREE.Mesh(new THREE.ConeGeometry(2.4, 2.9, 7), mat(rnd() < 0.5 ? '#8a6a42' : '#7a5a3a')), X, 1.45, Z);
  m.rotation.y = rnd() * 3;
  box(0.9, 1.5, 0.1, '#2a1a10', X, 0.75, Z + 1.9);
  circles.push({ x: X, z: Z, r: 2.1 });
}
function campfire(X, Z) {
  for (let i = 0; i < 4; i++) {
    const l = add(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.1, 6), mat('#4a2f1c')), X + Math.cos(i * 1.57) * 0.35, 0.2, Z + Math.sin(i * 1.57) * 0.35);
    l.rotation.z = Math.PI / 2; l.rotation.y = i * 1.57 + 0.8;
  }
  add(new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.1, 6), glowMat('#ff8a2a', 1)), X, 0.8, Z, false);
  circles.push({ x: X, z: Z, r: 0.8 });
}
function oasisAt(X, Z, r, rnd) {
  const disc = (rr, color, y, glow) => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(rr, 30), glow || mat(color));
    m.rotation.x = -Math.PI / 2; add(m, X, y, Z, false); return m;
  };
  disc(r + 4.5, '#86ad4a', 0.03);
  disc(r + 1.6, '#a98d54', 0.045);
  disc(r, '#2e8aa8', 0.07, new THREE.MeshLambertMaterial({ color: '#2e8aa8', emissive: '#0b2f3a', emissiveIntensity: 0.35 }));
  circles.push({ x: X, z: Z, r: r - 0.7 });
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * 6.28 + rnd() * 0.4, d = r + 1.8 + rnd() * 4;
    palm(X + Math.cos(a) * d, Z + Math.sin(a) * d);
  }
  for (let i = 0; i < 12; i++) { const a = rnd() * 6.28; reed(X + Math.cos(a) * (r + 0.2 + rnd() * 0.9), Z + Math.sin(a) * (r + 0.2 + rnd() * 0.9)); }
  for (let i = 0; i < 6; i++) { const a = rnd() * 6.28, d = r + 2 + rnd() * 3.5; add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.55 + rnd() * 0.3, 0), mat('#4f8a3a')), X + Math.cos(a) * d, 0.35, Z + Math.sin(a) * d); }
}
function buildDesertRealm(def, rnd) {
  const D = def.desert, main = group, later = [];
  group = new THREE.Group();
  const lift = (x, z, fn) => { const n = group.children.length; fn(); const y = groundH(x, z); if (y) for (let i = n; i < group.children.length; i++) group.children[i].position.y += y; };
  const stone = '#d9bf8a', dark = '#b99a64';
  // dağ sıraları (harita kenarında duvar gibi; içeriden de görünür)
  for (const [x, z, s] of D.mountains) lift(x, z, () => sandMountain(x, z, s, rnd));
  // mağara / zindan girişi
  { const [cx, cz] = D.cave;
    lift(cx, cz, () => {
      sandMountain(cx - 8, cz - 5, 6.6, rnd); sandMountain(cx + 8, cz - 5, 6.6, rnd); sandMountain(cx, cz - 11, 9, rnd);
      box(1.5, 6.2, 1.6, '#9a7a52', cx - 4, 3.1, cz - 3.2); box(1.5, 6.2, 1.6, '#9a7a52', cx + 4, 3.1, cz - 3.2);
      box(10.6, 1.5, 2, '#8a6a44', cx, 6.9, cz - 3.2);
      add(new THREE.Mesh(new THREE.BoxGeometry(6.8, 6, 0.2), new THREE.MeshBasicMaterial({ color: '#070504' })), cx, 3, cz - 3, false);
      torchPost(cx - 5.2, cz - 0.8); torchPost(cx + 5.2, cz - 0.8);
      bones(cx - 2, cz + 0.5); bones(cx + 2.4, cz + 1); bones(cx, cz + 3);
      colliders.push({ x0: cx - 4.6, z0: cz - 4.4, x1: cx + 4.6, z1: cz - 2.4 });
    });
    later.push(['s_kafatasi', cx - 6.5, cz + 1.5], ['s_kafatasi', cx + 6.5, cz + 1.5]); }
  // tapınaklar
  for (const [tx, tz, kind] of D.temples) lift(tx, tz, () => {
    if (kind === 'main') {
      box(22, 0.12, 17, '#cdb078', tx, 0.06, tz); box(18, 0.12, 13, '#d6bb82', tx, 0.15, tz - 0.5);
      const broken = new Set(['-2,1', '1,-1', '2,1']), ok = (k, sg) => !broken.has(`${k},${sg}`);
      for (const sg of [-1, 1]) for (let k = -2; k <= 2; k++) templeColumn(tx + k * 4, tz + sg * 5.5, ok(k, sg) ? 5.6 : 2.6, stone);
      for (const sg of [-1, 1]) for (let k = -2; k < 2; k++) if (ok(k, sg) && ok(k + 1, sg)) box(4.2, 0.7, 1.4, dark, tx + k * 4 + 2, 6.35, tz + sg * 5.5);
      for (const sx of [-1, 1]) { box(7.4, 6, 1.2, stone, tx + sx * 6.3, 3, tz - 8.2); colliders.push({ x0: tx + sx * 6.3 - 3.7, z0: tz - 8.8, x1: tx + sx * 6.3 + 3.7, z1: tz - 7.6 }); }
      box(5.2, 1.4, 1.4, dark, tx, 6.6, tz - 8.2);
      box(3, 1.1, 2, dark, tx, 0.55, tz - 6); add(new THREE.Mesh(new THREE.OctahedronGeometry(0.8, 0), glowMat('#ffd25a', 1)), tx, 2.4, tz - 6, false).scale.set(0.8, 1.5, 0.8);
      circles.push({ x: tx, z: tz - 6, r: 1.9 });
      for (let i = 0; i < 3; i++) box(8 - i * 1.4, 0.2, 1.1, stone, tx, 0.1 + i * 0.1, tz + 9 + i * 0.9 - 1.8);
      later.push(['s_isik', tx - 11, tz - 9], ['s_isik', tx + 11, tz - 9], ['s_isik', tx - 11, tz + 9], ['s_isik', tx + 11, tz + 9],
        ['ejder_heykeli', tx - 4, tz + 11], ['ejder_heykeli', tx + 4, tz + 11], ['c_catlak', tx, tz + 1.5]);
    } else {
      // çöken tapınak: halka sütunlar, devrilmiş parçalar, ortada heykel
      box(17, 0.12, 17, '#c6a870', tx, 0.06, tz);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * 6.28 + 0.2, x = tx + Math.cos(a) * 7.5, z = tz + Math.sin(a) * 7.5;
        if (i % 3 === 2) { const c = add(new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 3.6, 9), mat(stone)), x, 0.55, z); c.rotation.z = Math.PI / 2; c.rotation.y = a; circles.push({ x, z, r: 1.4 }); }
        else templeColumn(x, z, 1.8 + ((i * 37) % 28) / 10, stone);
      }
      for (let i = 0; i < 6; i++) { const a = rnd() * 6.28, d = 9 + rnd() * 3; add(new THREE.Mesh(new THREE.BoxGeometry(1.2 + rnd(), 0.7, 1 + rnd()), mat(dark)), tx + Math.cos(a) * d, 0.3, tz + Math.sin(a) * d).rotation.y = rnd() * 3; }
      later.push(['ejder_heykeli', tx, tz], ['s_isik', tx - 10, tz - 6], ['s_isik', tx + 9, tz + 7], ['harabe_kapi', tx - 9, tz + 8]);
    }
  });
  // vaha
  lift(D.oasis[0], D.oasis[1], () => oasisAt(D.oasis[0], D.oasis[1], D.oasis[2], rnd));
  // çöl köyü
  { const [vx, vz] = D.village, wall = '#e0c89a';
    lift(vx, vz, () => {
      const roofs = ['#a8653a', '#c9a35a', '#8a6440'];
      [[-20, 13, 6, 5, 3.6], [-10, 12, 7, 5.5, 4.1], [0, 14, 6, 5, 3.4], [-19, 37, 6.5, 5, 3.8], [-8, 38, 7, 5.5, 3.6], [1, 36, 6, 5, 3.4]]
        .forEach(([x, z, w, d], i) => modelProp('koy_evi', x + w / 2, z + d / 2, rnd, z > 25 ? Math.PI : 0));   // kullanıcının köy evi modeli (eski kerpiç evlerin yerine)
      stall(-6.5, 16.8, '#c9482f', '#f4efe4', ['#c0392b', '#2f6fb0', '#c0392b']);
      // kuyu
      add(new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.4, 0.9, 10), mat('#a8906a')), -10, 0.45, 20.5);
      add(new THREE.Mesh(new THREE.CircleGeometry(1.0, 10), new THREE.MeshBasicMaterial({ color: '#10242c' })), -10, 0.92, 20.5, false).rotation.x = -Math.PI / 2;
      circles.push({ x: -10, z: 20.5, r: 1.5 });
      // demirci ocağı ve örs
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 1.0, 8), mat('#6d665c')), -15.8, 0.5, 32.2);
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.1, 8), new THREE.MeshBasicMaterial({ color: '#ff6a1f' })), -15.8, 1.02, 32.2, false);
      box(1.2, 0.5, 0.5, '#3a3d42', -11.6, 0.95, 32.4); box(0.5, 0.5, 0.5, '#5a3d24', -11.6, 0.25, 32.4);
      circles.push({ x: -15.8, z: 32.2, r: 1.2 }, { x: -11.6, z: 32.4, r: 0.8 });
      for (const [x, z] of [[-22.5, 21.5], [-22.5, 28.5], [3.5, 21.5], [3.5, 28.5]]) torchPost(x, z);
      for (const [x, z] of [[-25, 17], [-24, 33], [6, 18], [6, 33], [-14.5, 19], [-1.5, 32]]) palm(x, z);
      for (const [x, z] of [[-3, 21.8], [-14, 30]]) cactus(x, z);
    }); }
  // boss savaş alanı
  { const [ax, az, ar] = D.arena;
    lift(ax, az, () => {
      const f = new THREE.Mesh(new THREE.CircleGeometry(ar, 36), mat('#b0804c')); f.rotation.x = -Math.PI / 2; add(f, ax, 0.035, az, false);
      const ring = new THREE.Mesh(new THREE.RingGeometry(5.2, 5.8, 40), glowMat('#ff7a2a', 0.8)); ring.rotation.x = -Math.PI / 2; add(ring, ax, 0.06, az, false);
      const ring2 = new THREE.Mesh(new THREE.RingGeometry(ar - 0.8, ar, 40), mat('#8a5a30')); ring2.rotation.x = -Math.PI / 2; add(ring2, ax, 0.05, az, false);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * 6.28;
        if (Math.abs(Math.atan2(Math.sin(a - Math.PI), Math.cos(a - Math.PI))) < 0.62) continue;   // batıdaki giriş açık
        const x = ax + Math.cos(a) * (ar - 1), z = az + Math.sin(a) * (ar - 1);
        if (i % 3 === 0) templeColumn(x, z, 5.8, '#c9a870'); else pillar(x, z, '#c9a870', true);
      }
      for (const [dx, dz] of [[-8.5, -8.5], [-8.5, 8.5], [9, -8], [9, 8]]) brazier(ax + dx, az + dz);
      for (const [dx, dz] of [[-3, -6], [5, 7], [10, 0], [-2, 9]]) bones(ax + dx, az + dz);
    });
    later.push(['s_nobetci', ax - ar - 2, az - 5], ['s_nobetci', ax - ar - 2, az + 5], ['c_catlak', ax, az], ['ejder_heykeli', ax + ar - 1.5, az]); }
  // haydut kampı
  { const [kx, kz] = D.camp;
    lift(kx, kz, () => {
      for (const [dx, dz] of [[-5, -3], [4, -4], [-4, 5], [5, 4]]) tent(kx + dx, kz + dz, rnd);
      campfire(kx, kz);
      barrel(kx + 1.8, kz - 1.2, false); barrel(kx + 2.6, kz - 0.4, false); crate(kx - 1.8, kz + 1.4, 0.9, false); crate(kx - 2.6, kz + 2.1, 0.7, false);
      for (const [dx, dz] of [[-8, 0], [0, -8], [8, 0], [0, 8]]) deadBush(kx + dx, kz + dz);
    }); }
  const g = group; group = main;
  group.add(mergeStatic(g));
  for (const [n, x, z, rot] of later) { modelProp(n, x, z, rnd, rot); group.children[group.children.length - 1].position.y = groundH(x, z); }
  // kuru çöl ağaçları (kullanıcının çöl modelinden): ayrı tohumlu rastgele dağılım, yapılardan uzak
  { let st = 90210; const r2 = () => ((st = (st * 1664525 + 1013904223) >>> 0) / 4294967296);
    const names = ['col_agac1', 'col_agac2', 'col_agac3', 'col_agac4'], put = [];
    for (let tries = 0; tries < 400 && put.length < 34; tries++) {
      const x = -26 + r2() * 104, z = -22 + r2() * 98;
      if (desertBlocked(D, x, z) || put.some((q) => Math.hypot(q[0] - x, q[1] - z) < 7)) continue;
      put.push([x, z]);
      modelProp(names[(r2() * 4) | 0], x, z, r2);
      group.children[group.children.length - 1].position.y = groundH(x, z);
    } }
}
// rastgele süslerin yapıların üstüne gelmemesi için engeller
function desertBlocked(D, x, z) {
  if (Math.hypot(x - D.village[0], z - D.village[1]) < D.village[2] + 5) return true;
  if (Math.hypot(x - D.oasis[0], z - D.oasis[1]) < D.oasis[2] + 9) return true;
  if (Math.hypot(x - D.arena[0], z - D.arena[1]) < D.arena[2] + 4) return true;
  if (Math.hypot(x - D.camp[0], z - D.camp[1]) < 10) return true;
  if (Math.hypot(x - D.cave[0], z - D.cave[1] + 4) < 14) return true;
  for (const t of D.temples) if (Math.hypot(x - t[0], z - t[1]) < 15) return true;
  for (const m of D.mountains) if (Math.hypot(x - m[0], z - m[1]) < m[2] * 1.1) return true;
  return false;
}

// ışınlanma kapısı parıltısı (Metin2 geçidi gibi): zeminde dönen ışık halkaları, yukarı akan ışık sütunu, yükselen kıvılcımlar
const portalFx = [];
let glowTexC = null, beamTexC = null;
function glowTex() {
  if (glowTexC) return glowTexC;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.35, 'rgba(170,220,255,0.55)'); gr.addColorStop(1, 'rgba(120,190,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return (glowTexC = new THREE.CanvasTexture(c));
}
function beamTex() {
  if (beamTexC) return beamTexC;
  const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, 'rgba(160,215,255,0)'); gr.addColorStop(0.55, 'rgba(160,215,255,0.35)'); gr.addColorStop(1, 'rgba(230,248,255,0.95)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 256);
  for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(255,255,255,0.16)'; g.fillRect(i * 8 + 2, 0, 2, 256); }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; return (beamTexC = t);
}
function portalGlow(X, Z, color = '#8fd0ff', soft = false) {   // soft: ışık sütunu ve kıvılcımlar soluk (arkasındaki portal görünsün)
  const g = new THREE.Group(); g.position.set(X, 0, Z);
  const add0 = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false };
  const disc = new THREE.Mesh(new THREE.CircleGeometry(3.3, 40), new THREE.MeshBasicMaterial({ map: glowTex(), color, opacity: 0.95, ...add0 })); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.1; if (soft) disc.scale.setScalar(0.8);
  const r1 = new THREE.Mesh(new THREE.RingGeometry(2.0, 2.25, 48), new THREE.MeshBasicMaterial({ color, opacity: 0.85, ...add0 })); r1.rotation.x = -Math.PI / 2; r1.position.y = 0.12;
  const r2 = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.32, 6), new THREE.MeshBasicMaterial({ color: '#e8f6ff', opacity: 0.9, ...add0 })); r2.rotation.x = -Math.PI / 2; r2.position.y = 0.14;
  const bt = beamTex();
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.9, 7, 28, 1, true), new THREE.MeshBasicMaterial({ map: bt, color, opacity: 0.8, ...add0 })); beam.position.y = 3.5;
  const N = 46, pp = new Float32Array(N * 3), ph = [];
  for (let i = 0; i < N; i++) ph.push({ a: Math.random() * 6.283, r: 0.4 + Math.random() * 1.7, y: Math.random() * 6, sp: 0.6 + Math.random() * 1.1 });
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  const pts = new THREE.Points(pg, new THREE.PointsMaterial({ map: glowTex(), color: soft ? '#c98bff' : '#ffffff', size: soft ? 0.16 : 0.5, opacity: 0.95, sizeAttenuation: true, ...add0 }));
  pts.frustumCulled = false;
  g.add(disc, r1, r2, beam, pts); group.add(g);
  portalFx.push({ soft, disc, r1, r2, beam, bt, pts, pp, ph, ph0: Math.random() * 6 });
}
// Kristal Boşluk Portalı (kullanıcının modeli): girdabı döner, kristalleri nabız gibi atar, içine kıvılcım çekilir. (X, Z)'de durur, (dx, dz) yönüne bakar
const voidFx = [];
const gateFx = [];   // Zindan Portalı girdabı
const VOID_MAT = (c1 = '0.32, 0.12, 1.0', c2 = '1.0, 0.35, 1.0') => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: { value: 0 } },
  vertexShader: 'varying vec2 v; void main(){ v = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec2 v; uniform float t;
    void main(){ float r = length(v); if (r > 1.0) discard; float a = atan(v.y, v.x), s = log(r + 0.05);
      float w = pow(0.5 + 0.5 * sin(a * 3.0 + s * 5.0 + t * 2.2), 5.0) + 0.6 * pow(0.5 + 0.5 * sin(a * 5.0 + s * 8.0 + t * 3.1), 8.0);
      float k = smoothstep(1.0, 0.72, r) * smoothstep(0.02, 0.35, r); vec3 c = mix(vec3(${c1}), vec3(${c2}), w);
      gl_FragColor = vec4(c * (w * 0.75 + 0.10) * k, 1.0); }` });
function voidPortal(X, Z, dx, dz, H = 4.6) {
  const w = new THREE.Group(), host = group, k = H / 1.849; w.position.set(X, groundH(X, Z), Z); w.rotation.y = Math.atan2(dx, dz); host.add(w);
  loadModel('models/props/void_portali.glb').then((src) => {
    if (host !== group) return;
    const m = src.clone(true); m.scale.setScalar(k); const mats = [];
    m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.userData.shared = true; if (o.material.emissiveMap) mats.push(o.material); } });
    const sw = new THREE.Mesh(new THREE.CircleGeometry(1, 40), VOID_MAT()); sw.scale.set(0.31 * k, 0.42 * k, 1); sw.position.set(0, 0.79 * k, -0.3 * k);
    const N = 30, pp = new Float32Array(N * 3), pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
    const pts = new THREE.Points(pg, new THREE.PointsMaterial({ map: glowTex(), color: '#d77bff', size: 0.2, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })); pts.frustumCulled = false;
    w.add(m, sw, pts); voidFx.push({ w, X, Z, k, sw, mats, pts, pp, ph: Array.from({ length: N }, () => [Math.random() * 6.283, Math.random(), 0.25 + Math.random() * 0.3]) });
  }).catch((e) => console.warn('Portal modeli yüklenemedi', e));
}
// Zindan Portalı (kullanıcının modeli): kemerin içinde mavi girdap döner; önü 'rot' yönüne bakar (0 = +z)
function dungeonGate(X, Z, rot = 0, H = 8) {
  const w = new THREE.Group(), host = group, k = H / 1.58; w.position.set(X, groundH(X, Z), Z); w.rotation.y = rot; host.add(w);
  const c = Math.abs(Math.cos(rot)), s = Math.abs(Math.sin(rot)), hx = (0.95 * c + 0.55 * s) * k, hz = (0.95 * s + 0.55 * c) * k; colliders.push({ x0: X - hx, z0: Z - hz, x1: X + hx, z1: Z + hz });
  loadModel('models/props/zindan_portali.glb').then((src) => {
    if (host !== group) return;
    const m = src.clone(true); m.scale.setScalar(k); m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.userData.shared = true; } });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.78), new THREE.MeshBasicMaterial({ color: '#050a1c', side: THREE.DoubleSide })); back.scale.setScalar(k); back.position.set(0, 0.58 * k, -0.22 * k);
    const sw = new THREE.Mesh(new THREE.CircleGeometry(1, 40), VOID_MAT('0.08, 0.30, 1.0', '0.45, 0.95, 1.0')); sw.scale.set(0.33 * k, 0.37 * k, 1); sw.position.set(0, 0.62 * k, -0.2 * k);
    w.add(m, back, sw); gateFx.push({ sw });
  }).catch((e) => console.warn('Zindan Portalı yüklenemedi', e));
}
function updateVoidFx(t) {
  for (const f of voidFx) {
    f.w.position.y = groundH(f.X, f.Z);   // model haritalarında zemin yüksekliği sonradan iner
    f.sw.material.uniforms.t.value = t; for (const m of f.mats) m.emissiveIntensity = 1.25 + Math.sin(t * 1.8) * 0.35;
    f.ph.forEach(([a0, p0, sp], i) => { const u = (p0 + t * sp) % 1, r = (1 - u) * 0.62 + 0.03, a = a0 + u * 5 + t * 0.3; f.pp[i * 3] = Math.cos(a) * r * f.k; f.pp[i * 3 + 1] = (0.79 + Math.sin(a) * r * 1.05) * f.k; f.pp[i * 3 + 2] = (-0.27 + (1 - u) * 0.55) * f.k; });
    f.pts.geometry.attributes.position.needsUpdate = true;
  }
}
function updatePortalFx(t) {
  for (const f of portalFx) {
    f.r1.rotation.z = t * 0.7; f.r2.rotation.z = -t * 1.3;
    const k = 1 + Math.sin(t * 2 + f.ph0) * 0.06; f.r1.scale.setScalar(k); f.disc.material.opacity = 0.75 + Math.sin(t * 2.4 + f.ph0) * 0.2;
    f.bt.offset.x = t * 0.15; f.beam.material.opacity = (0.65 + Math.sin(t * 3 + f.ph0) * 0.15) * (f.soft ? 0.12 : 1); f.beam.rotation.y = t * 0.4;
    for (let i = 0; i < f.ph.length; i++) {
      const q = f.ph[i], y = (q.y + t * q.sp) % 6.5, a = q.a + t * 0.9;
      f.pp[i * 3] = Math.cos(a) * q.r * (1 - y / 9); f.pp[i * 3 + 1] = 0.2 + y; f.pp[i * 3 + 2] = Math.sin(a) * q.r * (1 - y / 9);
    }
    f.pts.geometry.attributes.position.needsUpdate = true;
  }
}
function portalMesh(X, Z, color) {
  const g = new THREE.Group();
  const stone = mat('#6a6e78');
  const l = new THREE.Mesh(new THREE.BoxGeometry(0.8, 5, 0.8), stone); l.position.set(0, 2.5, -2.2);
  const r = new THREE.Mesh(new THREE.BoxGeometry(0.8, 5, 0.8), stone); r.position.set(0, 2.5, 2.2);
  const top = new THREE.Mesh(new THREE.BoxGeometry(1, 0.8, 5.4), stone); top.position.set(0, 5.2, 0);
  const field = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 4.6), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }));
  field.rotation.y = Math.PI / 2; field.position.y = 2.4;
  g.add(l, r, top, field);
  g.visible = false;   // eski kutu çerçeve gizli; yerine kullanıcının taş kapı modeli
  g.position.set(X, 0, Z);
  group.add(g);
  // haritanın içine bakan Kristal Boşluk Portalı (eski taş kapının yerine; onun dosyası mobs/tas_kapi.glb duruyor); önünde mor ışık halkaları
  const mid = (BOUNDS.min + BOUNDS.max) / 2, ax = Math.abs(X - mid) >= Math.abs(Z - mid), sx = ax ? Math.sign(X - mid) || 1 : 0, sz = ax ? 0 : Math.sign(Z - mid) || 1;
  portalGlow(X - sx * 1.2, Z - sz * 1.2, '#b06bff', true);
  voidPortal(X + sx * 1.6, Z + sz * 1.6, -sx, -sz, 5.6);
  return { group: g, field };
}

// ---------- ana fonksiyon ----------
// def: maps.json içindeki harita; sonuç: geçit listesi ve NPC'ler
// köyün binlerce sabit parçası malzemeye göre birleştirilir: telefonda çizim sayısı azalır
function mergeStatic(root) {
  root.updateMatrixWorld(true);
  const out = new THREE.Group(), buckets = new Map(), keep = [];
  root.traverse((o) => {
    if (!o.isMesh) { if (o !== root && (o.isLight || o.isSprite)) keep.push(o); return; }
    const key = o.material.uuid + (o.castShadow ? 's' : '');
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (!g.attributes.normal) g.computeVertexNormals();
    g.applyMatrix4(o.matrixWorld);
    if (!buckets.has(key)) buckets.set(key, { mat: o.material, cast: o.castShadow, list: [] });
    buckets.get(key).list.push(g);
  });
  for (const b of buckets.values()) {
    const g = mergeGeometries(b.list, false); if (!g) continue;
    const m = new THREE.Mesh(g, b.mat); m.castShadow = b.cast; m.receiveShadow = true; out.add(m);
    for (const x of b.list) x.dispose();
  }
  for (const l of keep) { const p = new THREE.Vector3(); l.getWorldPosition(p); l.parent.remove(l); l.position.copy(p); out.add(l); }
  return out;
}
// ---------- vahşi haritalarda tepeler (3D arazi) ----------
// tohumdan her açılışta aynı çıkan yumuşak tepeler; yol, geçit, doğuş ve harita kenarı düz kalır
const HILL_AMP = { rocky: 6, snow: 6.5, volcanic: 6, dragon_valley: 7, dark_throne: 5, demon: 8, castle: 4, ruins: 4, desert_dunes: 3.5, desert_realm: 4.6,
  desert_canyon: 5, pine_forest: 3.5, forest_mist: 3, swamp: 1.2, ice_cave: 2.5 };
function makeHills(def, rnd, bmin, bmax) {
  const amp = (HILL_AMP[def.theme] || 0) * 2.0; if (!amp) return null;
  const N = 48, lat = new Float32Array(N * N);
  for (let i = 0; i < lat.length; i++) lat[i] = rnd();
  const sm = (t) => t * t * (3 - 2 * t);
  const vn = (x, z) => {
    const xi = Math.floor(x), zi = Math.floor(z), tx = sm(x - xi), tz = sm(z - zi);
    const g = (a, b) => lat[((a % N) + N) % N * N + ((b % N) + N) % N];
    return (g(xi, zi) * (1 - tx) + g(xi + 1, zi) * tx) * (1 - tz) + (g(xi, zi + 1) * (1 - tx) + g(xi + 1, zi + 1) * tx) * tz;
  };
  const cell = 1.5, x0 = bmin - 35, z0 = bmin - 35, nx = Math.ceil((bmax - bmin + 70) / cell) + 1, nz = nx;
  const h = new Float32Array(nx * nz);
  const flats = [[def.spawn[0], def.spawn[1], 12], ...def.portals.map((p) => [p.x, p.z, 11])];
  if (def.desert) {   // köy, vaha, tapınaklar, mağara girişi, boss alanı ve kamp düz kalır (yapılar yere oturur)
    const D = def.desert;
    flats.push([D.village[0], D.village[1], D.village[2] + 3], [D.oasis[0], D.oasis[1], D.oasis[2] + 9], [D.cave[0], D.cave[1], 13], [D.arena[0], D.arena[1], D.arena[2] + 3], [D.camp[0], D.camp[1], 9]);
    for (const t of D.temples) flats.push([t[0], t[1], 13]);
  }
  const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const x = x0 + (i + 0.5) * cell, z = z0 + (j + 0.5) * cell;
    let n = vn(x / 38, z / 38) * 0.62 + vn(x / 16 + 7, z / 16 + 3) * 0.28 + vn(x / 7 + 2, z / 7 + 9) * 0.1;
    n = Math.max(0, n - 0.32) / 0.68;                             // düz ovalar arasında tepeler
    let m = ss(6, 15, Math.abs(z - 25));                          // ana yol düz
    const d = Math.min(x - bmin, bmax - x, z - bmin, bmax - z);
    m *= ss(2, 12, d);                                            // harita kenarı (duvar) düz
    for (const [fx, fz, r] of flats) m *= ss(r * 0.5, r * 1.6, Math.hypot(x - fx, z - fz));
    h[i * nz + j] = n * amp * m * 10;                             // dm cinsinden (hScale 0.1)
  }
  return { cell, x0, z0, nx, nz, h, hScale: 0.1, block: new Uint8Array(nx * nz), core: new Uint8Array(nx * nz), cx: 0, cz: 0 };
}
// harita modeli (tek parça diorama) + çevresindeki yumuşak tepe eteği; yükseklik verisi gelince konumlar oturur
function buildModelMap(def, th, onReady) {
  const M = def.model, holder = new THREE.Group(), token = {};
  holder.userData.token = token; group.add(holder);
  const base = `models/maps/${M.file}`, glb = `models/maps/${MQ === 0 && M.lod ? M.lod : M.file}`;
  fetch(base + '.json').then((r) => r.json()).then((d) => {
    if (group !== holder.parent) return;   // bu arada harita değişti
    const n = d.nx * d.nz, h = new Float32Array(d.h);
    HM = { ...d, h, block: unRle(d.block, n), core: unRle(d.core, n), cx: M.x, cz: M.z };
    // etek örgüsü: adanın dışında yerden kenara yükselen toprak; modelin kendi yüzeyinin altına gömülür
    if (M.noSkirt) { if (onReady) onReady(); return M.chunks ? loadChunks() : loadArenaModel(); }
    const step = 2, sx = Math.floor((d.nx - 1) / step), sz = Math.floor((d.nz - 1) / step);
    const geo = new THREE.PlaneGeometry(sx * step * d.cell, sz * step * d.cell, sx, sz);
    geo.rotateX(-Math.PI / 2);
    const P = geo.attributes.position, ox = M.x + d.x0 + (sx * step * d.cell) / 2 + d.cell / 2, oz = M.z + d.z0 + (sz * step * d.cell) / 2 + d.cell / 2;
    for (let k = 0; k < P.count; k++) {
      const wx = P.getX(k) + ox, wz = P.getZ(k) + oz, c = hmCell(wx, wz);
      P.setY(k, c >= 0 && HM.core[c] ? groundH(wx, wz) - 2.5 : groundH(wx, wz) - 0.03);
    }
    geo.computeVertexNormals();
    if (th.snow) for (let k = 0; k < P.count; k++) if (P.getY(k) < 1.5) geo.attributes.normal.setXYZ(k, 0, 1, 0);   // düz kar eteği: model kenarında gri şerit kalmaz
    const tex = groundTex(th.ground, th.ground2, !!th.snow);
    const skirt = new THREE.Mesh(geo, th.snow ? new THREE.MeshStandardMaterial({ map: tex, color: '#f4f8ff', roughness: 0.92, metalness: 0 }) : new THREE.MeshLambertMaterial({ map: tex }));
    skirt.position.set(ox, 0, oz); skirt.receiveShadow = true;
    holder.add(skirt);
    if (onReady) onReady();
    function loadChunks() {
      // parçalı harita: model bütün olarak değil, oyuncu yaklaştıkça parça parça gelir
      return loadManifest('models/maps/' + M.chunks).then((man) => {
        if (group !== holder.parent) return;
        const root = new THREE.Group(); root.scale.setScalar(M.scale); root.position.set(M.x, -d.y0 * M.scale, M.z);
        holder.add(root);
        streamer = new MapStreamer({ manifest: man, root, cx: M.x, cz: M.z, scale: M.scale });
      });
    }
    function loadArenaModel() {
      return loadModel(glb + '.glb').then((src) => {
        if (group !== holder.parent) return;
        const m = src.clone(true);
        m.scale.setScalar(M.scale);
        m.position.set(M.x, -d.y0 * M.scale, M.z);
        m.traverse((o) => { if (o.isMesh) { o.receiveShadow = true; o.castShadow = false; o.userData.shared = true; } });
        holder.add(m);
        if (M.fx === 'crimson') crimsonFx(m, holder, M);
      });
    }
    if (M.noSkirt) return;
    if (M.chunks) return loadChunks();
    return loadModel(glb + '.glb').then((src) => {
      if (group !== holder.parent) return;
      const m = src.clone(true);
      m.scale.setScalar(M.scale);
      m.position.set(M.x, -d.y0 * M.scale, M.z);
      m.traverse((o) => { if (o.isMesh) { o.receiveShadow = true; o.castShadow = false; o.userData.shared = true; if (o.material) o.material.side = THREE.DoubleSide; } });
      holder.add(m);
    });
  }).catch((e) => console.warn('Harita modeli yüklenemedi:', M.file, e));
}

// köyün içine konan büyük yapı (Dağ Konağı): parça parça gelir; ızgarası yalnız kendi alanında zemin yüksekliği ve engel verir. back: kapısı kuzeye (-z) bakar
function placeBuilding(def, B) {
  const host = group, k = B.scale / B.base;
  fetch(`models/maps/${B.file}.json`).then((r) => r.json()).then((d) => {
    if (host !== group) return;
    const n = d.nx * d.nz; let h = new Float32Array(d.h), block = unRle(d.block, n), x0 = d.x0, z0 = d.z0;
    if (B.back) { h = h.reverse(); block = block.reverse(); x0 = -(d.x0 + d.nx * d.cell); z0 = -(d.z0 + d.nz * d.cell); }
    HM = { nx: d.nx, nz: d.nz, cell: d.cell * k, x0: x0 * k, z0: z0 * k, h, hScale: d.hScale * k, block, core: new Uint8Array(n), cx: B.x, cz: B.z };
    return loadManifest(`models/maps/${B.file}/manifest.json`).then((man) => {
      if (host !== group) return;
      const root = new THREE.Group(); root.scale.setScalar(B.scale); root.position.set(B.x, -d.y0 * B.scale, B.z); if (B.back) root.rotation.y = Math.PI; host.add(root);
      streamer = new MapStreamer({ manifest: man, root, cx: B.x, cz: B.z, scale: B.scale, flip: B.back });
    });
  }).catch((e) => console.warn('Yapı yüklenemedi', B.file, e));
}

// ---------- Crimson Dragon arenası: hareketli lav, rün parıltısı, kor, enerji dalgaları, ışık huzmeleri, gökte ejder siluetleri ----------
function glowTexture(inner = 'rgba(255,255,255,1)') {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, inner); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function beamTexture() {
  const c = document.createElement('canvas'); c.width = 32; c.height = 128; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 128);
  const gx = g.createLinearGradient(0, 0, 32, 0); gx.addColorStop(0, 'rgba(0,0,0,1)'); gx.addColorStop(0.5, 'rgba(0,0,0,0)'); gx.addColorStop(1, 'rgba(0,0,0,1)');
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = gx; g.fillRect(0, 0, 32, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function lavaMaterial(src) {
  const tex = src && src.map ? src.map : null;
  const mat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 }, uTex: { value: tex } }]), fog: true,
    vertexShader: `varying vec2 vUv;
      #include <fog_pars_vertex>
      void main(){ vUv = uv; vec4 mvPosition = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `uniform float uTime; uniform sampler2D uTex; varying vec2 vUv;
      #include <fog_pars_fragment>
      void main(){
        float a = texture2D(uTex, vUv*0.7 + vec2(uTime*0.020, uTime*0.012)).r;
        float b = texture2D(uTex, vUv*1.3 - vec2(uTime*0.015, -uTime*0.020)).r;
        float c = texture2D(uTex, vUv*2.9 + vec2(sin(uTime*0.1+vUv.y*3.0)*0.02, uTime*0.03)).r;
        float h = a*0.45 + b*0.35 + c*0.2;
        float crust = smoothstep(0.50, 0.68, h);
        vec3 hot = mix(vec3(1.0,0.80,0.22), vec3(1.0,0.26,0.03), smoothstep(0.15,0.55,1.0-h));
        vec3 col = mix(hot, vec3(0.10,0.015,0.012), crust*0.9);
        col *= 0.85 + 0.25*sin(uTime*1.4 + h*9.0);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  return mat;
}
function crimsonFx(model, holder, M) {
  const low = MQ === 0, anims = [], cx = M.x, cz = M.z, FY = 3.2;
  const rocks = [], flames = [], runes = [], portals = [];
  let lava = null;
  model.traverse((o) => {
    if (!o.isMesh) return;
    const n = o.name || '', mname = n.split('__')[1] || '';
    if (mname === 'Lava') { o.material = lava = lavaMaterial(o.material); o.castShadow = false; o.receiveShadow = false; }
    else if (/^Rune|^SpawnRune/.test(mname)) { o.material = o.material.clone(); o.material.polygonOffset = true; o.material.polygonOffsetFactor = -3; o.material.polygonOffsetUnits = -3; runes.push(o); }
    else if (mname === 'Flame') { o.material = o.material.clone(); flames.push(o); }
    else if (/^FloatRock/.test(mname)) { rocks.push({ o, ph: Math.random() * 6.28, amp: 0.6 + Math.random() * 0.9, sp: 0.2 + Math.random() * 0.3 }); }
    else if (/^Portal/.test(mname)) { o.material = o.material.clone(); o.material.depthWrite = false; o.renderOrder = 4; portals.push(o); }
    if (n.startsWith('Cast_') && !low) o.castShadow = true;
  });
  // kor: yükselen ateş parçacıkları
  const NP = low ? 160 : 420, pos = new Float32Array(NP * 3), vel = new Float32Array(NP * 3);
  const seed = (i, fresh) => {
    const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 85;
    pos[i * 3] = cx + Math.cos(a) * r; pos[i * 3 + 1] = fresh ? Math.random() * 40 : 0.3; pos[i * 3 + 2] = cz + Math.sin(a) * r;
    vel[i * 3] = (Math.random() - 0.5) * 0.6; vel[i * 3 + 1] = 1.2 + Math.random() * 2.4; vel[i * 3 + 2] = (Math.random() - 0.5) * 0.6;
  };
  for (let i = 0; i < NP; i++) seed(i, true);
  const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const embers = new THREE.Points(eg, new THREE.PointsMaterial({ map: glowTexture('rgba(255,170,70,1)'), color: '#ff7a2a', size: 0.55, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.9, fog: false }));
  embers.frustumCulled = false; holder.add(embers);
  // kırmızı enerji dalgaları: ana platformda halka halka yayılır
  const waves = [];
  for (let i = 0; i < (low ? 2 : 3); i++) {
    const w = new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 64), new THREE.MeshBasicMaterial({ color: '#ff3a22', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
    w.rotation.x = -Math.PI / 2; w.position.set(cx, FY + 0.14, cz); w.renderOrder = 3; holder.add(w); waves.push(w);
  }
  // volumetrik ışık huzmeleri (çapraz iki düzlem, eklemeli)
  const beams = [];
  if (!low) {
    const bt = beamTexture();
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * 6.283 + 0.3, r = 36 + (i % 2) * 14;
      const g = new THREE.Group(); g.position.set(cx + Math.cos(a) * r, 34, cz + Math.sin(a) * r);
      for (let k = 0; k < 2; k++) {
        const p = new THREE.Mesh(new THREE.PlaneGeometry(9, 76), new THREE.MeshBasicMaterial({ map: bt, color: i % 3 === 0 ? '#ffb070' : '#ff4a2a', transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
        p.rotation.y = k * Math.PI / 2 + i; g.add(p);
      }
      holder.add(g); beams.push(g);
    }
  }
  // gökyüzünde kızıl ejder siluetleri (uzak, koyu): arenanın çevresinde süzülür
  const dragons = [];
  loadModel('models/props/ejder_heykeli.glb').then((src) => {
    if (group !== holder.parent) return;
    for (let i = 0; i < (low ? 1 : 2); i++) {
      const d = src.clone(true);
      const b = new THREE.Box3().setFromObject(d), sz = b.getSize(new THREE.Vector3()), sc = 46 / Math.max(sz.x, sz.y, sz.z);
      d.scale.setScalar(sc);
      d.traverse((o) => { if (o.isMesh) { o.material = new THREE.MeshBasicMaterial({ color: i ? '#1a0508' : '#240608', fog: false }); o.castShadow = false; o.receiveShadow = false; o.userData.shared = true; } });
      const g = new THREE.Group(); g.add(d); d.position.y = -b.min.y * sc - sz.y * sc * 0.5;
      holder.add(g); dragons.push({ g, ph: i * 3.1, r: 125 + i * 35, h: 78 + i * 22, sp: 0.045 - i * 0.012 });
    }
  }).catch(() => {});
  arenaTick = (t) => {
    if (lava) lava.uniforms.uTime.value = t;
    const pulse = 1.6 + Math.sin(t * 1.7) * 0.55;
    for (const r of runes) r.material.emissiveIntensity = pulse;
    for (const f of flames) f.material.emissiveIntensity = 1.4 + Math.sin(t * 9 + f.id) * 0.4 + Math.sin(t * 23 + f.id * 2) * 0.25;
    for (const p of portals) { p.material.opacity = 0.45 + Math.sin(t * 2.2) * 0.12; p.material.emissiveIntensity = 2.2 + Math.sin(t * 3.1) * 0.6; }
    for (const r of rocks) { r.o.position.y = Math.sin(t * r.sp + r.ph) * r.amp; }
    const dt = 1 / 60;
    for (let i = 0; i < NP; i++) {
      pos[i * 3] += (vel[i * 3] + Math.sin(t + i) * 0.25) * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
      if (pos[i * 3 + 1] > 42) seed(i, false);
    }
    eg.attributes.position.needsUpdate = true;
    waves.forEach((w, i) => { const k = ((t * 0.22 + i / waves.length) % 1), s = 1 + k * 25.5; w.scale.set(s, s, s); w.material.opacity = Math.sin(Math.min(1, k * 1.15) * Math.PI) * 0.5 * (1 - k * 0.4); });
    beams.forEach((g, i) => { for (const p of g.children) p.material.opacity = 0.12 + Math.sin(t * 0.6 + i * 1.7) * 0.06; });
    for (const d of dragons) {
      const a = t * d.sp + d.ph; d.g.position.set(cx + Math.cos(a) * d.r, d.h + Math.sin(t * 0.3 + d.ph) * 4, cz + Math.sin(a) * d.r);
      d.g.rotation.y = -a; d.g.rotation.z = Math.sin(t * 0.5 + d.ph) * 0.08;
    }
  };
}
// yönetim panelinden haritaya konan GLB / FBX nesneler (def.props); model boyu "scale" metre olacak şekilde ayarlanır, ayakları yere oturur
const propCache = {};
function loadProp(url) {
  if (!propCache[url]) {
    propCache[url] = /\.fbx$/i.test(url)
      ? import('three/addons/loaders/FBXLoader.js').then(({ FBXLoader }) => new Promise((ok, no) => new FBXLoader().load('/' + url, ok, undefined, no)))
      : loadModel('/' + url);
  }
  return propCache[url];
}
async function addCustomProps(def, grp) {
  for (const p of def.props || []) {
    try {
      const src = await loadProp(p.model);
      if (group !== grp) return;          // harita değişti
      const m = src.clone(true), bb = new THREE.Box3().setFromObject(m), h = Math.max(1e-3, bb.max.y - bb.min.y), k = (p.scale || 1) / h;
      m.scale.setScalar(k);
      m.position.set(-(bb.min.x + bb.max.x) / 2 * k, -bb.min.y * k, -(bb.min.z + bb.max.z) / 2 * k);
      m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
      const holder = new THREE.Group(); holder.add(m);
      holder.rotation.y = p.ry || 0;
      holder.position.set(p.x, (hasGround() ? groundH(p.x, p.z) : 0) + (p.y || 0), p.z);
      grp.add(holder);
      if (p.solid) circles.push({ x: p.x, z: p.z, r: Math.max(0.3, Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) * k / 2 * 0.85) });
    } catch (e) { console.warn('Nesne yüklenemedi', p.model, e); }
  }
}

export function loadMap(scene, def) {
  if (group) {
    scene.remove(group);
    group.traverse((o) => { if (o.geometry && !o.userData.shared) o.geometry.dispose(); });
  }
  if (streamer) { streamer.dispose(); streamer = null; }
  colliders.length = 0; circles.length = 0; wavers.length = 0; flames.length = 0; warLights = 0; waters.length = 0; portalFx.length = 0; voidFx.length = 0; gateFx.length = 0; sways.length = 0; pulses.length = 0; rockQ.length = 0; dynamic = []; HM = null; arenaTick = null; envFx = null;
  group = new THREE.Group();
  const [bmin, bmax] = def.bounds || [-15, 65];
  BOUNDS.min = bmin; BOUNDS.max = bmax;
  const span = bmax - bmin, mid = (bmin + bmax) / 2;
  const th = THEMES[def.theme] || THEMES.village_green;
  const rnd = seededRandom(def.seed || 1);

  scene.background = new THREE.Color(th.sky);
  scene.fog = new THREE.Fog(th.sky, th.fog[0], th.fog[1]);

  // zemin: doğal gürültülü doku (çim, kar, kum, toprak)
  const gsize = span + 70;
  // vahşi haritalar düz değil: yumuşak tepeler (köy, göl, savaş ve zindan haritaları düz kalır)
  if (!def.model && !def.village && !def.safe && !def.hidden) HM = makeHills(def, seededRandom((def.seed || 1) * 13 + 5), bmin, bmax);
  let groundGeo = planeGeo(gsize, gsize);
  if (HM) {
    const seg = Math.round(gsize / 2.5);
    groundGeo = new THREE.PlaneGeometry(gsize, gsize, seg, seg);
    const uv = groundGeo.attributes.uv, P = groundGeo.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * gsize, uv.getY(i) * gsize);
    for (let i = 0; i < P.count; i++) P.setZ(i, groundH(mid + P.getX(i), mid - P.getY(i)));
    groundGeo.computeVertexNormals();
    // gerçekçi zemin: tepelerde açık, vadilerde koyu, dik yamaçlarda kaya rengi, geniş renk lekeleri
    const N = groundGeo.attributes.normal, col = new Float32Array(P.count * 3), rock = new THREE.Color(th.snow ? '#b8c4cc' : def.zemin ? '#b0a4a0' : '#7d7568');
    let hmax = 0.5; for (let i = 0; i < P.count; i++) hmax = Math.max(hmax, P.getZ(i));
    const base = new THREE.Color(1, 1, 1), tmp = new THREE.Color();
    for (let i = 0; i < P.count; i++) {
      const wx = mid + P.getX(i), wz = mid - P.getY(i), hh = P.getZ(i) / hmax;
      const patch = Math.sin(wx * 0.11 + Math.sin(wz * 0.07) * 2) * Math.sin(wz * 0.13 + Math.sin(wx * 0.05) * 2);
      let k = 0.86 + hh * 0.3 + patch * 0.07;
      tmp.copy(base).multiplyScalar(k);
      const steep = Math.min(1, Math.max(0, (0.9 - N.getZ(i)) / 0.18));
      if (steep > 0) tmp.lerp(rock.clone().multiplyScalar(0.9 + patch * 0.1), steep * 0.75);
      col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
    }
    groundGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  const ao = { tex: null, cx: mid, cz: mid, size: gsize };
  const ground = new THREE.Mesh(groundGeo, def.zemin ? tileGroundMaterial(def.zemin, !!HM, ao, MQ === 0) : groundMaterial(groundTex(th.ground, th.ground2, !!th.snow), th, !!HM, ao));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
  add(ground, mid, 0, mid, false);
  // geçitleri birbirine bağlayan ana yol: toprak doku
  { const fg = farGround(th, mid); group.add(fg); }
  if (def.roadRect) { const [x0, x1, z0, z1] = def.roadRect; group.add(softRoad(th, x0, x1, z0, z1, 0.03)); }   // yalnız belirtilen yerde yol
  if (def.surZemin) {   // surun içi: kullanıcının arnavut kaldırımı; meydanı ve yolları da örter (dışarısı haritanın kendi zemini)
    const R = def.villageR - 0.5, geo = new THREE.CircleGeometry(R, 72).rotateX(-Math.PI / 2).translate(25, 0, 25);
    const mt = tileGroundMaterial(def.surZemin, false, ao, MQ === 0); mt.polygonOffset = true; mt.polygonOffsetFactor = -3; mt.polygonOffsetUnits = -6;
    const disk = new THREE.Mesh(geo, mt); disk.position.y = 0.036; disk.receiveShadow = true; group.add(disk);
  }
  if (!def.noRoad) { const rd = softRoad(th, bmin - 5, bmax + 5, 22.4, 27.6, 0.03); group.add(rd); }

  const npcs = [];
  if (def.model) {
    // kullanıcının getirdiği harita modeli (köy adası / arena); kodla çizilen köy kurulmaz
    let lift = null;
    if (def.flag) {
      // meydandaki Türk bayrağı ve pano: yükseklik bilinince yerine oturur
      const main = group; group = new THREE.Group();
      const [fx, fz] = def.flag;
      flagMonument(fx, fz, !!th.snow);
      const fg = group; group = main; group.add(fg);
      lift = () => { fg.position.y = groundH(fx, fz); };
    }
    if (def.decor) {   // haritaya özel süsler: arazi yüksekliği bilinince yere oturur
      const decor = [], ana = group;
      for (const [n, x, z, rot] of def.decor) { modelProp(n, x, z, rnd, rot); decor.push([group.children[group.children.length - 1], x, z]); }
      const prev = lift;
      lift = () => { if (prev) prev(); for (const [h, x, z] of decor) h.position.y = groundH(x, z) - ((MODEL_PROPS[h.userData.prop] || {}).sink || 0); for (const h of ana.children) if (h.userData.prop === 'kar_cami') h.position.y = groundH(h.position.x, h.position.z) - 0.15; };
    }
    buildModelMap(def, th, lift);
    if (def.village) for (const [k, n] of Object.entries(NPC_SPOTS)) {
      const at = def.npcs && def.npcs[k];
      npcs.push(at ? { ...n, x: at[0], z: at[1] } : { ...n });
    }
  } else if (def.village && th.village) {
    const main = group; group = new THREE.Group();
    NO_BUNTING = def.id === 0;   // 1. köyde kırmızı-beyaz süs şeritleri yok
    buildVillage(th, rnd);
    if (def.villageR) buildOuterVillage(th, rnd, def.villageR, def);
    if (def.market) buildMarket(th, rnd, def.market, def.id === 0);
    if (def.shrine) modelProp('buyucu_kulesi', def.shrine[0], def.shrine[1], rnd, 0);   // benim yaptığım kırmızı pagoda yerine kullanıcının uzun büyücü kulesi
    if (def.villageR) lampRoads(def.villageR, (x, z) => inKeep(def, x, z) || !!(def.market && Math.hypot(x - def.market.x, z - def.market.z) < def.market.r + 3));
    const vg = group; group = main;
    if (globalThis.__keepRaw) globalThis.__keepRaw.raw = vg;   // araç: birleştirilmemiş (düzenlenebilir) köyü dışa aktarmak için
    group.add(mergeStatic(vg));
    if (def.sur && def.villageR) buildSur(def.villageR);
    if (def.villageR) buildJapanese(rnd, def);   // birleştirmeden sonra: modeller asenkron yüklenir
    if (def.sade) { XMAS.mats.length = 0; XMAS.star = null; }   // 1. köy: süslü çam, çalı, banyan yok
    if (th.snow && !def.sade) {
      XMAS.mats.length = 0; XMAS.star = null;
      const T = [[-3.2, 14.8, 3.4], [22.8, 12.8, 3.4], [13.6, -4.0, 3.4]];   // meydan boş kalsın: süslü çamlar köyün dış kısmında (grid birimi); merkezde tek model ağaç var
      const S = [];
      for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) {
        const d = Math.hypot(T[i][0] - T[j][0], T[i][1] - T[j][1]); if (d < 10.5) S.push([[T[i][0], T[i][2] * 0.8, T[i][1]], [T[j][0], T[j][2] * 0.8, T[j][1]]]);
      }
      group.add(buildXmas(rnd, { trees: T, strings: S }));
      for (const [x, z] of [[-3, 2], [18, 1], [-3, 16], [31, 3], [3, 22]]) modelProp('cali_genis', x, z, rnd);
      modelProp('agac_banyan', 38, 6, rnd);
    }
    for (const m of dynamic) group.add(m);
    for (const n of Object.values(NPC_SPOTS)) npcs.push({ ...n });
  }
  if (def.river) buildRiver(def.river, th, bmin, bmax);
  if (def.lake) {
    const L = def.lake;
    const sand = new THREE.Mesh(blobGeo(L.r + 3, 4, 72, 1), mat('#d9c08a')); add(sand, L.x, 0.03, L.z, false);
    const shore = new THREE.Mesh(blobGeo(L.r + 1.2, 4, 72, 1), mat('#6b5a3c')); add(shore, L.x, 0.045, L.z, false);
    const water = new THREE.Mesh(blobGeo(L.r, 26, 72, 1), waveMat('#1a6a8a', [L.r / 5, L.r / 5])); add(water, L.x, 0.2, L.z, false);
    lilies(L.x, L.z, L.r * 0.9, Math.round(L.r * 0.9), rnd, 0.33);
    circles.push({ x: L.x, z: L.z, r: L.r * 0.935 - 0.8 });
    obelisk(LAKE_NPCS[0].x + 2.5, LAKE_NPCS[0].z - 2);
    stall(LAKE_NPCS[1].x - 3.5, LAKE_NPCS[1].z - 4.5, '#3d7fc4', '#f4efe4', ['#7fb3c4', '#7fb3c4', '#c8c0b0']);
    for (const n of LAKE_NPCS) npcs.push({ ...n });
  }

  if (def.dungeon) buildDungeon(th, rnd, def);
  if (def.desert) buildDesertRealm(def, rnd);
  if (def.npcList) for (const n of def.npcList) npcs.push({ ...n });
  if (def.building) placeBuilding(def, def.building);
  if (def.hunt && def.safe) {   // güvenli köydeki av alanı: yerde soluk kızıl sınır halkası
    const [hx, hz, hr] = def.hunt, ring = new THREE.Mesh(new THREE.RingGeometry(hr - 0.35, hr, 96), new THREE.MeshBasicMaterial({ color: '#ff4a2f', transparent: true, opacity: 0.45, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(hx, 0.05, hz); group.add(ring);
  }
  if (def.dungeonGate) dungeonGate(...def.dungeonGate);   // Zindan Portalı: [x, z, yön]
  if (def.slavica && !def.model) buildSlavica(rnd);
  if (def.decor && !def.model) for (const [n, x, z, rot] of def.decor) { modelProp(n, x, z, rnd, rot); group.children[group.children.length - 1].position.y = groundH(x, z) - ((MODEL_PROPS[n] || {}).sink || 0); }   // modelsiz haritalarda özel süsler

  // doğa: köy merkezinden, yoldan ve geçitlerden uzak
  const blocked = (x, z) => {
    if (def.model && Math.hypot(x - def.model.x, z - def.model.z) < def.model.scale * 0.98 + 6) return true;
    if (z > 20 && z < 30) return true;
    if (def.village && Math.hypot(x - 25, z - 25) < (def.villageR ? def.villageR + 3 : 21)) return true;
    if (def.desert && desertBlocked(def.desert, x, z)) return true;
    if (def.river && Math.abs(x - def.river.x) < def.river.w / 2 + 4) return true;
    if (def.lake && Math.hypot(x - def.lake.x, z - def.lake.z) < def.lake.r + 4) return true;
    if (Math.hypot(x - def.spawn[0], z - def.spawn[1]) < 6) return true;
    if (inKeep(def, x, z)) return true;
    for (const p of def.portals) if (Math.hypot(x - p.x, z - p.z) < 7) return true;
    if (def.theme === 'kis_ovasi') { for (const q of def.decor || []) if (!/^karli_dag/.test(q[0]) && Math.hypot(x - q[1], z - q[2]) < 5) return true; }   // çam, yuvanın ya da asanın içine girmesin
    return false;
  };
  // büyük haritalarda süs sayısı alanla birlikte artar (telefon için ölçülü)
  const density = Math.max(1, Math.min(2.3, ((span + 20) / 100) ** 1.4)) * (HM && !def.model ? 1.25 : 1) * (def.metin ? 0.25 : 1);   // metin haritası: taşlara yer kalsın, süs az
  const propStart = group.children.length;
  for (const [kind, base] of Object.entries(th.props)) {
    const build = PROP_BUILDERS[kind];
    if (!build || HIDE_PROPS.has(kind)) continue;
    if (def.quarry && /rock|boulder|mesa|kaya/.test(kind)) continue;   // Taş Ocağı'nda yalnız kullanıcının kırılan taşları
    if (def.id === 0) continue;   // 1. köyde ve çevresinde ağaç ve süs yok
    const count = Math.round(base * density);
    let placed = 0, tries = 0;
    while (placed < count && tries < count * 20) {
      tries++;
      const x = bmin - 10 + rnd() * (span + 20), z = bmin - 10 + rnd() * (span + 20);
      if (blocked(x, z)) continue;
      build(x, z, th, rnd);
      placed++;
    }
  }
  // Dokunaçlı Bitki (animasyonlu): köyler, şehirler ve arenalar dışındaki tüm haritalara serpilir
  plantMixers.length = 0;
  if (!def.village && !th.village && !def.safe && def.theme !== 'arena' && def.theme !== 'crimson_arena') {
    const cnt = Math.round(7 * density);
    loadModel('models/props/dokuncali_bitki.glb').then((src) => {
      let placed = 0, tries = 0;
      while (placed < cnt && tries < cnt * 25) {
        tries++;
        const x = bmin - 10 + rnd() * (span + 20), z = bmin - 10 + rnd() * (span + 20);
        if (blocked(x, z)) continue;
        placed++;
        const m = SkeletonUtils.clone(src), bb = new THREE.Box3().setFromObject(m), k = (2.6 + rnd() * 1.2) / Math.max(1e-3, bb.max.x - bb.min.x, bb.max.z - bb.min.z);
        m.scale.setScalar(k); m.position.set(-(bb.min.x + bb.max.x) / 2 * k, -bb.min.y * k, -(bb.min.z + bb.max.z) / 2 * k);
        const w = new THREE.Group(); w.add(m); w.rotation.y = rnd() * 6.283; w.position.set(x, (HM && def.model) ? groundH(x, z) : (HM ? groundH(x, z) - 0.15 : 0), z);
        m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
        if (src.animations && src.animations.length) { const mx = new THREE.AnimationMixer(m); const ac = mx.clipAction(src.animations[0]); ac.time = rnd() * 2; ac.play(); plantMixers.push(mx); }
        group.add(w);
        if (def.id !== undefined) circles.push({ x, z, r: 0.45 });
      }
    }).catch((e) => console.warn('Dokunaçlı bitki yüklenemedi', e));
  }
  // tepeli haritada süsler bulundukları yerin yüksekliğine oturur (biraz gömülü: yamaçta havada kalmasın)
  if (HM && !def.model) for (let i = propStart; i < group.children.length; i++) {
    const o = group.children[i];
    o.position.y += groundH(o.position.x, o.position.z) - 0.15;
  }

  // dünya atmosferi: AO, ufuk dağları, bitki örtüsü, canavar bölgesi işareti
  envFx = { horizon: null, scatter: null, rune: null, far: 0 };
  try {
    const bk = bakeAO(circles, colliders, mid, mid, gsize); ao.tex = bk.tex;
    const hz = buildHorizon(def, th, seededRandom((def.seed || 1) * 7 + 3));
    if (hz) { group.add(hz); envFx.horizon = hz; envFx.far = hz.userData.far; }
    const occ = new Map(), OC = 1.5, okey = (i, j) => i * 4096 + j;
    for (const c of circles) { const r = c.r + 0.5; for (let i = Math.floor((c.x - r) / OC); i <= Math.floor((c.x + r) / OC); i++) for (let j = Math.floor((c.z - r) / OC); j <= Math.floor((c.z + r) / OC); j++) occ.set(okey(i, j), 1); }
    for (const b of colliders) { if ((b.x1 - b.x0) > 400 || (b.z1 - b.z0) > 400) continue; for (let i = Math.floor((b.x0 - 0.4) / OC); i <= Math.floor((b.x1 + 0.4) / OC); i++) for (let j = Math.floor((b.z0 - 0.4) / OC); j <= Math.floor((b.z1 + 0.4) / OC); j++) occ.set(okey(i, j), 1); }
    const sc = buildScatter(def, th, { groundH, bmin, bmax, mobile: MQ === 0, blocked: (x, z) => occ.has(okey(Math.floor(x / OC), Math.floor(z / OC))) });
    if (sc) { group.add(sc.group); envFx.scatter = sc; sc.update(mid, mid, true); }
    if (def.fixedMobs && def.fixedMobs.length >= 3) {
      let mx = 0, mz = 0; for (const f of def.fixedMobs) { mx += f.x; mz += f.z; } mx /= def.fixedMobs.length; mz /= def.fixedMobs.length;
      let rr = 8; for (const f of def.fixedMobs) rr = Math.max(rr, Math.hypot(f.x - mx, f.z - mz) + 6);
      const dc = zoneDecal(runeDecal(th.snow ? '#7fc8ff' : '#ff6a2a'), mx, mz, rr, '#ff6a2a', groundH(mx, mz) + 0.08);
      group.add(dc); envFx.rune = dc.userData.rune;
    }
  } catch (e) { console.warn('ortam', e); }

  const portals = def.portals.map((p) => ({ ...p, ...(p.gizli ? {} : portalMesh(p.x, p.z, '#7fb3ff')) }));
  scene.add(group);
  addCustomProps(def, group);
  // Işınlayıcı'nın arkasına kullanıcının ışınlanma taşı (portal kayaları) konur
  for (const n of npcs) if (n.kind === 'teleport' && !def.sade) {
    let dx = n.x - 25, dz = n.z - 25; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;   // meydanın tersi yönünde, NPC'nin arkasında
    loadModel('models/props/isinlanma_tasi.glb').then((src) => {
      const m = src.clone(true), box = new THREE.Box3().setFromObject(m), w = new THREE.Group();
      m.position.y = -box.min.y; w.add(m); w.scale.setScalar(0.5); w.position.set(n.x + dx * 2.6, 0, n.z + dz * 2.6); w.rotation.y = Math.atan2(-dx, -dz);
      m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      group.add(w);
    }).catch((e) => console.warn('Işınlanma taşı yüklenemedi', e));
  }
  // Işınlayıcı'nın yanına (taşın karşı yanına) Kristal Boşluk Portalı konur (eski mor halkanın yerine; onun dosyası isinlanma_portali.glb duruyor)
  for (const n of npcs) if (n.kind === 'teleport' && !def.lake && !def.sade) {   // göl haritasında kapı yok
    let dx = n.x - 25, dz = n.z - 25; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
    if (def.tpGate) { const [gx, gz, fx, fz] = def.tpGate; voidPortal(gx, gz, fx, fz); circles.push({ x: gx - fx * 0.9, z: gz - fz * 0.9, r: 1.3 }); continue; }   // portalın yeri haritada belirtilmiş
    voidPortal(n.x - dz * 5.5, n.z + dx * 5.5, -dx, -dz); circles.push({ x: n.x - dz * 5.5 + dx * 0.9, z: n.z + dx * 5.5 + dz * 0.9, r: 1.3 });
  }
  // Işınlanma alanının (NPC + taş + kapı) tam ortasına süzülen sihirli küre konur; kendi animasyonu oynar
  for (const n of npcs) if (n.kind === 'teleport' && !def.sade) {
    let dx = n.x - 25, dz = n.z - 25; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
    const cx = n.x + (dx * 2.6 - dz * 5.5) / 3, cz = n.z + (dz * 2.6 + dx * 5.5) / 3;
    loadModel('models/props/sihirli_kure.glb').then((src) => {
      const m = src.clone(true), box = new THREE.Box3().setFromObject(m), sz = box.getSize(new THREE.Vector3()), w = new THREE.Group();
      const k = 1.7 / Math.max(1e-3, Math.max(sz.x, sz.y, sz.z)); m.scale.setScalar(k);
      m.position.set(-(box.min.x + box.max.x) / 2 * k, -(box.min.y + box.max.y) / 2 * k, -(box.min.z + box.max.z) / 2 * k); w.add(m);
      w.position.set(cx, groundH(cx, cz) + 2.1, cz);
      if (src.animations && src.animations.length) { const mx = new THREE.AnimationMixer(m); mx.clipAction(src.animations[0]).play(); plantMixers.push(mx); }
      group.add(w);
    }).catch((e) => console.warn('Sihirli küre yüklenemedi', e));
  }
  return { portals, npcs, weather: th.snow ? 'snow' : null };
}
