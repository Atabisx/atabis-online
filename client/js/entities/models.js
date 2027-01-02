// Kullanıcının eklediği 3D modeller (client/models/mobs, client/models/items).
// Bu modellerin iskeleti ve animasyonu yok: tek parça heykel gibiler. Onları canlandırmak için
// yüklenince modelin şeklinden bacak, kol, baş ve kuyruk bölgelerini ayırıyoruz; ekran kartı her
// karede bu bölgeleri kendi eklem noktası etrafında döndürüyor (yürüme, ısırma, kılıç savurma).
import { treantInstance } from './treant.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

// size: def.scale = 1 iken metre cinsinden boy
// kind: quad (dört ayaklı), sit (oturan köpek), humanoid, robe (cüppeli, ayak yok), snake
// legTop: bacakların bittiği yükseklik (boyun oranı); armX: bu yatay uzaklıktan sonrası kol (boyun oranı)
export const MOB_MODELS = {
  kurt:        { kind: 'quad', size: 0.8, legTop: 0.42, head: 0.3, tail: 0.14, freq: 11, amp: 0.55 },
  kar_leopari: { kind: 'quad', size: 1.6, legTop: 0.42, head: 0.22, tail: 0.3, tailFirst: true, freq: 8, amp: 0.45 },   // Kar Leoparı Melezi (boss ve evcil hayvan)
  kaplan:      { kind: 'quad', size: 0.9, legTop: 0.4, head: 0.25, tail: 0.14, freq: 9, amp: 0.5 },
  kopek:       { kind: 'sit', size: 0.9, legTop: 0.45, head: 0.32, tail: 0.0, freq: 10, amp: 0.4 },
  at:          { kind: 'quad', size: 1.65, legTop: 0.42, head: 0.3, tail: 0.1, freq: 8, amp: 0.45 },
  savasci:     { kind: 'humanoid', size: 1.8, legTop: 0.45, armX: 0.15, armMin: 0.42, shoulder: 0.78, headY: 0.88, freq: 8, amp: 0.38 },
  mumya:       { kind: 'humanoid', size: 1.8, legTop: 0.45, armX: 0.105, armMin: 0.42, shoulder: 0.8, headY: 0.88, freq: 6, amp: 0.4 },
  su_elementi: { kind: 'humanoid', size: 1.3, legTop: 0.14, armX: 0.24, armMin: 0.08, shoulder: 0.58, headY: 0.7, freq: 6, amp: 0.35 },
  buyucu:      { kind: 'robe', size: 1.8, legTop: 0, armX: 0.2, armMin: 0.5, shoulder: 0.78, headY: 0.9, freq: 4, amp: 0.3 },
  yilan:       { kind: 'snake', size: 1.0, headY: 0.62, freq: 6, amp: 0.3 },
  kobra:       { kind: 'coil', size: 2.0 },
  sakura_ejder: { kind: 'skel', size: 4.6, clips: { idle: 'Idle', walk: 'Walk', run: 'Run', atk: ['Atk', 'Atk2'], hit: 'Beaten', die: 'Die', roar: 'Roar' }, walkRate: 1.0 },   // Sakura Ejderi (Boss Vadisi)
  galiark:     { kind: 'skel', size: 3.2, clips: { idle: 'Idle', walk: 'Idle', run: 'Idle', atk: 'Idle' }, walkRate: 1.0 },   // Galiark Kraliçesi (yalnız Idle hareketi var)
  daelithra:   { kind: 'coil', size: 3.0 },   // Daelithra (şeytan kız, T-pose sabit model; kod ile sallanır/saldırır)
  dragona:     { kind: 'skel', size: 3.0, clips: { idle: 'Idle', walk: 'Idle', run: 'Idle', atk: 'Idle' }, walkRate: 1.0 },   // Dragona Savaşçısı (Boss Vadisi girişi; yalnız Idle hareketi var, kılıcı kodla savurur)
  gulyabani:   { kind: 'coil', size: 3.0 },   // Gulyabani: derili ama hareketsiz model; kodla sallanır   // Kobra (Boss Vadisi): kıvrık duran tek parça heykel; nefes alır, hedefe doğru atılır
  // köy hayvanları: gerçek boylarında; boşta otlar / yere gagalar
  tavuk:       { flutter: true, kind: 'bird', size: 0.45, legTop: 0.24, armX: 0.24, armMin: 0.3, shoulder: 0.62, headY: 0.68, tail: 0.25, freq: 14, amp: 0.55, graze: 0.9, grazeRate: 1.6 },
  horoz:       { kind: 'bird', size: 0.55, legTop: 0.22, armX: 9, armMin: 0.3, shoulder: 0.62, headY: 0.7, tail: 0.32, freq: 13, amp: 0.55, graze: 0.8, grazeRate: 1.3 },
  domuz:       { kind: 'quad', size: 0.75, legTop: 0.28, head: 0.24, tail: 0.08, freq: 11, amp: 0.45, graze: 0.45, grazeRate: 0.7 },
  inek:        { kind: 'quad', size: 1.45, legTop: 0.36, head: 0.25, tail: 0.12, freq: 7, amp: 0.38, graze: 0.75, grazeRate: 0.45 },
  // ikinci harita canavarları
  cehennem_sovalyesi: { kind: 'humanoid', size: 2.0, legTop: 0.45, armX: 0.17, armMin: 0.4, shoulder: 0.76, headY: 0.85, freq: 7, amp: 0.35 },
  kaplan_adam: { kind: 'humanoid', size: 1.9, legTop: 0.4, armX: 0.21, armMin: 0.3, shoulder: 0.74, headY: 0.8, headFront: true, tail: 0.3, tailFirst: true, freq: 7, amp: 0.4 },
  lav_canavari: { kind: 'quad', size: 1.3, legTop: 0.32, head: 0.26, tail: 0.25, freq: 8, amp: 0.45 },
  kertenkele:  { kind: 'quad', size: 1.0, legTop: 0.26, head: 0.28, tail: 0.3, tailFirst: true, freq: 10, amp: 0.5 },
  // iskeletli ve kendi animasyonları olan modeller (kind: skel): klip adları dosyadakilerle aynı
  uzayli:      { kind: 'skel', size: 3.2, clips: { idle: 'Idle', walk: 'Walk', run: 'Run', atk: 'Atk', hit: 'Beaten' }, walkRate: 1.1 },   // Uzaylı Avcı (Alien4)
  yunlu_mamut: { kind: 'quad', size: 3.9, legTop: 0.42, head: 0.22, tail: 0.08, freq: 6, amp: 0.3 },   // Dev Yünlü Mamut (boss)
  raptor_albino: { kind: 'quad', size: 1.5, legTop: 0.55, head: 0.2, tail: 0.12, freq: 9, amp: 0.22 },   // Albino Avcı Raptor (boss)
  tekboynuz:   { kind: 'skel', size: 1.7, clips: { idle: 'Idle', walk: 'Idle', run: 'Idle', atk: 'Idle' }, walkRate: 1.0 },   // Kızıl Savaş Atı (Boss Vadisi 2; yalnız Idle hareketi var)
  orumcek:     { kind: 'skel', size: 1.0, clips: { idle: 'Idle', walk: 'Idle', run: 'Idle', atk: 'Idle' }, walkRate: 1.0 },   // Şeytani Örümcek (Boss Vadisi 2 girişi; yalnız Idle hareketi var)
  mantar:      { kind: 'skel', size: 1.5, clips: { idle: ['Idle', 'Idle2'], walk: 'Walk', run: 'Run', atk: 'Atk', die: 'Death' }, walkRate: 1.2 },   // Mantar Muhafızı (Boss Vadisi 2 girişi): 7 klipli iskeletli model
  kurbaga:     { kind: 'skel', size: 1.05, clips: { idle: ['Idle', 'Idle2'], walk: 'Walk', run: 'Run', atk: ['Atk', 'Atk2'], hit: 'Beaten', die: 'Death', roar: 'Roar' }, walkRate: 1.3 },
  boynuzlu_seytan: { kind: 'skel', size: 2.3, clips: { idle: 'Idle', walk: 'Walk', run: 'Run', atk: 'Atk', die: 'Die', roar: 'Roar' }, walkRate: 1.1 },
  kurt_adam:   { kind: 'skel', size: 2.4, clips: { idle: 'Idle', walk: 'Idle', run: 'Idle', atk: 'Idle' }, walkRate: 1.0 },
  kardan_adam: { kind: 'skel', size: 2.3, clips: { idle: 'Idle', walk: 'Walk', run: 'Walk', atk: 'Atk', hit: 'Hit', die: 'Death' }, walkRate: 1.0 },   // Kardan Adam Avı (tools/snowmangen.py)
  buz_kardan:  { kind: 'skel', size: 2.6, clips: { idle: 'Idle', walk: 'Walk', run: 'Walk', atk: 'Atk', hit: 'Hit', die: 'Death' }, walkRate: 1.0 },
  dev_kardan:  { kind: 'skel', size: 7.2, clips: { idle: 'Idle', walk: 'Walk', run: 'Walk', atk: 'Atk', hit: 'Hit', die: 'Death' }, walkRate: 0.7 },
  // Gökyüzünden Gelen Felaket (tools/meteormobgen.py): siyah taş zırh + lav çatlakları
  meteor_muhafiz: { kind: 'skel', size: 3.5, clips: { idle: 'Idle', walk: 'Walk', run: 'Run', atk: 'Atk', hit: 'Hit', die: 'Death', roar: 'Roar' }, walkRate: 0.8 },
  meteor_savasci: { kind: 'skel', size: 2.7, clips: { idle: 'Idle', walk: 'Walk', run: 'Run', atk: 'Atk', hit: 'Hit', die: 'Death', roar: 'Roar' }, walkRate: 1.1 },
  meteor_parazit: { kind: 'skel', size: 0.8, clips: { idle: 'Idle', walk: 'Walk', run: 'Run', atk: 'Atk', hit: 'Hit', die: 'Death' }, walkRate: 1.3 },
  meteor_lord:    { kind: 'skel', size: 9.0, clips: { idle: 'Idle', walk: 'Walk', run: 'Run', atk: 'Atk', hit: 'Hit', die: 'Death', roar: 'Roar' }, walkRate: 0.6 },
  sirtlan:     { kind: 'skel', size: 1.0, clips: { idle: ['Idle', 'Idle2'], walk: 'Walk', run: 'Run', atk: ['Atk', 'Atk2'], die: 'Die', roar: ['Roar', 'Bark'] }, walkRate: 1.4 },
  ates_tukurgec: { kind: 'skel', size: 1.5, clips: { idle: 'Idle', walk: 'Walk', run: 'Run', atk: ['Atk', 'Atk2', 'Bite', 'Spit'], die: 'Die' }, walkRate: 1.2 },
  iblis:       { kind: 'skel', size: 2.3, clips: { idle: 'Idle', walk: 'Walk', run: 'Run', atk: 'Atk', die: 'Death' } },
  ejder:       { kind: 'skel', size: 2.2, clips: { idle: 'All', walk: 'All' } },
  // evcil Ejder Yavrusu: kullanıcının getirdiği gerçekçi ejder (köşe renkli, ~80 bin üçgen); bacaklar ve kuyruk yürürken sallanır
  // evcil hayvanlar: kullanıcının getirdiği 4 model (köşe renkli, ~120 bin üçgen); ayaklar ve kuyruk yürürken oynar
  limon_civciv: { kind: 'bird', size: 1.1, legTop: 0.17, armX: 9, armMin: 0.3, shoulder: 0.5, headY: 0.64, tail: 0.0, freq: 13, amp: 0.55, hop: 1.1, wings: { green: true, y0: 0.1, y1: 0.72 } },
  kabak:       { kind: 'sit', size: 0.7, legTop: 0.15, head: 0.2, tail: 0.0, freq: 9, amp: 0.35, hop: 1.6 },
  emberkit:    { kind: 'sit', size: 1.3, legTop: 0.2, head: 0.2, tail: 0.0, freq: 10, amp: 0.4, hop: 1.4 },
  mavi_ejder:  { kind: 'sit', size: 1.3, legTop: 0.2, head: 0.2, tail: 0.0, freq: 9, amp: 0.35, hop: 1.1, wings: { x: 0.32, y0: 0.3, y1: 0.8 } },
  efsane_ejder: { kind: 'sit', size: 1.4, legTop: 0.2, head: 0.2, tail: 0.0, freq: 8, amp: 0.3, hop: 0.9, flutter: true },
  yumurta_ejder: { kind: 'sit', size: 1.2, legTop: 0.2, head: 0.2, tail: 0.0, freq: 9, amp: 0.35, hop: 1.0, wings: { x: 0.3, y0: 0.3, y1: 0.8 } },
  kristal_ejder: { kind: 'sit', size: 1.5, legTop: 0.2, head: 0.2, tail: 0.0, freq: 8, amp: 0.3, hop: 0.8, wings: { x: 0.32, y0: 0.3, y1: 0.85 } },
  ejder_yavru: { kind: 'quad', size: 1.5, legTop: 0.34, head: 0.2, tail: 0.28, tailFirst: true, freq: 8, amp: 0.38 },
  uzayli:      { kind: 'skel', size: 1.4, clips: { idle: 'Idle', walk: 'Walk', run: 'Run', atk: ['Atk', 'Atk2'], die: 'Die' }, walkRate: 1.2 },
  kuzgun:      { kind: 'skel', size: 1.1, clips: {}, flap: /^(shoulder|Wing)/, flapAxis: [0, 0, 1], hover: 0.9 },
  sekreter:    { flutter: true, kind: 'bird', size: 2.0, legTop: 0.42, armX: 0.12, armMin: 0.45, shoulder: 0.7, headY: 0.82, tail: 0.2, freq: 12, amp: 0.5, graze: 0.6, grazeRate: 1.2 },
  valak: { kind: 'skel', size: 5.0, clips: { idle: 'Attack', walk: 'Attack', run: 'Attack', atk: 'Attack' }, freezeIdle: true, walkRate: 0.6 },   // Valak (boss; tek klip: saldırı, boşta ilk karede durur)
  cehennem_kurdu: { kind: 'skel', size: 2.4, clips: { idle: 'Run', walk: 'Run', run: 'Run', atk: 'Run' }, freezeIdle: true, walkRate: 0.7 },   // Cehennem Kurdu (boss; tek klip: koşu)
  chaos: { kind: 'skel', size: 5.5, clips: { idle: 'Idle', walk: 'Idle', run: 'Idle', atk: ['Attack 1', 'Attack 2', 'Attack 3'] } },   // Chaos (FFXII); 4 klip: Idle + 3 saldırı
  humanity: { kind: 'skel', size: 9.0, clips: { idle: 'Btl_Std01', walk: 'Btl_Walk01', run: 'Btl_Run01', atk: ['Btl_Atk01', 'Btl_Atk02', 'Btl_Atk03', 'Btl_Atk04', 'Btl_Skl01', 'Btl_Skl02', 'Btl_Skl03', 'Btl_Skl04', 'Btl_Skl05', 'Btl_Skl06', 'Btl_Skl07', 'Btl_Skl08'], hit: 'Dmg_Hit01', die: 'Dmg_Die01', roar: 'Btl_Int01' }, walkRate: 1.0 },   // Humanity (Mir4 Kara Ejder; boss, tüm klipler)
  orman_samani: { kind: 'skel', size: 2.0, clips: { idle: 'Idle', walk: 'Walk', run: 'Walk', atk: 'Attack' }, walkRate: 1.0 },   // Orman Şamanı (evcil)
  fildisi_tarantula: { kind: 'skel', size: 4.2, clips: { idle: 'Idle', walk: 'Walk', run: 'Run', atk: ['Atk', 'Spit'], hit: 'Hit', die: 'Death', roar: 'Roar' }, walkRate: 1.1 },   // Fildişi Tarantula (Dağ Konağı Köyü): tools/spiderrig.py --fang
  kaya_golem: { kind: 'skel', size: 5.2, clips: { idle: 'Idle', walk: 'Walk', run: 'Run', atk: 'Atk', hit: 'Hit', die: 'Death', roar: 'Roar' }, walkRate: 1.0, atkMax: 2.1 },   // Yeşil Kaya Golemi (Boss Vadisi girişi): tools/rig/klip.html + bossmeshy.py
  soytari_orumcek: { kind: 'skel', size: 5.4, clips: { idle: 'Idle', walk: 'Walk', run: 'Run', atk: 'Atk', hit: 'Hit', die: 'Death', roar: 'Roar' }, walkRate: 1.0, atkMax: 1.2 },   // Soytarı Örümcek (Boss Vadisi girişi): tools/soytari.py + rig/klip.html
  kurt_lord: { kind: 'skel', size: 4.5, clips: { idle: 'Idle', walk: 'Walk', run: 'Run', atk: 'Atk', hit: 'Hit', die: 'Death', roar: 'Roar' }, walkRate: 1.0, atkMax: 1.6 },   // Bozkurt Savaş Lordu (Boss Vadisi girişi): tools/bossmeshy.py
  iblis_lord: { kind: 'skel', size: 4.7, clips: { idle: 'Idle', walk: 'Walk', run: 'Run', atk: 'Atk', hit: 'Hit', die: 'Death', roar: 'Roar' }, walkRate: 1.0, atkMax: 1.75 },   // Karanlık İblis Lordu (Boss Vadisi girişi): tools/bossmeshy.py
  mantar_dev: { kind: 'skel', size: 5.4, clips: { idle: 'Idle', walk: 'Walk', run: 'Run', atk: ['Atk', 'Atk2'], hit: 'Hit', die: 'Death', roar: 'Roar' }, walkRate: 1.0, atkMax: 1.6 },   // Mantarlı Orman Devi (Boss Vadisi girişi): tools/bossmeshy.py
  kafatasi_lord: { kind: 'skel', size: 4.0, clips: { idle: 'Idle', walk: 'Walk', run: 'Run', atk: 'Atk', hit: 'Hit', die: 'Death', roar: 'Roar' }, walkRate: 1.0, atkMax: 1.6 },   // Kafatası Savaş Lordu (Boss Vadisi girişi): tools/bossmeshy.py
  gece_lord: { kind: 'skel', size: 4.4, clips: { idle: 'Idle', walk: 'Walk', run: 'Run', atk: ['Atk', 'Atk2'], hit: 'Hit', die: 'Death', roar: 'Roar' }, walkRate: 1.0, atkMax: 1.6 },   // Gece Zırhlı Savaş Lordu (Boss Vadisi girişi): tools/bossmeshy.py
  buz_lordu: { kind: 'skel', size: 3.1, clips: { idle: 'Idle', walk: 'Walk', run: 'Run', atk: ['Atk', 'Atk2'], hit: 'Hit', die: 'Death', roar: 'Roar' }, walkRate: 1.0, atkMax: 1.5 },   // Buz Savaş Beyi (Kış Ovası; Frostbound Warlord): tools/klipaktar.py
  dev_domuz: { kind: 'skel', size: 3.4, clips: { idle: 'Idle', walk: 'Walk', run: 'Run', atk: ['Atk', 'Atk2'], hit: 'Hit', die: 'Death', roar: 'Roar' }, walkRate: 1.1 },   // Dev Yaban Domuzu (Boss Vadisi): tools/beastrig.py --kind domuz
  ates_akrebi: { kind: 'skel', size: 3.0, clips: { idle: 'Idle', walk: 'Walk', run: 'Run', atk: ['Atk', 'Atk2'], hit: 'Hit', die: 'Death', roar: 'Roar' }, walkRate: 1.1 },   // Ateş Akrebi (Volkan Metin Ovası): tools/beastrig.py --kind akrep
  kurt_orumcek: { kind: 'skel', size: 3.4, clips: { idle: 'Idle', walk: 'Walk', run: 'Run', atk: ['Atk', 'Spit'], hit: 'Hit', die: 'Death', roar: 'Roar' }, walkRate: 1.2 },   // Dev Kurt Örümceği (Boss Vadisi): tools/spiderrig.py --wolf
  zumrut_orumcek: { kind: 'skel', size: 2.9, clips: { idle: 'Idle', walk: 'Walk', run: 'Run', atk: ['Atk', 'Spit'], hit: 'Hit', die: 'Death', roar: 'Roar' }, walkRate: 1.25 },   // Zümrüt Zehir Örümceği (Boss Vadisi): tools/spiderrig.py iskeleti ve klipleri
  firtina_yarasa: { kind: 'skel', size: 1.9, fixScale: 1.75, clips: { idle: 'Idle', walk: 'Fly', run: 'Fly', atk: 'Attack' }, walkRate: 1.1 },   // Fırtına Yarasası (evcil; Stormfang Bat): tools/batrig.py iskeleti ve klipleri
  kor_savasati: { kind: 'quad', size: 1.9, legTop: 0.36, head: 0.2, tail: 0.13, tailFirst: true, tailCurve: [[-0.01, 0.07], [0.06, 0.077], [0.13, 0.08], [0.16, 0.096], [0.2, 0.11], [0.24, 0.12], [0.3, 0.13]], legGap: [0.36, 0.62], freq: 9, amp: 0.4 },   // Kor Savaş Atı (evcil; Emberbound Warhorse)
  ayaz_muhafizi: { kind: 'coil', size: 4.6, lunge: 0.35 },   // Ayaz Muhafızı (Boss Vadisi; Frostbound Warden): tek parça, pelerin/asa yırtılmasın diye bütün gövde süzülür ve atılır
  lunagaron: { kind: 'skel', size: 1.3, clips: { idle: 'Pose', walk: 'Pose' }, freezeIdle: true, walkRate: 1.0 },   // Lunagaron (Monster Hunter; evcil)
  mantis: { kind: 'skel', size: 6.0, clips: { idle: 'C8', walk: 'C6', run: 'C6', atk: ['C3', 'C4'], hit: 'C7', roar: 'C0' }, walkRate: 1.0 },   // Gölge Alev Mantisi (boss)
  bahamut: { kind: 'skel', size: 7.0, clips: { idle: 'idle', walk: 'Fly', run: 'Fly', atk: 'attack' }, walkRate: 1.0 },   // Bahamut (FFX, kırmızı; boss)
  fennec_tilki: { kind: 'skel', size: 1.0, clips: { idle: 'CINEMA_4D_Principal', walk: 'CINEMA_4D_Principal' }, freezeIdle: true, walkRate: 1.4 },   // Fennek Tilkisi (evcil; kullanıcı modeli)
  masal_tilki: { kind: 'humanoid', size: 1.1, legTop: 0.12, armX: 0.2, armMin: 0.3, shoulder: 0.5, headY: 0.6, tail: 0.3, freq: 9, amp: 0.4 },
  // kullanıcının getirdiği yeni canavarlar
  cehennem_kopegi: { kind: 'quad', size: 1.5, legTop: 0.35, head: 0.3, tail: 0.12, freq: 11, amp: 0.5 },
  kaplumbaga:  { kind: 'quad', size: 0.75, legTop: 0.35, head: 0.2, tail: 0.1, freq: 6, amp: 0.3 },
  mastodont:   { kind: 'quad', size: 2.3, legTop: 0.4, head: 0.22, tail: 0.1, freq: 7, amp: 0.35 },
  dort_el:     { kind: 'sit', size: 3.3, legTop: 0.15, head: 0.2, tail: 0.0, freq: 6, amp: 0.3, hop: 0.5 },
  golge_ejder: { kind: 'skel', size: 3.4, clips: { idle: 'Idle', walk: 'Walk', run: 'Fly', atk: 'Attack', roar: 'Roar' }, walkRate: 1.1 },
  treant:      { kind: 'treant', size: 8, opts: { armY0: 0.6, armX: 1.05, armScale: 1.2, legsY: 0.9 } },
  magmael:     { kind: 'treant', size: 7, opts: { arms: false, fistX: 0.95, fistY0: 0.4, fistY1: 1.4, hip: 0.9, eyeX: 0.14, eyeY: 2.0, eyeZ: 0.5, chestY: 1.45, chestZ: 0.7, chestRgb: '255,150,40', eyeRgb: '255,230,120', rageMix: 0.05, eyeS: 0.3 } },
  cerberus:    { kind: 'treant', size: 5, opts: { arms: false, hip: 0.8, eyeX: 0.25, eyeY: 1.55, eyeZ: 1.0, chestY: 1.0, chestZ: 0.9, chestRgb: '170,90,255', eyeRgb: '255,40,20', rageMix: 0.1, eyeS: 0.3 } },   // Treant boss: iskeletsiz, kollar treant.js'te koddan oynar
  golem:       { kind: 'skel', size: 2.2, clips: { idle: 'Idle', walk: 'Walk', atk: 'Attack' }, walkRate: 1.1 },
  kara_sovalye: { kind: 'humanoid', size: 2.0, legTop: 0.45, armX: 0.17, armMin: 0.4, shoulder: 0.76, headY: 0.86, freq: 7, amp: 0.35 },
  yaratik:     { kind: 'humanoid', size: 1.9, legTop: 0.45, armX: 0.15, armMin: 0.42, shoulder: 0.74, headY: 0.82, freq: 7, amp: 0.4 },
  // yüksek seviye düşmanları (kollar yüklenirken aşağı indirildi)
  lanetli_sovalye: { kind: 'humanoid', size: 2.1, legTop: 0.45, armX: 0.2, armMin: 0.4, shoulder: 0.74, headY: 0.86, freq: 7, amp: 0.35 },
  carpik_dev:  { kind: 'humanoid', size: 2.6, legTop: 0.42, armX: 0.24, armMin: 0.4, shoulder: 0.76, headY: 0.86, freq: 5, amp: 0.3 },
  yozlastirici: { kind: 'humanoid', size: 2.1, legTop: 0.42, armX: 0.19, armMin: 0.4, shoulder: 0.76, headY: 0.86, freq: 6, amp: 0.3 },
  solgun_elf:  { kind: 'humanoid', size: 1.9, legTop: 0.45, armX: 0.17, armMin: 0.4, shoulder: 0.76, headY: 0.86, freq: 9, amp: 0.38 },
  kizil_koloss: { kind: 'humanoid', size: 2.6, legTop: 0.33, armX: 0.2, armMin: 0.3, shoulder: 0.7, headY: 0.8, freq: 5, amp: 0.3 },
  curuk_agac:  { kind: 'humanoid', size: 2.8, legTop: 0.4, armX: 0.2, armMin: 0.4, shoulder: 0.76, headY: 0.86, freq: 5, amp: 0.3 },
  iblis_mor:   { kind: 'skel', size: 2.3, clips: { idle: 'Idle', walk: 'Walk', run: 'Run', atk: 'Atk', die: 'Death' } },
  // Kara Taht boss'u: kullanıcının getirdiği demon ejder (FBX'ten GLB'ye çevrildi, 10 animasyon)
  // Karanlık Kraliçe Ejderi: dik duran, iskeletsiz ejder heykeli (FBX'ten); ayakları y=0, kuyruk zeminin altında kalır
  noelbaba_yuru: { kind: 'skel', size: 2.1, fixScale: 1.166, clips: { idle: 'walk', walk: 'walk' }, freezeIdle: true, walkRate: 1.1 },   // Noel Baba Diyarı bosu (hafif, 20 bin üçgen)
  cadi_ejder:  { kind: 'statue', size: 20, keepY: true },
  demon_ejder: { kind: 'skel', size: 4.6, clips: { idle: ['Idle', 'Idle2'], walk: 'Walk', run: 'Run', atk: ['Atk', 'Atk2'], hit: 'Hit', die: 'Death', roar: 'Roar' }, walkRate: 1.1 },
};
const KIND = { quad: 0, sit: 0, humanoid: 1, robe: 2, snake: 3, bird: 4 };

