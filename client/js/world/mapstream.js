// Metin2 tarzı harita akışı: büyük harita parçalara (chunk) bölünmüştür (tools/mapchunks.py).
//  - Dosyalar sunucudan indirilir, telefonda IndexedDB'de saklanır; bir kez inen parça bir daha inmez.
//  - İndirme yarıda kesilirse (Range) kaldığı yerden sürer; her dosya boyut + sha256 (yoksa crc32) ile doğrulanır.
//  - Oyuncunun yakınındaki parçalar tam ayrıntıyla (LOD0), orta uzaklıktakiler sade (LOD1) yüklenir; uzaktakiler bellekten silinir.
//  - Görüş alanı dışındaki parçalar three.js tarafından çizilmez (frustum culling, parça başına sınır küresi).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// ---------- yardımcılar ----------
const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
export function crc32(u8) { let c = 0xffffffff; for (let i = 0; i < u8.length; i++) c = CRC_T[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
async function sha256hex(buf) {
  const s = globalThis.crypto && crypto.subtle;
  if (!s) return null;                                   // http (güvenli olmayan adres): crc32 ile doğrulanır
  const d = new Uint8Array(await s.digest('SHA-256', buf)); let h = ''; for (const b of d) h += b.toString(16).padStart(2, '0'); return h;
}
async function verify(buf, meta) {
  if (buf.byteLength !== meta.size) return false;
  const h = await sha256hex(buf);
  if (h) return h === meta.sha256;
  return crc32(new Uint8Array(buf)) === meta.crc32;
}

export function netInfo() {
  const c = navigator.connection || navigator.mozConnection || navigator.webkitConnection || {};
  const type = c.type || '', eff = c.effectiveType || '';
  const cellular = type === 'cellular' || (!type && /^(slow-2g|2g|3g)$/.test(eff));
  return { type: type || (cellular ? 'cellular' : ''), eff, cellular, saveData: !!c.saveData, online: navigator.onLine !== false,
    label: !navigator.onLine ? 'Çevrimdışı' : type === 'wifi' ? 'Wi-Fi' : type === 'cellular' ? 'Mobil veri' : type === 'ethernet' ? 'Kablolu' : eff ? `Ağ (${eff})` : 'Ağ' };
}

// ---------- yerel depo (IndexedDB): tam dosyalar ve yarım kalan indirmeler ----------
let dbp = null;
function db() {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    if (!globalThis.indexedDB) return rej(new Error('IndexedDB yok'));
    const rq = indexedDB.open('atabis-maps', 1);
    rq.onupgradeneeded = () => { rq.result.createObjectStore('files'); rq.result.createObjectStore('parts'); };
    rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error);
  });
  return dbp;
}
const idb = {
  async get(st, k) { const d = await db(); return new Promise((res, rej) => { const r = d.transaction(st).objectStore(st).get(k); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); },
  async put(st, k, v) { const d = await db(); return new Promise((res, rej) => { const t = d.transaction(st, 'readwrite'); t.objectStore(st).put(v, k); t.oncomplete = () => res(); t.onerror = () => rej(t.error); }); },
  async del(st, k) { const d = await db(); return new Promise((res) => { const t = d.transaction(st, 'readwrite'); t.objectStore(st).delete(k); t.oncomplete = () => res(); t.onerror = () => res(); }); },
  async keys(st) { const d = await db(); return new Promise((res) => { const r = d.transaction(st).objectStore(st).getAllKeys(); r.onsuccess = () => res(r.result); r.onerror = () => res([]); }); },
};
const memFallback = new Map();     // IndexedDB kullanılamazsa (gizli sekme vb.) oturum boyunca bellekte
const store = {
  async getFile(url) { try { return await idb.get('files', url); } catch (e) { return memFallback.get(url); } },
  async putFile(url, v) { try { await idb.put('files', url, v); } catch (e) { memFallback.set(url, v); } },
};

// ---------- tek dosya indirme: önbellek, devam, bütünlük ----------
export const dlStats = { bytes: 0, net: 0, files: 0, resumed: 0 };
async function downloadFile(url, meta, onBytes, signal) {
  // 1) daha önce inmiş mi?
  const have = await store.getFile(url);
  if (have && have.size === meta.size && have.hash === meta.sha256) {
    const buf = await have.blob.arrayBuffer();
    if (buf.byteLength === meta.size && crc32(new Uint8Array(buf)) === meta.crc32) { onBytes(meta.size, true); return { buf, cached: true }; }
    try { await idb.del('files', url); } catch (e) { /* */ }
  }
  // 2) indir (gerekirse kaldığı yerden), doğrula; bozuksa baştan, en çok 3 deneme
  for (let attempt = 0; attempt < 3; attempt++) {
    let part = null;
    try { part = attempt === 0 ? await idb.get('parts', url) : null; } catch (e) { /* */ }
    let blobs = part && part.hash === meta.sha256 ? part.blobs.slice() : [], got = blobs.reduce((n, b) => n + b.size, 0);
    if (got >= meta.size) { blobs = []; got = 0; }
    if (got) { dlStats.resumed++; onBytes(got, true); }
    let lastSave = got;
    const hdr = got ? { Range: `bytes=${got}-` } : {};
    const r = await fetch(url, { headers: hdr, signal, cache: 'no-store' });
    if (!r.ok && r.status !== 206) throw new Error('HTTP ' + r.status);
    if (got && r.status !== 206) { onBytes(-got, true, true); blobs = []; got = 0; lastSave = 0; }   // sunucu aralık vermedi: baştan
    const rd = r.body.getReader();
    try {
      for (;;) {
        const { done, value } = await rd.read();
        if (done) break;
        blobs.push(new Blob([value])); got += value.byteLength; dlStats.net += value.byteLength; onBytes(value.byteLength, false);
        if (got - lastSave > 65536) { lastSave = got; idb.put('parts', url, { hash: meta.sha256, blobs: blobs.slice() }).catch(() => {}); }   // yarıda kalırsa buradan sürer
      }
    } catch (err) {
      // bağlantı koptu: o ana kadar inen kısım saklanır, sonraki denemede Range ile sürer
      if (blobs.length) await idb.put('parts', url, { hash: meta.sha256, blobs: blobs.slice() }).catch(() => {});
      onBytes(-got, true, true);   // sayaç: bu denemede sayılanları geri al; devam ederken yeniden eklenir
      throw err;
    }
    const blob = new Blob(blobs); const buf = await blob.arrayBuffer();
    if (await verify(buf, meta)) {
      await store.putFile(url, { size: meta.size, hash: meta.sha256, blob });
      idb.del('parts', url).catch(() => {});
      dlStats.files++;
      return { buf, cached: false };
    }
    onBytes(-got, true, true);                              // bozuk: sayacı geri al, parçayı at, yeniden dene
    idb.del('parts', url).catch(() => {});
  }
  throw new Error('Dosya doğrulanamadı: ' + url);
}

// ---------- manifest ----------
const manifests = {};
export async function loadManifest(url) {
  if (!manifests[url]) {
    manifests[url] = fetch(url, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error('manifest ' + r.status); return r.json(); }).then((m) => {
      m.dir = url.slice(0, url.lastIndexOf('/') + 1);
      m.chunks.forEach((c) => { c.key = c.gx + '_' + c.gz; });
      return m;
    });
    manifests[url].catch(() => { delete manifests[url]; });
  }
  return manifests[url];
}
const fileUrl = (m, e) => m.dir + e.f;
// ortak doku (man.tex / telefonda man.texLow): parçalar dokusuz gelir, hepsi tek malzemeyi paylaşır (tools/mapmeshy.py)
let texLow = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
export function setTexLow(on) { texLow = !!on; }
const texOf = (m) => (texLow && m.texLow) || m.tex || null;

