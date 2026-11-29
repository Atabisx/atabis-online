// Harita indirme ekranı: büyük haritanın oyuncunun çevresindeki ilk parçaları inene kadar gösterilir.
// Dosyalar yerelde varsa ekran hiç açılmaz. Kalan parçalar oyun sırasında arka planda (Wi-Fi'da) iner.
import { loadManifest, neededFiles, missingBytes, fetchSet, pruneStore, netInfo } from './world/mapstream.js';

let el = null;
function build() {
  if (el) return el;
  el = document.createElement('div'); el.id = 'mapDl';
  el.innerHTML = `<div class="dl-wrap">
    <h1 class="lg-title"><span class="lg-a">ATABİS</span><span class="lg-b"><i></i>ONLINE<i></i></span></h1>
    <div class="dl-map" id="dlMap"></div>
    <div class="dl-bar"><div class="dl-fill" id="dlFill"></div></div>
    <div class="dl-row"><b id="dlPct">0%</b><span id="dlMb"></span><span id="dlSpeed"></span></div>
    <div class="dl-net" id="dlNet"></div>
    <div class="dl-msg" id="dlMsg"></div>
    <div class="dl-btns"><button id="dlGo" style="display:none">Mobil veriyle indir</button><button id="dlRetry" class="alt" style="display:none">Tekrar dene</button></div>
  </div>`;
  document.body.appendChild(el);
  return el;
}
const $ = (id) => document.getElementById(id);
const mb = (b) => (b / 1048576).toFixed(b < 10485760 ? 2 : 1);

// def: harita tanımı (model.chunks var), at: oyuncunun giriş noktası (dünya x,z). Hazır olunca çözülür.
export async function ensureMapAssets(def, at) {
  const M = def.model;
  const man = await loadManifest('models/maps/' + M.chunks);
  const mx = (at[0] - M.x) / M.scale, mz = (at[1] - M.z) / M.scale;
  const need = neededFiles(man, mx, mz);
  pruneStore(man);
  const miss = await missingBytes(man, need);
  if (miss === 0) return man;                       // hepsi yerelde: ekran yok
  build(); el.classList.add('open'); $('dlMap').textContent = def.name;
  const start = async () => {
    $('dlGo').style.display = 'none'; $('dlRetry').style.display = 'none'; $('dlMsg').textContent = 'Harita indiriliyor…';
    const total0 = need.reduce((n, f) => n + f.e.size, 0);
    const upd = (p) => {
      const pct = Math.floor((p.done / p.total) * 100);
      $('dlFill').style.width = pct + '%'; $('dlPct').textContent = pct + '%';
      $('dlMb').textContent = `${mb(p.done)} / ${mb(p.total)} MB`;
      $('dlSpeed').textContent = p.speed > 0 ? `${mb(p.speed)} MB/sn` : '';
    };
    upd({ done: 0, total: total0, speed: 0 });
    const ctl = new AbortController();
    const onOff = () => { $('dlMsg').textContent = 'Bağlantı koptu. Gelince kaldığı yerden devam eder.'; };
    window.addEventListener('offline', onOff);
    try {
      for (let i = 0; ; i++) {
        try { await fetchSet(man, need, upd, ctl.signal, netInfo().cellular ? 2 : 3); break; }
        catch (e) {
          if (i >= 4) throw e;
          $('dlMsg').textContent = 'Bağlantı sorunu, yeniden deneniyor…';
          await new Promise((r) => setTimeout(r, 1500 + i * 1500));
          if (!navigator.onLine) await new Promise((r) => { const f = () => { window.removeEventListener('online', f); r(); }; window.addEventListener('online', f); });
          $('dlMsg').textContent = 'Kaldığı yerden devam ediliyor…';
        }
      }
      $('dlMsg').textContent = 'Hazır!'; $('dlFill').style.width = '100%'; $('dlPct').textContent = '100%';
      await new Promise((r) => setTimeout(r, 350));
    } catch (e) {
      $('dlMsg').textContent = 'İndirme tamamlanamadı: ' + (e.message || e);
      $('dlRetry').style.display = '';
      await new Promise((r) => { $('dlRetry').onclick = () => r(); });
      window.removeEventListener('offline', onOff);
      return start();
    } finally { window.removeEventListener('offline', onOff); }
  };
  const n = netInfo();
  $('dlNet').textContent = `${n.label} · indirilecek ${mb(miss)} MB`;
  if (n.cellular && miss > 15 * 1048576) {
    // mobil veride büyük indirme: kullanıcı onaylasın
    $('dlMsg').textContent = `Mobil veri kullanıyorsun. ${mb(miss)} MB inecek.`;
    $('dlGo').style.display = '';
    await new Promise((r) => { $('dlGo').onclick = () => r(); });
  }
  await start();
  el.classList.remove('open');
  return man;
}