const loader = new GLTFLoader();
const cache = {}, gcache = {};
export function loadGltf(url) {
  if (!gcache[url]) gcache[url] = new Promise((resolve, reject) => loader.load(url, resolve, undefined, reject));
  return gcache[url];
}
export function loadModel(url) {
  if (!cache[url]) {
    cache[url] = new Promise((resolve, reject) => loader.load(url, (g) => {
      // dokular eğik açıdan da net görünsün (three.js ekran kartının sınırına indirir)
      g.scene.traverse((o) => { if (o.material) for (const m of [].concat(o.material)) for (const k of ['map', 'normalMap']) if (m[k]) m[k].anisotropy = 8; });
      resolve(g.scene);
    }, undefined, reject));
  }
  return cache[url];
}

// ---------- bölgeleri ayır: her köşe noktasına bölge, ağırlık ve eklem noktası ----------
// aPart: 0 gövde, 1-4 bacak (1 ön sol, 2 ön sağ, 3 arka sol, 4 arka sağ; insanda 1 sol, 2 sağ),
//        5 sağ kol (silah), 6 sol kol, 7 baş, 8 kuyruk
export function rig(geo, spec) {
  if (geo.userData.rigged) return geo.userData.rigged;
  const pos = geo.attributes.position, n = pos.count;
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const H = bb.max.y - bb.min.y, L = bb.max.z - bb.min.z;
  const xc = (bb.min.x + bb.max.x) / 2;
  const part = new Float32Array(n), w = new Float32Array(n), piv = new Float32Array(n * 3);
  const y = (i) => pos.getY(i), x = (i) => pos.getX(i), z = (i) => pos.getZ(i);
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const legTopY = bb.min.y + (spec.legTop || 0) * H;
  // sol-sağ ayrım çizgisi: kutunun ortası değil, baldırların ortası (kılıç/kalkan kutuyu kaydırır)
  function midX(maxY) {
    const xs = [];
    for (let i = 0; i < n; i++) if (y(i) < maxY) xs.push(x(i));
    if (!xs.length) return xc;
    xs.sort((a, b) => a - b);
    return xs[xs.length >> 1];
  }
  // ayrım çizgisine yakın noktalar kıpırdamaz: etek/göğüs ikiye yırtılmaz, sadece esner
  const seam = (dx) => clamp01(Math.abs(dx) / (0.05 * H));

  if (spec.kind === 'quad' || spec.kind === 'sit') {
    // bacak bölgesinin ortası: ön/arka ve sol/sağ ayrımı buna göre
    let mz = 0, c = 0;
    for (let i = 0; i < n; i++) if (y(i) < legTopY) { mz += z(i); c++; }
    mz /= c || 1;
    if (spec.legGap) mz = bb.min.z + L * (spec.legGap[0] + spec.legGap[1]) / 2;   // yere sarkan kuyruk ortalamayı arkaya çeker, arka toynağın ucu ön bacak sanılırdı
    const mx = midX(bb.min.y + 0.6 * (legTopY - bb.min.y));
    const sum = [0, 0, 0, 0, 0], cnt = [0, 0, 0, 0, 0];
    const headZ = bb.max.z - spec.head * L, tailZ = bb.min.z + (spec.tail || 0) * L;
    // tailCurve: yere sarkan kuyruk arka ayakla karışmasın diye kuyruk sınırı yüksekliğe göre değişir ([yükseklik oranı, boy oranı])
    const tailAt = (i) => {
      const c = spec.tailCurve; if (!c) return tailZ;
      const f = (y(i) - bb.min.y) / H; if (f <= c[0][0]) return -Infinity;
      let k = 1; while (k < c.length - 1 && f > c[k][0]) k++;
      return bb.min.z + L * (c[k - 1][1] + (c[k][1] - c[k - 1][1]) * clamp01((f - c[k - 1][0]) / (c[k][0] - c[k - 1][0])));
    };
    // legGap: ön ve arka bacak arasında sarkan örtü/üzengi bacakla gerilmesin (toynak hizası hariç: orada örtü yok)
    const gap = (i, front) => { const g = spec.legGap; if (!g || y(i) - bb.min.y < 0.15 * H) return 1; const f = (z(i) - bb.min.z) / L; return front ? clamp01((f - g[1]) / 0.05) : clamp01((g[0] - f) / 0.05); };
    for (let i = 0; i < n; i++) {
      if (spec.tailFirst && z(i) < tailAt(i)) {
        // yerde kıvrılan kuyruk bacak sanılmasın
        part[i] = 8; w[i] = clamp01((tailZ - z(i)) / (0.12 * L));
      } else if (y(i) < legTopY) {
        const front = z(i) > mz, left = x(i) > mx;
        const p = front ? (left ? 1 : 2) : (left ? 3 : 4);
        if (spec.kind === 'sit' && !front) continue;   // oturan köpeğin arka bacakları kıvrık, oynamaz
        part[i] = p; w[i] = clamp01((legTopY - y(i)) / (0.2 * H)) * (spec.legGap ? Math.max(seam(x(i) - mx), clamp01((0.3 * H - (y(i) - bb.min.y)) / (0.08 * H))) : seam(x(i) - mx)) * gap(i, front);
        sum[p] += z(i); cnt[p]++;
      } else if (z(i) > headZ) {
        part[i] = 7; w[i] = clamp01((z(i) - headZ) / (0.12 * L));
        piv[i * 3 + 1] = bb.min.y + 0.55 * H; piv[i * 3 + 2] = headZ;
      } else if (spec.tail && z(i) < tailZ) {
        part[i] = 8; w[i] = clamp01((tailZ - z(i)) / (0.12 * L));
      }
    }
    for (let i = 0; i < n; i++) {
      const p = part[i];
      if (p >= 1 && p <= 4) { piv[i * 3 + 1] = legTopY; piv[i * 3 + 2] = sum[p] / (cnt[p] || 1); }
    }
  } else if (spec.kind === 'humanoid' || spec.kind === 'robe' || spec.kind === 'bird') {
    const armX = spec.armX * H, armMin = bb.min.y + spec.armMin * H, shY = bb.min.y + spec.shoulder * H;
    const headY = bb.min.y + spec.headY * H;
    const sum = new Array(9).fill(0), cnt = new Array(9).fill(0);
    const legged = spec.kind !== 'robe';
    const bx = legged ? midX(bb.min.y + 0.6 * (legTopY - bb.min.y)) : xc;
    const zc = (bb.min.z + bb.max.z) / 2, tailZ = bb.min.z + (spec.tail || 0) * L;
    for (let i = 0; i < n; i++) {
      const dx = x(i) - bx;
      if (spec.tail && z(i) < tailZ && (spec.tailFirst || y(i) > legTopY)) {
        // kuyruk (kuş tüyleri, kaplan adamın yere değen kuyruğu)
        part[i] = 8; w[i] = clamp01((tailZ - z(i)) / (0.1 * L));
        continue;
      }
      if (legged && y(i) < legTopY) {
        part[i] = dx > 0 ? 1 : 2; w[i] = clamp01((legTopY - y(i)) / (0.2 * H)) * seam(dx);
      } else if (Math.abs(dx) > armX && y(i) > armMin && y(i) < headY) {
        const p = dx < 0 ? 5 : 6;
        part[i] = p; w[i] = clamp01((Math.abs(dx) - armX) / (0.06 * H));
      } else if (y(i) > headY && ((spec.kind !== 'bird' && !spec.headFront) || z(i) > zc - 0.1 * L)) {
        part[i] = 7; w[i] = clamp01((y(i) - headY) / (0.05 * H));
      } else continue;
      sum[part[i]] += z(i); cnt[part[i]]++;
    }
    for (let i = 0; i < n; i++) {
      const p = part[i];
      if (!p) continue;
      const pz = sum[p] / (cnt[p] || 1);
      if (p <= 2) { piv[i * 3 + 1] = legTopY; piv[i * 3 + 2] = pz; }
      else if (p <= 6) { piv[i * 3] = bx + (p === 5 ? -armX : armX); piv[i * 3 + 1] = shY; piv[i * 3 + 2] = pz; }
      else { piv[i * 3 + 1] = headY - 0.06 * H; piv[i * 3 + 2] = pz; }
    }
  } else if (spec.kind === 'snake') {
    const headY = bb.min.y + spec.headY * H, zc = (bb.min.z + bb.max.z) / 2;
    // baş: üstte ve önde olan kısım (kıvrılıp yukarı kalkan kuyruk ucu arkada kalır)
    const isHead = (i) => y(i) > headY && z(i) > zc;
    let sz = 0, c = 0;
    for (let i = 0; i < n; i++) if (isHead(i)) { sz += z(i); c++; }
    for (let i = 0; i < n; i++) {
      if (isHead(i)) { part[i] = 7; w[i] = clamp01((y(i) - headY) / (0.1 * H)); piv[i * 3 + 1] = headY; piv[i * 3 + 2] = sz / (c || 1) - 0.1 * H; }
    }
  }
  // kanatlı evcil hayvanlar: kanat köşelerini (renge ya da gövdenin yanına taşmaya göre) 5/6. bölgeye ayır, kökten çırpılsın
  if (spec.wings) {
    const Wg = spec.wings, col = geo.attributes.color, sel = [];
    for (let i = 0; i < n; i++) {
      if (part[i] !== 0) continue;
      const dx = x(i) - xc, fy = (y(i) - bb.min.y) / H;
      if (fy < Wg.y0 || fy > Wg.y1) continue;
      let ok;
      if (Wg.green && col) { const r = col.getX(i), g = col.getY(i), b = col.getZ(i); ok = g > r * 1.12 && g > b * 1.3 && Math.abs(dx) > 0.05 * H; }
      else ok = Math.abs(dx) > (Wg.x || 0.3) * H;
      if (!ok) continue;
      part[i] = dx < 0 ? 5 : 6; w[i] = Wg.green ? 1 : clamp01((Math.abs(dx) - Wg.x * H) / (0.05 * H)); sel.push(i);
    }
    const root = { 5: [Infinity, 0, 0, 0], 6: [Infinity, 0, 0, 0] };
    for (const i of sel) { const r = root[part[i]]; r[0] = Math.min(r[0], Math.abs(x(i) - xc)); r[1] += y(i); r[2] += z(i); r[3]++; }
    for (const i of sel) {
      const r = root[part[i]], c = r[3] || 1;
      piv[i * 3] = xc + (part[i] === 5 ? -r[0] : r[0]); piv[i * 3 + 1] = r[1] / c + 0.04 * H; piv[i * 3 + 2] = r[2] / c;
    }
  }
  geo.setAttribute('aPart', new THREE.BufferAttribute(part, 1));
  geo.setAttribute('aW', new THREE.BufferAttribute(w, 1));
  geo.setAttribute('aPiv', new THREE.BufferAttribute(piv, 3));
  geo.userData.rigged = { H, minY: bb.min.y };
  return geo.userData.rigged;
}

