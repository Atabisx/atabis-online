# ATABİS ONLINE — Kadim Eşyalar Tasarım Sistemi

Kaynak: `client/js/world/relics.js` (tek kaynak: envanter ikonu + yerdeki model + nadirlik efekti).
Yeniden üretim: `node tools/relic_render.js /promo/relic.html design/relics/out` (tools/relic_render.html sayfasını kullanır).

## Eşyalar ve siluetler
| Eşya | Oyun anahtarı | Siluet | Renkler | Merkez motifi |
|---|---|---|---|---|
| Efsun Nesnesi | `efsun` | Uzun obsidyen elmas + iki eğik altın halka + altın uç dikenleri | Siyah, kırmızı, altın | Yüzeyde kırmızı parlayan kadim rünler |
| Değiştirme Taşı | `efsun_degis` | Geniş kristal öbeği (uzun orta kristal + 5 eğik kristal), gümüş kaya taban | Mor, mavi, gümüş | Ortada titreşen büyü enerjisi çekirdeği |
| Kutsama Kağıdı | `kutsama` | Geniş dikdörtgen parşömen, iki ucunda altın çubuklu rulo | Parşömen, altın | Altın çift çember + yıldız + kutsal rünler, çevrede ışık parçacıkları |

Üç siluet birbirinden farklı: dikey elmas+halka / yayılan kristal öbeği / yatay geniş rulo.

## Nadirlik kademeleri
| Kademe | Ad | Renk | Etki |
|---|---|---|---|
| 0 | Sıradan | #f4f1e8 | Efekt yok |
| 1 | Nadir | #5fb0ff | Hafif parlama, az kıvılcım, zemin halkası |
| 2 | Efsunlu | #b46bff | Parlama, kıvılcım, zemin halkası, soluk ışık sütunu |
| 3 | Kadim | #ffc83a | Güçlü parlama, bol kıvılcım, yayılan halka, ışık sütunu |
| 4 | Mitik | #ff3b3b | En güçlü parlama, yoğun kıvılcım, geniş halka ve ışık sütunu |
Oyundaki varsayılanlar: Efsun Nesnesi = 4, Değiştirme Taşı = 2, Kutsama Kağıdı = 3 (`DEFAULT_TIER`).

## Renk paleti
Siyah #0d0a0c · Altın #e8b54a · Açık altın #fff0a8 · Koyu kırmızı #c01a1a · Parlak kırmızı #ff3a2a · Mor #8a3cff · Mavi #3d7bff · Gümüş #cfd6e2

## Malzemeler
Obsidyen: metal 0.85, pürüz 0.16, clearcoat. Altın: metal 1.0, pürüz 0.28. Kristal: yarı saydam, iridesans, flat shading. Gümüş: metal 1.0, pürüz 0.3. Parşömen: pürüz 0.95, yanık kenar dokusu, emisif altın işleme.

## İkon kuralları
512x512 RGBA, tam şeffaf arka plan. Kamera 3/4 açı, öğe kadrajın ~%90'ını doldurur. Metin, logo, filigran yok. Küçük boyutta tanınırlık için kalın siluet + tek baskın renk. Envanter kutusu çerçevesi nadirlik rengini kullanır (oyundaki `.slot.rN`).

## Dosyalar
- `icons/` — 3 ana ikon (512 PNG, şeffaf)
- `rarity/` — her eşya x 5 kademe (512 PNG, şeffaf)
- `models/` — 3 GLB (efektsiz, tek başına kullanılabilir)
- `nadirlik_tablosu.png` — sunum tablosu, `yerde_gorunum.png` — yerdeki hâl (ışık sütunu, halka, kıvılcım)

## Entegrasyon
`relicMesh(kind, { tier, fx, ground })`: kind `efsun|degis|kutsama`. Envanter ikonu `fx:false`, yerdeki eşya `fx:true, ground:true` (game.js `dropMesh`). `userData.update(t)` her karede çağrılır.
