import { hold } from './audio.js';
// Metin2 tarzı yükleme ekranı: dönen resim + ipucu + ilerleme çubuğu
const TIPS = [
  ['Metin Taşları', 'Metin taşlarını kır: ruh ve mücevher taşları düşer; ilk dönüşüm silahları sadece metinlerden çıkar.', 'mucevher_yakut'],
  ['Beceriler', 'Her seviyede beceri puanı kazanırsın. Sol taraftaki kılıç düğmesinden becerilerini geliştir.', 'ruh_savasci'],
  ['Bosslar', 'Bosslar çok güçlüdür. Arkadaşlarınla birlikte saldırırsan çok daha kolay yenersin.', 'ruh_guc'],
  ['Evcil Hayvan', 'Evcil hayvanlar seninle savaşır ve eşya toplar. Balık açarak pet sandığı bulabilirsin.', 'ruh_avci'],
  ['Görevler', 'Menü › Görevler bölümünde ana görevlerin var. Ödüller yaprak, çanta sayfası ve binek getirir.', 'mucevher_zumrut'],
  ['Savunma', 'Zırhını ve kalkanını geliştir; yüksek savunma boss darbelerini azaltır.', 'ruh_savunma'],
  ['İksirler', 'Can ve mana iksirlerini hızlı kullanım çubuğuna koy. Zor savaşlarda hayat kurtarır.', 'ruh_hayat'],
  ['Efsun', 'Efsun nesnesiyle eşyalarına ek güç ver. Balık açarken %15 şansla düşer.', 'mucevher_ametist'],
  ['Birlik', 'Lonca ve parti kur: ortak tecrübe, ortak güç. Birlikte oynamak daha eğlenceli.', 'ruh_buyu'],
  ['Hız', 'Çevikliğin yüksekse kaçınma şansın artar; okçular ve ninjalar bunda ustadır.', 'ruh_ceviklik'],
  ['Sınıflar', 'Savaşçı, Ninja, Sura ve Şaman; her sınıfın kendine has becerileri vardır.', 'ruh_saman'],
  ['Ruh Taşları', 'Ruh taşlarını eşyalarına yerleştirerek özelliklerini artırabilirsin.', 'ruh_sura'],
];
const $ = (id) => document.getElementById(id);
let timer = 0, prog = 0, pt = 0, startAt = 0, idx = 0;
function tip() {
  const t = TIPS[idx++ % TIPS.length];
  $('ldTitle').textContent = t[0]; $('ldTip').textContent = t[1];
  const im = $('ldImg'); im.style.opacity = 0;
  im.onload = () => { im.style.opacity = 1; }; im.src = `img/items/${t[2]}.png`;
}
export function loadingShow() {
  clearInterval(timer); clearInterval(pt);
  idx = Math.floor(Math.random() * TIPS.length); prog = 0; startAt = Date.now();
  hold(true, 'load');   // yükleme ekranı açıkken arkadaki karakter seçme sesleri çalmaz
  const el = $('loadScr'); el.classList.remove('out'); el.classList.add('show');
  tip(); timer = setInterval(tip, 4500);
  setBar(0);
  pt = setInterval(() => { prog += (92 - prog) * 0.04; setBar(prog); }, 200);
}
function setBar(v) { $('ldBar').style.width = v + '%'; $('ldPct').textContent = `Yükleniyor… %${Math.round(v)}`; }
export function loadingHide() {
  clearInterval(pt); setBar(100);
  const wait = Math.max(0, 2200 - (Date.now() - startAt));   // en az ~2 sn görünsün ki ipucu okunabilsin
  setTimeout(() => {
    const el = $('loadScr'); el.classList.add('out');
    setTimeout(() => { el.classList.remove('show'); clearInterval(timer); hold(false, 'load'); }, 520);
  }, wait);
}