// ---------- ekran kartı kodu: bölgeleri döndür ----------
const HEAD = /* glsl */`
attribute float aPart; attribute float aW; attribute vec3 aPiv;
uniform float uTime, uMove, uAtk, uFreq, uAmp, uKind, uH, uMinY, uGraze, uFlap;
vec3 rotX(vec3 p, vec3 c, float a) { vec2 d = p.yz - c.yz; float s = sin(a), k = cos(a); return vec3(p.x, c.y + d.x * k - d.y * s, c.z + d.x * s + d.y * k); }
vec3 rotZ(vec3 p, vec3 c, float a) { vec2 d = p.xy - c.xy; float s = sin(a), k = cos(a); return vec3(c.x + d.x * k - d.y * s, c.y + d.x * s + d.y * k, p.z); }
`;
const BODY = /* glsl */`
#include <begin_vertex>
{
  float cyc = uTime * uFreq;
  float idle = 1.0 - uMove;
  if (aPart > 0.5 && aPart < 4.5) {
    // bacaklar: çapraz bacaklar birlikte (tırıs); insanda sol-sağ zıt
    float ph = (aPart < 1.5 || aPart > 3.5) ? 0.0 : 3.14159;
    float s = sin(cyc + ph);
    transformed = rotX(transformed, aPiv, s * uAmp * uMove * aW);
    transformed.y += max(0.0, cos(cyc + ph)) * 0.05 * uH * uMove * aW;
  } else if (aPart > 4.5 && aPart < 6.5) {
    // kollar: yürürken zıt bacakla sallanır; sağ kol saldırıda kalkar
    float right = aPart < 5.5 ? 1.0 : 0.0;
    float s = sin(cyc + (right > 0.5 ? 0.0 : 3.14159));
    if (uKind > 3.5 || uFlap > 0.5) {
      // kuş/kanatlı evcil kanatları: yürürken hızlı çırpar, boşta ara ara çırpıp sallanır
      float burst = max(0.0, sin(uTime * 0.9 + 1.0) - 0.7) * 3.3;
      float flap = uAtk * 0.9 + uMove * (0.3 + 0.6 * abs(sin(uTime * 18.0))) * (0.5 + 0.5 * uFlap) + abs(sin(uTime * 0.7)) * 0.04
                 + uFlap * (0.1 + 0.08 * sin(uTime * 3.0) + burst * abs(sin(uTime * 20.0)) * 0.5) * (1.0 - uMove);
      float side = right > 0.5 ? -1.0 : 1.0;
      transformed = rotZ(transformed, aPiv, side * flap * aW);
    } else if (uKind > 1.5 && uKind < 2.5) {
      float raise = sin(uTime * 1.8) * 0.12 + uAtk * 0.7;
      float side = right > 0.5 ? -1.0 : 1.0;
      transformed = rotZ(transformed, aPiv, side * raise * aW);
      transformed = rotX(transformed, aPiv, -uAtk * 0.9 * aW);
    } else {
      float a = s * uAmp * 0.8 * uMove + sin(uTime * 1.6 + right * 2.0) * 0.05 * idle;
      a -= uAtk * (right > 0.5 ? 1.8 : 0.35);
      transformed = rotX(transformed, aPiv, a * aW);
    }
  } else if (aPart > 6.5 && aPart < 7.5) {
    // baş: hafif nefes, yürürken sallanma, saldırıda ısırma/öne atılma
    float a = sin(uTime * 2.1) * 0.05 + sin(cyc * 2.0) * 0.05 * uMove + uAtk * 0.55 + uGraze * idle;
    if (uKind > 2.5 && uKind < 3.5) a = sin(uTime * 1.5) * 0.08 + uAtk * 0.9;
    if (uKind > 3.5) a = sin(cyc) * 0.12 * uMove + uAtk * 0.8 + uGraze * idle;   // kuş: yürürken baş öne-arkaya, boşta gagalar
    transformed = rotX(transformed, aPiv, a * aW);
  } else if (aPart > 7.5) {
    // kuyruk sallama
    transformed.x += sin(uTime * (5.0 + 7.0 * uMove)) * 0.12 * uH * aW;
  }
  float k = (transformed.y - uMinY) / uH;
  if (uKind > 2.5 && uKind < 3.5) {
    // yılan: gövde boyunca kıvrılan dalga
    transformed.x += sin(uTime * (2.0 + 5.0 * uMove) - k * 6.0) * 0.07 * uH * k;
  } else if (uKind > 1.5 && uKind < 2.5) {
    // cüppe eteği dalgalanır
    float e = max(0.0, 1.0 - k / 0.35);
    transformed.x += sin(uTime * 2.2 + transformed.z * 4.0) * 0.03 * uH * e;
    transformed.z += sin(uTime * 1.7 + transformed.x * 4.0) * 0.03 * uH * e;
  }
}
`;
function patch(material, u) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = HEAD + shader.vertexShader.replace('#include <begin_vertex>', BODY);
  };
  material.customProgramCacheKey = () => 'atabis-anim-' + material.type;
}

