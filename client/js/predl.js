// İlk açılışta oyun dosyalarını telefona/bilgisayara indirir (servis çalışanının önbelleğine).
// Bir kez inince oyun hızlı açılır ve internet harcamaz. Dosya listesi: /assets.json (server/assets.js).
// Yarıda kesilirse inenler kalır, kalan dosyalardan devam eder. Harita parçaları kendi akışıyla (mapdl.js) iner.
import { netInfo } from './world/mapstream.js';
import { hold } from './audio.js';

const OKK = 'orza_predl_ok', SKIPK = 'orza_predl_skip', SKIP_MS = 3 * 24 * 3600 * 1000, MIN_SHOW = 8 * 1048576, PAR = 4;
const mb = (b) => (b / 1048576).toFixed(b < 10485760 ? 1 : 0);
let el = null, running = false, abort = false;

// karakter kalitesi (game.js ile aynı kural): gerekmeyen sürüm indirilmez
function wantFile(u) {
  let gfx; try { gfx = JSON.parse(localStorage.getItem('atabis_settings') || '{}').gfx; } catch (e) { /* yok */ }
  let hq = false;
  try { hq = gfx === 0 ? false : (gfx === 2 && Math.min(screen.width, screen.height) >= 700) || (matchMedia('(pointer: fine)').matches && Math.min(screen.width, screen.height) >= 700); } catch (e) { /* yok */ }
  if (u.startsWith('models/chars_hq/')) return hq;
  if (u.startsWith('models/chars_lq/')) return gfx === 0;
  return true;
}
function build() {
  hold(true);   // indirme ekranı açıkken arkadaki karakter sesleri susar (ekran kapanınca hide() açar)
  if (el) return el;
  el = document.createElement('div'); el.id = 'preDl';
  el.innerHTML = `<div class="dl-wrap">
    <h1 class="lg-title"><img class="lg-img" src="img/orza2_logo_login.webp" alt="ORZA 2"></h1>
    <div class="dl-map">OYUN DOSYALARI</div>
    <div class="dl-msg" id="pdMsg"></div>
    <div class="dl-bar"><div class="dl-fill" id="pdFill"></div></div>
    <div class="dl-row"><b id="pdPct">0%</b><span id="pdMb"></span><span id="pdSpeed"></span></div>
    <div class="dl-net" id="pdNet"></div>
    <div class="dl-btns"><button id="pdGo">İndir</button><button id="pdLater" class="alt">Sonra</button></div>
  </div>`;
  document.body.appendChild(el);
  return el;
}
const $ = (id) => document.getElementById(id);
const hide = () => { if (el) el.classList.remove('open'); hold(false); };

async function cached(u) { try { return !!(await caches.match(new URL(u, location.origin + '/'))); } catch (e) { return false; } }
async function listMissing() {
  const r = await fetch('/assets.json', { cache: 'no-cache' });
  if (!r.ok) throw new Error('liste yok');
  const man = await r.json();
  const want = man.files.filter(([u]) => wantFile(u)), miss = [];
  for (let i = 0; i < want.length; i += 40) {
    const part = want.slice(i, i + 40), has = await Promise.all(part.map(([u]) => cached(u)));
    part.forEach((f, k) => { if (!has[k]) miss.push(f); });
  }
  return { v: man.v, miss, total: want.reduce((n, f) => n + f[1], 0), missBytes: miss.reduce((n, f) => n + f[1], 0) };
}
async function getOne(u) {
  for (let t = 0; t < 3; t++) {
    try {
      const res = await fetch(new URL(u, location.origin + '/'));
      if (!res.ok) throw new Error(res.status);
      await res.arrayBuffer();           // gövde tamamen inmeden dosya sayılmaz; servis çalışanı aynı anda önbelleğe yazar
      return true;
    } catch (e) { if (abort) return false; await new Promise((r) => setTimeout(r, 600 * (t + 1))); }
  }
  return false;
}
async function run(info) {
  running = true; abort = false;
  $('pdGo').style.display = 'none'; $('pdLater').textContent = 'Durdur';
  $('pdMsg').textContent = 'Oyun dosyaları iniyor. Bu ekranı kapatma; yarıda kalırsa kaldığı yerden devam eder.';
  const t0 = performance.now(); let done = 0, failed = 0, idx = 0;
  const upd = () => {
    const pct = Math.min(100, Math.floor(done / info.missBytes * 100)), sec = Math.max(1, (performance.now() - t0) / 1000);
    $('pdFill').style.width = pct + '%'; $('pdPct').textContent = pct + '%';
    $('pdMb').textContent = `${mb(done)} / ${mb(info.missBytes)} MB`; $('pdSpeed').textContent = `${(done / sec / 1048576).toFixed(1)} MB/sn`;
  };
  await Promise.all(Array.from({ length: PAR }, async () => {
    while (!abort && idx < info.miss.length) {
      const [u, size] = info.miss[idx++];
      if (await getOne(u)) done += size; else if (!abort) failed++;
      upd();
    }
  }));
  running = false;
  if (abort) { $('pdMsg').textContent = 'Durduruldu. İndirilenler saklandı.'; $('pdGo').style.display = ''; $('pdGo').textContent = 'Devam et'; $('pdLater').textContent = 'Kapat'; return; }
  if (failed) { $('pdMsg').textContent = `${failed} dosya inemedi. İnternetini kontrol edip tekrar dene.`; $('pdGo').style.display = ''; $('pdGo').textContent = 'Tekrar dene'; $('pdLater').textContent = 'Kapat'; return; }
  try { localStorage.setItem(OKK, info.v); } catch (e) { /* yok */ }
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) { /* yok */ }   // telefon önbelleği silmesin
  $('pdFill').style.width = '100%'; $('pdPct').textContent = '100%'; $('pdMsg').textContent = 'Hazır! Oyun artık hızlı açılır.';
  setTimeout(hide, 1200);
}