// yarıçap (parça sayısı) içinde, oyuncudan uzaklığa göre sıralı parçalar
function cellDist(m, c, mx, mz) {
  const bx0 = c.box[0][0], bx1 = c.box[1][0], bz0 = c.box[0][2], bz1 = c.box[1][2];
  const dx = Math.max(bx0 - mx, 0, mx - bx1), dz = Math.max(bz0 - mz, 0, mz - bz1);
  return Math.hypot(dx, dz) / m.cell;
}
// oyuna girişte inmesi şart olan dosyalar (taban + oyuncunun çevresindeki yakın parçalar); gerisi oyun sırasında akar
export function neededFiles(m, mx, mz) {
  const out = m.base ? [{ e: m.base, k: 'base', d: 0 }] : [];
  const tx = texOf(m); if (tx) for (const k of Object.keys(tx)) out.push({ e: tx[k], k: 'tex:' + k, d: 0 });
  for (const c of m.chunks) {
    const d = cellDist(m, c, mx, mz);
    if (d <= m.stream.lod0 && c.lod[0]) out.push({ e: c.lod[0], k: c.key + ':0', d });   // yalnız yakın parçalar: oyuna girmek için gereken en az veri
    else if (m.entryAll && c.lod[1]) out.push({ e: c.lod[1], k: c.key + ':1', d });   // küçük harita: uzak parçaların hafif hali de girişte hazır olsun
  }
  return out.sort((a, b) => a.d - b.d);
}

