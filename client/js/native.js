// Android uygulaması (Capacitor) içinde çalışırken: oyun telefonun uygulama klasöründen açılır (mobile/www/boot.js indirir),
// sunucuya yalnızca oyun verisi için bağlanılır. Tarayıcıda hiçbir şey yapmaz.
//  • /api, /shared, /assets.json ve socket.io istekleri gerçek sunucuya (ORZA_API) yönlenir
//  • yerelde olmayan "büyük" dosyalar (harita parçaları, HQ/LQ karakterler) sunucudan çekilir ve Cache API'ye (uygulama depolaması) saklanır
(function () {
  // Hata kutusu: oyun açılırken bir dosya/modül yüklenemez ya da kod hata verirse sebebi ekranın altında gösterir (siyah ekranda takılmayı anlamak için)
  (function () {
    var box, n = 0;
    function show(m) {
      if (n++ > 6) return;
      if (!box) { box = document.createElement('div'); box.style.cssText = 'position:fixed;left:8px;right:8px;bottom:8px;z-index:2147483647;background:rgba(40,0,0,.92);color:#ffd;font:12px/1.4 monospace;padding:8px;border:1px solid #f66;border-radius:6px;max-height:40vh;overflow:auto;white-space:pre-wrap'; (document.body || document.documentElement).appendChild(box); box.onclick = function () { box.remove(); box = null; n = 99; }; }
      box.textContent += m + '\n';
    }
    window.addEventListener('error', function (e) { var t = e.target; if (t && t.tagName === 'LINK') return; if (t && (t.src || t.href)) show('YÜKLENEMEDİ: ' + (t.src || t.href).replace(/^.*_capacitor_file_/, '')); else show('HATA: ' + (e.message || '') + ' ' + (e.filename || '').replace(/^.*\//, '') + ':' + (e.lineno || '')); }, true);
    window.addEventListener('unhandledrejection', function (e) { show('SÖZ HATASI: ' + String(e.reason && (e.reason.message || e.reason)).slice(0, 200)); });
  })();
  var C = window.Capacitor;
  var native = !!(C && C.isNativePlatform && C.isNativePlatform()) || /AtabisApp/.test(navigator.userAgent);
  if (!native) return;
  window.ORZA_NATIVE = true;

  var API = '';
  try { API = localStorage.getItem('orza_api') || ''; } catch (e) { /* yok */ }
  window.ORZA_API = API = (API || 'https://orza2.com').replace(/\/+$/, '');
  var BASE = location.href.replace(/[?#].*$/, '').replace(/[^\/]*$/, '');           // oyunun kurulu olduğu klasör (…/orza2/)
  var ORIGIN = location.origin;
  var REMOTE = /^\/(api\/|shared\/|assets\.json|native-manifest\.json|socket\.io\/)/;   // her zaman sunucudan
  var LAZY = /^(models\/maps\/|models\/chars_hq\/|models\/chars_lq\/)/;               // gerektiğinde sunucudan iner, önbelleğe alınır
  var CACHE = 'orza-lazy-v1';
  var realFetch = window.fetch.bind(window);

  function remoteReq(url, input, init) {
    if (typeof input === 'string') return [url, init];
    return [new Request(url, input), undefined];                                         // Request nesnesi (three.js FileLoader) aynen taşınır
  }
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : (input && input.url);
    if (!url) return realFetch(input, init);
    var abs; try { abs = new URL(url, location.href); } catch (e) { return realFetch(input, init); }
    if (abs.origin !== ORIGIN) return realFetch(input, init);                            // dış adresler olduğu gibi
    var pth = abs.pathname + abs.search;
    if (REMOTE.test(abs.pathname)) { var a = remoteReq(API + pth, input, init); return realFetch(a[0], a[1]); }
    var href = abs.href.split('?')[0], rel = href.indexOf(BASE) === 0 ? decodeURIComponent(href.slice(BASE.length)) : null;
    if (!rel || !LAZY.test(rel)) return realFetch(input, init);
    var hasRange = false; try { hasRange = !!((init && init.headers && (init.headers.Range || init.headers.range)) || (input.headers && input.headers.get && input.headers.get('Range'))); } catch (e) { /* yok */ }
    var cp = remoteReq(API + '/' + rel.split('/').map(encodeURIComponent).join('/'), typeof input === 'string' ? input : input.clone(), init);
    return realFetch(typeof input === 'string' ? input : input.clone(), init).then(function (r) {
      if (r.ok || r.status === 206) return r;
      if (hasRange || !window.caches) return realFetch(cp[0], cp[1]);                    // parçalı (Range) istekler doğrudan sunucudan
      return caches.open(CACHE).then(function (c) {
        return c.match(rel).then(function (hit) {
          if (hit) return hit;
          return realFetch(cp[0], cp[1]).then(function (net) { if (net.ok) { try { c.put(rel, net.clone()); } catch (e) { /* kota */ } } return net; });
        });
      });
    }).catch(function () { return realFetch(cp[0], cp[1]); });
  };
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* yok */ }
  // oyun içinden dosya doğrulama / güncelleme: önyükleyiciye dön
  window.orzaVerifyFiles = function () {       // önyükleyiciye (APK içi sayfa) dön; bir sonraki açılışta da doğrulama yapılır
    try { localStorage.setItem('orza_verify', '1'); } catch (e) { /* yok */ }
    var W = C && C.Plugins && C.Plugins.WebView;
    if (W && W.setServerAssetPath) W.setServerAssetPath({ path: 'public' });
    else alert('Dosyalar bir sonraki açılışta doğrulanacak: uygulamayı tamamen kapatıp yeniden aç.');
  };
  document.addEventListener('DOMContentLoaded', function () {   // ayarlardaki "Android uygulaması" bağlantısı → dosya doğrulama düğmesi
    var a = document.getElementById('setApk'); if (!a) return;
    a.textContent = '🔄 Oyun dosyalarını doğrula / güncelle'; a.removeAttribute('target'); a.href = '#';
    a.addEventListener('click', function (e) { e.preventDefault(); window.orzaVerifyFiles(); });
  });
})();