// manual: ayarlardaki düğme (bekleme süresine ve "tamam" bayrağına bakmaz)
export async function openPredl(manual) {
  if (window.ORZA_NATIVE) { if (manual && window.orzaVerifyFiles) window.orzaVerifyFiles(); return; }   // uygulamada dosyaları önyükleyici yönetir
  if (running) { build().classList.add('open'); return; }
  if (!('serviceWorker' in navigator) || !window.isSecureContext || !window.caches) { if (manual) alert('Bu adreste dosya indirme desteklenmiyor (https gerekir).'); return; }
  try {
    if (!navigator.serviceWorker.controller) await Promise.race([navigator.serviceWorker.ready, new Promise((r) => setTimeout(r, 4000))]);
    if (!navigator.serviceWorker.controller) await new Promise((r) => { navigator.serviceWorker.addEventListener('controllerchange', r, { once: true }); setTimeout(r, 4000); });
    const info = await listMissing();
    if (info.missBytes < (manual ? 1 : MIN_SHOW)) { if (!info.missBytes) { try { localStorage.setItem(OKK, info.v); } catch (e) { /* yok */ } } if (manual) { build().classList.add('open'); $('pdGo').style.display = 'none'; $('pdLater').textContent = 'Kapat'; $('pdMsg').textContent = 'Bütün oyun dosyaları zaten telefonunda.'; $('pdFill').style.width = '100%'; $('pdPct').textContent = '100%'; $('pdMb').textContent = ''; $('pdSpeed').textContent = ''; $('pdNet').textContent = ''; } return; }
    build().classList.add('open');
    const n = netInfo();
    $('pdFill').style.width = '0%'; $('pdPct').textContent = '0%'; $('pdMb').textContent = `${mb(info.missBytes)} MB indirilecek`; $('pdSpeed').textContent = '';
    $('pdMsg').textContent = 'İlk kurulum: oyun dosyaları bir kez inecek. Sonra oyun hızlı açılır ve internet harcamaz.';
    $('pdNet').textContent = n.cellular ? `Bağlantı: ${n.label}. Mobil veri harcar, Wi-Fi'da indirmen önerilir.` : `Bağlantı: ${n.label}`;
    $('pdNet').style.color = n.cellular ? '#ff9a5a' : '';
    $('pdGo').style.display = ''; $('pdGo').textContent = n.cellular ? 'Mobil veriyle indir' : 'İndir'; $('pdLater').textContent = 'Sonra';
    $('pdGo').onclick = () => run(info);
    $('pdLater').onclick = () => {
      if (running) { abort = true; return; }
      if (!manual) { try { localStorage.setItem(SKIPK, String(Date.now())); } catch (e) { /* yok */ } }
      hide();
    };
  } catch (e) { /* liste alınamadı: oyun eskisi gibi dosyaları gerektikçe indirir */ }
}

// otomatik: açılışta bir kez; tamamlandıysa ya da yakın zamanda "Sonra" denmişse sormaz
export function initPredl() {
  let ok = null, skip = 0; try { ok = localStorage.getItem(OKK); skip = Number(localStorage.getItem(SKIPK)) || 0; } catch (e) { /* yok */ }
  if (Date.now() - skip < SKIP_MS) return;
  setTimeout(() => { openPredl(false); }, 2500);
  void ok;
}
