// Android uygulaması için: /native-manifest.json (her dosyanın yolu, boyutu, SHA-256 özeti, katmanı) ve CORS.
// Uygulama (mobile/www/boot.js) bu listeye bakıp oyun dosyalarını telefonun uygulama klasörüne indirir, özetlerle doğrular
// ve yalnız değişen dosyaları günceller. Katman "b" = ilk kurulumda inen temel dosya, "l" = gerektiğinde (oyun içinde) inen büyük dosya.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..', 'client');
const CACHE_FILE = path.join(__dirname, '..', '.native-hash-cache.json');
const SKIP = /^(site\/|video\/|models\/custom\/|_|admin|indir\.html|site\.html|sw\.js|native-manifest)/;   // uygulamada gerekmeyen
const LAZY = /^(models\/maps\/|models\/chars_hq\/|models\/chars_lq\/)/;                                  // büyük / cihaza göre değişen: oyun içinde iner
const ORIGINS = ['https://localhost', 'http://localhost', 'capacitor://localhost'];                       // uygulama içi sayfanın adresi
const APK_MIN = 2;                                                                                       // bundan eski APK'lar "yeni APK indir" uyarısı alır

// npm paketlerinden gelen, istemcinin ihtiyaç duyduğu yerel kopyalar (CDN/Google'a bağımlılığı kaldırır). Yol: istemcide vendor/…
const NM = path.join(__dirname, '..', 'node_modules');
const VENDOR = {
  'vendor/three/three.module.js': 'three/build/three.module.js',
  'vendor/three/addons/loaders/GLTFLoader.js': 'three/examples/jsm/loaders/GLTFLoader.js',
  'vendor/three/addons/utils/BufferGeometryUtils.js': 'three/examples/jsm/utils/BufferGeometryUtils.js',
  'vendor/three/addons/utils/SkeletonUtils.js': 'three/examples/jsm/utils/SkeletonUtils.js',
  'vendor/three/addons/controls/OrbitControls.js': 'three/examples/jsm/controls/OrbitControls.js',
  'vendor/socket.io.min.js': 'socket.io/client-dist/socket.io.min.js',
};
const FONTS = [['rubik', [400, 700, 800]], ['cinzel-decorative', [700, 900]]];
for (const [fam, ws] of FONTS) for (const w of ws) for (const sub of ['latin', 'latin-ext']) VENDOR[`vendor/fonts/${fam}-${sub}-${w}-normal.woff2`] = `@fontsource/${fam}/files/${fam}-${sub}-${w}-normal.woff2`;
const vendorPath = (u) => (VENDOR[u] ? path.join(NM, VENDOR[u]) : null);

let hashCache = {};
try { hashCache = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8')); } catch (e) { hashCache = {}; }
let manifest = null, building = null, dirty = false;

function walk(dir, rel, out) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const r = rel ? rel + '/' + e.name : e.name;
    const full = path.join(dir, e.name); let st; try { st = fs.lstatSync(full); } catch (err) { continue; }
    if (st.isSymbolicLink()) continue;   // sembolik bağlantılar (döngü/bozuk yol) atlanır
    if (st.isDirectory()) { if (!SKIP.test(r + '/')) walk(full, r, out); continue; }
    if (!st.isFile() || SKIP.test(r) || /\.(map|md|DS_Store)$/i.test(e.name)) continue;
    out.push({ p: r, s: st.size, m: Math.floor(st.mtimeMs) });
  }
}
function hashFile(f) {
  return new Promise((res, rej) => {
    const h = crypto.createHash('sha256'), s = fs.createReadStream(f);
    s.on('data', (d) => h.update(d)); s.on('error', rej); s.on('end', () => res(h.digest('hex')));
  });
}
async function build() {
  const files = []; walk(ROOT, '', files); files.sort((a, b) => (a.p < b.p ? -1 : 1));
  const out = [], seen = {};
  for (const f of files) {
    const k = f.p, c = hashCache[k];
    let h;
    if (c && c[0] === f.s && c[1] === f.m) h = c[2];
    else { h = await hashFile(path.join(ROOT, f.p)); hashCache[k] = [f.s, f.m, h]; dirty = true; }
    seen[k] = 1; out.push([f.p, f.s, h, LAZY.test(f.p) ? 'l' : 'b']);
  }
  for (const u of Object.keys(VENDOR)) {   // yüklü olanlar listeye girer
    const f = vendorPath(u); let st; try { st = fs.statSync(f); } catch (e) { continue; }
    const c = hashCache[u], m = Math.floor(st.mtimeMs); let h;
    if (c && c[0] === st.size && c[1] === m) h = c[2]; else { h = await hashFile(f); hashCache[u] = [st.size, m, h]; dirty = true; }
    seen[u] = 1; out.push([u, st.size, h, 'b']);
  }
  for (const k of Object.keys(hashCache)) if (!seen[k]) { delete hashCache[k]; dirty = true; }
  if (dirty) { try { fs.writeFileSync(CACHE_FILE, JSON.stringify(hashCache)); dirty = false; } catch (e) { /* yazılamazsa sorun değil */ } }
  const v = crypto.createHash('sha1').update(out.map((f) => f[0] + f[2]).join('|')).digest('hex').slice(0, 12);
  return { v, minApk: APK_MIN, total: out.filter((f) => f[3] === 'b').reduce((a, f) => a + f[1], 0), files: out };
}
// dosyalar değişince (git pull + yeniden başlatma) yeniden üretilir; ilk özetleme birkaç saniye sürebilir
function refresh() {
  if (!building) building = build().then((m) => { manifest = m; building = null; console.log(`Uygulama listesi hazır: ${m.files.length} dosya, sürüm ${m.v}`); return m; }).catch((e) => { building = null; console.warn('Uygulama listesi üretilemedi', e.message); });
  return building;
}
function cors(req, res, next) {
  const o = req.headers.origin;
  if (o && ORIGINS.includes(o)) {
    res.setHeader('Access-Control-Allow-Origin', o);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, Range');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, HEAD, OPTIONS');
    res.setHeader('Access-Control-Expose-Headers', 'Content-Length, Content-Range, Accept-Ranges');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
  }
  next();
}
function routes(app) {
  refresh();
  // /vendor/…: npm paketinden; paket kurulu değilse eski davranış (three → CDN, socket.io → kendi istemci dosyası) korunur
  app.get('/vendor/*', (req, res, next) => {
    const u = req.path.slice(1), f = vendorPath(u);
    if (f && fs.existsSync(f)) { res.setHeader('Cache-Control', 'public, max-age=3600'); return res.sendFile(f); }
    if (u.startsWith('vendor/three/addons/')) return res.redirect(302, 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/' + u.slice('vendor/three/addons/'.length));
    if (u.startsWith('vendor/three/')) return res.redirect(302, 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/' + u.slice('vendor/three/'.length));
    if (u === 'vendor/socket.io.min.js') return res.redirect(302, '/socket.io/socket.io.js');
    next();
  });
  setInterval(() => { refresh(); }, 10 * 60 * 1000).unref();   // 10 dakikada bir değişiklik taraması (özetler önbellekten, hızlı)
  app.get('/native-manifest.json', async (req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    if (!manifest) { await Promise.race([refresh(), new Promise((r) => setTimeout(r, 8000))]); }
    if (!manifest) return res.status(503).json({ building: true });
    res.json(manifest);
  });
}
module.exports = { cors, routes, ORIGINS, build };