// Bir model kopyası: kendi değişkenleri (zaman, yürüme, saldırı) ve gölgesi de hareket eder
export function animatedInstance(scene, spec) {
  const holder = new THREE.Group();
  const model = scene.clone(true);
  let rigInfo = null;
  const u = { uTime: { value: 0 }, uMove: { value: 0 }, uAtk: { value: 0 }, uFreq: { value: spec.freq || 8 },
    uAmp: { value: spec.amp || 0.4 }, uKind: { value: KIND[spec.kind] || 0 }, uH: { value: 1 }, uMinY: { value: 0 }, uGraze: { value: 0 }, uFlap: { value: (spec.wings || spec.flutter) ? 1 : 0 } };
  const phase = Math.random() * 20;   // sürüdeki hayvanlar aynı anda otlamasın
  model.traverse((o) => {
    if (!o.isMesh) return;
    rigInfo = rig(o.geometry, spec);
    o.material = o.material.clone();
    patch(o.material, u);
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    patch(depth, u);
    o.customDepthMaterial = depth;
    o.castShadow = true;
    o.frustumCulled = false;
  });
  if (rigInfo) { u.uH.value = rigInfo.H; u.uMinY.value = rigInfo.minY; }
  // istenen boya ölçekle, ayakları yere bas
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const k = spec.size / Math.max(0.001, box.max.y - box.min.y);
  model.scale.multiplyScalar(k);
  if (!spec.keepY) model.position.y -= box.min.y * k;
  holder.add(model);
  const size = spec.size;
  let move = 0;
  function update(t, moving, atk, dt) {
    move += ((moving ? 1 : 0) - move) * Math.min(1, (dt || 0.016) * 8);
    u.uTime.value = t; u.uMove.value = move; u.uAtk.value = atk || 0;
    if (spec.graze) {
      // ara ara başını yere eğip otlar / gagalar
      const pulse = Math.max(0, Math.min(1, (Math.sin(t * spec.grazeRate + phase) - 0.35) * 2.5));
      const peck = spec.kind === 'bird' ? 0.6 + 0.4 * Math.abs(Math.sin(t * 9)) : 1;
      u.uGraze.value = spec.graze * pulse * peck;
    }
    const cyc = t * (spec.freq || 8);
    let y = 0;
    if (spec.kind === 'quad') y = Math.abs(Math.sin(cyc)) * 0.04 * size * move;
    else if (spec.kind === 'sit') y = Math.abs(Math.sin(cyc * 0.5)) * 0.18 * size * move;   // oturan köpek zıplayarak ilerler
    else if (spec.kind === 'humanoid' || spec.kind === 'bird') y = Math.abs(Math.sin(cyc)) * 0.03 * size * move;
    else if (spec.kind === 'robe') y = 0.12 * size + Math.sin(t * 1.6) * 0.05 * size;      // büyücü havada süzülür
    else if (spec.walkBob) { y = Math.abs(Math.sin(cyc)) * 0.07 * size * move; holder.rotation.z = Math.sin(cyc) * 0.09 * move + Math.sin(t * 0.7) * 0.01 * (1 - move); holder.scale.y = 1 + Math.sin(t * 1.6) * 0.006; }   // yürürken sekip yana sallanır
    else if (spec.kind === 'statue') { y = 0; holder.rotation.z = Math.sin(t * 0.7) * 0.012; holder.scale.y = 1 + Math.sin(t * 1.6) * 0.006; }   // ağır nefes
    if (spec.hop) {
      // evcil hayvan: yürürken zıplayarak, sağa sola sallanarak ilerler; boşta nefes alır
      const hc = t * (spec.freq || 9) * 0.7;
      y = Math.abs(Math.sin(hc)) * 0.2 * size * move * spec.hop + Math.sin(t * 2.2) * 0.01 * size * (1 - move);
      holder.rotation.z = Math.sin(hc) * 0.1 * move;
      holder.rotation.x = -0.1 * move + Math.sin(t * 1.3) * 0.02;
      const sq = 1 + Math.sin(hc * 2 + 1.2) * 0.05 * move + Math.sin(t * 2.2) * 0.015 * (1 - move);
      holder.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
    }
    holder.position.y = y;
    holder.position.z = (atk || 0) * (spec.kind === 'statue' ? 0.02 : 0.18) * size;                                            // saldırıda öne atılma
    if (spec.kind === 'statue') holder.rotation.x = -(atk || 0) * 0.1;                                   // saldırıda öne eğilir
    else if (!spec.hop) holder.rotation.x = spec.kind === 'sit' ? -Math.sin(cyc * 0.5) * 0.12 * move : 0;
  }
  return { holder, update, size };
}

