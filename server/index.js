// ATABİS ONLINE – sunucu giriş noktası
const path = require('path');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const config = require('./config');
const db = require('./db');
const auth = require('./auth');
const characters = require('./characters');
const account = require('./account');
const admin = require('./admin');
const overrides = require('./game/overrides');
const { createWorld } = require('./game/world');
const gzipStatic = require('./gzip');

async function main() {
  await db.migrate();
  await overrides.load(db);
  // yönetim panelinden eklenen GM'ler (.env GM_NAMES'e ek olarak)
  try {
    const gr = await db.query("SELECT value FROM settings WHERE key = 'gm_names'");
    const extra = gr.rows[0] ? (typeof gr.rows[0].value === 'string' ? JSON.parse(gr.rows[0].value) : gr.rows[0].value) : [];
    for (const n of extra) { const l = String(n).toLocaleLowerCase('tr-TR'); if (!require('./config').gmNames.includes(l)) require('./config').gmNames.push(l); }
  } catch (e) { console.warn('GM listesi okunamadı', e.message); }

  const app = express();
  app.set('trust proxy', true);
  app.use(require('./native').cors);   // Android uygulaması (https://localhost) için CORS
  app.use('/api/account/avatar', account.avatarParser);
  app.use(express.json({ limit: '20kb' }));
  // tanıtım sitesi ana sayfada, oyun /oyun adresinde
  const page = (f) => (req, res) => { res.setHeader('Cache-Control', 'no-cache'); res.sendFile(path.join(__dirname, '..', 'client', f)); };
  app.get('/', page('site.html'));
  app.get('/oyun', page('index.html'));
  app.get('/oyun/', (req, res) => res.redirect(301, '/oyun'));
  // eşya/yaratık/harita verisi yönetim panelindeki değişikliklerle birlikte bellekten gönderilir
  const sharedCache = {};
  for (const n of ['items', 'mobs', 'maps']) {
    const data = require(`../shared/${n}.json`);
    app.get(`/shared/${n}.json`, (req, res) => {
      const v = overrides.version();
      if (!sharedCache[n] || sharedCache[n].v !== v) sharedCache[n] = { v, body: require('zlib').gzipSync(Buffer.from(JSON.stringify(data))) };
      res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-cache'); res.setHeader('Content-Encoding', 'gzip');
      res.end(sharedCache[n].body);
    });
  }
  require('./native').routes(app);   // /native-manifest.json: Android uygulamasının indireceği dosya listesi (SHA-256)
  require('./assets').routes(app);   // /assets.json: ilk açılışta indirilecek dosya listesi
  // modeller, kod ve veriler sıkıştırılmış gönderilir (yaklaşık yarı boyut)
  app.use(gzipStatic(path.join(__dirname, '..', 'client')));
  app.use('/shared', gzipStatic(path.join(__dirname, '..', 'shared')));
  app.use(express.static(path.join(__dirname, '..', 'client'), {
    acceptRanges: true,
    setHeaders: (res, f) => { if (/\.[0-9a-f]{10}\.glb$/.test(f)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable'); },
  }));
  app.use('/shared', express.static(path.join(__dirname, '..', 'shared')));
  auth.routes(app);
  characters.routes(app);
  account.routes(app);
  app.get('/api/status', (req, res) => res.json({ ok: true, online: world.online() }));
  app.get('/indir', (req, res) => res.sendFile(path.join(__dirname, '..', 'client', 'indir.html')));
  app.get('/admin', (req, res) => res.sendFile(path.join(__dirname, '..', 'client', 'admin.html')));

  const server = http.createServer(app);
  const io = new Server(server, { cors: { origin: require('./native').ORIGINS } });
  const world = createWorld(io);
  admin.routes(app, world);

  const shutdown = async () => {
    console.log('Kapanıyor, oyuncular kaydediliyor…');
    await world.saveAll();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  server.listen(config.port, () => console.log(`ATABİS ONLINE çalışıyor: port ${config.port}`));
}

main().catch((e) => {
  console.error('Başlatılamadı:', e.message);
  if (e.code === 'ECONNREFUSED' || e.code === '28P01' || e.code === '3D000') {
    console.error('Veritabanına bağlanılamadı. .env içindeki DATABASE_URL değerini kontrol et.');
  }
  process.exit(1);
});
