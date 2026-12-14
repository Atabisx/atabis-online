// /assets.json: telefona ilk açılışta indirilecek oyun dosyalarının listesi (yol + boyut).
// İstemci (client/js/predl.js) bunları servis çalışanının önbelleğine indirir; harita parçaları (models/maps) kendi akışıyla iner.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..', 'client');
const WANT = /\.(glb|png|jpg|jpeg|webp|woff2?|wav|gz)$/i;
const SKIP = /^(models\/maps\/|models\/custom\/|site\/|video\/|_|admin)/;

let cache = null, at = 0;
function walk(dir, rel, out) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const r = rel ? rel + '/' + e.name : e.name;
    if (e.isDirectory()) { if (!SKIP.test(r + '/')) walk(path.join(dir, e.name), r, out); continue; }
    if (!WANT.test(e.name) || SKIP.test(r)) continue;
    const st = fs.statSync(path.join(dir, e.name));
    out.push([r, st.size, Math.floor(st.mtimeMs / 1000)]);
  }
}
function build() {
  const files = [];
  walk(ROOT, '', files);
  files.sort((a, b) => (a[0] < b[0] ? -1 : 1));
  const h = crypto.createHash('sha1');
  for (const f of files) h.update(f.join('|') + '\n');
  return { v: h.digest('hex').slice(0, 10), files: files.map((f) => [f[0], f[1]]) };
}
function routes(app) {
  app.get('/assets.json', (req, res) => {
    if (!cache || Date.now() - at > 5 * 60 * 1000) { try { cache = build(); at = Date.now(); } catch (e) { return res.status(500).json({ error: 'liste yok' }); } }
    res.setHeader('Cache-Control', 'no-cache');
    res.json(cache);
  });
}
module.exports = { routes, build };