// ---------- iskeletli yaratık: dosyadaki gerçek animasyonlar (boşta, yürüme, saldırı, darbe, ölüm) ----------
export function skelInstance(gltf, spec) {
  const holder = new THREE.Group();
  const model = SkeletonUtils.clone(gltf.scene);
  model.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
  const mixer = new THREE.AnimationMixer(model);
  const clipCache = {};
  const clip = (n) => {
    const c = gltf.animations.find((a) => a.name === n);
    if (!c || !spec.stripTracks || n === (spec.clips.idle)) return c;
    // binekte: gövde/boyun/baş izleri atılır (başı yukarı kaldırmasın), kanatlar/kuyruk çırpılır
    return clipCache[n] || (clipCache[n] = new THREE.AnimationClip(c.name, c.duration, c.tracks.filter((t) => !spec.stripTracks.test(t.name))));
  };
  const pick = (v) => clip(Array.isArray(v) ? v[Math.floor(Math.random() * v.length)] : v);
  const C = spec.clips;
  const act = (n) => { const c = typeof n === 'string' || Array.isArray(n) ? pick(n) : n; return c ? mixer.clipAction(c) : null; };
  const idle = act(C.idle), walk = act(C.walk);
  let cur = idle;
  if (cur) cur.play();
  // boşta duruşta boyu ölç, ayakları yere bas
  mixer.update(0); model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model, true);
  const k = spec.fixScale || spec.size / Math.max(0.001, box.max.y - box.min.y);   // fixScale: cm kemikli modellerde kutu yanlış ölçülür
  model.scale.multiplyScalar(k);
  if (!spec.keepY && !spec.fixScale) model.position.y -= box.min.y * k;
  if (spec.pitch) {   // dik duran modeli öne yatırır (uçan binek): dönüş ekseni gövdenin ortasında
    const pv = new THREE.Group(); pv.position.y = spec.pitchY || 0; model.position.y -= pv.position.y; pv.add(model); pv.rotation.x = spec.pitch; holder.add(pv);
  } else holder.add(model);
  mixer.update(Math.random() * 2);   // sürüdekiler aynı anda kıpırdamasın
  let oneShot = null, dead = false, lastAtk = 0, still = 0, nextRoar = 8 + Math.random() * 12;
  // kendi animasyonu olmayan kuşlar: kanat kemikleri kodla çırpılır
  const flaps = [];
  if (spec.flap) {
    const ax = new THREE.Vector3(...(spec.flapAxis || [0, 0, 1]));
    model.traverse((o) => { if (o.isBone && spec.flap.test(o.name)) flaps.push({ o, q: o.quaternion.clone(), s: /\.R$|_R$|Right/i.test(o.name) ? -1 : 1, d: /\.00[12]/.test(o.name) ? 0.6 : 0 }); });
    flaps.ax = ax;
  }
  const tmpQ = new THREE.Quaternion();
  // kodla adım atma: yalnızca Idle klibi olan bineklerde (Kızıl Savaş Atı) bacak kemikleri çaprazlama sallanır
  const G = spec.gait, gb = {}; let gPh = Math.random() * 6, gMove = 0;
  if (G) model.traverse((o) => { if (o.isBone) for (const k of ['fl', 'fr', 'bl', 'br']) if (G[k]) { const i = G[k].indexOf(o.name); if (i >= 0) (gb[k] = gb[k] || [])[i] = o; } });
  const gAx = new THREE.Vector3(), gQ = new THREE.Quaternion(), gQi = new THREE.Quaternion(), gD = new THREE.Quaternion(), gL = new THREE.Vector3();
  const rotAbout = (b, ang) => { if (!b || !b.parent) return; b.parent.updateWorldMatrix(true, false); b.parent.getWorldQuaternion(gQ); gQi.copy(gQ).invert(); gL.copy(gAx).applyQuaternion(gQi); gD.setFromAxisAngle(gL, ang); b.quaternion.premultiply(gD); b.updateMatrixWorld(true); };
  const gaitStep = (moving, dt) => {
    gMove += ((moving ? 1 : 0) - gMove) * Math.min(1, dt * 8);
    if (gMove < 0.03) return;
    gPh += dt * (G.freq || 7);
    holder.updateWorldMatrix(true, false); holder.getWorldQuaternion(gQ); gAx.set(1, 0, 0).applyQuaternion(gQ);
    for (const [k, off] of [['fl', 0], ['br', 0], ['fr', Math.PI], ['bl', Math.PI]]) {
      const bb = gb[k]; if (!bb) continue;
      rotAbout(bb[0], Math.sin(gPh + off) * (G.amp || 0.5) * gMove);                      // üst bacak ileri-geri
      for (let i = 1; i < bb.length; i++) rotAbout(bb[i], Math.max(0, -Math.cos(gPh + off)) * (G.flex || 0.8) * gMove);   // alt bacak ileri savrulurken dizden bükülür
    }
  };
  // vuruş klibi olmayan (atk = Idle) yaratıklar: kodla "baş üstünden aşağı" vuruş — geriye gerilir, öne çöker, yerine döner
  const chop = !!C.atk && C.atk === C.idle && spec.chop === true;   // varsayılan kapalı: bosslar kendi saldırısını korur
  let chopT = -1;
  const ss = (x) => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
  const chopStep = (dt) => {
    if (chopT < 0) return;
    chopT += dt;
    const D = spec.chopDur || 0.75, u = chopT / D;
    let pitch, fwd;
    if (u < 0.45) { const k = ss(u / 0.45); pitch = -0.38 * k; fwd = -0.05 * k; }                 // silahı başının üstüne kaldırır: gövde geriye
    else if (u < 0.6) { const k = ss((u - 0.45) / 0.15); pitch = -0.38 + 0.98 * k; fwd = -0.05 + 0.3 * k; }   // hızla aşağı indirir
    else if (u < 0.75) { pitch = 0.6; fwd = 0.25; }                                                 // vuruşta kısa süre kalır
    else { const k = ss((u - 0.75) / 0.25); pitch = 0.6 * (1 - k); fwd = 0.25 * (1 - k); }
    if (u >= 1) { chopT = -1; pitch = 0; fwd = 0; }
    holder.rotation.x = pitch * (spec.chopPitch || 1); holder.position.z = fwd * spec.size;
  };
  const baseY = model.position.y;
  let tt = Math.random() * 10;
  function fadeTo(a, d = 0.2) {
    if (!a || a === cur) return;
    a.reset().play();
    if (cur) a.crossFadeFrom(cur, d, false);
    cur = a;
  }
  function once(name, maxDur) {
    const a = act(name); if (!a) return;
    a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true;
    a.timeScale = maxDur ? Math.max(1, a.getClip().duration / maxDur) : 1;
    if (a === cur) a.reset().play(); else fadeTo(a, 0.12);
    oneShot = a;
  }
  function update(t, moving, atk, dt) {
    dt = dt || 0.016; tt += dt;
    if (flaps.length) {
      const sp = moving ? 14 : 9;
      for (const f of flaps) { tmpQ.setFromAxisAngle(flaps.ax, f.s * Math.sin(tt * sp - f.d) * (0.55 + 0.25 * (f.d ? 1 : 0))); f.o.quaternion.copy(f.q).multiply(tmpQ); }
    }
    if (spec.hover) model.position.y = baseY + spec.hover * spec.size * (0.35 + 0.08 * Math.sin(tt * 2.2));
    if (!C.atk) holder.position.z = (atk || 0) * 0.18 * spec.size;
    if (!dead) {
      if (atk > 0 && lastAtk === 0 && C.atk) { if (chop) chopT = 0; else once(C.atk, spec.atkMax || 0.9); }
      lastAtk = atk > 0 ? atk : 0;
      if (oneShot && (!oneShot.isRunning() || oneShot.time >= oneShot.getClip().duration - 0.05)) oneShot = null;
      // uzun süre boşta kalınca ara sıra böğürür
      still = moving ? 0 : still + dt;
      if (!oneShot && C.roar && still > nextRoar) { once(C.roar); still = 0; nextRoar = 10 + Math.random() * 15; }
      if (!oneShot) {
        const want = moving ? walk : idle;
        if (want && moving) want.timeScale = spec.walkRate || 1;
        else if (want && spec.freezeIdle) want.timeScale = 0;   // boşta ayrı animasyonu olmayan model: yürüme karesinde durur
        fadeTo(want, 0.25);
      }
    }
    mixer.update(dt);
    if (chop) chopStep(dt);
    if (G) gaitStep(moving, dt);
  }
  return {
    holder, update, size: spec.size,
    hit() { if (!dead && !oneShot && Math.random() < 0.4) once(C.hit, 0.6); },
    die() { if (dead || !C.die) return false; dead = true; once(C.die); return true; },   // ölüm klibi yoksa oyun devirir
    roar() { if (!dead && !oneShot && C.roar) once(C.roar); },
    play(k) { if (!dead && C[k]) once(C[k], k === 'atk' ? 0.9 : 0); },   // binek için: atk / fire / roar / hit
  };
}

// ---------- yaratık: önce kodla çizilen yedek görünür, model gelince onunla değişir ----------
// aynı modeli farklı boss'larda ayırt etmek için renk tonu (dokunun üstüne çarpılır)
function tintModel(root, hex, cloneMat) {
  if (!hex) return;
  const c = new THREE.Color(hex);
  root.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    const one = (m) => { const n = cloneMat ? m.clone() : m; if (n.color) n.color.lerp(c, 0.6); return n; };
    o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material);
  });
}

export function attachMobModel(v, def) {
  const name = def.style && def.style.model;
  const spec = MOB_MODELS[name];
  if (!spec) return;
  v.height = spec.size * (def.scale || 1);
  if (spec.kind === 'skel') {
    loadGltf(`models/mobs/${name}.glb`).then((gltf) => {
      for (const c of [...v.root.children]) if (!c.userData.keep) v.root.remove(c);
      const inst = skelInstance(gltf, spec);
      tintModel(inst.holder, def.style.tint, true);
      v.root.add(inst.holder);
      const extra = v.extraAnim || [];
      v.update = (t, moving, atk, dt) => { inst.update(t, moving, atk, dt); for (const f of extra) f(t, moving); };
      v.hit = inst.hit; v.die = inst.die; v.roar = inst.roar;
    }).catch((e) => console.warn('Yaratık modeli yüklenemedi:', name, e));
    return;
  }
  if (spec.kind === 'treant') {
    loadModel(`models/mobs/${name}.glb`).then((scene) => {
      for (const c of [...v.root.children]) if (!c.userData.keep) v.root.remove(c);
      const inst = treantInstance(scene.clone(true), spec.size, spec.opts);
      v.root.add(inst.holder); v.treant = inst.ctl; v.treantFists = inst.fists;
      v.update = (t, moving, atk, dt) => inst.update(t, moving, atk, dt);
    }).catch((e) => console.warn('Treant yüklenemedi:', e));
    return;
  }
  if (spec.kind === 'coil') {   // iskeletsiz kıvrık yılan: boy ayarlanır, kodla sallanır / öne atılır
    loadModel(`models/mobs/${name}.glb`).then((scene) => {
      for (const c of [...v.root.children]) if (!c.userData.keep) v.root.remove(c);
      const m = SkeletonUtils.clone(scene), bb = new THREE.Box3().setFromObject(m), sz = bb.getSize(new THREE.Vector3()), ct = bb.getCenter(new THREE.Vector3());
      const k = spec.size / sz.y; m.scale.setScalar(k); m.position.set(-ct.x * k, -bb.min.y * k, -ct.z * k);
      const pivot = new THREE.Group(); pivot.position.y = 0.25 * spec.size; m.position.y -= pivot.position.y;   // gövdenin altından öne eğilir
      pivot.add(m); const holder = new THREE.Group(); holder.add(pivot); v.root.add(holder);
      let ph = Math.random() * 20, lunge = 0; const LG = spec.lunge ?? 1;   // LG: öne atılma miktarı
      v.update = (t, moving, atk) => {
        ph += 0.016; const br = Math.sin(ph * 1.8);
        lunge += ((atk > 0.02 ? 1 : 0) - lunge) * 0.25;
        pivot.rotation.x = lunge * (0.5 + atk * 0.5) * 0.7 * LG - 0.05 + br * 0.015;
        pivot.rotation.z = Math.sin(ph * 0.9) * 0.05 + (moving ? Math.sin(ph * 6) * 0.06 : 0);
        pivot.scale.set(1 + br * 0.012, 1 + br * 0.02, 1 + lunge * 0.12);
        holder.position.z = lunge * atk * 0.5 * spec.size * LG;
      };
    }).catch((e) => console.warn('Yaratık modeli yüklenemedi:', name, e));
    return;
  }
  loadModel(`models/mobs/${name}.glb`).then((scene) => {
    if (spec.noMetal) scene.traverse((o) => { if (o.isMesh && o.material) { o.material.metalness = 0; o.material.metalnessMap = null; o.material.roughness = 0.9; o.material.roughnessMap = null; o.material.needsUpdate = true; } });   // ortam haritası yok: metalik malzeme simsiyah görünür
    for (const c of [...v.root.children]) if (!c.userData.keep) v.root.remove(c);
    const inst = animatedInstance(scene, spec);
    tintModel(inst.holder, def.style.tint, false);
    v.root.add(inst.holder);
    const extra = v.extraAnim || [];
    v.update = (t, moving, atk, dt) => { inst.update(t, moving, atk, dt); for (const f of extra) f(t, moving); };
  }).catch((e) => console.warn('Yaratık modeli yüklenemedi:', name, e));
}

