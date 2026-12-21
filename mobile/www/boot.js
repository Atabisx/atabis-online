// ORZA 2 önyükleyici: APK içindeki tek sayfa. Oyun dosyalarını sunucudan indirip telefonun uygulama klasörüne (Directory.Data/orza2) yazar,
// SHA-256 ile doğrular, güncellemeleri farkla indirir; sonra oyunu YEREL dosyadan açar. Oyun açılırken web sitesi gerekmez.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var FS = (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Filesystem) || null;
  var API = (window.ORZA_API_DEFAULT || 'https://orza2.com').replace(/\/+$/, '');
  try { var o = localStorage.getItem('orza_api'); if (o) API = o.replace(/\/+$/, ''); } catch (e) { /* yok */ }
  var APK = Number(window.ORZA_APK) || 1, DIR = 'orza2', PAR = 3, CHUNK = 3 * 1024 * 512;   // ~1,5 MB
  var q = new URLSearchParams(location.search), VERIFY = q.has('verify');
  try { if (localStorage.getItem('orza_verify')) { VERIFY = true; localStorage.removeItem('orza_verify'); } } catch (e) { /* yok */ }
  var state = { installed: {}, man: null };

  function say(t, sub) { $('msg').textContent = t; $('sub').textContent = sub || ''; }
  function bar(done, total) { $('fill').style.width = (total ? Math.min(100, done / total * 100) : 0) + '%'; }
  function mb(n) { return (n / 1048576).toFixed(n > 10485760 ? 0 : 1) + ' MB'; }
  function ask(html, buttons) {
    return new Promise(function (res) {
      var box = $('btns'); box.innerHTML = ''; $('ask').innerHTML = html; $('ask').style.display = 'block';
      buttons.forEach(function (b) { var e = document.createElement('button'); e.textContent = b[0]; if (b[2]) e.className = 'alt'; e.onclick = function () { box.innerHTML = ''; $('ask').style.display = 'none'; res(b[1]); }; box.appendChild(e); });
    });
  }
  function b64(buf) { var u = new Uint8Array(buf), s = '', i, n = 0x8000; for (i = 0; i < u.length; i += n) s += String.fromCharCode.apply(null, u.subarray(i, i + n)); return btoa(s); }
  function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
  function enc(p) { return p.split('/').map(encodeURIComponent).join('/'); }

  // indirme sırasında dönen tanıtım kartları (APK içinde; internet gerekmez)
  var TIPS = [
    ["Durum puanlarını harca", "K tuşundan her seviyede gelen 3 puanı ana özelliğine ver: Alp ve Yalaz GÜÇ, Akıncı ve Avcı ÇEVİKLİK, Kam ZEKA.", "slides/s2.webp"],
    ["Beceri puanını boşa bırakma", "Beceri düğmesi parlıyorsa harcanmamış puanın var. Sınıfının becerilerini yükselt.", "slides/s2.webp"],
    ["Ana görevleri bitir", "İlk Adımlar, Beceri Çırağı, Vahşi Avcı, İlk Metin ve Boss Avı sana ödül ve hızlı seviye verir.", "slides/s2.webp"],
    ["Metin Avcısı", "Sv.10 sonrası 50 metin taşı kır, Pet Geliştirme Perşömeni kazan.", "slides/s2.webp"],
    ["Petini geliştir", "Perşömen kuşandığın petin seviyesini artırır. Her seviye pet gücüne +%4 verir.", "slides/s2.webp"],
    ["Eşyalarını yükselt", "Demirciden eşyanı +15 e kadar çıkar. +9 sonrası şans düşer.", "slides/s2.webp"],
    ["Takım bonusu", "Aynı kademeden 2, 4, 6 ve 8 parça giyince can, saldırı, savunma ve tecrübe bonusu gelir.", "slides/s2.webp"],
    ["Kanat evrimi", "Boss ve metin taşından düşen Kanat Tüyü ile kanadını Ölümsüz kademeye taşı (x2,2 güç).", "slides/s2.webp"],
    ["Dönüşüm", "Sv.30+: canavar keserek Öfke doldur, dolunca 20 saniye boyunca çok daha güçlü ol.", "slides/s2.webp"],
    ["Haftalık görevler", "Her pazartesi yenilenir. Tecrübe, yang, pet yumurtası ve kutsama kazandırır.", "slides/s2.webp"],
    ["Başarımlar", "Av, boss, metin ve balık başarımlarını aç: yang, eşya ve unvan kazan.", "slides/s2.webp"],
    ["Arena ve lonca", "Sv.20+ Crimson Arena da yarış, loncanla savaşıp kasaya 500.000 yang kazan.", "slides/s2.webp"]
  ];
  var POSTERS = [];   // Afişler kapalı: arka plan sabit, yalnızca ipucu yazıları döner. Afiş açmak için dosyaları ekle: ['slides/p_kanat.webp', 'slides/p_boss.webp', 'slides/p_metin.webp', 'slides/p_esya.webp', 'slides/p_arena.webp', 'slides/p_puan.webp']   // tam ekran tanıtım afişleri (yeni afiş: dosyayı slides/ içine koy, buraya ekle)
  (function () {
    var bg = $('bg'), tip = $('tip'), IM = ['slides/s2.webp'], items = [], i;
    var bgs = IM.concat(POSTERS).map(function (u) { var d = document.createElement('div'); d.className = 'sl'; d.style.backgroundImage = 'url(' + u + ')'; bg.appendChild(d); return d; });
    bgs.slice(IM.length).forEach(function (d) { d.classList.add('poster'); });
    var tps = TIPS.map(function (t) { var d = document.createElement('div'); d.className = 'tp'; d.innerHTML = '<b></b><span></span>'; d.firstChild.textContent = t[0]; d.lastChild.textContent = t[1]; tip.appendChild(d); return d; });
    for (i = 0; i < tps.length; i++) { items.push({ tip: i, bg: 0 }); if (POSTERS.length && i % 2 === 1) items.push({ poster: (i / 2 | 0) % POSTERS.length }); }
    var k = 0;
    function tick() {
      var it = items[k]; k = (k + 1) % items.length;
      document.body.classList.toggle('poster', it.poster != null);
      tps.forEach(function (e, n) { e.classList.toggle('on', n === it.tip); });
      bgs.forEach(function (e, n) { e.classList.toggle('on', n === (it.poster != null ? IM.length + it.poster : 0)); });
      clearTimeout(tick.t); tick.t = setTimeout(tick, it.poster != null ? 7000 : 5000);
    }
    tick();
  })();
 async function readInstalled() {
    try { var r = await FS.readFile({ path: DIR + '/installed.json', directory: 'DATA', encoding: 'utf8' }); return JSON.parse(r.data); } catch (e) { return { v: 0, files: {} }; }
  }
  async function saveInstalled(inst) { await FS.writeFile({ path: DIR + '/installed.json', directory: 'DATA', encoding: 'utf8', data: JSON.stringify(inst), recursive: true }); }
  async function fileSize(p) { try { var s = await FS.stat({ path: DIR + '/' + p, directory: 'DATA' }); return Number(s.size); } catch (e) { return -1; } }
  async function removeFile(p) { try { await FS.deleteFile({ path: DIR + '/' + p, directory: 'DATA' }); } catch (e) { /* yok */ } }

  // tek dosya: indir → özet doğrula → yaz. Doğrulama yazmadan önce olduğundan bozuk dosya diske girmez.
  async function getFile(f, tries) {
    var p = f[0], size = f[1], hash = f[2];
    for (var t = 0; t < (tries || 3); t++) {
      try {
        var r = await fetch(API + '/' + enc(p) + '?v=' + hash.slice(0, 8), { cache: 'no-store' });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        var buf = await r.arrayBuffer();
        if (buf.byteLength !== size) throw new Error('boyut');
        var h = hex(await crypto.subtle.digest('SHA-256', buf));
        if (h !== hash) throw new Error('özet');
        var path = DIR + '/' + p;
        if (buf.byteLength <= CHUNK) await FS.writeFile({ path: path, directory: 'DATA', data: b64(buf), recursive: true });
        else for (var o = 0; o < buf.byteLength; o += CHUNK) {
          var part = b64(buf.slice(o, o + CHUNK));
          if (o === 0) await FS.writeFile({ path: path, directory: 'DATA', data: part, recursive: true });
          else await FS.appendFile({ path: path, directory: 'DATA', data: part });
        }
        return size;
      } catch (e) { if (t === (tries || 3) - 1) throw new Error(p + ': ' + (e && e.message || e)); await new Promise(function (r2) { setTimeout(r2, 800 * (t + 1)); }); }
    }
  }

  async function fetchManifest() {
    var last;
    for (var i = 0; i < 6; i++) {
      try {
        var r = await fetch(API + '/native-manifest.json', { cache: 'no-store' });
        if (r.status === 503) { say('Sunucu dosya listesini hazırlıyor…', 'İlk seferde birkaç dakika sürebilir'); await new Promise(function (x) { setTimeout(x, 5000); }); continue; }
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return await r.json();
      } catch (e) { last = e; await new Promise(function (x) { setTimeout(x, 1500); }); }
    }
    throw last || new Error('manifest');
  }

  // Oyunu yerel dosyadan aç. Açılmazsa sebebi ekranda göster ve "siteden aç" yedeği sun.
  async function launch() {
    say('Oyun açılıyor…'); bar(1, 1);
    var url = '', info = '', info0 = '';
    try {
      var u = await FS.getUri({ path: DIR + '/index.html', directory: 'DATA' });
      url = window.Capacitor.convertFileSrc(u.uri); info = url; info0 = u.uri;
      var r = await fetch(url, { cache: 'no-store' });
      if (!r.ok) throw new Error('yerel sayfa HTTP ' + r.status);
      var txt = await r.text();
      if (txt.indexOf('js/main.js') < 0) throw new Error('index.html bozuk (' + txt.length + ' bayt)');
    } catch (e) {
      return fail('Oyun dosyası açılamadı: ' + String(e && e.message || e), info);
    }
    var t = setTimeout(function () { fail('Oyun sayfası 12 sn içinde açılmadı', info); }, 12000);
    window.addEventListener('pagehide', function () { clearTimeout(t); });
    // Resmî yol: Capacitor'ın sunucu kök klasörünü oyun klasörüne çevir (https://localhost/ artık orza2/ içinden gelir, köprü ve eklentiler çalışır).
    // _capacitor_file_ adresine doğrudan gitmek bu WebView'da gezinmiyordu.
    try {
      var W = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.WebView;
      if (W && W.setServerBasePath) {
        var dir = decodeURIComponent(info0.replace(/^file:\/\//, '').replace(/\/index\.html$/, ''));
        await W.setServerBasePath({ path: dir });
        return;
      }
    } catch (e) { return fail('Sunucu klasörü ayarlanamadı: ' + String(e && e.message || e), info0); }
    location.replace(url + (location.search || ''));
  }
  async function fail(msg, info) {
    var c = await ask('<b>' + msg + '</b><br><small>' + String(info || '').slice(0, 140) + '</small>', [['DOSYALARI DOĞRULA', 1], ['SİTEDEN AÇ', 2, 1], ['TEKRAR DENE', 3, 1]]);
    if (c === 2) { location.href = API + '/oyun?app=1'; return; }
    if (c === 3) return launch();
    try { await FS.deleteFile({ path: DIR + '/installed.json', directory: 'DATA' }); } catch (e) { /* yok */ }
    location.replace(location.pathname + '?verify=1');
  }

  async function run() {
    if (!FS) { say('Bu sayfa yalnızca ORZA 2 uygulaması içinde çalışır.'); return; }
    state.installed = await readInstalled();
    var haveLocal = (await fileSize('index.html')) > 0 && state.installed.v;
    var man = null;
    try { say('Güncellemeler denetleniyor…'); man = await fetchManifest(); }
    catch (e) {
      if (haveLocal && !VERIFY) { say('Sunucuya ulaşılamadı', 'Çevrimdışı kurulu sürümle açılıyor…'); await new Promise(function (x) { setTimeout(x, 900); }); return launch(); }
      var again = await ask('<b>Sunucuya bağlanılamadı</b><br>İnternetini kontrol et.' + (haveLocal ? '' : '<br>İlk kurulum için internet gerekir.'), [['TEKRAR DENE', 1], haveLocal ? ['KURULU SÜRÜMLE AÇ', 2, 1] : null].filter(Boolean));
      return again === 2 ? launch() : run();
    }
    if (man.minApk && man.minApk > APK) { await ask('<b>Yeni uygulama sürümü gerekli</b><br>Oyuna girmek için ORZA 2 uygulamasını güncellemelisin (siteden yeni APK indir).', [['TAMAM', 1]]); if (haveLocal) return launch(); return; }

    var need = [], inst = state.installed.files || {}, keep = {};
    say(VERIFY ? 'Dosyalar doğrulanıyor…' : 'Dosyalar karşılaştırılıyor…');
    var base = man.files.filter(function (f) { return f[3] === 'b'; });
    for (var i = 0; i < base.length; i++) {
      var f = base[i]; keep[f[0]] = 1;
      if (inst[f[0]] === f[2] && (await fileSize(f[0])) === f[1]) continue;        // aynı özet + doğru boyut = tamam
      need.push(f);
      if (i % 40 === 0) bar(i, base.length);
    }
    var total = need.reduce(function (a, f) { return a + f[1]; }, 0);
    if (need.length) {
      var first = !haveLocal;
      var go = await ask('<b>' + (first ? 'Oyun dosyaları indirilecek' : 'Güncelleme var') + '</b><br>' + need.length + ' dosya · ' + mb(total) + '<br><small>Wi-Fi ile indirmen önerilir. Dosyalar telefonunda saklanır, bir daha inmez.</small>', [['İNDİR', 1], ['İPTAL', 0, 1]]);
      if (!go) { if (haveLocal) return launch(); return run(); }
      try {
        if (navigator.storage && navigator.storage.estimate) { var es = await navigator.storage.estimate(); if (es.quota && es.usage != null && es.quota - es.usage < total * 1.1) { var c = await ask('<b>Boş alan az olabilir</b><br>Gereken ~' + mb(total) + '. Yine de devam edilsin mi?', [['DEVAM', 1], ['İPTAL', 0, 1]]); if (!c) return run(); } }
      } catch (e) { /* yok */ }
      var done = 0, idx = 0, failed = null, startT = Date.now();
      $('fill').parentNode.style.display = 'block';
      async function worker() {
        while (!failed && idx < need.length) {
          var f2 = need[idx++];
          try { done += await getFile(f2); inst[f2[0]] = f2[2]; bar(done, total); var sec = (Date.now() - startT) / 1000; say('İndiriliyor… %' + Math.floor(done / total * 100), mb(done) + ' / ' + mb(total) + (sec > 3 ? ' · ' + (done / 1048576 / sec).toFixed(1) + ' MB/sn' : '')); }
          catch (e) { failed = e; }
          if (idx % 25 === 0) { state.installed = { v: 0, files: inst }; await saveInstalled(state.installed).catch(function () {}); }   // yarıda kalırsa kaldığı yerden sürer
        }
      }
      await Promise.all(Array.from({ length: PAR }, worker));
      state.installed = { v: 0, files: inst }; await saveInstalled(state.installed).catch(function () {});
      if (failed) { var rr = await ask('<b>İndirme tamamlanamadı</b><br><small>' + String(failed.message || failed).slice(0, 120) + '</small>', [['KALDIĞI YERDEN DEVAM', 1]]); return run(); }
    }
    for (var k in inst) if (!keep[k] && !/^lazy\//.test(k)) { await removeFile(k); delete inst[k]; }   // sunucudan kalkan dosyalar silinir
    await saveInstalled({ v: man.v, files: inst, apk: APK });
    return launch();
  }
  window.addEventListener('DOMContentLoaded', function () { run().catch(function (e) { ask('<b>Beklenmeyen hata</b><br><small>' + String(e && e.message || e).slice(0, 160) + '</small>', [['TEKRAR DENE', 1]]).then(function () { location.reload(); }); }); });
})();