// ---------- oyun öncesi indirme (indirme ekranı bunu kullanır) ----------
// need: indirilecek dosyalar; onProgress({done,total,speed,files,fileCount}) ; döndürür: indirilen bayt (0 ise zaten vardı)
export async function fetchSet(m, need, onProgress, signal, parallel = 3) {
  const total = need.reduce((n, f) => n + f.e.size, 0); let done = 0, fileCount = 0;
  const hist = []; let netBytes = 0;
  const tick = () => {
    const now = performance.now(); hist.push([now, netBytes]); while (hist.length > 2 && now - hist[0][0] > 2500) hist.shift();
    const dt = (now - hist[0][0]) / 1000, speed = dt > 0.2 ? (netBytes - hist[0][1]) / dt : 0;
    onProgress && onProgress({ done: Math.max(0, Math.min(done, total)), total, speed, files: fileCount, fileCount: need.length });
  };
  const iv = setInterval(tick, 250);
  let idx = 0;
  const worker = async () => {
    while (idx < need.length) {
      const f = need[idx++];
      await downloadFile(fileUrl(m, f.e), f.e, (n, resume, reset) => { done += n; if (!resume) netBytes += n; if (reset) { /* sayaç zaten güncel */ } }, signal);
      fileCount++; tick();
    }
  };
  try { await Promise.all(Array.from({ length: Math.min(parallel, need.length) }, worker)); } finally { clearInterval(iv); }
  tick();
  return netBytes;
}
// yerelde olmayan dosyaların toplam boyutu (indirme ekranı gerekli mi?)
export async function missingBytes(m, need) {
  let n = 0;
  for (const f of need) { const h = await store.getFile(fileUrl(m, f.e)); if (!(h && h.size === f.e.size && h.hash === f.e.sha256)) n += f.e.size; }
  return n;
}
// eski sürümlerin dosyalarını depodan sil
export async function pruneStore(m) {
  const keep = new Set([...(m.base ? [m.base] : []), ...Object.values(m.tex || {}), ...Object.values(m.texLow || {}), ...m.chunks.flatMap((c) => c.lod)].map((e) => fileUrl(m, e)));
  try { for (const k of await idb.keys('files')) if (typeof k === 'string' && k.startsWith(m.dir) && !keep.has(k)) await idb.del('files', k); } catch (e) { /* */ }
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) { /* */ }
}

// ---------- akış: oyuncu ilerledikçe parçaları yükle/kaldır ----------
const gltf = new GLTFLoader();
const parse = (buf) => new Promise((res, rej) => gltf.parse(buf, '', res, rej));

