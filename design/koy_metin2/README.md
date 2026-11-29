# Metin2 tarzı Atabis Köyü (GLB)
- `koy_metin2.glb`: düzenlenebilir sürüm. Her bina parçası ayrı mesh (`koy_N`), çarpışma alanları `COL_box_N` / `COL_round_N` (kırmızı yarı saydam), NPC yerleşim işaretçileri `NPC_<tür>_N` (yeşil koni). Blender'a içe aktarınca taşıyıp silebilirsin; birim metre, Y yukarı.
- `koy_metin2_lod1.glb`: düşük detay sürümü; 0.6 m altı süs parçaları atılır, kalanı malzemeye göre birleştirilir (daha az çizim çağrısı).
- Yollar: kuzey-güney ve doğu-batı taş döşeli ana yollar, meydan ve dört kapı; NPC'ler için boş meydan kenarları.
- Oyunda kod ile çizilir (client/js/world/map.js: asianHouse, curvedRoof, paifang kapılar); bu GLB aynı sahnenin dışa aktarımıdır.
- Yeniden üretmek için: `tools/glbmin.js` + `window.__keepRaw` kancası.