// ---------- binekler: at (At Mührü) ve savaş kaplanı (Savaş Mührü) ----------
// riderY: oturan binicinin modelinin yerden yüksekliği (kalça eyere gelir); riderZ: eyerin gövde ortasına göre yeri
export const MOUNTS = {
  at: { file: 'at', spec: MOB_MODELS.at, riderY: 0.64, riderZ: -0.07, spread: 0.8 },
  // kullanıcının getirdiği Demir Kaplan Şövalyesi modelinden binicisi kesilerek çıkarıldı
  kaplan: { file: 'kaplan_binek', spec: { kind: 'quad', size: 1.35, legTop: 0.43, head: 0.21, tail: 0.1, freq: 7, amp: 0.42 }, riderY: 0.36, riderZ: -0.23, spread: 0.8, offX: 0.165 },   // eyer (sırt) yerden 1.2 m; kalça ~0.95 m
  raptor: { file: 'raptor_binek', spec: { kind: 'quad', size: 1.5, legTop: 0.55, head: 0.2, tail: 0.12, freq: 9, amp: 0.22 }, riderY: 0.3, riderZ: 0.5, spread: 0.45 },   // Avcı Raptor: iki ayaklı, kalçası yerden ~1 m
  savasati: { file: 'tekboynuz', spec: { kind: 'skel', size: 1.75, clips: { idle: 'Idle', walk: 'Idle', run: 'Idle', atk: 'Idle' }, walkRate: 1.0, gait: { fl: ['LThigh', 'LForeleg'], fr: ['RThigh', 'RForeleg'], bl: ['BLThigh', 'BLThigh2'], br: ['BRThigh', 'BRThigh2'], amp: 0.5, flex: 0.9, freq: 8 } }, riderY: 0.45, riderZ: -0.05, spread: 0.35, offX: 0.056 },   // Kızıl Savaş Atı (boss'tan düşer)
  korat: { file: 'kor_savasati', spec: { ...MOB_MODELS.kor_savasati, size: 2.2 }, riderY: 0.72, riderZ: -0.13, spread: 0.6 },   // Kor Savaş Atı (Emberbound Warhorse): kendi eyeri var, oturma yeri yerden ~1,55 m
  karkaplan: { file: 'kar_kaplani', spec: { kind: 'skel', size: 1.55, clips: { idle: 'Idle', walk: 'Walk', run: 'Run', atk: 'Atk', hit: 'Hit', roar: 'Roar' }, walkRate: 1.0 }, riderY: 0.36, riderZ: 0.05, spread: 1.15 },   // Kar Kaplanı (Snow Tiger): kendi eyeri; tools/mountrig.py kaplan
  tuylu: { file: 'tuylu_kosucu', spec: { kind: 'skel', size: 2.09, clips: { idle: 'Idle', walk: 'Walk', run: 'Run', atk: 'Atk', hit: 'Hit', roar: 'Roar' }, walkRate: 1.0 }, riderY: 0.52, riderZ: 0.42, spread: 0.55 },   // Tüylü Koşucu (Raumerdor): tools/mountrig.py kus
  anka: { file: 'anka', spec: { kind: 'anka', size: 4.6 }, riderY: 0.69, riderZ: 0, spread: 0.5, fly: 3.4 },   // Anka Kuşu: statik model, kanatlar/kuyruk kodla çırpılır
  ejder: { file: 'sakura_ejder', spec: { kind: 'skel', size: 3.6, clips: { idle: 'Idle', walk: 'Walk', run: 'Run', fire: 'Fire', roar: 'Roar', hit: 'Beaten' }, stripTracks: /(Hips|Spine|Neck|neck_|Head|jaw|tongue|eye_)/, walkRate: 1.0, pitch: 0.6, pitchY: 1.3 }, riderY: 1.75, riderZ: -0.3, spread: 0.6, offX: 0.45, fly: 4.2 },   // Sakura Ejderi: uçan binek (boss'tan düşer)
  leviathan: { file: 'leviathan', spec: { kind: 'skel', size: 7, clips: { idle: 'B_Idle01_1', walk: 'B_Idle01_1', run: 'B_Idle01_1', fire: 'B_AtkWaterBall01', roar: 'B_AtkEnergyCharge01_1', hit: 'B_AtkTailWhip01' }, walkRate: 1.0, pitch: 1.4, pitchY: 3.0 }, riderY: 3.4, riderZ: 0.3, spread: 0.5, fly: 3.0 },   // Leviathan (FF7 Remake): su ejderi, uçan binek
  seething: { file: 'seething', spec: { kind: 'skel', size: 3.6, clips: { idle: 'Fly', walk: 'Fly', run: 'Fly', fire: 'Atk1', roar: 'Atk2', hit: 'Dive' }, walkRate: 1.0 }, riderY: 1.5, riderZ: 0, spread: 0.5, fly: 3.6 },   // Seething Wind (Last Remnant): kuş-ejder, uçan binek
  mamut: { file: 'yunlu_mamut', spec: MOB_MODELS.yunlu_mamut, riderY: 2.85, riderZ: -0.6, spread: 0.35 },   // dev mastodont: sırtı yerden ~2,4 m
};
export const MOUNT = MOUNTS.at;
// Anka Kuşu: parçalı statik model (body/wingL/wingR/tail düğümleri); kanat ve kuyruk kodla çırpılır
function ankaInstance(gltf, spec) {
  const holder = new THREE.Group(), model = gltf.scene.clone(true); holder.add(model);
  model.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
  const get = (n) => { let f = null; model.traverse((o) => { if (o.name === n) f = o; }); return f; };
  const wl = get('wingL'), wr = get('wingR'), tail = get('tail'), bl = wl ? wl.rotation.z : 0, br = wr ? wr.rotation.z : 0, bt = tail ? tail.rotation.x : 0, by = model.position.y;
  let tt = 0;
  function update(t, moving, atk, dt) {
    dt = dt || 0.016; tt += dt;
    const sp = moving ? 7 : 3.6, amp = moving ? 0.42 : 0.3, w = Math.sin(tt * sp);
    if (wl) wl.rotation.z = bl + w * amp; if (wr) wr.rotation.z = br - w * amp;
    if (tail) tail.rotation.x = bt + Math.sin(tt * 2.2) * 0.1 + (moving ? 0.12 : 0);
    holder.position.y = Math.sin(tt * sp) * 0.06 * (moving ? 1.2 : 0.8);
    model.position.y = by;
  }
  return { holder, update, size: spec.size, hit() {}, die() { return false; }, roar() {}, play() {} };
}

export function attachMountModel(v, kind = 'at') {
  const M = MOUNTS[kind] || MOUNTS.at;
  v.mountKind = kind;
  const anka = M.spec.kind === 'anka';
  const skel = M.spec.kind === 'skel' || anka;   // kemikli binek (Kızıl Savaş Atı, Sakura Ejderi): gerçek klipler oynar
  (skel ? loadGltf(`models/mobs/${M.file}.glb`) : loadModel(`models/mobs/${M.file}.glb`)).then((scene) => {
    if (v.mountKind !== kind) return;   // bu arada binek değiştiyse eskisini koyma
    for (const c of [...v.root.children]) if (!c.userData.keep) v.root.remove(c);
    const inst = anka ? ankaInstance(scene, M.spec) : skel ? skelInstance(scene, M.spec) : animatedInstance(scene, M.spec);
    // eyer binicinin altına gelsin diye binek biraz öne kaydırılır
    inst.holder.children[0].position.z += -M.riderZ;
    v.root.add(inst.holder);
    v.mountPlay = inst.play; v.update = inst.update; v.holder = inst.holder;   // oyun, bineğin sekmesini binicinin kalçasına aktarır
    if (M.offX) inst.holder.children[0].position.x -= M.offX;   // modelin gövdesi x'te ortada değilse (ölçüldü) biniciyle hizala
    v.riderY = M.riderY;
    v.modelLoaded = true;
    if (v.onModel) v.onModel();
  }).catch((e) => console.warn('Binek modeli yüklenemedi', kind, e));
}

