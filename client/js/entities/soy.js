// Zırh giyilince karakterin kendi kıyafeti kalkar, yüzü, saçı, tacı ve elleri kalır. Hangi üçgenin kaldığı tools/soy.py ile önceden bulunur.
import * as THREE from 'three';
const cache = {};
// url: karakterin dosyası (models/chars/x.glb). Döner: mesh sırasına göre kalan üçgen indeksleri (yoksa null)
export function soyMaske(url) {
  const m = /models\/(chars\w*)\/(\w+)\.glb/.exec(url || ''); if (!m) return Promise.resolve(null);
  const k = m[1] + '_' + m[2];
  return cache[k] || (cache[k] = fetch('models/soy/' + k + '.bin').then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(k + ' ' + r.status)))).then((b) => {
    const d = new DataView(b), n = d.getUint32(0, true); let o = 4 + n * 4; const L = [];
    for (let i = 0; i < n; i++) { const t = d.getUint32(4 + i * 4, true), s = (t + 7) >> 3; L.push({ t, bit: new Uint8Array(b, o, s) }); o += s; }
    return L;
  }).catch((e) => { delete cache[k]; console.warn('Zırh maskesi yok', e.message); return null; }));
}
const geoCache = new WeakMap();
// kıyafetsiz geometri: aynı köşeler, yalnız kalan üçgenler (aynı karakterden çok oyuncu varsa bir kez kurulur)
export function soyGeo(base, L) {
  const ix = base.index, M = ix && L && L.find((m) => m.t === ix.count / 3); if (!M) return null;
  const c = geoCache.get(base); if (c) return c;
  const out = []; for (let t = 0; t < M.t; t++) if (M.bit[t >> 3] >> (t & 7) & 1) out.push(ix.getX(t * 3), ix.getX(t * 3 + 1), ix.getX(t * 3 + 2));
  const g = new THREE.BufferGeometry(); for (const k of Object.keys(base.attributes)) g.setAttribute(k, base.attributes[k]);
  g.morphAttributes = base.morphAttributes; g.boundingSphere = base.boundingSphere; g.boundingBox = base.boundingBox; g.setIndex(out); geoCache.set(base, g); return g;
}
