// Minimal GLB dışa aktarıcı (GLTFExporter yerine, bağımlılıksız): mesh'ler dünya matrisiyle pişirilir.
// Standard/Physical -> PBR, Basic -> KHR_materials_unlit. Sprite/Points/Line atlanır.
import * as THREE from 'three';
const pad4 = (n) => (n + 3) & ~3;
export function exportGLB(root) {
  root.updateMatrixWorld(true);
  const bin = [], bv = [], acc = [], meshes = [], nodes = [], mats = [], matMap = new Map(), texs = [], imgs = [], samplers = [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }], texMap = new Map(); let off = 0;
  const push = (u8, target) => { const start = off; bin.push(u8); off += u8.byteLength; const padn = pad4(off) - off; if (padn) { bin.push(new Uint8Array(padn)); off += padn; } bv.push({ buffer: 0, byteOffset: start, byteLength: u8.byteLength, ...(target ? { target } : {}) }); return bv.length - 1; };
  const addAcc = (arr, type, comp, count, target, minmax) => { const bi = push(new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength), target); const a = { bufferView: bi, componentType: comp, count, type }; if (minmax) { a.min = minmax[0]; a.max = minmax[1]; } acc.push(a); return acc.length - 1; };
  const texIdx = (t) => { if (!t || !t.image) return undefined; if (texMap.has(t)) return texMap.get(t); let im = t.image; if (!im.toDataURL) { try { const cv = document.createElement('canvas'); cv.width = im.width || im.videoWidth; cv.height = im.height || im.videoHeight; cv.getContext('2d').drawImage(im, 0, 0); im = cv; } catch (e) { return undefined; } } const url = im.toDataURL('image/png'), b = atob(url.split(',')[1]), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); const bi = push(u); imgs.push({ bufferView: bi, mimeType: 'image/png' }); texs.push({ source: imgs.length - 1, sampler: 0 }); texMap.set(t, texs.length - 1); return texs.length - 1; };
  const matIdx = (m) => {
    if (matMap.has(m)) return matMap.get(m); const o = { name: m.type }; const ext = {};
    const c = m.color || new THREE.Color(1, 1, 1), lin = c.clone();
    if (m.isMeshBasicMaterial) { o.pbrMetallicRoughness = { baseColorFactor: [lin.r, lin.g, lin.b, m.opacity ?? 1], metallicFactor: 0, roughnessFactor: 1 }; ext.KHR_materials_unlit = {}; }
    else {
      const pbr = { baseColorFactor: [lin.r, lin.g, lin.b, m.opacity ?? 1], metallicFactor: m.metalness ?? 0, roughnessFactor: m.roughness ?? 1 };
      const ti = texIdx(m.map); if (ti !== undefined) pbr.baseColorTexture = { index: ti }; o.pbrMetallicRoughness = pbr;
      if (m.emissive && m.emissive.getHex() > 0) { const e = m.emissive.clone().multiplyScalar(Math.min(1, m.emissiveIntensity ?? 1)); o.emissiveFactor = [e.r, e.g, e.b]; const et = texIdx(m.emissiveMap); if (et !== undefined) o.emissiveTexture = { index: et }; }
    }
    if (m.transparent || (m.opacity ?? 1) < 1) o.alphaMode = 'BLEND'; if (m.side === THREE.DoubleSide) o.doubleSided = true; if (Object.keys(ext).length) o.extensions = ext;
    mats.push(o); matMap.set(m, mats.length - 1); return mats.length - 1;
  };
  const used = new Set();
  root.traverse((ob) => {
    if (!ob.isMesh || ob.isSprite || !ob.geometry || !ob.geometry.attributes.position) return;
    const g = ob.geometry, pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv, n = pos.count;
    const M = ob.matrixWorld, NM = new THREE.Matrix3().getNormalMatrix(M), v = new THREE.Vector3();
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(M); P.set([v.x, v.y, v.z], i * 3); for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], P[i * 3 + k]); mx[k] = Math.max(mx[k], P[i * 3 + k]); } if (nor) { v.fromBufferAttribute(nor, i).applyMatrix3(NM).normalize(); N.set([v.x, v.y, v.z], i * 3); } }
    const prim = { attributes: { POSITION: addAcc(P, 'VEC3', 5126, n, 34962, [mn, mx]) }, material: matIdx(Array.isArray(ob.material) ? ob.material[0] : ob.material), mode: 4 };
    if (nor) prim.attributes.NORMAL = addAcc(N, 'VEC3', 5126, n, 34962);
    if (uv) prim.attributes.TEXCOORD_0 = addAcc(new Float32Array(uv.array.slice(0, n * 2)), 'VEC2', 5126, n, 34962);
    const idx = g.index ? Uint32Array.from(g.index.array) : Uint32Array.from({ length: n }, (_, i) => i);
    prim.indices = addAcc(idx, 'SCALAR', 5125, idx.length, 34963);
    meshes.push({ primitives: [prim] }); nodes.push(ob.name ? { name: ob.name, mesh: meshes.length - 1 } : { mesh: meshes.length - 1 });
  });
  const json = { asset: { version: '2.0', generator: 'atabis glbmin' }, scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }], nodes, meshes, materials: mats, accessors: acc, bufferViews: bv, buffers: [{ byteLength: off }], ...(texs.length ? { textures: texs, images: imgs, samplers } : {}), ...(mats.some((m) => m.extensions) ? { extensionsUsed: ['KHR_materials_unlit'] } : {}) };
  let js = new TextEncoder().encode(JSON.stringify(json)); const jl = pad4(js.length), js2 = new Uint8Array(jl).fill(32); js2.set(js);
  const total = 12 + 8 + jl + 8 + off, out = new Uint8Array(total), dv = new DataView(out.buffer);
  dv.setUint32(0, 0x46546c67, true); dv.setUint32(4, 2, true); dv.setUint32(8, total, true); dv.setUint32(12, jl, true); dv.setUint32(16, 0x4e4f534a, true); out.set(js2, 20);
  let p = 20 + jl; dv.setUint32(p, off, true); dv.setUint32(p + 4, 0x004e4942, true); p += 8; for (const b of bin) { out.set(b, p); p += b.byteLength; }
  return out;
}