// ---------- silah ve zırh modelleri ----------
// grip: tutma yerinin yüksekliği (modelin boyuna oranı); len: oyundaki toplam boy (m)
export const ITEM_MODELS = {
  lav_kilic: { grip: 0.13, len: 1.2 },
  ikiz_katana: { grip: 0.1, len: 1.45, center: true },   // İkiz Ruh Katanası (tools/zirhayir.py)
  diken_asa: { grip: 0.42, len: 1.65, center: true },   // Diken Kraliçesi'nin kendi asası (tools/charmeshy.py)
  daelithra_kilic: { grip: 0.1, len: 1.5, center: true },
  // Suikastçı zinciri (kullanıcının beş silahı, çift elde; tools/meshypet.py --roll). ox/oz: sapın model ortasına göre kayması (boya oranı)
  excalibur: { grip: 0.18, len: 0.95, center: true }, zumrut_gece: { grip: 0.2, len: 0.85, center: true, ox: 0.028, oz: -0.03 },
  yilan_dis: { grip: 0.19, len: 0.9, center: true, ox: -0.035 }, zumrut_kiyamet: { grip: 0.2, len: 0.9, center: true, ox: 0.006 },
  // 9.401: Safir, Altın Ejder, Yılan Bıçağı; Mor İksir; Kor kalkan/miğfer; beş çizme (yalnız simge ve yerde: karakterde görünmez)
  safir_kilic: { grip: 0.24, len: 1.4, center: true }, altin_ejder: { grip: 0.17, len: 1.3, center: true, ox: 0.022 }, yilan_bicak: { grip: 0.17, len: 0.95, center: true }, buz_hancer: { grip: 0.215, len: 1.1, center: true }, kafatasi_bicak: { grip: 0.11, len: 0.95, center: true },
  yesil_kargi: { grip: 0.31, len: 2.0, center: true, ikiel: true }, gok_teber: { grip: 0.31, len: 2.0, center: true, ikiel: true }, hiclik_kargi: { grip: 0.31, len: 2.0, center: true, ikiel: true }, zincir_kargi: { grip: 0.31, len: 2.0, center: true, ikiel: true }, tutulma_kargi: { grip: 0.31, len: 2.05, center: true, ikiel: true },   // 9.410 iki elle (ikiel.js)
  iblis_magma: { grip: 0.24, len: 1.45, center: true },
  volkan_mizrak: { grip: 0.5, len: 1.95, center: true },   // 9.408 iki başlı mızrak, ortadan tutulur
  run_kilic: { grip: 0.11, len: 1.4, center: true }, ay_cekic: { grip: 0.22, len: 1.5, center: true, ox: -0.044 }, kemik_kalkan: { armor: true, height: 0.68, y: 0 },   // 9.406
  iksir_mor: { armor: true, fit: 0.62, y: 0 }, kor_kalkan: { armor: true, height: 0.68, y: 0 }, kor_migfer: { armor: true, height: 0.5, y: 0.01 },
  astral_tilsim: { armor: true, fit: 0.62, y: 0 }, azur_cizme: { armor: true, fit: 0.62, y: 0 }, bosluk_cizme: { armor: true, fit: 0.62, y: 0 }, yildiz_cizme: { armor: true, fit: 0.62, y: 0 }, kanat_cizme: { armor: true, fit: 0.62, y: 0 }, cehennem_cizme: { armor: true, fit: 0.62, y: 0 },
  // Kılıç zinciri (9.400): Alev Palası, Ruh Biçen, Eter Fırtınası
  alev_pala: { grip: 0.2, len: 1.2, center: true, ox: -0.122 }, ruh_bicen: { grip: 0.13, len: 1.35, center: true }, eter_firtina: { grip: 0.13, len: 1.4, center: true },
  kizil_cehennem: { grip: 0.125, len: 1.0, center: true, oz: -0.021 },
  // Elemental Warlord Arsenal (tools/cephane.py + bottles.py)
  kan_yasi: { grip: 0.13, len: 1.35, center: true }, tutulma_kilic: { grip: 0.1, len: 1.4, center: true },   // Bloodmourne, Eclipse Thornblade (tools/meshypet.py --roll)
  firtina_kizil: { grip: 0.13, len: 1.25, center: true },
  firtina_golge: { grip: 0.13, len: 1.25, center: true },
  firtina_altin: { grip: 0.13, len: 1.25, center: true },
  firtina_balta_alaca: { grip: 0.28, len: 1.35, center: true },
  firtina_balta_altin: { grip: 0.28, len: 1.35, center: true },
  firtina_balta_mor: { grip: 0.28, len: 1.35, center: true },
  buz_balta: { grip: 0.2, len: 1.05 },
  katana: { grip: 0.13, len: 1.15, center: true },
  runik_kilic: { grip: 0.13, len: 1.15, center: true },
  savas_baltasi: { grip: 0.3, len: 1.3, center: true },
  sade_kilic: { grip: 0.08, len: 1.0, center: true },
  kivrik_kilic: { grip: 0.16, len: 1.1, center: true },
  gumus_kilic: { grip: 0.13, len: 1.2, center: true },
  mor_kilic: { grip: 0.12, len: 1.15, center: true },
  kanatli_kilic: { grip: 0.12, len: 1.2, center: true },
  demir_balta: { grip: 0.25, len: 1.2, center: true },
  altin_balta: { grip: 0.3, len: 1.3, center: true },
  kraliyet_asasi: { grip: 0.3, len: 1.25, center: true },
  sihirli_asa: { grip: 0.22, len: 1.4, center: true },   // ince, kıvrımlı sihirli asa (kullanıcı modeli)
  talwar: { grip: 0.1, len: 1.3, center: true },
  // zırhlar: gövdeye oturacak boy (m) ve dikey kaydırma; omuzluk takılsın mı
  yelek: { armor: true, height: 0.5, y: -0.05, pads: false },
  gogusluk: { armor: true, height: 0.48, y: -0.04, pads: true },
  celik_zirh: { armor: true, height: 0.5, y: -0.02, pads: false },
  demir_zirh: { armor: true, height: 0.5, y: -0.03, pads: false },
  // kask: başı saracak boy, dikey kaydırma
  kask: { armor: true, height: 0.36, y: -0.06 },
  // kullanıcının getirdiği 9 miğfer (boynuzlu/kanatlı olanlar biraz daha uzun)
  migfer1: { armor: true, height: 0.38, y: -0.05 }, migfer2: { armor: true, height: 0.36, y: -0.05 }, migfer3: { armor: true, height: 0.38, y: -0.05 },
  migfer4: { armor: true, height: 0.38, y: -0.05 }, migfer5: { armor: true, height: 0.38, y: -0.05 }, migfer6: { armor: true, height: 0.38, y: -0.05 },
  migfer7: { armor: true, height: 0.42, y: -0.03 }, migfer8: { armor: true, height: 0.42, y: -0.03 }, migfer9: { armor: true, height: 0.42, y: -0.03 },
  // kalkanlar: sol ön kola takılır (boy: kalkanın yüksekliği)
  kalkan1: { armor: true, height: 0.5, y: 0 }, kalkan2: { armor: true, height: 0.5, y: 0 }, kalkan3: { armor: true, height: 0.58, y: 0 },
  kalkan4: { armor: true, height: 0.58, y: 0 }, kalkan5: { armor: true, height: 0.52, y: 0 }, kalkan6: { armor: true, height: 0.6, y: 0 },
  kalkan7: { armor: true, height: 0.62, y: 0 }, kalkan8: { armor: true, height: 0.62, y: 0 }, kalkan9: { armor: true, height: 0.62, y: 0 },
  // kullanıcının getirdiği takılar (tools/takiglb.py ile hazırlandı); fit: en uzun kenarı bu boya (m) getirilir
  kirmizi_bilezik: { armor: true, fit: 0.5, y: 0 }, yilan_bilezik: { armor: true, fit: 0.5, y: 0 }, kartal_bilezik: { armor: true, fit: 0.5, y: 0 }, yilan_halka: { armor: true, fit: 0.5, y: 0 }, cicek_tasi: { armor: true, fit: 0.5, y: 0 }, boho_bilezik: { armor: true, fit: 0.55, y: 0 },
  boho_kupe: { armor: true, fit: 0.5, y: 0 }, damla_kupe: { armor: true, fit: 0.5, y: 0 }, gunes_kupe: { armor: true, fit: 0.5, y: 0 },
  inci: { armor: true, fit: 0.42, y: 0 }, recin_tasi: { armor: true, fit: 0.6, y: 0 },
  mucevher: { armor: true, fit: 0.5, y: 0 },
  // taş ve mücevher modelleri (tools/stonegen.py): tek mesh, PBR + emissive; lod: küçük simgeler için düşük poligonlu sürüm (_lod.glb)
  ruh_hiz: { armor: true, fit: 0.5, y: 0, lod: true }, ruh_guc: { armor: true, fit: 0.5, y: 0, lod: true }, ruh_ceviklik: { armor: true, fit: 0.5, y: 0, lod: true }, ruh_avci: { armor: true, fit: 0.5, y: 0, lod: true },
  ruh_savasci: { armor: true, fit: 0.5, y: 0, lod: true }, ruh_ninja: { armor: true, fit: 0.5, y: 0, lod: true }, ruh_sura: { armor: true, fit: 0.5, y: 0, lod: true },
  ruh_saman: { armor: true, fit: 0.5, y: 0, lod: true }, ruh_okcu: { armor: true, fit: 0.5, y: 0, lod: true }, ruh_hayat: { armor: true, fit: 0.5, y: 0, lod: true }, ruh_yasam: { armor: true, fit: 0.6, y: 0, lod: true },   // Celestial Prism: Kaçınma Taşı
  ruh_cehennem: { armor: true, fit: 0.6, y: 0, lod: true }, ruh_kale: { armor: true, fit: 0.6, y: 0, lod: true }, ruh_azur: { armor: true, fit: 0.6, y: 0, lod: true }, ruh_mavi_prizma: { armor: true, fit: 0.6, y: 0, lod: true },   // Yaşam, Savunma, Hız, Büyü Taşı
  // silaha takılan ruh taşları (gen_data.py STONE_MODELS)
  ruh_elmas_pembe: { armor: true, fit: 0.6, y: 0, lod: true }, ruh_elmas_altin: { armor: true, fit: 0.6, y: 0, lod: true }, ruh_elmas_yakut: { armor: true, fit: 0.6, y: 0, lod: true }, ruh_bosluk: { armor: true, fit: 0.6, y: 0, lod: true }, ruh_bosluk_kehribar: { armor: true, fit: 0.6, y: 0, lod: true }, ruh_bosluk_gece: { armor: true, fit: 0.6, y: 0, lod: true }, ruh_buzul: { armor: true, fit: 0.6, y: 0, lod: true }, ruh_cehennem_gunes: { armor: true, fit: 0.6, y: 0, lod: true }, ruh_azur_orman: { armor: true, fit: 0.6, y: 0, lod: true }, ruh_altin_prizma: { armor: true, fit: 0.6, y: 0, lod: true },

  ruh_savunma: { armor: true, fit: 0.5, y: 0, lod: true }, ruh_kacinma: { armor: true, fit: 0.5, y: 0, lod: true }, ruh_buyu: { armor: true, fit: 0.5, y: 0, lod: true },
  mucevher_yakut: { armor: true, fit: 0.4, y: 0, lod: true }, mucevher_safir: { armor: true, fit: 0.4, y: 0, lod: true },
  mucevher_zumrut: { armor: true, fit: 0.4, y: 0, lod: true }, mucevher_ametist: { armor: true, fit: 0.4, y: 0, lod: true },
  // 8 simya şişesi (kullanıcının modeli; tools/bottles.py)
  iksir_mucevher_kalp: { armor: true, fit: 0.62, y: 0 },   // Mücevherli Kalp: otomatik kırmızı iksir
  iksir_kalp: { armor: true, fit: 0.62, y: 0 }, iksir_mana: { armor: true, fit: 0.62, y: 0 }, iksir_yesil_kristal: { armor: true, fit: 0.62, y: 0 }, iksir_hiz: { armor: true, fit: 0.62, y: 0 }, iksir_guc: { armor: true, fit: 0.62, y: 0 }, iksir_tasderi: { armor: true, fit: 0.62, y: 0 }, iksir_can: { armor: true, fit: 0.62, y: 0 }, iksir_ruzgar: { armor: true, fit: 0.62, y: 0 },
  // 9.420: kullanıcının dokuz kolyesi (kolye dönüşüm zinciri)
  kolye_orkide: { armor: true, fit: 0.6, y: 0 }, kolye_jaguar: { armor: true, fit: 0.6, y: 0 }, kolye_zumrut: { armor: true, fit: 0.6, y: 0 }, kolye_gece_goz: { armor: true, fit: 0.6, y: 0 }, kolye_ejder: { armor: true, fit: 0.6, y: 0 }, kolye_kelebek: { armor: true, fit: 0.6, y: 0 }, kolye_kaya: { armor: true, fit: 0.6, y: 0 }, kolye_kizil_selale: { armor: true, fit: 0.6, y: 0 }, kolye_safir_hale: { armor: true, fit: 0.6, y: 0 },
  // 9.421: kullanıcının beş küpesi (küpe dönüşüm zinciri)
  kupe_bronz: { armor: true, fit: 0.6, y: 0 }, kupe_damla: { armor: true, fit: 0.6, y: 0 }, kupe_yakut: { armor: true, fit: 0.6, y: 0 }, kupe_gunes: { armor: true, fit: 0.6, y: 0 }, kupe_avize: { armor: true, fit: 0.6, y: 0 },
  // 9.422: kullanıcının sekiz başlığı (başlık dönüşüm zinciri)
  baslik_tzolkin: { armor: true, fit: 0.6, y: 0 }, baslik_geyik: { armor: true, fit: 0.6, y: 0 }, baslik_karaboynuz: { armor: true, fit: 0.6, y: 0 }, baslik_oni: { armor: true, fit: 0.6, y: 0 }, baslik_kor: { armor: true, fit: 0.6, y: 0 }, baslik_alev: { armor: true, fit: 0.6, y: 0 }, baslik_kemik: { armor: true, fit: 0.6, y: 0 }, baslik_kral: { armor: true, fit: 0.6, y: 0 },
  kupe_halka: { armor: true, fit: 0.5, y: 0 }, kupe_mavi: { armor: true, fit: 0.5, y: 0 }, kolye_inci: { armor: true, fit: 0.55, y: 0 }, kolye_kum: { armor: true, fit: 0.55, y: 0 }, kolye_damla: { armor: true, fit: 0.55, y: 0 }, kolye_kurt: { armor: true, fit: 0.55, y: 0 }, kolye_yakut: { armor: true, fit: 0.6, y: 0 }, kolye_safir: { armor: true, fit: 0.5, y: 0 },
  obsidyen_kilic: { grip: 0.12, len: 1.3, center: true }, kryven_kilic: { grip: 0.1, len: 1.15, center: true },
  maske: { armor: true, height: 0.32, y: -0.04, fit: 0.5 }, istiridye: { armor: true, fit: 0.5, y: 0 },
  mask_hayalet: { armor: true, fit: 0.5, y: 0 }, mask_kral: { armor: true, fit: 0.5, y: 0 }, mask_kemik: { armor: true, fit: 0.5, y: 0 }, mask_golge: { armor: true, fit: 0.5, y: 0 },
  gumus_tac: { armor: true, fit: 0.5, y: 0 }, kutsal_tac: { armor: true, fit: 0.5, y: 0 },
  // efsun nesneleri ve ruh taşları (kullanıcının modelleri)
  yumurta_pet: { armor: true, fit: 0.5, y: 0 },
  kutsama_kagit: { armor: true, fit: 0.5, y: 0 }, efsun_degis_kagit: { armor: true, fit: 0.55, y: 0 },
  efsun_nesnesi: { armor: true, fit: 0.55, y: 0 }, efsun_degistirme: { armor: true, fit: 0.55, y: 0 },
  tas_kritik: { armor: true, fit: 0.5, y: 0 }, tas_deli: { armor: true, fit: 0.5, y: 0 }, tas_hiz: { armor: true, fit: 0.5, y: 0 },
  // özel zırhlar ve Uşak Ceketi (kullanıcının modelleri; simge, yerde ve panelde görünür)
  zirh_kemik: { armor: true, fit: 0.6, y: 0 }, zirh_paladin: { armor: true, fit: 0.6, y: 0 }, zirh_altin_pul: { armor: true, fit: 0.6, y: 0 },
  zirh_kizil_pul: { armor: true, fit: 0.6, y: 0 }, zirh_agir_plaka: { armor: true, fit: 0.75, y: 0 }, kostum_usak: { armor: true, fit: 0.7, y: 0 }, kostum_forma: { armor: true, fit: 0.7, y: 0 }, kostum_tisort: { armor: true, fit: 0.7, y: 0 }, kostum_suikast: { armor: true, fit: 0.75, y: 0 }, kostum_forma_mavi: { armor: true, fit: 0.7, y: 0 },
  zirh_ejderderi: { armor: true, fit: 0.6, y: 0 },
  zirh_fang: { armor: true, fit: 0.75, y: 0 }, zirh_nobetci: { armor: true, fit: 0.75, y: 0 }, zirh_simsek: { armor: true, fit: 0.75, y: 0 }, zirh_azur: { armor: true, fit: 0.75, y: 0 }, zirh_lav: { armor: true, fit: 0.7, y: 0 }, zirh_hacli: { armor: true, fit: 0.75, y: 0 }, zirh_buyucu: { armor: true, fit: 0.75, y: 0 }, zirh_kizilhac: { armor: true, fit: 0.75, y: 0 }, zirh_kanli: { armor: true, fit: 0.75, y: 0 }, zirh_alev: { armor: true, fit: 0.75, y: 0 }, zirh_samuray: { armor: true, fit: 0.75, y: 0 }, zirh_gece: { armor: true, fit: 0.75, y: 0 }, zirh_ikiz: { armor: true, fit: 0.75, y: 0 },   // tools/armorwear.py
  zirh_ucurumkanat: { armor: true, fit: 0.75, y: 0 }, zirh_dikengolge: { armor: true, fit: 0.75, y: 0 }, zirh_isis: { armor: true, fit: 0.75, y: 0 }, zirh_lanetli: { armor: true, fit: 0.75, y: 0 }, zirh_tutulma: { armor: true, fit: 0.75, y: 0 }, zirh_kizilbosluk: { armor: true, fit: 0.75, y: 0 }, zirh_ucurum: { armor: true, fit: 0.75, y: 0 }, zirh_valkur: { armor: true, fit: 0.75, y: 0 }, zirh_kozmik: { armor: true, fit: 0.75, y: 0 }, zirh_buz: { armor: true, fit: 0.75, y: 0 },   // 9.416
  zirh_obsidyen: { armor: true, fit: 0.75, y: 0 }, zirh_karasovalye: { armor: true, fit: 0.75, y: 0 }, zirh_dikenli: { armor: true, fit: 0.75, y: 0 },
  zirh_yildiz: { armor: true, fit: 0.75, y: 0 }, zirh_auric: { armor: true, fit: 0.75, y: 0 }, zirh_altin_paladin: { armor: true, fit: 0.75, y: 0 }, zirh_ejderplaka: { armor: true, fit: 0.75, y: 0 },
  // kullanıcının silah takımları (Ayaz Sv. 80, Magma Sv. 90) ve Ejderarması Savaş Çekici (Sv. 100)
  ayaz_kilic: { grip: 0.1, len: 1.15, center: true }, magma_kilic: { grip: 0.1, len: 1.15, center: true },
  ayaz_buyukkilic: { grip: 0.1, len: 1.4, center: true }, magma_buyukkilic: { grip: 0.1, len: 1.4, center: true },
  ayaz_balta: { grip: 0.18, len: 1.2, center: true }, magma_balta: { grip: 0.18, len: 1.2, center: true },
  kemik_balta: { grip: 0.3, len: 1.35, center: true },   // Kemik Savaş Baltası (balta zincirinin sonu)
  ayaz_gurz: { grip: 0.12, len: 1.05, center: true }, magma_gurz: { grip: 0.12, len: 1.05, center: true },
  kan_kilic: { grip: 0.1, len: 1.4, center: true },
  celik_kilic: { grip: 0.1, len: 1.15, center: true },   // kullanıcının yeni silahları (zincir sonları)
  isik_kilic: { grip: 0.1, len: 1.2, center: true },   // kullanıcının Işık Kılıcı
  muhafiz_kalkan: { armor: true, height: 0.62, y: 0 }, altin_kalkan: { armor: true, height: 0.62, y: 0 }, ahtapot_kalkan: { armor: true, height: 0.62, y: 0 },
  ayaz_yay: { grip: 0.5, len: 1.25, center: true }, magma_yay: { grip: 0.5, len: 1.25, center: true },
  // kullanıcının yeni silahları: Kök Asa Sv. 70, Kızıl Kılıç Sv. 75, Alev Kılıcı Sv. 95, Ejder Buz Asası Sv. 100
  zumrut_asa: { grip: 0.3, len: 1.5, center: true }, maymun_asa: { grip: 0.3, len: 1.55, center: true }, kristal_kilic: { grip: 0.1, len: 1.15, center: true },
  // asses_de_aramas paketinden kalanlar ve asalar
  zumrut_dalga_kilic: { grip: 0.1, len: 1.2, center: true },
  kor_pala: { grip: 0.1, len: 1.1, center: true },
  gece_tasi_kilic: { grip: 0.1, len: 1.15, center: true },
  ametist_kilic: { grip: 0.1, len: 1.1, center: true },
  buz_mizrak: { grip: 0.3, len: 1.7, center: true }, mistik_asa: { grip: 0.3, len: 1.6, center: true }, buzlu_asa: { grip: 0.3, len: 1.6, center: true },
  kok_asa: { grip: 0.3, len: 1.5, center: true }, ejderbuz_asa: { grip: 0.3, len: 1.6, center: true },
  alev_kilic: { grip: 0.1, len: 1.2, center: true }, kizil_kilic: { grip: 0.1, len: 1.15, center: true },
  ayaz_asa: { grip: 0.3, len: 1.45, center: true }, magma_asa: { grip: 0.3, len: 1.45, center: true },
  ejder_cekic: { grip: 0.16, len: 1.35, center: true },
  ayaz_kalkan: { armor: true, height: 0.62, y: 0 }, kanatli_kalkan: { armor: true, height: 0.62, y: 0 }, magma_kalkan: { armor: true, height: 0.62, y: 0 },
};
// ---------- giyilebilir zırh/kostüm (tools/wornglb.py) ----------
// Her sınıfın karakterine önceden oturtulmuş, deri ağırlıklı giysi; doku eşyanın kendi GLB'sinden gelir.
// hide: giysinin altında kalan beden üçgenleri (içinden taşmasın diye gizlenir)
export const WORN = new Set(['kostum_suikast', 'kostum_tisort', 'kostum_forma', 'kostum_forma_mavi', 'zirh_kemik', 'zirh_paladin', 'zirh_altin_pul', 'zirh_kizil_pul', 'zirh_agir_plaka', 'kostum_usak', 'zirh_ejderderi', 'zirh_yildiz', 'zirh_auric', 'zirh_altin_paladin', 'zirh_ejderplaka']);
const wornCache = {};
async function fetchGz(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + ' ' + r.status);
  const b = new Uint8Array(await r.arrayBuffer());
  if (b[0] !== 0x1f || b[1] !== 0x8b) return b.buffer;               // sunucu zaten açtıysa
  return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