export class MapStreamer {
  // opts: manifest, root (THREE.Group: ölçek ve konum verilmiş), net (netInfo), prefetch (arka planda tümünü indir)
  constructor(opts) {
    this.m = opts.manifest; this.root = opts.root; this.alive = true; this.mx = 0; this.mz = 0; this.focused = false;
    this.cx = opts.cx; this.cz = opts.cz; this.scale = opts.scale; this.flip = !!opts.flip;       // dünya -> model koordinatı
    this.state = new Map();      // key -> {lod, mesh, loading, want}
    this.baseMesh = null; this.acc = 0; this.active = 0; this.maxActive = 2; this.prefetchOn = opts.prefetch !== false;
    this.stats = { loaded: 0, tris: 0, queued: 0, prefetched: 0, prefetchTotal: 0 };
    for (const c of this.m.chunks) this.state.set(c.key, { c, lod: -1, mesh: null, loading: false });
    this.pq = null;
    if (this.m.tex) this.loadTex();
    if (this.m.base) this.loadBase();
  }
  // bütün parçaların ortak malzemesi: dokular inince kendiliğinden görünür
  async loadTex() {
    this.mat = new THREE.MeshStandardMaterial({ color: '#8a8f80', metalness: 0, roughness: 0.9, side: THREE.DoubleSide });
    const tx = texOf(this.m), one = async (e, srgb) => {
      const { buf } = await downloadFile(fileUrl(this.m, e), e, () => {});
      const bm = await createImageBitmap(new Blob([buf], { type: 'image/webp' }), { imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
      const t = new THREE.Texture(bm); t.flipY = false; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
      if (!this.alive) { bm.close && bm.close(); return null; }
      this.texs.push(t); return t;
    };
    this.texs = [];
    try {
      const M = this.mat, map = await one(tx.map, true); if (!map) return;
      M.map = map; M.color.set('#ffffff'); M.needsUpdate = true;
      const nm = await one(tx.normal, false); if (!nm) return; M.normalMap = nm; M.needsUpdate = true;
      const mr = await one(tx.mr, false); if (!mr) return; M.metalnessMap = M.roughnessMap = mr; M.metalness = 1; M.roughness = 1; M.needsUpdate = true;
      if (tx.emissive) { const em = await one(tx.emissive, true); if (em) { M.emissiveMap = em; M.emissive = new THREE.Color('#ffffff'); M.emissiveIntensity = 1; M.needsUpdate = true; } }   // pencere ve fener ışığı
    } catch (e) { console.warn('Harita dokusu yüklenemedi', e); }
  }
  async loadBase() {
    try {
      const { buf } = await downloadFile(fileUrl(this.m, this.m.base), this.m.base, () => {});
      if (!this.alive) return;
      const g = await parse(buf);
      if (!this.alive) return;
      this.baseMesh = g.scene; this.prep(g.scene); this.root.add(g.scene);
    } catch (e) { console.warn('Harita tabanı yüklenemedi', e); }
  }
  prep(o) { o.traverse((x) => { if (x.isMesh) { x.receiveShadow = true; x.castShadow = false; x.frustumCulled = true; if (this.mat) x.material = this.mat; else if (x.material) x.material.side = THREE.DoubleSide; } }); }
  // oyuncu dünya konumu (x,z)
  focus(wx, wz, dt) {
    const f = this.flip ? -1 : 1; this.mx = (wx - this.cx) / this.scale * f; this.mz = (wz - this.cz) / this.scale * f; this.focused = true;
    this.acc += dt || 0.016; if (this.acc < 0.25) return; this.acc = 0;
    this.sync();
  }
  sync() {
    const S = this.m.stream; const want = [];
    for (const st of this.state.values()) {
      const d = cellDist(this.m, st.c, this.mx, this.mz); st.d = d;
      let w = -1;
      if (d <= S.lod0 && st.c.lod[0]) w = 0; else if (d <= S.lod1) w = st.c.lod[1] ? 1 : (st.c.lod[0] ? 0 : -1);
      if (w < 0 && st.lod >= 0 && d <= S.unload) w = st.lod;       // kaldırma payı: sınırda sürekli açıp kapamasın
      st.want = w;
      if (w !== st.lod && !st.loading) want.push(st);
    }
    // bellekten kaldır
    for (const st of want) if (st.want < 0 && st.mesh) this.drop(st);
    // yükle: en yakın önce
    const todo = want.filter((s) => s.want >= 0).sort((a, b) => a.d - b.d);
    this.stats.queued = todo.length;
    for (const st of todo) { if (this.active >= this.maxActive) break; this.load(st); }
    if (!todo.length && this.active === 0) this.prefetchStep();
  }
  drop(st) {
    if (!st.mesh) return;
    this.root.remove(st.mesh);
    st.mesh.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material !== this.mat) [].concat(o.material).forEach((m) => m.dispose()); });
    this.stats.tris -= st.tris || 0; this.stats.loaded--;
    st.mesh = null; st.lod = -1; st.tris = 0;
  }
  async load(st) {
    const lod = st.want, e = st.c.lod[lod]; if (!e) return;
    st.loading = true; this.active++;
    try {
      const { buf } = await downloadFile(fileUrl(this.m, e), e, () => {});
      const g = await parse(buf);
      if (!this.alive) { g.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); return; }
      this.prep(g.scene);
      const old = st.mesh, oldTris = st.tris || 0;
      this.root.add(g.scene);
      if (old) { this.root.remove(old); old.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material !== this.mat) [].concat(o.material).forEach((m) => m.dispose()); }); this.stats.tris -= oldTris; } else this.stats.loaded++;
      st.mesh = g.scene; st.lod = lod; st.tris = e.tris || 0; this.stats.tris += st.tris;
    } catch (err) { console.warn('Parça yüklenemedi', e.f, err); }
    finally { st.loading = false; this.active--; this.acc = 1; }
  }
  // arka plan: tüm parçaları (önce yakınlar, önce LOD0) indir; Wi-Fi değilse veya veri tasarrufu açıksa yapma
  prefetchStep() {
    if (!this.prefetchOn || this.pfBusy || !this.alive) return;
    const n = netInfo(); if (!n.online || n.cellular || n.saveData) return;
    if (!this.pq) {
      const list = [];
      for (const lod of [0, 1]) for (const c of this.m.chunks) if (c.lod[lod]) list.push({ e: c.lod[lod], d: cellDist(this.m, c, this.mx, this.mz) + lod * 100 });
      this.pq = list.sort((a, b) => a.d - b.d); this.stats.prefetchTotal = this.pq.length;
    }
    const f = this.pq.shift(); if (!f) { this.prefetchOn = false; return; }
    this.pfBusy = true;
    downloadFile(fileUrl(this.m, f.e), f.e, () => {}).then(() => { this.stats.prefetched++; }).catch(() => {}).finally(() => { this.pfBusy = false; this.acc = 1; });
  }
  dispose() {
    this.alive = false;
    if (this.mat) { for (const t of this.texs || []) { t.dispose(); if (t.image && t.image.close) t.image.close(); } this.mat.dispose(); }
    for (const st of this.state.values()) this.drop(st);
    if (this.baseMesh) { this.root.remove(this.baseMesh); this.baseMesh.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach((m) => m.dispose()); }); this.baseMesh = null; }
  }
}
