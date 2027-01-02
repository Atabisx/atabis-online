# ATABİS ONLINE

Tarayıcıda, telefondan oynanan 3D MMORPG. Metin2'den ilham alır; içerik, kod ve tasarım projenin kendisine aittir.

## Durum

### Alan adı bağlama

1. Alan adını aldığın sitede DNS ayarlarına iki A kaydı ekle: `@` ve `www` → sunucunun IP adresi.
2. 5-30 dakika bekle, sonra sunucuda proje klasöründe: `sudo bash scripts/domain.sh alanadi.com`
3. Betik nginx'i kurar, oyunu (3100) alan adına bağlar, ücretsiz HTTPS sertifikası alır. Oyun: `https://alanadi.com`

### Aşama 8.9 (bu sürüm): karakterler orijinal dokularıyla

- `tools/charsimp.py`: orijinal modelin UV adalarını (doku parçalarını) koruyarak sadeleştirir; konumlar adalar arasında ortak olduğu için çatlak yok, her üçgen kendi doku parçasında kaldığı için orijinal doku, normal, metal/pürüz ve ışıma haritaları birebir kullanılır (pişirme yok, çizgi/kumlanma yok).
- İskelet ağırlıkları eski iskeletli sürümden aktarılır; `_LQTRI` ile giyilen zırhlar doğru gövde parçalarını gizler.
- Boyutlar: bilgisayar ~250 bin üçgen 6,6-9,7 MB, telefon ~135 bin üçgen 4,5-6,2 MB, Düşük ~58 bin üçgen ve 1024 doku 2-2,5 MB (sıkıştırmadan önce).
- Kullanım: `python3 tools/charsimp.py iskeletli_eski.glb orijinal.glb cikti.glb --tris 140000 [--tex 1024]`. İskeletli eski sürümler git geçmişinde (9fd406e).

### Aşama 8.8: telefonda da ayrıntılı karakterler, sıkıştırılmış dosyalar

- Üç kalite: bilgisayar `models/chars_hq` (4096 doku), telefon `models/chars` (aynı ayrıntılı model, 2048 doku), Grafik: Düşük `models/chars_lq` (hafif).
- `tools/charpack.py`: dokuyu küçültür, sıralı indeksi atar (oyun yüklerken kurar).
- `server/gzip.js`: modeller, kod ve veriler sıkıştırılarak gönderilir (ek paket yok). Örnek: Yalaz telefon dosyası 19,5 MB yerine 7,8 MB iner. Sıkıştırılmış kopyalar sunucunun geçici klasöründe saklanır; dosya değişince yenilenir.

### Aşama 8.7: bilgisayarda yüksek ayrıntılı karakterler

- Bilgisayarda (fare + büyük ekran; ya da Grafik: Yüksek) karakterler `models/chars_hq/` sürümünü kullanır: ~3 kat üçgen (110-180 bin), 4096 piksel pişirilmiş renk, normal, metal/pürüz ve ışıma dokuları. Telefon ve Grafik: Düşük hafif sürümle devam eder; yüksek sürüm inmezse hafif sürüme düşer.
- Bilgisayarda ekran çözünürlüğünün üstünde çizilir (Normal 1,5x, Yüksek 2x) ve gölgeler 2048 piksel.
- Araç: `tools/charhq.py telefon_eski.glb orijinal.glb ara.glb --tris 180000` (sadeleştirme, hizalama, iskelet ağırlıklarını telefon sürümünden aktarma, `_LQTRI` eşlemesi) ardından `tools/charbake.py ara.glb orijinal.glb cikti.glb --size 4096`.
- Giyilen zırhlar yüksek sürümde de doğru oturur: gizlenecek gövde üçgenleri `_LQTRI` ile telefon sürümünden eşlenir.

### Aşama 8.6: karakter dokuları yeniden pişirildi

- **Sorun:** karakterler yamalı/bozuk görünüyordu. Orijinal modellerin dokusu binlerce küçük parçadan oluşan bir atlas; model 1,8 milyon üçgenden ~60 bine indirilince üçgenler yanlış doku parçalarına düşüyordu.
- **Çözüm:** `tools/charbake.py` her sade üçgene dokuda kendi hücresini verir ve rengi orijinal yüksek ayrıntılı modelden pişirir; normal haritası da pişirilir (orijinalin ince kabartıları ve varsa kendi normal haritası). Sura, Akıncı ve Avcı'ya metal/pürüz ve ışıma dokuları da gelir.
- Üçgen sırası, iskelet ve ağırlıklar aynı: giyilen zırh dosyaları değişmeden çalışır. Kullanım: `python3 tools/charbake.py oyun.glb orijinal.glb cikti.glb`.
- Karakter dosyaları 2-3 MB'tan 5-8,5 MB'a çıktı (ilk açılışta bir kez iner, sonra tarayıcı saklar).

### Aşama 8.5: daha canlı ve yakın karakterler

- Sinematik renk (ACES), ortam yansıması (metal zırh ve silahlar parlar), kameradan karaktere vuran yumuşak yüz ışığı.
- Kamera varsayılan olarak %30 daha yakın; iki parmakla çok daha fazla yaklaşılabilir ve yaklaşınca kamera omuz hizasına iner.
- Dokular eğik açıdan da keskin (anizotropik süzme); telefonda çözünürlük Normal'de 1,5, Yüksek'te 2,25.

### Aşama 8.4: metin haritalarına dev boss'lar

- Her metin haritasında 3'er farklı, çok büyük boss: Volkan Metin Ovası'nda **Dev Kadim Golem** (Sv. 76), Kale Metin Meydanı'nda **Dev Cehennem Şövalyesi** (Sv. 86), Lanetli Metin Harabesi'nde **Dev Buz Elementali** (Sv. 96).
- Her ölümde kesin **1.000.000 Yang**; her yaprak rengi (kırmızı, yeşil, mor) %10; normal boss'un 1,5 katı tecrübe; 75 sn'de yeniden doğar.

### Aşama 8.3: evrim eşyaları düşmez, Metin2 tarzı balık tutma

- **Evrim eşyaları** (10-14. kademe silah, zırh, miğfer, ayakkabı, bilezik, küpe, kalkan, kolye; efsaneviler dahil) hiçbir boss, metin, canavar ya da dükkândan çıkmaz; sadece +9 evrimiyle elde edilir. Boss ve taşlar onların yerine 9. kademe temel eşyaları düşürür; dükkân sadece 9. kademe satar.
- **Balık tutma:** elde makaralı olta (silah gizlenir), karakter göle döner ve savurur, misina yay çizerek suya iner, kırmızı-beyaz şamandıra yüzer ve halka halka dalga yapar; balık vurunca şamandıra batıp çırpınır. Tutulan balık sudan fırlar, başın üstünde çırpınır, altta "Balık tuttun!" kartı çıkar.
- **Her balık farklı:** Hamsi (ince, mavi sırtlı), Sazan (altın pullu, iri), Alabalık (benekli, pembe şeritli), Levrek (gümüş, çizgili, dikenli yüzgeç), Yayın (koyu, yassı kafalı, uzun bıyıklı).

### Aşama 8.2: hızlı gelişim, inci dönüştürme, başlangıç rehberi

- **Tecrübe:** seviye için gereken tecrübe %45 az; canavar, boss ve metin tecrübesi 2 kat; metin taşı 7 canavar değerinde.
- **Yapraklar 3'er:** +6 sonrası her basamak ve evrim 3'er Kırmızı, Yeşil, Mor Yaprak ister.
- **İnci:** her açılan balıktan %25 inci. Envanterde inciye dokun → Dönüştür: 5 Beyaz → 1 Mavi, 5 Mavi → 1 Kırmızı, 5 Kırmızı → 3 Kutsama + 2 Efsun Değiştirme (%75; başarısızsa 2 inci gider). Evrim 5 inci ister.
- **Işınlanınca** bütün açık pencereler kapanır.
- **Metin haritaları:** sadece metin taşı (28 taş, haritaya ızgara gibi dengeli dağılır), yaratık yok, süs az.
- **Başlangıç Rehberi:** ilk girişte açılır (sınıf, beceriler, statü, neredesin, görevler, geliştirme, ışınlanma); Menü › Başlangıç Rehberi ile tekrar açılır.
- **Başlangıç seti:** +9 silah, zırh (Gök Paladin tam zırhı), kolye, küpe, ayakkabı; miğfer ve kalkan +0. Eski karakterlerde aynı eşyalar +9'a çıkar.
- **Evrim görünüşleri:** zırh Gök Paladin → Altın Pullu → Kızıl Pullu → Yıldızdökme → Altın Paladin → Ejder Plaka; kılıç Kanatlı → Ayaz → Ayaz Büyük → Magma → Magma Büyük → Ejderarması Çekici; asa Kraliyet → Ayaz → Magma; kolye, ayakkabı ve küpe her basamakta yeni süs ve taşlarla.

### Aşama 8.1: Sv. 70-99 sunucusu

- **Seviye 70-99:** yeni karakterler 70. seviyede başlar, son seviye 99. Eski karakterler ilk girişte 70'e çıkar.
- **Başlangıç seti** (her karaktere bir kez): At Mührü, Işınlanma Yüzüğü, kılıç (Kam'a asa), zırh, miğfer, kalkan, küpe, kolye, 100'er kırmızı/mavi iksir, 5 yeşil iksir. Dolu yuvadakiler çantaya gider; Seyis at görevi gerekmez.
- **Haritalar** (geçitlerle bu sırayla bağlı): Atabis Köyü → Volkan Metin Ovası (Sv. 70-79 taşlar) → Boss Vadisi (Sv. 70) → Kale Metin Meydanı (80-89) → Ejder Boss Vadisi (Sv. 85) → Lanetli Metin Harabesi (90-99).
  - Metin haritalarında 14 taş, az yaratık, boss yok.
  - Boss vadilerinde oyunun en iyi boss modelleri 12'şer tane, 40 sn'de doğar, normal boss'un 2,2 katı tecrübe verir.
  - Eski haritalar ve boss'ları silinmedi: gizli ve boş (veriler `mobs.json`'da).
- **Metin2 tarzı taşlar:** iri, koyu, yontulmuş kaya; yüzlerinde oyulmuş ışıyan yazı. Adı ve rengi seviyeden: Gölge, Sertlik, Şeytan, Düşüş, Ölüm, Katliam, Pung-Ma Metini; %20 Büyük taş (2 kat ganimet).
- **Taş ganimeti:** efsun nesnesi, efsun değiştirme nesnesi, yeşil iksir (5 dk saldırı gücü +120), kırmızı ve mavi iksir, kırmızı/yeşil/mor yaprak (Mavi Yaprak artık Yeşil Yaprak).
- **Dükkân:** kırmızı ve mavi iksirler, 9-10. kademe eşyalar. Yeşil iksir satılmaz.
- **Kolye yuvası:** yeni kuşanma yeri (can + mana).
- **Evrim (Metin2 gibi):** +9 olan kılıç, asa, zırh, miğfer, kalkan, küpe, kolye, bilezik ve çizme demircide bir üst kademedeki eşyaya dönüşür (9 → 14. kademe). %60 şans, 10'ar yaprak ve Yang; başarısızsa +9 kalır, efsun ve taşlar korunur.
- **Avcı sınıfı** yeni karakterde seçilemez (var olan Avcılar oynamaya devam eder).

### Aşama 8.0: KinemIQ kılıç animasyonları

- KinemIQ'nun ücretsiz (CC0) paketinden üç kılıç animasyonu kılıç kullanan dört sınıfa (Alp, Akıncı, Yalaz, Avcı) aktarıldı (`client/models/anim/kq_*.glb`; kemik adları mixamo'ya çevrildi):
  - **Kılıçla bekleme:** silah elindeyken dururken savaş duruşu.
  - **Kılıç savurma:** ilk vuruş sırayla eski savurma ve bu yeni savurma (her vuruş aynı görünmesin).
  - **Kılıçla savunma:** dururken vurulunca yarı yarıya kılıcını kaldırıp savunur.
- Hareketler: Quaternius'un Universal Animation Library'si (CC0), KinemIQ aktarımı. Teşekkürler Quaternius ve KinemIQ.

### Aşama 7.9: yüksek seviye tam zırhlar

- Dört yeni özel zırh (kullanıcının modelleri), hepsi miğferli tam takım ve karakterin üstünde görünür:
  Yıldızdökme Muhafız Zırhı (Sv. 95), Altın Nöbetçi Zırhı (Sv. 100), Altın Paladin Zırhı (Sv. 105), Ejder Plaka Zırhı (Sv. 110).
- Bütün sınıflar giyer; yalnız kendi seviyesi ile +14 arasındaki metin taşlarından %1,5 düşer (İblis Kulesi, Ejder Vadisi, Kara Taht), yükseltme 5'er yaprak ister. GM'ye `/zirhlar` ile verilir.
- `tools/wornglb.py`: miğferli tam takım (`helm`) ve havada duran parçalı takım (`pieces`: miğfer başa, göğüs gövdeye, eldivenler ön kola, dizlikler baldıra) desteği.

### Aşama 7.8: özel silahlar, Ejder Derisi Zırh; eski köy geri

- **Ejderarması Savaş Çekici (Sv. 100):** Alp ve Yalaz; saldırı 385.
- **Magma takımı (Sv. 90)** ve **Ayaz takımı (Sv. 80)**, kullanıcının iki silah takımından parça parça ayrıldı:
  Kılıç (4 sınıf), Büyük Kılıç (Alp, Yalaz), Balta (Alp), Gürz (Alp, Yalaz), Hançer (Akıncı), Yay (Avcı), Asa (Kam), Kalkan.
- **Ejder Derisi Zırh (Sv. 70):** bütün sınıflar; karakterin üstünde görünür (kolluklar zırhtan ayrıldı).
- Hepsi özel zırhlar gibi: sadece kendi seviyesi ile +14 arasındaki metin taşlarından %1,5 düşer (duyurulur), yükseltme 5'er yaprak ister. GM'ye bir kez verilir, `/zirhlar` eksikleri verir.
- **Köy eski haline döndü** (karlı Atabis Köyü); Pagoda Şehri kaldırıldı.

### Aşama 7.7: Pagoda köyü, EXP kutuları, EXP oranı

- **Atabis Köyü artık Ay Işığı Pagoda Şehri** (kullanıcının modeli): surlarla çevrili şehir, ortada balıklı havuz, kuzeyde büyük pagoda. Doğuş noktası, bütün dükkâncılar, bayrak ve pano havuzun çevresindeki avlularda; havuza ve binalara girilmez. Şehrin kapısı doğuda (yol üstü; köprüye ve Kızılçam Ormanı'na çıkar). Köy hayvanları yine köprünün ötesinde.
  - Hazırlık: `tools/takiglb.py` (yeni: `--emissive` fener ışıkları, `--cut` kapı açmak için kule kesme), `tools/mapglb.py` (yeni: `--water` havuzu engel yapar, `--skirtcap` surlu şehirde eteği alçak tutar).
  - Köyde girişte herkes doğuş noktasında başlar (eski kayıtlı yer bir binanın içine düşebilir).
- **EXP Metin2 gibi 4 kutu:** her kutu seviyenin %25'i, dolunca parlar; yanında yüzde yazar (üstüne basılı tutunca tecrübe sayısı).
- **Yönetim paneline EXP oranı:** Duyuru, EXP ve Etkinlik sekmesinde x1, x1.5, x2, x3, x5, x10 düğmeleri ya da elle oran (1-20) ve süre (dakika; 0 = süresiz). Oyunculara duyurulur, EXP kutularının yanında "x3" rozeti çıkar; sunucu yeniden başlasa da kalır (`settings` tablosu).
- **Ekrandaki at düğmesi** artık bineğin 3D simgesi (at ya da savaş kaplanı).
- **Yeni karaktere para verilmez:** ilk günlük giriş ödülü yalnız eşya (yang yok).

### Aşama 7.6: boss düzeni, boss saldırı efektleri, GM rozeti, hasar sayacı

- **Her haritada tek tür boss** (2 tane, köyde 3): hepsi kullanıcının getirdiği modellerle, seviyeleri biraz düşürüldü.
  - Köydeki hayvan boss'ları (Dev Tavuk, Dev Horoz, Domuz Reisi, Deli Boğa, Kuduz Köpek) kaldırıldı; köprünün ötesinde artık Sv. 8 **Kaplan Adam** var.
  - Sıra: Kaplan Adam 8 · Cehennem Şövalyesi 19 · Su Elementali 26 · Kadim Taş Golem 33 · Sırtlan Reisi 40 · Lav Canavarı 47 · Kurbağa Kralı 54 · Buz Devi 61 · Ayaz Kraliçesi 68 · Ateş Ejderhası 75 · Kara Şövalye Lordu 82 · Çürük Ağaç Ruhu 89 · Mor İblis Lordu 96 · Gök Ejderi 103 · Hiçlik Ejderi 110.
- **Boss'ların saldırı efekti:** ağır gövdeliler yere vurur (çatlak, toz, sarsıntı), büyücüler yıldırım ve büyü çemberi, ejderler alev ve pençe dalgası, savaşçılar/yırtıcılar hedefe uçan kılıç/pençe dalgası.
- **Kodla yapılmış kanatlar kaldırıldı** (Melek, Buz, Ateş, Gölge, Ejder); yalnız modelli kanatlar kaldı (Peri, Kuğu, Yarasa, Işık). Elinde eskisi olanınki benzer modelli kanada çevrilir.
- **At ve Savaş Kaplanı mührünün simgesi** artık bineğin kendi 3D modeli.
- **GM rozeti** ismin üstünde, Metin2 tarzı: parlayan, süzülen altın "♛ GM".
- **Hasar binlik "k" ile yazılır** (12.5k, 1.2M); kendi vuruşların ekranın üstünde büyük yazar: son vuruş ve son 6 saniyenin toplamı.

### Aşama 7.5: zırh ve kostüm karakterin üstünde

- **Beş özel zırh ve Uşak Ceketi artık karakterin üstünde görünür** (bütün sınıflarda). Giysi her sınıfın bedenine önceden oturtuldu (`tools/wornglb.py`): göğüs enine/derinliğine ve boyuna göre ölçeklenir, ceketin kolları karakterin kollarına, Ağır Plaka'nın kol ve bacakları karakterinkilere çevrilir. Deri ağırlıkları bedenden aktarıldığı için yürürken ve saldırırken karakterle birlikte hareket eder; giysinin altında kalan beden gizlenir ki içinden taşmasın.
  - Kostüm zırhın üstüne gelir: ikisi de takılıysa kostüm görünür. Diğer kostümler eskisi gibi kıyafeti boyar.
  - Giysiler takılınca iner (`models/worn/*.bin.gz`, sınıf başına 300-600 KB) ve telefonda saklanır.
  - **GM:** beş özel zırh ve Uşak Ceketi bir kez çantaya verilir; `/zirhlar` komutu eksik olanları yeniden verir.

### Aşama 7.4: özel zırhlar, Uşak Ceketi, tepeli haritalar

- **Beş özel zırh** (kullanıcının modelleri; bütün sınıflar giyer, efsanevi): Kemik Hayalet Göğüslüğü (Sv. 30), Gök Paladin Zırhı (Sv. 45), Altın Pullu Zırh (Sv. 60), Kızıl Pullu Savaş Zırhı (Sv. 75), Ağır Plaka Zırh (Sv. 90). Aynı seviyedeki efsanevi zırhtan güçlü, ayrıca can verir.
  - Sadece **metin taşlarından**, zor düşer: taşın seviyesi zırhın seviyesi ile +14 arasındaysa her taşta **%1,5** (ör. Sv. 30 zırhı Sv. 30-44 taşlardan). Düşünce haritaya duyurulur.
  - **Yükseltme:** her basamak (+0'dan +9'a) Mor, Mavi ve Kırmızı Yapraktan **5'er** ister.
- **Uşak Ceketi (kostüm):** Saldırı +50, Can +600 (efsunda çıkan en yüksek Maks. Can). Kostümcüde 3.000.000 Yang.
- **Tepeli haritalar:** köy, göl, savaş meydanı ve zindanlar dışındaki bütün vahşi haritalarda yumuşak tepeler var (taşlı/karlı/volkanik haritalarda daha yüksek). Yol, geçitler ve doğuş noktası düz kalır; ağaçlar, kayalar, metin taşları, yaratıklar ve oyuncular tepeye oturur. Süs sayısı biraz arttı.

### Aşama 7.3: karakter seçme ekranı ve sesler

- **Düzeltme:** karakter seçme ekranında karakter platformun içine gömülüyordu. Sebebi, adalı haritalar için eklenen zemin yüksekliğinin platformdaki karakteri de yere (y=0) çekmesiydi. Zemin yüksekliği artık sadece yükseklik verisi olan haritalarda ve oyun içinde uygulanır; seçme ekranında kapalıdır.
- **Sesler:** Alp'in bütün bağırışları erkek sesi; Akıncı, Kam ve Avcı'nınkiler kadın sesi (büyü bağırışları dahil). Yalaz erkek sesi.

### Aşama 7.2: karakterler yere basıyor, eski köy geri döndü

- **Düzeltme:** yeni karakterler (iskeleti sonradan eklenenler) yere gömülü duruyordu. `tools/glbrig.py` artık modelin ayak tabanını y=0'a koyar (mixamo düzeni); bütün karakterler yeniden hazırlandı.
- **Binek:** kaplanın eyer yüksekliği düzeltildi, binici artık havada durmuyor, sırtına oturuyor.
- **Karakter değişikliği:** Alp (savaşçı) artık Kızıl Gölge Kılıcı (erkek sesi), Avcı artık Şafak Şövalyesi (kadın sesi). **Kam (şaman):** kullanıcının getirdiği boynuzlu taçlı Baş Büyücü; elindeki asası kesildi, oyunun asası takılır.
- **Atabis Köyü** eski karlı köyüne döndü (çitler, evler, bayrak, dükkâncılar eski yerlerinde; hayvanlar eskisi gibi).
- **Uyanış Adası** artık **Kızılçam Ormanı**nın ortasında (boss'ların olduğu ikinci harita); zemin yüksekliği ve engeller orada geçerli.
- `tools/glbrig.py --minpart`: silah kesildikten sonra kalan küçük kırıntıları atar.

### Aşama 7.1: ada köy, arena savaş meydanı, savaş kaplanı

- **Atabis Köyü artık Uyanış Adası:** kodla çizilen karlı köy kalktı; köy, kullanıcının getirdiği yeşil ada modeli (evler, meydanlar, şelaleler, kristal dağ). Doğuş noktası ve bütün dükkâncılar (Market, Silahçı, Zırhçı, Işınlayıcı, Seyis, Demirci, Kostümcü) adanın orta meydanında. Türk bayrağı ve pano da meydanda.
- Ada düz değil: karakterler, yaratıklar, evcil hayvanlar, düşen eşyalar ve efektler zeminin yüksekliğine göre yürür. Evlere, ağaçlara, kayalara ve dik yamaçlara girilmez. Adanın çevresi yumuşak bir yamaçla yere iner; doğu ucundan köprüye yürünür.
- **Köy hayvanları** (tavuk, horoz, domuz, inek) köprünün doğu yakasında otlar; boss'lar yine köprünün ötesinde.
- **Savaş Meydanı (krallık savaşı) artık Nexus Arenası:** ortada mavi havuzlu dairesel arena. Üsler: kuzey meydanı, güneybatı ve güneydoğu yolunun ucu.
- **Savaş Kaplanı:** Demir Kaplan Şövalyesi modelinden binicisi kesilip zırhlı kaplan bineği yapıldı. Savaş Atı Mührü artık **Savaş Kaplanı Mührü** (50. seviye görevi); At Mührü yine at. GM'ye bir kez mühür verilir.
- **Araç:** `tools/mapglb.py` diorama gibi tek parça harita modelinden yürünecek zemin yüksekliği ve engel ızgarası çıkarır (`client/models/maps/*.json`).

### Aşama 7.0: Avcı için yeni karakter

- **Avcı (okçu):** Kızıl Gölge Kılıcı — kızıl pelerinli, maskeli erkek savaşçı. Sesi artık erkek sesi. Elindeki büyük kızıl kılıç kesildi, oyunun silahı takılır.
- `tools/glbrig.py --limb 0.1`: kolun yanından sarkan pelerin kola bağlanmaz, gövdeyle kalır (kol kalkınca pelerin kopmasın).
- Şaman (Kam) eski modeliyle kaldı.

### Aşama 6.9: savaşçı, ninja ve sura için yeni karakterler

- **Alp (savaşçı):** Şafak Şövalyesi — kızıl saçlı, kırmızı pelerinli, gümüş zırhlı kadın şövalye.
- **Akıncı (ninja):** Gölge Kılıcı — kızıl atkılı, at kuyruklu kadın ninja. Sesi artık kadın sesi.
- **Yalaz (sura):** Altın Fırtına İmparatoru — siyah-altın zırhlı, uzun saçlı erkek. Sesi artık kalın erkek sesi.
- Modellerin iskeleti yoktu: `tools/glbrig.py` mixamo iskeletini eklem konumlarına (`tools/rig/*.json`) oturtur, her noktayı modelin içinden en yakın kemiğe bağlar (yana sarkan el kalçaya değil koluna gider), birbirine değen el-gövde yüzeylerini ayırır. Yürüme, koşma ve saldırı hareketleri diğer karakterlerden aktarılır.
- Ellerindeki kendi kılıçları kesildi, oyunun silahı takılır. Modeller 15-18 MB'tan 2,5-3 MB'a indi.

### Aşama 6.8: bilezik, küpe ve taç modelleri

- **Bilezikler artık kullanıcının modelleriyle:** Sv. 1-29 Kırmızı Boncuklu Bilezik (altın çanlı), Sv. 36-64 Boho Zincir Bilezik (taşlı zincir, halka hâline getirildi), Sv. 71 ve üstü Altın Yılan Bilezik (kendi kuyruğunu ısıran yılan).
- **Küpeler artık kullanıcının modelleriyle:** Sv. 1-29 Damla Zincir Küpe, Sv. 36-64 Güneş Halka Küpe, Sv. 71 ve üstü Boho Taşlı Halka Küpe.
- **İki yeni taç (miğfer yuvası, sadece boss'lardan nadiren düşer):** Mücevherli Gümüş Taç (Sv. 43; Savunma +42, Can +160, Mana +100) ve Kutsal Altın Taç (Sv. 71; Savunma +85, Can +320, Mana +200).
- Takılar ve taçlar envanterde, dükkânda, yönetim panelinde ve yere düştüğünde kendi 3D modeliyle görünür. Miğfer ve kalkan gibi karakterin üstünde görünmezler, takılınca güç verirler.
- **Araç:** `tools/takiglb.py` takı modellerini telefona uygun hâle getirir: meshopt ile sıkıştırılmış GLB'leri açar (`tools/meshopt.py`), sadeleştirir, dokuyu 512 piksel JPEG yapar; bir setten tek parça seçebilir (`--list`, `--part`) ve düz kayışı halkaya kıvırabilir (`--bend`).

### Aşama 6.7: köy meydanında Türk bayrağı, süslü köy

- **Atabis Köyü meydanının tam ortasında Türk bayrağı:** basamaklı taş kaide, metal gönder, altın alem; bayrak rüzgârda dalgalanır. Oranlar 2893 sayılı Türk Bayrağı Kanunu'ndaki ölçülere göre çizildi (en G, boy 1,5G; hilal ve yıldız ölçüleri). Meydandaki kuyu kaldırıldı.
- **Köy süslendi:** gönderden meydanın dört köşesindeki fenerlere ve fenerler arasına kırmızı-beyaz flamalı süs ipleri, köşe fenerlerinde küçük dalgalanan bayraklar, ana sokaklarda karşılıklı flamalar.
- Köyün dört kapı kulesinde de Türk bayrağı dalgalanır.

### Aşama 6.6: harita süsleri; miğfer ve kalkan görünmez

- **Miğfer ve kalkan artık karakterde görünmez**: takılınca sadece güç verirler (savunma, can, efsun). Envanterde simgeleri görünür; karakterin kendi başlığı/saçı hep görünür.
- **9 dokulu harita süsü** (kullanıcının getirdiği modeller), temasına uygun haritalara dağıtıldı:
  - Dikenli sarmaşık: Sisli Orman, Kara Bataklık, Lanetli Harabeler, İblis Kulesi, Kara Taht
  - Yeşil balçık: Kara Bataklık
  - Mor köklü harabe kapı: Lanetli Harabeler, İblis Kulesi, Kara Taht
  - Taş ejder heykeli: Ejder Vadisi, Ejder Kalesi, Lanetli Harabeler
  - Çatlaktan çıkan kökler: Sisli Orman, Kara Bataklık, Volkan, Harabeler, İblis Kulesi, Kara Taht
  - Kanlı tezgâh, kafatası totemi, pençe izli pano: Taş Vadisi, Kızıl Kanyon, Ejder Kalesi
  - Boynuz yığını: Kuru Çöl, Kızıl Kanyon, Karlı Dağlar, Ejder Vadisi
  Büyük süslerin (kapı, heykel, totem, tezgâh) içinden geçilmez.

### Aşama 6.5: kalkan yuvası, 9 kalkan ve 9 miğfer

- **Yeni yuva: Kalkan** (Metin2'deki gibi). Envanterde ayakkabının yanında; bütün sınıflar takabilir. Savunma ve can verir, demircide yükseltilir, efsunlanır. 
- **9 runik kalkan** (kullanıcının getirdiği dokulu modeller): Acemi'den İmparator'a 16 kademe. Tahta yuvarlak → demirli → gümüş → altın → kara boynuzlu. Kostümcü/Zırhçı'da satılır, canavarlardan düşer.
- **9 yeni miğfer**: bütün miğfer kademeleri artık kendi modeliyle görünür (deri → demir → gümüş → altın boynuzlu/kanatlı → kara boynuzlu).
- GM karakterine bir kez en iyi kalkan takılır.

### Aşama 6.4: 3 yeni kanat, Masal Tilkisi, Horoz ve Tavuk evcil hayvan

- **Yeni kanatlar** (kullanıcının getirdiği modeller; dokuları dosyada olmadığı için boyandı, yürürken çırpar):
  - **Kuğu Kanadı** (beyaz tüylü, Sv. 30): Kostümcüde ve Nesne Market'te.
  - **Yarasa Kanadı** (koyu kızıl zarlı, Sv. 45): Kostümcüde ve Nesne Market'te.
  - **Işık Kanadı** (altın ışık telleri, Sv. 55, nadir): boss'lardan düşer, Nesne Market'te 350 EP.
- **Yeni evcil hayvanlar:** **Masal Tilkisi** (giysili, kuyruğu sallanır; turuncu kürk, kızıl giysi), **Horoz** ve **Tavuk** (köydeki boss modelleri; Dev Tavuk ve Dev Horoz boss olarak da kaldı). Metin taşlarından, evcil hayvan sandığından düşer, Nesne Market'te satılır.
- **Araç:** ASCII FBX 6.1 dosyaları da (eski Blender çıkışı) okunabiliyor.
- **Düzeltme:** Akıncı beklerken çömelmiş ve yana dönük (çapraz) duruyordu; artık dik ve karşıya dönük duruyor (dizler dikleştirildi, kalça 30° öne çevrildi), ayaklar yerde kalacak şekilde kalçası yükseltildi. Animasyon aktarımında kalça ile bacak arasındaki ara kemik (CC4 modelleri) artık kalçayla birlikte dönüyor.

### Aşama 6.3: kodla çizilen yaratıklar kalktı, Taş Golem, Kara Şövalye, kılıç animasyonları

- **Kodla çizilmiş bütün yaratıklar kaldırıldı.** Haritalardaki ve zindandaki 37 yaratık artık kullanıcının getirdiği modellerle görünür; farklı türler renk tonuyla ayırt edilir. Modeli olmayan yaratık kalmadı.
- **Yeni modeller** (kullanıcının getirdiği):
  - **Taş Golem:** dokulu, kendi yürüme/bekleme/saldırı animasyonlarıyla. Taş Golem, Kristal Golem (mavi), Lav Golemi (kızıl), Çamur Golemi; yeni boss **Kadim Taş Golem** (Taş Vadisi, Sv. 36).
  - **Kara Şövalye** (zırhlı, kafatası kılıçlı; dokusu olmadığı için zırh, deri ve kılıç ayrı ayrı boyandı): Kale Muhafızı, Kara Şövalye, Kemik Şövalye, Kara Ordu Komutanı ve boss **Kara Şövalye Lordu**.
  - **Yaratık** (ahtapot yüzlü): Ağaç Ruhu (yeşil), Yeti (beyaz), Hiçlik Yaratığı (mor).
  - **Talwar:** mücevherli kılıç, 9. kademe kılıcın görünümü.
- **Diğer yaratıklar mevcut modellerle:** Sis Kuzgunu, Gölge/Kar/Kor Kurdu, Kaya ve Kum Kertenkelesi, Vadi ve Çöl Haydudu, Kum ve Zehirli Yılan, Akbaba (sekreter kuşu), Mumya, Kar Kaplanı, Buz Yaratığı, Ayaz Ruhu, Hayalet, Gargoyl, Lanetli ve Ejder Büyücüsü, Alev İblisi, Gölge Suikastçı, Genç Ejder, Ejder Muhafızı, Kara Ordu Askeri.
- **Zindanın adı Karanlık Mağara** oldu (örümcek kalmadı): Mağara Yaratığı, Zehirli Yaratık ve Mağara Canavarı.
- **Kılıç saldırı animasyonları:** kullanıcının getirdiği 3 kılıç hareketi (kesme, kombo, ağır vuruş) bütün kılıçlı karakterlere aktarıldı. 3'lü komboda her vuruş ayrı hareket: çömelip savurma, yandan kesme, öne atılıp ağır vuruş. Kam (asa) eski hareketlerini kullanır.
- **Kullanılmayanlar:** Hell Boy (çizgi roman karakteri), zırh/kanat seti (dokuları dosyada yok), kılıç+kalkan (kalkan yuvası yok), Taştaki Kılıç (.blend dosyası açılamıyor; FBX/GLB olarak gönderilirse eklenir).

### Aşama 6.2: Akıncı için yeni karakter

- **Akıncı (ninja) artık başlıklı kızıl bir ninja (erkek).** Kullanıcının gönderdiği Character Creator 4 modelinden: başka bir oyunun karakterine benzemesin diye sarı yelek ve kemer koyu kızıla, sarı kolluk ve tozluklar çelik griye boyandı, yüz maskesi çıkarıldı. Dil, gözyaşı ve göz gölgesi katmanları atıldı; model 60 MB'tan 4 MB'a indi. Yürüme, koşma ve saldırı hareketleri diğer karakterlerden aktarılır.
- **Akıncı'nın sesi erkek:** kalın "ha" bağırışları ona verildi; kadın karakterler yine sadece kadın sesi kullanır.
- `tools/fbxskin.py` Character Creator 4 (CC_Base_*) ve Unreal benzeri (spine01, arm_l, knee_l...) iskeletleri de tanır.

### Aşama 6.1: sadece 3D eşyalar, Metin2 tarzı envanter, kadın sesleri

- **Sadece 3D eşyalar:**
  - Hiçbiri 3D olmayan hançer ve yaylar kaldırıldı (70 eşya).
  - Akıncı ve Avcı da Alp ile Yalaz gibi 3D kılıçları kullanır; ikisi de Acemi Kılıç ile başlar.
  - Avcı uzaktan saldırmaya devam eder, ama artık ok yerine kılıcını savurup parlak kılıç dalgası fırlatır. Becerilerinin adları da buna göre değişti: Üçlü Kılıç Dalgası, Buz Dalgası, Ateş Dalgası.
  - Kam'ın bütün asaları (Sv. 1'den itibaren) Kraliyet Asası modelinde.
  - Bütün miğferler 3D kask modelinde (Sv. 36 ve üstü miğferlerde eksik olan savunma değeri de düzeldi).
  - Eski sürümden kalan zırh, miğfer ve asalar da 3D modelli.
  - Eski kayıtlardaki hançer ve yaylar oyuncu girince aynı kademedeki kılıca çevrilir (çanta, kuşanılanlar, depo, pazar tezgâhı); kimse eşyasını kaybetmez.
  - Düşmeler, dükkânlar, zindan ödülleri ve GM kiti buna göre ayarlandı. `/silahlar kilic|asa|hepsi`.
- **Metin2 tarzı envanter:**
  - Üstte kuşanılanlar karakter siluetinin çevresinde: küpe, kask, kanat; uzun silah ve zırh yuvası; evcil hayvan ve kostüm; bilezik ve ayakkabı.
  - Altta 5×9 çanta (sayfa başına 45 yuva; eskiden 32) ve I/II/III sekmeleri. En altta yang.
  - Yatay telefonda kuşanılanlar solda, çanta sağda durur.
- **Eşya bilgisi Metin2 gibi alt alta:**
  - Sırayla: ad (nadirlik renginde, +artı), tür, kuşanma seviyesi (yetmiyorsa kırmızı), saldırı/savunma/can (artıdan gelen ek yeşil), eşya bonusları (mavi), efsunlar (mor), taş yuvaları, kullanabilen sınıflar, açıklama.
  - Bilgisayarda envanterin solunda, telefonda eşyanın üstünde açılır; düğmeler (Giy, Yere at, Efsunla...) altında.
- **Kadın karakterlerde sadece kadın sesi:**
  - Oyundaki bütün karakterler kadın. Bağırışlarda sadece ince (kadın) kayıtlar kullanılır.
  - Kalın sesli "ha" kayıtları ve erkek gibi duyulan 4 bağırış çıkarıldı; sesin perdesi artık hiçbir sınıfta kalınlaştırılmıyor.

### Aşama 6.0: yeni evcil hayvanlar, bütün boss'lar ve kılıçlar kullanıcı modelleriyle

- **Evcil hayvanlar** (sadece kullanıcının getirdiği modeller): Kurt Yavrusu, Tilki Yavrusu, Yılan, **Sekreter Kuşu**, **Kuzgun** (havada süzülür, kanat çırpar), **Uzaylı Yaratık** (yeni, kendi animasyonlarıyla), **Ejder Yavrusu** (kendi animasyonuyla). Kodla çizilmiş Ayı ve Baykuş kaldırıldı; eski kayıtlardaki Ayı Yavrusu artık Sekreter Kuşu, Baykuş artık Kuzgun olarak görünür.
- **Boss'lar:** kodla çizilmiş bütün boss'lar kullanıcının modelleriyle değişti (renk tonu ve ışık halkasıyla ayırt edilir):
  - Ejder modeli: Ateş Ejderhası, Gök Ejderi (mavi), Hiçlik Ejderi (mor)
  - Uzaylı Yaratık: Karanlık Mağara boss'u, adı artık Mağara Canavarı
  - Diğerleri: Dev Kum Yılanı, Kervan Yağmacısı, Kara İmparator, Bataklık Cadısı, Ayaz Kraliçesi, Buz Devi, Kara Şövalye Lordu, Lich Kral, Kule Efendisi
- **Kılıçlar:** eski sürümden kalan 5 kılıç da (Tahta, Demir, Mavi Çelik, Gölge, Ejder Dişi) kullanıcının modelleriyle görünür; artık kodla çizilmiş kılıç yok.
- **Düzeltme (bilgisayar):** karakter bir süre sonra kendi kendine yürüyordu. Başka pencereye geçince ya da Ctrl+S gibi tarayıcı kısayolunda tuş bırakma sinyali kaçıyordu; artık pencere odağı gidince bütün tuşlar bırakılır, yazı yazarken ve Ctrl/Alt kısayollarında yürünmez, tuşlar klavye dilinden bağımsız tanınır.
- **Araç:** `tools/glbslim.py` iskeleti ve animasyonu koruyarak modeli sadeleştirir ve dokuları küçültür. `glbstatic`/`glbslim` sadeleştirmesi artık parça sınırlarında yarık bırakmıyor.

### Aşama 5.9: Yönetim paneli

- **Adres:** `http://SUNUCU_IP:3100/admin` (oyunun adresinin sonuna `/admin`). Telefondan da rahat kullanılır.
- **Giriş:** GM karakteri (`.env` içindeki `GM_NAMES`, varsayılan Atabis) olan hesabın kullanıcı adı ve şifresiyle. Başka hesaplar giremez.
  - Şifreyi unuttuysan sunucuda: `node scripts/hesap.js gm` (hangi hesap) ve `node scripts/hesap.js sifre <kullanıcı> <yeni şifre>`.
- **Özet:** oyundakiler, hesap/karakter sayıları, bugün oynayanlar, en yüksek seviyeler, sınıf dağılımı, toplam yang.
- **Oyuncular:** arama; karaktere dokununca bilgileri, kuşandıkları ve çantası. Seviye/yang ayarla, EP ekle, eşya ver ya da sil, ışınla, oyundan at. Oyunda olmayan karakterin de seviyesi, yangı ve çantası değiştirilebilir.
- **Eşyalar:** 444 eşyanın hepsi; türe ve sınıfa göre süzme, arama. Dokununca 3D önizleme (parmakla çevrilir), bütün değerleri ve "oyuncuya ver".
- **Yaratıklar:** haritalara göre bütün yaratık ve boss'lar; 3D önizlemede Boşta, Yürü, Saldır, Darbe, Öl düğmeleriyle animasyonlar; can, saldırı, tecrübe, düşürdükleri.
- **Haritalar:** her haritanın seviyesi, yaratıkları, boss'ları.
- **Duyuru ve Etkinlik:** bütün oyunculara duyuru; etkinlik başlat/bitir; dünya boss'unu uyandır/bitir.

### Aşama 5.8: sırtlan, ateş tükürgeci, iblisler, 8 yeni silah görünümü

- **Yeni animasyonlu yaratıklar** (kullanıcının getirdiği iskeletli modeller, kendi hareketleriyle):
  - **Benekli Sırtlan** (Kuru Çöl, Sv. 38): eski Çöl Kurdu'nun yerine. Boşta, yürüme, iki saldırı, ölüm, ara sıra uluma/havlama.
  - **Sırtlan Reisi Kahkaha** (Kuru Çöl boss'u, Sv. 42, 2 tane).
  - **Ateş Tükürgeci** (Volkan Eteği, Sv. 71): eski Ateş Böceği'nin yerine, ayakta yürüyen kertenkele. Pençe, ısırma ve ateş tükürme saldırıları.
  - **İblis Muhafız** (İblis Kulesi, Sv. 92): mavi iblis.
  - **Mor İblis Lordu** (İblis Kulesi boss'u, Sv. 98): aynı iblisin mor derili dev hali.
- **Silah görünümleri** (savaşçı ve sura kılıçları kademeye göre):
  - Sv. 1 Sade Kılıç, Sv. 8 Kıvrık Kılıç, Sv. 15-22 Katana, Sv. 29-36 Lav Kılıcı
  - Sv. 43 Gümüş Kanatlı Kılıç, Sv. 50 Mor Büyü Kılıcı, Sv. 57-64 Altın Kanatlı Kılıç
  - Sv. 71 Savaş Baltası, Sv. 78 Demir Balta, Sv. 85-92 Altın İşlemeli Balta, Sv. 99+ Buz Baltası
  - **Kam asaları** Sv. 43 ve üstü: ametist küreli Kraliyet Asası.
- **GM komutu `/silahlar`:** kendi sınıfının bütün silahlarını (her kademe + efsanevi) en iyi efsunlarla çantaya koyar. `/silahlar kilic|hancer|yay|asa` sadece o türü, `/silahlar hepsi` her şeyi verir (çanta dolunca durur).
- **Araçlar:**
  - `tools/fbxanim.py`: tek dosyada birden çok hareket olan FBX'lerden klip alır (`Idle=dosya.fbx#YığınAdı`).
  - `tools/glbstatic.py`: `--paint kilic|balta|asa` (dokusuz silahları boyar), `--matcolor` (malzeme rengi), `--cell` (çok ağır modeli sadeleştirir).
  - `tools/objglb.py`: OBJ'yi GLB'ye çevirir.
  - `tools/fbxskin.py`: dokunun yanında `_Opacity` dosyası varsa saydamlığı oradan alır.

### Aşama 5.7: Kurbağa Kralı, katana ve savaş baltası

- **Boynuzlu Bataklık Kurbağası (Kara Bataklık, Sv. 50):** eski kodla çizilmiş kurbağa yerine iskeletli, gerçek animasyonlu model (kullanıcının getirdiği Giang_99 paketi).
  - Kendi hareketleri var: boşta soluklanma, yürüme, iki çeşit saldırı (dil fırlatma, ısırma), darbe alınca sarsılma, ölünce sırt üstü devrilme, ara sıra böğürme.
- **Yeni boss: Kurbağa Kralı Vırak (Sv. 56):** aynı modelin dev hali, Kara Bataklık'ta 2 tane.
- **Silah görünümleri:** savaşçı ve sura için.
  - Katana: Sv. 8-22 kılıçlar.
  - Lav Kılıcı: Sv. 29-64, değişmedi.
  - Savaş Baltası (çift ağızlı, çelik ağız, ahşap sap): Sv. 71-85 baltalar.
  - Buz Baltası: Sv. 92 ve üstü.
- **Araçlar:**
  - `tools/fbxanim.py taban.glb çıktı.glb Idle=idle.fbx Walk=walk.fbx ... --zup`: FBX hareket dosyalarını derili GLB'ye animasyon klibi olarak ekler.
  - `tools/glbstatic.py girdi.glb çıktı.glb [--rotz 90] [--paint balta]`: silah gibi sabit modellerden iskeleti siler, dikleştirir, dokusuz baltayı boyar.
  - İstemcide `kind: 'skel'` olan yaratıklar (`client/js/entities/models.js`) dosyadaki klipleri oynatır.

### Aşama 5.6: Balık açma, otomatik iksirler, tecrübe yüzüğü, Nesne Market, yeni köy görünümü

- **Balık açma:** tutulan balıklara dokun, **Aç** ya da **Hepsini aç** (50'ye kadar). Her balıktan ayrı ayrı şu şanslarla çıkar:
  - Efsun Nesnesi %25, Efsun Değiştirme Nesnesi %25
  - Yaprak %30, Pet Sandığı %15
  - Kırmızı/mavi iksir %75 (seviyene göre)
  - Az miktarda yang %45 (büyük balıkta biraz daha çok)
  - Otomatik iksir: 1 saatlik %6, 1 günlük %1,5, 20 günlük %0,2
  - Eski çizme açılmaz. Balıklar istenirse yine satılabilir.
- **Otomatik Kırmızı/Mavi İksir (1 saat, 1 gün, 20 gün):** kullanınca süre başlar.
  - Can %70'in altına düşünce saniyede bir canın %10'unu doldurur; mana %50'nin altına düşünce manayı doldurur.
  - Süre gerçek zamanla işler, oyundan çıkınca da azalır. Tekrar kullanınca süreye eklenir.
  - Metin taşlarından ve balıklardan düşer. Kalan süre sol üstte görünür.
- **Tecrübe Yüzüğü (1 gün, 7 gün, 30 gün):** canavarlardan %25 fazla tecrübe. Nesne Market'te satılır.
- **Nesne Market (Menü › Nesne Market):** **Ejder Parası (EP)** ile alışveriş yapılır. EP hesaptaki bütün karakterlerde ortaktır.
  - Satılanlar: tecrübe yüzükleri, otomatik iksirler, bütün petler, Pet Sandığı, kostümler, kanatlar, efsun nesneleri, kutsama kağıdı.
  - EP nasıl kazanılır: dünya boss'unda 1. olana 30, 2.-3.'ye 20, 4.-10.'a 10, diğer katılanlara 3 EP.
  - GM komutu: `/ep <karakter adı> <miktar>` (eksi miktar EP düşer).
- **Köyler daha gerçekçi:**
  - Kodla çizilen dokular (`client/js/world/textures.js`): taş döşeme meydan ve yollar, sıvalı duvar, ahşap, kiremit ve karlı kiremit, kesme taş.
  - Evler iki katlı ve yarı ahşap: taş temel, ahşap kirişler ve çaprazlar, ışıklı pencereler, panjurlar, çiçeklikler, kapı ve kapı feneri, baca.
  - Kuyu, tezgâhlar, fenerler, çit ve kapı kuleleri yenilendi.
  - Fıçılar, sandıklar, saman yüklü araba, banklar, köy içi çamlar ve kar yığınları eklendi.
  - Bütün haritalarda zemin artık dama deseni yerine doğal gürültülü doku.
  - Köydeki sabit parçalar malzemeye göre birleştirildiği için telefonda hızlı çalışır.

### Aşama 5.5: Peri Kanadı, logo

- **Peri Kanadı:** lila, pembe ve beyaz tüylü, ortasında altın kalp süslü kanat (`client/models/wings/kanat_peri.glb`, kullanıcının getirdiği model).
  - Kostümcüde 700.000 yang, Sv. 35.
  - Verdikleri: can +250, mana +200, savunma +6.
  - Kanatlar duruyorken hafif, koşarken daha güçlü çırpar.
- **Kanat modeli hazırlama:** `python3 tools/wingglb.py girdi.glb client/models/wings/ad.glb`
  - Sergileme ayağını, direğini ve askısını atar.
  - Kanadı sol, sağ ve orta (sırt plakası) olarak böler, böylece kanatlar çırpabilir.
  - Dokuları 1024 piksele küçültür.
  - Sonra `tools/gen_data.py` içindeki WINGS listesine `'model'` türünde bir satır eklemek yeterli.
- **Logo:** giriş ekranında, sekme başlığında ve telefona yüklenen uygulamada artık "ATABİS ONLINE" yazıyor (eskiden "ATA ONLINE").

### Aşama 5.4: Dünya boss'u

- **Kadim Lav Ejderi** her **Pazar 21:00**'de (İstanbul) gizli **Ejder Yuvası** haritasında uyanır ve 30 dakika kalır.
  - 10 dakika ve 1 dakika kala duyuru yapılır.
  - Uyanınca herkese "Katıl" sorusu gelir. Sonradan Menü › Etkinlikler'den de katılabilirsin (Sv. 10+).
- **Can katılanlara göre büyür:** her yeni oyuncu, boss'un canını kendi vuruş gücüyle yaklaşık 7 dakikalık hasar kadar artırır. Az kişiyle de çok kişiyle de dövüş benzer sürer.
- **Saldırılar oyuncunun canının yüzdesi kadar vurur.** Böylece 10. seviye de katılabilir; savunma en fazla %35 korur.
  - Pençe: en çok hasar verene canının %9'u, yanındakilere %5'i.
  - **Yere vuruş:** boss'un çevresinde 10 metrelik kırmızı daire çıkar; 1,6 saniye sonra içindekilere %32 hasar.
  - **Ateş yağmuru:** oyuncuların ayağına ve alana küçük daireler düşer; içindekilere %20 hasar.
  - Canı %30'un altına inince saldırılar sıklaşır.
- **Ekranda:** boss'un can çubuğu, kalan süre, hasar sıralamasının ilk 3'ü, senin sıran ve "Köye dön" düğmesi. Yuvaya girince kamera boss'a döner. Ölünce yuvanın girişinde yeniden doğabilirsin.
- **Ödüller (boss yenilirse):**
  - Herkes: hasar payına göre yang ve tecrübe, Kutsama Kağıdı, Efsun Nesnesi, yaprak.
  - 1.: 2 Pet Sandığı, 5 Efsun Değiştirme, %25 Ejder Kanadı, +1,5 milyon yang.
  - 2.-3.: Pet Sandığı, 3 Efsun Değiştirme, +700 bin yang.
  - 4.-10.: Efsun nesneleri, +250 bin yang.
  - **Son vuruş:** ek Pet Sandığı.
  - Yenilemezse katılanlara küçük bir teselli ödülü verilir. Sonuç Etkinlikler'de "Geçen hafta" olarak görünür.
- **GM:** `/dunyaboss` boss'u hemen uyandırır ve seni yuvaya götürür. `/dunyaboss bitir` dövüşü bitirir (boss kaçmış sayılır).

### Aşama 5.3: Depo, envanter sayfaları, savaş atı, bağırışlar, +9 parlaması

- **Yeni sınıf adları:** Savaşçı → **Alp**, Ninja → **Akıncı**, Sura → **Yalaz**, Şaman → **Kam**, Okçu → **Avcı**. Kodlardaki anahtarlar aynı kaldı, eski karakterler etkilenmez.
- **Metin2'yi andıran beceri adları değişti:**
  - Kartal Pençesi, Kasırga, Yıldırım Atılışı, Tunç Deri
  - Yaşam Suyu, Gök Gürültüsü, Ata Duası, Bozkurt Uluması
- **Hedefsiz beceri çıkmaz:** menzilde hedef yoksa "Hedef yok." yazar; mana ve bekleme süresi harcanmaz.
- **Becerilerde zıplayıp vurma:** Kasırga, Hançer Yağmuru, Kara Alev, Karanlık Kılıç, Kartal Pençesi ve okçu atışlarında karakter havadayken ve inerken vurur. İnişte toz kalkar.
- **Vuruş bağırışları (gerçek ses kayıtları):** kullanıcının getirdiği 4 kayıttan 21 ayrı bağırış kesildi (`client/audio/sfx/voice_*.wav`): 9 "ha!", 8 "hyaa!", 2 keskin bağırış, 2 büyülü ses.
  - Sıradan vuruşların yarısında kısa "ha!".
  - Kombonun 3. vuruşunda ve saldırı becerilerinde güçlü "hyaa!".
  - Büyü, iyileştirme ve güçlendirme becerilerinde büyülü ses.
  - Kayıtlar sınıflara bölüştürüldü: her sınıfın kendi bağırış seti ve biraz farklı perdesi var.
- **+9 parlaması:** +9 silah ve zırh, kademesi ne olursa olsun parlar. Parıltısı olan kademelerde parıltı güçlenir. Herkes görür.
- **Envanter sayfaları:** çantanın üstünde I, II, III sekmeleri var. II ve III görevle açılır:
  - **Çanta Ustası I** (Sv. 10): 150 canavar yen.
  - **Çanta Ustası II** (Sv. 30): 10 metin kır, 3 boss yen.
  - Her sayfa 32 yuvadır.
- **Görevler penceresi:** Menü › Görevler'de üstte ana görevler, altta günlük görevler var.
- **Savaş Atı** (Sv. 50, at görevinden sonra): Sv. 45+ 100 canavar yen. Ödül **Savaş Atı Mührü**:
  - At Mührü'nün yerine geçer.
  - Atın üstünde saldırabilirsin; beceri kullanınca inersin.
  - At %10 daha hızlı koşar.
- **Depo:** Menü › Depo (sadece köylerde açılır).
  - 45 yuva ve yang kasası var.
  - Hesabındaki bütün karakterler aynı depoyu kullanır.
  - Binek mühürleri depoya konmaz.
- **Balık tutma:** balıkların yanında yaprak, Efsun Nesnesi, Efsun Değiştirme Nesnesi ve nadiren **Pet Sandığı** takılır. Pet Sandığı açılınca rastgele bir pet verir (Ejder Yavrusu çok nadir).
- **GM:** GM karakterlerine bütün petler bir kez çantaya verilir; 3 envanter sayfası da açıktır. `/petler` komutu eksik petleri yeniden verir.
- **Oyuncu menüsü:** başka bir oyuncuya dokununca açılan menü iki sütuna geçti. "Düello iste" en üstte, yatay telefonda ekrana sığıyor.
- **Atabis Köyü boss'ları:** Dev Horoz ve Dev Tavuk küçültüldü, horozun boyu normale yaklaştı.

### Aşama 5.2: Otomatik av, büyük ilk köy, yeni müzikler

- **Otomatik av:** joystick'in üstündeki **OTO** düğmesi. Karakter en yakın yaratığa ya da metin taşına yürür ve vurur. Hazır becerileri kendisi kullanır; can %40'ın altına inince kırmızı, mana azalınca mavi iksir içer. Ganimeti zaten otomatik toplar. Joystick'e dokunduğunda kontrol sende olur, bırakınca av devam eder. Senden 3 seviyeden fazla güçlü boss'lara saldırmaz. Ölünce kapanır.
- **Atabis Köyü büyüdü:** harita 270'ten 360 birime çıktı. Her yaratıktan 26 tane var. Köprünün ötesinde 10 boss bulunur (her birinden 2 tane):
  - Dev Tavuk (Sv. 5)
  - Dev Horoz (Sv. 8)
  - Yaban Domuzu Reisi (Sv. 10)
  - Deli Boğa (Sv. 12)
  - Kuduz Çoban Köpeği (Sv. 14)
- **Boylar:** Deli Boğa küçüldü; tavuk ve horoz büyüdü.
- **Kamera:** daha yatık bir açıyla karakterin önüne bakıyor. Karakter ekranın alt kısmında durur ve ileride ne olduğu daha uzaktan görünür.
- **Pazar tezgâhı:** "Tezgâhı aç" düğmesi tezgâh adının yanına taşındı. Yatay telefon ekranında artık görünüyor. Uzun pencereler kaydırılabiliyor.
- **Müzikler:** giriş ve karakter seçme ekranında *Whispers of the Starting* (`giris`), Atabis Köyü'nde *Starting Village* (`koy1`) çalar.

### Aşama 5.1: Yeni karakterler, petler, ayarlar, beceri hareketleri, Android uygulaması

- **Yeni karakter modelleri:** Savaşçı = barbar kız (kılıç), Ninja = yelpazeli dansçı, Sura = melek kanatlı kız (mızrak), Okçu = iblis avcısı (arbalet). Şaman aynı kaldı.
- **Petler artık metin taşlarından düşer** (her kırılan taşta %1,5; Ejder Yavrusu bunların %5'i). Dükkânda satılmaz. Her pet karaktere özellik verir:
  - Kurt: kritik +5
  - Tilki: delici +5
  - Ayı: can +600, savunma +12
  - Baykuş: saldırı hızı +6, mana +300
  - Yılan: kaçınma +5, delici +3
  - Ejder Yavrusu: saldırı +40, kritik +4, can +400
- **Ayarlar (⚙):** efekt ve müzik ses seviyesi, arayüz büyütme/küçültme, kamera uzaklığı, grafik kalitesi, tam ekran, Android uygulamasını indirme, karakter değiştirme ve çıkış.
- **Sade ekran:** ses, müzik, tam ekran, karakter, arkadaş ve beceri düğmeleri Menü ile Ayarlar'a taşındı. Solda yalnızca Menü, Ayarlar, Sohbet, Binek ve Pazar düğmeleri var.
- **Pazar düğmesi:** köyde soldaki 🏪 düğmesi tezgâhını açar.
- **Metin2 tarzı beceri hareketleri:** karakterler zıplar, döner, takla atar, atılır ve yere vurur. Yerde çatlaklar, toz ve kamera sarsıntısı olur; artık üstten yükselen ışık sütunları yok.
  - **Buz Oku** (Okçu, Zehirli Ok'un yerine): hedefi 2 saniye buz kalıbına hapseder.
  - **Fırtına** (Savaşçı) ve **Gölge** (Ninja) hedefi sersemletir; başında yıldızlar döner. Boss'larda bu süre yarıya iner.
- **Android uygulaması:** aşağıdaki "Android uygulaması (APK)" bölümüne bak.

### Aşama 5.0: Topluluk ve oyunu tutturacak sistemler

Hepsi sol menüdeki **☰ Menü** düğmesinden açılır. Veritabanı tabloları sunucu açılırken kendiliğinden eklenir.

- **Grup:** oyuncuya dokun ve "Gruba davet et"i seç (en fazla 8 kişi). Yakındaki üyeler tecrübeyi seviyeye göre paylaşır, kalabalık grup daha çok kazanır. Üyeler birbirinin ganimetini alabilir. Can çubukları solda görünür, sohbette `#` grup kanalıdır.
- **Günlük görevler:** her gün 3 görev (canavar, metin, boss, demirci, balık, grup, düello) verilir; ödülleri tecrübe, yang ve eşyadır. **7 günlük giriş ödülü** de var; 7. gün kutsama kağıdı ve ruh taşı verir.
- **Lonca:** 20. seviye ve 100.000 yang ile kurulur. Rütbeler lider, subay ve üyedir. Lonca sohbeti (`%`), depo (subay ve lider alabilir), kasa ve lonca seviyesi vardır. Seviye başına üyelere +%1 tecrübe verilir (en fazla %15) ve üye yeri artar.
- **Krallıklar:** Kızıl Ejder, Altın Kartal ve Gök Kurt. Karakter açarken seçilir, eski karakterler ilk girişte seçer. Krallık işareti ismin önünde görünür.
- **Krallık savaşı:** Çarşamba ve Cumartesi 21:00'de 20 dakika sürer, Savaş Meydanı'nda yapılır. Her galibiyet krallığına puan kazandırır. Kazanan krallık 24 saat +%20 tecrübe alır, katılanlar yang ve kutsama kağıdı kazanır. GM komutları: `/savas`, `/savas bitir`.
- **Pazar tezgâhı:** köyde tezgâh açılır, eşyalara fiyat konur. Sahibi oyunda olmasa da satış sürer; kazanç Menü'den toplanır. Her satıştan %2 vergi kesilir.
- **Zindan (Karanlık Mağara, Sv. 30+):** her grup kendi kopyasına girer. 3 dalga yaratığın ardından Mağara Canavarı gelir ve her üyeye ayrı sandık düşer. Süre 25 dakika, bekleme 30 dakikadır.
- **Etkinlikler (İstanbul saatiyle):**
  - Metin Yağmuru: her gün 20:00.
  - Boss İstilası: her gün 22:00.
  - Tecrübe Şöleni (2 kat): Cuma, Cumartesi ve Pazar 19:00.
  - Ganimet Bereketi (2 kat düşme): Salı ve Perşembe 20:30.
  - GM komutu: `/etkinlik <metin|exp|boss|drop> [dakika]`, bitirmek için `/etkinlik bitir <tür>`.
- **Sıralama:** seviye, canavar avcısı, düello, lonca ve krallık.
- **Kostüm, kanat ve evcil hayvan:** köydeki Kostümcü'de 6 kostüm (zırhın rengini değiştirir), 4 kanat (biraz istatistik verir) satılır. Ejder Kanadı sadece boss'lardan düşer. (Evcil hayvanlar 5.1'den beri metin taşlarından düşer.)
- **Öğretici ve Rehber:** yeni oyuncular 5 adımlık öğreticiyi görür ve sonunda küçük bir ödül alır. Menü › Rehber'de tüm sistemlerin açıklaması vardır.
- **Otomatik yedek:** `bash scripts/install-backup.sh` komutu bir kez çalıştırılınca her gece 04:30'da veritabanı yedeği `~/atabis-yedek` klasörüne alınır (en yeni 14 yedek saklanır). Elle yedek almak için `bash scripts/backup.sh`.

### Aşama 4.2: Ticaret, müzikler, vuruş sesleri, ruh taşı özellikleri

- **Ticaret:** oyuncuya dokun → "Ticaret". İki taraf çantasından eşya (en fazla 12) ve yang koyar. Bir taraf teklifini değiştirirse iki tarafın da onayı sıfırlanır. İkisi de "Onayla" deyince takas sunucuda birden yapılır: eşyalar artısı, taşları ve efsunlarıyla geçer. Çanta doluysa, teklif edilen eşya kuşanılır, satılır ya da değişirse, oyuncular uzaklaşırsa, harita değişirse veya biri oyundan çıkarsa ticaret iptal olur.
- **Müzikler (özgün, `tools/music/compose.py` ile bestelendi):** giriş ve karakter seçme (`giris`), köy ve göl (`koy`), ormanlar ve vadiler (`orman`), çöl ve kanyon (`col`), kar ve buz (`kar`), volkan, kale, harabe, iblis kulesi ve ejder bölgeleri (`karanlik`). Bölge değişince yumuşak geçiş yapılır. Sol menüde müzik aç/kapa düğmesi var; ses düğmesi her şeyi kısar.
- **Vuruş sesleri (`tools/music/sfx.py`):** silaha göre savurma sesi (kılıç, ağır balta kombosu, hançer, asa, yay), et ve kesik sesli isabet, kritikte metal "şiing" ve gümleme, oyuncuya isabette zırh şangırtısı, metin taşında kaya çatırtısı.
- **Ruh taşları:** yeni Güç Taşı (saldırı +6…+42), Çeviklik Taşı (saldırı hızı) ve Avcı Taşı (canavarlara karşı güç). Var olanlar: Kırma (kritik), Delme (delici), sınıf taşları, Hayat, Savunma, Hız, Kaçınma, Büyü. Karakter penceresi artık delici vuruş, kaçınma, canavarlara ve sınıflara karşı güç değerlerini de gösteriyor.
- **At:** binici artık atın baktığı yöne oturuyor (önceden ters biniyordu).

### Aşama 4.1: Düelloda ölüm, yere düşen yaratıklar, demirci yaprakları

- **Düello:** canı biten oyuncu artık gerçekten ölür (ölüm ekranı, yeniden doğma). Kazanan duyurulur.
- **Ölen yaratıklar yere yatar:** yan yatarak devrilir, yere çarpınca toz kalkar. Normal yaratıklar 3 saniye, boss'lar 12 saniye yerde kalır, sonra toprağa gömülerek kaybolur. Boss'lar daha yavaş ve gürültülü düşer.
- **Mor, Mavi ve Kırmızı Yaprak:** 30. seviye ve üstü eşyaları +6'dan sonra yükseltmek için her renkten gerekir: +6→+7 için 7'şer, +7→+8 için 8'er, +8→+9 için 9'ar. Yükseltme başarısız olsa da yapraklar harcanır. Yapraklar metin taşlarından %35 şansla 1–3 adet (rastgele renk) düşer. Demirci ekranı eksik yaprakları kırmızıyla gösterir.

### Aşama 4.0: Ataonline girişi, 3D karakter seçimi, demirci, ruh taşları, düello ve arkadaşlar

- **Giriş ekranı:** "ATA ONLINE" logosu; arkada gece vakti taş sunak, yanan mangallar, sancaklar, Uzak Doğu kapısı ve dağlar (`client/js/lobby.js`). Kamera sunağın çevresinde döner.
- **Karakter seçme (Metin2 tarzı):** solda karakter listesi, ortada seçili karakter sunakta ışık sütunu içinde belirir; üç vuruşluk gösteri yapar ve sınıf becerisini M1 renginde kullanır. Boş alanda sürükleyince karakter döner, dokununca gösteriyi tekrarlar. Yeni karakter oluştururken seçilen sınıf sunakta başlangıç eşyalarıyla görünür.
- **Demirci (köyde, örs ve ocağın yanında):** silah, zırh ve takılar +0'dan +9'a yükseltilir. Başarı şansı +1'de %95, +9'da %25. +4'ten sonra başarısız olursa eşya bir seviye düşer; **Kutsama Kağıdı** (dükkânda 75.000 Yang, metinlerden nadiren düşer) kullanılırsa düşmez. Her artı saldırı/savunma/canı artırır; eşya adında "+7" gibi görünür, büyük artılar (+7 ve üstü) haritaya duyurulur.
- **Ruh taşları (sadece metinlerden düşer):** Kırma (kritik), Delme (savunmayı deler), Savaşçı/Ninja/Sura/Şaman/Okçu (o sınıfa karşı güç) silaha; Hayat, Savunma, Hız, Kaçınma, Büyü zırha takılır. Silah ve zırhta 3 yuva var; aynı türden taş bir eşyaya bir kez takılır. Takma şansı +0'da %95, +4'te %55 (başarısızsa taş kırılır). Taşlar demircide +4'e kadar yükseltilir (başarısızsa kırılır). Üst haritalarda daha yüksek dereceli taşlar düşer.
- **Oyuncuya dokununca menü:** Fısılda, Arkadaş ekle, Düello iste. Gelen istekler kabul/ret kutusuyla sorulur.
- **Düello:** 3 saniyelik geri sayım, rakip kırmızı halkayla işaretlenir; vuruşlar ve beceriler rakibe işler (sınıf taşları ve kaçınma geçerli). Canı biten kaybeder ama ölmez; 3 dakika sonra ya da uzaklaşınca düello biter.
- **Sohbet:** sohbet düğmesi ya da Enter; "/w isim mesaj" ile fısıltı, "/r mesaj" ile son fısıldayana cevap. Arkadaş listesi (çevrimiçi durumu, harita, seviye) ve giriş/çıkış haberleri. Arkadaşlar veritabanına kaydedilir.
- **Beceriler:** her beceriye ayırt edici bir imza efekti eklendi (ileri uçan hilal dalgalar, altın hortum, yerden fışkıran kaya ve kristal dikenler, altıgen kalkan kubbesi, şifa nilüferi, kara bulut ve şimşek fırtınası, ejder ateşi konisi, ışık kanatları) ve çevreyi beceri renginde aydınlatan ışık parlamaları. Karlı ve çöl haritalarında efektler artık beyaza dönmüyor, renkleri seçiliyor.

### Aşama 3.9: Savaşçı, Ninja ve Sura için yeni karakter modelleri

- **Savaşçı:** boynuzlu miğferli, kürk pelerinli barbar. Kask eşyası takılınca kendi miğferi gizlenir.
- **Ninja:** kapüşonlu, koyu kıyafetli suikastçı (kask eşyası kapüşonun üstüne giydirilmez).
- **Sura:** kanatlı, altın işlemeli zırhlı savaşçı. Silah takılıyken kendi mızrağı gizlenir.
- Modeller kullanıcının Envato Elements'ten indirdiği paketlerden çevrildi (`tools/fbxskin.py`: iskeletli FBX → GLB, kemikler mixamo adlarına çevrilir, dokular küçültülür).
- Ninja modelinin iskeleti yoktu: savaşçının iskeleti boyuna ve kol açısına göre oturtulup deri ağırlıkları en yakın noktalardan aktarıldı.
- Hepsi bekleme, yürüme, koşma, saldırı ve beceri pozlarıyla çalışır; silah sağ ele oturur.

### Aşama 3.8: Şaman için kendi karakter modeli

- **Ateş Büyücüsü (`client/models/chars/saman.glb`):** Şaman sınıfı artık kullanıcının eklediği, alev işlemeli kırmızı cüppeli karakterle görünür (mixamo iskeleti, yaklaşık 14 bin nokta, dokular dosyanın içinde).
- **Animasyon aktarma (`client/js/entities/retarget.js`):** Bekleme, yürüme ve koşma Soldier modelinden dünya uzayında aktarılır. Kemiklerin dinlenme pozu farklı olsa bile duruş korunur. Silah tutuşu ve kask yeri de aynı düzeltmeyle hesaplanır; saldırı, beceri, nefes ve at pozları aynen çalışır.
- Silah takılıyken modelin kendi asası gizlenir. Bu karaktere zırh takımı ve renk boyası uygulanmaz (kendi kıyafeti var), auralar çalışır.
- Başka sınıflar için yeni model eklemek: `CHAR_MODELS` listesine `{ url, hide, skip }` satırı eklenir.

### Aşama 3.7: ustalık renkleri, tam hareketli beceriler, dev köy boss'ları

- **Ustalık renkleri:** beceri M1'de mavi, M2'de mor, M3'te kızıl olur. Bütün parçacıklar, halkalar ve ışıklar o renge boyanır; düğme de aynı renkte parlar. M seviyelerinde efekt büyür: M1 çift büyü çemberi ve sarmal, M2 ışık sütunu ve dönen küreler, M3 gökten inen kızıl yıldırımlar ve alev halkası.
- **Her beceri tam hareketli:** her beceriden önce karakterin çevresinde büyü toplanır, hedefte çarpma ışığı ve şok dalgası çıkar. Demir Beden, Gölge Kalkanı, Karanlık Kılıç ve Kaçış/Hafif Adım'da dönen rün halkaları ve küreler; Hamle'de hız izi ve taş parçaları; Zehirli Hançer'de dönen hançer ve damlayan zehir; Ruh Emme'de hedefte girdap.
- **Karakter pozları:** buff ve şifada iki kol havaya kalkar, şimşekte sağ kol öne uzanır, okçunun bütün oklu becerilerinde yay gerilir.
- **Atabis Köyü:** Dev Horoz yaklaşık 10 m, Deli Boğa yaklaşık 11 m boyunda; vuruş mesafeleri gövde büyüklüğüne göre ayarlandı. Tavuk 1,5, horoz 2 kat büyüdü.

### Aşama 3.6: sınıflara özel Uzak Doğu zırh takımları

- **Her sınıfın kendi takımı (`client/js/entities/outfits.js`):** plaka sıralı lamel göğüslük, katlı omuzluklar, kol ve baldır zırhları, bel kuşağı, uyluk plakaları ve sınıf başlığı. Tasarımlar projeye özgüdür; Metin2 dosyası kullanılmaz.
  - **Savaşçı:** gümüş-çelik ağır lamel, kırmızı ön/arka etek, tüylü miğfer.
  - **Ninja:** koyu, hafif zırh; kırmızı atkı, maske.
  - **Sura:** kara-mor zırh, boynuzlu miğfer, kızıl pelerin.
  - **Şaman:** altın işlemeli beyaz cüppe, boncuk kolye, taç.
  - **Okçu:** kahverengi deri lamel, yeşil pelerin, sırtta ok kılıfı.
- Giyilen zırhın rengi takıma karışır; Sv. 43+ zırhlarda süslemeler altın olur. Kask takılıysa sınıf başlığı yerine kask görünür.
- Zırh GLB modelleri artık gövdeye giydirilmiyor (sıkışıp taşıyordu); envanter simgelerinde kullanılıyor.

### Aşama 3.5: silah ve zırh aurası

- Sv. 43+ eşyalar parlar: mavi (Sv. 43+), mor (Sv. 64+), kızıl (Sv. 85+), altın (son kademe ve efsanevi). Silahın üstünde parlayan kabuk ve bıçak boyunca kıvılcımlar; zırhta gövdeyi saran yükselen ışık sarmalı ve ayak altında dönen halka.

### Aşama 3.4: büyük köy, GM, ışınlanma yüzüğü, telefona yükleme

- **Atabis Köyü haritası 270×270 m:** köyün çevresinde ikinci ev halkası, dört kapılı ahşap çit, doğusunda buzlu nehir ve köprü. Boss'lar köprünün ötesinde (Metin2 gibi); hayvanlar suya girmez. Köy boss'ları daha da büyüdü (Dev Horoz 9 kat, Deli Boğa 4,8 kat).
- **Kızılçam Ormanı:** sadece kullanıcının modelleri: Vahşi Kurt, Benekli Kaplan, Ateş Kertenkelesi Yavrusu, boss'lar ve metin taşları.
- **Ölünce:** "Köyde başla" (tam can) ve 5 saniye sonra açılan "Burada başla" (yarım can).
- **Işınlanma Yüzüğü:** markette 2.500.000 Yang; her yerden ışınlanma penceresini açar, bitmez.
- **Hesap aracı:** GM'nin hangi hesapta olduğunu bulmak için `node scripts/hesap.js gm`. Bir karakterin hesabını bulmak için `node scripts/hesap.js bul <karakter>`. Unutulan şifreyi değiştirmek için `node scripts/hesap.js sifre <kullanıcı> <yeni şifre>`.
- **GM:** `.env` içindeki `GM_NAMES` (varsayılan `Atabis`) adlı karakterler GM'dir: başında altın GM rozeti, son seviye, her haritaya girer, her eşyayı giyer; ilk girişte en üst kademe efsanevi eşyalar (5 en yüksek efsun), yüzük, at, iksirler. Sohbet komutları: `/git <harita>`, `/seviye <n>`, `/yang <n>`, `/esya <anahtar> [adet]`, `/iyiles`.
- **Ata binme:** karakter eyere oturur (bacaklar atın iki yanında), dik durur, dizgin tutar gibi.
- **Sınıflar farklı görünür:** savaşçı iri ve kürk yakalı, ninja ince ve maskeli/atkılı, sura pelerinli ve boynuzlu omuzluklu, şaman cüppeli ve tüylü başlıklı, okçu sadaklı ve başlıklı.
- **Telefona yükleme (PWA):** giriş ekranında "Telefona yükle"; ana ekran simgesi, tam ekran, yatay. Oyun içinde tam ekran düğmesi. Gerçek uygulama kurulumu için sunucuda HTTPS gerekir (HTTP'de simge eklenir ama tarayıcıda açılır).

### Aşama 3.3: karakter puanları, 3D simgeler, Metin2 tarzı taşlar

- **Durum puanları (K tuşu / sol üstteki kişi düğmesi):** GÜÇ, CANLILIK, ZEKA, ÇEVİKLİK. Her seviyede +3 puan, bir özellik en fazla 90. Ana saldırı özelliği sınıfa göre: savaşçı/sura GÜÇ, ninja/okçu ÇEVİKLİK, şaman ZEKA. Canlılık can ve savunma, Zeka mana ve beceri hasarı, Çeviklik kritik verir. Puanlar veritabanında `characters.stats` sütununda.
- **Nefes:** karakter dururken göğsü kalkıp iner, omuzları hafifçe oynar.
- **Seviye atlama:** ekranda "SEVİYE ATLADIN" yazısı; karakterin çevresinde iki altın sarmal, ışınlar, ışık sütunu ve yıldız patlaması.
- **3D envanter simgeleri (`client/js/icons.js`):** her eşya kendi 3D modeliyle ışıklandırılıp resme çevrilir (kılıç, balta, zırhlar, kask, çizme, bilezik, küpe, iksir şişesi, kristal, balık, inci...).
- **Yeni modeller:** Kızılçam Ormanı boss'ları Cehennem Şövalyesi, Kaplan Adam, Lav Canavarı. Kask modeli Sv. 36+ miğferlerde, demir zırh Sv. 1-8 zırhlarda. Önceki boss'lar Sisli Orman ve Taş Vadisi'ne taşındı. Köy boss'ları büyüdü (Dev Horoz 5 kat, Deli Boğa 3 kat).
- **Beceri düğmeleri:** saldırı düğmesinin çevresinde altın çerçeveli, simgeli düğmeler; saat gibi kararan bekleme kadranı, kalan saniye, seviye ve mana rozeti.
- **Sesler:** Metin2 gibi dolgun vuruş (kesik + et + metal çınlaması + gümleme), kritikte "şiing", beceride kısa "hah!".
- **Metin taşları:** kırık yüzlü sivri taş, parlayan oyma rünler ve çatlaklar, moloz, dönen kristal kırıkları, ışık zerreleri; vuruldukça parlar, kırılınca parçaları saçılır.

### Aşama 3.2: köy hayvanları, büyük haritalar, Metin2 tarzı beceri efektleri

- **Atabis Köyü:** köpek ve kurtlar kalktı; yerine gerçek boylarında Tavuk, Horoz, Domuz ve İnek (uysal, sen vurmadan saldırmaz). Tavuk/horoz yürür, kanat çırpar, yere gagalar; inek/domuz başını eğip otlar. Köy boss'ları: Dev Horoz ve Deli Boğa.
- **Kızılçam Ormanı:** Kurt Lideri Bozkurt, Kuduz Benekli ve Alaca Kaplan buraya taşındı; yeni boss Ateş Kertenkelesi (saldırırken ateş püskürtür). Haritada 6 boss var, birbirinden uzak yerlerde.
- **Haritalar büyüdü:** köy haritası 130×130 m, vahşi haritalar 180×180 m (her yaratık türünden 20).
- **Beceri efektleri (`client/js/fx.js`):** her becerinin kendi görüntüsü: hilal kılıç izleri, karakteri saran dönen kılıç fırtınası, gökten yağan hançerler, dallanan şimşek, alev halkaları, ruh emme küreleri, ışık sütunları, dönen büyü çemberleri; buff süresince karakterin altında aura. Beceride karakter döner/sıçrar; normal vuruşta kıvılcım, kritikte parlama; seviye atlamada altın ışık sütunu.
- FBX modeller GLB'ye çevrildi (`client/models/mobs`: tavuk, horoz, domuz, inek, kertenkele).

### Aşama 3.1: eklenen 3D modeller

- **Yeni boss'lar (hazır modeller):** Atabis Köyü: Kurt Lideri Bozkurt, Kuduz Benekli (köpek), Alaca Kaplan. Kızılçam Ormanı: Kristal Yılan, Savaşçı Alp Bey. Sisli Orman: Su Elementali, Sis Büyücüsü. Taş Vadisi: Kadim Mumya.
- **Hareket:** modellerin iskeleti yok; `client/js/entities/models.js` bacak, kol, baş ve kuyruğu modelin şeklinden ayırıp ekran kartında döndürür: yürürken çapraz adım, kol sallama, kuyruk sallama; saldırıda ısırma, kılıç indirme, kollarını kaldırma; büyücü süzülür, yılan kıvrılır.
- **At:** binek atı artık heybeli at modeli, yürürken adım atar.
- **Silahlar:** savaşçı/sura kılıçları Sv. 29-64 arası Lav Kılıcı görünümünde; Sv. 71 ve üstü Buz Baltası (bu kademelerin adı artık "Balta").
- **Zırhlar:** Sv. 15-36 Yelek, Sv. 43-71 Bronz Göğüslük, Sv. 78 ve üstü Çelik Zırh görünümünde.
- Model dosyaları `client/models/mobs` ve `client/models/items` altında; telefon için sıkıştırıldı (kaplama JPEG, geometri KHR_mesh_quantization). Model yüklenemezse eski kodla çizilmiş görünüm kalır.

### Aşama 3

- **Tek köy:** sadece Atabis Köyü köy. Kış teması: karlı zemin, karlı çatılar, kardan adamlar ve sürekli kar yağışı. Bütün dükkânlar (iksir, kendi sınıfına göre silah, zırh/takı) ve ışınlayıcı burada. Ölünce burada doğarsın.
- **Büyük haritalar:** köy dışındaki 14 harita 140×140 metre (eskiden 80×80), her birinde 42 yaratık. Eski köyler vahşi bölge oldu: Kızılçam Ormanı, Kızıl Kanyon, Ejder Kalesi.
- **İki farklı çöl:** Kuru Çöl (sarı kum tepeleri, kaktüs, kemik) ve Kızıl Kanyon (kızıl kaya kuleleri, kuru çalı, turuncu gökyüzü).
- **Her boss farklı görünür:** 17 boss'un her birinin kendi süsü var (boynuz, taç, pelerin, kanat, alev, kristal, diken, yele, cadı şapkası, etrafında dönen küreler, renkli aura).
- **Efsun Değiştirme Nesnesi:** sadece boss'lardan %20 düşer; eşyadaki efsunların hepsini yeniden belirler. Efsun Nesnesi artık sadece ekler (en fazla 5).
- **Işınlayıcı NPC'si** artık mor bir ruh modeli (`client/models/npc/isinlayici.glb`): havada süzülür, yerde mor ışık halkası var, yaklaşınca sana döner.
- **Sesler:** kılıç savurma, ok, büyü, isabet, kritik, hasar alma, yaratık ölümü, boss düşüşü, metin taşı kırılması, ganimet ve para, iksir, beceriler, balık, efsun ve **seviye atlama melodisi**. Ses dosyası yok, tarayıcıda üretilir. Sol üstteki hoparlör butonu sesi kapatır/açar.

### Aşama 2

- **Beceriler:** her sınıfın 4 kendi becerisi var, 5. seviyede açılır. Her seviyede 1 beceri puanı; beceriler 1-17, sonra M1-M3'e kadar yükselir. Sol üstteki şimşek simgesi beceri penceresini açar; beceri butonları saldırı butonunun solunda.
- **Mana (MP):** beceriler mana harcar; mana kendiliğinden dolar.
- **İksirler:** kırmızı (can), mavi (mana), yeşil (5 dk saldırı hızı +%20), hız iksiri (5 dk hareket hızı +%25). Hepsi markette ucuz fiyata; boss'lardan da düşer.
- **Efsun Nesnesi:** sadece metin taşlarından %15 ihtimalle düşer. Ekipmana rastgele efsun ekler (en fazla 5): maks. can/mana, saldırı, savunma, kritik, saldırı ve hareket hızı, canavarlara karşı güç, can çalma. 
- **At:** 25. seviyede köydeki Seyis'ten görev al (20 Vahşi Kurt), ödül At Mührü. Atlıyken %60 daha hızlısın.
- **Balık tutma:** 30. seviyede olta ve 20 yem otomatik verilir. Işınlayıcıdan Gümüş Göl'e git, kıyıda "Olta at"a bas, buton "ÇEK!" olunca dokun. İstiridyeden nadiren inci çıkar.
- Boss'lar köprünün ötesinde ve önce sen saldırmadıkça saldırmaz. Her haritada 5 metin taşı var.
- Seviye atlama ışık efekti, oyuncuların başında can barı. İlk 25 seviye aynı hızda; sonrası giderek zorlaşır.

### Aşama 1

- **15 harita**, her biri bir seviye bölgesi: Atabis Köyü (Sv. 1) → Kızılçam Köyü (Sv. 15) → Sisli Orman (22) → Taş Vadisi (29) → Kuru Çöl (36) → Çöl Kervansarayı (43) → Kara Bataklık (50) → Karlı Dağlar (57) → Buz Mağarası (64) → Volkan Eteği (71) → Ejder Kalesi Kasabası (78) → Lanetli Harabeler (85) → İblis Kulesi (92) → Ejder Vadisi (99) → Kara Taht (106).
- Haritalar kenarlarındaki **geçitlerle** birbirine bağlı; seviyen yetmezse geçemezsin. Köylerdeki **Işınlayıcı** ile açtığın haritalara doğrudan gidebilirsin.
- **45 yaratık türü ve 17 boss.** İlk köyde köpek, kurt ve yaban domuzu; her haritada daha güçlüleri. Saldırgan olanlar seni görünce saldırır, pasifler vurunca karşılık verir. Boss'lar 2 dakikada bir yeniden doğar ve nadir eşya düşürür.
- **Can sistemi:** yaratıklar vurur, ölünce köyde yeniden doğarsın. 5 saniye hasar almazsan can kendiliğinden dolar.
- **Kırmızı iksirler** (4 boy), sağ alttaki butonla içilir.
- **Köy dükkânları** (Yang ile): Market (iksir), Silahçı, Zırhçı (zırh, miğfer, ayakkabı, bilezik, küpe). Eşya satabilirsin.
- **6 ekipman yeri:** silah, zırh, miğfer, ayakkabı, bilezik, küpe. Her eşyanın **seviye şartı** var.
- 16 eşya kademesi (Acemi → İmparator) ve her kademenin **Efsanevi** sürümü (sadece boss'lardan düşer).
- Kamera: tek parmakla sürükleyerek döndür, iki parmakla yakınlaştır.

**Bilinen sınırlar:** Yaratıklar ve at kodla çizilmiş basit 3D şekiller; atın üstünde karakter ayakta duruyor (oturma animasyonu yok). Ayakkabı, bilezik ve küpe karakterin üstünde görünmüyor. Grup, lonca, ticaret ve PvP henüz yok.

### Aşama 0

Hesap sistemi (şifreler `scrypt` ile), hesap başına 4 karakter, 5 sınıf (Savaşçı, Ninja, Sura, Şaman, Okçu), metin taşları, kombo, kritik vuruş, PostgreSQL kayıt.

## Denge ve içerik

Tüm eşya, yaratık ve harita verisi `tools/gen_data.py` ile üretilir. Sayıları değiştirmek için o dosyayı düzenle ve çalıştır: `python3 tools/gen_data.py`

## Klasörler

```
server/            sunucu (Node.js)
  index.js         giriş noktası: web sunucusu + Socket.io
  config.js        .env okuma
  db.js            PostgreSQL bağlantısı, şema kurulumu
  auth.js          kayıt, giriş, oturum
  characters.js    karakter listeleme, oluşturma, silme
  game/rules.js    formüller: can, hasar, tecrübe
  game/zone.js     bir harita: yaratık yapay zekası, metin taşları, ganimet
  game/world.js    bağlantılar, envanter, dükkân, iksir, geçitler, kayıt
client/            tarayıcı tarafı
  index.html       ekranlar ve arayüz
  css/style.css    görünüm
  js/main.js       giriş → karakter seçimi → oyun akışı
  js/game.js       3D sahne, karakterler, kontroller, envanter, dükkân
  js/world/map.js  harita oluşturucu (15 tema)
  js/entities/mobs.js  yaratık modelleri ve hareketleri
  js/util.js       ortak yardımcılar
shared/            sunucu ve istemcinin ortak verileri (tools/gen_data.py üretir)
  classes.json     sınıflar
  items.json       eşyalar ve iksirler
  mobs.json        yaratıklar ve boss'lar
  maps.json        haritalar, dükkânlar, geçitler
  skills.json      sınıf becerileri
db/schema.sql      veritabanı tabloları
scripts/update.sh  tek komutla güncelleme
```

## Android uygulaması (APK)

Telefona kurulan uygulama oyunu doğrudan senin sunucundan açar; oyun güncellenince uygulamayı yeniden kurman gerekmez.

1. GitHub'da depoyu aç, **Actions** sekmesine gir.
2. Soldan **Android APK**'yı seç ve **Run workflow**'a bas.
3. Sunucu adresini yaz (ör. `http://1.2.3.4:3100`) ve **Run workflow**'a bas. Derleme yaklaşık 5–8 dakika sürer.
4. Bittiğinde APK **Releases** sayfasında `AtabisOnline.apk` olarak durur. Oyundaki Ayarlar › "📱 Android uygulaması" düğmesi de en son APK'yı indirir.
5. Telefonda dosyayı aç ve kur. "Bilinmeyen kaynaklar" izni istenirse ver.

Sunucunun adresi değişirse işlemi yeni adresle bir kez daha çalıştır.

## İlk kurulum (sunucuda bir kez)

```bash
# 1) Kodu indir
cd ~/atabis && git clone https://github.com/Atabisx/atabis-online.git && cd atabis-online

# 2) Veritabanı ve kullanıcı oluştur (rastgele şifreyle)
PW=$(openssl rand -hex 16)
su - postgres -c "psql -c \"CREATE USER atabis_online WITH PASSWORD '$PW';\""
su - postgres -c "createdb -O atabis_online atabis_online"

# 3) Ayar dosyası
echo "PORT=3100" > .env
echo "DATABASE_URL=postgres://atabis_online:$PW@127.0.0.1:5432/atabis_online" >> .env

# 4) Başlat (pm2'de 'atabis-online' adıyla çalışır)
bash scripts/update.sh
```

Tarayıcıda: `http://SUNUCU_IP:3100`

## Güncelleme (her yeni aşamada)

```bash
cd ~/atabis/atabis-online && bash scripts/update.sh
```

## Sorun giderme

- Kayıtlara bak: `pm2 logs atabis-online --lines 30 --nostream`
- Veritabanına bağlanamıyorsa `.env` içindeki `DATABASE_URL` değerini kontrol et.
- Karakter modeli: `client/models/Soldier.glb` (three.js örnek modeli, ilk güncellemede otomatik iner).

### 6.8 Çağırıcı (summoner) yapıları
`client/models/props/s_*.glb`: 5 dikilitaş/taht + 6 rün çemberi (dokusuz FBX paketinden). `map.js` içinde `MODEL_PROPS` (`m_s_*`, `m_c_*`) köşe renkleriyle (taş + parıltı) boyanır; haritalara tema listelerinden, köy meydanına 4 altın dikilitaş olarak yerleştirilir.

### 6.9 Yüksek seviye düşmanları
`client/models/mobs/`: lanetli_sovalye, carpik_dev, yozlastirici, solgun_elf, curuk_agac (dokulu, iskeletsiz; T-pozdaki kollar yüklenirken aşağı indirildi, hareket `models.js` içindeki bölge animasyonuyla). Ejder Kalesi (Lanetli Şövalye), Lanetli Harabeler (Çürük Ağaç Ruhu boss), İblis Kulesi (Solgun Elf Suikastçı), Ejder Vadisi (Çarpık Taş Devi boss), Kara Taht (Hiçlik Yozlaştırıcısı).

### 6.10 Efsunlar, köy, seçim ekranı, beceri efektleri
- **Efsun (Metin2 gibi):** `rules.js` içinde `BONUS_TYPES` 23 efsun; her ekipman türünün kendi havuzu (`bonusPool(slot)`), her efsunun 5 kademesi (yüksek kademe nadir, `GRADE_W`). Yeni etkiler: ortalama hasar, beceri hasarı, delici vuruş, sınıf güçleri, ortalama hasara dayanıklılık, kaçınma, can yenileme, tecrübe/yang/düşme bonusu. Efsun nesnesi ekler (en fazla 5), Efsun Değiştirme hepsini yeniden çeker.
- **Atabis Köyü:** canavar, boss ve metin taşı yok (`gen_data.py` → mobs/bosses boş, stones 0); Kızılçam Ormanı artık 1. seviyeden girilir.
- **Şimşek:** `fx.js` `lightning()` kıvrımlı ana hat, dallar, üç katman ve titreme; `stormShow()` şaman fırtınası. Her beceriye `styleLayer` (zemin rün halkaları, kıvılcım sarmalı, hedef parıltısı).
- **Seçim ekranı:** `lobbyFlourish` sınıfa özel beceri sırasıyla (LOBBY_SKILLS) sürekli tekrarlanır.

### Aşama 6.11: Kam skilleri, balık, sesler, market, zorluk
- **Kam skilleri:** şifa (çift sarmal + yağan yaprak), şimşek (hedef çevresinde 6 gök çakması), kutsama (altın tüy yağmuru), kükreme (alev sütunları) daha gösterişli.
- **Balık:** olta takılınca balık şamandıranın yanında çırpınır, sudan fırlar.
- **Sesler:** erkek sınıflar (Alp, Yalaz) sadece "ha" kayıtları, kadın sınıflar sadece "hya" kayıtları kullanır.
- **Nesne Market:** 4 kanat ve efsun kâğıdı 100 Ejder Parası.
- **Zorluk:** metin taşları ~2.4 kat can + %35 hasar emilimi; boss canı 2.5 kat, savunması 1.5 kat.

- **Kam skilleri yenilendi (6.12):** Ruh Pınarı (şifa), Ruh Zinciri (zincir, mor ruh küreleri), Tengri Koruması (savunma, dönen altın küreler), Kam Davulu (3 vuruşluk alan).

### Aşama 6.13: Kam (şaman) 12 becerilik yeni sistem
- **Saldırı (1. sayfa):** Ejderha Atışı (dalgalanan ateş ejderhası, yakar), Ejderha Kükremesi (3 dalga alan + sersemletme), Şimşek Atma (hızlı, ucuz), Şimşek Çağırma (uyarı rünü, bulut, gök yıldırımı, sersemletme), Yıldırım Pençesi (zincir + üç çizik), Enerji Topu (yayla giden küre, patlayınca alan hasarı).
- **Destek (2. sayfa):** Kutsama (savunma), Ejderha Yardımı (kritik), Yansıtma (hasarın %15-60'ı saldırana döner), Hız (hareket + saldırı hızı), İyileştirme, Saldırı Gücü.
- Skill çubuğunda 6'dan fazla beceri varsa sağdaki sayfa düğmesiyle 1/2 ve 2/2 arasında geçilir.
- Seviye arttıkça efektler büyür (ikinci/üçüncü ejderha, daha çok yıldırım); M1 mavi, M2 mor, M3 kırmızı ustalık rengi ve ek katman.
- Her becerinin kendine ait hareketi (zıplama, yükselen eller, ileri atılma, dönme) ve kodla üretilmiş sesi var.

- **Kam sadeleştirildi (6.14):** diğer karakterler gibi 4 beceri (Ejderha Atışı, Ejderha Kükremesi, Şimşek Çağırma, Yıldırım Pençesi). Menzil 6 metreye indi; karakter hedefe yaklaşıp vuruyor. Kaldırılan becerilere harcanan puanlar otomatik iade edilir.

### Aşama 9.1: Eşya +15 ve takım bonusları
- **+10 ile +15:** evrimi olmayan, Sv. 70+ son kademe eşyalar +15'e kadar yükselir. Evrimleşen eşyalar eskisi gibi +9'da bir üst kademeye evrimleşir (hiçbir şey değişmedi). Şanslar +10'dan sonra %20, 15, 12, 9, 6, 4. Her yükseltme 5'er renk yaprak ister. Başarısız olunca −1 düşer, Kutsama Kağıdı korur. +10'dan sonra eşya değeri daha dik artar.
- **Aura:** +5'ten +15'e her seviyenin kendi rengi ve gücü var; +15 gökkuşağı renklerinde parlar.
- **Takım bonusu:** aynı kademeden 2, 4, 6, 8 parça giyince sırayla can, saldırı + kritik, savunma + ortalama hasar, beceri + tecrübe bonusu gelir. Karakter penceresinde görünür.
- Dosyalar: `server/game/rules.js` (MAX_UP_PLUS, maxUpOf, setInfo), `world.js` (upgrade, attrs), `client/js/game.js` (demirci arayüzü, aura, takım paneli). Veritabanı değişmedi.

### Aşama 9.2: Evcil hayvan sistemi
- **Pet Yumurtası:** boss'lardan (%25), metin taşından (%4), balık tutarken ve Nesne Market'ten (40 Ejder Parası) gelir. Aç: rastgele bir evcil hayvan çıkar; niteliği Sıradan (%70), Güçlü (%25, x1,15) ya da Mükemmel (%5, x1,35) olur. Eski evcil hayvanlar aynen çalışır.
- **Seviye:** kuşanılı evcil hayvan, sahibi yaratık ve boss kesince tecrübe kazanır (boss 30 kat). En çok Sv. 30. Her seviye bonusu %4 artırır.
- **Evrim:** Genç (Sv. 10, 2 milyon Yang), Olgun (Sv. 20, 10 milyon), Efsanevi (Sv. 30, 50 milyon). Bonus çarpanı 1,35 / 1,8 / 2,5; model büyür, kademe renginde kıvılcım çıkar (mavi, mor, altın).
- **Pet becerisi:** her evcil hayvanın kendine ait pasif becerisi var (Genç'te açılır, Olgun ve Efsanevi'de güçlenir): Kurt monster gücü, Tilki eşya düşme, Ejder Yavrusu yang bonusu vb.
- **Arayüz:** Menü › Evcil hayvan paneli (seviye çubuğu, bonuslar, beceri, evrim düğmesi).
- Dosyalar: `rules.js` (petInfo, petBonus, PET_*), `world.js` (petGet, petEvolve, yumurta, tecrübe), `zone.js` (taştan yumurta), `client/js/game.js` (panel, görünüm). Veritabanı değişmedi: seviye ve evrim eşyanın içinde saklanır.

### 9.3 Başarımlar, unvanlar, haftalık görevler, koleksiyon (Aşama 3)
- `server/game/achieve.js`: 12 kademeli başarım (av, boss, metin, balık, düello, demirci, +seviye, seviye, pet seviyesi, pet/balık koleksiyonu, haftalık görev). Kademe ödülü yang + eşya + unvan.
- Haftalık görevler pazartesi (İstanbul saati) yenilenir; 4 görev, ödül tecrübe/yang/efsun değiştirme/pet yumurtası/kutsama.
- Koleksiyon: sahip olunan evcil hayvan türleri ve tutulan balık türleri.
- Unvan seçilince isim etiketinin yanında «unvan» görünür (`playerTitle` olayı).
- Veri `p.quests.ach` içinde saklanır; veritabanı değişikliği yok. Menü: Başarımlar.

### 9.4 Kanat evrimi ve dönüşüm (Aşama 4)
- Kanat evrimi: Normal → Parlak (x1.3) → Kadim (x1.7) → Ölümsüz (x2.2). Gereken: Kanat Tüyü (5/15/40) + yang (2M/10M/40M). Tüy boss (%50) ve metin taşından (%8) düşer. Alan `wev`, eşyada saklanır; menü: Kanat evrimi.
- Dönüşüm: Sv. 30+, canavar keserek Öfke dolar (boss +15). Dolunca düğme çıkar; 20 sn (+5 sn her kanat kademesi) atk/def/can x1.35, hız +15, saldırı hızı +15. Karakter büyür, sınıf renginde aura. Öfke kayda geçmez (geçici).
- Formlar: Kızıl Dev, Gölge Hayalet, Karanlık Lord, Ejder Ruhu, Orman Avcısı.

### 9.5 Meslekler (Aşama 5)
- Veri `p.quests.prof` (mine/alch/craft: lv 1-10, xp); veritabanı değişikliği yok. Modül: `server/game/profession.js`. Menü: Meslekler.
- Madencilik: Sv. 10'da Kazma verilir. `mining` bayraklı haritalarda (Taş Vadisi, Kızıl Kanyon, Karlı Dağlar, Buz Mağarası, Volkan Ovası, Karanlık Mağara) Kaz düğmesi; bakır/demir/gümüş/altın/mithril cevheri. Meslek seviyesi ve harita seviyesi cevher türünü sınırlar; her seviye %5 çifte cevher şansı.
- Simya: Sv. 10+ yaratıklardan Şifa Otu/Güç Otu/Ruh Çiçeği (%3, boss %50). Tarifler: büyük can iksiri, güç, taş deri, can, rüzgar iksiri (30 dk).
- Zanaat: cevherden Yükseltme Yaprağı, Kutsama, Efsun Değiştirme, Pet Yumurtası, Kanat Tüyü.

### 9.6 Yeni eşya modelleri
- Efsun Nesnesi (`efsun_nesnesi.glb`), Efsun Değiştirme Nesnesi (`efsun_degistirme.glb`), Kırma/Kritik Taşı (`tas_kritik.glb`), Delme Taşı (`tas_deli.glb`), Hız Taşı (`tas_hiz.glb`): simge, yerdeki eşya ve balık yakalama görünümünde kullanılır. Taş modeli +0..+4 tüm dereceler için ortaktır.

### 9.7 Triumvirate karakteri, gerçekçi Ejder pet, 4 yeni silah

- **Kam (şaman):** modeli Triumvirate'in ortadaki figürü (beyaz-mavi kanatlı miğferli zırh). Rig: `tools/rig/saman_triumvirat.json`, `glbrig.py` ile iskelet; 3 kalite (chars / chars_hq / chars_lq).
- **Ejder Yavrusu (pet):** gerçekçi ejder, `models/mobs/ejder_yavru.glb`. Doku çok küçük adalardan oluştuğu için sadeleştirmede bozuluyordu; `takiglb.py --vcol` dokuyu köşe rengine pişirir (~80 bin üçgen, 2,3 MB).
- **Yeni silahlar (metin taşlarından nadir düşer):** Kök Asa (Sv.70, Kam), Kızıl Kılıç (Sv.75), Alev Kılıcı (Sv.95), Ejder Buz Asası (Sv.100, Kam).
- Kalan: Triumvirate'in sağdaki (koyu kızıl dikenli) figürü yeni sınıf olarak ayrıldı; sol (kırmızı kapüşonlu) figür kullanılmadı.

### 9.8 Yeni karakterler: Boşluk Hükümdarı (Kam) ve Kızıl Ejder Fatihi

- **Kam (şaman):** Void Sovereign (mor portal halkalı, dikenli siyah zırhlı kral). Kılıcı kesildi (`takiglb --cut`), portal halkası karaktere bağlı kaldı. Rig: `tools/rig/saman_void.json`.
- **Ejder Fatihi (yeni sınıf):** Crimson Dragon Warlord. Yeni sınıf anahtarı açmak yerine kullanılmayan **okcu** (Avcı) yuvası yeniden açıldı: adı "Ejder Fatihi", `retired` kaldırıldı, ses erkek, dönüşüm "Kızıl Ejder". Becerileri uzaktan kılıç dalgalarıdır (çoklu, buz, ateş, hafif adım). Rig: `tools/rig/yeni_ejder_fatihi.json`; modeller `chars*/okcu.glb`.
- İki model de 2 milyon üçgenlik ve dokusu bozulmasın diye `takiglb.py --vcol` ile köşe rengine pişirildi; `glbrig.py` artık `COLOR_0` taşır (uint8). Telefon ~7-9 MB, PC ~14 MB, düşük ~3 MB.
- Not: Ejder Fatihi için giyilen zırh modelleri (`worn/*_okcu`) eski Avcı gövdesine göre; yeni gövdede zırh eşyası görünmeyebilir, karakterin kendi zırhı görünür.

### 9.9 Yeni kanatlar, silahlar, Kam becerileri, yer sallanması

- **Kanatlar:** Yanardöner Kanat (Sv.65) ve Düşmüş Melek Kanadı (Sv.80), boss'lardan çok nadir düşer. `tools/wingsplit.py` köşe renkli kanat çiftini `sol`/`sag` düğümlerine böler (çırpma için).
- **Silahlar:** Zümrüt Küre Asası (Sv.60), Efsane Maymun Asası (Sv.85), Kristal Kılıç (Sv.65). Kılıç ve asa evrim zincirleri artık altı kademenin hepsinde farklı model (kılıç: Kristal→Ayaz→Kızıl→Magma→Alev→Ejderarması; asa: Zümrüt→Kök→Ayaz→Maymun→Magma→Ejder Buz).
- **Kam:** artık diğer sınıfların kılıçlarını kuşanır ve kılıç saldırı animasyonlarını kullanır. Becerileri: Boşluk Mızrağı, Kara Delik, Portal Çöküşü, Ruh Zincirleri (yeni efektler).
- **Yer sallanması:** alan/atılış/öne vuruş becerilerinde ek kamera sarsıntısı ve toprak parçacıkları; beceri animasyonlarında sıçrama/atılma %30 artırıldı.
- **Öfke düğmesi** ekranın ortasından sol kenara taşındı.

### 9.10 Silah dönüşüm zincirleri (5 zincir, 25 silah)

Her silah +9'da demircide sıradakine dönüşür (`gen_data.py` → `EVO_WEAPON_CHAINS`). İlk basamak metin taşından düşer, diğerleri sadece evrimle elde edilir; Sv. ve saldırı zincir boyunca artar. Eski genel kademe (9-14) kılıç/asa evrimi kaldırıldı.
1. Gümüş → Kıvrık → Alev → Kanatlı (kılıç)
2. Ayaz Hançeri → Katana → Magma Hançeri → Lav Kılıcı (Suikastçı)
3. Kök → Maymun → Ejder Buz → Zümrüt → Magma Asası (Kam)
4. Ayaz Gürzü → Ayaz Baltası → Buz Baltası → Magma Gürzü → Ejderarması Çekici → Magma Baltası (Şövalye, Lanetli)
5. Kristal → Magma Kılıç → Ayaz Büyük → Kızıl → Mor → Magma Büyük Kılıç

### 9.11 Boss sadeleştirmesi ve Kızıl Ejder Savaş Lordu becerileri
- Yalnızca 8 boss kaldı: Kaplan Adam, Cehennem Şövalyesi, Buz Devi, Lav Canavarı (Boss Vadisi) ve Sırtlan Reisi, Kadim Taş Golem, Kurbağa Kralı, Çürük Ağaç Ruhu (Ejder Boss Vadisi). Olay sistemleri için zindan (zkralice) ve dünya boss'u (dunyaboss) korundu.
- Ejder Fatihi (okcu) 6 yeni beceri: Ejder Kesiği, Kızıl Ejder Patlaması, Ejder Meteoru, Cehennem Ejder Nefesi (geri savurma), Ejder Hayaleti, Kızıl Kıyamet. Anahtarlar `w_*`; efekt fx.js, animasyon game.js MOVES, ses audio.js.

### 9.12 Site resimleri, kanat konumu ve zırh uyumu
- Sitedeki Şövalye, Suikastçı ve Lanetli sınıf resimleri boştu (tamamen şeffaf); yeniden render edildi.
- Kanatlar artık sınıfa göre sırta oturur: omurga kemiğinin yüksekliği ve göğüs hizasındaki gerçek arka yüzey ölçülür (`wingAnchor`, game.js).
- Kam ve Ejder Fatihi zırhları (`models/worn/*_saman|okcu`) yeni gövdelere göre yeniden üretildi (`CLS=saman,okcu python3 tools/wornglb.py`).

### 9.13 Yeni evcil hayvanlar
Limon Tacı Civcivi, Altın Boynuzlu Emberkit, Mavi Ejder Yavrusu (dik durması için `--rx -90`), Efsanevi Ejder Yavrusu. Modeller `takiglb.py --vcol --cell 0.0075` ile ~120 bin üçgene indirildi (`models/mobs/`). Metin taşı düşüşü, pet sandığı, premium dükkân ve pet becerileri eklendi.

### 9.14 Evcil hayvan hareketi
- Pet'ler yürürken zıplar, sağa sola sallanır; boşta nefes alır (`spec.hop`, models.js).
- Kanatlı pet ve kuşlar (Limon Civcivi, Mavi Ejder, tavuk, sekreter) yürürken hızlı, boşta ara ara kanat çırpar (`spec.wings`: kanat köşeleri renge ya da gövde dışına taşmaya göre ayrılır).
- Boss'lar durduğu yerde beklemez: yakın çevrede daha geniş ve sık dolaşır.
- `takiglb.py` birimi garip modelleri (1e-4 gibi) otomatik 1,9 boya getirir.

### 9.15 Performans (mobil / tablet / PC)
- Uyarlanabilir çözünürlük: FPS 28 altına düşerse çizim çözünürlüğü kademeli azalır (min %60), 56 üstünde geri yükselir.
- Telefon / zayıf cihazda parçacık sınırı 1100 (PC'de 2400).
- Tablet ve büyük ekranda joystick/arayüz ölçeklenir; yön değişiminde otomatik yeniden boyutlanma.
- Envanterde evcil hayvanlar gerçek 3B modelleriyle gösterilir.

### 9.16 Bilgisayarda beceri çubuğu
- Fare + klavye cihazlarda (`hover:hover` + `pointer:fine`) beceriler altta ortada yatay dizilir; her düğmede tuş numarası görünür.
- Kısayollar: **1-6** beceri, **Tab** beceri sayfası değiştirir. Mobil/tablette düzen eskisi gibi sağ altta kalır.

### 9.17 Madencilik kaldırıldı
- Kaz düğmesi, kazma hediyesi ve madenli haritalar kaldırıldı; Meslekler'de yalnız Simya ve Zanaat kalır.
- Cevherler artık Sv. 10+ yaratıklardan düşer (normal %5, boss %60 ve 3 adet); tür, yaratık seviyesine göre seçilir. Zanaat tarifleri aynen çalışır.
- Yeni karakterler zaten Sv. 70'te başlar (`START_LEVEL`).

### 9.18 Metin Avcısı görevi ve Pet Geliştirme Perşömeni
- Ana görev "Metin Avcısı" (Sv. 10+): 50 metin taşı kır → ödül 1 **Pet Geliştirme Perşömeni** (Menü › Görevler'den alınır).
- Perşömen: kuşanılı evcil hayvanı 1 seviye atlatır (en çok Sv. 30; her seviye +%4 pet gücü). Kuşanılı pet yoksa kullanılmaz.

### 9.19 Crimson Dragon PvP Arenası
- Harita 19, etkinlik penceresindeki "Arenaya gir" ile girilir (Sv. 20+). Herkese karşı PvP; bekleme platformu güvenli, doğuşta 4 sn koruma, seri öldürme duyuruları ve skor tablosu (`server/game/arena.js`).
- Model `tools/arenaglb.py` ile üretilir (`client/models/maps/crimson_arena.glb`, telefon için `crimson_arena_lod.glb`, çarpışma/yükseklik `crimson_arena.json`): dev dairesel ana platform, köprüler/merdivenler, ejder heykelleri, altın işlemeli sütunlar, lav nehirleri, yüzen kayalar, uzak kale, tribünler, boss kapısı.
- Efektler (`map.js` `crimsonFx`): hareketli lav shader'ı, rün parıltısı, yükselen kor, kızıl enerji dalgaları, ışık huzmeleri, gökte ejder siluetleri. Telefonda hafif model ve az parçacık.
- Savaş alanında oyuncuyu engelleyen nesne yok; süs yalnızca kenarlarda.

### 9.20 Lonca savaşları
- Lider/subay Etkinlikler penceresinden rakip lonca adını yazıp meydan okur; karşı loncanın çevrimiçi lider/subayı kabul ederse 15 dakikalık savaş başlar (`server/game/guildwar.js`).
- Savaş Crimson Dragon Arenası'nda takım olarak yapılır: iki lonca kuzey/güney doğuş noktalarında başlar, takım arkadaşları birbirine vuramaz, rakip loncaya her öldürme 1 puan.
- Kazanan loncanın kasasına 500.000 Yang ve +1 galibiyet; berabere biterse ödül yok. Anlık skor etkinlik penceresinde görünür.

### 9.21 Giriş ve karakter ekranı (Metin2 tarzı)
- Sahne yenilendi (`client/js/lobby.js`): yıldızlı gökyüzü ve dev ay, katmanlı dağlar, uzak ışıklı pagodalar, lake kırmızı sütunlar ve dev kapı, taş fenerler, sunağın iki yanında ejder heykelleri, sakura ağaçları, süzülen yapraklar, alçak sis, dönen rün çemberi ve ışık sütunu. Telefonda ışık ve parçacık sayısı azalır.
- Arayüz: altın köşeli süslü çerçeveler, kabartmalı altın butonlar, parlayan logo ve "OYUNA GİR" düğmesi, süslü karakter kartları.

### 9.22 Köy güzelleştirme ve Pazar Yeri
- Köyün batısında ayrı bir **Pazar Yeri** var (taş döşeli meydan, ortada çeşme, "PAZAR YERİ" tabelalı kırmızı giriş kapısı, bayraklı sırtlar). Oyuncu tezgâhları artık sadece buradaki 12 yuvaya kurulur; sunucu en yakın boş yuvayı seçer (`server/game/market.js`, `maps.json` → `market`).
- Köyün kuzey-batısında üç katlı **tapınak pagodası**, torii kapısı ve fenerli taş yol; ana yollar boyunca fener direkleri (`buildMarket`, `buildShrine`, `lampRoads` in `client/js/world/map.js`).

### 9.23 Haritalarda canlılık (ambiyans)
- `client/js/world/ambient.js`: gradyanlı gökyüzü kubbesi, güneş/ay parıltısı, süzülen bulutlar; temaya göre ateş böceği, toz, kor, buz parıltısı, sis bulutları; rüzgârda sallanan çimen tutamları (sisli orman, bataklık, kayalık, çöl). Telefonda sayılar azalır. Köy, model haritalar ve Crimson Arena kendi görünümünü korur.

### 9.24 Zindan yenileme, zırh gizleme, +9 parlaması, evcil hayvan hareketi
- Zırhlar karakterin üstünde görünmez, sadece kuşanılır (kostümler görünür).
- +9 eşyalar silahın rengiyle parlar.
- Karanlık Mağara: tek büyük boss (Mağara Canavarı); taş zemin, tuğla duvarlar, meşaleli payandalar, sütunlar, hücreler, kemikler, ağlar, rünlü boss sunağı.
- Evcil hayvanlar sahip durunca 2-3 adım atıp geri döner; kuş/ejderha tipleri kanat çırpıp kısa uçuş yapar.

### 9.25 Kadim eşyalar: Efsun Nesnesi, Değiştirme Taşı, Kutsama Kağıdı
- Üç eşya yeni prosedürel 3D modellerle yenilendi (`client/js/world/relics.js`): envanter ikonu ve yerdeki model aynı kaynaktan; yerde nadirlik efekti (parlama, halka, ışık sütunu, kıvılcım).
- `design/relics/`: 512x512 şeffaf ikonlar, 5 nadirlik kademesi, GLB modeller, tasarım sistemi (`TASARIM_SISTEMI.md`).

### 9.26 Köy NPC'leri, tavuklar, yılbaşı süsü ve yeni eşyalar
- **NPC'ler (her biri ayrı model):** Demirci (animasyonlu demirci), İksirci (Bilge İhtiyar), Ahır (Gezgin/korucu), yeni **Depo** (demir kasa, `depotOpen`), yeni **Kâhin** (kehanet küresi, tıklayınca fal). Silahçı/Zırhçı/Kostümcü eski asker modelinde kalır.
- **Tavuklar:** köyde 3 tavuk/horoz dolaşır (`entities/chickens.js`); yalnızca istemcide var, sunucuya kayıtlı değil, hedeflenemez ve vurulamaz.
- **Yılbaşı:** kış köyünde süslü çam ağaçları (yıldız, hediye kutuları), yanıp sönen ışık iplikleri, banyan ağacı ve çalılar.
- **Eşyalar:** inci kolyeler ve büst kolye kolye zincirine, küpe modelleri küpe zincirine, maske kask zincirine; istiridye (inci) modeli; yeni petler Yumurta Ejder ve Kristal Ejder. Web sitesi (site.html) Dönüşümler bölümüne zırh, kalkan, küpe ve kolye zincirleri eklendi. Kolye zinciri (sadece kolye): İblis -> Demir -> Akrep -> Buz, her biri 4 kademe. Küpe zinciri: Demir -> Buz -> Zehir -> Gümüş. Kalkan zinciri: Acemi, Çelik, Kızıl, Buz, Kara modelleri. Küpe zinciri: Demir, Gümüş, Zehir, Buz küpe modelleri. Zırh zinciri (sadece 5 model): 0-2 Altın Platin, 3-5 Yıldız, 6-8 Auric, 9-11 Ağır Plaka, 12+ Ejder Plaka. İnci eşyaları (beyaz/mavi/kırmızı) artık gönderdiğin inci modelini kullanır; renkler boyanır.
- **Metin2 tarzı köy:** Atabis Köyü kırmızı sütunlu, kıvrık kiremit çatılı (çift katlı köşklü) saray evleri, taş fenerler ve 'ATABİS KÖYÜ' paifang kapılarıyla yeniden çizildi (kar ve yılbaşı süsleri korundu). Düzenlenebilir GLB, LOD1 ve çarpışma/NPC işaretçileri `design/koy_metin2/` içinde.

### 9.27 Sinematik giriş ekranı (kasvetli ortaçağ şehri)
- Sahne grimsi sis, kırık köprülü ahşap şehir siluetleri, sisteki uzak şato; panel küçük taş çerçeveli, yanlarda heykel süsleri; Sunucu ve Haberler butonları pencere açar.
- Arka plan: tek 2D canvas (`client/js/loginfx.js`): kızıl ay, akan kızıl bulutlar, kayan ejderha siluetleri, devasa karanlık kale (titreşen pencereler, kapı ateşi, devriye meşaleleri, dönen burç ışığı), hareketli sis, kar ve altın toz.
- Performans: ekran gizlenince/sekme arkaya geçince çizim durur; küçük ekranda parçacık ve çözünürlük azalır; yavaş cihazda çözünürlük otomatik düşer.
- Panel: kullanıcı adı, şifre, **Beni hatırla** (yalnızca kullanıcı adı saklanır), Giriş yap, Kayıt ol, Şifremi unuttum, altın parıltılı butonlar. Mevcut `/api/login` ve `/api/register` akışı aynen korundu.
- Yan bloklar: duyurular, etkinlikler, sunucu seçimi (Aktif/Bakımda, `/api/status` ile canlı), Discord, sürüm bilgisi. İçerik `client/js/loginconf.js` dosyasından düzenlenir (Discord bağlantısı için `DISCORD_URL`).
- Giriş başarılı olunca kaleye uçuş + altın parlama geçişi, ardından karakter seçimi.

### 9.28 AAA karakter seçme ekranı
- Hesaptaki karakterler (en çok 4) sahnede yan yana, taş kaideler üzerinde durur; kırmızı-siyah-altın sahne, kor parçacıkları, titreşen silah parıltıları.
- Seçilen karakter öne çıkar, büyür, altın halka/sütun/ışık alır; kamera ona yaklaşır (seçim anında kısa itiş), seçimde sınıfına özel gösteri oynar. Diğerleri bekleme animasyonuyla yavaşça döner.
- İsim levhaları karakterlerin altında (tıklayınca seçilir, çift tıklayınca oyuna girer); boş yuvada "+ Yeni karakter" levhası.
- Sağda bilgi paneli: sınıf, ad, seviye, Saldırı/Savunma/Hız/Can/Mana çubukları ve açıklama (sınıf değerleri `shared/classes.json`'dan).
- Altta: Çıkış, Yeni karakter, Sil (iki dokunuşla onay), OYUNA BAŞLA. Karakter oluşturma ekranı eskisi gibi çalışır.
- Yan çevrilmiş telefonda karakter seçme: bilgi paneli sağda kompakt, karakterler panelin solundaki alana sığacak şekilde kamera mesafesi hesaplanır.
- Köy NPC'leri (Silahçı, Market, Seyis, Kostümcü, Zırhçı, Demirci, Depo, Kâhin) dış halkadaki boş evlerin önüne dağıtıldı (aralarında ≥ 19 birim); Işınlayıcı meydanda kaldı.


### 9.29 Tapınak Adası köyü (kaldırıldı)
- Tapınak Adası modeli denendi, beğenilmediği için Atabis Köyü yeniden kodla çizilen normal köy oldu (harita 0 `model` yok).
- Duran altyapı: `tools/mapchunks.py` (büyük modeli parçalara böler), `client/js/world/mapstream.js` ve `client/js/mapdl.js` (parçalı harita akışı, yerel önbellek, devam eden indirme, indirme ekranı). Bir harita `model.chunks` manifesti verirse otomatik kullanılır.

### 9.30 Değerli taşlar ve yeni iksir modeli
- `mucevher.glb` (07_Gem): Yakut, Safir, Zümrüt, Ametist eşyaları (slot `gem`); model tek, renk eşyaya göre boyanır. Balıklardan %5 düşer, tüccara satılır.
- `iksir.glb` (Mana Potion, ≈2,6 bin üçgen): cam şişe saydam, sıvı `sivi` malzemesi iksirin rengine boyanır (can iksirleri kırmızı, mana iksirleri mavi). Süreli güçlendirme iksirleri eski çizimi kullanır.

### 9.31 Japon tapınak seti (köy)
- Kullanıcının getirdiği FBX modelleri `tools/fbx2glb.py` ile küçük dokulu GLB'ye çevrildi (doku 256 px JPEG, `client/models/props/j_*.glb`, toplam ~2 MB): torii kapısı, küçük tapınak, geleneksel ev, taş fener, kâğıt fener, bank, bambu, ema panosu, saman sepet, kulübe.
- `map.js` → `buildJapanese()`: dört yolda torii kapısı, meydanda bank, yol kenarı fenerleri, güneyde tapınak + bambu, batıda ve kuzey-doğuda ev öbekleri. Modeller köy birleştirildikten sonra eklenir (asenkron yükleme).
- Kullanılamayanlar: `.rar` (açılamadı), `.dwg` (CAD); `Home_2` (47 bin üçgen) ve `tree.fbx` (24 MB) mobil için ağır olduğundan eklenmedi.
- Akçaağaç (`j_maple.glb`, ~10k üçgen; `tools/maple_obj2glb.py` ile 257 bin noktalı OBJ'den üretildi) köyün her yanına serpildi (22 adet, yol/meydan/NPC boş). Çiçekler kodla: 70 küme, tek `InstancedMesh` çifti (gövde + renkli baş), yani 2 çizim çağrısı.
- Kullanılamayanlar (2. tur): `Temple01.fbx` (3,2 milyon köşe, 42 MB), `JapaneseHouse` (43 bin üçgen, 3,3 MB), `structure_temple2FBX.rar` (açılamadı), Todai-ji zip (0 bayt geldi).

### 9.32 Cadı Kabağı (evcil hayvan)
- `calabaza22.fbx` → `tools/fbx2glb.py` (`SKIP=Plane CELL=0.05`) ile ~4,7 bin üçgenlik `client/models/mobs/kabak.glb` (96 KB, düz renkli: turuncu gövde, yeşil sap). Zıplayarak ('sit' türü) peşinden gelir.
- `pet_kabak`: can +350, mana +200, saldırı +12; becerisi "Hasat Bereketi" (EXP). Pet sandığı/yumurtası, pazar (140 elmas) ve metin taşı düşüşlerine eklendi.
- `fbx2glb.py` artık hiyerarşi, düz malzeme rengi ve `CELL` (ızgara sadeleştirme) destekliyor. Kullanılamayanlar: kedi OBJ'si ve iki STL (takı/madalya/disk; hayvan değil).

### 9.33 Kabak Şenliği (etkinlik) ve Kabak Diyarı
- **Etkinlik:** `Kabak Şenliği` (`events.js`): Cuma-Cumartesi-Pazar 20:30, 30 dakika; GM `/etkinlik kabak [dakika]`. Etkinlik penceresinde "Kabak Diyarı'na git" düğmesi çıkar (`kabakJoin` / `kabakLeave`). Bitince haritadaki herkes köye döner, taşlar silinir.
- **Harita 20 "Kabak Diyarı"** (gizli, Sv. 20+): lavlı karanlık `kabak` teması (lav gölleri, dikenler, kızıl çember). Etkinlik sürerken 14 **Kabak Metini** (Sv. 60-69) doğar, kırılınca 15 sn sonra yenisi çıkar; etkinlik dışında taş yoktur.
- **Ganimet** (`zone.js`, `kind: 'kabak'`): iksirler bol; **Kutsama %1,2, Efsun Nesnesi %2, Efsun Değiştirme %1,5, Cadı Kabağı peti %0,8** (büyük kabakta iki kat). Lanetli Metin Harabesi eski haline döndü (kabak yok).

### 9.34 Kılıç becerilerinde sprite animasyonu
- Kullanıcının getirdiği "Free Game VFX" ve "Free RPG VFX Sprite Sheet Starter Pack" (Eric VFX Studio) paketlerinden üç sprite sayfası alındı: `client/img/vfx/slash.png` (4x2 hilal), `crescent.png` (9x9, 54 kare kullanılır), `hit.png` (8x8 vuruş patlaması). Toplam ~650 KB.
- `fx.js` → `spriteAnim()` (sayfayı kare kare oynatan, kameraya dönük düzlem) ve `bladeAnim()`: `s_`, `u_`, `n_` ile başlayan (savaşçı, sura, ninja) tüm becerilerde karakterin önünde 2-4 hilal kesik, hedeflerde vuruş patlaması. Kılıç Fırtınası karakteri takip eder, Kartal Pençesi üç kesik atar. Ustalık seviyesi arttıkça büyür. Eski parçacık efektlerine eklenir, onları değiştirmez.

### 9.35 Yılbaşı Şenliği + tüm sınıflara beceri animasyonu
- **Yılbaşı Şenliği** (`yilbasi`): 31 Aralık 22:30 ve 1 Ocak 20:00 (İstanbul) otomatik başlar, 120 dk. Etkinlik boyunca 2 kat tecrübe; köyde 4 sn'de bir havai fişek (`fireworks` soket olayı → `fx.fireworks`: yükselen iz + küre/halka/söğüt patlaması). Etkinlik zamanlayıcısına `date: [ay, gün]` desteği eklendi. GM: `/etkinlik yilbasi`.
- **Beceri efektleri**: sprite animasyonları artık Savaşçı, Ninja, Sura, Şaman, Okçu — tüm becerilerde. Silahın (kılıç/hançer/asa/yay) üzerinde dönen parlak yıldız animasyonu ve iz parçacıkları; Şamanda mavi büyü sprite'ı. Yeni sayfalar: `img/vfx/star.png`, `magic.png`.

### 9.36 Kanat gövdeyle birleşik + Yılbaşı gecesi
- Kanat artık göğüs kemiğinin hareketini her karede izler (beceri/saldırı duruşlarında kanat gövdeyle birlikte hareket eder, sabit kalmaz).
- Yılbaşı Şenliği başlayınca açık hava haritalarında gökyüzü, sis ve ışıklar kararır (gece); etkinlik bitince eski hâline döner. Zindan/arena/Kabak haritaları etkilenmez.

### 9.37 1. köy sadeleştirme
Atabis Köyü'nde (harita 0): akçaağaçlar, market havuzu (çeşme) ve köy dışındaki taş/kardan adam/kar yığını süsleri kaldırıldı. Çam ağaçları kaldı; kapılardaki "ATABİS KÖYÜ" yazısı da kaldırıldı.

### 9.38
1. köyde meydandaki kırmızı-beyaz süs şeritleri (bayrakçık ipleri) kaldırıldı; çiçekler kaldı.

### 9.39
1. köyde pazar alanı görseli (taş zemin, koyu tezgâh yuvaları, bordür, çit, PAZAR YERİ kapısı) tamamen kaldırıldı.

### 9.40 Yeni canavarlar: Gölge Ejder, Mastodont, Cehennem Köpeği, Dört Elli Canavar
- `golge_ejder.glb` (iskeletli: Idle/Walk/Fly/Roar/Attack, 76 bin üçgen), `mastodont.glb` (dokulu, 22 bin üçgen; `tools/objtex2glb.py` ile), `cehennem_kopegi.glb`, `dort_el.glb` (düz renk, `tools/fbx2glb.py`).
- Boss haritalarına eklendi: Boss Vadisi → Cehennem Köpeği (Sv72), Dört Elli Canavar (Sv79); Ejder Boss Vadisi → Mastodont (Sv89), Gölge Ejder (Sv99). Eski gizli haritalarda da normal yaratık/boss olarak tanımlı.

### 9.43 Drop oranları
- Balık açınca: Pet Sandığı %5 (önce %15), yaprak %15 (önce %30), inci %5 (önce %25).
- Kristal Ejder bineği denendi ve geri alındı: Kristal Ejder ve Efsane Ejder Yavrusu sadece pet.

### 9.44 Silah düşmeleri, Ejder Yavrusu yerde
- Canavar ve boss'lardan hiçbir silah düşmez. Sadece dönüşüm zincirlerinin ilk silahları (21 tane) metin taşlarından düşer; diğerleri evrimle elde edilir. Zırh, takı ve diğer eşyalar eskisi gibi düşer.
- Ejder Yavrusu peti artık uçmaz, yerde yürür (diğer uçan petler aynı).

### 9.45 Metin taşı parlaması
- Haritadaki Metin taşlarında ek efekt yok (kristal parçaları ve ışık huzmesi denendi, kaldırıldı). Sadece ışık çıkan rün çizgileri daha güçlü parlar: emissive şiddeti 1,0±0,3 → 2,6±0,9 (vurulunca ek parlama).

### 9.46 Taş ve mücevher modelleri (3D, PBR, LOD, ikon)
- `python3 tools/stonegen.py` 16 model üretir: 12 ruh taşı türü (`ruh_guc`, `ruh_ceviklik`, `ruh_avci`, `ruh_savasci`, `ruh_ninja`, `ruh_sura`, `ruh_saman`, `ruh_okcu`, `ruh_hayat`, `ruh_savunma`, `ruh_kacinma`, `ruh_buyu`) ve 4 mücevher (`mucevher_yakut/safir/zumrut/ametist`). Her biri ayrı silüet: kaya+kristal, bıçak, dişli kaya, kalkan, shuriken, dikilitaş, küre+halka, ok ucu, damla, kale, hilal, halkalı octahedron; mücevherler farklı kesim (pırlanta, zümrüt kesim, altıgen sütun, damla).
- Tek mesh, tek PBR malzeme: renk + metal/pürüz + normal + emissive dokusu (damar ağı gibi içten ışıyan çizgiler). Gerçek ölçü: taş ~0,24 m, mücevher ~0,08 m. Dokular 512 px (JPEG), dosya başına ~100 KB.
- LOD: her modelin `_lod.glb` sürümü (düşük poligon, 128 px doku); envanter ve küçük simgeler bunu kullanır (`ITEM_MODELS[..].lod`). Yerde ve ayrıntıda tam model.
- Ruh taşlarında +0 → +4 arttıkça emissive ışık güçlenir (0,5 → 1,7). Kritik, delme ve hız taşları kullanıcının kendi modelleriyle kalır.
- Şeffaf arka planlı 256×256 PNG ikonlar: `client/img/items/<model>.png`.

### 9.47 Giriş ekranında karakter
- Giriş ekranında her açılışta rastgele bir sınıf (en iyi ekipmanıyla) görünür. Sahnedeki karakter saydam bir hedefe çizilip kırpılır ve 2D giriş arka planına verilir (`loginHero` / `snapHero` in game.js, `setHero` in loginfx.js). Yatayda formun solunda, dar ekranda sağ altta durur; nefes alır, arkasında sıcak ışık vardır.
- Karakter modeli yavaş cihazlarda geç yüklenir; görüntü hazır olunca belirir (en fazla 60 sn beklenir). Test için `window.__heroCls = 'savasci'` ile sınıf seçilebilir.

### 9.48 Zorluk ayarı
- Boss: can ×1,35, saldırı ×1,2, savunma ×1,15 (seviyeye göre boss canı 0,8 katsayısı). Metin taşı canı ×1,4.
- Efsun nesnesi balık açmada %15 düşer (sandık %5, yaprak %15, inci %5).

### 9.49 Yükleme ekranı, başlangıç görevleri, beceri yönlendirmesi
- Oyuna girerken Metin2 tarzı yükleme ekranı: dönen taş/ruh resmi, ipucu başlığı ve metni (4,5 sn'de bir değişir), ilerleme çubuğu. En az ~2 sn görünür, oyun açılınca yumuşakça kaybolur (`client/js/loading.js`).
- Yeni ana görev zinciri (`server/game/mainq.js`): İlk Adımlar (Sv.1) → Beceri Çırağı (Sv.5, 3 beceri puanı harca) → Vahşi Avcı → İlk Metin (Sv.10) → Boss Avı (Sv.20). Ödüller yapraktır (Mor, Mavi, Kırmızı). Mevcut görevler (çanta, savaş kaplanı, metin avcısı) aynen durur.
- Girişte harcanmamış beceri puanı varsa beceri düğmesi parlar ve "beceri puanın var" balonu çıkar; düğmeye basınca kapanır.
- Okçu'nun becerileri diğer sınıflar gibi 4'e indirildi (Ejder Hayaleti ve Kızıl Kıyamet kaldırıldı; harcanan puanlar girişte otomatik iade edilir).

### 9.50 Boss yakın dövüş, köyde bitki yok
- Boss'lar artık uzaktan dalga/yıldırım yerine karaktere yakından, eliyle vurur (menzil kısaldı: hitR+1, en çok ~3,6 birim); hedefe dönüp vurur, temasta kıvılcım çıkar.
- Köylerde ağaç, çiçek tarlası ve bambular kaldırıldı (köyün dışındaki doğa duruyor).
- Boss'a vuruş mesafesinde gövde yarıçapı en çok 1 birim sayılır (sunucu + otomatik yaklaşma); karakterler boss'a yaklaşıp yakından vurur. Menzilli sınıflar (okçu/şaman) kendi menzilleriyle vurmaya devam eder.

### 9.51 Sürükle-bırak ve yeni Hız Taşı
- Envanterde taş, Efsun Nesnesi, Efsun Değiştirme Nesnesi ve Kutsama Kâğıdı parmakla/fareyle sürüklenip silaha ya da zırha bırakılır: taş → yuvaya takılır (silah taşı silaha, zırh taşı kuşanılı zırha), efsun → efsunlar, değiştirme → efsun yeniler, kutsama → demirci yükseltmesi kâğıtla yapılır (demirci köyde). Hedef parlar; yanlış hedefte uyarı çıkar. Eski düğmeler de duruyor.
- Hız Taşı yeniden tasarlandı: kanatlı rüzgâr kristali (`ruh_hiz`, LOD ve ikon dahil). `tools/stonegen.py ruh_hiz`.
- Sürükle-bırak sağlamlaştırıldı: parmak payı (yuvaya 56 px yakınsa sayılır), dokunmatikte kaydırma engellenir, boşa bırakınca uyarı çıkar.

### 9.52 Efsun adları, +9 parıltısı
- "X'lere Karşı Güç" efsunları oyundaki sınıf adlarına uydu: Şövalyelere, Suikastçılara, Lanetlilere, Büyücülere, Fatihlere (eski kayıtlar etkilenmez, sadece görünen ad).
- +9 ve üstü eşyalar: envanterde ve kuşanılı yuvada altın parıltı, silahta daha kalın/parlak kabuk, +9 zırhta karakteri saran ışık sütunu ve zemin halkası.

### 9.53 Yılbaşı ağacı
- Kullanıcının getirdiği Noel ağacı seti (FBX) GLB'ye çevrildi: süslü ağaç + tepe yıldızı + 8 hediye kutusu, saydam yapraklı (alpha cutout), 1024 doku, ~1,5 MB (`client/models/props/xmas_tree.glb`).
- Köy meydanında bayrağın doğusunda durur (`MODEL_PROPS.xmas_tree`, `map.js`).
- `tools/fbx2glb.py` genişletildi: `ONLY` (model adı önekleri), `SCALE`, `OFFS`, `REPOS` (parça yerleşimi), `ALPHA=1` (saydam doku).

### 9.54 Kış Ovası haritası, yılbaşı süsleri, Runik Kılıç
- **Kış Ovası (harita 21):** kullanıcının getirdiği 335 MB'lık kar arazisi `tools/snowmap.py` ile yükseklik ızgarasına çevrildi (4,8 MB, telefon için 0,9 MB LOD; köşe renkli: düzlükte kar, çukurda buz mavisi, dik yamaçta kaya). Yürünecek zemin/engel verisi `tools/mapglb.py` ile `kis_ovasi.json`. Sv.1+, yaratıksız, serbest gezinti; ışınlayıcıda listelenir, haritadaki geçit köye döner. Mevcut harita zincirine dokunulmadı (id sona eklendi).
- Haritaya özel süsler için `decor` alanı (gen_data → map.js): süslü ağaç, küçük ağaç, hediyeli kızak arazi yüksekliğine oturur.
- Köy meydanına hediyeli kızak eklendi (`kizak.glb`); süslü ağaç `xmas_tree_dec.glb`, küçük ağaç `xmas_tree_small.glb`.
- **Runik Kılıç:** kullanıcının getirdiği düşük poligonlu kılıç (FBX, gömülü doku) GLB'ye çevrildi (`runik_kilic.glb`, 240 KB); Sv. 3. kademe (Gümüş Kılıç) artık bunu gösterir (önceden Katana ile aynıydı).
- Atlanan: Mastodont (2. zip) ve kanat FBX'i daha önce eklenenlerle aynı boyutta, tekrar eklenmedi.

### 9.55 Kış Ovası boss'ları, köyde çam ağaçları
- Kış Ovası artık kasılmalık boss haritası (Sv.25+): Buz Devi, Kar Kaplanı, Don Kurdu, Buz Mamutu, Kış Golemi (Sv.31-40), her birinden 2; 40 sn'de doğar, tecrübeleri sıradan boss'un 2,2 katı. Boss noktaları arazide yürünebilir, düz ve birbirinden ≥23 m uzak yerlere elle seçildi (`bossSpots`, sunucu `zone.js` bunu kullanır).
- Atabis Köyü meydanında süslü çam ağacı, küçük çam ağacı ve kızak da var.

### 9.56 Yeni sınıf: Solgun Elf (Karanlık Elf Kılıç Büyücüsü)
- Karakter oluşturmada 6. sınıf: **Solgun Elf** (`elf`). Ana özellik güç; hızlı, orta can, yüksek mana. Tüm kılıçları kullanır (gen_data'da kılıç/gürz/büyük kılıç listelerine eklendi).
- Görünüm (`elfLook`, game.js): Lanetli gövdesi mor-siyaha boyanır, parlayan mor gözler, sivri kulaklar, ayaklardan yükselen karanlık duman ve kılıçta mor alev. Dönüşüm adı: Gölge Lordu.
- 8 beceri (beceri ekranı 6'dan fazlada sayfalanır): **Gölge Atılışı** (hedefin arkasına ışınlanır, sersemletir; sunucuda `blink`), **Şeytan Kılıcı** (saldırı buff'ı), **Ruh Emişi** (can çalma), **Karanlık Küre**, **Boşluk Patlaması** (savurur+sersemletir), **Hayalet Kesik** (3 hedefe gölge klonlar), **Şeytan Zırhı** (savunma buff'ı), **Kıyamet** (dev karanlık kanatlar + devasa patlama).
- Her beceriye özel mor efekt (`fx.js` `e_*`), hareket (`MOVES`) ve simge; Kıyamet'te `kanat_karanlik` modeli 5,5 sn açılır.
- Sınıf eklenen yerler: rules.js, classes.json, gen_data, game.js, social.js, admin.js, audio.js. Model: `chars*/elf.glb` şimdilik Lanetli gövdesinin kopyası (kendi elf modelini getirirsen değiştirilir).

### 9.57 Solgun Elf 4 beceri, kılıç ateşi, dik duruş
- Solgun Elf becerileri 4'e indi: Gölge Atılışı, Şeytan Kılıcı, Hayalet Kesik, Kıyamet. Dördünde de kılıç boyunca yükselen mor-beyaz alev çıkar (`swordFire`, fx.js); Şeytan Kılıcı etkisindeyken 60 sn boyunca kılıçta yoğun alev yanar.
- Tüm karakterlerde baş dik duruyor (boyun kemiği yukarı çevrildi, yüz daha çok görünür); kamera biraz alçaldı (CAM_H 6.4 → 5.3).

### 9.58 Mastodont bineği
- Yeni binek: **Mastodont Mührü** (`mamut_muhru`, Sv.40). Kullanınca dev mastodonta biner/inersin; mastodont modeli (`mobs/mastodont.glb`) binek olarak kullanılır (`MOUNTS.mamut`, riderY 2.0).
- Üstünde saldırı ve beceri serbest (vurunca inmezsin, `world.js`). Hız at ile aynı.
- Nereden: Mastodont ve Buz Mamutu boss'larından %6, normal Mastodont'tan %0,4 düşer; GM'ye bir kez verilir. Depoya konmaz. Mount düğmesi ve ikonu mastodont gösterir.

### 9.59 Solgun Elf Suikastçısı
- Elf sınıfı suikastçıya çevrildi: **Solgun Elf Suikastçısı** — ince ninja gövdesi (`chars*/elf.glb`) mor-siyaha boyalı, sivri kulak ve parlayan gözlerle. Ana özellik çeviklik, hızlı saldırı (400 ms), kritik %25; kılıç ve hançer kullanır. Beceriler aynı: Gölge Atılışı, Şeytan Kılıcı, Hayalet Kesik, Kıyamet.

### 9.60 Solgun Elf: bossdaki Solgun Elf Suikastçı modeli
- Oynanabilir Solgun Elf artık oyundaki Solgun Elf Suikastçı yaratığının modelini (`mobs/solgun_elf.glb`: beyaz saçlı, boynuzlu, bordo pelerinli karanlık elf) kullanır. `tools/glbrig.py` + `tools/rig/elf_suikastci.json` ile iskeletlendi, `chars*/elf.glb`.
- Modelin kendi görünümü korunur (hafif mor ışıma); önceki ek kulak/göz parçaları kapatıldı. Kılıçtaki mor alev ve ayak dumanı duruyor.

### 9.61 Solgun Elf dik duruş
- Solgun Elf bekleme pozunda kılıçlı eğik savaş duruşu yerine kendi dik duruşunu kullanır; baş eğimi azaltıldı.

### 9.62 Köy sadeleşti, herkes dik duruyor
- Atabis Köyü meydanı boşaltıldı: köşelerdeki ve ortadaki 7 süslü çam kaldırıldı; meydanda tek yılbaşı ağacı (model) kaldı. Süslü çamlar, küçük çam ve kızak köyün dış kısmına taşındı; fıçı, sandık, bank, araba, kar yığını azaltıldı; köy çevresi çamları 34 → 12.
- Yılbaşı süsleri sadece Atabis Köyü'nde: Kış Ovası'ndaki ağaç/kızak süsleri kaldırıldı.
- Bütün karakterler kılıç takılıyken de dik bekler (eğik savaş duruşu kapatıldı).

### 9.63 Deneme haritaları (3 yeni harita)
- Kullanıcının getirdiği sahneler yükseklik ızgarasına çevrildi (`tools/hfmap.py`: ASCII/ikili FBX ve OBJ okur, köşe renkli GLB + LOD üretir; `tools/ascfbx.py`: ASCII FBX okuyucu; yürünecek ızgara `tools/mapglb.py`):
  - **Deneme: Vadi Ovası** (id 22): Free_Terrain_005 (350 MB, 2 milyon üçgen) → 6 MB, çam ağaçlı.
  - **Deneme: Dağ Zirvesi** (id 23): Mountain.obj → 1,5 MB.
  - **Deneme: Kaya Kemer** (id 24): fantasy_cliff.fbx (395 parça, kaya kemer) → 4,4 MB; kemerin deliği ve oyukları yok (ızgara yüzeyin üstünü alır), yükseklik 0,07 ile alçaltıldı.
- Üçü de Sv.1'den girilir, içlerinde birkaç deneme yaratığı vardır, geçitle Atabis Köyü'ne döner. Doku yok: renkler eğim/yükseklikten verilir.

### 9.64 Deneme haritalarında karlı görünüm giderildi
- Köşe renkleri doğrusal uzayda okunduğu için yeşil ve kaya renkleri solgun, karlı görünüyordu; `tools/hfmap.py` artık kar dışındaki paletleri çevirerek yazar. Vadi Ovası gerçek yeşil, Dağ Zirvesi ve Kaya Kemer gerçek kaya rengi.

### 9.65 Deneme haritaları kaldırıldı
- Vadi Ovası, Dağ Zirvesi ve Kaya Kemer haritaları (id 22-24) silindi; `tools/hfmap.py` ve `tools/ascfbx.py` yeni haritalar için duruyor.

### 9.66 Kum Denizi (çöl haritası, id 22)
- Yeni harita: **Kum Denizi** (Sv. 36+), mevcut harita sistemiyle (`theme: desert_realm`, makeHills tepeleri, `circles/colliders` çarpışma, kenar duvarı). Işınlanma Yüzüğü ile gidilir; batı ucundaki geçit Atabis Köyü'ne döner.
- Yapılar (`client/js/world/map.js` → `buildDesertRealm`): kum tepeleri, harita kenarında kayalık dağ sıraları (içine girilmez), iki antik tapınak (sütunlu ana tapınak + çöken tapınak), Sarı Kum Köyü (evler, kuyu, tezgâh, ocak), vaha gölü + palmiyeler, mağara/zindan girişi (Zindan Bekçisi NPC'si zindan penceresini açar), boss savaş alanı (sütun halkası, kor çanakları), haydut kampı. Köy, vaha, tapınak, arena ve mağara önü düz tutulur. Yapılar tek parçada birleştirilir (telefonda az çizim).
- Koordinatlar `tools/gen_data.py` içindeki `DESERT` sözlüğünde (maps.json `desert`).
- Canavar bölgeleri: `spawns[].zone = [x, z, r]`; sunucu `Zone.randomSpot(zone)` ile bölge içinde doğurur, ölünce aynı bölgede yeniden doğar. `noSpawn` daireleri (köy, doğuş, vaha gölü) boş kalır. Bölgeler: kum tepeleri (Kum Kertenkelesi), vaha (Sırtlan), haydut kampı (Çöl Haydudu), iki tapınak (Mumya), akbaba sırtı, yılan çukuru. Boss alanında 2 Sırtlan Reisi + 1 Lav Canavarı (`bossSpots`).
- NPC'ler: `npcList` (Vaha Tüccarı, Çöl Demircisi, Zindan Bekçisi). Kamera `camClamp` ile harita kenarının ötesine geçmez ve tepenin içine girmez.
- Not: telefonda denenmedi; masaüstü önizlemesinde görsel olarak kontrol edildi.

### 9.67 Giysi giyilince alttaki kıyafet gizlenir + Dev Ağaç dekoru
- Giyilebilir kostüm takılınca karakterin gövde, kalça, omuz ve üst kol/bacak parçaları da gizlenir (`bodyWithout(core)`); alttaki kıyafet giysinin içinden görünmez. Yüz, eller, ayaklar ve alt uzuvlar kalır.
- `tools/treeprop.py`: fantasy_cliff_1.fbx → köşe renkli, sadeleştirilmiş GLB (`client/models/props/dev_agac.glb`, ince dallar ve sarmaşıklar atıldı). Gümüş Göl'ün kuzeydoğu köşesinde dev ağaç dekoru olarak durur. Modelsiz haritalarda `decor` listesi artık işleniyor.
- Siyah şövalye zırhı, kask ve Noel şapkası henüz eklenmedi (şapka için USD yerine GLB/FBX/OBJ gerekir).
- Not: telefonda denenmedi.

### 9.68 Zırh görünümü geri açıldı
- Giyilen zırh artık karakterde görünür ve karakterin kendi kıyafetinin yerine geçer (9.67'deki gövde gizleme ile). Kostüm takılıysa kostüm zırhın önüne geçer. Zırh modeli olmayan sınıf/eşyalarda (ör. Solgun Elf) görünüm değişmez.
- Not: telefonda denenmedi.

### 9.69 Zırh giyilince kendi kıyafeti tamamen çıkar
- Zırh/kostüm giyilince karakterin baş, boyun, el ve ayak dışındaki tüm gövde parçaları gizlenir (9.67'deki liste genişletildi); alttaki kıyafetin kalıntıları (kol, bacak, pelerin) görünmez. Saç ve yüz kalır.
- Not: telefonda denenmedi.

### 9.70 Yüz, saç ve boyun hep karakterin; el/ayak zırhta yoksa kendisi
- Zırh/kostümün baş ve boyun parçaları atılır; yüz, saç ve boyun her zaman karakterin kendisidir.
- Zırhın el ve ayak parçaları (taraf taraf) yeterli değilse (25 üçgenden az) o el/ayak karakterin kendi modelinden gösterilir; gövde, kol ve bacak her zaman zırhtan gelir.
- Not: telefonda denenmedi.

### 9.71 Eksik kol/bacak düzeltmesi
- Zırh/kostüm giyilince karakterin gövde parçası artık yalnızca zırhın gerçekten örttüğü kemiklerde gizlenir (zırh üçgenlerinin kemik başına örtüm oranına göre). Zırhın örtmediği kol, bacak, el ve ayak karakterin kendisi kalır; böylece ellerin/bacakların kaybolması giderildi. Baş ve boyun yine hep karakterin.
- Not: telefonda denenmedi.

### 9.72 Karakter seçim ekranında eldeki beyaz ışık kaldırıldı
- Karakter seçim sırasında karakterlerin elinde yanıp sönen parlama (flare) sprite'ları kaldırıldı; zemin ışığı ve kıvılcımlar duruyor.
- Not: telefonda denenmedi.

### 9.73 +9 zırhta karakteri saran ışık sütunu kaldırıldı
- +9 ve üstü zırhta karakterin tüm gövdesini saran yarı saydam ışık sütunu kaldırıldı. Ayak altı halkası ve silah parlaması duruyor.
- Not: telefonda denenmedi.

### 9.74 Solgun Elf efektleri kırmızı, elf zırh giyebiliyor
- Elf becerileri (Gölge Atılışı, Şeytan Kılıcı, Hayalet Kesik, Kıyamet), alev/duman/kanat parıltısı ve seçim ekranı efekti mordan kırmızıya çevrildi (`fx.js`, `game.js`, `tools/gen_data.py` → `shared/skills.json`).
- Elf için tüm giyilebilir zırh/kostümler üretildi (`CLS=elf python3 tools/wornglb.py`, `models/worn/*_elf`, toplam ~3.8 MB, giyilince iner).
- Not: telefonda denenmedi.

### 9.75 Yeni boss: Kızıl Karanlık Koloss (Kum Denizi)
- Kullanıcının `monster.fbx` modeli (kırmızı-siyah kanatlı iblis; gömülü taban rengi + ışıma dokusu) `tools/monsterglb.py` ile 447 KB'lık dokulu GLB'ye çevrildi (`models/mobs/kizil_koloss.glb`). İskeletsiz olduğu için diğer yaratıklar gibi insansı yürüyüş/kol sallama shader animasyonu kullanır.
- Kum Denizi'nde Sırtlan Reisi'nin ikinci yerine boss olarak geldi: Sv. 49, 120 sn doğma, aynı eşya düşürme tablosu. 
- Not: telefonda denenmedi; masaüstü yazılım render'ında görüntü doğrulandı.

### 9.76 Yeni kalkan: Kanatlı Kalkanı
- Kullanıcının dokusuz `shield.FBX` modeli (animasyon pozundan eğik duruyordu) `tools/shieldglb.py` ile düzeltildi: kalkan düzlemi bulunup yüzü öne çevrildi, köşe renkleriyle boyandı (kenar altın, alan çelik, orta çıkıntı koyu kırmızı). `models/items/kanatli_kalkan.glb` (125 KB).
- Eşya: Kanatlı Kalkanı, Sv. 100, savunma 140, can 320; Sv. 100-114 metin taşlarından nadiren düşer (Ayaz/Magma kalkanları gibi).
- Beklemede: `Chibi_Character_Up.FBX` iskeletli ama dokusuz/animasyonsuz geldi (dokular `Chibi_Body_DF_02.png`, `Chibi_Body_Spec.psd`, `Chibi_Body_NM.psd`, `Weapons_DF.psd`); doku gelmeden oyuna bağlanmadı. `AncientSword_Daybreaker_06_dn.tga` yalnızca doku atlası, kılıcın 3D modeli yok. `ghost_egg.7z` sunucuda açılamadı (7z aracı yok).
- Not: telefonda denenmedi.

### 9.77 Koloss artık evcil hayvan (arada havalanır)
- Yeni pet: **Kızıl Karanlık Koloss** (`pet_koloss`, model `kizil_koloss`, ölçek 0,4 → ~1 m): Saldırı +45, savunma +15, can +450, kritik +%4; pet becerisi "Karanlık Hışım" (ort. hasar). Pet sandığından (nadir) ve premium mağazadan (420) alınır.
- Hareket: çoğu zaman yerde durur/yürür; her 12-22 sn'de bir ve sahibi durunca gezinirken 3-5 sn kanat çırpıp havalanır (yumuşak iniş-çıkış).
- Not: telefonda denenmedi; masaüstü yazılım render'ında yerde ve havada görüntü doğrulandı.

### 9.78 Binekte oturuş düzeltmesi
- Binicinin kalçası artık bacak boyuna göre ayarlanıyor (referans Şövalye kalça yüksekliği 0,876): kısa bacaklı sınıflar (Büyücü/Fatih, kalça ~0,57) ata batmıyor, uzun bacaklılar havada kalmıyor.
- Mamut (Mastodont) üzerinde binici eyerin ~0,65 m üstünde havada duruyordu; binek yüksekliği 2,0 → 1,35 yapıldı, binici artık eyere oturuyor.
- Not: telefonda denenmedi; masaüstü yazılım render'ında at ve mamut üzerinde kontrol edildi (kaplan ve diğer sınıflar aynı kurala bağlı).

### 9.79 Yönetim paneli: oyun verisi düzenleme ("Oyun Ayarları" sekmesi)
- Panele **Oyun Ayarları** sekmesi eklendi (`/admin#ayar`). Dört bölüm:
  - **Genel:** bütün haritalar için eşya düşme çarpanı ve yang çarpanı (1 = normal, 0 = hiç düşmez); "bütün haritaları yeniden doldur".
  - **Yaratıklar:** ad, seviye, can, saldırı, savunma, tecrübe, yeniden doğma süresi, hız, fark etme/vuruş mesafesi, saldırı aralığı, boyut, yang aralığı ve **düşen eşya ile iksir listesi (her biri için % şans, ekle/sil)**.
  - **Eşyalar:** ad, açıklama, seviye, nadirlik, fiyat, saldırı, savunma, can, mana, yığın, iyileştirme, yükseltme yaprağı, metin taşı seviye aralığı.
  - **Haritalar:** ad, giriş seviyesi, metin taşı sayısı, **hangi boss'lar doğacak**, **hangi yaratıklardan kaç tane**, metin taşından düşen eşyalar.
- Kaydedince anında oyuna yansır (harita/yaratık değişince ilgili haritalar yeniden doldurulur); veriler `settings.overrides` kaydında tutulur, sunucu yeniden başlasa da kalır. Her kayıtta "Özgün değerlere dön" düğmesi var.
- Teknik: `server/game/overrides.js` (doğrulama + uygulama), `shared/*.json` bellekte yerinde değiştirilir ve `/shared/items|mobs|maps.json` bellekten sunulur (istemci yeni değerleri görür), `Zone.respawnAll()`, yeni API: `/api/admin/data|set|reset|global|respawn`, arayüz `client/js/admin-edit.js`.
- Not: veritabanıyla uçtan uca ve telefonda denenmedi; doğrulama ve uygulama mantığı ile arayüz ayrı ayrı test edildi.

### 9.80 Kurt Adam Lordu Gorak (yeni boss)
- Gönderilen kurt adam modeli (iskeletli, `Idle` animasyonu, orijinal siyah kürk dokusuyla) `client/models/mobs/kurt_adam.glb` olarak eklendi. Önceki sürüm baş aşağı ve bozuktu; `--meshworld` ile yeniden dönüştürülerek düzeltildi.
- **Boss Vadisi** (Sv.70) haritasına Sv.78 boss olarak 3 adet eklendi; kırmızı aura.
- Not: gönderilen `Move` klibi hareketsiz bir poz olduğu için yürüme/saldırı da `Idle` kullanır; ölüm animasyonu yok. Telefonda denenmedi.

### 9.81 Yeni silahlar: 10 kılıç paketi ve Ayaz Üçlü Mızrak Asası
- `asses_de_aramas.fbx` tek dosyada 10 dokulu kılıçtı; `tools/swordpack.py` ile ızgaradan tek tek GLB'ye ayrıldı (sap altta, doku 512 px).
- İki yeni dönüşüm zinciri (6 sınıfın hepsi kullanır, ilk basamak metin taşından düşer, +9'da sıradakine dönüşür):
  - Kök Ruh Kılıcı (Sv.30) → Mavi Kristal Kılıç (45) → Zümrüt Dalga Kılıcı (60) → Mor Gül Kılıcı (75) → Yosunlu Kadim Kılıç (90)
  - Kor Pala (32) → Orman Kılıcı (47) → Gece Taşı Kılıcı (62) → Altın Sarmaşık Kılıcı (77) → Ametist Kılıç (92)
- `Frostbite_Trident.fbx` (2 milyon üçgen, dokusu dosyada gömülü değildi) ~17 bin noktaya indirildi, buz mavisi boyandı; Kam (asa) zincirinin 6. ve son basamağı: Magma Asası → **Ayaz Üçlü Mızrak Asası** (Sv.100).
- Not: telefonda ve elde tutarken denenmedi; kılıç boyları `models.js` içindeki `len` değerleriyle ayarlanır.

### 9.82 Oyun Ayarları: resimler ve 3D önizleme
- Eşya ve yaratık listelerine simge (3D/ANİM işaretiyle) eklendi; yaratıklarda "Sadece boss" süzgeci, eşyalarda ayrı "Evcil hayvan (pet)" kategorisi var.
- Düzenleme penceresinin üstünde 3D görünüm açılır: yaratıklar için Boşta/Yürü/Saldır düğmeleriyle, eşya, pet ve kanatlar için döndürülebilir model.
- Telefonda gerçek sunucuyla denenmedi; sahte yönetim sunucusunda ekran görüntüsüyle kontrol edildi.

### 9.83 Yılbaşı: havai fişek sesi ve Jingle Bells
- **Havai fişek sesi** (`sfx.firework`, audio.js): yükselen ıslık, patlama gümlemesi ve çıtırtı; görsel patlamayla aynı anda tetiklenir, uzaklığa göre kısılır. WebAudio ile üretilir, dosya gerekmez.
- **Müzik:** Yılbaşı Şenliği sürerken Atabis Köyü'nde "Jingle Bells" (1857, kamu malı) çalar; etkinlik bitince köyün normal müziğine döner. Parça sıfırdan sentezlendi (çan, flüt, pad, kızak çıngırakları): `python3 tools/music/yilbasi.py` → `client/audio/music/yilbasi.mp3` (51 sn, döngü).
- Müzik sadece köyde değişir; diğer haritaların müziği aynı kalır. Etkinlik 31 Aralık 22:30 ve 1 Ocak 20:00'de otomatik başlar. Telefonda denenmedi, sesler dinlenmedi (yalnızca gürlük ölçüldü).

### 9.84 Kabak Metinlerinden alev
- Kabak Şenliği'ndeki Kabak Metinlerinin (büyük olanlar dahil) içinden ve tepesinden sürekli turuncu-sarı alev ve kıvılcım yükselir (`updateStones`, game.js); oyuncuya 70 m'den yakın olanlarda çalışır, uzaktakiler parçacık harcamaz.
- Not: oyunda ve telefonda görsel olarak denenmedi (önizleme kurulumunda kabaklar çıkmadı); sözdizimi kontrol edildi.

### 9.85 Cadı feneri kabağı ve kar kızı
- Kullanıcının `calabaza22_1.fbx` modeli düz turuncu kabaktı (yüzü ve ateşi yok, altında yeşil zemin düzlemi vardı). Zemin atılıp `models/mobs/kabak_feneri.glb` yapıldı; Kabak Metini artık bu model. Kabağa kodla oyuk yüz eklendi (iki göz, burun, dişli ağız: kabak yüzeyine oturan parlak, titreşen çokgenler), tepesinden alev yükselir (9.84).
- `snowgirl.glb` (eşarplı, fiyonklu sabit kardan kadın, iskeletsiz) `models/props/kar_kizi.glb` olarak Atabis Köyü'nde yılbaşı ağacının yanına dekor konuldu (2,1 m).
- Önizleme: kabaklar ve alevleri oyun içinde görüntülendi; kar kızı köyde ayrıca görüntülenmedi, telefonda denenmedi.

### 9.86 Boynuzlu Şeytan Demonson (boss) ve iki yeni kılıç
- **Boss:** `Animation__1_.rar` içindeki boynuzlu şeytan (kılıç/pala taşıyan, iskeletli) `models/mobs/boynuzlu_seytan.glb` olarak eklendi. Dokuları gönderilmediği için parça parça düz renkle boyandı (kızıl deri, çelik pala, demir kelepçe/omuz, kemik diş). Klipler: Idle, Walk, Run, Atk (kılıç savurma), Die, Roar. **Ejder Boss Vadisi**'ne Sv.88 boss olarak 3 adet; kılıç elinde durur ve saldırı klibinde karakterlere kılıçla vurur.
- **Kılıçlar** (dönüşüm zincirlerinin sonuna, Sv.100, saldırı 430): `Kryven Kılıcı` (6 sınıf; Kanatlı Kılıç'tan +9'da), `Uraku Misugiri` (Suikastçı/Elf zinciri; Lav Kılıcı'ndan +9'da; uç aşağı geldiği için ters çevrildi).
- Araçlar: `fbxskin.py --nulls` (3ds Max Biped 'Footsteps' kemiği), `fbxanim.py` artık yığının LocalStart/LocalStop aralığını doğru keser (tek dosyada birden çok hareket), `weaponnorm.py` (tek parça silahı dikleştirir/boyar).
- Not: boss ve kılıçlar telefonda denenmedi; boss oyunda yüklendiği görüntülendi, kılıç savurma animasyonu önizlemede oynatılmadı.

### 9.87 Kryven Kılıcı ve Uraku Misugiri kaldırıldı
- İki kılıç dönüşüm zincirlerinden, model listesinden ve dosyalardan silindi (dokuları yoktu).

### 9.88 Pet Yumurtası yeni modeli
- Gönderilen ejder yumurtası dokularıyla (BaseColor, Roughness) yumurta biçimli model üretildi (`tools/eggglb.py`, `client/models/items/yumurta_pet.glb`). Rar'da mesh yoktu; üst/alt yarı için dokudaki iki daire adası kullanıldı.
- `pet_yumurta` eşyası bu modeli kullanır (envanter simgesi ve yerde düşünce). Açınca zaten rastgele pet çıkar (Sıradan/Güçlü/Mükemmel).
- Gerçek telefonda test edilmedi; ekvatorda hafif dikiş görülebilir. Normal haritası kullanılmadı.

### 9.89 Gölge Ejder ağzından alev
- Gölge Ejder her saldırıda 'Head' kemiğinin dünya konumundan (ağız) hedefe doğru kırmızı-turuncu alev püskürtür (`fx.dragonBreath`, ~0.9 sn koni, ışık parlaması, duman).
- Diğer ateş püskürten yaratıklar eski efekti kullanır. Gerçek telefonda test edilmedi; alevin ağız konumu başın önü için tahmini ayarlandı.

### 9.90 Melek Kanadı
- Gönderilen düz melek kanadı (OBJ + doku + alfa) `tools/wingobj.py` ile oyunun kanat biçimine çevrildi (`client/models/wings/kanat_melek.glb`, 'sol' ve 'sag' düğümleri; yürürken hızlı, dururken yavaş çırpar).
- Yeni kanat eşyası: **Melek Kanadı** (seviye 60, nadir, boss'lardan düşer; atk 24, hp 320, mp 220, def 10).
- FBX'teki iskeletli çırpma animasyonları denendi ama bağlama (skin) oyunda bozuk çıktı; onun yerine temiz düz kanat modeli kodla çırpılıyor (`flap: 'up'`). Gerçek telefonda test edilmedi.

### 9.91 Çöl ağaçları (Kum Denizi)
- Gönderilen `desert-fbx.fbx` bir Maya sahnesiydi: kuru ağaç öbekleri (3 mesh, her biri ~100 bin üçgen, onlarca ağaç birleşik), çim öbeği ve düz zemin; doku yok. STL dosyası boştu (0 üçgen).
- Öbeklerden 4 tek ağaç ayrıldı (`client/models/props/col_agac1-4.glb`, 1.7-8 bin üçgen, koyu odun rengi) ve Kum Denizi haritasına 34 adet (tohumlu, yapı/dağlardan uzak, birbirinden ≥7 m) serpildi.
- Çim öbeği ve zemin kullanılmadı (çim aşırı ağır, zemin oyunun yüksekliğe göre prosedürel çölüne uymuyor). Gerçek telefonda test edilmedi.

### 9.92 Çöl Ovası (yeni harita)
- Gönderilen çöl modelinin görünümüyle (turuncu kum, kuru ağaçlar, çim) yeni açık harita: **Çöl Ovası** (seviye 36). Ağaçlar 9.91'deki `col_agac1-4` modelleri; tema `col_ovasi`.
- Kum Denizi yaratıkları (kum akrebi, çöl kurdu, haydut, mumya, akbaba, solucan) ve 3 boss (Sırtlan Reisi, Kızıl Koloss, Lav Canavarı); çıkış portalı köye.
- Modelin kendi zemini düz bir düzlemdi, bu yüzden zemin oyunun kendi arazisiyle çizildi. Gerçek telefonda test edilmedi; yaratıkların doğuşu önizlemede görülmedi.

### 9.93 Çöl Ovası sadeleştirme
- Çöl Ovası'ndan kaya (kum taşı) ve çim öbekleri kaldırıldı; geriye turuncu zemin, kuru ağaçlar ve birkaç kemik kaldı. Gerçek telefonda test edilmedi.

### 9.94 Yönetim paneli: Beceriler, Sınıflar, Kurallar
- **Oyun Ayarları** sayfasına üç sekme eklendi: **Beceriler** (24 beceri; hasar çarpanı, mana, bekleme, menzil, sersemletme, savurma, kritik… ve açıklama), **Sınıflar** (can, mana, saldırı, savunma, açıklama), **Kurallar**.
- **Kurallar:** tecrübe kazanma/gereken çarpanı, seviye başı durum puanı, binek hızı, yükseltme ücreti çarpanı, evrim şansı, +1…+15 yükseltme şansları, ruh taşı yükseltme ve taş takma şansları. Hepsi canlı değişir, veritabanında saklanır, "özgün" değerler yanında gösterilir, tek tuşla sıfırlanır.
- Altyapı: `rules.js` içindeki sabitler `TUNE` nesnesine taşındı (`setTune`), `overrides.js` yeni `skills`, `classes`, `tune` bölümlerini saklar. Yeni uç: `POST /api/admin/tune`.
- Sıradaki aşamalar: Dükkân/NPC, etkinlik/boss/zindan/ödül.
- Gerçek telefonda denenmedi.

### 9.95 Yönetim paneli: Dükkânlar ve NPC'ler
- Oyun Ayarları'na **Dükkânlar** sekmesi: dükkânı olan haritalar (Atabis Köyü, Gümüş Göl, çöl vahası) kartlarla listelenir; iksir/özel, silah, zırh-takı, kostüm-kanat listeleri eşya adı yazılarak eklenip çıkarılır.
- Haritadaki NPC'lerin adı ve konumu (x, z) değiştirilebilir. Tek tuşla özgün haline döner.
- Fiyatlar "Eşyalar" sekmesinden değişir. Gerçek telefonda denenmedi.

### 9.96 Yönetim paneli: Dünya boss'u ve zindan ayarları
- Kurallar sekmesine iki kart: **Dünya boss'u** (giriş seviyesi, süre, boss canı, yang ödül çarpanı) ve **Zindan** (giriş seviyesi, süre sınırı, bekleme süresi). Canlı değişir, sıfırlanır.
- Etkinlik, duyuru ve EXP oranı zaten "Duyuru, EXP ve Etkinlik" sekmesinde.
- Hatalı bir değer girilirse hiçbir kural kısmen uygulanmaz (önce hepsi doğrulanır).
- Gerçek telefonda denenmedi.

### 9.97 Yönetim paneli: dünya boss'u ödülleri
- Kurallar sekmesinde **Dünya boss'u ödülleri** kartı: 1. sıra, 2-3., 4-10., katılan herkes ve son vuruş grupları için yang, Ejder Parası ve eşya (adet + şans %) listesi düzenlenir. Eşya adını yazman yeterli.
- Özgün değerler eskisiyle aynıdır (pet sandığı, efsun değiştirme, ışık kanadı %25 vb.); tek tuşla geri dönülür. Gerçek telefonda denenmedi.

### 9.98 Ruh taşı yükseltmede ekstra eşya
- Taşı +0→+1 … +3→+4 yükseltmek için Yang'a ek olarak **ekstra eşya** istenebilir (örn. 3× Ejder Pulu). Her kademe için ayrı liste; boşsa eşya istenmez. Başarısız olsa da eşyalar harcanır; eksikse sunucu eksikleri söyler, Yang alınmaz.
- Panelde: Oyun Ayarları → Kurallar → "Ruh taşı yükseltme: ekstra eşya". Demirci ekranı gereken eşyaları gösterir.
- Düzeltme: demirci ekranındaki başarı şansları ve ücret artık sunucudan (`/api/tune`) gelir; panelde şans/ücret değişince oyuncuya da doğru görünür (önceden istemcide sabitti).
- Gerçek telefonda denenmedi.

### 9.99 Taş Cilası ve cevher simgeleri
- Yeni eşya **Taş Cilası**: ışıldayan mavi cilalı, altın kapaklı cam kavanoz (3D simge). Metin taşından %30 (mor taştan %45) düşer, köy dükkânında 120.000 Yang'a satılır.
- Cevherler (bakır, demir, gümüş, altın, mithril) artık yaprak yerine rengine göre parlayan kristalli **cevher kayası** simgesiyle görünür.
- Ruh taşı yükseltme varsayılanları: +0→+1: 3 Bakır + 1 Cila; +1→+2: 3 Demir + 1 Cila; +2→+3: 3 Gümüş + 1 Efsun + 2 Cila; +3→+4: 2 Altın + 1 Mithril + 3 Cila. Panelden (Kurallar) değişir.
- Gerçek telefonda denenmedi; simgeler bilgisayarda çizilip kontrol edildi.

### 9.100 Beceri efektleri: sınıf imzaları, üç aşama, cihaza göre kalite
- Bütün sınıfların becerilerine (Şövalye, Suikastçı, Lanetli, Büyücü, Ejder Fatihi, Solgun Elf, yay becerileri) mevcut efektlerin üstüne **kendine özgü imza efekti** eklendi. Her beceri üç aşamalı: **hazırlık** (silahta/elde toplanan ışık, dönen çember), **vuruş** (imza efekti, kamera sarsıntısı, hedefte savrulan kıvılcımlar), **dağılma** (kor, duman, sönen halka).
- **Şövalye:** kızıl-turuncu ateş; parlayan, dallanan **yer çatlakları**, yere yayılan geniş ateş dalgaları, yanan yol (Yıldırım Atılışı), alev sütunları. **Suikastçı:** mavi-yeşil seri hançer kesikleri, gölge izi, yağan hançerler. **Lanetli:** kara-mor büyü, elektrik mavisi yay ve zincirler, kılıçta dönen karanlık alevler. **Büyücü:** altın-mavi-beyaz; **Gök Mızrağı, Fırtına Çöküşü, Kutsal Yıldırım, Zincir Şimşek** (eski kara büyü kaldırıldı; renk ve adlar güncellendi), yerden yükselen enerji halkaları, dev yıldırım sütunları.
- **Kritik vuruşlar:** sınıfın renginde büyük patlama (ışık çakması, iki halka, kıvılcım küresi) ve kısa kamera sarsıntısı. Her vuruşta hedeften savrulan kıvılcım ve çarpma çizgileri.
- **Kalite ayarı:** efekt sayısı cihaza göre başlar (telefon/zayıf cihaz %60) ve oyun sırasında FPS 38'in altına düşerse otomatik azalır (en az %40), toparlanınca artar. Savaş mekaniği ve karakter modelleri değişmedi.
- Beceri renkleri: Kasırga turuncu, Yıldırım Atılışı kızıl, Tunç Deri altın, Gölge Darbesi ve Hançer Yağmuru mavi.
- Önizleme bilgisayarda çizilen karelerle kontrol edildi; gerçek telefonda denenmedi.

### 9.101 Madencilik tamamen kaldırıldı
- Madencilik zaten kapalıydı; artık kalıntıları da silindi: Kaz düğmesi, kazı sunucu kodu, meslek penceresindeki madencilik sekmesi, Kazma eşyası ve ilgili yazılar. Oyunda sadece **Simya** ve **Zanaat** meslekleri kaldı.
- Cevherler yaratıklardan ve boss'lardan düşmeye devam eder; zanaat ve ruh taşı yükseltmede kullanılır. Envanterinde eski Kazma olan oyuncuların Kazması giriş yapınca sessizce silinir.
- Gerçek telefonda denenmedi.

### 9.102 Zanaat: Pet Yumurtası tarifi kaldırıldı
- Zanaat'tan Pet Yumurtası üretilemez. Yumurta boss, metin taşı ve balık tutmadan düşmeye devam eder.
- Gerçek telefonda denenmedi.

### 9.103 Forma ve yeni mücevher taşları
- **Kırmızı Forma** (`kostum_forma`): gönderilen Shirt/Short/Socks FBX parçaları `tools/formaglb.py` ile tek dokulu (logolu atlas) hafif modele çevrildi; `tools/wornglb.py` içindeki `fit_forma` ile 6 sınıfın iskeletine oturtuldu (`client/models/worn/kostum_forma_*.bin.gz`).
- Zırh/kostüm giymeyen her karakter **varsayılan olarak forma giyer**; karakterin kendi pelerini, omuzluğu, eteği ve botu gizlenir, yüz/boyun/ön kol/eller kalır. Zırh veya kostüm takılırsa o görünür.
- `tools/glbrig.py` normalize edilmiş (int8/int16) dosyaları da okur.
- **Mücevher taşları**: `tools/gemglb.py` ile `gems_all_cuts.fbx` kesimlerinden yeni modeller: Yakut (kalp), Safir (oval), Zümrüt (zümrüt kesim), Ametist (yastık), Mücevher (elmas). Eski dokulu taşların yerini aldı.
- Telefonda gerçek cihazda denenmedi; masaüstü tarayıcı önizlemesinde doğrulandı.

### 9.104 Binek duruşu ve boss temizliği
- At biniş duruşu düzeltildi: uylukler öne-aşağı, baldırlar aşağı sarkar, gövde hafif öne eğik; binici eyerin tam üstüne oturur (eskiden semer çantasının üstünde, arkaya yaslı ve bacakları düz öne uzanık görünüyordu). Kaplan/mastodont da aynı duruşu kullanır.
- Boss listesinden çıkarıldı: Boynuzlu Şeytan Demonson, Mastodont (Kadim Av alanı) ve Buz Mamutu. Mastodont yaratığı ve binek mührü yerinde.
- Telefonda gerçek cihazda denenmedi.

### 9.105 Forma boşlukları
- Forma kolları dirseğe kadar uzatıldı; çorap uzatılıp şortun altına bindirildi: kolda ve dizde boşluk kalmaz (`fit_forma`, `client/models/worn/kostum_forma_*`).

### 9.106 Yeni taş modelleri ve Mavi Forma
- Mücevher taşları `model.FBX`'ten: Elmas, Yakut, Safir, Zümrüt (Ametist yastık kesim kaldı) — `tools/gemglb.py <gems_all_cuts.fbx> <model.FBX>`.
- **Mavi Forma** (`kostum_forma_mavi`, kostümcüde 500.000 Yang): kırmızı formanın lacivert hâli; aynı oturtma dosyalarını kullanır.
- Forma giyilince üst kol/omuz zırhı gizli kalır, kollar dirseğe kadar forma ile örtülür.
- Telefonda gerçek cihazda denenmedi.

### 9.107 Mavi Tişört
- `Soccer_Shirt.fbx` + dokusu `tools/tshirtglb.py` ile hafif GLB'ye çevrildi, 6 sınıfa oturtuldu (`kostum_tisort`, kostümcüde 400.000 Yang). Sadece gövdeyi örter; karakterin kendi pantolon ve botları kalır.
- `.zprj` (CLO projesi) ve `creed.dae/.blend` (tek parça, iskeletsiz, 177 MB) oyuna eklenmedi.
- Telefonda gerçek cihazda denenmedi.

### 9.108 Gölge Suikastçı Takımı
- `creed.dae` (1,1 milyon üçgen, 17 doku) `tools/creedglb.py` ile ~55 bin üçgen ve tek dokuya (2 MB) indirildi; 6 sınıfa oturtuldu (`kostum_suikast`, kostümcüde 2.000.000 Yang). Giyilince karakterin kendi kıyafeti tamamen gizlenir (yüz, boyun ve eller kalır).
- `.zprj` CLO dosyası hâlâ eklenemedi (kapalı format); OBJ/FBX dışa aktarımı gerekir.
- Telefonda gerçek cihazda denenmedi.

### 9.109 Beceri hasarı dengesi (Metin2 oranı)
- Tüm becerilerin hasarına genel çarpan eklendi: `TUNE.skillDmgMul`, varsayılan **0,55** (eskiden 1). Seviye 20 beceriler artık normal vuruşun kabaca 2–4 katı (Kıyamet ~4); düello hasarı ve zamanla yanma hasarı da aynı oranda düşer.
- Admin › Kurallar'dan "Beceri hasar çarpanı" ile oyunu durdurmadan ayarlanır (1 = eski değer).
- Telefonda gerçek cihazda denenmedi.

### 9.110 Silmeler, 2 çeşit boss ve Gölge Ejder Mağarası
- **Silinen evcil hayvanlar:** Sekreter Kuşu, Kuzgun, Horoz, Tavuk, Cadı Kabağı, Uzaylı Yaratık, Yılan. **Silinen kostümler:** Altın, Gece, Gök, Kızıl, Kar, Orman (hepsi). Oyuncularda kalanlar bilinmeyen eşya olarak atılır.
- **Silinen yaratıklar ve bosslar (aynı modeli taşıyan başka adlar dahil):** Dört Elli Canavar, Cehennem Köpeği, Don Kurdu, Çöl Haydudu, Akbaba, Kum Yılanı, Zehirli Yılan, Kızıl Karanlık Koloss, Vahşi Kurt, Ağaç Ruhu / Çürük Ağaç Ruhu, Kale Muhafızı, Solgun Elf Suikastçı, Zehirli Yaratık, Mağara Yaratığı, Buz Yaratığı (uzaylı).
- **Her boss haritasında 2 çeşit boss:** Boss Vadisi → Kaplan Adam + Cehennem Şövalyesi; (Ejder Boss Vadisi → **Kadim Boss Vadisi**) → Sırtlan Reisi + Kadim Taş Golem; Kış Ovası → Buz Devi + Kış Golemi; Kum Denizi ve Çöl Ovası → Çöl Kurbağa Kralı + Kadim Çöl Kaplumbağası (yeni kod ile üretilmiş kaplumbağa modeli, `tools/turtleglb.py`).
- **Gölge Ejder Mağarası** (yeni harita, Sv. 90+, Lanetli Metin Harabesi'nin sağ ucundaki portaldan): tek başına Gölge Ejder; can ×9, tecrübe ×4, 900 sn'de bir doğar. Her ölümde 3–5 milyon Yang, Hız/Can/Güç iksirleri, büyük kırmızı-mavi iksirler, yeşil-mor-kırmızı yaprak (%85), kutsama ve efsun düşer.
- Telefonda gerçek cihazda denenmedi.

### 9.111 Orza 2 yeniden adlandırma

- Oyunun adı **ORZA 2**, site adresi **orza2.com** oldu.
- Giriş ve harita indirme ekranında yeni logo (`client/img/orza2_logo_login.webp`); site paylaşım görseli `orza2_logo.webp`.
- Başlıklar, PWA adı, manifest, site.html, admin paneli, simge dosyaları (favicon, 192/512, maskable, apple-touch) yenilendi; servis çalışanı önbelleği `orza2-v1`.
- Değişmeyenler: "Atabis Köyü" harita adı, GM adı, localStorage anahtarları, repo adı.
- Sunucuda alan adını bağlamak için: `bash scripts/domain.sh orza2.com`
- Gerçek telefonda test edilmedi.

### 9.112 Orza 2 giriş ekranı

- Giriş ekranı verilen sanat görseliyle değişti (`client/img/orza2_login.webp`); görselin üzerine gerçek giriş alanları ve düğmeler oturtuldu (kullanıcı adı, şifre, GİRİŞ, Kayıt Ol, Şifremi Unuttum, Ayarlar/Haberler, Sunucu Seç, Çıkış).
- Ekran oranı bozulmadan sığdırılır, kenar boşlukları bulanık arka planla dolar.
- Kayıt Ol'da "Şifre (tekrar)" ve "Hesap oluştur" düğmesi görselin üstüne açılır; "← Girişe dön" ile geri dönülür.
- Ayarlar düğmesi şimdilik Haberler penceresini açar; Çıkış sekmeyi kapatmayı dener.
- Gerçek telefonda test edilmedi.

### 9.113 Giriş ekranı telefon uyumu

- Giriş görseli artık ekran yüksekliğine göre ölçeklenir (kapsayıcı birimleri); dikey ve dar ekranlarda orta kısım (alanlar, düğmeler) ekranı doldurur, geniş ekranlarda kenarlar bulanık arka planla dolar.
- Telefonda giriş ekranına ilk dokunuşta tam ekrana geçilir.
- Gerçek telefonda test edilmedi.

### 9.114 Karakter ekranı eski haline döndü, giriş ekranı kenar boşluğu

- Karakter seçim ekranı geri alındı (3B sahne, sol liste, bilgi paneli).
- Giriş görseli artık ekranı tamamen kaplar (yan boşluk yok); çok geniş ekranlarda üstten biraz kırpılır, alt düğmeler görünür kalır.
- Gerçek telefonda test edilmedi.

### 9.115 Sınıfa göre başlangıç silahı ve Kor Pala

- Yeni karakterler artık farklı silahla başlar (+9): Şövalye → Kristal Kılıç, Suikastçı → Ayaz Hançeri, Lanetli → Ayaz Gürzü, Büyücü → Kök Asa, Ejder Fatihi → Kor Pala, Solgun Elf → Kök Ruh Kılıcı. Var olan karakterlerin silahı değişmez.
- Ağır silah dönüşüm zincirine **Kor Pala** (Sv. 88, saldırı 350) eklendi: Ayaz Gürzü → Ayaz Baltası → Buz Baltası → Magma Gürzü → **Kor Pala** → Ejderarması Savaş Çekici → Magma Baltası (sondan 3. sıra, sonunda 2 silah kalır).
- Gerçek telefonda test edilmedi.

### 9.116 Silah zincirleri, panelden evrim ayarı, "BAŞARILI" animasyonu

- Büyük kılıç zinciri artık şöyle biter: … Magma Büyük Kılıcı → **Orman Kılıcı** → **Mavi Kristal Kılıç** (son).
- Kılıç zincirinin (Gümüş → Kıvrık → Alev → Kanatlı) sonuna **Zümrüt Dalga Kılıcı** eklendi.
- Suikastçı zincirinin (Ayaz Hançeri → Katana → Magma Hançeri → Lav Kılıcı) sonuna **Gece Taşı Kılıcı** eklendi.
- Eklenen silahlar, diğer zincirlerdeki aynı adlı silahların kopyasıdır (aynı model); eski zincirler bozulmadı.
- Yönetim panelinde silah açıklamasında yeni alan: **Evrim sonrası eşya (anahtar)**. Buradan her silahın dönüşeceği eşya değiştirilir, boş bırakılırsa son kademe olur.
- Evrim başarılı olunca ekranın ortasında dönen ışınlı, animasyonlu **BAŞARILI!** yazısı ve yeni eşyanın adı çıkar.
- Gerçek telefonda test edilmedi.

### 9.117 Yeni animasyonlar: bekleme duruşu, bulut, ışık halkası

- **Bekleme duruşu (herkeste):** Karakter dururken gövdesi dik, çene yukarıda, bacaklar hafif açık, silah kolu önde rahat durur; nefes alır ve yavaşça etrafa bakınır. Yürüme, vuruş ve büyüde kapanır, geçişler yumuşaktır.
- **Bulut Mührü (herkese bir kez hediye):** Kullanınca ayağının altında bulut belirir, karakter bulutun üstünde ayakta süzülür (hafif salınır, giderken arkada bulut izi). Bulutun üstünde saldırılır; at kadar hızlıdır. Depoya konmaz.
- **Işık Kanadı (herkese bir kez hediye):** Kanat yuvası boşsa otomatik takılır, doluysa çantaya girer. İki yanda ışıklı yarım kanatlar ve dönen kıvılcımlar (halka sonradan kaldırıldı).
- Gerçek telefonda test edilmedi.

### 9.118 +9 silah şimşek efekti

- +9 ve üstü silahlarda bıçak çevresinde çatırdayan mavi-beyaz şimşek ağları (Metin2 tarzı): her karede değişen kırık çizgiler ve parlak düğüm noktaları, mevcut parlama ve kıvılcımlara ek.
- Hata düzeltmesi: evrim zincirindeki silahlarda (Kristal Kılıç, Ayaz Hançeri, Kor Pala vb.) eşya "tier" değeri olmadığı için +9'da hiçbir parlama çıkmıyordu; artık artıya göre parlıyor.
- Gerçek telefonda test edilmedi.

### 9.119 Vücut şimşeği ve Işık Kanadı

- +9 ve üstü zırhta vücut çevresinde (kol, bacak, gövde) çatırdayan mavi-beyaz şimşekler.
- Işık Halkası'ndaki yuvarlak halka kaldırıldı; eşya artık **Işık Kanadı** (ışıklı yarım kanatlar ve kıvılcımlar).
- Işık Kanadı da diğer kanatlar gibi evrimleşir: Parlak (x1,3 güç, hafif büyür), Kadim (x1,7), Ölümsüz (x2,2); Kadim ve sonrasında etrafında kıvılcım yağar.
- Gerçek telefonda test edilmedi.

### 9.120 Karakter penceresinde tüm bonuslar

- Karakter penceresine eksik olan değerler eklendi: Ortalama hasar, Hasara dayanıklılık, Can yenileme, Eşya düşme şansı, Yang bonusu, Tecrübe bonusu (eşyalardaki efsunlardan gelen toplamlar).
- Gerçek telefonda test edilmedi.

### 9.121 Rock modeli taş olarak + haritalar güzelleştirildi

- Yüklenen Rock modeli `tools/rockglb.py` ile hafifletilip `client/models/props/rock1.glb` (499 üçgen) yapıldı; haritalardaki tüm taşlar artık bu modelle, tek çizimde (InstancedMesh) çiziliyor. Her taşın boyu, dönüşü ve rengi farklı.
- Yeni haritalık: taş öbekleri, çiçek tarlaları, parlayan mantarlar, kütükler, eğrelti otları (temalara göre dağıtıldı).
- Animasyon: ağaç/çam rüzgârda sallanır, kristal ve lav/havuz ışığı nabız gibi parlar.
- sw.js VERSION orza2-v11.
- Gerçek telefonda test edilmedi.

### 9.122 Haritalarda sadeleştirme

- Harita kenarındaki alçak duvar, duvar parçaları, çimen/eğrelti otları ve ne olduğu belirsiz küçük süsler (kuru çalı, kemik, kamış, sancak, diken, kütük, kar yığını) kaldırıldı.
- sw.js VERSION orza2-v12. Gerçek telefonda test edilmedi.

### 9.123 Daha gerçekçi haritalar (köy hariç)

- Ağaçlar: konik gövde, çok toplu taç, rastgele boy/eğim/renk tonu; çamlar 5 katlı ve değişken boyda.
- Tepeli haritalarda araziler %25 daha yüksek; zemin yükseğe göre açılıp vadide koyulaşıyor, dik yamaçlar kaya rengine dönüyor, geniş renk lekeleri var.
- Rock modeli: üstü/altı kapatıldı ve yuvarlak taş formuna yaklaştırıldı (önceden kemer gibi duruyordu); çift yüzlü çizim.
- sw.js VERSION orza2-v13. Gerçek telefonda test edilmedi.

### 9.124 Gerçekçi su

- Göl, nehir ve bataklık gölcükleri: koyu derin renk, yansıtıcı yüzey, akan dalga dokusu; göl ve gölcüklerde nilüfer yaprağı/çiçeği, çamurlu kıyı halkası.
- Taş modeli çıkıntıları yumuşatıldı. sw.js VERSION orza2-v14. Gerçek telefonda test edilmedi.

### 9.125 Savaş Meydanı (Kale Metin Meydanı) yeniden tasarlandı

- Karanlık kızıl gün batımı gökyüzü, yanık zemin, havada kor/kıvılcım parçacıkları.
- Yeni süsler: büyük taş ejder heykelleri (kanatlı, parlayan gözlü), savaşçı heykelleri, yıkık savaş arabaları (kırık tekerlek, oklar), alevli meşaleler ve kazanlar (titreyen alev), kral bayrakları (dalgalanan, altın ejder armalı), mistik enerji taşları (parlayan çekirdek + halka), mızrak/kalkan yığınları, yanık kraterler.
- Performans: ortak geometri/malzeme, tek paylaşılan alev sprite'ı, en fazla 9 gerçek ışık, kare dışı nesneler otomatik kırpılır; mobilde parçacık sayısı yarıya iner.
- sw.js VERSION orza2-v15. Gerçek telefonda test edilmedi.

### 9.126 Kostüm düzeltmeleri, köy sadeleştirme, Japon evleri

- Gölge Suikastçı Takımı: giysinin yetmediği bölgelerde karakterin kendi gövdesi kalıyor (yırtık/delik görünüm gitti). Forma: kollar deri tonlu kol tüpleriyle çiziliyor, böylece kollar her sınıfta görünüyor.
- Köy meydanındaki anıt panosu (portre ve levha) kaldırıldı; meydanda tek kardan adam kaldı.
- Evlere Japon dokunuşları: ahşap veranda (engawa) ve korkuluk, kapı perdesi (noren), saçak altında kâğıt fenerler (chochin).
- sw.js VERSION orza2-v16. Gerçek telefonda test edilmedi.

### 9.127 Yeni logo, epik müzikler, metin taşından çıkan ejder

- Giriş ekranına yeni ORZA II logosu (şeffaf, kırpılmış webp) kondu; telefon (dikey/yatay) ve bilgisayarda ölçeklenir, hafif kızıl parıltı animasyonu vardır. Paylaşım görseli (og:image) de yenilendi.
- Köy ve giriş müziği hariç tüm harita müzikleri yeniden bestelendi (tools/music/compose.py, tamamen özgün/telifsiz): orman (132 BPM), çöl (124, hicaz+ud), kar (104, koro), karanlık/ateş/kale (150, kıyasıya savaş): tempolu taiko, vurmalı yaylılar, bakır üflemeler, koro.
- Metin taşları: arada bir taşın içinden ışıyan ruh ejderi (boynuzlu baş, çırpan kanat, ışıklı gövde) çıkıp taşın etrafında spiral çizerek göğe yükselir. Sadece yakındaki taşlarda ve aynı anda taş başına bir ejder çalışır (hafif).
- sw.js VERSION orza2-v17. Gerçek telefonda test edilmedi.

### 9.128 Kar Leoparı Melezi (boss ve evcil hayvan)
- Verilen `Leopard_Hybrid_A2.Fbx` + doku zip'i GLB'ye çevrildi (`client/models/mobs/kar_leopari.glb`, 1.6 MB, tek parça, 1024 doku). FBX'in içinde gerçek animasyon yoktu (tek karelik poz); yürüyüş `quad` türüyle kodla canlandırılıyor.
- **Boss:** `Kar Leoparı Melezi` (lv 37) Kış Ovası boss listesine eklendi (3 kopya, `kb_leopar`).
- **Evcil hayvan:** `Kar Leoparı Yavrusu` (`pet_leopar`): saldırı +38, kritik +%4, kaçınma +%4, can +300; pet becerisi "Kar Çevikliği"; pet kutusundan düşer, premium mağazada 400.
- İki `.rar` dosyası açılamadığı için kullanılmadı.
- Gerçek telefonda test edilmedi.

### 9.129 Uzaylı Avcı (Alien4 boss)
- `.rar` paketleri sistemdeki libarchive ile açıldı (Mesh.fbx + 8 animasyon + 4K dokular). `tools/fbxskin.py` + `tools/fbxanim.py` ile derili GLB'ye çevrildi: `client/models/mobs/uzayli.glb` (1.3 MB, 1024 doku), gerçek klipler: Idle, Walk, Run, Atk, Beaten.
- **Boss:** `Uzaylı Avcı` (lv 88) Kadim Boss Vadisi'nde, 3 kopya (`lb_uzayli`).
- İkinci doku (Skin2) ve ölüm/geri yürüme klipleri henüz kullanılmıyor. Gerçek telefonda test edilmedi.

### 9.130 Avcı Raptor (binek)
- `Austroraptor_FBX.Fbx1.fbx` (dokuları içinde gömülü) GLB'ye çevrildi, Z-yukarı eksenden Y-yukarıya döndürülüp ortalandı: `client/models/mobs/raptor_binek.glb` (0.95 MB, 1024 doku).
- Yeni binek türü `raptor`: **Avcı Raptor Mührü** (`raptor_muhru`, nadirlik 4). Binince at hızında; üstünde saldırı ve beceri çalışır. Mührü Kadim Boss Vadisi bosslarından (Uzaylı Avcı, Sırtlan Reisi, Taş Golem) %5 düşer; GM'e bir kez verilir; depoya konmaz.
- Çok sayıda mührü varsa bineme düğmesi önce raptoru seçer.
- Gelen `.iMotion` animasyonlar (iClone) kullanılamadı ve gelen doku paketi antilop dokusuydu; yürüyüş `quad` türüyle kodla canlandırılıyor. Gerçek telefonda test edilmedi.

### 9.131 Yünlü Mamut, Albino Raptor, Büyücü Kulesi, Orman Hanı
- **Dev Yünlü Mamut** (boss, lv 39, Kış Ovası, 2 kopya): 1,2 milyon üçgenlik model `tools/glbstatic.py --cell` ile ~63 bin üçgene sadeleştirildi ve tek parçaya birleştirildi (`yunlu_mamut.glb`, 2,8 MB; parçalı modelde yürüyüş animasyonu yırtılıyordu). %8 Mastodont Mührü düşürür.
- **Albino Avcı Raptor** (boss, lv 86, Kadim Boss Vadisi, 3 kopya): raptor modelinin Albino dokulu hâli (`raptor_albino.glb`). %8 Avcı Raptor Mührü düşürür. Diğer 7 raptor dokusu henüz kullanılmıyor.
- **Büyücü Kulesi** (`buyucu_kulesi`, 11 m): Lanetli Harabeler, Kara Taht ve Şeytan temalarına 2-3 adet dikildi.
- **Orman Hanı** (`orman_hani`, 6,5 m, 1 adet): Çam Ormanı, Sisli Orman ve Kale Kasabası temalarında. Modelin dokuları FBX'in içinden çıkarıldı.
- Gelen `.blend` dosyası, `.rar` dokuları ve `.iMotion` animasyonlar kullanılmadı. Gerçek telefonda test edilmedi.

### 9.132 Yünlü Mamut bineği ve köydeki han
- Mamut Mührü artık **Dev Yünlü Mamut** modeline biniyor (mühür adı: Yünlü Mamut Mührü; simgesi de yeni model). Binici sırtın üstüne oturuyor; eyer yeri bilgisayarda kutuyla ayarlandı, telefonda kontrol edilmedi.
- **Orman Hanı** köye (doğu tarafı, depo ile doğu torii kapısı arasına) kondu.

### 9.133 Sitede bütün dönüşüm zincirleri
- `site.html` dönüşüm bölümü verideki (`shared/items.json`, `evolve`) gerçek zincirlerden yeniden kuruldu: 7 silah zinciri ve 7 eşya türünün (zırh, başlık, çizme, bilezik, küpe, kalkan, kolye) normal ve Efsanevi zincirleri, toplam 21 zincir, 125 eşya. Önceden eski ve eksik 9 zincir vardı.
- Resimler oyundaki gerçek 3D simgelerden çıkarıldı: `window.__itemIcon('anahtar')` (game.js) bir eşyanın simgesini dataURL verir; `window.__ICON_SIZE` ile boyut büyütülebilir (icons.js). Çıktılar `client/site/d_<anahtar>.webp`. Yeni zincir eklenince aynı yolla yeniden çıkarılır.
- Gerçek telefonda test edilmedi.

### 9.134 Köyde iki han, satıcılar hanların avlusunda
- Küçük evlerin çoğu kaldırıldı: dış halkada 10 yerine 2 ev, meydan çevresinde 5 yerine 2 ev, batıdaki Japon evi ve sepetleri.
- İki **Orman Hanı** doğu yolunun iki yanında karşılıklı duruyor (kuzeydeki kapısı güneye, güneydeki kuzeye bakar). Satıcılar hanların fenceli avlularında: kuzey handa İksirci, Silahçı, Zırhçı, Kostümcü; güney handa Seyis, Demirci, Depo, Kâhin. Işınlayıcı meydanda kaldı.
- Hanın içine girilmiyor (çatı oyuncunun görüşünü kapatacağı için); satıcılar avluda, çatının hemen önünde. Gerçek telefonda test edilmedi.

### 9.135 Binekte bacaklar eyerin iki yanında
- Binici artık ata oturur gibi oturuyor: uyluklar öne-aşağı inip dikey eksende dışa açılıyor (önceden ön eksende dönüyordu, uyluk öne baktığı için sadece kıvrılıyordu, bacaklar iki yana inmiyordu). Baldırlar aşağı sarkıyor.
- Açıklık her bineğe göre ayarlı (`spread`, models.js): at 0.45, savaş kaplanı 0.5, raptor 0.4, mamut 0.8 radyan. Bulutta ayakta durma aynen kaldı.
- Bilgisayarda oyuncu modeliyle görsel doğrulama yapılamadı (karakter modeli girişten önce yüklenmiyor); açılar elle hesaplandı. Telefonda kontrol edilmeli.

### 9.136 Binek bacakları kesin ayrıldı + kostümde yüz düzeltmesi
- Binekte uyluk ve baldır yönleri her karede mutlak hesaplanır (aimBone): iki bacak eyerin iki yanına açık iner, animasyon pozuna bağlı değildir. Başsız test: kalça-diz-ayak noktaları sol/sağda ayrık.
- Kostüm/zırh giyilirken baş/boyun kemiğine bağlı yaka ve kapüşon üçgenleri de atılır; yüzün önüne siyah yaka girmez.
- Gerçek telefonda denenmedi. sw.js orza2-v26.

### 9.137 Merkezdeki evler kalktı, hanlar meydana yaklaştı, binekte bacaklar daha açık
- Meydandaki iki küçük ev kaldırıldı; iki han (x=45) meydanın doğusunda karşılıklı durur, satıcılar avlularına taşındı. Kar kızı hanın yolundan çekildi.
- Binekte uyluk açıklığı 1.5 kat artırıldı (bir ayak sağda, biri solda).
- Taş/efsun/kutsama sürükle-bırak zaten var (9.1xx): envanterde parlayan eşyayı kuşandığın silah/zırh yuvasına sürükle.
- Gerçek telefonda denenmedi. sw.js orza2-v27.

### 9.138 Site dönüşümler: tekrarlı "Efsanevi" zincirler kaldırıldı
- Zırh, başlık, çizme, bilezik, küpe, kalkan ve kolye için ikinci (Efsanevi) zincir siteden çıkarıldı; her eşya türü tek zincir. sw.js orza2-v28.

### 9.139 Slavica Köyü (test haritası)
- Yeni harita "Slavica Köyü (Test)" (id 25, Sv.1, yaratıksız): kullanıcının Slavica FBX seti, 32x32 palet dokusuyla. Modüller (temel, yan duvar, ön duvar, tavan, çatı) birleştirilip tek parça kütük kulübe yapıldı (tools/ dışında /tmp/asm.py ile; çıktılar client/models/props/slv_*.glb).
- Meydan: sahne, bankalar, masa, tabela, NPC'ler; çevrede 4 kulübe, kule, ağıl, hela, ağaç, çalı, kaya. Güvenli, yaratık doğmaz; batı kapısı 1. köye döner.
- tools/fbxskin.py: --texmap "*=dosya" ile tüm malzemelere aynı doku verilebilir.
- Gerçek telefonda denenmedi. sw.js orza2-v29.

### 9.140 Slavica Köyü'ne iki yeni karakter
- Uçurum İmparatoriçesi (`slv_imparatorice`) ve Cehennem Ejder İblisi (`slv_iblis`, kanatlı) 1024 dokuyla çevrilip Slavica Köyü meydanına konuldu.
- Idle animasyonu iskelet bağlama uyuşmazlığı yüzünden bozuk çıktığı için ikisi de duruş pozunda hareketsiz (derisiz GLB). Hareket için ayrı yürüyüş/idle dosyaları gerekir.
- Gerçek telefonda denenmedi. sw.js orza2-v30.

### 9.141 Yeni Kam ve Ejder Fatihi modelleri
- **Kam (Büyücü / saman):** Uçurum İmparatoriçesi. **Ejder Fatihi (okcu):** Cehennem Ejder İblisi (kanatları yarı boyuta küçültüldü, kendi silahı çıkarıldı).
- Modellerin kendi iskeleti (3ds Max Biped) kullanıldı: `tools/fbxskin.py --meshworld --roty -90` ile derili GLB, kemikler mixamo adlarına çevrilir (`Bip01-L-Thigh` gibi tireli adlar eklendi), Soldier hareketleri `retarget.js` ile aktarılır. Üç kalite: chars_hq 2048, chars 1024, chars_lq 512 doku (1.2-3 MB; eskiler 7-14 MB'dı).
- Yeni gövdelere göre zırh kalıbı üretilemedi (`wornglb.py` hata verdi): bu iki sınıfta zırh/kostüm eşyaları şimdilik görünmez, karakterin kendi zırhı görünür.
- Bilinen: Ejder Fatihi'nin sol kolundaki ejder başı efekti eski modele göre ayarlıydı; konumu kayabilir. Gerçek telefonda denenmedi. sw.js orza2-v31.

### 9.142 İmparatoriçe ve İblis ayrı karakter olarak
- Karakter seçiminde iki yeni seçenek: **Uçurum İmparatoriçesi** (Büyücü oynanışı) ve **Cehennem Ejder İblisi** (Ejder Fatihi oynanışı). Orijinal Büyücü ve Ejder Fatihi modelleri geri getirildi, ikisi de seçilebilir.
- Yeni sınıf değil, görünüm: `shared/classes.json` içinde `base` alanı (saman/okcu). DB'de `characters.skin` sütunu (`db/schema.sql`), `server/characters.js` oluştururken `class=base`, `skin=seçilen` yazar; `world.js` `look.skin` ile diğer oyunculara gönderir; `game.js` `CHAR_MODELS` içinde `imparatorice` / `iblis` modeli seçer.
- Bu iki görünümde zırh/kostüm kalıbı yok (karakterin kendi zırhı görünür). Gerçek telefonda denenmedi. sw.js orza2-v33. Sınıf listesi (classes.json) artık önbellekten değil her açılışta taze çekilir.

### 9.143 Uçurum İmparatoriçesi becerileri, eski sınıflar kapandı
- **Lanetli, Büyücü ve (orijinal) Ejder Fatihi** yeni karakter oluşturmada artık seçilemez (`retired`); mevcut karakterler çalışmaya devam eder. İblis görünümü Ejder Fatihi oynanışıyla devam eder.
- **Uçurum İmparatoriçesi** kendi 4 becerisini kullanır (Metin2 eski Suikastçı havası; kızıl-siyah-mor-gümüş): **Suikastçı Darbe** (hedefe ışınlanıp çift bıçakla X kesik, her zaman kritik), **Gölge Klonu** (iki karanlık kopya, üç açıdan saldırı, sonda dağılır), **Kanlı Hilal** (önüne büyük kızıl hilal dalgası), **Sonsuz Kesiş** (hedefin etrafında dönerek art arda kesiş, sonda büyük kızıl patlama).
- Sunucu: `rules.skillsOf` önce `p.skin` becerilerine bakar; hasar, menzil, bekleme ve hedef mevcut `zone.useSkill` (`blink`/`single`/`front`) üzerinden çalışır; `welcome` olayı `skin` gönderir. Efektler `skillFx` ile herkese gider. Her beceriye ayrı ses (`audio.js bladeSound`), hareket (`MOVES`), simge ve efekt (`fx.js i_*`).
- Efektler masaüstü tarayıcıda yüklenerek denendi, hata yok. Gerçek telefonda ve sunucuyla denenmedi. sw.js orza2-v34.

### 9.144 Köye iki katlı ev
- Yeni model `models/props/koy_evi.glb` (taş duvarlı, balkonlu, kiremit çatılı iki katlı ev; 4 doku 512px, ~0.8 MB). Büyük köylerde dış halkadaki iki küçük kutu ev bunun yerine geçti (`buildOuterVillage`, `def.noHouse` ile eski evler geri alınabilir). Kapı yönü meydana bakacak şekilde ayarlıdır; hangi yüzün ön olduğu görselden tahmin edildi.
- `tools/fbx2glb.py`: malzemeye bağlı Texture düğümünün dosya adını da okur (Blender "base_color_texture" dışa aktarımı).
- Çarpışma yarıçapı 0.5×yükseklik. Gerçek telefonda denenmedi. sw.js orza2-v35.

### 9.145 Ejder Kesiği ve Ejder Meteoru yakın kılıç darbesi
- Ejder Fatihi/Cehennem Ejder İblisi'nin **Ejder Kesiği** ve **Ejder Meteoru** becerileri artık okçu/büyü pozu (`cast: 'raise'`, öne eğilme) kullanmaz; karakter başı düz bakarak yakından kılıç savurur (`MOVES` içinde `combos`).
- Kesik: üç hızlı çapraz kılıç darbesi + son darbede alevli ejder hilali. Meteor: havaya sıçrayıp kılıçla yere iner, çevreye yakın meteorlar yağar, inişte büyük patlama.
- Efektler masaüstü tarayıcıda hata vermeden çalıştı; gerçek telefonda denenmedi. sw.js orza2-v36.

### 9.146 Silah parlaması: +4'ten +9'a kademeli, sınıf renkli
- Mevcut aura sistemi (`look.up.weapon` herkese gider, `setupAuras`/`updateAuras`) yenilendi; efekt silahın bone/yuva bağına bağlı kalır, silah +9'dan düşerse veya yükselirse giyim yenilenince seviye yeniden kurulur.
- **Kademeler:** +0–+3 yok (yalnız yüksek kademeli silahın kendi hafif auraı) · +4/+5 hafif renkli parıltı · +6/+7 iki renk arasında akan, dalgalanan ışık · +8 güçlü ışık, yukarı yükselen parçacıklar ve bıçak ortasında yoğun ışık (hale) · +9 klasik parlama: tüm yüzeyde parlayan kabuk, çatırdayan şimşekler, yükselen parçacıklar, bıçak boyunca yükselen iki dönen enerji halkası, ortada nefes alır gibi artıp azalan ışık.
- **Renkler** (`WPAL`): normal mavi-beyaz; Şövalye kırmızı-altın; Lanetli mor-siyah; Suikastçı yeşil-beyaz; Büyücü altın-mavi; Ejder Fatihi/İblis turuncu-altın; Solgun Elf mor-gümüş.
- Hafif tutuldu: ek ışık kaynağı yok, silah başına bir sprite + iki ince halka + 6 çizgi; yalnız yakındaki (45 m) oyuncularda güncellenir. Masaüstü tarayıcıda Suikastçı +9, Şövalye +9 görüntülendi; telefonda ve FPS olarak ölçülmedi.

### 9.147 Yılan Hançeri, Işık Kılıcı, Muhafız ve Altın Kalkan (dönüşüm zincirleri)
- **Yılan Hançeri** (Sv. 99, saldırı 430): Suikastçı/Elf hançer zincirinin sonu (Ayaz Hançeri → … → Gece Taşı Kılıcı → Yılan Hançeri). **Işık Kılıcı** (Sv. 99, saldırı 440): Gümüş Kılıç zincirinin sonu.
- **Muhafız Kalkan** ve **Altın Kalkan**: kalkan zincirinin sonuna eklendi (… Ejder Kalkan → Muhafız Kalkan → Altın Kalkan), normal ve Efsanevi (_L) zincir.
- Sitede (`site.html` Dönüşümler) üç zincir güncellendi, simgeler oyundaki 3D simgelerden çıkarıldı.
- Araçlar: `tools/fbx2glb.py` (`TEXMAP` ile elle doku eşleme), `tools/glborient.py` (modeli dikleştirip normalleştirir). Hançerin V-Ray dokusu neredeyse siyah olduğundan çelik rengi için yansıma dokusu kullanıldı.

### 9.148 Köye yapılar
- **Mavi kubbeli köşk** (kuzey-batı, içinden yürünebilir) ve **iki Mısır sütunu** (kuzey yolunun iki yanı). `tools/objmtl2glb.py` çok malzemeli OBJ'yi GLB yapar. Köşk 38 bin, sütun 17 bin üçgen; telefonda kasma olursa söyle, sadeleştiririz.
- sw.js orza2-v37. Hiçbiri gerçek telefonda denenmedi.

### 9.149 Yeni silahlar ve efekt paketi (kılıç izi, Qi hilali, VFX meshleri)
- **5 yeni silah** zincir sonlarına eklendi (modeller 0.1–0.7 MB; Blender çıktıları küçültülüp dikleştirildi): **Buz Katana** (Sv. 100, Suikastçı/Elf hançer zincirinin sonu, Yılan Hançeri'nden sonra) · **Kan Büyük Kılıcı** (Sv. 100, Şövalye/Lanetli/Elf zincirinin sonu) · **Kızıl Çift Uçlu Hançer** (Sv. 96, 6. zincirin sonu) · **Kanatlı Mızrak** (Sv. 97) ve **Çelik Kılıç** (Sv. 100) (7. zincirin sonu). Dönüşümler sitede güncellendi, simgeler eklendi.
- Paketteki aura mesh'leri (buz sisi, kan damlaları) çıkarıldı; parlama zaten +9 aura sisteminden gelir. 484 bin üçgenlik "highpoly" kılıç mobilde kullanılamaz, aynı kılıcın lowpoly'si alındı.
- **Kılıç izi** (`client/js/weapon-trail.js`, Tyrbo, CC0): saldırı ve beceri hareketi sırasında silahın ucunda ışık şeridi; sınıf renginde, +5/+8'de daha parlak; yalnız 40 birim içindeki oyuncularda, yay/asa/binekte yok.
- **Qi hilali** (SFX Brew sprite sheet, 12 kare): her kritik vuruşta ve iki vuruştan birinde; becerilerde hedeflerde. Kritikte yıldız parlaması ve dikey çizgi. **combat VFX meshleri** (`models/fx/combat_vfx.glb`): önde menzilli beceri = ileri fırlayan SlashArc; alan becerisi = ShockwaveRing (+ güçlüyse SpikeBurst); destek becerisi = EnergySpiral. Ses: 3 Qi sesi (kritik vuruş ve beceri katmanı).
- Düşük kalitede (FPS düşünce) bu ek efektler otomatik kapanır. `tools/fbx2glb.py` normal/UV indeksi hatası düzeltildi; `tools/glbmerge.py` ve `tools/glbdrop.py` eklendi.
- Hata düzeltmesi: +4..+9 silah parlamasındaki "kabuk" (`shellMats`) kopya nesneye yazılmadığı için hiç eklenmiyordu; düzeltildi.
- Masaüstü tarayıcıda denendi, hata yok. Gerçek telefonda ve sunucuyla denenmedi. sw.js orza2-v38.

### 9.150 Zırh karakterde görünmez
- Zırh takılınca karakterin üstünde artık görünmez (yalnız güç verir, miğfer ve kalkan gibi). Kostüm giyilirse o görünür, yoksa karakterin kendi kıyafeti kalır. `applyLook` içinde `wornOf(a)` kaldırıldı. Telefonda denenmedi. sw.js orza2-v39.

### 9.151 Metin taşına vurunca ejder kükremesi
- Metin taşına vurunca (taş başına 3 sn'de bir) içinden parçacıktan bir ejder kafası yükselir, oyuncuya doğru alev püskürtür, yer sarsılır ve sentezlenmiş derin kükreme sesi çalar (`audio.dragonRoar`, `fx.stoneDragon`). Ek model/ses dosyası yok. Denenmedi (telefonda ve tarayıcıda görülmedi). sw.js orza2-v40.

### 9.152 Kızıl Çift Uçlu Hançer hançer zincirine taşındı
- Kılıç zincirinden çıkarıldı; Suikastçı/Elf hançer zincirinde Yılan Hançeri'nden sonra (Sv. 100, 445) ve Buz Katana'dan önce. Sitedeki zincir de güncellendi. Metin taşındaki ejder kafası/ateş zaten yalnız vurunca çıkar (9.151).

### 9.153 Kızıl Çift Uçlu Hançer iki elde
- Bu hançer takılınca karakterin sağ eline ek olarak sol eline de aynısı verilir (`calib.swordL`, `p.wMeshL`). Sol hançer yalnız görseldir; parlama ve kılıç izi sağdakinde kalır. Elde duruşu denenmedi, kayık çıkarsa söyle. sw.js orza2-v41.

### 9.154 Kostümler görünmez, zırh parlamaz
- Takılı kostüm artık karakterde görünmez (taban "Kırmızı Forma" kalır), kostüm dükkândan da kalktı; envanterdeki eşyalar silinmedi. Zırh aurası/+9 şimşeği kapatıldı: yalnız silahlar parlar. Denenmedi. sw.js orza2-v42.

### 9.155 Masaüstü uygulaması (Windows/Mac/Linux)
- `desktop/` Electron kabuğu (oyun sunucudan yüklenir, tam ekran, F11) + `.github/workflows/desktop.yml`: GitHub > Actions > Masaustu > Run workflow; Windows `.exe` (kurulumsuz), Mac `.dmg`, Linux `.AppImage` Releases'a (desktop-N) konur. Workflow denenmedi (bu ortamda GitHub Actions yok); Mac sürümü imzasız, açarken izin ister. Android için mevcut `mobile/` akışı kullanılır.

### 9.156 Google Play için imzalı AAB akışı
- `.github/workflows/play.yml` ("Play AAB"): `bundleRelease` ile `.aab` üretir, `versionCode` her derlemede `run_number` olur, keystore ile `jarsigner` imzalar. Gerekli gizli anahtarlar: `KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`. Keystore üretimi: `keytool -genkeypair -v -keystore release.keystore -alias orza2 -keyalg RSA -keysize 2048 -validity 10000` sonra `base64 -w0 release.keystore` çıktısı KEYSTORE_BASE64'e. Keystore'u yedekle (kaybedilirse güncelleme yüklenemez). Alan adı + HTTPS gerekir. Denenmedi.

### 9.157 Giriş ekranı masaüstünde keskin
- Giriş ekranı tek bir 1672x941 resimdi; 1080p'de 1.15, 4K'da 2.3 kat büyütülüp bulanıyordu. 1200 px ve üzeri geniş ekranlarda artık 2 kat büyük `orza2_login_2x.webp` (3344x1882, 1.5 MB) kullanılır: Lanczos büyütme + yalnız parlaklıkta keskinleştirme + ince tane. Telefonda eski küçük resim kalır (veri tasarrufu).
- Masaüstünde ekranın sağında ve altında beliren kaydırma çubukları kaldırıldı (`#authScreen { overflow: hidden }`); sürüm yazısı okunur yapıldı.
- Sınır: resim gerçekte 4K çözünürlükte çizilmediği için yeni ayrıntı eklenmez, yalnızca keskin ve temiz görünür. Gerçek 4K için 3840x2160 bir sanat dosyası verilirse yerine konur. Masaüstü Chrome'da denendi, gerçek telefonda ve 4K monitörde denenmedi. sw.js orza2-v43.

### 9.158 Karakterler kendi normal kıyafetinde
- 9.154'te herkese sabit giydirilen "Kırmızı Forma" kaldırıldı (`cosWorn = null` in `applyLook`): zırh ve kostüm görünmez, her karakter kendi modelinin kıyafetiyle görünür. Giriş ve karakter seçim ekranı da aynı `applyLook`'u kullanır. Kod kontrolünden geçti (`node --check`); karakterlerin görünüşü gerçek telefonda denenmedi. sw.js orza2-v44.

### 9.159 Giriş ekranı bilgisayarda kırpılmaz
- Giriş sanatı 16:9; 16:10 gibi daha dar ekranlarda iki yandan kırpılıp "Efsane Yeniden Doğuyor" ve sürüm yazısı kesiliyordu, ultra geniş ekranda alt-üst kesiliyordu. Bilgisayar boyutlu ekranlarda (en az 900x560) sanat artık tam sığar (`--sw: min(100cqw, 177.78cqh)`), kalan boşluk bulanık sanatla dolar. Telefonda eski doldurma düzeni kalır. `min-height:0` ile sanatın uzayıp bozulması engellendi.
- Denenen boyutlar: 1920x1200, 3440x1440, 390x844 (masaüstü Chrome, ekran görüntüsü). Gerçek monitörde denenmedi. Yeni resim üretilmedi, mevcut sanat kullanıldı. sw.js orza2-v45.

### 9.160 İndirme sayfası (/indir)
- `https://orza.com/indir`: GitHub hesabı gerekmeden en son Windows `.exe`, Mac `.dmg`, Linux `.AppImage` ve Android `.apk` dosyalarını indirme düğmeleriyle gösterir (depo herkese açık olduğu için GitHub'ın herkese açık sürüm listesinden okunur; hiç sürüm yoksa "Henüz yayınlanmış sürüm yok" yazar). İnternet kafede yalnız bu adres yeter. Sunucu route'u `server/index.js`, sayfa `client/indir.html`. Tarayıcıda gerçek sürümle denenmedi (henüz masaüstü sürümü üretilmedi).

### 9.161 Taş Ocağı haritası ve Kazma
- **Taş Ocağı** (harita 26, Sv. 1+): köydeki ışınlayıcıdan gidilir; haritada ayrıca bir ışınlayıcı vardır. Yaratık yok; 22 sıradan taş (rünsüz, ışıksız, küçük kaya). Taş kırılınca 8 sn sonra yenisi çıkar.
- **Kazma** (`kazma`): oyuna girerken envanterinde yoksa herkese verilir (satsa/atsa bile bir sonraki girişte yeniden gelir). Taş Ocağı'nda herkesin elinde kazma görünür (silahın yerine, yalnız görüntü; gerçek silah ve +artı değişmez). Taşa **normal saldırı düğmesiyle** vurulur, silahla vurmaktan farkı yok. Kazma envanterde olmalı.
- Her vuruş taşın canının 1/5'ini alır: 5 vuruşta kırılır. Her taştan **tam %15** Taş Cilası düşer (4000 kırışlık denemede %15,3). Beceriler normal taşa vurmaz; metin görevi ve tecrübe saymaz. Metin taşından %30 cila düşmesi aynen sürer.
- `server/game/zone.js` (taş türü `tas`), `world.js` (hediye, görünüm, ışınlanma), `tools/gen_data.py` (harita ve eşya), `client/js/game.js` (kaya, kazma modeli, vuruş ve kırılma). Kazma modeli kodla çizildi; ejder kükremesi ve kılıç izi kazmada yok. Taş ve elde kazma görünüşü gerçek oyunda ve telefonda denenmedi; sunucu mantığı ve kazma modeli ayrı ayrı denendi. sw.js orza2-v46.

### 9.162 İlk açılışta oyun dosyalarını indirme ekranı
- Uygulama/site ilk açıldığında oyunun model, ses ve resim dosyaları (telefonda ≈283 MB; harita parçaları ve yalnız uygun kalite karakter modelleri dahil değil/süzülür) tek seferde indirilebilir. Sunucu `/assets.json` ile dosya listesini verir (`server/assets.js`), `client/js/predl.js` eksik dosyaları sayfa üzerinden çeker, servis çalışanı (sw.js) önbelleğe yazar. Aynı anda 4 dosya, her dosya 3 deneme; yarıda kalırsa kalan eksikler tekrar açılışta sürer.
- Eksik 8 MB'dan büyükse "İndir / Sonra" ekranı çıkar; "Sonra" 3 gün sormaz. Mobil veride uyarır. Ayarlar'da "⬇ Oyun dosyalarını indir" düğmesi elle açar. Önbellek için https ve servis çalışanı şarttır (http IP adresinde çalışmaz). İlerleme çubuğu ham dosya boyutunu sayar (aktarım sıkıştırılır).
- Test: masaüstü Chrome (başsız) ile ekran açıldı, indirme ve ilerleme çubuğu çalıştı, yeniden açılışta kaldığı yerden devam etti. Sandbox hızı yüzünden 283 MB'ın tamamı bitirilip "Hazır!" aşaması izlenemedi; gerçek telefonda denenmedi. sw.js orza2-v47.

### 9.163 Masaüstü giriş ekranı: yeni ORZA II sanatı ve sağ giriş paneli
- Gönderilen görsel **hiç değiştirilmeden** (1672x941, kayıpsız WebP, piksel piksel aynı) `client/img/orza2_login_pc.webp` olarak eklendi; yeniden çizim, yapay zekâ veya keskinleştirme yok. Masaüstünde (en az 900x560) 16:9 oranıyla tam sığar, kırpılmaz, esnemez; kalan boşluk aynı sanatın bulanık hâliyle dolar. Büyük monitörde tarayıcı resmi büyütür (görselin kendi çözünürlüğü 1672 genişlik; daha net olması için daha büyük orijinal gerekir).
- Sağda koyu, altın çerçeveli cam panel: Kullanıcı adı, Şifre, Sunucu seçimi (satıra tıklayınca mevcut sunucu penceresi açılır, durum canlı), Beni hatırla, Şifremi unuttum, kırmızı **OYUNA BAŞLA** düğmesi, Haberler, Çıkış, Kayıt ol (kayıtta şifre tekrarı ve "HESAP OLUŞTUR"). Panel boyutu ekranla ölçeklenir.
- Giriş ve oyun başlatma kodu (main.js, aynı form ve aynı düğme kimlikleri) değişmedi; yalnız `client/index.html`'e masaüstüne özel başlık ve sunucu satırı, `loginfx.js`'e seçili sunucuyu satıra yazan küçük işlev eklendi. Telefon ve küçük ekran düzeni aynen kaldı (390x844 ekran görüntüsüyle karşılaştırıldı).
- Denenen: 1920x1080, 1920x1200, 1280x720, 1000x600, 3440x1440 (başsız masaüstü Chrome, ekran görüntüsü) ve kayıt kipi. Gerçek giriş yapmak (sunucuya bağlanmak) ve gerçek monitör denenmedi. sw.js orza2-v48.

### 9.164 Uygulama simgesi: ORZA II logosu
- `client/icons/` altındaki tüm simgeler (192, 512, maskeli 512, apple-touch, favicon) koyu kırmızı zemin üstüne ORZA II logosuyla yeniden üretildi (eski simge ejderha "O" yakın çekimiydi). Android APK/AAB iş akışları simgeyi `icon-512.png`'den ürettiği için bir sonraki APK/AAB yapımında logolu simge çıkar. Kurulu PWA simgesi tarayıcıya göre geç güncellenebilir (kaldırıp yeniden eklemek gerekebilir). Telefonda ana ekranda görünüşü denenmedi. sw.js orza2-v49.

### 9.165 Yeni hançer ve kılıç: dönüşüm zincirlerinin sonuna
- **Dikenli Gölge Hançeri** (Sv. 100, saldırı 485): `Dagger_low.FBX` modeli. **Sadece Suikastçı ve Solgun Elf Suikastçısı** kullanır (diğer sınıflar giyemez: "senin sınıfına uygun değil"). Hançer zincirinin son basamağı: Ayaz Hançeri → … → Kızıl Çift Uçlu Hançer → Buz Katana → **Dikenli Gölge Hançeri**. Sitede hançer zinciri artık "HANÇER ZİNCİRİ · SADECE SUİKASTÇI" diye ayrı bir bölümde (kılıç zincirleri 1-6 yeniden numaralandı).
- **Yeşim Pala** (Sv. 100, saldırı 475): `sword......obj` (düşük poligon) + `texture_sword138` renk, metal ve pürüzlülük dokuları. Gümüş Kılıç zincirinin sonu (… → Işık Kılıcı → **Yeşim Pala**), bütün sınıflar kullanır. Zincirin ikinci modeli olan zemin düzlemleri OBJ'den atıldı.
- Hançerin dokusu sadece AO (gölge) geldiği için renk dokusu yok: çelik grisi boyandı (istersen renk dokusunu gönder). Modeller `tools/weapon2glb.py` ile dik, uç yukarı, küçük GLB'ye çevrildi (132 KB ve 188 KB). `sword_hp.fbx` (10 MB yüksek poligon), `.blend`, `.painter_lock` ve `.myt` dosyaları oyunda kullanılmadı.
- Denenen: 3D önizleme ve simge (masaüstü Chrome, başsız), veri doğrulaması (yalnız iki yeni eşya + iki `evolve` bağlantısı değişti). Elde nasıl durduğu (tutuş yeri, boy) ve telefonda gerçek oyunda denenmedi; tutuşu `client/js/entities/models.js` içindeki `grip`/`len` ile ayarlanır. sw.js orza2-v50.

### 9.166 Mor Orkide Hançeri ve sitenin yenilenen görselleri
- **Mor Orkide Hançeri** (Sv. 100, saldırı 505): `dagger.fbx` + `textures_3.zip` (altın/siyah metal, mücevher, süs, kumaş dokuları, 5 malzeme). Hançer zincirinin yeni sonu: … → Buz Katana → Dikenli Gölge Hançeri → **Mor Orkide Hançeri**. Yalnız Suikastçı ve Solgun Elf Suikastçısı. 90 bin üçgen 24 bine indirilip 1,1 MB GLB yapıldı (`tools/dagger_pbr2glb.py`, `CELL=0.004`); normal haritaları dahil edilmedi.
- **Site:** logo (menü, ana başlık, alt bilgi, paylaşım resmi) artık ORZA II logosu. Hançer zinciri bölümü 10 kademe. Sınıf resimleri, ana sayfa karakter şeridi ve "Yeni Nesil Karakterler" görseli oyundaki gerçek karakter modellerinden yeniden alındı (kendi kıyafetleri, sınıfa uygun silah). Özellik görselleri: Metin Taşları (gerçek taş modelleri), Dev Boss'lar (Kadim Taş Golem), Boss 2 (Kadim Lav Ejderi) ve Evrim (hançer zinciri kolajı) yenilendi.
- Yenilenmeyenler: Balık tutma ve Demirci görselleri (oyun içi ekran görüntüsü gerektiriyor; sunucu olmadan alınamadı) eskisi gibi duruyor. Görseller bilgisayarda başsız Chrome ile üretildi; Kam ve Ejder Fatihi modelleri oyundaki hâliyle (dokuları sade) görünür. Telefonda denenmedi. sw.js orza2-v51.

### 9.167 Mobil uygulama "Sunucuya bağlanılamadı" hatası
- Android APK iş akışının varsayılan sunucu adresi eski `http://156.233.34.211:3100/` idi; alan adı ve https kurulduktan sonra bu adres uygulamada açılmıyordu. Varsayılan artık `https://orza2.com/oyun?app=1` (android.yml ve play.yml). Bağlantı hata sayfası ORZA II adını taşır ve "TEKRAR DENE" düğmesi var. APK'yı yeniden üretmek gerekir (eski APK içine eski adres gömülü). Gerçek telefonda denenmedi.

### 9.168 Metin taşından ejderha kafası + Ejder Çukuru boss'ları
- **Metin taşı:** taşa vurulunca (3 sn'de bir) tepesinden gerçek 3D ejderha kafası (`client/models/mobs/ejder_kafa.glb`, kullanıcının rar'daki boynuzlu baş modeli, dokulu) boynuyla yükselir, vuran oyuncuya döner, ağzından üç kez alev püskürtür (`fx.stoneBreath`) ve geri çekilir. Kafa yüklenemezse eski parçacık ejderi (`fx.stoneDragon`) çalışır. Kod: `game.js` içinde `stoneHeadShow` / `updateStoneHead`.
- **Yeni boss'lar (Ejder Çukuru, Sv. 95+):** Lanetli Metin Harabesi'nin sağ kenarındaki geçitten (`Ejder Çukuru`) girilir. İki boss: **Cehennem Ejderi** (`demon_ejder`, iskeletli, 10 animasyon; daha önce kullanılmayan model) ve **Karanlık Kraliçe Ejderi** (`cadi_ejder.glb`, kullanıcının Maleficent FBX'i; dik duran heykel, ağzından yeşil alev). Yeniden doğma 15 dk; Gölge Ejder ile aynı düşüş/iksir tablosu.
- Karanlık Kraliçe Ejderi'nin FBX'inde doku dosyaları yoktu: gövde, boynuz, diş, dil ve kanatlar parça başına düz renkle boyandı. Dokular gelirse `tools/dragon2glb.py --tex <klasör>` ile yeniden üretilir.
- `tools/dragon2glb.py`: çok parçalı (iskeletli/iskeletsiz) FBX'i tek GLB'ye çevirir; iskeletli parçalarda bağlama matrisini kullanır, parça adına göre renk (`--parts`), zemin (`--groundy`) ve boy (`--height`) ayarlanır.
- Verileri yenilemek: `python3 tools/gen_data.py`. İstemci önbelleği `orza2-v52`.

### 9.169 Metin taşı yok olunca ateşten ejderha efekti
- Bir Metin taşı yok edilince (`stoneDown` olayı, her taş için yalnızca bir kez) önce taşta ~1 sn lav çatlakları parlar ve taş titrer; sonra taş patlar ve içinden **ateşten, yarı saydam dev ejderha kafası** yükselir: gözleri parlar, ağzında enerji birikir (dışarıdan ağza çekilen kıvılcımlar), iki kez hacimli alev püskürtür (kıvılcım, köz, duman). Kafa havada kalır, sonra ateş zerrelerine dönüşüp kaybolur; zeminde kızıl patlama ve büyülü enerji halkası çıkar (toplam ~5,5 sn).
- Kod: `client/js/stonedeath.js` (`startStoneDeath`), `fx.js` içinde `stoneBreath(.., pow)`, `stoneDeathBurst`, `LOW`. Kafa geometrisi `ejder_kafa.glb`'den gelir (ek model yok); yüzey ışıldayan ateş gölgelendiricisidir. Gövde: sprite zinciri (mobilde 11, bilgisayarda 16). Mobilde parçacıklar ~%40 azalır, ek ışık kaynağı eklenmez.
- Taş Ocağı taşları ve Kabak Metini eski kırılma efektini kullanır; ejderha kafası yüklenmemişse de eski efekt çalışır (taş sistemi bozulmaz).
- İstemci önbelleği `orza2-v53`.

### 9.170 Kazma, Ahtapot Kalkan, Reçine Taşı, gerçekçi metin ejderi
- Kazma: Taş Ocağı'nda taşa vurmak için envanterde kazma aramaz artık (envanter dolu olsa da vurulur); elde görünen kazma %25 büyütüldü.
- Ahtapot Kalkanı (`ahtapot_kalkan`, + Efsanevi): kalkan zincirinin en sonuna eklendi (… Altın Kalkan → Ahtapot Kalkanı). Model: `tools/ahtapot_kalkan.py` ile düzeltilmiş GLB.
- Taş Cilası (taş yükseltme malzemesi) artık kullanıcının ResinStone modeliyle görünür (`recin_tasi.glb`).
- Metin taşı ejderi: pullu koyu gövde + lav damarları, taşın çevresinde kıvrılan pullu gövde, havada süzülen kaya parçaları, dönen rün halkaları, daha güçlü hacimli alev. Kod: `client/js/stonedeath.js`.
- Köy ağaçları: haritanın içine gömülü olduğu için değiştirilmedi (yüklenen dosyalarda ağaç yok; Noel çelengi ve sütun başlığı kullanılmadı).
- İstemci önbelleği `orza2-v54`. Gerçek telefonda denenmedi.

### 9.171 Taş Ocağı taşları zorlaştı, metine vurunca ejder çıkmaz
- Taş Ocağı taşı vuruş başına 5 can alır (20 vuruşta kırılır).
- Metin taşına vurunca çıkan ejder kafası ve kükreme kaldırıldı; yalnızca taş yok olurken çıkan ateşten ejderha kaldı.
- İstemci önbelleği `orza2-v55`.

### 9.172 Kazma baş üstünden indirme, çöl evleri
- Kazma takılıyken vuruş klibi yerine baş üstünden gövdeyle indirilen vuruş oynar (`applySwing`).
- Çöl köyündeki kerpiç evler (prosedürel) kaldırıldı; yerine kullanıcının `koy_evi` modeli konuldu.
- İstemci önbelleği `orza2-v56`.

### 9.173 Renksiz heykeller, beyaz ruh ejderi, pagoda
- Dokusuz/renksiz çağırıcı heykelleri ve dikilitaşları (`s_*`) ile Slavica'nın iki heykeli tüm haritalardan kaldırıldı (`modelProp`).
- Metin taşlarının üstünde belirip kaybolan beyaz ruh ejderi kaldırıldı.
- Köydeki benim yaptığım kırmızı pagoda (`buildShrine`) yerine kullanıcının büyücü kulesi (`buyucu_kulesi`) konuldu.
- İstemci önbelleği `orza2-v57`.

### 9.174 Mistik Kristal Asa
- Şaman asa zincirinin sonuna (Ayaz Üçlü Mızrak Asası'ndan sonra) `mistik_asa` eklendi (Sv.100, saldırı 480). Model: kullanıcının rod.fbx dosyası, `tools/dragon2glb.py` + `tools/glbslim.py` ile ~31 bin üçgene indirildi.
- Wand.fbx (ince, turkuaz kristalli asa) dönüştürüldü ama henüz oyuna eklenmedi.
- İstemci önbelleği `orza2-v58`.

### 9.175 Asa zinciri, silinen silahlar, çift elde hançer
- Asalar yalnızca Uçurum İmparatoriçesi görünümünde (`skin: imparatorice`) kuşanılır; başlangıç seti diğer Büyücülere kılıç verir.
- Asa zinciri: Kök → Ayaz Üçlü Mızrak → Ejder Buz → Zümrüt Küre → Magma → Buzlu Kristal Asa (yeni, Wand.fbx) → Mistik Kristal Asa. Efsane Maymun Asası silindi.
- Silindi: Magma Kılıcı, Ayaz Gürzü, Buz Baltası, Magma Gürzü, Magma Büyük Kılıcı, Çelik Kılıç, Ayaz Hançeri. Oyuncuların eskileri `OLD_KEYS` ile zincirdeki komşusuna çevrilir.
- Adında "Hançer" geçen tüm silahlar çift elde görünür.
- Ayakkabılarda evrim/dönüşüm yok.
- İstemci önbelleği `orza2-v59`.

### 9.176 Zincir kademelerine farklı model
- Kalkan (kalkan1-9 hepsi), küpe (boho_kupe dahil), bilezik ve kolye zincirlerinde (Sv.64-99) komşu kademeler artık mümkün olduğunca farklı model kullanır. Elde yalnızca 3 bilezik ve 4 kolye modeli olduğu için bunlarda ikişer kademe aynı kalır.
- İstemci önbelleği `orza2-v60`.

### 9.177 Aynı görünen takı kademeleri tek yapıldı
- Bilezik zinciri 3 kademe (Kristal → Kara → İblis), kolye 4 (Kristal → Ayaz → Kara → Magma), küpe 5 (Kristal → … → İblis). Kaldırılan kademelerin eşyaları oyuncularda bir alttaki kademeye dönüşür (`OLD_KEYS`).
- İstemci önbelleği `orza2-v61`.

### 9.178 Site güncellendi
- Dönüşümler bölümü yeni zincirlere göre yenilendi: silinen silahlar çıkarıldı, asa zinciri (Buzlu/Mistik Kristal Asa, yalnızca Uçurum İmparatoriçesi), kısalan bilezik/kolye/küpe zincirleri, kalkan zincirine Ahtapot Kalkanı.
- Yeni/değişen eşya resimleri yeniden çizildi.
- İstemci önbelleği `orza2-v62`.

### 9.179 Animasyonlu beceri efektleri ve yeni eşyalar
- **CobaltVFX sprite sayfaları** (patlama simülasyonu 64 kare, alev, yıldırım yayı, güneş/yıldız patlaması, halka, kıvılcım, şifa rünleri) her sınıfın her becerisine eklendi (`sheetLayer`, fx.js). Renk becerinin renginden gelir; ateş/yıldırım/büyü/ışık rengine göre farklı sayfa seçilir. Zayıf telefonlarda kalite düşünce kapanır.
- Yeni kolyeler: Yakut Kolye (İblis, kademe 5) ve Safir Kolye (Ejder, kademe 6) kolye zincirine eklendi.
- Yeni silahlar: Obsidyen Diş Kılıcı (Kan Büyük Kılıcı'ndan sonra) ve Kryven Kılıcı (Kanatlı Mızrak'tan sonra).
- Site dönüşüm zincirleri güncellendi.
- İstemci önbelleği `orza2-v63`.

### 9.180 Dönüşüm sıraları, site hesap sayfası, ORZA 2 adı
- Kara Kalkan, Kara Miğfer ve İblis Miğfer silindi (eski eşyalar bir alt kademeye çevrilir). Çizme zinciri sitede yok.
- Zırh zinciri: Efsanevi Acemi → Kristal → Efsanevi Gümüş → Kemik Hayalet Göğüslüğü → Efsanevi Akrep → Magma.
- Kalkan zinciri: Acemi → İblis → Altın → Ejder → İmparator → Muhafız → Magma Kalkanı.
- Miğfer zinciri: Kristal → Magma → Ejder → Ayaz (en sonda).
- Sitedeki dönüşümler resimdeki gibi: yuvarlak ışıltılı simge + numara, satırda 5 eşya.
- Android uygulaması ve APK adı **ORZA 2** (`Orza2.apk`). Not: yeni adla ilk APK derlenene kadar site indirme bağlantısı çalışmaz.
- Sitede **Giriş/Hesabım**: kayıt, giriş, profil resmi, e-posta, şifre değiştirme, diğer cihazlardan çıkış, karakter listesi, EP bakiyesi ve **EP yükleme talebi** (ödeme sistemi yok; talep admin panelindeki "EP Talepleri" sekmesine düşer, onaylanınca EP eklenir). API: `server/account.js`.
- İstemci önbelleği `orza2-v64`.

### 9.181 Yeni bilezikler ve taş yükseltme maddesi
- Bilezik zinciri 5 kademe oldu: Kristal → Kara → Magma (Altın Kartal) → İblis (Yılan) → Ejder (Yılan Halka).
- Taş Cilası (ruh taşı yükseltme maddesi) yeni Altın Yıldız Çiçeği modeliyle gösterilir.
- İstemci önbelleği `orza2-v65`.

### 9.182 Köy düzeni, boss temizliği, Öfke kaldırıldı
- Köydeki tüm tezgâhlar kaldırıldı. Siyah çatılı büyük ahşap ev meydanın kuzeybatısına, küçük kırmızı torii'li tapınak meydanın kuzeydoğusuna kondu; Market + Silahçı büyük evin önünde, Kâhin tapınakta.
- Silahçı, Zırhçı ve Kostümcü artık farklı modeller (Kaplan Adam, Cehennem Şövalyesi, Büyücü).
- Oyunda kalan boss'lar: Uzaylı Avcı, Sırtlan Reisi, Gölge Ejder, yeni Ateş Kertenkelesi (Boss Vadisi). Dünya ve zindan boss'u olaylar için duruyor.
- Mor çağırıcı platformu / nekro çemberi tüm haritalardan kaldırıldı.
- Öfke sistemi ve "Öfke 0/100" düğmesi kaldırıldı.

### 9.183 Malzeme oranları düştü, taş 35 vuruş
- Taş Ocağı taşı kazmayla 35 vuruşta kırılır (eskiden 20); Taş Cilası %15 → %10.
- Metin taşlarından efsun, efsun değiştirme, yeşil iksir, kutsama, taş cilası, yapraklar ve kanat tüyü oranları yaklaşık %35-40 düşürüldü.

### 9.184 Taş Cilası sadece Taş Ocağı'ndan
- Taş Cilası metin taşlarından düşmez; yalnız Taş Ocağı taşlarından %7,5 şansla çıkar.

### 9.185 Simya otları, Simyacı ve hazine sandıkları
- 6 yeni 3D ot (Zümrüt Dikeni, Altın Çiçek, Alev Kökü, Kaya Mantarı, Kan Gülü, Bulut Otu); her biri kendi iksirinin otu (Yeşil, Hız, Güç, Taş Deri, Can, Rüzgar). Kırmızı ve mavi iksirin otu yok.
- Köyde yeni NPC Simyacı: ot verince %20 şansla 20 iksir verir, başarısız olursa ot yanar.
- Otlar metin taşlarından ve dünya boss'undan (%30) düşer.
- 3 hazine sandığı: Orman Hazinesi, Ay Işığı, Ejder Ateşi. İçinden kırmızı ve mavi iksir %90; inci, ot, kanat tüyü, simya otu %20. Büyük sandık daha çok verir. Metin taşlarından düşer; Ejder sandığı dünya boss'unun son vuruşundan %30.

### 9.186 Etkinlik sandıkları, Kanat Sandığı, yumurta simgesi
- Hazine sandıkları metin taşlarından düşmez; yalnız bir etkinlik açıkken kırılan taşlardan ve etkinlik boss'larından %5 düşer. Kanat Sandığı (yeni, 3D) aynı yerlerden %10 düşer ve içinden rastgele bir kanat çıkar. Dünya boss'unda Kanat Sandığı %10, Ejder sandığı %5.
- Nesne Market'te yeni "Sandık" bölümü: Orman 40, Ay 120, Ejder 300, Kanat 100 EP.
- Pet Yumurtası ve efsun nesnesi gibi modelli eşyalar yıldız yerine kendi 3D modelleriyle görünür.

### 9.187 Süreli otomatik iksirler metin taşlarından, mor/sarı yapılar kalktı
- Otomatik Kırmızı/Mavi İksir artık 24 saat, 48 saat ve 1 ay. Metin taşlarından düşer: 24 saatlik %20, 48 saatlik %10, 1 aylık %2,5. Nesne Market: 30, 55 ve 400 EP. Eski 1 saat / 1 gün / 20 gün olanlar yenilerine çevrilir.
- Sarı/mor çağırıcı çemberleri (c_*), mor kristaller ve mor mantarlar tüm haritalardan kaldırıldı.

### 9.188 Şans Eldiveni, Karakter penceresinden market
- Yeni Şans Eldiveni (3D; 1/7/30 gün): canavar ve boss'lardan eşya düşme şansı %30 artar. Yalnız Nesne Market'te (60/300/900 EP).
- Tecrübe Yüzüğü Nesne Market'ten kaldırıldı.
- Karakter penceresinde ve sitedeki Hesabım'da "Nesne Market" düğmesi var (site düğmesi oyunu açıp marketi gösterir).

### 9.189 Delme, Kırma ve Savunma taşlarının yeni görünümü
- Delme Taşı altın burgulu matkap ucu, Kırma Taşı çatlak kızıl kristal, Savunma Taşı altın kenarlı çelik kalkan kristali oldu.

### 9.190 Köy NPC modelleri
- Simyacı Büyücü modeli, Kostümcü Solgun Elf modeli oldu (Simyacı'da yanlışlıkla kuş modeli vardı).

### 9.191 Boss tanıtım videosu: Cehennem Ejder İblisi
- 20 sn, 1920x1080, 30 FPS sinematik tanıtım videosu: `client/video/cehennem_ejder_iblisi.mp4` (+ kapak `.jpg`). Sitede (`/`) "Boss Tanıtımı" bölümünde oynatılır.
- Ses: yüklenen Voice_2.mp3 kesilmeden, değiştirilmeden 2.2. saniyede başlar; son kelimede (17.3. sn) karakter yere vurur: zeminde parlayan çatlaklar, şok dalgası ve kıvılcımlar çıkar.
- Görüntü: karakter görseli değiştirilmeden kullanıldı; kamera sabit, yazı yok. Karakter konuşmaya bağlı baş/çene hareketi ve ağız parlaması yapar, son kelimede çizim kılıcı yere sertçe vurur (yer çatlakları, şok dalgası, kıvılcım). Her şey kodla üretildi.

### 9.192 Sınıflar: Büyücü ve Cehennem Ejder İblisi kaldırıldı, Ejder Fatihi geri geldi
- Yeni karakterde Büyücü ve Cehennem Ejder İblisi seçilemez (sunucu da reddeder); sitedeki Kam kartı kaldırıldı. Eski karakterler silinmedi, oynamaya devam eder.
- Ejder Fatihi yeniden seçilebilir. İblis, Ejder Fatihi'nin görünümüydü ve becerileri zaten aynıydı (Ejder Kesiği, Kızıl Ejder Patlaması, Ejder Meteoru, Cehennem Ejder Nefesi).
- Uçurum İmparatoriçesi açıklamasındaki "Büyücü" ifadesi kendi becerilerine göre düzeltildi.

### 9.193 Uzaylı Avcı büyüdü
- Uzaylı Avcı boss'u diğer boss'lar gibi büyük görünür (ölçek 1.0'dan 2.4'e, vuruş alanı 3.0).

### 9.194 Yerdeki eşyalar kendi resmiyle
- Yere düşen malzeme, iksir, taş, yumurta gibi eşyalar artık envanterdeki kendi resmiyle yerde görünür (resim hazır olana kadar eski basit şekil gösterilir). Silah, zırh ve miğferler eskisi gibi 3D şekliyle durur.

### 9.195 Simyacı ve Seyis yeni modeller
- Simyacı artık yaşlı asalı büyücü modeli, Seyis (ahır) köylü çiftçi modeli olarak görünür. Eski Seyis modeli (gezgin) dosyada kalır ama kullanılmıyor.

### 9.196 Noel Baba köy meydanında
- Atabis Köyü meydanında yürüyen Noel Baba NPC'si var (iskeletli model, yürüme animasyonu). Meydanda rastgele noktalara yürür, engellere ve kuyuya girmez; oyuncu 4,5 birim yaklaşınca durup ona döner.
- Ona tıklayınca şimdilik bir selamlama yazısı çıkar; hediye etkinliği ayrı bir sürümde eklenecek.
- Model dosyası yaklaşık 13 MB (300 bin üçgen); indirilince önbellekte kalır. İskeletli modelin sınır kutusu bozuk çıktığı için boyu sabit ölçekle verilir (görünmeme hatası düzeltildi).

### 9.197 Yılbaşı Metini
- Yılbaşı Şenliği sırasında her vahşi haritada 5 Yılbaşı Metini belirir (etkinlik bitince kalkar, kırılınca yeniden çıkmaz). Taş yerine süslü çam ağacı, dibinde renkli hediye kutuları ve tepede dönen altın yıldız görünür; ağaçtan altın, kırmızı ve yeşil ışıltılar yağar.
- Ganimet Kabak Metini gibi: bol iksir, zor düşen Kutsama, Efsun ve Efsun Değiştirme; ek olarak %6 (büyükte %12) Pet Yumurtası, altın ve tecrübe.
- GM ile denemek için: `/etkinlik yilbasi 30`, bitirmek için `/etkinlik bitir yilbasi`.

### 9.198 Seyis → Silahçı, admin: yeni/sil, nesne yükleme
- Seyis NPC'si artık ikinci Silahçı (silah dükkânını açar). At görevi bu NPC'den kalktı.
- Admin → Oyun Ayarları → Yaratıklar / Eşyalar: **+ Yeni** (var olan bir kaydın kopyasından yeni eşya, yaratık ya da boss yapar), her kayıtta **Sil** (dükkân, düşme, doğma ve boss listelerinden çıkarır; oyuncuların elindeki kopyalar bozulmaz, tanım "silindi" diye işaretlenir). Boss'u haritada çıkarmak için Haritalar → boss listesine eklenir.
- Admin → Oyun Ayarları → **Nesneler**: .glb / .fbx yükleme (en çok 60 MB, `client/models/custom/`), haritaya yerleştirme (X, Z, yükseklik, dönüş, boy metre, çarpışma). Oyuncular haritaya yeniden girince görür; yüklenen modeller açılış indirmesine girmez.
- Veriler `overrides` kaydında tutulur (custom/deleted); sunucu açılınca yeniden uygulanır.

### 9.199 Metin2 efsun sistemi
- Efsun tablosu Metin2'nin gerçek tablosuna göre yenilendi (kademe 1-5): yüzdeli efsunlar Metin2 değerlerinde (örn. 2-4-6-10-20, kritik/delici 1-2-3-5-10, ortalama hasar en çok %60, beceri hasarı en çok %28). Bir eşyada yine en çok 5 efsun.
- Yeni efsunlar ve etkileri (savaşta çalışır): Hayvan / Şeytan / Mistik / Ork / Ölümsüz'e karşı güç, Yarı İnsan (oyuncu) karşı güç, Güç / Çeviklik / Zekâ / Can, Zehirleme, Kanatma, Sersemletme, Yavaşlatma şansı, Mana çalma, Yansıtma, Engelleme (kalkan) ve Engellemeyi delme, Beceri Kullanma Hızı (bekleme süresi kısalır), Ateş / Şimşek / Rüzgâr / Büyü direnci, Kılıç / Hançer / Asa / Yay / Balta-Çekiç / Mızrak savunması (oyunlardaki silah türleri; PvP'de saldıranın elindeki silah adına göre), Okları savuşturma.
- Yaratıkların türü (hayvan, ölümsüz…) ve elementi `server/game/rules.js` içindeki MOB_RACE ve MOB_ELEM listelerinden gelir; yeni yaratık eklenirse oraya yazılmalı.
- Eskiden çıkmış efsunlar (Canavarlara karşı güç, sınıfa karşı güç) artık yeni çıkmaz ama eşyadakiler çalışmaya devam eder; var olan efsun değerleri değişmez, yalnız yeni çevirmeler yeni tabloya göre olur.
- Direnç efsunları yalnız ilgili elementteki yaratıklara karşı, silah savunması yalnız oyunculara karşı etki eder.

- 9.199b: Çan, Yelpaze, Pençe savunmaları kaldırıldı; oyundaki silah türlerine (Kılıç, Hançer, Asa, Yay, Balta/Çekiç, Mızrak) göre yeniden yapıldı. Katana ve Pala Kılıç sayılır.
- 9.199c: Yay savunması kaldırıldı (oyunda yay silahı yok); "Yayı" adlı 2 eşya Kılıç sayılır.
- 9.199d: Ayaz Yayı ve Magma Yayı silindi (oyunda yay yok); elinde olanlar Ayaz Kılıcı ve Alev Kılıcı'na çevrilir.


### 9.200 Ganimet sahipliği (Metin2 tarzı) + Noel Baba Avı
- Boss, metin taşı ve yaratık ganimetleri düşünce **30 saniye** sadece en çok hasar vuran oyuncunun (ve grubunun) olur; sonra herkes alabilir. Başkasının ganimetine basınca kalan süre yazılır.
- Yeni etkinlik **Noel Baba Avı** (Cmt/Paz 21:30, 30 dk; `/etkinlik noel`): "Noel Baba Diyarı" haritası açılır. 3 Noel Baba boss'u 9 sn'de bir haritada başka bir yere ışınlanır (kıvılcım efekti). Ganimet: bol ot (Şifa/Güç/Ruh + nadir otlar), sandık, iksir, 6. kademe eşya. Model hafif (20 bin üçgen).

### 9.201 Pet Yumurtası, çöl haritaları, köy hanları
- Pet Sandığı kaldırıldı; balık, dünya boss'u ödülü ve eski sandıklar (envanterde kalanlar) Pet Yumurtası'na dönüştü.
- Kum Denizi ve Çöl Ovası kapatıldı (girilemez, yaratık doğmaz; harita numaraları kaymasın diye kayıt duruyor).
- Köyde çapraz duran büyük ev ve tapınak kalktı; batı yolunda iki han karşılıklı, düz hizalı (doğudaki çiftin aynısı). Market + Silahçı kuzey hanın, Kâhin + Simyacı güney hanın önünde.

### 9.202 Yeni NPC'ler ve yürüyen Noel Baba bossu
- Silahçı = Viking, Depocu = Tamirci (Mechanic), Zırhçı = Barbar. 800 bin üçgenli 30 MB'lık modeller telefon için ~40 bin üçgen / 1,3 MB'a indirildi (köşe kümeleme + 1024 doku).
- Haritadaki Noel Baba bossu artık iskeletli, yürüme animasyonlu model (30 bin üçgen); köydeki Noel Baba da aynı hafif modeli kullanıyor (13 MB → 1,4 MB).

### 9.203 Köyde yürüyen Noel Baba, "Ho ho ho!", yılbaşı gösterisi
- Köydeki Noel Baba yeni (atölye) modelle, oyuncu yaklaşsa da durmadan yürür; başında "Ho ho ho!" yazısı çıkar.
- Köyde her 6 dakikada 50 sn yılbaşı gösterisi (Aralık-Ocak başı): hava kararır, havai fişekler patlar.
- Havai fişekler kameranın baktığı yönde, uzakta patlar ve kamera biraz yukarı kalkar (eskiden kamera aşağı baktığı için gökteki patlamalar ekran dışında kalıyordu). Yılbaşı etkinliği fişekleri de aynı yolu kullanır.

### 9.204 Kostümcü NPC kaldırıldı
- Köydeki Kostümcü (Zırhçı hanının önü) silindi.

### 9.205 Noel Baba kaldirildi, Solgun Elf daha az mor
- Köydeki Noel Baba NPC, Noel Baba Avı etkinliği ve Noel Baba Diyarı haritası kaldırıldı (harita kaydı numaralar kaymasın diye kapalı duruyor). Yılbaşı gösterisi (gece + havai fişek) duruyor.
- Solgun Elf (Suikastçı) karakterinin mor boya ve mor parlaması azaltıldı; model kendi rengiyle görünür.

### 9.206 Sınıflar kaldırıldı
- Suikastçı, Ejder Fatihi ve Solgun Elf Suikastçısı yeni karakterde seçilemez (retired). Bu sınıflardaki mevcut karakterler oynanmaya devam eder.

- Mevcut karakterleri toplu silmek için: `node scripts/sinif-sil.js` (liste), `--evet` ile siler. GM karakterleri atlanır.

### 9.206c Suikastçı geri geldi
- Suikastçı (ninja) yeniden seçilebilir; sinif-sil.js artık onu silmez (sadece Ejder Fatihi ve Solgun Elf).

### 9.207 Suikastçı hançer zinciri
- Hançer zinciri sadece Suikastçı: Katana, Lav Kılıcı, Gece Taşı Kılıcı silindi. Zincir Magma Hançeri (ilk, metin taşından düşer) ile başlar: Magma -> Yılan -> Kızıl Çift Uçlu -> Buz Katana -> Dikenli Gölge -> Mor Orkide.
- Zincirdeki bütün silahlar çift elde taşınır (`dual`). Eski katana/lav/gece taşı eşyaları Magma/Yılan Hançeri olarak değişir; Suikastçı başlangıç silahı Magma Hançeri.

### 9.208 Köy sadeleştirme
- Meydandaki kardan adam, küçük Türk bayrakları (meydan köşeleri ve kapılar) ve bankalar kaldırıldı. Ortadaki büyük Türk bayrağı duruyor.

### 9.209 Köyde PvP yok, süs sadeleştirme
- Köy merkezinde (köy yarıçapı içinde) oyuncular birbirine vuramaz ve düello başlatılamaz.
- Meydandaki 3 renkli tezgâh (kırmızı, mavi, altın) ve kütük yığınları kaldırıldı; tek bayrak (ortadaki büyük Türk bayrağı) kaldı.

### 9.210 Çift hançer efekti hafifletildi
- Çift elde taşınan hançerlerde parlama, kıvılcım ve yıldırım efekti hafifletildi (en fazla 2. kademe parlama, kıvılcım %35, +9 halka ve yıldırım yok).

### 9.211 Boss Vadisi'ne Hiçlik Yozlaştırıcısı + Ejder Muhafızı, girişte zorunlu puan ekranları
- Boss Vadisi'ne 5 Hiçlik Yozlaştırıcısı ve 5 Ejder Muhafızı eklendi; ölen 60 sn sonra geri gelir.
- Hiçlik Yozlaştırıcısı eline kılıç aldı (saldırıda aşağı savurur), ağır vurur: güçlü temas kıvılcımı ve kamera sarsıntısı. Ejder Muhafızı 9 m'den alev püskürtür.
- Girişte boş özellik puanı (GÜÇ/CAN/ZEKA/ÇEVİKLİK) varsa karakter ekranı, ardından beceri puanı varsa beceri ekranı otomatik açılır (her girişte bir kez).

### 9.212 Boss Vadisi: 10+10 boss, yüksek alev, daha 3D arazi
- Hiçlik Yozlaştırıcısı ve Ejder Muhafızı artık 10'ar tane (60 sn respawn).
- Ejder Muhafızı yüksek alev sütunu + hedefi saran yanma efekti (`fx.inferno`, görsel; gerçek yanma hasarı yok).
- Hiçlik vuruşu daha sert (güçlü sarsıntı + şok dalgası).
- Yaratık saldırılarındaki sarı/turuncu hilal efekti kaldırıldı.
- `demon` temalı haritalarda tepe yüksekliği 5→8 (Boss Vadisi daha engebeli).

### 9.213 Değerli taşlar soketlenebilir
- Yakut → Kolye (kritik +%4, delici +%4), Safir → Küpe (mana +300, mana çalma +%4), Zümrüt → Bilezik (can +400, can yenileme +%8), Ametist → Miğfer (tecrübe +%4, savunma +20).
- Yuvalar: kolye/küpe/bilezik/miğfer 1'er. Taşlar sabit güçte, yükseltilmez; takma şansı %95, başarısızsa kırılır. Taşlar balıklardan düşer.
- Takılı taşlar eşya açıklamasında renkli ◆ olarak görünür (karakter üzerinde 3D mücevher yok).

### 9.214 Yeni müzikler
- Giriş ekranı: `giris2.mp3` (Ikoliks). Karakter seçme: birinci köy müziği (`koy1`).
- Boss haritaları (Boss Vadisi, Kadim Boss Vadisi, Gölge Ejder Mağarası): `boss1.mp3`.
- Metin taşı bölgeleri: Volkan + Kış Ovası `metin1`, Kale + Taş Ocağı `metin2`, Lanetli Harabe + Ejder Çukuru `metin3`.
- Parçalar 96 kbps'e sıkıştırıldı (toplam ~10 MB).

### 9.215 Rehber NPC, taş resmi, +9 parlaklık, köy zemini
- Köy meydanındaki büyük bayrak kaldırıldı; yerine Rehber NPC'si (gezgin modeli) oyun bilgilerini penceresinde gösterir.
- Taş takılı yuvada ve eşya açıklamasında taşın 3D resmi görünür.
- +9 silah parlaması ~%25 kısıldı.
- Suikastçı Kaçış Adımı: hareket hızı + saldırı hızı +%10 + saldırı gücü +40 (30 sn).
- Karlı köy kaldırım dokusu yenilendi (beyaz ızgara yerine taş taş, koyu derz, seyrek kar).

### 9.216 +9 zırh hologram efekti
- Unity "Free Dissolve Shader Pack" (Hologram Dissolve) taklit edildi: +9 zırhın üstünde aşağıdan yukarı süpüren parlak cyan kenar, tarama çizgileri ve titreyen bloklar (`updateHolo`, ek bir SkinnedMesh; zırh iskeletine bağlı, animasyonla hareket eder).
- Unity shader'ları Three.js'te doğrudan çalışmaz; efekt sıfırdan yazıldı. Headless Chrome'da shader derlemesi test edildi.

### 9.217 Yeni VFX: alev, ateş topu, iksir, mavi +9 sütunu
- Unity "Free Game VFX" dokuları (`client/fx/vt_*.webp`) ile Three.js'te yeniden yazılan efektler: `vtFlameJet` (ejder ve Ateş Kertenkelesi nefesi, Ejder Muhafızı'nda hedefi saran yanma), `vtGroundFlame` (Şövalye Kasırga yere vurunca çatlak alev + lav + alev dilleri), `vtFireball` (Şövalye Kartal Pençesi'nde ileri uçan ateş topu), `vtPotion` (iksirde pembe ışık sütunu, halka, yıldızlar), `makeBeam` (+9 silah ucunda mavi ışık sütunu), `vtStar` (bütün sınıfların beceri vuruş noktasında yıldız parıltısı).
- Efektler headless Chrome'da test sahnesinde render edilip görsel olarak kontrol edildi.

### 9.218 Siyah ekran düzeltmesi
- 9.215'te eklenen Rehber penceresi, oyundaki mevcut `openGuide` ile aynı adı taşıyordu (modül açılışta hata verip oyun siyah kalıyordu). Kendi penceremi sildim; Rehber NPC artık oyunun mevcut rehber penceresini (`openGuide(0)`) açar.

### 9.219 Sihirli Asa + asa büyüsü + yere vurma alev skilli
- Yeni silah **Sihirli Asa** (Sv. 80, İmparatoriçe/asa kullanan karakter): kullanıcının animasyonlu 65 MB'lık modelinden morph animasyonu çıkarılıp 1 MB'lık statik modele çevrildi (`models/items/sihirli_asa.glb`, kendi dokuları ve parlayan emisyonuyla; ince tel olduğu için biraz şişirildi).
- Tüm asaların ucunda sürekli büyü parıltısı (`fx.staffMagic`): yükselen kıvılcımlar; Sihirli Asa'da ayrıca dönen ışık noktaları, parlama ve yıldız patlamaları. Uzaktaki oyuncularda (45 m üstü) çizilmez.
- **Kanlı Hilal** asayla yeni hâl aldı: karakter havaya sıçrar, kollar başın üstüne kalkar, asayı yere sert vurur (yeni `slam` cast pozu). Vuruşta halka halka alev şok dalgaları, her yöne yer çatlağı, ileri üç alev dili, sıralı alev sütunları, hedeflere gökten ateş topu yağar. Kılıç/hançerle eski hâli aynen duruyor.
- Suikastçı Darbe, Gölge Klonu ve Sonsuz Kesiş: asa kuşanıldığında üstüne büyü katmanı biner (asa ucunda ışık patlaması, dönen rün halkası, yükselen kıvılcımlar, hedeflerde yıldız).
- Yüklenen `p.FBX` bir Phoenix FD/VRay sahnesi (kullanılabilir mesh yok), `Fire-ring.blend` ise Blender olmadan okunamadı; bu yüzden alev halkası mevcut Unity dokularıyla yazıldı.
- Efektler headless Chrome'da test sahnesinde görsel olarak kontrol edildi, gerçek istemci hatasız açılıyor. Gerçek telefonda test edilmedi; sunucu kodu çalıştırılamadı (veri sadece `gen_data.py` ile yeniden üretildi).

### 9.220 Suikastçı hançerleri +9 parlaması
- Çift hançerde +9 efekti kasten zayıflatılmıştı (en fazla +6 kademesi, şimşek ve ışık sütunu yok) ve sol hançere hiç efekt gelmiyordu. İkisi de kaldırıldı: iki hançer de silahın +9 seviyesine göre tam parlıyor (parlama kabuğu, çatırdayan şimşek, dönen halkalar, mavi ışık sütunu; sütun kısa hançere göre küçültüldü).
- Gerçek istemci headless Chrome'da hatasız açıldı; gerçek telefonda ve hançerli karakterle test edilmedi.

### 9.221 Karakter seçim ekranı yenilendi (tapınak meydanı)
- Seçim ekranı arka planı yeni 3D "meydan" sahnesine geçti (`lobby.js` `buildPlaza`): uzakta ışıklı kırmızı kapılı üç katlı tapınak, tepesinde dev ay, iki yanda uzun ejder sancaklı direkler, büyük alev tası kaideleri, kenarlarda pagodalar ve şelaleli kayalıklar, üst köşelerden sarkan pembe sakura öbekleri, iki yanda büyütülmüş ejder heykelleri. Eski yarım daire kırmızı sütunlar sadece seçim ekranında gizlenir; giriş ekranı aynen kalır.
- Zemin: taş levhalı, altın halkalı, rünlü büyük daire (canvas ile çizilen yeni doku).
- Podyumlar sınıfa göre renkli (Suikastçı kırmızı, Şövalye turuncu, İmparatoriçe altın, ...) ve yukarı silinen ışık sütunu var; seçili olan altın yanar.
- İsim levhaları altın çerçeveli, seçilen levhanın altında oynayan ok işareti; alttaki butonlar ikonlu (Çıkış koyu, Sil kırmızı + çöp kutusu, OYUNA BAŞLA geniş altın + kılıçlar).
- Headless Chrome'da 4 karakterli sahte hesapla render edilip kontrol edildi; telefonda denenmedi. Tasarım görselindeki gibi birebir resim kalitesi değil: Three.js ile sıfırdan yazılmış düşük poligonlu bir yorum.

### 9.222 Hiçlik Yozlaştırıcısı kılıcı eline geçti, Ejder Muhafızı (kurbağa) büyüdü
- Hiçlik Yozlaştırıcısı'nın kılıcı yanlış yerdeydi: kök zaten `def.scale` ile büyütüldüğü için konum ve boyut iki kez ölçekleniyor, kılıç vücuttan uzakta havada duruyordu. Artık elin hizasında (kök uzayında), gerçek `mor_kilic` modeliyle tutuluyor.
- Saldırı animasyonu: kılıç geriye kalkar, sertçe aşağı iner (öne atılma + mor kıvılcım), yerine döner (eski hâli sadece tek yönlü sallanıyordu).
- Ejder Muhafızı (kurbağa) 1.4 → 2.6 kat büyütüldü.
- Test sahnesinde (animasyon kareleri) ve gerçek istemci açılışında kontrol edildi; telefonda ve gerçek sunucu verisiyle denenmedi.

### 9.223 Yaratıklar vuruş animasyonu bitmeden hasar vermesin
- Yaratık saldırısında can/ses/kıvılcım/"-hasar" yazısı sunucu mesajıyla aynı anda geliyordu; savurma animasyonu daha başlamadan can gidiyordu. Artık yaratık önce hedefe döner ve savurmaya başlar, hasar efekti vuruşun temas anında (~0.2 sn sonra) gösterilir.
- Gerçek hasar hesabı sunucuda aynı kaldı (yalnızca görüntü/ses zamanlaması değişti). Telefonda denenmedi.

### 9.224 Boss'lar kendiliğinden saldırmaz, Ejder Muhafızı çok büyüdü
- Hiçlik Yozlaştırıcısı ve Ejder Muhafızı artık yaklaşınca saldırmaz (aggro 0); karakter önce vurmalı.
- Ejder Muhafızı ölçeği 2.6 → 4.2.
- Sunucu verisi (`shared/mobs.json`) değiştiği için sunucu güncellenmeli; telefonda denenmedi.

### 9.225 Karakter penceresi ve modal kutuları güzelleştirildi
- Karakter (stat) penceresi ve tüm açılır pencereler: altın işlemeli çerçeve, köşe süsleri, arkada bulanık (blur) oyun sahnesi, altın parlak puan satırları ve +/+5 düğmeleri.
- Pencerede sınıf adı artık doğru ("Büyücü" yerine "Uçurum İmparatoriçesi").
- Sol üst HUD: isim ile sınıf adı birbirine giriyordu; iki satıra ayrıldı.
- Karakter seçme ekranındaki sol liste de aynı altın cam çerçeveye alındı (arka plan 9.221'deki tapınak sahnesi).
- Telefonda denenmedi; pencere statik test sayfasında görüntülendi.

### 9.226 +9 silahtaki uzun ışık sütunu kaldırıldı
- +9 silahların ucundan yükselen uzun mavi ışık çubuğu (9.220'de hançere de eklenmişti) kaldırıldı; parlama kabuğu, şimşekler ve halkalar duruyor.
- Telefonda denenmedi.

### 9.227 Silah parlaması azaltıldı, küçük ışık kanatları çizilmiyor
- Silah parlama kabuğu, orta ışık ve kıvılcım yoğunluğu yaklaşık yarıya indirildi (silah artık ışıktan seçilmez oluyordu).
- Herkese hediye "Işık Kanadı" (halo türü) karakterde artık çizilmiyor; eşya ve statları envanterde/ekipmanda duruyor. Diğer (model) kanatlar aynen görünür.
- Telefonda denenmedi.

### 9.228 Yeni iksir şişesi: sarmaşıklı cam şişe, tüm iksirlerde
- Yüklenen `botle.fbx` (480 bin köşeli, dokusuz) hafif GLB'ye çevrildi (~0.8 MB): cam şişe (yarı saydam), sıvı, mantar tıpa ve sarmaşık dalı.
- Kırmızı, mavi, mor, yeşil ve diğer tüm iksirler (güçlendirme iksirleri, otomatik iksirler dahil) bu şişeyi kullanır; yalnız sıvının rengi iksirin rengine boyanır.
- Telefonda ve gerçek envanterde simge boyutu denenmedi; yalnızca test sahnesinde renkler kontrol edildi. `Love_Potion.FBX` (320 MB) ve `potion-bottles.rar` kullanılmadı.

### 9.229 Yeni boss: Kobra (Boss Vadisi)
- Yüklenen `basilisk-serpent.glb` (kıvrık duran kobra) `client/models/mobs/kobra.glb` olarak eklendi; iskeletsiz olduğu için yeni `coil` türüyle canlandırılıyor: nefes alıp sallanır, saldırıda öne atılır.
- **Kobra** (Sv. 105, Ejder Muhafızı'ndan ~1,6 kat can): Boss Vadisi'nde 10 tane, 60 sn'de yeniden doğar, kendiliğinden saldırmaz (önce vurulmalı), menzili 9 m.
- Saldırısında ağzından hedefe yeşil zehir püskürtür (yeşil nefes + hedefte yeşil bulut).
- Sunucu verisi değiştiği için sunucu güncellenmeli. Kobra'nın zehir efekti ve animasyonu test sahnesinde ve gerçek istemci açılışında yalnızca yüklenme olarak denendi; telefonda ve sunucuda denenmedi.

### 9.230 Boss Vadisi'ne üç yeni boss: Sakura Ejderi, Galiark Kraliçesi, Gulyabani
- **Sakura Ejderi** (Sv. 108, pembe ejder; `Dragon_Sakura_FBX`): iskeletli, Idle/Yürü/Atak/Isırık/Vurulma/Ölüm/Kükreme hareketleri var; ağzından pembe alev püskürtür (menzil 9 m). 6 adet.
- **Galiark Kraliçesi** (Sv. 107, tırpanlı kadın; `idle_fbx_2`): iskeletli, yalnızca Idle hareketi olduğu için her durumda aynı bekleme hareketini oynar. 6 adet.
- **Gulyabani** (Sv. 104, yeşil canavar; `monster.zip`): iskeleti var ama hareketi yok; Kobra gibi kodla sallanır, saldırıda öne atılır. 6 adet.
- Üçü de kendiliğinden saldırmaz (önce vurulmalı), 60 sn'de yeniden doğar. Sunucu verisi değiştiği için sunucu güncellenmeli.
- `idle_fbx__3_.zip` yalnızca silahları (yay, mızrak, tüfek) içeriyor, gövde yok; kullanılmadı.
- Test sahnesinde üçü de yüklenip oynatıldı; telefonda denenmedi, Sakura Ejderi'nin yerden yüksekliği ve boyutları oyunda gözden geçirilmeli.

### 9.231 Dragona Savaşçısı (Boss Vadisi girişinde 5 nöbetçi) + yaratık kılıcı kaybolma hatası
- `idle_fbx__3_` paketindeki ejderha-adam gövdesi (mızrak ve tüfeği çıkarıldı) **Dragona Savaşçısı** olarak eklendi (Sv. 109, ~55 bin can, ağır vuruş: kamera sarsıntısı + şok dalgası). Yalnız Idle hareketi olduğundan elindeki lav kılıcını kodla savurur.
- Boss Vadisi girişinde (doğuş noktasının ilerisi, x=-46) 5 tane sabit durur; yeni `fixedMobs` harita alanı (sunucu `zone.js`), ölünce aynı yerde 60 sn'de doğar. Kendiliğinden saldırmaz.
- **Hata düzeltmesi:** yaratığın kılıcı, model (glb) yüklenince kökteki eski parçalarla birlikte siliniyordu; Hiçlik Yozlaştırıcısı'nın "elinde silah yok" görünmesinin asıl nedeni buydu. Kılıç artık `keep` işaretli, silinmiyor.
- Yaratık kılıcının elde konumu/boyu stile göre ayarlanabiliyor (`swordPos`, `swordScale`).
- Test sahnesinde kılıç + saldırı pozları denendi, gerçek istemci açılışında hata yok; telefonda ve sunucuda denenmedi.

### 9.232 Daelithra (şeytan kız, Boss Vadisi bosu)
- `daelithra_obj.zip` (T-pose OBJ + PBR dokular): vücut, zırh, saç, göz, kirpik ve kılıç tam olduğu için eklendi. Kollar T-pose'dan aşağı indirildi, kılıç ayrılıp `daelithra_kilic` eşya modeli yapıldı (elde tutulur, saldırıda savrulur). Dokular 1024'e küçültüldü.
- **Daelithra** (Sv. 110, ~57 bin can, ağır vuruş, kızıl kılıç): iskeleti/animasyonu yok; Kobra gibi `coil` türü (nefes alma sallanması + saldırıda öne atılma). Boss Vadisi'nde 6 adet, kendiliğinden saldırmaz, 60 sn'de doğar. Sunucu verisi değiştiği için sunucu güncellenmeli.
- `.blend` dosyası okunamadığı için OBJ kullanıldı. Test sahnesinde yüklendi, telefonda ve sunucuda denenmedi.

### 9.233 Daelithra seçilebilir karakter
- Yeni karakter oluşturmada **Daelithra** seçilebilir (Suikastçı tabanlı görünüm, imparatorice gibi `skin`): aynı beceriler, hançer/kılıç, hızlı ve kritik odaklı. Eski karakterler etkilenmez.
- Model: `tools/objatlas2glb.py` (çok dokulu OBJ → tek atlas GLB, T-pose kolları indirir, kılıcı ayırır) + `tools/glbrig.py` (`tools/rig/daelithra.json` ile mixamo iskeleti). Hazır, orta ve düşük kalite sürümleri `chars`, `chars_hq`, `chars_lq` içinde.
- Gözün parıltı katmanı çıkarıldı; saçın saydamlığı yok. Telefonda yürüme/saldırı/ boy ölçüsü denenmedi.

### 9.234 Daelithra: KIZIL FIRTINA (sinematik beceri)
- Daelithra artık kendi beceri listesine sahip (`SKILLS.daelithra`): Suikastçı'nın 4 becerisi + 5. beceri **Kızıl Fırtına** (60 MP, 30 sn bekleme, yarıçap 9, hasar 3.8x +0.25x/seviye, 1.5 sn sersemletme, 5 m savurma; patronlar savrulmaz).
- Sunucu: beceri `hits` ile çok vuruşludur; 4 dönüş dalgası (%13'er) + yere çarpış (%48) animasyon anlarında (0.75/1.15/1.55/1.95/2.58 sn) o anki alana (`targetsAround`) hasar verir. Sersemletme/savurma yalnız son vuruşta. Karakter ölür ya da harita değiştirirse kalan vuruşlar iptal olur. Bekleme ve mana kontrolü mevcut beceri sistemindedir.
- İstemci animasyon (`MOVES.d_firtina`, `castKind 'storm'`): çömelme, kollar yana açık hızlanan 7 tur dönüş, sıçrayıp başın üstünden yere çakılma; kemikler Daelithra iskeletinde.
- Efekt (`fx.js kizilFirtina`): ayak altında kızıl-siyah dönen 4 halka; iki silahta şerit izi (motion blur) ve kıvılcım (sol elde silah yoksa sağ silahın gövde düzlemine göre aynası çizilir); her dönüşte 4 yöne kızıl hilal dalgaları, şok halkaları ve nabız ışığı; çarpışmada kızıl enerji küresi, yer çatlakları, balistik uçuşan taşlar, dikenler, kıvılcım, şimşek, ışık sütunu, kamera sarsıntısı. Sinematik kamera (FOV yaklaşma/genişleme/çarpma vuruşu) ve ekranda kızıl kararma + çarpma parlaması yalnız beceriyi kullanan oyuncuda.
- Mobil: parçacık sayıları `qn()` ile cihaza göre kısılır, FPS düşerse otomatik azalır; ayna silah ve dördüncü dalga yönü düşük kalitede kapanır. Ses: `stormSound` (3 sn).
- Test: gerçek oyun istemcisi açılış testinde hata yok, efektler ve poz ayrı sahnede çalıştırılıp görüntülendi. Telefonda ve gerçek sunucuda denenmedi.

### 9.235 Paladin (Stylized Paladin) seçilebilir karakter
- Yeni karakter oluşturmada **Paladin** seçilebilir (Şövalye tabanlı görünüm, `skin`): Şövalye becerilerini ve silahlarını kullanır, biraz daha yüksek can/savunma.
- Model: FBX'in Blender (Rigify) iskeleti oyun iskeletiyle uyumsuz olduğu için sabit gövde çıkarıldı (`tools/fbx2glb.py` `DUMP=`) → `tools/prims2atlas.py` (tek atlas, saç alfa PNG, A-pose kolları 26° indirilmiş) → `tools/glbrig.py` + `tools/rig/paladin.json` ile mixamo iskeleti giydirildi. `glbrig.py` artık PNG atlas ve alfa kesme (saç kartları) destekler.
- `chars` ve `chars_hq` 1024, `chars_lq` 512 dokulu. `.blend` dosyası kullanılmadı. Kaş/göz detayı ve oyun içi yürüme/saldırı boyu telefonda denenmedi.

### 9.236 Paladin: 4 savaşçı becerisi (Şövalye becerileri kaldırıldı)
- Paladin'in beceri listesi (`SKILLS.paladin`) artık yalnızca şu 4 beceridir (önceki "kutsal" 4 beceri ve Şövalye becerileri kaldırıldı):
- **Hayalet Dansı** (`f_dans`, 40 MP, 12 sn): 5 tur hızlı dönüş; 3 hayalet kopya (karakterin o anki duruşunun iskeletli, parlayan kopyası) farklı birer hilal darbesi vurur; sonunda dev dairesel şok dalgası. Sunucuda 4 vuruş (0.35/0.7/1.05/1.7 sn).
- **Kızıl Ay** (`f_ay`, 60 MP, 25 sn): yükseğe sıçrar, arkasında kızıl-mor dev ay belirir (shader), dalışla önündeki alana iner; hilal biçimli patlama, çatlaklar. 1.52 sn'de tek büyük vuruş, sersemletme.
- **Ejder Ruhu Hücumu** (`f_ejder`, 50 MP, 20 sn): pembe-mor-gümüş saydam dev ejder (eklemli gövde, kafa, boynuz, kanat) arkasından çıkıp öne atılışı izler ve hedef noktaya çarpar. Sunucu 1.1 sn'de oyuncuyu 9 m ileri taşır ve hasarı uygular; görsel kayma o ana kadar istemcide (`fwd`) yapılır.
- **Göksel İnfaz** (`f_idam`, 90 MP, 50 sn): havaya yükselir, çevresinde 120 (mobilde 48) ışıklı kılıç (tek `InstancedMesh`) belirir, hepsi hedefe fırlar; ardından dev dikey sütun ve zemin şok dalgası. 4 vuruş (1.7/2.0/2.3/2.55 sn).
- Her becerinin kendi animasyonu (`MOVES.f_*`, `castKind` fdans/fay/fejder/fidam), efekti (`fx.js`), sesi (`audio.js warriorSound`) ve ikonu vardır. Sunucuda `sk.ahead` hasar merkezini öne kaydırır.
- Test: efektler sahte iskeletli karakterle ayrı sahnede çalıştırılıp görüntülendi. Telefonda, gerçek sunucuda, gerçek Paladin modelinde kol pozlarında ve ejder/kılıç hizasında denenmedi.

### 9.237 Daelithra: 3 kılıç odaklı ateş becerisi (Kızıl Fırtına korundu)
- Daelithra'nın Suikastçı'dan gelen 4 becerisi kaldırıldı; liste: **Alev Kesişi**, **Magma Kılıç Darbesi**, **Alev Kılıcı Yağmuru**, **Kızıl Fırtına**. Üçü de kılıçla yapılır (anka/meteor/kasırga sürümü bunların yerine geçti).
- **Alev Kesişi** (`d_kesis`, 40 MP, 12 sn): kılıç alev sarar (alev sayfaları + ateş izi), 4 vuruşluk kombo; üç dev alevli hilal ve son darbede alevli X patlaması. Yakar (5 sn).
- **Magma Kılıç Darbesi** (`d_magma`, 70 MP, 30 sn): havaya sıçrar, başının üstünde dev magma kılıcı oluşur ve öne indirilir; yer yarılır, lav fışkırır, ateş sütunu. 1.45 sn'de tek büyük vuruş, sersemletme, yakar (6 sn).
- **Alev Kılıcı Yağmuru** (`d_yagmur`, 100 MP, 55 sn): kılıç gökyüzüne kalkar, kara-kızıl ateş kapısı açılır, 24 (mobilde 12) alevli kılıç gökten yağıp yere saplanır; sonunda volkanik ateş sütunu. 5 vuruş, sersemletme, yakar (7 sn).
- Ortak alev gölgelendiricisi (`fireMat`, fbm gürültü; mobilde 2 oktav), siyah duman, kor, zemin aydınlatması, kamera sarsıntısı. Hasar/bekleme/MP sunucuda.
- Test: efektler sahte karakterle ayrı sahnede görüntülendi; telefonda, gerçek sunucuda ve Daelithra modelinde denenmedi.

### 9.238 Dünya atmosferi yükseltmesi
- Yeni `client/js/world/env.js`; `map.js` ve `game.js` enterMap'e bağlandı. Koordinat, çarpışma, `groundH`, karakter/NPC/canavar sistemi değişmedi.
- **Zemin**: Lambert yerine PBR (`MeshStandardMaterial`), 3 örnekli tekrar kırıcı doku, geniş renk lekeleri, doygunluk düşürme, ortam kararması (AO) haritası (bina/ağaç diplerinde yumuşak gölge).
- **Yol**: sert kenarlı dikdörtgen yerine gürültülü, yumuşak kenarlı şerit. Harita ötesine uzak zemin (kenar çizgisi görünmez).
- **Ufuk**: 3 katmanlı atmosferik dağ silueti (kameraya bağlı, sisle karışır; kar haritalarında karlı zirve). Zindan/arena/buz mağarası/Kara Taht/model haritalarında yok. `camera.far` ufuk yarıçapına göre.
- **Bitki örtüsü**: oyuncunun çevresinde yeniden dizilen InstancedMesh çim öbeği, çakıl, çiçek (mobilde yarı sayı); yol/bina/ağaç dibine dikilmez. Karlı köyde yok.
- **Ağaç/çam**: organik bozulmuş yaprak topakları, alttan üste renk geçişi, ortak materyal.
- **Işık havası** (`moodFor`): kar/çim/çöl/kızıl/kaya/bataklık için ayrı gökyüzü-zemin ışığı, güneş rengi ve pozlama. Volkan ve Şeytan haritaları artık siyah değil. Zindan ve arena kendi ışığını korur.
- **Canavar bölgesi**: sabit canavarlı haritalarda (ör. Şeytan, Dragona) yanık zemin ve yavaş dönen rün çemberi.
- Test: headless Chrome'da 6 haritanın ekran görüntüsü karşılaştırıldı; telefonda FPS ölçülmedi.

### 9.239 Daelithra: 3 yeni ateş becerisi (Kızıl Fırtına korundu)
- Eski üç ateş becerisi (Alev Kesişi, Magma Kılıç Darbesi, Alev Kılıcı Yağmuru) kaldırıldı; yerine:
- **Cehennem Yer Darbesi** (`d_yer`, 60 MP, 25 sn): kılıç iki elle başın üstüne kalkar, 1.0 sn'de yere çakılır; lav çatlakları, genişleyen 3 ateş halkası, toz, kıvılcım, kamera sarsıntısı. Sunucu vuruşları 1.0 ve 1.3 sn; savurur, sersemletir, yakar.
- **Kızıl Üçlü İnfaz** (`d_uclu`, 50 MP, 18 sn): sağdan sola yatay, hızlı ters yatay, havadan çapraz aşağı infaz. Her darbenin hilal yönü/rengi/efekti farklı, hasar payı artar (%20, %27, %53); son darbe patlar ve savurur. Kalça-omuz dönüşü ve kılıç kolu `triYaw` eğrisiyle.
- **Ejder Diz Kıran** (`d_diz`, 55 MP, 22 sn): hedefe atılış (sunucu `approach`: en yakın hedefin 1.6 m önüne ilerler), kılıçla sendeletme, kavrama, diz darbesi (bacak kemikleri mutlak yönle), ejder biçimli ateş patlaması, savuran tekme. Vuruşlar 0.42 / 1.18 / 1.7 sn.
- Sunucu: `zone.approachNearest` ve `hasSkillTarget`te `approach` menzili eklendi; `hits` dalı ilk vuruşta yaklaşmayı uygular.
- Test: efektler sahte karakterle ayrı sahnede görüntülendi, sözdizimi denetlendi. Karakter pozları (kol/bacak kemikleri), atılış, sunucu vuruşları gerçek modelde ve telefonda denenmedi.

### 9.240 Whisperwind köyünden kafes çit ve yassı kaya
- `Village2.fbx` (409 MB) tarandı: ağaçlar (BlackAlder) için doku dosyaları zipte yok, sadece iki dokulu model var. Bunlar `tools/fbx2glb.py` ile (yeni `ORIGIN`, `FIRST`, `ZUP` seçenekleri: tek örnek, konum sıfır, Z-yukarı→Y-yukarı) küçük GLB'ye çevrildi.
- `models/props/kafes_cit.glb` (kafes çit paneli, 1.6 m yüksek, 3.9 m uzun) ve `kaya_tas.glb` (yassı kaya) orman, köy, göl, ada, pagoda, kale kasabası, harabe, kayalık ve ejder vadisi haritalarına eklendi (`m_kafes_cit`, `m_kaya_tas`).
- `plane.fbx` düz bir kare olduğu için kullanılmadı. Ağaçlar için BlackAlder dokuları (Trunk, Tileable, Decoration, TwoSided) gelirse eklenecek.
- Test: modeller tek başına yüklenip boyutları doğrulandı; haritada görünüm denenmedi.

### 9.241 Karakter seçme sahnesi: devasa fantastik krallık + canlı platformlar, Boss Vadisi temizliği
- Yeni `client/js/lobbyworld.js`: gerçek 3B 3 katmanlı dağ sırası (karlı zirveler, yamaç ışıkları), vadi ormanı (InstancedMesh), nehir (ay yansımalı shader), uçurum kayaları üzerinde kaleler + kırmızı köprü, animasyonlu şelaleler (shader), uzak ejderha heykelleri, gökyüzünde dolanan ejderhalar, devasa ay + hale, ışık huzmeleri, kayan sis, kiraz çiçeği yaprakları (InstancedMesh), altın tozu, yükselen gök fenerleri.
- Karakter platformu: taş kaide + altın kenar + dönen büyülü rün çemberi; seçilince parlar, altın/kırmızı enerji halkaları döner, yukarı enerji parçacıkları çıkar.
- Kamera: hafif süzülme, seçimde yaklaşma, karakter değişince yana kayma geçişi. Kartlar, istatistik paneli, OYUNA BAŞLA ve modeller değişmedi.
- Mobilde (`LOW`) daha az parçacık/ejderha/sis ve düşük segmentli dağlar.
- Boss Vadisi: lav havuzları (turuncu yassı şeyler) ve Sakura Ejder kaldırıldı.

### 9.242 Karakter seçme sahnesi: referans görsele uyarlama (saray, avlu, karstik kayalar)
- `lobbyworld.js`: ortada basamaklı terasların üstünde kırmızı sütunlu 3 katlı kıvrık çatılı saray (ışıklı pencereler, yan pagodalar), ıslak taş avlu (derzli levhalar, sıcak ışık yansımaları), kırmızı korkuluk, taş fenerler, iki yanda şelaleli karstik kaya sütunları, ejder heykelleri için taş kaideler.
- Karakter modelleri, kartlar, panel ve butonlar aynı; görsel düz resim değil, tamamı 3B (Three.js).

### 9.243 Karakter seçme arka planı: verilen referans görsel
- Karakter seçme ekranında arka plan doğrudan `client/img/lobby_bg.jpg` (ekranı kaplayacak şekilde, `cover`); 3B saray/avlu gizlenir, karakterler ve platformları 3B olarak üstünde durur. Dikey telefonda görselin ortası görünür. Giriş ekranı etkilenmez.

### 9.244 Yeni karakter ekranı: aynı arka plan görseli
- Yeni karakter oluşturma ekranında da `lobby_bg.jpg` arka plan; sahnede yalnız sunak, rün çemberi ve ışıklar kalır, karakter sunakta durur.

### 9.245 Yeni harita: Demirci Köyü (yapım aşamasında)
- Harita no 29, gizli ve güvenli (sadece GM ışınlanır: Işınlayıcı/GM komutu). Tema `forge_village`: kuru çimen zemin, yalnızca kuru ot öbekleri ve tarla çiçekleri (başka süs yok).
- Demirci evi (`koy_evi`) ve arkasında ayrı **demirci ocağı** (`demirci_ocagi.glb`, 24 bin köşe). Yeni modeller: `demirci_ocagi`, `cicek_tarla`, `kuru_ot` (dokular 512/256'ya küçültüldü).
- Mevcut harita numaraları değişmedi (yeni harita en sona eklendi).

### 9.246 Demirci Köyü herkese açık + yüklenen ağaçlar; Slavica sadeleştirildi
- Demirci Köyü artık gizli değil: Işınlanma Yüzüğü / köy ışınlayıcısı ile herkes gider (Sv. 1+), köye dönüş portalı var.
- Haritaya sonbahar huş ağacı (10) ve ayakta ölü ağaç (4) eklendi (dokular 512'ye küçültüldü).
- Slavica Köyü (Test): kulübeler, kule, ağaç, çalı, eşya kaldırıldı; yalnız zemin (ot, çiçek) ve kayalar kaldı. NPC'ler yerinde.

### 9.247 Demirci Köyü: 3 kat büyük, golem ve kurbağa; demirci ocağı köye taşındı
- Demirci Köyü sınırları -95..145 (kenar 3 kat). Kapı (portal), ev ve ölü ağaç kaldırıldı. Zemin: kuru ot, tarla çiçeği, sonbahar huş.
- Yaratıklar: **Ateş Vuruşlu Taş Golem** (14, eliyle yere çakar, yerden alev sütunları/çatlaklar çıkar: `fx.golemFireSlam`) ve **Boynuzlu Bataklık Kurbağası** (18).
- Demirci ocağı Atabis Köyü'nde demircinin arkasına (51, 34.8) konuldu.

### 9.248 Ateş vuruşlu golem: gerçek kaldır-çak hareketi
- Golem iki kolunu başının üstüne kaldırıp (0,6 sn) hızla yere çakar; çarpma anında gövde çöker, kamera sarsılır, hedefin altından alev sütunları ve çatlaklar çıkar (hasar ve efekt çarpma anında, 0,7 sn).

### 9.249 Boss Vadisi 2 (eski Demirci Köyü), daha sert golem, büyük kurbağa
- Harita adı **Boss Vadisi 2** (no. 29, herkese açık): 18 Ateş Vuruşlu Taş Golem, 22 büyük Boynuzlu Kurbağa (×2,6), 3 Kadim Ateş Golemi ve 3 Dev Boynuzlu Kurbağa boss'u (kasılma haritası).
- Golem darbesi: kollar daha yükseğe kalkıp daha sert iner; kubbe patlaması, uçuşan kayalar, iki şok dalgası, 15 alev sütunu, çatlaklar, daha güçlü sarsıntı (boss'ta ×1,5 büyük).

### 9.250 Golem büyüdü, kurbağalar aynı boy
- Ateş golemi ×1,75 (boss ×3,6); kollar tepeden (başın üstü) yere doğru iner, efekt boyutu golemle orantılı büyür. Kurbağalar (boss dahil) hep ×2,6, dev kurbağa yok.

### 9.251 Treant, Kadim Orman Devi (boss)
- **Boss Vadisi 2**'de 2 adet (Lv boss, 150 sn doğma). Model: yüklediğin GLB'nin iskeleti/animasyonu olmadığı için (505 bin köşe → 70 bin, 3,6 MB) mesh gövde + 2 kola bölündü; yürüme, yumruk, nefes alma **kodla** oynar (`client/js/entities/treant.js`).
- Yetenekler (`server/game/treant.js`, hasarı SUNUCU verir; hepsi önce yerde kırmızı uyarı çizer, alandan çıkan kurtulur, dodge geçerli):
  - **Yumruk**: gövde geri çekilir, kol yere iner; iç daire tam hasar, dış halka (şok dalgası) hafif hasar; toprak parçaları + kamera sarsıntısı.
  - **Kök**: boss'tan oyuncunun yönüne uzun şerit; kökler sırayla fırlar.
  - **Sarmaşık**: en yakın 3 oyuncunun ayağına daire; içinde kalan hasar alır ve **2,2 sn hareket edemez** (sunucu `move` olayını reddeder, istemci de yürütmez).
  - **Özel**: göğüste yeşil enerji birikir, 11 m çevreye patlar (dışarı kaç).
- **Öfke**: can %20'nin altına inince kükrer, gözler kızarır, beceriler %30 hızlanır, hasar ×1,25, patlama alanı 13 m.
- Hasar oyuncunun maksimum canının yüzdesi (düşük level de katılabilsin; savunma en çok %35 korur).

### 9.252 Magma Elementali + Cerberus boss
- İkisi de **Boss Vadisi 2**'de (2'şer adet). FBX'ler iskeletsiz/animasyonsuzdu → `tools/fbxmesh2glb.py` ile GLB'ye çevrildi (~60 bin köşe, 3 MB); hareketler Treant gibi kodla (`treant.js` genelleştirildi: gövde eğilmesi, sarsılma, göz/göğüs parıltısı, öfkede kızarma).
- Yetenekler Treant ile aynı telegraf sistemini kullanır (`bossCfg` ile temalanır, hasar sunucuda):
  - **Magma**: ateş yumruğu (golem darbesi efekti), lav dalgası (çizgi boyunca alev sütunları), 3-4 yerde lav patlaması (ayağındaki daire), ateş novası. Köklemez.
  - **Cerberus**: pençe darbesi, **atılma** (çizgi boyunca hamle yapar, yoldakiler hasar alır, boss çizginin ucuna gider), cehennem alevi (oyuncu ayağında mor alev), uluma (çevre patlaması). Köklemez.
  - İkisinde de can %20'nin altında öfke (kırmızı/parlak gözler, hızlı beceri, ×1,25 hasar).

### 9.253 Tüm boss'lara Treant tarzı savaş
- Dünya boss'u, zindan kraliçesi ve Noel boss'u hariç **bütün boss'lar** (Boss Vadisi 2, Kasırga/Lav/Kum/Buz haritaları, Ejder Yuvası vb.) artık Treant'taki telegraflı sistemi kullanır: yerde kırmızı uyarı (daire/şerit), gecikmeli gerçek hasar, uluma/nova, can %20'de öfke.
- Efektler ateş + ışık: sıcak renkli boss'lar **ateş** (alev sütunları, golem darbesi, parlama ışıkları), diğerleri **mor cehennem alevi**. Köklemezler. Hasar çarpanı 0,7 (eski boss'lar daha hafif vursun diye).
- Not: Treant/Magma/Cerberus gibi gövdesi kodla oynayan modeller dışındakilerde gövde animasyonu değişmedi (yalnız uyarı + efekt + hasar mekaniği eklendi).

### 9.254 Karakter seçimi logosu
- Karakter seçme ve karakter oluşturma ekranlarındaki eski yazı logosu (ORZA / 2) kaldırıldı; giriş ekranındaki güncel ejderhalı ORZA II logosu (`img/orza2_logo_login.webp`) kullanılıyor.

### 9.255 +9 eşya ışığı (Metin2 tarzı)
- Zırhı veya silahı **+9** olan oyuncunun ayağı altında iki ters dönen gökkuşağı/camgöbeği halka, gövdeyi saran renk değiştiren ışık sütunu, göğüste parıltı ve yükselen kıvılcımlar çıkar (`updateP9Fx`). Mevcut silah şimşeği/kabuk/zırh hologramı aynen duruyor.
- Performans: ışık yok, hepsi eklemeli sprite/plane; yalnız 40 m içindekilerde çizilir, +9 bitince kaldırılır.

### 9.256 Treant çift yumruk (mevcut efektlerle)
- Treant'ın yumruk saldırısı: iki kol birlikte başın üstüne kalkar (gövde hafif geri), son 130 ms'de ikisi aynı anda yere çok sert iner; temas anı = sunucunun hasar anı (1,25 sn). Kollar artık ellerle birlikte ayrılıyor (kol ölçeği ×1,2), bacaklar eğilmede yerde kalır.
- Efektler YENİ DEĞİL, projedeki mevcutlar: CobaltVFX sayfaları (`explosionsim`, `burst`, `smoke` toz, `sparkles`, `shockrings`, `shockwave`), `combat_vfx.glb` (`SpikeBurst`, `ShockwaveRing`) ve `hit` vuruş sprite'ı. Başlangıç noktası kolların yere değdiği ölçülen nokta (`treant.js fists()`, kol köşelerinin en alçağı); rastgele konum yok. Boyut/süre saldırı yarıçapına (iç 5 m, dış şok dalgası 10 m) bağlı.
- Sunucu hasar dairesi yumrukların hizasına (boss'un 1,2 m önü) alındı; diğer boss/saldırılar değişmedi.

### 9.257 Çift yumruk: Golem ve Magma Elementali
- Treant'taki çift yumruk (iki el yukarı → aynı anda yere, mevcut CobaltVFX/combat_vfx efektleri, yumrukların değdiği noktada) ateşli karakterlere de eklendi; efektler ateş renginde (alev sayfası, turuncu patlama/halka, parlama ışığı).
  - **Golem** (boss ve normal Ateş Vuruşlu Taş Golem): efektler el kemiklerinin (`hand.L/R`) yere değdiği konumda; boss'un yumruk animasyonu da artık sunucu uyarısıyla senkron (680 ms önce başlar). Boss hasar dairesi ~3 m önünde.
  - **Magma Elementali**: kolsuz model; yumruk noktaları gövdenin iki yanındaki el bölgesinden ölçülür, gövde geri çekilip öne çöker.
- Diğer ateşli boss'lar (kolsuz/ölçümsüz) için efekt noktaları dairenin iki yanına konur.

### 9.258 Daelithra: kızıl sıçrayıp-yere-çakma becerileri
- Cehennem Yer Darbesi, Kızıl Üçlü İnfaz ve **Kızıl Düşüş** (eski Ejder Diz Kıran) yeniden tasarlandı. Kızıl Fırtına (dönme) değişmedi.
- Efektler yalnız kırmızı: ateş shader'ına kırmızı mod (`red`) eklendi; sarı, kırmızı-kahve taş parçaları ve siyah-beyaz çatlak yok. Mevcut CobaltVFX sayfaları, combat_vfx.glb ve ışık sütunu kırmızıya boyanarak kullanıldı.
- Animasyon: karakter havaya sıçrar, kılıç başın üstüne kalkar, iniş anında sert çarpar (Yer Darbesi 1.0 sn, Üçlü İnfaz 3. vuruş 1.42 sn, Kızıl Düşüş 3 iniş 0.42/1.18/1.7 sn). Sunucu vuruş zamanları aynı.

### 9.259 +9 parlaması yalnız kılıçta, mavi
- Karakter üstündeki halka/ışık sütunu/parıltı (9.255 p9fx) ve zırh holo parıltısı kapatıldı.
- +9 silah parlaması tüm sınıflarda mavi (#3f9bff / #bfe6ff).

### 9.260 Daelithra yeni beceriler + Metin2 tarzı +9 parlama ve karakter penceresi
- **Alevli Kılıç** (d_yer): kılıç iki elle kalkar, 1.0 sn'de iner; çarpmada ileri yayılan alev dalgası (sıra sıra sütunlar, 8 kademe).
- **Kasırga Kılıç** (d_uclu): 3 tam dönüş (0.2-1.7 sn); vuruşlar 0.45/0.95/1.45 sn'de, her turda farklı kesik açısı. Yeni poz `fspin`.
- **Karanlık Ay Kesişi** (d_diz): sırt dönük geri çekiş, sıçrayış + 180° dönüş, 1.0'de çapraz darbe, kırmızı-siyah devasa hilal; 1.3'te hedefte patlama + sarsıntı. Yeni poz `fmoon`. Vuruşlar 1.0 ve 1.3.
- Kızıl Fırtına değişmedi. Kırmızı efektler (9.258) yeniden kullanıldı; sunucu hit zamanları gen_data'da güncellendi.
- +9 silah parlaması beyaz-altın (Metin2 tarzı). Karakter penceresi Metin2 tarzı koyu panel/kahve başlık/gömük değer kutuları.

### 9.261 Hafif kılıç aurası + yeni zırh giyme sistemi
- **Kılıç ışığı:** kabuk parlaması ~%65, merkez parıltısı ~%70, +9 halkaları ~%80 azaltıldı (küçük ve soluk), kıvılcım sayısı %55 azaldı ve kılıçtan uzağa kaçmıyor (kısa ömür, çok az yükselme), şimşek sayısı 6→3, daha seyrek ve ince. Nefes alma hızı yavaşlatıldı; patlayıp sönme yok. Silah modeli, beceriler ve hasar değişmedi. (Bloom/emissive: oyunda post-process bloom yok; kabuk/sprite opaklığı düşürüldü.)
- **Zırh:** tüm bedeni değiştiren takım (zirh_* worn) kullanılmıyor; karakterin kendi modeli (yüz, saç, beden, animasyon) aynen kalır. Yeni `client/js/entities/armorparts.js`: omuzluk (2 kat + kenar halkası, ağır zırhlarda diken), göğüslük (ön/arka, amblem), karın lameleri, kemer + toka + bel plakaları, kol bandı, önkol zırhı + dirsek siperi, uyluk plakası, diz kapağı, incik (ön plaka). Parçalar karakterin kendi kemiklerine bağlıdır (kemikle hareket eder). Ölçüler karakterin omuz genişliği ve gövde kalınlığından çıkarılır. Eşyanın rengi, altın/gümüş süs, metal dokusu, koyu kenar çizgileri. Kemik başına tek mesh + tek kenar çizgisi (mobil).
- Denendi: masaüstü headless Chrome, Savaşçı ve Elf iyi oturdu; Şaman (kollar rest pozunda açık) harness'te kaymış göründü. Gerçek animasyonda ve telefonda denenmedi.

### 9.262 Zırh parçaları oyundaki karakterlere göre ayarlandı
- Oyundaki karakterler (Daelithra, Paladin, İmparatoriçe, İblis dahil) için ölçüler inceltildi: kol/bacak parçaları vücudun gerçek kalınlığından (daha düşük yüzdelik) alınır, ince karakterlerde parçalar kalınlaşmaz. Eşik alt sınırları düşürüldü.
- Görünüm (skin) karakterlerinde de zırh parçaları takılır. Headless Chrome'da Daelithra, Paladin, İmparatoriçe denendi (durağan pozda); İmparatoriçe zaten tam zırhlı olduğundan parçalar az görünür. Telefonda ve gerçek animasyonda denenmedi.

### 9.263 Zırh dönüşüm zincirlerindeki tüm zırhlar denendi, her zırh kendi dokusuyla
- Zincirlerdeki 10 zırh modeli (altın paladin, yıldız, auric, ağır plaka, ejder plaka, kemik, ejder derisi, kızıl pul, altın pul, gök paladin) Daelithra ve Paladin üzerinde headless Chrome'da denendi (durağan poz): hepsi karakterin gövdesini koruyarak oturdu.
- Zırh parçaları artık zırhın kendi GLB dokusunu taşır (yüklenince uygulanır): her zırh farklı desen/renk görünür. Sunucu/envanter değişmedi. Telefonda ve gerçek animasyonda denenmedi.

### 9.264 Her zırhın kendi omuzluğu ve göğüslüğü
- 8 zırh ailesi için ayrı omuzluk ve göğüslük deseni (`armorparts.js` VARIANT): Yıldız (5 uçlu diken omuzluk + çift yıldız amblem), Auric (kanat gibi 3 kat omuzluk + güneş ışınları), Ağır Plaka (kalın kutu plakalar + yatay kaburga plakaları ve perçin), Ejder Plaka (boynuzlu omuzluk + ejder burnu/boynuz + pul sıraları), Kemik (kemik dikenler + kaburga), Ejder Derisi (yüzgeç omuzluk + pul pul göğüs), Pullu (üst üste binen pul omuzluk ve bantlar), Paladin (kanat tüyü omuzluk + haç). Her zırh yine kendi dokusunu taşır.
- Headless Chrome'da Paladin ve Daelithra üzerinde 8 aile denendi (durağan poz). Telefonda ve gerçek animasyonda denenmedi; Paladin'de beyaz elbise göğüs plakasını kısmen örter.

### 9.265 Göğüslük, omuzluk, sırtlık zırhın GERÇEK modelinden
- Zırh GLB'si (`models/items/zirh_*.glb`) karakterin ölçüsüne oturtulur (tam takımlar boy ve omuz genişliğine, göğüslükler gövde yüksekliğine/omuz genişliğine göre), kask/boyun/kol altı/bacaklar atılır, geri kalan (göğüs, sırt, omuz) karakterin kendi iskeletine en yakın kemik parçalarına göre ağırlıklandırılıp `SkinnedMesh` olarak bağlanır; animasyonla birlikte hareket eder. Aynı sınıf+zırh için sonuç önbelleğe alınır.
- Kemer, önkol, uyluk, diz, incik parçaları prosedürel kalır ve zırhın doku ortalama rengini alır. Model yüklenene/oturana kadar eski prosedürel göğüslük/omuzluk yedek olarak çizilir. Kemik zırhında omuzluk yok olduğundan prosedürel omuzluk kalır.
- Headless Chrome'da Paladin ve Daelithra üzerinde Yıldız, Auric, Ağır Plaka, Ejder Plaka, Kemik, Ejder Derisi, Kızıl Pul denendi (durağan poz). Gerçek animasyonda/telefonda denenmedi; poligonu yüksek zırhlar (40k+ köşe) çok oyunculu ekranda mobilde ağır olabilir, gerekirse sadeleştirilir.

### 9.266 Köydeki NPC evleri: Çin salonu
- Yüklenen `chinese-hall.zip` (HZ116.fbx, 3 parça, 3 ayrı doku) `tools/fbxmulti2glb.py` ile tek GLB'ye çevrildi (`client/models/props/cin_salon.glb`, ~1,2 MB, doku 1024). Boy 6,4 m, önü (merdiven) +z'ye bakar.
- Atabis Köyü'nde dört ahşap han yerine dört Çin salonu: kuzeyde Market+Silahçı ve Zırhçı, güneyde Kâhin+Simyacı ve Depo+Demirci+Seyis. NPC konumları aynı kaldı (salonun önünde/içinde). Dış halkadaki iki köy evi de Çin salonuyla değiştirildi (merkeze bakar).
- Çarpışma: arka ve yan duvarlar engel, ön açık. Çöl köyü ve diğer haritalar değişmedi.
- Meshy modeli (kurbağa çıkartmalı taş blok) ve Voidfang kılıcı (siyah büyük kılıç) incelendi, oyuna eklenmedi.
- Headless Chrome'da yerleşim görüldü (gece/karanlık sahne); gerçek telefonda denenmedi.

### 9.267 İki yeni kanat: Mavi Ejder ve Altın Anka
- Yüklenen `dragon_wings_blue.glb` → **Mavi Ejder Kanadı** (`kanat_mavi_ejder`, lv 70, atk 32/hp 380/mp 200/def 14, ölçek 0,85): omuzdan aşağı sarkan kemikli mavi zarlı ejder kanadı. `tools/wingglb_split.py` ile sol/sağ düğümlere bölündü, kök omuz noktasına alındı, arkaya bakacak şekilde çevrildi (346 KB).
- Yüklenen `wing-379.zip` (SZ_Wing_233.fbx, iskeletli, alfa dokulu) → **Altın Anka Kanadı** (`kanat_altin_anka`, lv 75, atk 34/hp 400/mp 260/def 12, ölçek 1,4, melek gibi yukarı-aşağı çırpma): `tools/fbxwing2glb.py` ile dinlenme pozunda sabit mesh'e çevrildi (413 KB). İskelet animasyonu kullanılmadı.
- İkisi de boss düşürme listesinde (ağırlık 4); Kostümcüde satılmaz. `shared/items.json` yeniden üretildi.
- Headless Chrome'da basit gövde üzerinde boyut/duruş denendi; gerçek karakter ve telefonda denenmedi.
- `chinese-hall.zip` ikinci kez yüklenmiş; aynı dosya (9.266'daki salon).

### 9.268 Renkli iksir şişeleri ve Simyacı + iksir dağıtıcı
- "Dark magic potion" (CC-BY 4.0, r.m.kowalewski / Sketchfab) şişesi `tools/potion_variants.py` ile 6 renk varyantına çevrildi (`client/models/items/iksir_kirmizi|mavi|yesil|sari|mor|beyaz.glb`, ~540 KB, doku 512): sıvının (doygun piksellerin) tonu değiştirilir, kapak/sarmal/cam aynı kalır. Normal/ORM dokuları atıldı.
- İksirler rengine göre şişe seçer (`potionColorKey`): kırmızı (HP, el_guc), mavi (MP, el_hiz), yeşil (Yeşil İksir, el_can), sarı (Hız, EXP yüzüğü/şans eldiveni), mor (diğer), beyaz/gümüş (gri tonlu, el_savun). Envanter simgesi, yerdeki düşen eşya ve dükkân aynı modeli kullanır; eski tek şişe + renk boyama kaldırıldı.
- Yüklenen `potion-dispenser.zip` (endmodel1.fbx, 23 parça, 4 doku seti) `tools/fbxscene2glb.py` ile tek GLB'ye çevrildi (`client/models/props/iksir_makinesi.glb`, 1,2 MB, 3,4 m): kütük gövdeli iksir dağıtıcı. Zemin düzlemi atıldı, cam parçalarda saydamlık kullanılmadı.
- Simyacı Çin salonundan çıkarıldı; güney yolun kenarında açık alana (34,5 / 33,3) kondu, arkasında (z 37,2) iksir dağıtıcı var ve NPC'ye bakar.
- Atıf: Dark magic potion, r.m.kowalewski, CC-BY-4.0, https://sketchfab.com/3d-models/dark-magic-potion-f8f2974eb1a144e48559b0fd3944ce2d
- `dark-magic-potion.zip` (Vial_LP.fbx) aynı şişenin FBX kopyası; `magic-potion.zip` yalnız 7z içerik + doku, 7z açıcı olmadığı için kullanılmadı.
- Headless Chrome'da şişeler ve köydeki yerleşim denendi; envanter simgesi ve gerçek telefonda denenmedi.

### 9.269 Demirci açık alana, NPC aralıkları ve köy görsel iyileştirmesi
- **Demirci**: Çin salonundan çıkarıldı, açık alana (34,5 / 17,0) alındı; arkasında (34,5 / 13,3) `demirci_ocagi` modeli demirciye bakar. Eski ocak yeri (51; 34,8) salon içine düştüğü için taşındı (`tools/gen_data.py` decor). Güneydeki Simyacı ile birlikte iki açık alan NPC'si oldu.
- **NPC aralıkları**: salonlardaki NPC'ler arası 3,4 m yerine ~5,5 m (Market 12,4 / Silahçı 17,9; Depo 41,6 / Silahçı 50,4); Zırhçı ve Kâhin salonun ortasına çekildi.
- **Renk ve görünürlük (kış köyü)**: kar zemini bembeyaz yerine mavimsi tona çekildi (`#dde8f1`), güneş/ortam ışığı ve pozlama kısıldı (`env.js` snow mood: hi 0,82 / sun 1,65 / ex 0,94) — çatılar, taş yol, ahşap ve kar birbirinden ayrılıyor; sis [40,100] → [60,165] ve gökyüzü daha doygun mavi; uzak dağlar daha koyu mavi tepeli, karlı zirveli (derinlik).
- **Detaylar**: salon saçaklarında titreşen kırmızı kâğıt fenerler (ışık kaynağı yok, tek paylaşılan malzeme + `pulse`), bina diplerinde yumuşak kar birikintileri (paylaşılan geometri, yol bandına girmez), NPC alanlarında fıçı/sandık/odun yığını, giriş yollarında dört bayrak.
- Zaten var olan ve korunan: PBR ortam haritası, bake edilmiş zemin AO'su, PCF yumuşak gölge, ufuk dağları, kar yağışı, ağaç sallanması. Geometri, NPC mantığı, kontroller değişmedi. Poligon artışı küçük (~60 basit mesh).
- Yapılmayanlar (dürüstçe): pencere ışığı için salon dokusu işlenmedi (fenerler kullanıldı); ek post-process AO / bloom eklenmedi (mobil maliyet); LOD/instancing yeni eklenmedi; gerçek Android telefonda FPS ölçülmedi, yalnız headless Chrome'da bakıldı.

### 9.270 Mantar Muhafızı: Boss Vadisi 2'nin girişinde animasyonlu boss
- Yüklenen `mushroom_creature_fbx.zip` (iskeletli, 7 hareketli FBX, V2 BaseColor dokusu) `tools/fbxskin.py --meshworld` + `tools/fbxanim.py` ile derili GLB'ye çevrildi: `client/models/mobs/mantar.glb` (1,5 MB, 1024 doku, 33 deri kemiği, 14,7 bin üçgen). Blender çıkışında mesh ve iskelet 100× ölçekli düğümlerin altındaydı; `--meshworld` olmadan model 1/100 boyutunda ve bozuk çıkıyordu.
- Klipler: Idle, Idle2 (uzun bekleme), Walk, Run, Atk, Death, Death2. `models.js`: `mantar` (skel, boy 1,5 m; Death2 henüz kullanılmıyor).
- Yeni boss **Mantar Muhafızı** (`b2mantar`, ölçek 2,2, Kurbağa Reisi'nin 14 katı can, 1,5 katı saldırı, mor aura, öteki boss'lar gibi telegraflı Treant yapay zekâsı): Boss Vadisi 2'de doğuş noktasının hemen önünde (25, 24). Haritanın diğer boss'ları eski yerlerinde kalsın diye `bossSpots` açıkça yazıldı (eski otomatik noktalar aynı sırayla).
- Headless Chrome'da altı kare (bekle, yürü, koş, saldır x2, ölüm) denendi; oyunda canlı dövüş, hasar ve düşme listesi (kurbağa boss'unun düşme tablosunu kullanır) telefonda denenmedi. Emissive doku (parlayan kısımlar) kullanılmadı.

### 9.271 Şeytani Örümcek: Boss Vadisi 2 girişinde ikinci animasyonlu boss
- `Idle.fbx` (Demonic Spider, 68 kemik, 21 bin köşe, tek hareket: Idle) + gövde/el dokuları → `client/models/mobs/orumcek.glb` (1,4 MB; `glbslim` ile 106 bin köşeden ~10 bine indi, doku 1024).
- Dosyanın santimetre/ölçek kaydı yanlış olduğu için `tools/fbxskin.py` ve `tools/fbxanim.py`'ye `UNIT=<çarpan>` ortam değişkeni eklendi (burada `UNIT=0.01 ... --meshworld`); `DBG=1` bağlama matrislerini döker.
- `models.js`: `orumcek` (skel, boy 1,0 m; yalnız Idle var, yürüme/koşma/saldırı da Idle kullanır, Galiark gibi).
- Yeni boss **Şeytani Örümcek** (`b2orumcek`, ölçek 2,2, Kurbağa Reisi'nin 14 katı can, kırmızı aura, telegraflı boss yapay zekâsı). Girişte Mantar Muhafızı'nın yanında (18, 25) doğar; `bosses`/`bossSpots` listelerine 2. sıraya eklendi (öteki boss'ların noktaları aynı kaldı).
- Headless Chrome'da üç karelik Idle ve üstten bakış denendi (yüzü +z); oyunda canlı dövüş ve boyut gerçek telefonda denenmedi.

### 9.272 Örümcek kıskaç vuruşu, Mantar zehir tükürüğü
- **Şeytani Örümcek:** boss yumruk yeteneğinde iki kıskaç (`arm_L/R_biped1`) başın üstüne kalkar, son 130 ms'de sertçe iner, gövde çöker; temas anında kırmızı yer çarpması + şok dalgası + kamera sarsıntısı (`clawStrike`/`clawAnimate`, `game.js`). Modelde saldırı klibi olmadığı için kemikler kodla oynatılır.
- **Mantar Muhafızı:** tüm yetenekleri (`bossCfg.theme = 'poison'`) yeşil zehir olur: ağzından (`mixamorigHead`) yeşil damlacık akıntısı hedefe fırlar, `Atk` klibi oynar, düşünce zehir bulutu + yeşil şok dalgası (vine: üç noktaya, root: çizgi boyunca, burst: büyük bulut). Uyarı diski yeşil (`teleDisc` renk parametresi aldı).
- `tools/gen_data.py`: iki boss için `bossCfg` (fw 2,6 / 4,0). Hasar alanları öteki boss'larla aynı sunucu mantığı.
- Sayfa yüklemesi headless Chrome'da hatasız; efektlerin görünüşü ve zamanlaması gerçek oyunda/telefonda denenmedi.

### 9.273 Yüz maskeleri (4 adet): karakterin yüzüne ölçüye göre oturur
- Yeni eşya yuvası **Maske** (envanterde ayakkabının yanı; `EQUIP_SLOTS` sonuna `mask` eklendi, `looks()` ile herkese görünür). Modeller `client/models/items/mask_{hayalet,kral,kemik,golge}.glb` (`tools/maskprep.py` ile yüz +z'ye döndürülüp genişlik 1'e ölçeklendi; en ağırı 218 bin üçgenden ~20 bine indirildi, doku 512; toplam 3,3 MB).
- Eşyalar: Hayalet Yüz Maskesi (Sv. 20), Bronz Kral Maskesi (40), Kemik Maskesi (60), Gölge Maskesi (80). Her biri **delici vuruş +%2 ve kritik vuruş +%2** verir (`bonus`, ipucunda görünür). Sadece boss'lardan düşer (%0,15–0,4).
- `client/js/entities/mask.js` (`fitMask`): maske `Head` kemiğine bağlanır; ölçüm bağlama duruşunda, deri uygulanmış köşelerle (kafanın en ön %30'luk dilimi) yapılıp maske genişliğe/yüksekliğe göre büyütülür ve yüzün önüne konur; anlık animasyon duruşu etkilemez. `MASK_FIT`: sınıfa özel ince ayar (Elf, Savaşçı). 10 sınıfın hepsi başsız-kadraj render'ıyla denendi (Okçu ve İmparatoriçe kasklı, İblis ejder yüzlü: maske yüze/kaskın önüne gelir).
- Test edilmeyen: gerçek oyunda yetenek/boss düşme oranı, telefonda FPS, saldırı/koşu animasyonlarında maskenin duruşu. Deneme için GM: `/esya maske_kral`.

### 9.274 Ayakkabı kaldırıldı, GM rozeti resim, sohbet balonu, Anka kanadı
- **Ayakkabı sistemi silindi**: yuva (`EQUIP_SLOTS`, `GEAR_SLOTS`, set, efsun listeleri, kit, zindan ödülü), eşya üretimi (`gen_data.py` GEAR) ve arayüz düğmesi çıkarıldı. Eski kayıtlardaki `shoes*` eşyaları girişte "bilinmeyen anahtar" olarak atılır (karşılığı iade edilmez).
- **GM rozeti**: `client/img/gm.png` (kırmızı-altın GM yazısı) altın taç/yazı yerine kullanılıyor.
- **Sohbet balonu**: herkese açık sohbette yazılan mesaj oyuncunun başının üstünde 4-7 sn görünür (`chatBubble`, sunucu `chat` olayına `id` eklendi). Grup/lonca mesajları balon çıkarmaz.
- **Altın Anka Kanadı** seviye şartı 75 → 1 (kuşanma engeli seviye şartıydı olabilir; kodda başka engel bulunamadı).
- Maske: varsayılan ölçek 1.06→1.02, öne konum 0.40→0.46 (yüze biraz daha yapışık). Telefonda gözle doğrulanmadı.
- Test edilmeyen: gerçek sunucu/telefon; balonun kalabalıkta okunurluğu.

### 9.275 Admin panelinden GM ata / al
- Oyuncu sayfasında **GM yap / GM'liğini al** düğmesi (`POST /api/admin/gm`). Liste veritabanında `settings.gm_names` altında saklanır, açılışta `config.gmNames`'e eklenir; `.env GM_NAMES` hâlâ geçerli (oradakiler panelden alınamaz). Oyundaki oyuncu yeniden girsin diye oyundan atılır.
- Test edilmeyen: gerçek veritabanı (sunucu kodu burada çalışmıyor, sadece söz dizimi denendi).

### 9.276 GM rozeti: yeni logo (taçlı, ejderhalı) + animasyon
- `client/img/gm.png` yenilendi; rozet hafifçe süzülür, parıltısı nabız gibi atar ve logonun şekli içinde bir ışık şeridi gezer (CSS `mask`, yalnızca CSS). Telefonda gözle denenmedi.

### 9.277 Boss gerçek kol vuruşu (iskelet üzerinde procedural IK) + geri savurma
- Yeni `client/js/entities/slam.js`: modeli ve hazır animasyonları değiştirmeden, her karede mixer'dan sonra iskelet kemiklerini döndürür. Zincir: omurga (geri yaslan → öne çök, omuz burulması) → üst kol → ön kol → el (iki kemikli IK, dünya uzayında, dirsek kutup noktasına bükülür), dizler bükülür (çömelme, ayak yerinde kalır). Zaman çizelgesi: hazırlık (geri yaslanma, kol omuzdan yukarı) → tepe (hafif titreme) → son ~190 ms'de hızlanarak iniş → temas anı (`D`, sunucudaki hasar anıyla aynı) → kısa bekleme → toparlanma.
- Kollar kısa olduğundan gövde öne eğilir, vuruşta kol en çok %50 uzar (yumruk iri görünür) ve hedef çok uzaksa boss ≤2,2 m öne atılır. El ve dirsek zemin yüksekliğinin altına inmez (zemine girmez).
- Efekt elin değdiği anda ve **elin konumunda** çıkar (`fx.handSlam`, mevcut parçalardan: yarıklar, kırmızı-turuncu şok halkaları, havaya uçan taşlar, toz bulutu, ışık patlaması, kamera sarsıntısı).
- Sunucu (`treant.js`): hasar temas anında; iç halkada %20, dış halkada %8 + merkezden dışa geri savurma (3,6 m / 1,6 m, `knock` olayı); istemci yumuşakça kayar ve hafif sıçrar.
- Uygulanan: Treant AI'lı, sağ kol zinciri (Mixamo, Bip001, Devil/İblis vb.) bulunan iskeletli boss'lar (İblis, Boynuzlu Şeytan, Kurt Adam, Sakura Ejderi, Uzaylı, Dragona, Galiark, Kurbağa, Sırtlan, Ateş Tükürgeç...). Hâlâ kendi animasyonu olanlar: Golem, Mantar, Şeytani Örümcek, Treant tipi modeller.
- Test: başsız Chrome'da İblis, Boynuzlu Şeytan, Dragona, Uzaylı üzerinde kare kare görüntü (el zemine 0,08–0,45 m yaklaşıyor). Telefonda/gerçek oyunda ve sunucu knockback'inde denenmedi.

### 9.278 Kızıl Savaş Atı (yeni boss, Boss Vadisi 2)
- Yüklenen `Idle.fbx` (at, 34 deri kemiği, yalnız Idle klibi) + dokular: `UNIT=0.01 fbxskin.py --meshworld` → `fbxanim.py` → `glbslim.py --cell 0.0015 --tex 1024`; `client/models/mobs/tekboynuz.glb` (0,44 MB, +z öne bakar). `models.js`: `tekboynuz` (kind `skel`, size 1.7).
- `gen_data.py`: boss `b2at` (Kızıl Savaş Atı, Kurbağa tabanlı, hp×14, ölçek 2.4, ateş auralı), Treant yapay zekâlı, `bossCfg {theme:'fire', dash:True}` (Cerberus gibi çizgi boyunca ileri hamle). Boss Vadisi 2'de ikinci Cerberus yerine bu boss geldi (son boss noktası). Yürüme/saldırı klibi olmadığından hareket sırasında Idle oynar; atın kafasında boynuz yok (model düz at).
- Test: başsız Chrome'da 4 açıdan görüntü alındı; oyunda/telefonda denenmedi.

### 9.279 Kızıl Savaş Atı bineği, Dragona'nın silahı gitti + zehir, boss vuruş hissi, Kızıl Fırtına sadeleşti
- **Binek**: `savasati_muhru` (Kızıl Savaş Atı Mührü, Sv. 40, Kızıl Savaş Atı boss'undan %8) → `MOUNTS.savasati` (`tekboynuz.glb`, yalnız Idle klibi: koşarken bacaklar yürümez). Binme/inme, ikon, binek düğmesi, depo yasağı, GM kiti ve savaş atı görevi kontrolleri diğer binekler gibi.
- **Dragona Savaşçısı**: elindeki kılıç kaldırıldı; yumruğu gerçek kol vuruşu (9.277), diğer yetenekleri (sarmaşık, çizgi, patlama) ağzından zehir tükürerek (`poisonCast`; kafa kemiği `Bip001-Head`, ağız biraz önde).
- **Vuruş hissi (tüm boss'lar)**: boss'un darbesi karaktere değince kırmızı ekran kenarı, güçlü kamera sarsıntısı, titreşim (telefonda), 1,25 m geri kayma, temas kıvılcımı/halkası (`bossHitFeel`; Treant AI'lı boss'lar için sunucu `bossHit` olayı yollar).
- **Kızıl Fırtına (Daelithra)**: bitişteki kırmızı uçan taşlar ve yerde kalan kızıl dikenler kaldırıldı; kasmayı azaltmak için parçacık/şok dalgası/yarık/şimşek sayıları düşürüldü, ikinci iz ve ek hilal dalgaları yalnız güçlü cihazda.
- Test: sözdizimi + önceki görsel testler; telefonda ve sunucuda denenmedi.

### 9.280 Dragona Savaşçısı gerçekten elle vuruyor
- Sebep: Dragona boss işaretli olmadığı için Treant yapay zekâsını almıyor, düz yaratık vuruşu yapıyordu (kılıç gidince hiçbir şey görünmüyordu). Artık `treant` + `bossCfg {theme dark, fw 2.6, dmg 0.5}`: yakında elini kaldırıp yere/karaktere vurur (9.277 kol IK, geri savurma, ekran hissi), diğer yetenekleri ağzından zehir tükürerek yapar. Telefonda denenmedi.

### 9.281 Dragona: sol elle sert vuruş + ağzından zehir
- `slam.js`: `makeSlamRig(root, left)` sol kol zinciri (Bip001 L UpperArm vb.), sol kolda burulma işareti ters; `s.hard` ile daha kısa/hızlı iniş (120 ms) ve %60'a kadar kol uzaması.
- Dragona yumruğu: sol el kalkıp yere sertçe iner, yeşil el darbesi + kamera sarsıntısı + zehir bulutu; darbeden hemen önce ağzından zehir fırlatır (`poisonSpit`). Diğer yetenekleri zaten ağızdan zehir.
- Test: başsız Chrome'da sol kol kalkıp iniyor (görsel doğrulandı); gerçek oyunda/telefonda denenmedi.

### 9.282 Klasik Metin2 +9 silah parlaması
- Mevcut +9 sistemi (`weaponAuraOf`, `addGlowShell`, `updateAuras`) yeniden ayarlandı, yeni sistem yazılmadı. Kaldırıldı: şimşek ağları ve dönen enerji halkaları.
- Yeni görünüm: silahın kendi rengine yakın, beyaza çalan renk; ince ama yoğun iç ışık kabuğu (1,045×) + kenarlardan yayılan yumuşak dış hale (1,11×); yavaş nefes alma ve iki renk arasında akan ışık; bıçak boyunca yükselen küçük kıvılcımlar; hep açık.
- Saldırı/vuruş/büyü sırasında parlama ve kıvılcım sayısı kısa süre artar, sonra yumuşakça söner (`wa.boost`).
- Efekt silah mesh'ine bağlı, animasyonla birlikte hareket eder; zırh/vücut parlamaz. Mobilde ek maliyet: +9 silah başına bir ek kabuk. Telefonda denenmedi.

### 9.283 +9 parlaması belirginleştirildi
- Önceki ayar fazla silikti (iç kabuk opaklığı 0,07). İç kabuk 1,1×/0,5 opaklık, dış hale 1,26×, bıçak boyunca yumuşak ışık sprite'ı (0,2–0,3) güçlendirildi; saldırıda daha da artar.

### 9.284 Boss yumrukları: 4 kemik animasyonlu saldırı
- `slam.js` dört kipe ayrıldı (mixer'dan sonra kemik + IK, hazır klip yok): **down** (tek kol yukarıdan), **double** (iki kol birlikte kalkar, öne eğilir, iki yumruk yan yana iner), **sweep** (gövde yana burulur, kol geri çekilir, bütün gövdeyle yatay yumruk, devam edip toparlanır), **stomp** (bir ayak dizden bükülerek kalkar, sertçe basar, boss çevresinden dışa şok dalgası). Hepsinde hazırlık → vuruş → toparlanma; omurga, kalça/diz, omuz-dirsek-bilek birlikte çalışır.
- Sunucu (`treant.js`): `bossCfg.moves` olan boss'lar yumruğu sırayla down → double → sweep → stomp yapar; her kipin kendi alanı/süresi/hasarı var (çift: büyük alan, yatay: önde daire, ayak: boss etrafında geniş halka). Hasar yalnız temas anında (`delay` sonunda). `trCast.mv` istemciye gider; telegraf dairesi hasar alanıyla aynı.
- Etkin boss'lar (iki kol iskeleti doğrulananlar): Dragona Savaşçısı, Uzaylı (lb_uzayli), Sırtlan (lb_sirtlan). Diğer boss'lar eski yumruğunu korur.
- Test: başsız Chrome'da dragona için dört kipin kareleri görüldü; Uzaylı/Sırtlan için yalnız iskelet bulundu; telefonda ve sunucuda denenmedi.

### 9.285 Ölüm animasyonu + Şövalye "Öfke" yeteneği
- Kullanıcının getirdiği iki Unreal-iskeletli animasyon (`Hit - landing impact`, `Action - monster transformation`) mesh'ten arındırılıp `client/models/anim/kq_olum.glb` (88 KB) ve `kq_ofke.glb` (149 KB) oldu; mevcut KinemIQ klipleriyle aynı yoldan (`kqClips` → `retargetClips`) bütün sınıf modellerine uyarlanıyor.
- **Ölüm**: karakter ölünce `Death` klibi bir kez oynar (geriye savrulup sırtüstü düşer), son karede yatar; eskiden model 90° yatırılıyordu, klip yoksa hâlâ o eski yatış kullanılır. Dirilince bekleme/koşuya geçer. Başka oyuncuların ölümünde de aynı.
- **Öfke** (`s_ofke`, Şövalye 5. yetenek): 30 sn saldırı gücü (+15 +6/sv), saldırı hızı +%15, hareket hızı +%10; 40 mana, 60 sn bekleme. Yetenek `Rage` klibini (2,2 sn çömelip kükreme) oynatır; kızıl halka/kubbe, kükreme anında şok dalgası ve kamera sarsıntısı.
- Başsız Chrome'da iki klip kare kare doğrulandı (ölüm: sırtüstü düşüş; öfke: çömelme-kasılma). Oyunda/telefonda denenmedi.

### 9.286 Sakura Ejderi: uçan binek + kemikli binek düzeltmesi
- **Sakura Ejderi Mührü** (`ejder_muhru`, Sv. 60): Boss Vadisi'ndeki Sakura Ejderi'nden %5 düşer; GM kitinde de var. Kullanınca ejdere biner, yerden ~2,2 m yükselip havada süzülür (hafif iniş-çıkış, hareket ederken pembe toz izi). Üstünde saldırı/beceri kullanılır, mühür depoya konmaz.
- Yükselme yalnız görseldir: konum ve çarpışma yine yerdeki x/z ile sunucuda, yani duvarın/sınırın üstünden geçilmez. Ejderin ayrı bir uçuş klibi yok; bekleme `Idle`, hareket `Run` klibiyle oynar.
- **Hata düzeltmesi**: kemikli binekler (`kind: 'skel'`, Kızıl Savaş Atı ve ejder) `attachMountModel`'de kemiksiz-model yoluyla (`animatedInstance`) yükleniyordu; artık `skelInstance` ile gerçek klipleriyle yüklenir.
- Oturuş yeri başsız Chrome'da kapsül biniciyle ayarlandı (sırtta, kanat kökünün arkasında); gerçek karakterle denenmedi.

### 9.287 Boss Vadisi 1 ve 2'nin boss'ları belirlendi
- **Boss Vadisi** (1): Ateş Tükürgeci, Galiark Kraliçesi, Sırtlan Reisi Kahkaha, Mantar Muhafızı (her biri 6) + Sakura Ejderi ×2 (ejder bineğinin düştüğü yer; eskiden hiçbir haritada doğmuyordu). Eski Hiçlik/Ejder Muhafızı/Kobra/Gulyabani/Daelithra kaldırıldı; giriş nöbetçisi 5 Dragona Savaşçısı duruyor.
- **Boss Vadisi 2**: Şeytani Örümcek, Alev İblisi, İblis Muhafızı, Boynuzlu Bataklık Kurbağası (her biri 3) + Kızıl Savaş Atı ×1 (bineğin düştüğü boss; `ALLOWED_BOSSES`'a eklenmediği için şimdiye dek hiç doğmuyordu, düzeltildi). Golem, Treant, Magma, Cerberus, Mantar kaldırıldı.
- Yeni boss'lar (`b1ates`, `b2alev`, `b2iblis`): sıradan yaratıkların büyütülmüş, HP×14 iskeletli hâli; Treant saldırı yapay zekâsı genel döngüden gelir.

### 9.288 Sihirli Asa parıltısı tüm +9 silahlara
- `p.plusSpec`: +9 silahların (asa ve yay hariç; çift hançerde iki el) ucunda Sihirli Asa'nın `staffMagic` efekti (`big`: dönen iki ışık noktası, altın/beyaz kıvılcımlar, tepede yıldız parlaması, bıçak boyunca akan kıvılcım) +9 parlama rengiyle sürekli çalışır. Kalite ölçeği (`FXQ`) ve uzaklık sınırı (30 m) geçerli. Telefonda denenmedi; yay ve zırhlara uygulanmadı.

### 9.289 At kişnemesi
- `audio.js` `horseNeigh(pos)`: kodla üretilen (dosyasız) at sesi — yükselen çığlık, tepede titreme, düşüş ve burun soluğu. At ve Kızıl Savaş Atı'na binen herkes için bindikten ~2 sn sonra ve sonra dakikada bir çalar (başkalarında uzaklığa göre kısılır, 40 m). Ses gerçek bir kayıt değil, sentezdir; telefonda denenmedi.

### 9.290 Ejder biniciyi oturttu, savaş atı adım atıyor
- **Sakura Ejderi**: biniciyi sırtın alt kısmına oturtmak için `riderY` 1,25 → 0,7; uçuş yüksekliği 2,2 → 3,0 m.
- **Kızıl Savaş Atı**: modelde yalnız `Idle` klibi olduğu için bacaklar kıpırdamıyordu. `skelInstance`'a `spec.gait` eklendi: hareket ederken bacak kemikleri (LThigh/LForeleg, RThigh/RForeleg, BLThigh/BLThigh2, BRThigh/BRThigh2) çapraz olarak ileri-geri sallanır, ileri savrulurken alt bacak dizden bükülür. Başsız Chrome'da bacakların hareketi görüldü; telefonda denenmedi.

### 9.291 Öfke ve ölüm animasyonu düzeldi
- `kq_ofke` / `kq_olum` klipleri Unreal kemik adları (`pelvis`, `thigh_l`…) taşıyordu; oyun mixamo adlarıyla eşlediği için yalnız baş hareket ediyor, karakter boş duruyordu. Yükleme sırasında adlar mixamo karşılıklarına çevriliyor (`ue2mx`). Başsız Chrome'da savaşçı modelinde çömelme/kasılma doğru oynuyor; telefonda denenmedi.

### 9.292 Bosslar baş üstünden aşağı vurur
- Yalnız `Idle` klibi olan yaratıklar (Galiark Kraliçesi, Dragona, Kurt Adam, Kızıl Savaş Atı, Şeytani Örümcek) vururken Idle klibini baştan oynatıp sıçrıyordu. Artık kodla doğal bir vuruş yapıyorlar: gövde geriye gerilir (silah başın üstünde), hızla öne-aşağı çöker, kısa kalır, yerine döner (`skelInstance` içinde `chop`, `chopDur`/`chopPitch` ile ayarlanır). Başsız Chrome'da Galiark ile bakıldı; telefonda ve silahın gerçek konumuyla denenmedi.

### 9.293 Ölüm animasyonları, ejder duruşu
- **Karakter ölümü**: `kq_olum.glb` artık `Death02` (0,9 sn sendeleme); klip bitince karakter sırtüstü yere yıkılır.
- **Boss ölümü**: bosslar (kendi ölüm klibi olmayanlar) artık yana değil geriye doğru, 1,6 sn'de yumuşakça sırtüstü düşer. "Death – fall backwards" klibi yalnız insansı iskelete oturduğu için bosslara kodla aynı hareket verildi.
- **Sakura Ejderi (binek)**: yürüme/koşma klipleri ejderi dikilip yukarı baktırıyordu; hareketteyken de dengeli duran `Idle` klibi kullanılıyor.
- Telefonda denenmedi; klipler başsız Chrome'da görüldü. Death02'nin son karesi ayakta ve eğik kalıyor, o yüzden yıkılma kodla eklendi.

### 9.294 Boss vuruşları eski haline döndü
- 9.292'deki kodla "baş üstünden vurma" hareketi varsayılan olarak kapatıldı (`spec.chop === true` ile açılır). Tüm bosslar kendi saldırı animasyon/özelliklerini aynen koruyor.

### 9.295 Hayvan/ejder bosslar doğal vuruş yapar
- Tüm boss'lara otomatik verilen telegraflı "sütun/ışın" yapay zekâsı hayvan ve ejder boss'larda saçma görünüyordu (kurt başına dev ateş sütunu vb.). Artık şu modeller bu yapay zekâdan hariç, normal ısırık/pençe vuruşu yapar: Sırtlan Reisi, Kar Leoparı, Yünlü Mamut, Kurbağalar, Kaplumbağa, Kertenkele, Gölge/Demon/Cadı Ejderi (`BEAST_MODELS`, gen_data.py). İnsansı/golem/örümcek/Treant tipi boss'lar eskisi gibi.
- Sunucuda çalıştırılmadı; veri üretildi ve `node --check` geçti.

### 9.296 Tüm boss'lar doğal vuruş
- Otomatik boss yapay zekâsı (yer telegrafı, ışık sütunu, yay şeklinde uyarı, yumruk varyantları) kapatıldı (`AUTO_BOSS_AI = False`): Uzaylı Avcı, Sırtlan Reisi, Buz/Golem/Leopar/Mamut, Kurbağa, Kaplumbağa, Ejderler, Ateş/Alev/İblis boss'ları artık kendi modellerinin normal saldırısını yapar. Elle tasarlı kalanlar: Dragona, Mantar Muhafızı (ağızdan zehir), Şeytani Örümcek, Kızıl Savaş Atı, Treant, Magma, Cerberus.
- Sunucuda denenmedi.

### 9.297 Bosslar yakından vurur
- Boss saldırı menzili gövde boyuna göre kısaltıldı (`min(menzil, max(1.8, 0.9 + 0.55·ölçek))`): ör. Uzaylı Avcı 4,0 → 2,2 m, Sırtlan 3,6 → 2,3 m. Menzilli/nefesli boss'lar (Cadı/Demon Ejder, Dünya Boss'u, Zindan Kraliçesi) ve elle tasarlı treant tipleri değişmedi. Sunucuda denenmedi.

### 9.298 Binek oturma sistemi
- Her bineğin sırtı gerçek karakter (savaşçı iskeleti, 1,8 m) ve oyundaki `applyRide` pozu ile başsız Chrome'da ölçülüp yeniden ayarlandı: kalça kemiği omurga hizasının ~7 cm üstünde (içine gömülmez, havada kalmaz), bacaklar sağ/sol yana sarkar. Yeni `riderY` / `spread`: At 0.64/0.8, Kaplan 0.36/0.8, Raptor 0.30/0.45, Savaş Atı 0.45/0.35, Mamut 2.85/0.35, Sakura Ejderi 1.6/0.6 (riderZ 0.25: boyun dibi, kanatların arası).
- Kaplan, Savaş Atı ve Sakura Ejderi modelleri x ekseninde ortada değildi (0,05–0,45 m); `offX` ile gövde ortası biniciye hizalandı.
- Binek yürürken/koşarken sekince (`holder.position.y`) biniciyi de aynı miktar taşır (`p.horse.seatY` → `riderBaseY`).
- Telefonda ve gerçek zırhlı sınıflarda denenmedi; ölçüm Şövalye iskeletiyle yapıldı (diğer sınıflar `hipHeight` düzeltmesiyle aynı kalçaya oturur). Yana yatma (roll) senkronu eklenmedi.

### 9.299 Alt kısayol çubuğu
- Ekranın altında, joystick ile iksir tuşları arasında, ana menüdeki 18 bölümün hepsi için yuvarlak altın simgeler (Karakter, Beceriler, Görevler, Evcil hayvan, Kanat, Lonca, Zindan, Etkinlikler, Arkadaşlar, Sıralama, Başarımlar, Meslekler, Depo, Pazar, Nesne Market, Rehberler, Ayarlar). Yana kaydırılır; simgeler kendi çizimimiz (SVG). Dokununca menüdeki aynı işi yapar; Görevler/Karakter/Beceriler bildirim sayısı üstünde görünür. Sohbet kutusu çubuğun üstüne alındı.
- Yalnız sahte bir sayfada (başsız Chrome, 780×360) görüntüsü kontrol edildi; oyunda ve telefonda denenmedi.

### 9.300 Silah zincirlerinden dönüşüm kaldırma
- Kristal Kılıç zinciri: Kristal Kılıç, Ayaz Büyük Kılıcı ve Mor Kılıç kaldırıldı (zincir Kızıl Kılıç'la başlar, metinden o düşer).
- Kor Pala zinciri: Kryven Kılıcı (7. basamak) kaldırıldı.
- Hançer zinciri: Katana, Lav Kılıcı, Gece Taşı Kılıcı basamakları siteden çıkarıldı (oyunda zaten Magma Hançeri'yle başlıyordu).
- Hem `tools/gen_data.py` hem `client/site.html`. Kristal Kılıç yalnız Savaşçı başlangıç silahı olarak kaldı, evrilmez.

### 9.301 HUD düzeni
- Alt kısayol çubuğu yalnız Karakter (güç artırma), Görevler ve Etkinlikler.
- Yang kutusunun üstünde EP (tecrübe) miktarı: `EP şimdiki / gereken`.
- Kırmızı ve mavi iksir düğmelerinde gerçek şişe resmi.
- Sol üst kutuda seviye yerine karakterin yüz resmi (8 sn'de bir yenilenir, binekteyken değişmez); seviye köşede küçük.
- Ejder binek: gövde/boyun/baş animasyon izleri atıldı, kanatlar ve kuyruk Walk klibiyle yeniden çırpılıyor, baş yukarı kalkmıyor.

### 9.302 Ejder binek: tüm animasyonlar
- Yürürken Walk, koşarken Run (baş/boyun/gövde izleri hâlâ atılı); ejder saldırı (vurma) klibi oynatmaz; beceri kullanınca Fire veya Roar, boşta dururken ara sıra Roar.

### 9.303 Kapı görseli kaldırıldı, ejder yatay uçuş
- Geçit kapılarının (taş çerçeve + mavi alan) görseli her haritada gizlendi; geçit hâlâ konum ve yazıyla çalışır.
- Ejder binek: model öne 34° yatırıldı (`spec.pitch`), daha yüksekte (4.2 m) uçar; biniciyi sırtın ortasına oturtacak şekilde riderY/riderZ ayarlandı (test sahnesinde ölçüldü).

### 9.304 Taş kapı, Anka Kuşu bineği, Fennek Tilkisi peti
- Geçit kapıları artık kullanıcının taş kapı modeli (`models/mobs/tas_kapi.glb`, FBX'ten `tools/fbxmesh2glb.py` ile; dış doku argümanı eklendi).
- Anka Kuşu bineği: `Anka Kuşu Mührü` (`anka_muhru`). Statik model `tools/anka2glb.py` ile gövde/sol kanat/sağ kanat/kuyruk düğümlerine bölündü (3,5 MB), kanat ve kuyruk kodla çırpılır (`ankaInstance`). Havada süzülür (Sakura Ejderi gibi). Galiark, Ateş Tükürgeci, Sırtlan Reisi, Uzaylı Avcı, Mantar Muhafızı bosslarından %2, Sakura Ejderi'nden %4 düşer; GM kitinde de var.
- Fennek Tilkisi (`pet_fennec`): iskeletli+animasyonlu model, Fennek Çöl Çevikliği becerisi (kaçınma), Nesne Market'te 200, pet kutusundan da çıkar.

### 9.305 Tapınak Meydanı haritası, ışınlanma taşı
- Yeni harita **Tapınak Meydanı** (id 30, sona eklendi; mevcut harita kimlikleri değişmedi): kullanıcının oyulmuş daire tapınağı (`p_112_engrave.fbx`, `tools/fbxscene2glb.py` yeni `ZUP=1` ayarıyla → `client/models/maps/tapinak.glb`, yürünecek ızgara `tapinak.json`, ölçek 3). Güvenli, yaratıksız; Işınlayıcı NPC'si ortada, Işınlayıcı listesinden girilir ve çıkılır (sunucu `isinlayici` kuralına `tapinak` bayrağı eklendi).
- `portal - rock study.glb` (ışınlanma taşı, `models/props/isinlanma_tasi.glb`, 1,2 MB): her Işınlayıcı NPC'sinin arkasına (köy, Taş Ocağı, Slavica, yeni Tapınak) konur.

### 9.306 Valak (boss) ve Valak Vadisi (harita)
- **Valak** (Sv. 112): kullanıcının `Valak.fbx` modeli (`tools/fbxskin.py` + `tools/fbxanim.py`, 2,8 MB). FBX'te tek klip (2,3 sn saldırı) var; boşta ilk karede durur, yürürken/saldırırken aynı klip oynar. Yürüme/boşta klipleri gelirse eklenir. %4 Anka Kuşu Mührü düşürür.
- **Valak Vadisi** (harita id 31, sona eklendi; mevcut haritalar değişmedi, Sv. 100+): Blender "terrain distribute" sahnesi (352 MB, 1,4 M üçgen) `tools/terrain2glb.py` ile 7 MB'a (~150 bin üçgen) indirildi: zemin, 6 kaya grubu, 1 çalı grubu; yürünecek ızgara `valak_vadisi.json` (ölçek 2,5). Ortada Valak, güney girişte Işınlayıcı. Işınlayıcı kuralına `tpOk` bayrağı (`tapinak` bayrağının yerine) eklendi.

### 9.307 Leviathan (binek)
- **Leviathan** (FF7 Remake su ejderi, 99 MB GLB → 8,6 MB): `tools/glbslim.py` + yeni `tools/glbanimslim.py` (her 8. anahtar kare kalır, sabit izler atılır). Model dikey durduğu için `pitch 1.4` ile yatırıldı; uçan binek (`fly 3.0`). Klipler: boşta/yürü/koş = Idle, `fire` = Su Topu, `roar` = Enerji Toplama, `hit` = Kuyruk Savurma.
- **Leviathan Mührü** (`leviathan_muhru`): Valak'tan %3 düşer; GM kitine de eklendi. Mühür önceliği: Leviathan > Anka > Ejder > …

### 9.308 Parlayan Mantar (Boss Vadisi süsü)
- `client/models/props/parlak_mantar.glb` (0,75 MB, 17 MB'tan; parlama için emissive 7,3×). `MODEL_PROPS.parlak_mantar` (1,8 m, boyu rastgele ±%35); Boss Vadisi (`demon`) ve Kadim Boss Vadisi (`dragon_valley`) temalarına 16'şar adet.

### 9.309 Mavi iksir modeli
- Kullanıcının `alchemical_potion.glb` (156 MB, 16 adet 4K doku) şişesi `glbslim --tex 512` + `glbstatic --cell 0.015` ile 2,8 MB'a indirildi (~58 bin üçgen). Sıvı, kristal ve madalyon parıltısı yeşilden maviye çevrildi. `client/models/items/iksir_mavi.glb` yerine kondu (tüm Mavi İksirler: p_mp1–p_mp4); eski dosya git geçmişinde.

### 9.310 Beyaz Melek Kanadı
- `client/models/wings/kanat_beyaz_melek.glb` (2,4 MB): kullanıcının `angel_wings.glb` (28 bin üçgen, tüylü) modeli, `glbslim --tex 512`; `sol`/`sag` düğümlerine bölündü, pivot omuz hizası. Eşya `kanat_beyaz_melek` (Sv. 75, ölçek 1.3, Kostümcü + boss kanat düşmesi %4 ağırlık).

### 9.311 Lunagaron (pet), Kızgın Rüzgâr (binek), Mantis + Bahamut (boss), Ateş Metini
- **Lunagaron** (`pet_lunagaron`, Sv. –, saldırı +55, kritik +%6, Ay Pençesi becerisi, Pet Yumurtası kutusunda ve premium 420): `lunagaron.glb` 2,1 MB, tek klip (duruşta ilk karede durur, yürürken oynar).
- **Seething Wind** → **Kızgın Rüzgâr Mührü** (`seething_muhru`, binek `seething`, uçan): `seething.glb` 2,2 MB (animasyonlar seyreltildi); klipler: uçuş (boşta/yürü/koş), Atk1 (ateş), Atk2 (kükreme), Dive (hasar). Mantis ve Bahamut'tan %3 düşer; GM kitinde.
- **Gölge Alev Mantisi** (Sv. 114) ve **Bahamut** (FFX kırmızı, Sv. 118, menzilli): Valak Vadisi'nde (harita 31) Valak'ın yanında. Mantis klipleri adsız olduğu için tahmini eşlendi (C8 boşta, C6 yürü, C3/C4 saldırı, C7 hasar, C0 kükreme).
- **Ateş Metini**: Volkan Metin Ovası'ndaki taşların %40'ı, Firestone ateş golemi modeliyle (`ates_tasi.glb`) çıkar; ganimet normal taşla aynı (`kind: 'ates'`).

### 9.311c Ateş Metini: kolsuz + efektli
- Kemikli Firestone modelinde omuz/üst kol kemikleri küçültüldü (kolsuz gövde), animasyon klibi oynar; Kabak Metini gibi gövdeden/tepeden alev ve kıvılcım yükselir (`kind: 'ates'`).

### 9.312 Cehennem Kurdu (boss) ve Işınlanma Kapısı
- **Cehennem Kurdu** (Sv. 106): `cehennem_kurdu.glb` (0,75 MB). Modelde yalnızca tek klip (0,4 sn koşu) var; yürür/koşar/saldırırken oynar, duruşta ilk karede durur. Valak Vadisi'nde 3 adet.
- **Işınlanma kapısı**: `isinlanma_portali.glb` (808 bin üçgen → 14 bin, 2,6 MB): mor taş kaide + halka. Her Işınlayıcı NPC'sinin yanında (taşın karşı yanında, 5,5 m), 3,4 m boyunda.

### 9.313 Humanity (boss) ve mavi Taş Ocağı kayası
- **Humanity** (Mir4 Kara Ejder, Sv. 122, menzilli): `humanity.glb` 3,4 MB, 30 klip (sinematikler hariç) — Std/Walk/Run, 4 Atk + 8 Skl (hepsi saldırı olarak rastgele oynar), Hit, Die, Int (kükreme). Zamanlar sıfırdan başlatıldı (`tools/glbanimslim.py --norm --drop`). Valak Vadisi'nde.
- **Mavi kaya**: Taş Ocağı'nda kazmayla vurulan taşlar (`kind: 'tas'`) artık mavi kristalli mağara kayası (`mavi_kaya.glb`, 14 bin → 1,9 bin üçgen, yeni `tools/glbcluster.py`); mavi parıltı, yerde mavi halka, çevresinde mavi kıvılcımlar.

### 9.314 Dokunaçlı Bitki (animasyonlu süs)
- `client/models/props/dokuncali_bitki.glb` (0,8 MB): kemikli, 2 sn'lik dokunaç sallanma klibi (her bitki farklı fazda). Köyler, güvenli şehirler (Tapınak) ve arenalar (Savaş Meydanı, Crimson Arena) dışındaki tüm haritalara harita boyutuna göre ~7 adet serpilir; boyu 2,6–3,8 m genişlik; küçük çarpışma dairesi vardır (`map.js` buildMap, `plantMixers`).

### 9.315 Elementel Taşlar (Taş Ocağı)
- Taş Ocağı'ndaki kazmayla kırılan düz taşlar artık kullanıcının "elemental stones" modelinden: toprak, ateş, hava, su dikili taşları (her biri ~125 KB, `client/models/mobs/element_*.glb`). Sunucudaki `shape` (0–3) hangi elementin çıkacağını belirler; sunucu değişmedi.
- Her taşın içindeki küre (`orb`) nabız gibi büyüyüp küçülür ve döner; vurulunca bir an parlar. Çevresinde elementin renginde kıvılcımlar yükselir (40 m içinde), zemin halkası da element renginde.
- Eski mavi mağara kayası (`mavi_kaya.glb`) kaldırıldı. Kırma/vurma/sarsılma mantığı aynı.
- Oyunda gerçek telefonda denenmedi; yalnızca modeller ve sözdizimi kontrol edildi.

### 9.316 Sihirli Küre (ışınlanma alanı)
- Işınlayıcı NPC'sinin olduğu alanın (NPC + ışınlanma taşı + mor kapı) tam ortasında, yerden ~2 m yukarıda süzülen sihirli küre (`props/sihirli_kure.glb`, 160 KB, modelin kendi animasyonu oynar). Her haritada her "teleport" NPC'si için konur.
- Işık eklenmedi (mobilde gölgelendirici yeniden derlemesin diye). Oyunda denenmedi.

### 9.317 Orman Şamanı (pet)
- Kullanıcının "Ti-Pche" şaman modeli pet oldu: `pet_saman` (Orman Şamanı, atk +40, mana +300, kritik +%4; beceri "Orman Bereketi" mana), premium 400, pet kutusu şansı 2. Model `client/models/mobs/orman_samani.glb` (1.8 MB, 3 animasyon: Idle, Walk, Attack).
- Çeviri: `tools/fbxskin.py ... --meshworld` (yoksa model baş aşağı çıkıyor) + `tools/fbxanim.py` ile `Ti-Pche_Rig|Animacion/Walk_Cycle/Attack` yığınları.
- Oyunda gerçek telefonda denenmedi; yalnızca model ve sözdizimi kontrol edildi.

### 9.318 Kemik Savaş Baltası (balta zincirinin sonu)
- Kullanıcının `warrior_axe.glb` modeli (kafatası başlı çift balta; 53 MB → 1.1 MB, 70k → 26k üçgen) balta dönüşüm zincirinin sonuna eklendi: Ayaz Baltası → Kor Pala → Ejderarması Savaş Çekici → Magma Baltası → Kan Büyük Kılıcı → Obsidyen Diş Kılıcı → **Kemik Savaş Baltası** (Sv. 100, atk 530; Savaşçı/Sura/Elf). Obsidyen Diş Kılıcı +9'da buna dönüşür.
- Model `client/models/items/kemik_balta.glb`; sap ucu orijinde, uzunluk 1 olacak şekilde çevrildi (Y-yukarı). Elde duruşu (grip 0.3, len 1.35) ayarlandı ama oyunda denenmedi.

### 9.319 Chaos (boss)
- Kullanıcının FFXII "Chaos" modeli (`client/models/mobs/chaos.glb`, orijinal 10 MB, küçültülmeden/değiştirilmeden) boss olarak eklendi: Lv124, menzil 9, mavi aura. Valak Vadisi'nde [60,70] noktasında doğar (yürünebilir olduğu ızgaradan kontrol edildi).
- Modelin 4 klibi de kullanılıyor: `Idle` (bekleme/yürüme/koşma yerine) ve `Attack 1`, `Attack 2`, `Attack 3` (saldırılar rastgele). Yürüme/ölme/darbe klibi yok; boss süzülerek hareket eder.
- Oyunda denenmedi; yalnızca model ve sözdizimi kontrol edildi.

### 9.320 Ateş Metini: baş da gizlendi
- Ateş Metini (Firestone) modelinde kolların yanında kafa kemiği (`Bip01_Head`) de küçültülüp gizlendi; gövde yaşayan taş gibi dururken modelin tek animasyonu (2.67 sn döngü) oynamaya devam ediyor. Modelde başka klip (canlanma vb.) yok.
- Oyunda denenmedi; yalnızca tek başına render edilip bakıldı.

### 9.321 Ateş Metini: kırmızı ateş efekti
- Ateş Metini'nin tepesinden yoğun kırmızı alevler yükseliyor, zeminde alev eteği çıkıyor ve yerdeki halka kırmızı olup nabız atıyor (eski turuncu alev efektinin üstüne). Oyunda denenmedi.

### 9.322 Ateş Metini: lav aurası GIF'i
- Kırmızı parçacık efekti (9.321) kaldırıldı. Yerine kullanıcının "lava-aura.gif" dosyası geldi: 60 kareden 30'u seçilip tek sprite sayfasına (`client/img/lava_aura.png`, 768x600, 340 KB, saydam) dizildi. Her Ateş Metini'nin üzerinde, kameraya dönük bir düzlemde ~16 kare/sn oynar (toplamsal karışım; taşlar farklı karede başlar). 90 m'den uzakta gizlenir.
- GIF'in ortasındaki alev figürü de görünür (taş modelinin üstüne biner). Oyunda denenmedi.

### 9.323 Ateş Metini: aura taşın arkasına
- Lav aurası düzlemi taşın tam ortasında durup Firestone gövdesini (ve animasyonunu) örtüyordu. Artık kameradan 1.5 m uzağa, taşın arkasına konuyor; model derinlik testiyle önde çiziliyor. Oyunda denenmedi.

### 9.324 Boss ölüm patlaması
- Kullanıcının 3 efekt modeli (patlama / zemin çatlağı / ateş) analiz edildi; kare kare resme (sprite) çevirme denemesi yapıldı (`/tmp` aracı, repoya konmadı). Patlama modeli seyrek sarı çizgiler + gri toplar, ateş modeli neredeyse hareketsiz tek renkli blok, zemin çatlağı büyük bir plaka (altı boş) çıktı; oyuna konacak kalitede değil, bu yüzden eklenmedi.
- Onun yerine oyunun mevcut CobaltVFX `explosionsim` sprite sayfasıyla boss ölümüne patlama eklendi: iki kademeli patlama + şok dalgası + duman (`mobDie` olayında, yalnız boss). Oyunda denenmedi.

### 9.325 Ateş Metini: hafif kırmızı yanma
- Lav aurası (9.322) çok parlak ve büyüktü: boyutu 4.6×4.3 → 3.0×2.8 m, rengi koyu kırmızı (#b81e08), saydamlığı %55; taşa daha yakın duruyor. Oyunda denenmedi.

### 9.326 Ateş Metini'ne vurunca ateş sütunu patlaması
- Kullanıcının "Megumin Explosion VFX" modeli (`client/models/mobs/ates_patlama.glb`, 142 üçgen, dokular 512'ye küçültüldü, 1.2 MB; modelin 8.3 sn'lik kendi animasyonu) Ateş Metini'ne vurulunca taşın yerinde bir kez oynar (2.6x hızlı ≈ 3.2 sn, 6 m boyunda; büyük metinde 7.5 m). Aynı taşta 3.5 sn'de bir, ekranda en çok 3 patlama; düşük efekt kalitesinde (<0.45) oynamaz. Yalnız Ateş Metini; diğer metinlere de istenirse aynı fonksiyon (`spawnBlast`) bağlanır.
- Oyunda denenmedi; modelin kare görüntüleri tek başına kontrol edildi (turuncu sütun şeklinde patlama + halkalar).

### 9.327 Ateş Metini: göğüs çekirdeği enerji nabzı
- Firestone modelinin göğsündeki magma çekirdeği artık organik bir nabızla atıyor: ~1.1–2 sn içinde yavaş yükselen (hafif titreyen) parlama → ani aşırı parlak patlama (~0.1 sn) → sert sönme (~0.16 sn) → kısa karanlık → tekrar. Her döngünün süresi rastgele değişir, taşlar farklı fazda başlar; vurulunca döngü biraz hızlanır.
- Parlama malzemenin emissive haritası üzerinden yürür: yalnız lav damarları/çekirdek parlar, sönünce damarlar kararır (zırh/gövde sabit kalır). Göğüs kemiğinde (`Bip01_Spine2`) kameraya dönük toplamsal bir kırmızı-turuncu parıltı küresi büyüyüp söner; patlama anında 9 ateş kıvılcımı çıkar.
- Gerçek ışık (PointLight) ve bloom kullanılmadı (mobilde gölgelendirici yeniden derlemesi/ağır son-işlem olmasın diye); bloom benzeri etki parıltı küresiyle yapıldı. 60 m'den uzakta nabız durur. Oyunda denenmedi.

### 9.328 Orman Şamanı büyütüldü
- Pet çok küçük kaldığı için boyu 1.2 → 2.0 m yapıldı (`models.js`). Oyunda denenmedi.

### 9.329 Ateş Metini: kırmızı aura ve yukarıdaki yuvarlak ateş kaldırıldı
- Taşın dibindeki kan gibi görünen kırmızı lav aurası (GIF düzlemi, 9.322/9.325) tamamen kaldırıldı. Nabız parlaması sırasında yukarıda görünen toplamsal yuvarlak parıltı küresi (9.327) kaldırıldı.
- Gövdedeki nabız (lav damarlarının emissive parlayıp sönmesi) ve patlama anındaki kıvılcımlar kaldı; kıvılcımlar artık doğrudan göğüs kemiğinin dünya konumundan çıkar. (`client/img/lava_aura.png` dosyası kullanılmıyor, repoda duruyor.) Oyunda denenmedi.

### 9.330 Gerçek Android uygulaması: oyun dosyaları telefonda, web sitesi gerekmiyor
- **Eski durum:** APK sadece siteyi (`server.url`) açan bir tarayıcı kabuğuydu. **Yeni durum:** APK küçük bir önyükleyici (`mobile/www/boot.js`) içerir; ilk açılışta oyun dosyalarını (modeller, sesler, kod, resimler) sunucudan indirip uygulamanın kendi klasörüne (`Directory.Data/orza2`) yazar, sonra oyunu **telefondaki yerel dosyadan** açar (`https://localhost/_capacitor_file_/…`). Sonraki açılışlarda yeniden inmez; internet yoksa kurulu sürümle açılır.
- **Manifest** (`server/native.js`, `GET /native-manifest.json`): her dosya için yol, boyut, SHA-256, katman (`b` = kuruluma dahil, `l` = gerektiğinde inen). Özetler `.native-hash-cache.json` içinde önbelleklenir (ilk hesap dakikalar sürer, sonra anlık). `site/`, `video/`, `models/custom/`, sw.js, admin dışarıda. Sembolik bağlantılar atlanır.
- **İndirici:** değişen/eksik dosyaları 3 paralel indirir, **yazmadan önce SHA-256 doğrular**, 1,5 MB'lık parçalarla yazar; yarıda kalırsa kaldığı yerden sürer (`installed.json`). Wi-Fi/boyut onayı, boş alan uyarısı, hata → tekrar dene. Sunucudan kalkan dosyalar silinir. Güncelleme = aynı akış (yalnızca farklar iner). `minApk` eski APK'yı "yeni APK indir" ile uyarır.
- **Doğrulama:** Ayarlar → "Oyun dosyalarını doğrula / güncelle" (uygulama içinde bağlantı bu düğmeye döner) → önyükleyiciye `?verify=1`.
- **Büyük dosyalar** (`models/maps`, `chars_hq`, `chars_lq`, ~129 MB): kuruluma dahil değil; yerelde yoksa `client/js/native.js` sunucudan çekip Cache API'ye (uygulama depolaması) saklar, tekrar inmez. Harita parçaları zaten `mapstream.js` ile akıtılır.
- **Web bağımlılığı kaldırıldı:** three.js (`/vendor/three/…`, npm `three@0.170.0`), socket.io istemcisi (`vendor/socket.io.min.js`) ve yazı tipleri (`css/fonts.css`, `@fontsource`) artık sunucudan/yerelden gelir, uygulamada telefonda saklanır. Paket kurulu değilse sunucu three için CDN'e yönlendirir (eski davranış). `/api`, `/shared`, `/assets.json` ve socket.io yalnızca **veri** için `https://orza2.com`'a gider (`window.ORZA_API`); hesap/karakter verisi sunucuda (PostgreSQL) kalır, Firebase yoktur. Sunucuya CORS (`https://localhost`) eklendi. SW kaydı ve ilk-açılış önindirmesi uygulamada kapalı.
- **APK iş akışı** (`android.yml`/`play.yml`): `server.url` kaldırıldı, `androidScheme: https`; MainActivity tam ekran (sistem çubukları gizli) + ekran açık kalır; yatay ekran; `@capacitor/filesystem` eklendi. Girdi `server_url` artık yalnızca API adresi (https).
- **Kurulum:** sunucuda `bash scripts/update.sh` (npm paketleri iner), sonra GitHub → Actions → "Android APK" → Run. Eski web oyunu aynen çalışır.
- **Test durumu:** indirici mantığı sahte dosya sistemiyle headless Chrome'da denendi (indir → doğrula → yerel sayfaya geç); manifest gerçek dosyalarla üretildi (694 dosya). **Gerçek telefonda, Capacitor'da `_capacitor_file_` altında modül/ses/GLB yüklemesi, APK derlemesi ve sunucu rotaları denenmedi.** Yazı tipleri çevrimdışı ancak `@fontsource` kuruluysa yerel gelir.

### 9.331 Android indirme ekranında tanıtım kartları
- İlk kurulum/güncelleme sırasında önyükleyici ekranının altında 5 sn'de bir dönen 12 ipucu kartı (durum puanı, görevler, pet, eşya yükseltme, kanat, dönüşüm, arena vb.). Görseller APK içinde (`mobile/www/slides/`, ~340 KB), internet gerekmez. Metinler `boot.js` içindeki `TIPS` dizisinden değişir. Gerçek telefonda denenmedi.
- 9.331 güncelleme: ekran tam ekran oldu — arka planda lobi manzarası (yavaş yakınlaşır), üstte şeffaf ORZA II logosu, ortada yüzde/MB bilgisi ve ilerleme çubuğu, altta dönen ipucu kartı. Headless Chrome'da ekran görüntüsü alındı, telefonda denenmedi.
- Tam ekran tanıtım afişleri: `mobile/www/slides/` içine afiş (16:9 webp) koy, `boot.js` içindeki `POSTERS` dizisine ekle; her 3 ipucundan sonra 7 sn gösterilir, ilerleme çubuğu altta ince şeritte kalır. İlk afiş: Kanat Evrimi.
- 9.331 afişler: Boss Vadisi, Metin/Pet, Eşya +15, Arena/Lonca, Karakter Geliştirme (oyundaki 3D modellerden alınan görüntülerle, `design/posters/`); her 2 ipucundan sonra 7 sn tam ekran dönerler. Afişlerdeki bilgiler oyun kurallarından alındı; yeni afiş: `slides/`a koy + `POSTERS`a ekle.

### 9.332 Android: oyun açılmama tanısı
- "Oyun açılıyor…"da takılma bildirildi. Önyükleyici artık yerel `index.html`'i önce `fetch` ile sınar (HTTP durumu/boyut), açmayı dener, 12 sn içinde açılmazsa sebebi ekranda gösterir ve "Dosyaları doğrula / Siteden aç / Tekrar dene" sunar. Oyun sayfasında (`native.js`) yüklenemeyen dosya/modül ve JS hataları alttaki kırmızı kutuda görünür (dokununca kapanır). Gerçek sebep telefonda görülecek; bu sürümde henüz çözüm değil, tanı.
- Afişler şimdilik kapalı (kullanıcı isteği): indirme ekranında arka plan sabit, yalnızca ipucu yazıları değişir. `POSTERS` dizisine eklenirse geri açılır.

### 9.333 Android: güncelleme oyun dosyalarını silmesin
- Sorun: debug APK her derlemede farklı rastgele anahtarla imzalanıyordu; Android bu yüzden yeni APK'nın eskisinin üstüne kurulmasına izin vermiyor, eskiyi silmek gerekiyor ve indirilen oyun dosyaları gidiyordu ("baştan indiriyor"). Artık `android.yml` APK'yı sabit `KEYSTORE_BASE64` anahtarıyla (`apksigner`) imzalıyor; anahtar yoksa uyarı verir. **Bir kereye mahsus** eski APK silinmeli, sonrakiler üstüne kurulur ve dosyalar korunur.

### 9.334 Android: oyunu açma yolu düzeltildi
- Telefon testi: indirme ve dosya okuma tamam (`index.html` yerelden okundu) ama `_capacitor_file_` adresine `location.replace` ile gitmek WebView'da gezinmedi (12 sn zaman aşımı). Artık Capacitor'ın resmî `WebView.setServerBasePath` yolu kullanılıyor: sunucu kökü `files/orza2/` klasörüne çevrilir, oyun `https://localhost/` adresinden yerel dosyalarla açılır (köprü/eklentiler çalışır). Ayarlardaki "dosyaları doğrula" düğmesi `setServerAssetPath('public')` ile önyükleyiciye döner ve `orza_verify` bayrağıyla doğrulama yapar. Telefonda henüz denenmedi.

### 9.335 Site boş ekran düzeltmesi
- Sunucu `update.sh` ile güncellenmeden istemci güncellenirse `/vendor/three/…` 404 verip site boş kalıyordu. `index.html` artık `vendor/` dosyasını denetler; yoksa three.js'i CDN'den, socket.io'yu `/socket.io/socket.io.js`'ten yükler (headless Chrome'da denendi).
- Hata kutusu (kırmızı, altta) artık sitede de çıkar: yüklenemeyen dosya/modül ve JS hataları görünür (siyah ekran teşhisi için). sw v231.

### 9.336 Siyah ekran kök sebebi
- Telefon hata kutusu: `Failed to resolve module specifier "three" ... blocked by a null value`. Import map adresleri `vendor/…` biçiminde (başında `./` yok) olduğu için tarayıcı bunları geçersiz sayıp `null` yapıyordu. Adresler `./vendor/three/…` yapıldı (headless Chrome'da `import 'three'` çözümlemesi doğrulandı). Aynı hata APK'da da oyunu açıyordu. sw v232.

### 9.337 Oyuncu ölüm sesleri
- `audio/sfx/death_male.wav` (erkek) ve `death_female.wav` (kadın): karakter ölünce çalar (kendi ölümün tam ses, başkasının ölümü yakınlığa göre). Erkek: Şövalye, Lanetli, Paladin, İblis; diğer sınıflar kadın sesi. `audio.js` `playerDeath(cls, pos)`. sw v233.

### 9.338 Silah zinciri 6 düzenlemesi
- Zincir 6 (Kök Ruh Kılıcı → Mavi Kristal → …): **3. basamak** Zümrüt Dalga Kılıcı yerine **Zümrüt Küre Asası** (zincir 3'ün 4. silahı; asa modeli ve asa animasyonu, Sv.60 / saldırı 230 basamak değerleri korundu) ve zincirin **sonuna Kanatlı Kılıç** (zincir 5'in 4. silahı; Sv.95 / saldırı 385) eklendi. Zincir numaraları `shared/items.json` sırasındadır (1 Ayaz Baltası, 2 Magma Hançeri, 3 Kök Asa, 4 Kızıl Kılıç, 5 Gümüş Kılıç, 6 Kök Ruh Kılıcı, 7 Kor Pala). Eski Zümrüt Dalga Kılıcı çantada olanlar için korunur (+9'da Mor Gül Kılıcı olur). Yeni anahtarlar: `zumrut_asa_b`, `kanatli_kilic_b`. Yönetim panelinde bu silahlar için elle evrim ayarı yapıldıysa panelde yeniden kontrol edilmeli.

### 9.339 Sınıf–silah zinciri erişimi
- Zincir 2 (Magma Hançeri → … → Mor Orkide Hançeri): Suikastçı + **Uçurum İmparatoriçesi**. Zincir 4 (Kızıl Kılıç → Orman Kılıcı → Mavi Kristal Kılıç): mevcut sınıflar + **Daelithra**. Zincir 6 (Kök Ruh Kılıcı …): Şövalye zaten kullanıyor. Yalnızca erişim eklendi, kimseden alınmadı (`gen_data.py` `EVO_WEAPON_CHAINS`). Hançerler çift elde taşınır; İmparatoriçe/Daelithra modelinde görünüm denenmedi.

### 9.340 Pet/kanat silme, maske oturumu, Sv.70 başlangıç düzeni
- **Silinenler:** Pet: Efsanevi Ejder Yavrusu, Ejder Yavrusu, Altın Boynuzlu Emberkit, Kurt Yavrusu, Tilki Yavrusu, Fennek Tilkisi. Kanat: Peri Kanadı, Yarasa Kanadı. Düşme/sandık/dükkân listelerinden çıkarıldı. Elinde olanlar `OLD_KEYS` ile otomatik çevrilir (Kurt/Tilki/Emberkit/Fennek → Masal Tilkisi, Ejder yavruları → Kristal Ejder, Peri Kanadı → Kuğu, Yarasa Kanadı → Işık Kanadı).
- **Maske:** `client/js/entities/mask.js` varsayılan ölçü büyütüldü ve aşağı alındı (kaş–çene arası tam kaplar); sınıfa özel ayarlar kaldırıldı. Savaşçı, Suikastçı, Elf, Daelithra, Paladin ve 4 maske modeliyle headless Chrome'da görülerek doğrulandı.
- **Başlangıç Sv.70:** `tools/gen_data.py` çıkışında 70 altı seviye isteyen donanım/kanat/maske/kostüm, yaratık ve (köy dışı) harita seviyesi 70'e yükseltilir. İksir/malzeme seviyeleri değişmedi. Silah statları aynı kaldı.

### 9.341 Kâğıt modelleri, Işık Kanadı kaldırıldı, +9 zırh ışık efekti
- **Kutsama Kağıdı** (artı kağıdı) yeni modeli `kutsama_kagit.glb` (Switchback Ribbon Scroll). **Efsun Değiştirme Nesnesi** yeni modeli `efsun_degis_kagit.glb` (Ancient Bound Scroll, 34 MB → 5 MB). Biri öbürüyle değiştirilmek istenirse `tools/gen_data.py` içindeki `model` alanı yeterli.
- **Işık Kanadı (kanat_hale)** eşyası, başlangıç seti ve "herkese hediye" kaldırıldı.
- **+9 zırh efekti:** zırh +9 olunca omuzlardan açılan ışıklı yarım kanatlar ve dönen kıvılcımlar (eski Işık Kanadı görüntüsü) karakterde görünür; kanat takılıysa onunla birlikte çizilir. (`client/js/game.js`, kanat bloğu)

### 9.342 Otomatik iksirlere simge
Otomatik Kırmızı/Mavi İksir (24 saat, 48 saat, 1 ay) artık envanterde ve yerde kırmızı/mavi iksir modeliyle görünür (`iksir_kirmizi`, `iksir_mavi`).

### 9.343 Otomatik iksir şişesi
Otomatik Mavi İksir büyük şişe modelini (`iksir_oto_mavi`), Otomatik Kırmızı İksir aynı şişenin kırmızıya boyanmış hâlini (`iksir_oto_kirmizi`: sıvı, cam ve ışıklar kırmızı) kullanır. Normal iksirlerin görünüşü değişmedi.

### 9.344 İndirme ekranında ses susar
Oyun dosyaları indirilirken (`predl.js`) arkadaki karakter/efekt sesleri çalmaz. `audio.js`'e kayda geçmeyen geçici `hold(on)` eklendi; ekran açılınca susturur, kapanınca (`hide`) açar. Kullanıcının ses ayarına dokunmaz.

### 9.345 Hata düzeltme: `key is not defined` (game.js:5491)
Yerdeki eşya simgesi satırında `key` yerine `d.key` yazılmalıydı (mühür kontrolleri). Hata her yerdeki eşya çiziminde kırmızı kutuya düşüyordu; düzeltildi.

### 9.346 Boss kendiliğinden saldırmaz, iksir efekti iksirin renginde
- **Boss'lar:** `server/game/zone.js` — boş duran boss artık yakındaki oyuncuyu fark edip kovalamaz; sadece kendisine vurulunca saldırır. Normal yaratıkların davranışı aynı. (Dünya boss'u kendi yapay zekâsında, değişmedi.)
- **İksir efekti:** içilen iksire göre renkli ışık: kırmızı iksir kırmızı, mavi iksir mavi, yeşil iksir yeşil (envanterden, hızlı can/mana düğmelerinden ve otomatik içişte). `client/js/game.js` `potionVfx(renk)`.

### 9.347 +9 zırh: kanat yok, sadece parıltı
+9 zırhtaki ışık efektinden yarım kanatlar kaldırıldı; yalnız etrafta dönen parlak kıvılcımlar kalır (`glowOnly`, `cosmetics.js` + `game.js`).

### 9.348 Oto av sadece vurur
Oto av (OTO AV) artık beceri kullanmaz (iyileştirme dahil); yalnız normal saldırı yapar. Elle becerilere basmak eskisi gibi çalışır.

### 9.349 Yükleme sesi, sohbet kutusu, yüz portresi, iksir simgeleri, beceri kısayolu, oto av yeri
- **Yükleme ekranı sesi:** `loading.js` yükleme ekranı açıkken `audio.hold(true,'load')` ile efekt/karakter seçme sesleri susar (indirme ekranıyla ayrı sayaçlar).
- **Sohbet/sistem kutusu:** kapalıyken yalnız son 2 satır; kutuya dokununca son 60 satırlık geçmiş açılır (kaydırılır), tekrar dokununca kapanır.
- **Yüz portresi:** karakterin yüzü artık kafa kemiğinden hizalanıp çekilir (efekt, kıvılcım ve kanatlar çerçeveyi bozmaz; ışıltı katmanları çekim sırasında gizlenir). Önceden +9 kıvılcımları yüzünden boş/noktalı görünüyordu. 5 sınıfla headless test edildi.
- **Hızlı iksir düğmeleri:** kırmızı/mavi için envanterdeki gerçek 3D şişe simgesi (`setPotIcons`).
- **Alt kısayol çubuğu:** Karakter, **Beceriler**, Görevler, Etkinlikler.
- **Oto av düğmesi:** menü düğmeleriyle çakışmasın diye sol üstte menü satırının altına taşındı; parti çerçevesi biraz aşağı indi.
- **Başlangıç seti:** Bulut Mührü artık verilmez (kit ve herkese hediye kaldırıldı). Başlangıç setinde pet yumurtası zaten yoktu.

### 9.350 Yeni Savunma Taşı
Savunma Taşı kale görünümü yerine dikenli yuvarlak kalkan (çelik mavisi, `tools/stonegen.py` `shape_savunma`). Model (`ruh_savunma(.glb/_lod.glb)`) ve 2D simge (`img/items/ruh_savunma.png`) yenilendi.

### 9.351 Gümüş Göl, olta, ışınlanma parıltısı, taş rengi
- Gümüş Göl büyütüldü (yarıçap 15 → 26, harita sınırı 90), kıyısı girintili çıkıntılı, su yüzeyi dalgalı (köşe gölgelendiricisi). Dev ağaç ve mor ışınlanma kapısı kaldırıldı.
- Oltan varsa göl haritasında olta elinde durur, saldırı düğmesi olta resmi olur ve basınca olta atar; "Olta at" yazısı kalktı. Balık gelince ÇEK! yine çıkar (düğme ya da olta düğmesi).
- Tüm ışınlanma kapılarının (taş kapı) içinde Metin2 tarzı mavi ışık sütunu, zeminde dönen halkalar ve yükselen kıvılcımlar.
- Metin taşlarının kaya renkleri açıldı (Sv.70+ taşlar siyaha kaçıyordu), rün renkleri aynı.

### 9.352 Kardan Adam Avı (kış etkinliği)
Metin2 tarzı, sunucuda doğrulanan yeni etkinlik. Her gün 17:00'de (İstanbul) otomatik başlar, 60 dk sürer; GM `/etkinlik kardan [dakika]` ile elle başlatır, `/etkinlik bitir kardan` ile bitirir. Başlangıç duyurusu: "Kış etkinliği başladı! Kardan Adamları avla ve özel ödüller kazan!" (5 dk önce uyarı da gider).
- **Modeller (animasyonlu, GLB):** `tools/snowmangen.py` üretir → `client/models/mobs/kardan_adam.glb`, `buz_kardan.glb`, `dev_kardan.glb`. Üç kar küresi, siyah şapka, kırmızı atkı, havuç burun, kömür göz, kalın kar kolları, buz kristalleri. Klipler: Idle, Walk, Atk (kollar kalkıp vurur), Hit, Death (kar ve buz parçalarına ayrılıp dağılır). Dev Kardan'ın şapkasında buz dikenleri vardır. Modeller iskeletsiz düğüm animasyonudur (mobil için ~400 KB).
- **Yaratıklar** (`tools/gen_data.py`): Kardan Adam (Sv.70), Buz Kardan Adamı (Sv.72, ~2,3× can), Dev Kardan Adam Bossu (3× boy, 371k can, enrage <%25). Yalnız etkinlikte Kış Ovası, Volkan Metin Ovası, Kale Metin Meydanı'nda doğarlar (Kış Ovası'nda 14+6, diğerlerinde 8+3); ölünce 22 sn / 40 sn sonra yeniden doğar; etkinlik bitince hepsi silinir. Boss etkinliğin %10 ve %55'inde Kış Ovası'nda çıkar, tüm oyunculara duyuru + kamera sarsıntısı.
- **Saldırılar** (`server/game/kardan.js`, hepsi önce yerde mavi uyarı alanı çizer, hasar gecikmeden sonra alanda duranlara SUNUCUDA hesaplanır, kaçılabilir): Kar Yumruğu (yere vuruş alanı), Buz Darbesi (çevresine buz dalgası + 1,3 sn donma), Kar Fırtınası (boss, koni şeklinde 3 dalga kar).
- **Kar Kristali:** `p.quests.kar` içinde saklanır (kayıtlı); normal 1-3, buz 3-6, boss 20-50. Boss'ta %2'den fazla hasar vuran herkes alır, diğerlerinde en çok hasar veren.
- **Ödül mağazası:** Etkinlik Sandığı 20, Noel Kostümü 100, Buz Silah Görünümü 150, Buz Kanadı 200, Kar Bulutu Mührü 250, Kutsama/Efsun/Efsun Değiştirme/Yapraklar. Satın alma sunucuda atomik: yer yoksa kristal düşmez; tek seferlik eşyalar ikinci kez alınamaz.
- **Görevler (günlük sıfırlanır):** 10 Kardan Adam, 5 Buz Kardan, 1 Boss, 50 Kar Kristali. Ödül tek sefer alınır.
- **NPC:** köyde (19.5, 25.5) "Kış Etkinliği Görevlisi" (dost kardan adam); pencere: Bilgi / Kar Kristalleri / Ödül Mağazası / Görevler.
- **Arayüz:** sağ üstte panel (kalan süre, öldürülen, kristal, görev ilerlemesi; dokununca pencere açar), boss için üstte özel can barı, etkinlik haritalarında kar yağışı.
- **Efektler:** doğarken kar patlaması, vurunca kar parçaları, ölünce büyük kar patlaması, boss ölünce buz halkaları/sütunları, buz dikenleri, boss doğarken sarsıntı.
- Yeni: `kar_muhru` → binek `karbulut` (altından kar yağan bulut), `wskin_buz` (kullan: silah buz gibi parlar, kar tanesi saçar; tekrar kullan: kapanır), `kanat_buz`, `kostum_noel` (sınıf kıyafeti kırmızıya boyanır; Noel Baba modeli YOK), `sandik_kis`.
- **Test durumu:** sunucu mantığı sahte-oyuncu testiyle denendi (doğuş, kristal, görev, satın alma, çift ödül engeli, saldırı hasarı). Modeller ve arayüz headless Chrome'da çizildi. Gerçek telefonda/sunucuda oynanmadı.

### 9.353 Ejder yumurtası, Japon kalesi, Halloween süsleri
- **Pet Yumurtası** modeli yenilendi: yeşil pullu ejder yumurtası (`client/models/items/yumurta_pet.glb`, dokular 512 px'e indirildi, 0,9 MB; eskisi 1,4 MB'tı). Envanter simgesi ve yerdeki eşya aynı modeli kullanır.
- **Japon kalesi** (`client/models/props/japon_kale.glb`, 1,5 MB): Drakoria köyünün kuzeybatı köşesinde (−2, −3), meydana dönük, çarpışmalı simge yapı.
- **Halloween paketi** (EmaceArt, `tools/fbx2glb.py` ile palet dokulu GLB'ye çevrildi, hepsi <150 KB): 3 oyma balkabağı, 2 mumlu kabak, 2 mum. **Kabak Diyarı** haritasına dağıtıldı (`hw_*` süsleri). Zincir/tokmak gibi kapı süsleri alınmadı.
- Blender dosyası (`CemeteryVT_Pumpkins..blend`) okunamadığı için FBX sürümü kullanıldı; gözlerin parlaması yok (modelde emissive harita yok).
- Test: modeller headless Chrome'da çizildi; oyunda köyü/Kabak Diyarı'nı gerçek cihazda görmedim.

### 9.354 Cevherler yalnız metin taşından
Yakut, Safir, Zümrüt ve Ametist artık balıkçılıktan düşmez; her metin taşı kırıldığında %5 ihtimalle bunlardan biri düşer (Kabak/Yılbaşı etkinlik metinlerinde düşmez). Sunucuda `node --check` yapıldı, oyunda denenmedi.

### 9.355 Balık içi sadeleştirildi + Yaprak Sandığı
Balık açınca: çoğu boş; %50 Küçük Kırmızı İksir (1-2), %5 inci (beyaz/mavi/kırmızı), %5 **Yaprak Sandığı** (yeni eşya `sandik_yaprak`: açınca tek renk 1-3 yaprak). Yang, efsun, pet yumurtası, otomatik iksir vb. kaldırıldı. `node --check` yapıldı, oyunda denenmedi.

### 9.356 Ganimet düzeni
- İksirler (kırmızı/mavi/yeşil/hız/otomatik/el iksirleri) hiçbir yaratıktan, taştan, etkinlikten düşmez; yalnız simya ve mağaza. İstisna: **bosslar** her ölümde %100 Kırmızı + Mavi iksir (Sv.75+ için büyük, altı için orta) bırakır.
- Bosslar: Kutsama %4, Efsun %4, Efsun Değiştirme %3, Kanat Tüyü %5 (tüm bosslar aynı).
- Metin taşı: Efsun %4, Efsun Değiştirme %3, Simya otu %25 (büyük taşta da aynı). Otomatik iksir bonusu kapatıldı.
- Cevher (Yakut/Safir/Zümrüt/Ametist): metin taşından değil, **kazmayla kırılan taştan** %5.
- Tüm kanatlar Sv.99 ister (`gen_data.py`).

### 9.357 Gökyüzünden Gelen Felaket (meteor etkinliği)
Sunucu etkinliği: geri sayım → meteor düşüşü → parçalanma → krater yaratıkları → Meteor Lord → ödül. Zaman, konum, doğuş, hasar ve ödül SUNUCUDA; istemci yalnız gösterir.
- **Akış** (`server/game/meteor.js`, `events.js` içinde `TYPES.meteor`; otomatik Pzt/Per/Cmt 21:15, GM ile her an): herkese "GÖKYÜZÜNDE ANORMAL ENERJİ TESPİT EDİLDİ!"; 5 dk geri sayım (4/3/2/1 dk, son 30 sn'de 30-20-10-5…1 uyarıları, ekran kızıllığı/sarsıntı artar); rastgele bir vahşi haritaya 4,5 sn'lik düşüş; "METEOR DÜŞTÜ! KRATER BÖLGESİNDE TEHLİKELİ YARATIKLAR ORTAYA ÇIKIYOR!"; çarpma noktasına yakın oyuncular savrulur (%8 can); 2,6 sn sonra parçalanma; 5,6 sn sonra yaratıklar sırayla doğar (5 Muhafız, 7 Kızıl Savaşçı, 14 Parazit). Hepsi ölünce (ya da 9 dk dolunca) çekirdek parlar, 5,5 sn sonra Meteor Lord doğar. Boss ölünce alan 90 sn açık kalır.
- **Yaratıklar** (`tools/gen_data.py`, modeller `tools/meteormobgen.py` → `client/models/mobs/meteor_*.glb`, hepsi animasyonlu: Idle/Walk/Run/Atk/Hit/Death, golemlerde Roar): Meteor Muhafızı (Sv.78, 3,2× can, ağır), Kızıl Meteor Savaşçısı (Sv.76, hızlı, sık vurur), Meteor Paraziti (Sv.74, küçük, çok hızlı, sürü), Meteor Lord – Kızıl Felaket (Sv.85, boss, 9 m, göğüs çekirdeği, yörüngede dönen kayalar). Normal yaratıklar genel kovalama/saldırı sistemiyle gerçekten kovalar ve hasar verir.
- **Boss saldırıları** (hepsi önce yerde kırmızı uyarı alanı, hasar gecikmeden sonra alanda duranlara sunucuda hesaplanır, kaçılabilir; %30 canın altında öfke: hızlanır): Meteor Yumruğu (önünde daire + şok dalgası, savurur), Kızıl Patlama (göğüs çekirdeği parlar, 15 m halka), Göktaşı Yağmuru (oyuncuların çevresine kırmızı diskler, gökten küçük meteorlar iner). Yumruk, gerçek Atk klibi ile (vuruş anı senkron) çalışır.
- **Ödül** (boss'a ≥%2 hasar vuran herkes; `p.quests.met.run` ile aynı etkinlikte ikinci kez verilmez): Meteor Sandığı (ilk 3'e +1), Kızıl Meteor Taşı (katkıya göre), %55 Kanat Tüyü, %45 Efsun Değiştirme, %50 Kutsama Kağıdı (oyundaki "Koruyucu Geliştirme" eşyası bu), %4-7 Meteor Zırhı Kostümü. Çanta doluysa yere düşer. Sandıktan: Kızıl Meteor Taşı, Kanat Tüyü, Efsun Değiştirme, Kutsama, çok nadir Magma/Meteor kostümü. Normal yaratıklardan %6 Kızıl Meteor Taşı.
- **GM** (sunucuda `p.gm` denetlenir; aynı anda ikinci meteor ya da Kardan etkinliği açıkken başlamaz): `/etkinlik meteor [dk]`, `/etkinlik meteor hizli` (20 sn geri sayım), `/etkinlik meteor dus` (geri sayımı atla), `/etkinlik meteor boss` (hemen boss), `/etkinlik meteor iptal`, `/etkinlik meteor sifirla`.
- **Çok oyunculu:** durum her saniye herkese `metState` olarak yayınlanır, bağlanınca hemen gönderilir (geç girenler güncel fazı, krateri ve boss canını görür). Boss canı herkes için ortak.
- **İstemci** (`client/js/meteor.js`): gökte uzaktan kızıl ışık → büyüyen, lav çatlaklı (shader) kaya meteor + uzun ateş/duman kuyruğu; gökyüzü/sis kararır, meteor yönünden kızıl ışık düşer; düşüşte kuyruk ve sarsıntı; çarpmada flaş, ateş/kıvılcım/duman/toz parçacıkları, uçan lav kayaları, şok halkaları, kamera sarsıntısı, kalıcı krater (yanık zemin, kenar kayaları, lav çatlakları, duman); parçalanmada büyük parçalar saçılır; çekirdek ışık sütunu; doğuşta yerden kızıl enerji sütunu + yükselme + kükreme. Sağ üstte panel (faz, geri sayım, kalan yaratık, boss canı, katılan sayısı, harita + kraterin yönü/uzaklığı), boss can barı, ödül penceresi. Mobilde kalite 0,55'ten başlar, kare süresi uzarsa otomatik düşer.
- **Test durumu:** sunucu mantığı sahte-oyuncu testiyle denendi (başlama, ikinci başlatma engeli, düşüş, çarpma hasarı, doğuş, boss saldırıları, öfke, ödül, çift ödül engeli, GM yetkisi). Modeller (Idle/Atk/Death) ve gökyüzü/düşüş/patlama/krater/yağmur efektleri headless Chrome'da çizildi. Gerçek telefonda performans ve gerçek sunucuda tam akış denenmedi; mobil kalite ayarı (`localStorage.metQ`) gerçek cihazda ayarlanmalı.

### 9.358 Slavica Köyü (kullanıcının .blend kataloğundan kurulan harita)
- **Kaynak:** `slavica_free_2026.blend` bir *kurulu harita* değil, ızgaraya dizilmiş **nesne kataloğuydu** (kulübe modülleri, binalar, ağaçlar, çit, kaya, küçük eşyalar). Blender kullanmadan okuyan ayrıştırıcı `tools/blend/bl.py` + `ext.py`; yerleşimi (köy düzeni) bu katalogdan **ben kurdum**: `tools/blend/village.py` (+ `scene.py`: GLB yazıcı, Z-yukarı → Y-yukarı, palet dokusu).
- **Ölçek:** kesinlikle küçültülmedi (scale 1, Blender 1 birim = 1 m). Kulübe = temel + 2 yan duvar + 2 ön duvar + çatı modüllerinden birleşir; idari bina, kulübeler, ahır/kule/değirmen çarkı, çit, ağaç, çalı, kaya, tezgâh, varil, sandık, bank vb. katalogdaki asıl modeller.
- **Dosyalar:** `client/models/maps/slavica_koy.glb` (kaynak paletle, ~7,5 MB, ~230 bin üçgen, normalsiz → düz gölgeli low-poly) ve çarpışma ızgarası `slavica_koy.json` (`tools/mapglb.py --scale 1`). Harita `tools/gen_data.py`: "Slavica Köyü" (eski test köyünün yerine; güvenli bölge, NPC'ler meydanda, çıkış ışınlayıcısı güney yolunun ucunda).
- **Kontrol:** başlangıç/NPC/portal noktalarının engelsiz ve birbirine yürünebilir olduğu ızgarada ararak doğrulandı; GLB başsız Chrome'da çizildi. Gerçek telefonda/sunucuda denenmedi (özellikle 230 bin üçgenin telefon performansı).

### 9.359 Kor Savaş Atı (pet) ve Ayaz Muhafızı (Boss Vadisi'nin yeni boss'u)
- **Kor Savaş Atı** (`pet_savasati`, kullanıcının Emberbound Warhorse modeli): saldırı +45, savunma +10, can +400, kritik +%5; pet becerisi "Kor Hücumu" (ort. hasar). Pet Yumurtası'ndan (nadir, ağırlık 2) ve premium mağazadan (420). Model `kor_savasati.glb`: 1,88 milyon → 90 bin üçgen, 70 MB → 4,3 MB. Yürürken bacak, kuyruk ve baş oynar; `rig()` için isteğe bağlı `tailCurve` (sarkan kuyruk arka ayakla karışmaz) ve `legGap` (üzengi/örtü gerilmez) eklendi, diğer modeller etkilenmez.
- **Boss Vadisi:** Ateş Tükürgeci, Galiark, Sırtlan Reisi, Mantar Muhafızı, Sakura Ejderi ve girişteki 5 Dragona kaldırıldı (tanımları `mobs.json`'da durur; Kadim Boss Vadisi'ndeki Sırtlan Reisi yerinde). Yerine 10 **Ayaz Muhafızı** (`ayaz_muhafizi`, kullanıcının Frostbound Warden modeli, Sv. 88, 4,6 m, 60 sn'de doğar, önce vurulmadan saldırmaz, 8 m'den buz nefesi).
- **Ganimet:** Sırtlan Reisi'nin ganimeti + 9. kademe miğfer/kalkan/takı %2 (eskiden Ateş Tükürgeci) + Sakura Ejderi Mührü %2 (eskiden Sakura Ejderi), Anka Mührü %2.
- **Araç:** `tools/meshypet.py` + `tools/seamqem.cpp`: Meshy modellerini doku dikişlerini koruyarak sadeleştirir (orijinal UV/normaller aynı kalır). `ayaz_muhafizi.glb`: 1,28 milyon → 70 bin üçgen, 3,3 MB.
- **Test:** modeller oyunun kendi modülleriyle headless Chrome'da çizildi (duruş, yürüyüş, saldırı); harita doğuşu, ganimet ve pet bilgisi sunucu modülleriyle denendi. Gerçek telefonda/sunucuda oynanmadı.

### 9.360 Orman Köyü (kullanıcının Meshy haritası, parçalı ve dokulu)
- Yeni harita (id 32, güvenli köy, yaratıksız): meydan ve fıskiye, evler, göletli halka, merdivenle çıkılan tepedeki mor geçit, çevrede ağaç kuşağı. ~114 m. Meydanda iksir, silah, zırh, demirci, depo, seyis, kostüm ve Işınlayıcı; güney yolunda Atabis Köyü geçidi. Eski haritalar yerinde.
- **Araç:** `tools/mapmeshy.py` (+ `seamqem.cpp`, `walkgrid.cpp`): 5,3 milyon üçgen / 198 MB → yakın 1 milyon + uzak 250 bin üçgen, 35 parça; dokular 4096 (telefonda renk 4096, normal 2048). Ekranda ~400 bin üçgen. İlk girişte ~20 MB iner, telefonda saklanır.
- `mapstream.js`: parçalı haritalarda ortak doku (`manifest.tex/texLow`), tabansız harita ve `entryAll` desteği. `noSkirt` ile `chunks` birlikte çalışır.
- Yürüme ızgarası katmanlı: ağaç ve tabela altından geçilir, ev/çit/fıskiye engeldir. Tepedeki korkuluk merdivenin ağzını kapattığı için `--bridge` ile geçiş açıldı.
- **Test:** oyunun `map.js`/`mapstream.js` koduyla headless Chrome'da yüklendi ve çizildi; sunucuda 33 haritanın hepsi açıldı. Gerçek telefonda denenmedi.

### 9.361 Diken Kraliçesi (karakter) ve Fırtına Yarasası (pet)
- **Diken Kraliçesi** (`diken_kralice`, kullanıcının Neon Thorn Empress modeli): yeni karakter seçiminde; Büyücü tabanlı görünüm (`base: saman`, Büyücü becerileri). Asa kullanır (`R.skinOk`: İmparatoriçe + Diken Kraliçesi). Başlangıç silahı modelin kendi asası: `diken_asa` (Kök Asa zinciriyle evrimleşir). Elbisesinin üstüne zırh plakası takılmaz (`noParts`), zırhın gücü geçerlidir.
- **Araç:** `tools/charmeshy.py` + `tools/rig/diken_kralice.json`: asayı ayırır, iskelet ve deri ağırlığı verir, saç/eteği omurga ve bacaklara yumuşak bağlar, üç kalite yazar (196 / 110 / 60 bin üçgen). `seamqem.cpp` "gevşek" geçiş: çok parçalı dokularda da dokuyu kaydırmadan iner.
- **Fırtına Yarasası** (`pet_yarasa`, kullanıcının Stormfang Bat modeli): saldırı +42, kritik +%5, kaçınma +%4, mana +200; beceri "Fırtına Çığlığı" (saldırı hızı). Pet Yumurtası (ağırlık 2) ve premium 420. `tools/batrig.py` 11 kemikli iskelet + Idle (süzülme), Fly (uçuş), Attack (atılıp ısırma) üretir. Sahibi vurdukça saldırır (`pet.atk`), kanatlarından kıvılcım dökülür (`pet.spark`).
- **Test:** modeller, klipler (bekleme/yürüme/koşma/kılıç vuruşu), asanın ele oturması oyunun kendi modülleri ve kalibrasyonuyla headless Chrome'da çizildi; asa izni, pet bilgisi ve haritalar sunucu modülleriyle denendi. Karakter oluşturma ve gerçek oyun denenmedi.

### 9.362 Mor Şimşek ve Kızıl Tutulma kanatları, Zümrüt Zehir Örümceği (boss)
- **Mor Şimşek Kanadı** (`kanat_mor_simsek`; saldırı +40, can +420, mana +260, savunma +14) ve **Kızıl Tutulma Kanadı** (`kanat_kizil_tutulma`; saldırı +42, can +460, savunma +16), Sv. 99. Kanat Sandığı (ağırlık 4'er) ve Boss Vadisi: Mor Şimşek Ayaz Muhafızı'ndan, Kızıl Tutulma örümcekten (%0,3). Kendi parıltı dokuları çakar/atar (`wing.pulse`), kıvılcım saçar (`wing.spark`). Kızıl kanat dosyasında aynı kanadın 8 kopyası vardı; iskelet başlı çift kullanıldı. Araç: `tools/wingmeshy.py`.
- **Zümrüt Zehir Örümceği** (`zumrut_orumcek`, Sv. 90): Boss Vadisi'nde 5 tane, Ayaz Muhafızı 10 → 7 (panelin 12 boss sınırı). Yetenekler `treant.js` poison teması: önce yerde uyarı, sonra zehir. `tools/spiderrig.py`: 29 kemik, ters kinematikle 8 klip (Idle, Walk, Run, Atk, Spit, Hit, Roar, Death).
- `tools/meshyout.py`: yeni araçların ortak okuma/sadeleştirme/GLB yazma parçası.
- **Test:** kanatlar karakter sırtında, örümcek klipleri oyunun modülleriyle headless Chrome'da çizildi; 33 harita sunucu modülüyle açıldı. Gerçek oyunda denenmedi.

### 9.363 Ametist Kristal Ağaçlar ve Kristal Boşluk Portalı
- **Ametist Kristal Ağaç** (`props/ametist_agac.glb`, 10 bin üçgen): Boss Vadisi'ne 22 tane (`decor`); düz yerlerde, yol/giriş/boss noktalarından uzak. Kristalleri yavaşça parlayıp söner.
- **Kristal Boşluk Portalı** (`props/void_portali.glb`, 30 bin üçgen, 1,5 MB): bütün Işınlayıcı alanlarında (eski mor halkanın yerine) ve haritalar arası bütün geçitlerde (eski taş kapının yerine). Girdabı döner (gölgelendirici), kristalleri nabız gibi atar, kıvılcımlar içine çekilir. Eski modellerin dosyaları duruyor (`props/isinlanma_portali.glb`, `mobs/tas_kapi.glb`).
- **Test:** `map.js` ile headless Chrome'da Boss Vadisi, Atabis Köyü, Orman Köyü ve Slavica'da çizildi. Gerçek telefonda denenmedi.

### 9.364 Yeni iksir şişeleri
- Bütün iksirler (20 eşya) kullanıcının 8 simya şişesini kullanır: kırmızı `iksir_kalp`, mavi + otomatik mavi `iksir_mana`, Yeşil `iksir_yesil_kristal`, Hız `iksir_hiz`, Güç `iksir_guc`, Taş Deri `iksir_tasderi`, Can `iksir_can`, Rüzgar `iksir_ruzgar`. Envanter simgesi, dükkân ve yere düşen eşya kendi modeliyle görünür. Simge ayarına `light` ve `zoom` eklendi; iksirler daha aydınlık ve büyük çizilir.
- `tools/bottles.py`: tek dosyadaki şişeleri ayırır, doku parçalarını şişe başına küçük atlasa yeniden dizer (yeniden boyama yok). Toplam 3,9 MB; eski 9 iksir dosyası (12 MB) kaldırıldı, git geçmişinde.

### 9.365 Mücevherli Kalp ve Buz Yıldırımı Ağacı
- Otomatik kırmızı iksirler (24 saat, 48 saat, 1 ay) kullanıcının Mücevherli Kalp şişesini kullanır: `iksir_mucevher_kalp` (12.000 üçgen, 0,8 MB).
- Kabak Diyarı'nda Kabak Metini artık Buz Yıldırımı Ağacı olarak görünür (`models/mobs/buz_metini.glb`, 20.000 üçgen, 3,4 MB): buz kıvılcımı yağar, arada yıldırım çakar, ışığı ve yazısı mavidir. Canı, ganimeti ve adı aynı; eski kabak modeli dosyada durur.

### 9.366 Yaşam Taşı ve Diken Kraliçesi'nin bakışı
- Hayat Taşı (`tas_hayat_0..4`) artık **Yaşam Taşı** adını ve kullanıcının Celestial Prism modelini taşır: `ruh_yasam` (30.000 üçgen) + `ruh_yasam_lod` (simge, 12.000). Etkisi ve eşya anahtarları aynı; seviye arttıkça taş daha çok parlar. Eski `ruh_hayat` dosyada durur.
- Diken Kraliçesi yere bakmaz: `CHAR_MODELS.diken_kralice.headUp = 25` → `liftHead` (retarget.js) boyun ve başı bütün animasyonlarda doğrultur. Model dosyası değişmedi.

### 9.367 Gölge Elfi (yeni karakter)
- `elf_golge` (kullanıcının Elf Assassin modeli): karakter seçiminde, Suikastçı tabanlı (`base: ninja`). Başlangıç silahı kendi iki eğri hançeri: `golge_hancer` (Magma Hançeri gücünde, aynı evrim zinciri). `noParts`, `headUp: 18`.
- **Araç:** `tools/posechar.py` + `tools/rig/elf_golge.json`: duruş verilmiş tek parça modeli kaya kaidesinden ve hançerlerinden ayırır, iskelet ve deri ağırlığı verir, duruşu geri alıp düz ayakta hale getirir, çene altını kapatır, üç kalite yazar (200 / 110 / 60 bin üçgen).

### 9.368 Dağ Konağı Köyü (yeni harita)
- Harita 33, güvenli köy, yaratıksız (kullanıcının Pavilions in the Mountain Mist modeli, ~48x53 m): havuzlu avlu, merdivenle çıkılıp içine girilen ana salon, güneyde kapılı ve fenerli giriş yolu; market, silah, zırh, demirci, depo, seyis, kostüm, Işınlayıcı ve Atabis Köyü geçidi.
- `tools/mapmeshy.py --ground y`: model çevredeki araziye oturur; ince duvar, korkuluk ve basamaksız yükselti engel olur; `--bridge` merdiven ve kapıyı açar. Işıklı doku (`tex.emissive`) desteği `mapstream.js`'te.
- Harita ayarları: `roadRect` (yalnız belirtilen yerde yol), `keepOut` (rastgele süs konmayacak alanlar).
- 1,8 milyon üçgen → yakın 900 bin + uzak 288 bin, 16 parça.

### 9.369 Dev Kurt Örümceği ve Zindan Portalı
- **Dev Kurt Örümceği** (`kurt_orumcek`, kullanıcının Giant Wolf Spider modeli): Boss Vadisi'nde 4 tane (Ayaz Muhafızı 4, Zümrüt Zehir Örümceği 4). Dosyada animasyon yoktu; `tools/spiderrig.py --wolf` iskelet ve 8 klip ekler (bekleme, yürüme, koşma, ön bacakla ezme, zehir püskürtme, irkilme, tehdit, ölüm), dişler ve ön kollar ayrı oynar. 60.000 üçgen.
- **Zindan Portalı** (`props/zindan_portali.glb`): Atabis Köyü'nün kuzey yolunda, kemerinde mavi girdap; önündeki Zindan Bekçisi zindan penceresini açar. Harita ayarı: `dungeonGate: [x, z, yön]`.

### 9.370 Fildişi Tarantula (Dağ Konağı Köyü)
- Yeni boss `fildisi_tarantula` (kullanıcının Ivory Fang Tarantula modeli): Dağ Konağı Köyü'nde konağın arkasında (kuzey). `tools/spiderrig.py --fang`: iskelet + 8 klip, uzun kıllar yüzey üzerinden bağlı oldukları bacağa takılır. 60.000 üçgen.
- **Av alanı:** `hunt: [x, z, yarıçap]`: güvenli köyün içinde yalnız bu halkada saldırı ve beceri açıktır; boss vurulmadan saldırmaz, oyuncu halkadan çıkınca yuvasına döner. Yerde soluk kızıl sınır çizilir.

### 9.371 Dağ Konağı, Atabis Köyü'nde
- Konak artık karakterlerin doğduğu Atabis Köyü'nde de var: güney yolunun ucunda, kapısı meydana bakar (~33x36 m). Avlusu, merdiveni ve ana salonu gezilir. Dağ Konağı Köyü haritası yerinde durur.
- Hafif sürüm `maps/dag_konagi_koy`: yakın 420 bin, uzak 70 bin üçgen; oyuna girişi bekletmez, arka planda iner (telefonda ilk görüntü ~4 MB). `tools/mapmeshy.py --far N --tex N`.
- Harita ayarları: `building` (köyün içine yapı), `tpGate` (ışınlanma portalının yeri), `keepOut` sokak fenerlerini de kapsar. Güney torii kapısı ve iki bayrak yerini konağa bıraktı.

### 9.372 Taş Ocağı madenleri
- Taş Ocağı'nda kırılan taşlar kullanıcının 6 maden taşıyla değişti: yakut, elmas, gümüş, altın, zümrüt, lapis (`mobs/maden_*.glb`, `tools/bottles.py --names`). Rastgele çıkarlar, hafif ışıldar, vurulunca parlar, kendi renginde kıvılcım saçarlar. Can ve ganimet aynı. Eski elementel taşların dosyaları (`element_*.glb`) durur.

### 9.373 Sakura İblis Tapınağı ve karlı köy kapıları
- **Sakura İblis Tapınağı** (harita 34, kullanıcının Sakura Demon Shrine modeli, Sv. 90): yükseltilmiş yuvarlak boss arenası (~50 m), kurt heykelli merdivenin tepesindeki torii kapısında Atabis Köyü'ne dönüş portalı. Boss: güçlendirilmiş **Sakura Ejderi** (Sv. 100, pembe nefes, 2 dk'da doğar; Sakura Ejderi Mührü ve Anka Kuşu Mührü düşürebilir). Arenadan çıkılınca peşini bırakır.
- `tools/mapmeshy.py --base y`: yükseltilmiş arena; çevre arazi aşağıda kalır, yalnız modelin üstü yürünür.
- **Karlı köy kapıları** (`props/buz_kapi.glb`, Frostwood Gate): Atabis Köyü'nün doğu ve batı yollarındaki ahşap torii kapılarının yerine.

### 9.374 Metin taşları: Obsidyen Kor Yumurtası
- Bütün metin taşları kullanıcının Obsidian Ember Egg modeliyle görünür (`mobs/metin_yumurta.glb`, 10.000 üçgen, `tools/eggstone.py`): lav çatlakları nabız atar, vurulunca parlar, kırılınca çatlaklar akkorlaşıp içinden ejderha çıkar. Taşın türü yazısından ve yerdeki ışık halkasının renginden anlaşılır; can, ad ve ganimet aynı. Ateş, Kabak ve Yılbaşı Metini kendi modelini korur; model yüklenemezse eski rünlü taş görünür.

### 9.375 Dört ayrı metin taşı
- Metin türleri artık kullanıcının dört taşıyla görünür (`METIN_MODEL`, game.js): **Zümrüt Orman Yumurtası** `metin_zumrut` (Keder, Sertlik, Ölüm), **Kor Taşı** `metin_kor` (Savaş, Açgözlülük, Pung-Ma), **Obsidyen** `metin_yumurta` (Gölge, Düşüş), **Kızıl Kor Yumurtası** `metin_kizil` (Şeytan, Katliam). Her biri 10.000 üçgen, 0,6-0,8 MB; ad, can ve ganimet aynı.
- `tools/eggstone.py --isik lav|kor|yesil|kendi`: hangi renklerin parlayacağı.

### 9.376 Kor Savaş Atı binek oldu
- **Kor Savaş Atı Mührü** (`kor_muhru`, binek `korat`): kullanıcının Emberbound Warhorse modeli 2,2 m boyda biner; binici modelin kendi eyerine oturur. Üstünde saldırı ve beceri serbest, hız at kadar; koşarken kor saçar, ara sıra kişner. Boss Vadisi (Ayaz Muhafızı, Zümrüt Zehir Örümceği, Dev Kurt Örümceği), Kızıl Savaş Atı ve Sakura Ejderi'nden %5 düşer. GM'ye bir kez çantaya verilir. Evcil hayvan sürümü yerinde.
- Koşu düzeltmesi (pet için de): arka toynağın ucu ve bilek tüyleri artık uzamıyor (`rig()`: `legGap` ön/arka ayrımı, yeni `tailCurve`; modelde kuyruğu ayağa bağlayan 62 üçgen kapatıldı).

### 9.377 Volkan yumurtası ve metin taşlarının kasırgası
- Beşinci metin taşı: **Volkan Yumurtası** `metin_volkan` (Şeytan ve Açgözlülük Metini). Volkan Metin Ovası'nda çıkar.
- **Enerji kasırgası** (`props/kasirga.glb`, 1.258 üçgen, 112 KB, `tools/vortex.py`): kullanıcının Tornado Vortex modeli bütün metin taşlarının ve Ateş Metini'nin üstünde döner. Kasırga, yerdeki halka ve kıvılcımlar taşın kendi renginde (`METIN_MODEL`). Vurulunca ve kırılırken hızlanır, 60 m'den uzakta çizilmez.

### 9.378 Zırh taşlarının kristal modelleri
- Zırha takılan beş ruh taşı kullanıcının kristalleriyle görünür: **Yaşam** `ruh_cehennem` (Inferno Crystal), **Savunma** `ruh_kale` (Mana Crystal), **Hız** `ruh_azur` (Azure Prism), **Büyü** `ruh_mavi_prizma` (Blue Crystal Prism), **Kaçınma** `ruh_yasam` (eski Yaşam Taşı'nın Celestial Prism modeli). Etkileri ve eşya anahtarları aynı; seviye arttıkça parlar (`KRISTAL_RUH`, game.js).

### 9.379 Silah taşlarının kristal modelleri
- Silaha takılan on ruh taşı da kullanıcının kristalleriyle görünür (`STONE_MODELS`, gen_data.py). Kendi renginde: **Kırma** pembe elmas `ruh_elmas_pembe`, **Lanetli** `ruh_bosluk` (Violet Void Crystal), **Çeviklik** `ruh_buzul` (Azure Shard). Renk çeşidi (`tools/gemtint.py`, biçim aynı): **Delme** altın elmas, **Şövalye** yakut elmas, **Canavar** kehribar ve **Suikastçı** gece mavisi (Violet Void), **Güç** turuncu (Inferno), **Büyücü** yeşil (Azure Prism), **Fatih** altın (Blue Crystal Prism). Etkiler ve anahtarlar aynı.

### 9.380 Beş yeni zırh, bütün parçaları karaktere oturur
- Yeni zırhlar (bütün sınıflar, metin taşından düşer): **Gölge Diş** `zirh_fang` (Sv. 75, Shadowfang), **Kızıl Nöbetçi** `zirh_nobetci` (80, Crimson Sentinel), **Mor Şimşek** `zirh_simsek` (85, Lightning Leather), **Mavi Alev** `zirh_azur` (90, Azure Flame), **Lav Lordu** `zirh_lav` (95, Balrog Cinderplate).
- **Yeni giydirme:** `tools/armorwear.py` her köşeye vücut parçasını (gövde, kol, önkol, uyluk, baldır, ayak, etek) yazar; `fitWear` (armorparts.js) bunları karakterin aynı kemiğine, onun ölçüsünde taşır. Omuzluk, kolluk, pantolon, çizme ve etek de görünür. Kask ve eldiven parmakları giyilmez (yüz ve el karakterin kendisi kalır). Eski zırhlar eski yolla devam eder.

### 9.381 İki boss, iki binek, altı silah
- **Dev Yaban Domuzu** `dev_domuz` (Sv. 86, Boss Vadisi; çizgi boyunca hücum eder) ve **Ateş Akrebi** `ates_akrebi` (Sv. 80, Volkan Metin Ovası'nda 2 tane; ateş yetenekleri): `tools/beastrig.py`. Domuz kendi Meshy iskeletini kullanır, akrebin iskeleti burada kurulur. Klipler: Idle, Walk, Run, Atk, Atk2, Hit, Roar, Death. Boss Vadisi'nde artık dört tür boss üçer tane.
- **Kar Kaplanı** (`karkaplan_muhru`, binek `karkaplan`; Domuz ve Ayaz Muhafızı'ndan %5) ve **Tüylü Koşucu** (`tuylu_muhru`, binek `tuylu`; Akrep ve Zümrüt Örümcek'ten %5): `tools/mountrig.py`. Kaplanın ön ayakları arasında yere sarkan zincir adımda gerildiği için kesildi. GM'ye birer kez verilir.
- **Fırtına silahları** (Elemental Warlord Arsenal; `tools/cephane.py` + `bottles.py`), metin taşından: Kızıl/Gölge/Altın Fırtına Kılıcı (75/85/95, bütün sınıflar), Alaca/Altın/Mor Fırtına Baltası (80/90/99, Şövalye ve Lanetli).

### 9.382 Dört zırh daha
- `tools/armorwear.py` ile: **Kara Haçlı Paltosu** `zirh_hacli` (Sv. 78, Dark Crusader Vestments), **Gök Büyücüsü Pelerini** `zirh_buyucu` (83, Ethereal Enchanter's Attire; dosyadaki küçük ikinci kopya atıldı), **Kızıl Haçlı** `zirh_kizilhac` (88, Crimson Crusader), **Kan Şövalyesi** `zirh_kanli` (98, Blood Knight). Metin taşından düşer, bütün sınıflar giyer.
- FBX + PNG paketi: `tools/fbxraw.py` ham GLB yapar. Ayak ucu baldır kadar şişirilmez (koşarken uzuyordu). Yeni zırh ve Fırtına silahlarının simgeleri aydınlatıldı (`KOYU_ZIRH`).

### 9.383 Alev Savaşçısı Zırhı ve zırh düzeltmeleri
- **Alev Savaşçısı Zırhı** `zirh_alev` (Sv. 93, Emberflame Warrior; metin taşından, bütün sınıflar). Yakanın içindeki boyun kütüğü giyilmez.
- Düzeltme: çizmenin ucu etek sayıldığı için koşarken uzuyordu (Mavi Alev, Kızıl Haçlı, Gök Büyücüsü, Kan Şövalyesi). Ayak boyu artık karakterin kendi ayağından ölçülür; üst kol en çok 1,25 kat genişler.

### 9.384 Gölge Elfi'ne kendi becerileri
- Gölge Elfi artık Suikastçı becerilerini değil kendi dört becerisini kullanır (`skills.json` `elf_golge`, kaynak `tools/gen_data.py`): **Cehennem Pençesi** `g_pence`, **Neon Çiçek** `g_cicek`, **Ejder Baltası** `g_balta`, **Anka Dansı** `g_anka`. Eski becerilere verilen puanlar girişte kendiliğinden iade edilir.
- Modeller: `client/models/fx/` cehennem_pence, neon_cicek, ejder_balta (`tools/meshypet.py --efekt`: yalnız renk dokusu). Anka modelsiz, kodla çizilir (`phoenix`, `featherMat`).
- Efektler `fx.js` sonunda (`golgePence`, `golgeCicek`, `golgeBalta`, `golgeAnka`); taç yaprakları gölgelendiricide bükülür (`uBend`), modeller yırtılarak belirir (`uWipe`), yanarak silinir (`uErase`). Hareketler `game.js` `MOVES.g_*`, sesler `audio.js` `elfSound`; vuruş anları sunucudaki `hits` ile aynıdır.

### 9.385 Kara Samuray Zırhı, iki kılıç ve kişiye özel hediye
- **Kara Samuray Zırhı** `zirh_samuray` (Sv. 97, W7 Dark Samurai; `tools/armorwear.py` `samuray`, geniş omuz plakası `sode` ön kolla bükülmez). **Kan Yası Kılıcı** `kan_yasi` (98, Bloodmourne) ve **Tutulma Diken Kılıcı** `tutulma_kilic` (92, Eclipse Thornblade); `tools/meshypet.py --roll` ile dikleştirildi. Metin taşından düşer, bütün sınıflar kullanır.
- Kişiye özel hediye: `server/game/world.js` `HEDIYELER` tablosundaki ada girişte bir kez verilir (`quests.hediye`). `dfrlll` bu üç eşyayı alır.

### 9.386 Kızıl Gece Elbisesi ve süslenen Gölge Elfi becerileri
- **Kızıl Gece Elbisesi** `zirh_gece` (Sv. 86, Crimson Nocturne; zırh yuvası, metin taşından, bütün sınıflar). `tools/armorwear.py` `gece`: `cuff` eteğe yapışık kol fırfırını kesip kola verir ve boşluğu arka kırmaların kopyasıyla kapatır, `bel` korseyi genişletir.
- Gölge Elfi becerilerine üç model eklendi (`client/models/fx/`): `ruzgar_kesik` (`windSlash`; pençe, çiçek, anka), `simsek_patlama` (`burstStar`; çiçek ve balta), `altin_muhur` (`goldenSigil`; anka). Hasar ve süreler değişmedi.

### 9.387 Gölge Elfi'ne özgün dört yeni beceri
- 9.384'teki beceriler kaldırıldı (verilen puanlar girişte iade edilir). Yenileri: **Vakum Girdabı** `g_girdap` (her ara vuruşta ortaya çeker), **Kan Orkidesi** `g_orkide` (ilk vuruştan hapseder, hasarın %12'si can olur), **Gölge İnfazı** `g_infaz` (7 kritik vuruş; canı %35 altındaki yaratığa x1,5), **Altın Hüküm** `g_hukum` (altı balta + ışık sütunu, yakma).
- Sunucuda yeni beceri özellikleri (`zone.js` `useSkill`): `pull` (boss çekilmez), `trap` (sersemletme her vuruşta), `execute` (düşük cana çarpan).
- Efektler `fx.js` `golgeGirdap/golgeOrkide/golgeInfaz/golgeHukum`; altı model de `client/models/fx/`. Hareketler `MOVES.g_*` ve `gorkide/ginfaz/ghukum` duruşları.

### 9.388 Yeni karakter: Nurcan
- **Nurcan** (`nurcan`, taban sınıf `sura`; Dark Thorn Queen Ultra). `tools/charmeshy.py` + `tools/rig/nurcan.json`: `_rad`/`_kol` dikenli kollukları kola bağlar, `_duz` adım atmış bacakları eteğinden ayırıp dik duruşa çevirir, `_etek` eteğin bacağı izleme payıdır. Başlangıç silahı **Diken Tacı Kılıcı** `nurcan_kilic` (Kan Yası modeli). Zırhlar görünüşünü değiştirmez (`noParts`).
- Kendi dört becerisi: **Diken Yolu** `r_diken` (kanama), **Dikenli Kırbaç** `r_kirbac` (kendine çeker), **Kanlı Gül** `r_gul` (hapseder, %14 can emer), **Kraliçenin Bahçesi** `r_bahce`. Sarmaşık ve güller kodla çizilir (`fx.js` `vineGeo`, `roseGeo`).

### 9.423 Köy açıldı, Taş Ocağı'nın zemini ve taşları yenilendi
- **Köy** (harita 0, `sade`): Dağ Konağı, Japon Kalesi, ışınlanma portalı/taşı/küresi, Zindan Portalı ve bütün ağaçlar, çalılar, yılbaşı çamları kaldırıldı (modeller duruyor). Işınlayıcı ve Zindan Bekçisi yerinde; Gölge Kalesi'ne Bekçi ya da Menü › Zindan götürür. Karşı geçidi olmayan haritaya dönen oyuncu doğuş noktasına gelir.
- **Taş Ocağı** (harita 26): zemin kullanıcının kaldırımı (`ocak_tas`, `tools/zemin/ust_ocak.html`), kırılan taşlar `maden_garnet` ve `maden_zumrut_kule`; süs kayaları kalktı. Can ve ganimet aynı.
- `meshypet.py`: normalleri sıfır yazılmış dosyayı tanır, yüzeylerden hesaplar.

### 9.422 Başlık dönüşümü: kullanıcının sekiz başlığı
- Zincir `BASLIK` (gen_data.py): Yılanlı Güneş (Sv. 70, savunma 60) → Zümrüt Geyik → Kara Boynuz → Altın Oni → Kor Pulu → Alev Perisi → Cehennem Kemiği → Boynuzlu Kral Tacı (Sv. 99, savunma 160). Modeller `baslik_*`; başlık karakterin kafasında görünmez, güç verir.
- İlki Sv. 70-84 metin taşından düşer, yeni karakter onunla (+0) başlar. Eski dönüşümdeki miğferler +9'da yeni zincire geçer.

### 9.421 Küpe dönüşümü: kullanıcının beş küpesi
- Zincir `KUPE` (gen_data.py): Turkuaz Yankı (Sv. 70, can 380, savunma 32) → Turkuaz Damla → Yakut Şelale → Altın Güneş → Ametist Avize (Sv. 99, can 800, savunma 70). Modeller `kupe_*`.
- İlki Sv. 70-84 metin taşından düşer, yeni karakter onunla (+0) başlar. Eski dönüşümdeki küpeler +9'da yeni zincire geçer.

### 9.420 Kolye dönüşümü: kullanıcının dokuz kolyesi
- Zincir `KOLYE` (gen_data.py): Orkide (Sv. 70, can 450) → Rüzgârlı Kaya → Rünlü Zümrüt → Kızıl Şelale → Safir Hale → Ametist Kelebek → Turkuaz Jaguar → Gece Gözü → Altın Ejder (Sv. 99, can 1000). Modeller `kolye_*` (`tools/meshypet.py`).
- İlki Sv. 70-84 metin taşından düşer, yeni karakter onunla (+0) başlar. Eski dönüşümdeki kolyeler +9'da yeni zincirin kendinden güçlü ilk basamağına dönüşür.

### 9.419 Zırhlar ve kostümler karakterde bozulmadan durur
- `armorparts.js`: iç giysi ve etek altındaki bacak `geriIt` ile kumaşın gerisinde çizilir; omuzdan, dirsekten, etekten taşmaz.
- `YAPIS` / `YUMUSAK`: Mavi Alev, Kara Haçlı, Dikenli ve Isis etekleri bacakla birlikte sallanır, bacak kumaşı delmez.
- Dikenli Obsidyen'in omuz boynuzları omuza sabit; kol inince yüze yatmaz.

### 9.418 Yeni zırh zinciri (15 basamak) ve üç giyim kostümü
- **Zincir** `ZIRH_ZINCIR` (gen_data.py): kullanıcının son takımları, Diken Gölgesi (Sv. 70) → Kara Ruh (Sv. 99). Savunma her basamakta artar (170 → 290). Kadında 8 görünüş (ilk yedisi ikişer basamak), erkekte 15.
- Eski zincirdeki zırhlar silinmedi: +9 olunca yeni zincirin kendinden güçlü ilk basamağına dönüşür. Yeni karakter Diken Gölgesi Zırhı +0 ile başlar.
- **Kostümler** (`giyim`, `cins`): `kostum_hacli` (erkek), `kostum_nobetci`, `kostum_gece` (kadın); Kostümcüde 2.000.000 Yang. Zırhın yerine görünür, güç vermez. Aynı görünüşlü zırhlar artık metin taşından düşmez.

### 9.417 Buz Savaş Beyi, Eclipsara kadın zırhı; ters giyilen zırh düzeltmesi
- **Buz Savaş Beyi** `buz_savas_beyi` (model `buz_lordu`, Frostbound Warlord; Sv. 72, can 24.000, 3,1 m): Kış Ovası'nda 11 tane, dört bölgede. İskeletsiz modele `tools/klipaktar.py` iskelet kurar ve Gece Zırhlı Savaş Lordu'nun hareketlerini aktarır; kılıç kendi kemiğinde durur.
- **Eclipsara** `zirh_ucurumkanat`: Uçurum Beyi Zırhı'nın kadın görünüşü (önce Valkyrie idi). `takimzirh.py` `don` (çapraz duran bedeni düzeltir), kanatlar gövdeye bağlı.
- **Düzeltme:** zırh yüklenirken karakter dönerse yönü yanlış hesaplanıyor, zırh ters giyiliyor ve öyle kalıyordu (`armorparts.js`). Yön artık iskeletin omuz çizgisinden alınır.

### 9.416 Dokuz yeni zırh modeli, yedi yeni zırh
- Erkek: Thornshadow Knight (`zirh_dikengolge`), Corrupted Knight (`lanetli`), Ice Knight (`buz`), Abyssal Horned Warlord (`ucurum`), Crimson Void Knight (`kizilbosluk`), Eclipse Paladin (`tutulma`), Ancient Cosmic Emperor (`kozmik`). Kadın (göğüs bölümü olan): Isis Guardian (`isis`), Crimson Valkyrie (`valkur`).
- Yedi eşya, Sv. 76-99 metin taşlarından nadiren düşer; kadın görünüşü `gen_data.py` ZIRH_KADIN'da (Güneş Tutulması ve Kozmik: Isis; Kızıl Boşluk ve Uçurum: Valkyrie).
- `tools/takimzirh.py`: eklem derinliği kendiliğinden ölçülür, `pelerin` eğimli düzlem, `etAlt`, `sal`, `bel`, `onEtek`. `tools/meshyfbx.py`: Meshy FBX paketi -> ham GLB. `tools/meshypet.py --boy`.

### 9.415 Kadın ve erkek zırhları ayrı, üç yeni zırh
- Zırh eşyası tek, görünüşü giyene göre: `items.json` `model` erkek, `modelK` kadın (`gen_data.py` ZIRH_KADIN / ZIRH_ERKEK); cinsiyet `classes.json` `kadin`. Göğüs bölümü olan modeller kadınlarda. `game.js` `cinsEsya` görünüşü ve simgeyi seçer.
- Zırh zinciri 8 basamak: sonuna **Dikenli Obsidyen Zırhı** (erkek Obsidian Warlord, kadın Dreadthorn) ve **Kara Ruh Zırhı** (erkek Dark Armor Knight, kadın İkiz Ruh). Sitede iki ayrı sıra.
- Yalnız göğüslük olan zırhlara (`armorparts.js` ESLIK) başka tam zırhtan kolluk, baldırlık ve çizme gelir, rengi çevrilir; tek renk tayt kalktı.
- `tools/takimzirh.py` `parca`: parçaları dağınık dosyayı toplar. `tools/soy.py` `yan`, `butun`: omuz artıkları ve saç kırpıkları temizlendi (Nurcan, Paladin, Ak Ejder).

### 9.414 Silah sırtta taşınır
- `client/js/entities/sirt.js`: savaş yokken silah sırt kemiğine (`Spine2`) bağlıdır; vurunca, beceri kullanınca ya da vurulunca ele geçer, son vuruştan 6 sn sonra sırta döner. Tek silah nesnesi vardır, el ile sırt kemiği arasında taşınır.
- Sırttaki yer hesaplanır: beden/zırhın sırt yüzeyi ve silahın biçimi ölçülür. Kılıç, balta, çekiç, hançer kabzası sağ omuzda; asa, yay, kargı başı yukarıda; çift silah çapraz. Zırh ya da silah değişince yeniden ölçülür.
- Çekme 0,42 sn (vuruş gelmişse 0,2), koyma 0,85 sn; yarıda geri dönebilir. Karakter seçme ekranında silah elde kalır.
- `ikiel.js`: kargının başını yere indiren düzeltme kademeli oldu.

### 9.413 Giyilen zırh karakterin üstünde değişir
- Zırh giyilince karakterin kendi kıyafeti kalkar; yüz, saç, taç, boyun ve eller kalır, yerine zırhın gerçek modeli gelir. Çıkarınca kendi kıyafeti döner. 13 karakterin hepsinde (önceden 9'unda `noParts` yüzünden hiç değişmiyordu).
- **Maske:** `tools/soy.py` her karakter dosyası (chars, chars_hq, chars_lq) için kalacak üçgenleri bulur (`client/models/soy/*.bin`), `client/js/entities/soy.js` uygular. **Karakter modeli yeniden üretilirse `python3 tools/soy.py <karakter>` de çalıştırılmalı**; üçgen sayısı uymazsa kıyafet kaldırılmaz.
- **Tam takımlar:** Yıldızdökme, Altın Nöbetçi, Altın Paladin, Ağır Plaka ve Ejder Plaka artık baştan ayağa giyilir (`tools/takimzirh.py`; önceden yalnız göğsü görünüyordu). Acemi-İmparator zırhları da bu modelleri kullanır.
- Parçalı zırhların altına koyu iç giysi, yalnız göğüslük olanların altına zırhın renginde düz takım gelir (`armorparts.js` `opt.soy`). Sadece görünüş; zırh güçleri aynı.

### 9.412 Kış Ovası: karlı çamlar ve Ayaz Tüyü Asası
- Kodla çizilen koni çamların yerine kullanıcının karlı çamı (Snowcrowned Pine) geldi: `props/kar_cami.glb`, `tools/dilim.py` ile 10 katman, 40 üçgen (küçültülünce 320 binin altına inmiyordu). Arazi yüksekliğine oturur; yuvaların ve asanın 5 m yakınına süs serpilmez.
- **Ayaz Tüyü Asası** (Frostfeather Scepter) doğuş noktasının yanında kara saplanmış 9,5 m'lik anıt: `props/buz_asasi.glb`.

### 9.411 Kış Ovası: karlı dağlar ve buz yuvaları
- Harita 21'in çevresine kullanıcının karlı dağı (`props/karli_dag.glb`, 1 milyon üçgenden 12 bine) iki boyda 10 kez dizildi (oyun alanı dışında, çarpışma yok); sis 55-200 m'ye açıldı.
- **Buz Yuvası** (Frostwoven Nest, 1,86 milyon üçgen) sadeleşince bozulduğu için `tools/dilim.py` ile 14 saydam katmana çevrildi (`props/buz_yuvasi.glb`, 56 üçgen); düz yerlere 9 tane kondu, içinden geçilmez.
- Kar haritasının kenarındaki gri şerit giderildi (etek zemini ortam ışığı alan malzemeye geçti).

### 9.410 Kargı zinciri (iki elle) ve İblis Magma Kılıcı
- Yeni zincir: **Yeşil Ejder Kargısı** `yesil_kargi` (70, 285; metin taşından) → **Gök Diş Teberi** `gok_teber` (85, 365) → **Hiçlik Dişi Kargısı** `hiclik_kargi` (99, 445) → **Cehennem Zincir Kargısı** `zincir_kargi` (100, 530) → **Tutulma Biçeni** `tutulma_kargi` (100, 610). Kılıç zincirini kullanan herkes takar.
- **İki elle tutuş** `client/js/entities/ikiel.js` (`models.js` içinde `ikiel: true`): dururken ve koşarken başı yerde, iki el sapta (iki kemikli kol hesabı); normal vuruşta sol el sapta kalır. Beceri sırasında ve binekte sağ elde.
- **İblis Magma Kılıcı** `iblis_magma` (100, 620): kılıç zincirinin yeni sonu. Modeller `tools/meshypet.py --roll 90` ile 14 bin üçgen.

### 9.409 İkiz Alev Lordu: üç yeni beceri
- Alev Çarkı aynı kaldı (4. sıra). `a_ikiz`, `a_girdap`, `a_tutulma` kalktı; onlara verilen puanlar girişte kendiliğinden geri gelir (`sendSkills`).
- **Alev Kılıcı** `a_isik`: 45 sn saldırı +20 (her seviye +17, 20. seviyede +343), bekleme 60 sn. Kılıç süre boyunca yanar (`kahraman.js` `kilicIsik`); haritaya sonradan gelenler de görür (`publicPlayer.isik`). Güçlendirme `atk_kilic` yuvasında durur, saldırı iksirini silmez, üstüne eklenir (`sk.buff.yer`).
- **Deprem Darbesi** `a_deprem`: kılıç yere saplanır, üç sarsıntı, 7,5 m, 1,6 sn sersemletme, bekleme 20 sn. **Çift Vuruş** `a_cift`: kızıl ve kara iki kesik, bekleme 7 sn.

### 9.408 Yeni karakterlere efekt modelleri; Neon Uçurum Kanadı, Volkan Mızrağı
- Efekt modelleri (`client/models/fx`, `tools/meshypet.py --efekt`), ortak kod `client/js/beceri/kahraman.js`: `morSimsek` (Violet Lightning Convergence, 5,8 milyon üçgenden 22 bine), `morGirdap` (Purple Lightning Vortex), `alevSarmali` (Fire Spiral), `hilal({ kesik })` (wind vacuum slash; dosyası 9.386'dan beri `ruzgar_kesik`).
- **Ak Ejder Hükümdarı:** Ak Ejderin Gazabı'nda mor şimşekler iner, Ejder Sarmalı'nda mor girdaplar döner. **İkiz Alev Lordu:** Alev Çarkı ve Cehennem Girdabı'nda alev sarmalı. **Gök Muhafızı:** Rüzgâr Hilali, Gök Adımı ve Göğün Hükmü'nde rüzgâr kesiği. Hasarlar değişmedi.
- **Neon Uçurum Kanadı** `kanat_neon_ucurum` (Sv. 75; saldırı 44, can 480, mana 240, savunma 16): Kanat Sandığı, Gece Zırhlı Savaş Lordu ve Mor Hisar Lordu (%0,3).
- **Volkan Mızrağı** `volkan_mizrak` (100, 520): asa zincirinin yeni sonu; iki başlı, ortadan tutulur.

### 9.407 Üç erkek karakter: Gök Muhafızı, İkiz Alev Lordu, Ak Ejder Hükümdarı
- Taban sınıf `sura`. Modeller `tools/meshypet.py --tris 200000 --tex 4096 --tex2 2048` → `tools/charmeshy.py` + `tools/rig/<ad>.json`. Yeni rig seçenekleri `_duz.ayak` (parmak ucundaki ayağı düz bastırır), `_duz.yere` (tabanı y=0'a indirir), `_duz.kirinti` (kopan küçük parçaları atar).
- **İkiz Alev Lordu** (Eclipse of Twin Flames) havada süzülüyordu: katı alevler `tools/alevayir.py` ile renginden ayrıldı.
- Beceriler modül olarak: `client/js/beceri/gok_muhafizi.js` (`h_*`), `alev_lordu.js` (`a_*`), `ak_ejder.js` (`j_*`); ortak parçalar `kahraman.js` (uçan hilal, ışık kılıç, kıvrılan ejder, buz kristalleri). Zamanlar `gen_data.py` `SKILLS` ile aynı. Savaş Sanatı ayrımı artık `SKILLS.sanat` listesine bakar (`isSanat`).
- Başlangıç silahları: `gok_kilic`, `ikizalev_kilic`, `akejder_kilic`. Simgeler ve portreler `tools/ikon/`.

### 9.406 Kara Pagoda; Rün Kılıcı, Ay Parçası Çekici, Hortlak Kemiği Kalkanı
- **Kara Pagoda** (`kara_pagoda`, Classic Dark Pagoda; 4,3 milyon üçgenden 70 bine, 26 m): Atabis Köyü'nde meydanın güneydoğusu (60, 49), süs; içine girilmez.
- **Uçurumun Rün Kılıcı** `run_kilic` (Runeblade of the Abyss; 100, 580): kılıç zincirinin yeni sonu.
- **Ay Parçası Savaş Çekici** `ay_cekic` (Moonshard Warhammer; 100, 570): balta zincirinin yeni sonu. Model `meshypet.py --roll 25` ile dikleştirildi.
- **Hortlak Kemiği Kalkanı** `kemik_kalkan` (Wraithbone Bulwark; 100, savunma 165, can 450): kalkan zincirinin yeni sonu.
- Sitedeki balta zinciri sekiz basamağın hepsini gösterir.

### 9.405 Gölge Kalesi (zindan girişi) ve Mor Muhafızlar Hisarı
- **Gölge Kalesi** (harita 36, Fortress of Shadows): zindanın girişi. Köydeki Zindan Portalı, Zindan Bekçisi ve Menü › Zindan buraya getirir; köprüden geçilip kapıdaki mor daireye girilince Karanlık Mağara başlar (`zindanGiris`, `server/game/dungeon.js`). Seviye, grup lideri ve bekleme süresi kuralları aynı. Yalnız köprü yürünür.
- **Mor Muhafızlar Hisarı** (harita 37, Citadel of the Violet Wardens, Sv. 85+): mor rün dairesinde **Mor Hisar Lordu** (Sv. 97, 6,6 m).
- `tools/mapmeshy.py`: `--only` (yürünen dikdörtgen) ve `--doldur` (küçük engel lekelerini temizler). Geçitlerde `gizli` (taş kapı çizilmez) ve `cik` (varış noktası); haritada `koy` (ölünce dönülen köy).

### 9.404 Kale Metin Meydanı'na boşluk zemini, Kristal Zırhlı Metin; Büyülü Kafatası Bıçağı
- **Zemin** `bosluk_kaya` (floating void ground): `tools/zemin/ust_bosluk.html` → `dikis.py` (kenarları en az fark eden hattan diker) → `zemin.py … 2.6 - duz`. `TILES`: `rot: 0` döndürülmez, `glow` mor damarlar ışır, `sat` doygunluk. `zemin` olan haritada ot bitmez, yol yok.
- **Kristal Zırhlı Metini** (`metin_zirhli`, Shardhelm of the Obsidian Crags; `eggstone.py --isik mavi`). Harita ayarı artık `ozelTas` (adlar) + `ozelPay` (toplam pay, 0.8).
- **Büyülü Kafatası Bıçağı** `kafatasi_bicak` (Arcane Skullblade; 100, 610): hançer zincirinin yeni sonu.

### 9.403 Atabis Köyü suru, atölye, taş zemin; Lav Damarı Metini; Astral Göz Tılsımı
- **Sur** (`def.sur`, `map.js` `buildSur`): ahşap çit ve kar çatılı kuleler yerine `props/obsidyen_sur.glb` (Obsidian Arcane Gate; 28 parça, çeyrek başına bir InstancedMesh), kapı yanlarında `run_sutun` (Azure Runic Obelisk), dört köşede `kor_fener_kulesi` (Ember Crown, 17 m). Kapı boşlukları aynı yerde.
- **Zemin** (`def.surZemin = 'koy_tas'`): surun içi kullanıcının arnavut kaldırımı (`tools/zemin/ust_koy.html` + `zemin.py … 4.2 .05,.047,.043`); `env.js` `TILES`. Surun dışı karlı kalır.
- **Çarkçı Atölyesi** (`carkci_atolyesi`, Cogsmith's Workshop; 5,3 milyon üçgenden 70 bine): doğu yolunun kuzeyinde (69, 5), süs; içine girilmez. `MODEL_PROPS.box` dikdörtgen çarpışma verir.
- **Lav Damarı Metini** (`metin_lav`, Lava Vein Obelisk): Kale Metin Meydanı'nda; `prizma` ve `lavtas` 0.35'er, kalanı eski metinler.
- **Tılsım yuvası** (`tilsim`) ve **Astral Göz Tılsımı** (`astral_tilsim`, Sv. 80; saldırı 60, can 350, kritik %5, delici %3): Sv. 80-94 metin taşından düşer, yükseltilir ve efsunlanır.

### 9.402 Eter Prizması Metini ve Buz Damgalı Hançer
- **Eter Prizması Metini** (`mobs/metin_prizma.glb`, Aether Prism Relic; `eggstone.py --isik kozmik`): Kale Metin Meydanı'ndaki taşların yarısı (harita ayarı `prizma: 0.5`). Canı ve düşürdükleri öteki metinlerle aynı.
- **Buz Damgalı Hançer** `buz_hancer` (Frostbrand Dagger; 100, 580): hançer zincirinin yeni sonu, çift elde.

### 9.401 Ayakkabı yuvası geri geldi, Kor kalkan ve miğfer, üç yeni silah, mor iksir
- **Ayakkabı** (`shoes`, 9.274'te kaldırılmıştı) yeniden kuşanılır: `EQUIP_SLOTS`'ta kolyeden sonra, envanterde maskenin yanında. Zincir kullanıcının beş çizmesi: Azur Rün `azur_cizme` (70) → Boşluk `bosluk_cizme` (85) → Yıldız Dokuyan `yildiz_cizme` (95) → Göksel Kanatlı `kanat_cizme` (99) → Cehennem Lordu `cehennem_cizme` (100). Savunma, can ve hareket hızı (%2-10) verir. İlki metin taşından düşer, yeni karaktere başlangıçta verilir. Efsun: can, mana, dayanıklılık, savuşturma, can yenileme, hareket hızı. Karakterin üstünde görünmez.
- **Kor Kalkanı** `kor_kalkan` (Molten Aegis) ve **Kor Boynuzlu Miğfer** `kor_migfer` (Emberhorn Helm): kalkan ve miğfer zincirinin yeni sonu.
- **Silahlar:** kılıç zincirinde ikinci sıraya Safir Savaş Kılıcı `safir_kilic` (370), sona Altın Ejder Palası `altin_ejder` (540); hançer zincirinin sonuna Kızıl Pullu Yılan Bıçağı `yilan_bicak` (550). Eski son kademede +10 ve üstü olanlar artısını korur, evrimleşebilir.
- **Güç İksiri** yeni mor şişeyle (`iksir_mor`, Amethyst Spellflask).

### 9.400 Kılıç zinciri yenilendi
- Dört eski kılıç zinciri (Gümüş, Kızıl, Kök Ruh, Kor Pala) kalktı. Yerine tek zincir: **Alev Palası** `alev_pala` (Sv. 70, 295; metin taşından düşer, Okçu ve Elf bununla başlar) → **Ruh Biçen Kılıç** `ruh_bicen` (99, 440) → **Eter Fırtınası Kılıcı** `eter_firtina` (100, 500). Eskisi gibi kılıç kullanan bütün sınıflar ve Daelithra. Balta ve asa zincirleri değişmedi.
- Eldeki eski zincir kılıçları girişte yenisine döner (`OLD_KEYS`): saldırısı 295'e kadar olanlar Alev Palası, 440'a kadar olanlar Ruh Biçen, zincir sonları Eter Fırtınası. Artı, efsun ve taş kalır.

### 9.399 Suikastçı silah zinciri yenilendi
- Eski altı hançer, Gölge Hançeri ve Buz Katana kalktı. Yeni zincir kullanıcının beş modeli, çift elde: **Excalibur** (Sv. 70, 270; metin taşından düşer, Suikastçı ve Gölge Elfi bununla başlar) → **Zümrüt Gece Hançeri** `zumrut_gece` (99, 430) → **Zümrüt Dişli Yılan Hançeri** `yilan_dis` (100, 460) → **Zümrüt Kıyamet Hançeri** `zumrut_kiyamet` (100, 490) → **Kızıl Cehennem Hançeri** `kizil_cehennem` (100, 520).
- Eldeki eskiler girişte dengi yeni silaha döner (`rules.js` `OLD_KEYS`); artısı, efsunu ve taşları kalır, saldırısı düşmez. "Hançer Savunması" çift silahların hepsine işler.
- Model: `tools/meshypet.py --roll` + `tools/isilti.py` (parlak desenler kendi ışığını verir); `ITEM_MODELS` `ox/oz` eğri sapı avuca oturtur. Tanıtım sitesinde Dönüşümler bölümü güncellendi.

### 9.398 Kızıl Enginlik (yeni harita)
- Harita 35 (kullanıcının Crimson Expanse modeli, Sv. 70, ~152 m): kanyonla çevrili kum ovası, metal harabeler, direkli disk yapı. 1,98 milyon üçgen → yakın 1 milyon + uzak 250 bin, 36 parça; dokular 4096. Işınlayıcı ile girilir; kuzey geçidindeki portal Atabis Köyü'ne çıkar.
- 14 Kum Kertenkelesi, 14 Benekli Sırtlan, 2 Ateş Akrebi.
- `tools/mapmeshy.py --wall`: direk ve çubuk gibi ince parçalar engel olur. Harita ayarı `grid: True`: sunucu da engel ızgarasını okur; yaratıklar kayanın içinde doğmaz, gezerken kayaya girmez.

### 9.397 Boss Vadisi zemini: Kızıl Harabe
- Boss Vadisi'nin zemini kullanıcının **Crimson Ruins** karosu. Model (584 bin üçgen, 37 MB) sahneye konmaz: üstten renk, kabartma ve pürüz dokusuna çekilir (`tools/zemin/ust.html` + `zemin.py` → `client/img/zemin/`; telefonda yaklaşık 0,5 MB).
- `env.js` `tileGroundMaterial`: 13 m'lik karolar bütün araziye döşenir, her biri rastgele çeyrek tur döner. Başka haritaya vermek için `gen_data.py`'de `m['zemin'] = 'kizil_harabe'`. Tepeler, yükseklikler ve çarpışma değişmedi; toprak yol kalktı, çakıl seyreldi.

### 9.396 Yeşil Kaya Golemi, Soytarı Örümcek, Acılar Kayası ve Lanetli Aynalar
- **Yeşil Kaya Golemi** (`kaya_golem`, 89) ve **Soytarı Örümcek** (`soytari_orumcek`, 95) Boss Vadisi girişinde; öteki beşi gibi yalnız kendi vuruş animasyonuyla (`yalniz`). Haritada 19 boss var.
- Golemin bekleme, yürüme, koşma, vuruş ve ölümü Meshy'nin; örümceğin üst gövdesi Meshy'nin (Walking, Running, Triple Combo'nun ilk pençesi), bacakları kodla (`tools/rig/klip.html`, uçlar yere basılı). Ham modelde sol ön bacağın kemiği yoktu, `tools/soytari.py` ekler. Paketleme `tools/bossmeshy.py paketle … yesil`.
- **Acılar Kayası** (`props/aci_kayasi.glb`, SkullRock and temple; 1,79 milyon üçgenden 60 bine): Lanetli Metin Harabesi'nde, 27 m. **Lanetli Ayna** (`props/kafatasi_ayna.glb`, Crimson Skull): Atabis Köyü'nde Zindan Portalı'nın iki yanında.

### 9.395 Savaş Sanatları: bütün karakterlere on ortak beceri (ikon, hareket, efekt, ses)
- Her beceri ayrı modül: `client/js/beceri/<ad>.js` → `{ key, sure, hareket, poz, efekt, ses }`; ortak gölgelendirici, duman, kaya, silah izi, yıldırım `ortak.js`; liste `index.js`. fx.js (`sanatOyna`), game.js (`MOVES`, `applyCast`) ve audio.js buradan okur.
- Veri: `tools/gen_data.py` `SKILLS['sanat']`. Açılış seviyesi `lv`; puanı sınıf puanından ayrıdır (`rules.js sanatPoints`: 10. seviyeden başlayarak seviye başına 2). Sınıf becerileri ve puanları değişmedi.
- Sunucu: `hat` hedefi (ilerleyen dalga; hasar dalga düşmana ulaşınca), `gecik`/`sekme` (sırayla sıçrayan zincir), `savur` (`mobHava`: yaratık havaya kalkar, boss kalkmaz).
- Beceri çubuğu: 1. sayfa sınıf, sonraki sayfalar beşer Savaş Sanatı (sayfa düğmesi / Tab).
- İkonlar: `tools/ikon/sanat.py` (512 PNG + oyun webp). Ejder başı: `tools/ejderbas.py` (142 KB).

### 9.394 Orman Ecesi artık Fırtına Ecesi: ağaç/mantar becerileri kalktı, hepsi kılıç ve şimşek
- Taban sınıf `sura`, silah **Fırtına Kılıcı** (anahtar `menekse_asa` kaldı, model `ametist_kilic`; eldeki asalar kılıç olur). Eski karakterler yüklenirken `sura` sayılır.
- Beceriler (anahtarlar aynı): Şimşek Kesiği (`v_sarmasik`), Kılıç Yağmuru (`v_spor`), Fırtına Dansı (`v_nefes`), Gökyaran (`v_kadim`). Efektler `fx.js` `firt*`, hayalet kılıç `ghostSword`/`swordDrop`.
- Ortak bitiş patlamasından (`bigBlast`) yaprağa benzeyen yıldız çıktı, yerine şimşekler geldi (Ay Kılıççısı da yararlanır).

### 9.393 Ay Büyücüsü artık Ay Kılıççısı: bütün hareketleri kılıçla
- Taban sınıf `sura`, silah **Hilal Kılıcı** (anahtar `hilal_asa` kaldı; eldeki asalar kendiliğinden kılıç olur). İlk sürümde açılan karakterler yüklenirken `sura` sayılır (`world.js`, `characters.js`).
- Beceriler: Ay Hilali (üç savuruş), Ay Işığı Dansı (`y_iksir`: üç tur), Yıldız Kesiği (`y_yildiz`: beş darbeyle yıldız), Ay Tutulması (kılıç göğe kalkar, 2,6 sn'de iner). Kılıç izi `moonBlade`.

### 9.392 Boss Vadisi girişindeki beş boss yalnız kendi vuruşunu kullanır
- `bossCfg.yalniz` (treant.js `yalniz`): atılma, kök, sarmaşık, patlama, öfke ve yer uyarısı yok. Yanına gelince vurur, hasar animasyonun indiği anda önündeki alana gelir (kısa toz ve ses).

### 9.391 Orman Ecesi, Ay Büyücüsü, Bozkurt Savaş Lordu, İkiz Ruh takımı, beceri simgeleri ve yeni karakter ekranı
- **Orman Ecesi** (`orman_ecesi`; Violet Thornwarden) ve **Ay Büyücüsü** (`ay_buyucusu`; Crescentbound Enchantress): taban sınıf `saman`, `tools/charmeshy.py` + `tools/rig/`. Yeni rig seçenekleri: `_asa` (eğri asa), `_bas` (yana dönük başı öne çevirir), `_kolayir` (eteğe yapışık eli ayırır). Becerileri `v_*` ve `y_*` (`fx.js`, `game.js` MOVES, `gen_data.py`). Başlangıç silahları **Menekşe Dal Asası** ve **Hilal Asası**.
- **İkiz Ruh Zırhı** `zirh_ikiz` ve **İkiz Ruh Katanası** `ikiz_katana` (99. seviye, metin taşından): `tools/zirhayir.py` askıyı ve standı ayırır.
- **Bozkurt Savaş Lordu** `kurt_lord` (92. seviye) Boss Vadisi girişinde.
- **Beceri simgeleri:** `tools/ikon/` (3B model + kodla çizilen efekt) → `client/img/beceri/<beceri>.webp`. Yeni beceri eklenince `tarif.js` içine satır eklenir. Aynı araç `--portre` ile karakter portrelerini yazar (`client/img/portre`).
- **Karakter oluşturma ekranı:** solda portreli liste, ortada 3B karakter, sağda tanıtım, güç çubukları ve beceriler (dokununca karakter gösterir: `lobbySkill`), altta krallık ve ad.

### 9.390 Boss Vadisi girişine Karanlık İblis Lordu ve Mantarlı Orman Devi
- **Karanlık İblis Lordu** (`iblis_lord`, 94. seviye) ve **Mantarlı Orman Devi** (`mantar_dev`, 85. seviye) girişte iki savaş lordunun hemen arkasında durur. Boss sınırı 20 oldu, haritada 16 boss var.
- `tools/bossmeshy.py`: `iblis` boşta duran kopuk kılıcı avuca taşır, `dev` sopanın sapını sağ ele bağlar; `paketle … mor|orman` yalnız parlayan yerleri ışıtır (ham modelde her yer parlaktı).
- `SWORD_BOSS` (game.js): silahla vuran dört bossun darbe renkleri.

### 9.389 Boss Vadisi girişine iki savaş lordu ve Kozmik Kristal metin taşı
- **Kafatası Savaş Lordu** (`kafatasi_lord`, 88. seviye) ve **Gece Zırhlı Savaş Lordu** (`gece_lord`, 91. seviye) haritanın girişinde, yolun iki yanında durur (`bossSpots` ilk iki nokta); eski 12 boss kendi yerinde kalır (`BV_SPOTS`). Panelin boss sınırı 16 oldu.
- `tools/bossmeshy.py`: `duzelt` kılıcı tümüyle sağ el kemiğine bağlar (ham modelde bacağa bağlıydı, bükülüyordu), `paketle` klipleri modele yazar. Yürüme ve koşma Meshy'nin, bekleme, böğürme, saplama ve ölüm kodla yazıldı; vuruş kemikte 0,56 sn'de iner. `atkMax` vuruş klibinin kısaltılma sınırıdır.
- **Kozmik Kristal** (`metin_kozmik`) Düşüş ve Pung-Ma metinlerinin modeli oldu (`eggstone.py --isik kozmik`); `METIN_MODEL` 4. değeri toprağa gömülme payıdır.