function parseWorn(buf) {
  const dv = new DataView(buf);
  if (dv.getUint32(0, true) !== 0x31575441) throw new Error('ATW1 değil');
  const jl = dv.getUint32(4, true);
  const h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, jl)));
  let off = 8 + jl;
  const take = (C, n) => { const a = new C(buf, off, n); off += a.byteLength; off += (4 - (off % 4)) % 4; return a; };
  const nv = h.nv;
  const qp = take(Int16Array, nv * 3), qn = take(Int8Array, nv * 4), qu = take(Uint16Array, nv * 2);
  const ji = take(Uint8Array, nv * 4), jw = take(Uint8Array, nv * 4);
  const idx = take(h.i32 ? Uint32Array : Uint16Array, h.nt * 3), hide = take(Uint32Array, h.nh * 2);
  const pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
  for (let i = 0; i < nv; i++) {
    for (let k = 0; k < 3; k++) {
      pos[i * 3 + k] = h.lo[k] + ((qp[i * 3 + k] + 32768) / 65535) * h.sc[k];
      nrm[i * 3 + k] = qn[i * 4 + k] / 127;
    }
    uv[i * 2] = qu[i * 2] / 65535; uv[i * 2 + 1] = qu[i * 2 + 1] / 65535;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(ji, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(jw, 4, true));
  g.setIndex(new THREE.BufferAttribute(idx.slice(), 1));
  g.computeBoundingSphere();
  return { geometry: g, hide };
}
// beden geometrisinin, giysinin örttüğü üçgenleri çıkarılmış kopyası (noktalar ortak)
function bodyWithout(base, hide, core) {
  const src = base.index.array;
  let keep = new Uint8Array(src.length / 3).fill(1);
  const lq = base.attributes._lqtri;
  if (lq) {
    // yüksek ayrıntılı gövde: gizlenecek üçgen listesi telefon sürümüne göre; her üçgenin telefondaki karşılığına bak
    let n = 0; for (let i = 0; i < hide.length; i += 2) n = Math.max(n, hide[i] + hide[i + 1]);
    const hid = new Uint8Array(n + 1);
    for (let i = 0; i < hide.length; i += 2) hid.fill(1, hide[i], hide[i] + hide[i + 1]);
    for (let t = 0; t < keep.length; t++) if (hid[lq.getX(src[t * 3])]) keep[t] = 0;
  } else for (let i = 0; i < hide.length; i += 2) keep.fill(0, hide[i], hide[i] + hide[i + 1]);
  if (core) {
    // giysi giyilince gövde, kalça ve üst bacak/omuz üçgenleri de gizlenir: alttaki kıyafet giysinin içinden görünmez
    const ji = base.attributes.skinIndex, jw = base.attributes.skinWeight;
    const dom = (v) => { let b = 0, w = -1; for (let k = 0; k < 4; k++) if (jw.getComponent(v, k) > w) { w = jw.getComponent(v, k); b = ji.getComponent(v, k); } return b; };
    for (let t = 0; t < keep.length; t++) if (keep[t] && core.has(dom(src[t * 3]))) keep[t] = 0;
  }
  let n = 0; for (const k of keep) n += k;
  const out = new src.constructor(n * 3);
  for (let t = 0, o = 0; t < keep.length; t++) if (keep[t]) { out[o++] = src[t * 3]; out[o++] = src[t * 3 + 1]; out[o++] = src[t * 3 + 2]; }
  const g = new THREE.BufferGeometry();
  for (const [k, v] of Object.entries(base.attributes)) g.setAttribute(k, v);
  g.setIndex(new THREE.BufferAttribute(out, 1));
  g.boundingSphere = base.boundingSphere; g.boundingBox = base.boundingBox;
  return g;
}
export function loadWorn(key, cls) {
  if (!cls) return Promise.resolve(null);   // İmparatoriçe/İblis görünümleri için zırh kalıbı yok: karakterin kendi zırhı görünür
  const id = key + '_' + cls;
  if (!wornCache[id]) {
    wornCache[id] = Promise.all([fetchGz(`models/worn/${id}.bin.gz`), loadModel(`models/items/${key}.glb`)]).then(([buf, scene]) => {
      const w = parseWorn(buf);
      let mat = null; scene.traverse((o) => { if (!mat && o.isMesh) mat = o.material; });
      w.material = mat ? mat.clone() : new THREE.MeshStandardMaterial({ color: '#888888' });
      w.material.side = THREE.DoubleSide;
      const bodies = new Map();
      w.bodyFor = (base, core) => { if (!bodies.has(base)) bodies.set(base, bodyWithout(base, w.hide, core)); return bodies.get(base); };
      return w;
    }).catch((e) => { console.warn('Giysi yüklenemedi:', id, e); return null; });
  }
  return wornCache[id];
}

// Modeli yüklenene kadar yedek mesh görünür; yüklenince yerine geçer
export function itemModel(key, fallback, lod = false) {
  const spec = ITEM_MODELS[key];
  const g = new THREE.Group();
  if (fallback) g.add(fallback);
  if (!spec) { g.userData.ready = Promise.resolve(); return g; }
  let done;
  g.userData.ready = new Promise((r) => { done = r; });
  loadModel(`models/items/${key}${lod && spec.lod ? '_lod' : ''}.glb`).then((scene) => {
    if (fallback) g.remove(fallback);
    const m = scene.clone(true);
    m.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    m.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(m);
    const h = Math.max(0.001, box.max.y - box.min.y);
    if (spec.armor) {
      const k = spec.fit ? spec.fit / Math.max(0.001, box.max.x - box.min.x, h, box.max.z - box.min.z) : spec.height / h;
      m.scale.multiplyScalar(k);
      m.position.set(-(box.min.x + box.max.x) / 2 * k, -(box.min.y + h / 2) * k + spec.y, -(box.min.z + box.max.z) / 2 * k);
    } else {
      const k = spec.len / h;
      m.scale.multiplyScalar(k);
      // tutma yeri elin içine gelsin (yedek kılıçta sap -0.05'te)
      m.position.y = -(box.min.y + spec.grip * h) * k - 0.04;
      if (spec.center) { m.position.x = -((box.min.x + box.max.x) / 2 + (spec.ox || 0) * h) * k; m.position.z = -((box.min.z + box.max.z) / 2 + (spec.oz || 0) * h) * k; }
    }
    g.add(m);
    done();
  }).catch((e) => { console.warn('Eşya modeli yüklenemedi:', key, e); done(); });
  return g;
}
