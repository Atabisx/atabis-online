#!/usr/bin/env python3
"""ATABİS ONLINE oyun verisi üretici.

Eşyaları, yaratıkları ve haritaları tek yerden, tutarlı sayılarla üretir.
Çalıştırma:  python3 tools/gen_data.py
Çıktı:       shared/items.json, shared/mobs.json, shared/maps.json
Denge ayarı için bu dosyadaki formülleri değiştir ve yeniden çalıştır.
"""
import json, os

ROOT = os.path.join(os.path.dirname(__file__), '..', 'shared')

# ---------------------------------------------------------------- kademeler
# (seviye, isim, renk) – her harita bir kademeye karşılık gelir
TIERS = [
    (1, 'Acemi', '#b08a5a'), (8, 'Demir', '#c9d1d9'), (15, 'Çelik', '#a9b8c9'), (22, 'Gümüş', '#e3e8ee'),
    (29, 'Kızıl', '#c0392b'), (36, 'Kum', '#d9b56a'), (43, 'Akrep', '#8e6b3a'), (50, 'Zehir', '#6fd36f'),
    (57, 'Buz', '#9fd8ff'), (64, 'Kristal', '#c8d0ff'), (71, 'Ayaz', '#bfe6ff'), (78, 'Kara', '#4a5060'),
    (85, 'Magma', '#ff5a2a'), (92, 'İblis', '#b0362b'), (99, 'Ejder', '#ffb347'), (106, 'İmparator', '#ffd700'),
]

WEAPONS = [  # (tür, ad, sınıflar, uzunluk)
    # sadece 3D modeli olan silahlar: hançer ve yay kaldırıldı, Akıncı ve Avcı da kılıç kullanır
    ('sword', 'Kılıç', ['savasci', 'sura', 'ninja', 'okcu', 'saman', 'elf'], 0.95),
    ('staff', 'Asa', ['saman'], 1.55),
]
GEAR = [  # (yuva, ad, fiyat çarpanı)
    ('armor', 'Zırh', 0.9), ('helmet', 'Miğfer', 0.6),
    ('bracelet', 'Bilezik', 0.7), ('earring', 'Küpe', 0.7), ('shield', 'Kalkan', 0.65), ('necklace', 'Kolye', 0.7),
]
# Metin2 gibi evrim: +9 olan eşya demircide bir üst kademedeki eşyaya dönüşür (Sv. 70-99 sunucusu: 9. kademeden 14.'ye)
EVOLVE_FROM, EVOLVE_TO = 9, 14


# Kullanıcının eklediği 3D modeller (client/models/items/*.glb): hangi kademede hangisi görünür
def weapon_model(wtype, i):
    # kullanıcının getirdiği silah modelleri (client/models/items/<ad>.glb)
    if wtype == 'staff':
        return {9: 'zumrut_asa', 10: 'kok_asa', 11: 'ayaz_asa', 12: 'maymun_asa', 13: 'magma_asa', 14: 'ejderbuz_asa'}.get(i, 'kraliyet_asasi')
    if wtype != 'sword':
        return None
    # 9-14: Sv. 70-99 evrim zinciri, her basamak farklı ve daha gösterişli (Ayaz -> Magma -> Ejderarması)
    return {0: 'sade_kilic', 1: 'kivrik_kilic', 2: 'katana', 3: 'runik_kilic', 4: 'lav_kilic', 5: 'lav_kilic',
            6: 'gumus_kilic', 7: 'mor_kilic', 8: 'kanatli_kilic', 9: 'kristal_kilic',
            10: 'ayaz_kilic', 11: 'kizil_kilic', 12: 'magma_kilic', 13: 'alev_kilic', 14: 'ejder_cekic'}.get(i, 'buz_balta')


def helmet_model(i):
    # kullanıcının getirdiği 9 miğfer (deri -> demir -> gümüş -> altın -> kara boynuzlu); 10-11. kademede baykuş maskesi
    if i in (10, 11): return 'maske'
    return 'migfer' + str({0: 2, 1: 2, 2: 1, 3: 1, 4: 3, 5: 3, 6: 4, 7: 4, 8: 5, 9: 5, 10: 6, 11: 6, 12: 7, 13: 8, 14: 8}.get(i, 9))


def shield_model(i):
    # kullanıcının getirdiği 9 runik kalkan (tahta -> demir -> gümüş -> altın -> kara)
    # kalkan1-9 hepsi kullanılır: zincir kademeleri (9-14) birbirinden farklı görünür
    return 'kalkan' + str({0: 1, 1: 1, 2: 2, 3: 2, 4: 3, 5: 3, 6: 5, 7: 7, 8: 9, 9: 1, 10: 2, 11: 3, 12: 4, 13: 6, 14: 8}.get(i, 7))


def bracelet_model(i):
    # kullanıcının getirdiği bilezikler: kırmızı boncuklu -> boho zincir -> altın yılan
    return 'kirmizi_bilezik' if i <= 4 or i in (9, 10) else 'boho_bilezik' if i <= 8 or i == 11 else 'kartal_bilezik' if i == 12 else 'yilan_halka' if i == 14 else 'yilan_bilezik'


def earring_model(i):
    # küpe dönüşümü: Demir -> Buz -> Zehir -> Gümüş
    if i >= 9: return {9: 'kupe_halka', 10: 'damla_kupe', 11: 'gunes_kupe', 12: 'boho_kupe', 13: 'kupe_mavi', 14: 'kupe_mavi'}[min(i, 14)]
    return ['damla_kupe', 'kupe_halka', 'gunes_kupe', 'kupe_mavi'][min(i // 4, 3)]


def necklace_model(i):
    # kolye dönüşümü: İblis -> Demir -> Akrep -> Buz
    if i >= 9: return {9: 'kolye_inci', 10: 'kolye_kurt', 11: 'kolye_kum', 12: 'kolye_damla', 13: 'kolye_yakut', 14: 'kolye_safir'}[min(i, 14)]
    return ['kolye_kurt', 'kolye_inci', 'kolye_kum', 'kolye_damla'][min(i // 4, 3)]



# Sv. 70-99 evrim zinciri: her basamakta başka bir tam zırh (karakterin üstünde giyili görünür)
EVO_ARMORS = {9: 'zirh_paladin', 10: 'zirh_altin_paladin', 11: 'zirh_yildiz', 12: 'zirh_auric', 13: 'zirh_agir_plaka', 14: 'zirh_ejderplaka'}


def armor_model(i):
    return ['zirh_simsek', 'zirh_simsek', 'zirh_alev', 'zirh_ejderplaka', 'zirh_samuray'][min(i // 3, 4)]   # erkek görünüşü; kadınınki ZIRH_KADIN


# 9.415: zırhın görünüşü giyenin cinsiyetine göre (classes.json 'kadin'): 'model' erkek, 'modelK' kadın. Göğüs bölümü olan modeller kadınlarındır. Eşya ve güç aynıdır.
ZIRH_KADIN = {'zirh_hacli': 'zirh_nobetci', 'zirh_simsek': 'zirh_fang', 'zirh_alev': 'zirh_kizilhac', 'zirh_ejderplaka': 'zirh_yildiz', 'zirh_samuray': 'zirh_kanli', 'zirh_kemik': 'zirh_fang', 'zirh_obsidyen': 'zirh_dikenli', 'zirh_karasovalye': 'zirh_ikiz', 'zirh_tutulma': 'zirh_isis', 'zirh_kizilbosluk': 'zirh_valkur', 'zirh_dikengolge': 'zirh_dikenli', 'zirh_lanetli': 'zirh_kanli', 'zirh_buz': 'zirh_yildiz', 'zirh_ucurum': 'zirh_ucurumkanat', 'zirh_kozmik': 'zirh_isis',
              'zirh_paladin': 'zirh_yildiz', 'zirh_altin_pul': 'zirh_kanli', 'zirh_agir_plaka': 'zirh_kizilhac', 'zirh_auric': 'zirh_kanli', 'zirh_altin_paladin': 'zirh_kizilhac', 'zirh_azur': 'zirh_yildiz', 'zirh_lav': 'zirh_kizil_pul', 'zirh_buyucu': 'zirh_fang', 'zirh_ejderderi': 'zirh_fang'}
ZIRH_ERKEK = {'zirh_kizil_pul': 'zirh_lav', 'zirh_yildiz': 'zirh_azur', 'zirh_fang': 'zirh_simsek', 'zirh_nobetci': 'zirh_hacli', 'zirh_kizilhac': 'zirh_alev', 'zirh_kanli': 'zirh_samuray', 'zirh_gece': 'zirh_hacli', 'zirh_ikiz': 'zirh_karasovalye', 'zirh_dikenli': 'zirh_obsidyen'}
# 9.418: zırh dönüşüm zinciri: (eşya ve erkek modeli, kadın modeli, seviye, savunma, can)
ZIRH_ZINCIR = [('zirh_dikengolge', 'zirh_fang', 70, 170, 760),
               ('zirh_lanetli', 'zirh_fang', 76, 182, 800),
               ('zirh_buyucu', 'zirh_kizilhac', 80, 192, 830),
               ('zirh_buz', 'zirh_kizilhac', 84, 196, 840),
               ('zirh_simsek', 'zirh_ucurumkanat', 85, 200, 860),
               ('zirh_ucurum', 'zirh_ucurumkanat', 88, 212, 890),
               ('zirh_azur', 'zirh_valkur', 90, 217, 900),
               ('zirh_kizilbosluk', 'zirh_valkur', 92, 224, 920),
               ('zirh_alev', 'zirh_isis', 93, 229, 935),
               ('zirh_tutulma', 'zirh_isis', 94, 235, 950),
               ('zirh_lav', 'zirh_dikenli', 95, 241, 965),
               ('zirh_obsidyen', 'zirh_dikenli', 96, 247, 980),
               ('zirh_samuray', 'zirh_kanli', 97, 254, 1000),
               ('zirh_kozmik', 'zirh_kanli', 98, 264, 1030),
               ('zirh_karasovalye', 'zirh_ikiz', 99, 290, 1100)]


def price(i, factor):
    return int(round(50 * (i + 1) ** 2.2 * factor / 10.0)) * 10


# ruh taşları: anahtar, ad, takıldığı yer, etkilediği değer, +0..+4 değerleri, renk, açıklama
STONES = [
    ('kirma', 'Kırma Taşı', 'weapon', 'crit', [1, 2, 3, 4, 5], '#ff6a5a', 'Kritik vuruş şansı +%{v}.'),
    ('delme', 'Delme Taşı', 'weapon', 'pierce', [1, 2, 3, 4, 5], '#f2c94c', '%{v} şansla savunmayı deler.'),
    ('guc', 'Güç Taşı', 'weapon', 'atk', [6, 12, 20, 30, 42], '#e67e22', 'Saldırı gücü +{v}.'),
    ('ceviklik', 'Çeviklik Taşı', 'weapon', 'atkspeed', [2, 4, 6, 8, 10], '#16a085', 'Saldırı hızı +%{v}.'),
    ('avci', 'Canavar Taşı', 'weapon', 'monster', [2, 4, 6, 8, 10], '#8d6e63', 'Canavarlara karşı güç +%{v}.'),
    ('savasci', 'Şövalye Taşı', 'weapon', 'vs_savasci', [2, 4, 6, 8, 10], '#c0392b', 'Şövalyelere karşı güç +%{v}.'),
    ('ninja', 'Suikastçı Taşı', 'weapon', 'vs_ninja', [2, 4, 6, 8, 10], '#5a5f73', 'Suikastçılara karşı güç +%{v}.'),
    ('sura', 'Lanetli Taşı', 'weapon', 'vs_sura', [2, 4, 6, 8, 10], '#8e44ad', 'Lanetlilere karşı güç +%{v}.'),
    ('saman', 'Büyücü Taşı', 'weapon', 'vs_saman', [2, 4, 6, 8, 10], '#27ae60', 'Büyücülere karşı güç +%{v}.'),
    ('okcu', 'Fatih Taşı', 'weapon', 'vs_okcu', [2, 4, 6, 8, 10], '#b8860b', 'Fatihlere karşı güç +%{v}.'),
    ('hayat', 'Yaşam Taşı', 'armor', 'hp', [80, 150, 250, 350, 500], '#e74c3c', 'Maks. Can +{v}.'),
    ('savunma', 'Savunma Taşı', 'armor', 'def', [8, 15, 22, 30, 40], '#7f8c8d', 'Savunma +{v}.'),
    ('hiz', 'Hız Taşı', 'armor', 'movespeed', [2, 4, 6, 8, 10], '#3498db', 'Hareket hızı +%{v}.'),
    ('kacinma', 'Kaçınma Taşı', 'armor', 'dodge', [1, 2, 3, 4, 5], '#1abc9c', '%{v} şansla saldırıdan kaçar.'),
    ('buyu', 'Büyü Taşı', 'armor', 'mp', [50, 100, 150, 200, 300], '#2f7fd0', 'Maks. Mana +{v}.'),
]

# ruh taşı modelleri: kullanıcının kristalleri ve renk çeşitleri (tools/gemtint.py)
STONE_MODELS = {'kirma': 'ruh_elmas_pembe', 'delme': 'ruh_elmas_altin', 'guc': 'ruh_cehennem_gunes', 'ceviklik': 'ruh_buzul', 'avci': 'ruh_bosluk_kehribar', 'savasci': 'ruh_elmas_yakut', 'ninja': 'ruh_bosluk_gece',
                'sura': 'ruh_bosluk', 'saman': 'ruh_azur_orman', 'okcu': 'ruh_altin_prizma', 'hayat': 'ruh_cehennem', 'savunma': 'ruh_kale', 'hiz': 'ruh_azur', 'kacinma': 'ruh_yasam', 'buyu': 'ruh_mavi_prizma'}

def build_items():
    items = {}
    for i, (lv, tname, color) in enumerate(TIERS):
        for legendary in (False, True):
            m = 1.35 if legendary else 1.0
            pre = 'Efsanevi ' if legendary else ''
            suf = '_L' if legendary else ''
            rarity = 2 if legendary else (1 if i >= 11 else 0)
            for wtype, wname, classes, length in WEAPONS:
                if wtype == 'sword' and i >= 10:
                    wname = {10: 'Kılıç', 11: 'Büyük Kılıç', 12: 'Kılıç', 13: 'Büyük Kılıç', 14: 'Savaş Çekici'}.get(i, 'Balta')          # üst kademelerde savaşçı ve sura balta taşır
                items[f'{wtype}{i}{suf}'] = {
                    'name': f'{pre}{tname} {wname}', 'slot': 'weapon', 'type': wtype, 'classes': classes,
                    'lv': lv, 'tier': i, 'atk': round((6 + 9 * i + 0.6 * i * i) * m), 'rarity': rarity,
                    'color': color, 'len': length, 'glow': legendary or i >= 10,
                    'price': 0 if legendary else price(i, 1.0),
                }
                if weapon_model(wtype, i):
                    items[f'{wtype}{i}{suf}']['model'] = weapon_model(wtype, i)
            for slot, gname, factor in GEAR:
                it = {'name': f'{pre}{tname} {gname}', 'slot': slot, 'lv': lv, 'tier': i, 'rarity': rarity,
                      'color': color, 'price': 0 if legendary else price(i, factor)}
                if slot == 'armor':
                    it['def'] = round((3 + 6 * i + 0.4 * i * i) * m)
                    it['plate'] = color
                    if i >= 4:
                        it['trim'] = '#e8b54a' if not legendary else '#fff1b8'
                    if armor_model(i):
                        it['model'] = armor_model(i)
                if slot == 'helmet':
                    it['model'] = helmet_model(i)
                    it['def'] = round((3 + 6 * i + 0.4 * i * i) * 0.6 * m)
                elif slot == 'shield':
                    it['model'] = shield_model(i)
                    it['def'] = round((3 + 6 * i + 0.4 * i * i) * 0.5 * m)
                    it['hp'] = round((15 + 12 * i) * m)
                elif slot == 'shoes':
                    it['def'] = round((3 + 6 * i + 0.4 * i * i) * 0.4 * m)
                elif slot == 'bracelet':
                    it['model'] = bracelet_model(i)
                    it['atk'] = round((2 + 3 * i) * m)
                    it['hp'] = round((20 + 15 * i) * m)
                elif slot == 'earring':
                    it['model'] = earring_model(i)
                    it['hp'] = round((30 + 25 * i) * m)
                    it['def'] = round((1 + 1.5 * i) * m)
                elif slot == 'necklace':
                    # kolye: can ve mana (Metin2 gibi)
                    it['model'] = necklace_model(i)
                    it['hp'] = round((40 + 30 * i) * m)
                    it['mp'] = round((25 + 18 * i) * m)
                items[f'{slot}{i}{suf}'] = it

    # iksirler (üst üste biner)
    potions = [('p_hp1', 'Küçük Kırmızı İksir', 120, 15, 1), ('p_hp2', 'Kırmızı İksir', 400, 45, 15),
               ('p_hp3', 'Büyük Kırmızı İksir', 1200, 120, 40), ('p_hp4', 'Dev Kırmızı İksir', 3500, 300, 75)]
    for key, name, heal, cost, lv in potions:
        items[key] = {'name': name, 'slot': 'potion', 'heal': heal, 'lv': lv, 'price': cost,
                      'rarity': 0, 'color': '#e5533d', 'stack': 200}
    mana = [('p_mp1', 'Küçük Mavi İksir', 80, 15, 1), ('p_mp2', 'Mavi İksir', 250, 45, 15),
            ('p_mp3', 'Büyük Mavi İksir', 700, 120, 40), ('p_mp4', 'Dev Mavi İksir', 2000, 300, 75)]
    for key, name, mp, cost, lv in mana:
        items[key] = {'name': name, 'slot': 'potion', 'mana': mp, 'lv': lv, 'price': cost,
                      'rarity': 0, 'color': '#3d7fc4', 'stack': 200}
    # süreli güçlendirme iksirleri (5 dakika)
    items['p_green'] = {'name': 'Yeşil İksir', 'slot': 'potion', 'buff': {'stat': 'atk', 'value': 120, 'dur': 300},
                        'desc': '5 dakika saldırı gücü +120. Metin taşlarından düşer.', 'lv': 1, 'price': 150, 'rarity': 1, 'color': '#4fbf5a', 'stack': 200}
    items['p_speed'] = {'name': 'Hız İksiri', 'slot': 'potion', 'buff': {'stat': 'movespeed', 'value': 25, 'dur': 300},
                        'desc': '5 dakika hareket hızı +%25', 'lv': 1, 'price': 150, 'rarity': 1, 'color': '#f2c94c', 'stack': 200}

    # efsun nesnesi: sadece metin taşlarından düşer
    items['efsun'] = {'name': 'Efsun Nesnesi', 'slot': 'use', 'desc': 'Bir ekipmana rastgele bir efsun ekler (en fazla 5).',
                      'lv': 1, 'price': 0, 'rarity': 2, 'color': '#c86bff', 'stack': 200, 'model': 'efsun_nesnesi'}
    # efsun değiştirme: sadece boss'lardan düşer
    items['efsun_degis'] = {'name': 'Efsun Değiştirme Nesnesi', 'slot': 'use',
                            'desc': 'Efsunlu bir ekipmanın tüm efsunlarını yeniden belirler (efsun sayısı aynı kalır).',
                            'lv': 1, 'price': 0, 'rarity': 2, 'color': '#4fd1c5', 'stack': 200, 'model': 'efsun_degis_kagit'}
    # balıkçılık
    # kazma: herkes girişte alır; Taş Ocağı'nda elde görünür, saldırı düğmesiyle taşlara vurulur
    items['kazma'] = {'name': 'Kazma', 'slot': 'use', 'type': 'pickaxe', 'desc': "Taş Ocağı'nda taş kırmak için. Her girişte yoksa yeniden verilir; Taş Ocağı'nda saldırı düğmesiyle taşlara vurursun.", 'lv': 1, 'price': 0, 'rarity': 1, 'color': '#9aa0a6', 'len': 0.9}
    items['olta'] = {'name': 'Olta', 'slot': 'use', 'desc': 'Gümüş Göl kıyısında balık tutmak için.', 'lv': 30, 'price': 0, 'rarity': 1, 'color': '#8a6440'}
    items['yem'] = {'name': 'Solucan Yem', 'slot': 'use', 'desc': 'Her atışta bir yem harcanır.', 'lv': 1, 'price': 8, 'rarity': 0, 'color': '#b0726a', 'stack': 200}
    fish = [('b_hamsi', 'Hamsi', 20), ('b_sazan', 'Sazan', 45), ('b_alabalik', 'Alabalık', 90), ('b_levrek', 'Levrek', 160),
            ('b_yayin', 'Yayın Balığı', 600), ('b_cizme', 'Eski Çizme', 2)]
    for key, name, value in fish:
        items[key] = {'name': name, 'slot': 'fish', 'lv': 1, 'price': value * 4, 'rarity': 1 if value >= 600 else 0,
                      'color': {'b_hamsi': '#4f8fb8', 'b_sazan': '#c9a24a', 'b_alabalik': '#c98a9a', 'b_levrek': '#8a9aa6',
                                'b_yayin': '#4a4e44'}.get(key, '#6b4a2e'), 'stack': 200}
        if key != 'b_cizme':
            items[key]['fish'] = key[2:]       # 3D görünüş türü (her balık farklı)
            items[key]['open'] = {'b_hamsi': 1, 'b_sazan': 2, 'b_alabalik': 3, 'b_levrek': 4, 'b_yayin': 6}[key]
            items[key]['desc'] = 'Aç: içinden efsun nesneleri, yaprak, iksir, %5 inci, biraz yang ve şanslıysan Pet Yumurtası ya da otomatik iksir çıkar. İstersen balıkçıya sat.'
    # süreli eşyalar: kullanınca süre başlar (çevrimdışıyken de işler), üst üste kullanılırsa süre uzar
    for kind, nm, color in [('hp', 'Kırmızı', '#e0453a'), ('mp', 'Mavi', '#3d8fe0')]:
        for suf, label, sec in [('24s', '24 saat', 86400), ('48s', '48 saat', 2 * 86400), ('30g', '1 ay', 30 * 86400)]:
            items[f'oto_{kind}_{suf}'] = {'name': f'Otomatik {nm} İksir ({label})', 'slot': 'use', 'timed': {'kind': 'auto' + kind, 'sec': sec},
                'desc': f'Kullanınca {label} boyunca {"canın %70" if kind == "hp" else "manan %50"}\'in altına düşünce kendiliğinden {"can" if kind == "hp" else "mana"} doldurur. Metin taşlarından düşer, Nesne Market de satılır.',
                'lv': 1, 'price': 0, 'rarity': 2 if suf == '30g' else 1, 'color': color, 'stack': 20, 'model': 'iksir_mucevher_kalp' if kind == 'hp' else 'iksir_mana'}
    for suf, label, sec in [('1g', '1 gün', 86400), ('7g', '7 gün', 7 * 86400), ('30g', '30 gün', 30 * 86400)]:
        items[f'exp_yuzuk_{suf}'] = {'name': f'Tecrübe Yüzüğü ({label})', 'slot': 'use', 'timed': {'kind': 'expring', 'sec': sec},
            'desc': f'Kullanınca {label} boyunca canavarlardan %25 fazla tecrübe kazanırsın. Nesne Market\'te satılır.',
            'lv': 1, 'price': 0, 'rarity': 2, 'color': '#ffd23f', 'stack': 20}
    for suf, label, sec in [('1g', '1 gün', 86400), ('7g', '7 gün', 7 * 86400), ('30g', '30 gün', 30 * 86400)]:
        items[f'sans_eldiven_{suf}'] = {'name': f'Şans Eldiveni ({label})', 'slot': 'use', 'timed': {'kind': 'dropglove', 'sec': sec}, 'glove': True,
            'desc': f"Kullanınca {label} boyunca canavarlardan ve boss'lardan eşya düşme şansın %30 artar. Yalnız Nesne Market'te satılır.",
            'lv': 1, 'price': 0, 'rarity': 3, 'color': '#ffcf5a', 'stack': 20}
    items['pet_persomen'] = {'name': 'Pet Geliştirme Perşömeni', 'slot': 'use', 'desc': 'Kuşandığın evcil hayvan 1 seviye atlar (en çok Sv. 30). Metin Avcısı görevinin ödülü.', 'lv': 1, 'price': 0, 'rarity': 2, 'color': '#7fe0b0', 'stack': 50}
    items['pet_yumurta'] = {'name': 'Pet Yumurtası', 'slot': 'use', 'desc': 'Aç: yumurtadan rastgele bir evcil hayvan çıkar; niteliği Sıradan, Güçlü ya da Mükemmel olabilir. Boss, metin taşı ve balık tutarken düşer.', 'lv': 1, 'price': 0, 'rarity': 1, 'color': '#f2e7c9', 'stack': 50, 'model': 'yumurta_pet'}
    items['kanat_tuyu'] = {'name': 'Kanat Tüyü', 'slot': 'material', 'desc': 'Kanatları evrimleştirmek için gerekir. Boss ve metin taşlarından düşer.', 'lv': 1, 'price': 0, 'rarity': 2, 'color': '#ffe9a8', 'stack': 200}
    # ---------- meslekler: simya, zanaat ----------
    for key, name, color in [('cevher_bakir', 'Bakır Cevheri', '#c97b4a'), ('cevher_demir', 'Demir Cevheri', '#9aa3ab'), ('cevher_gumus', 'Gümüş Cevheri', '#e3e8ee'),
                             ('cevher_altin', 'Altın Cevheri', '#ffd23f'), ('cevher_mithril', 'Mithril Cevheri', '#7fe3ff')]:
        items[key] = {'name': name, 'slot': 'material', 'desc': 'Yaratıklardan ve boss\'lardan düşer. Zanaat pencerelerinde ve ruh taşı yükseltmede kullanılır.', 'lv': 1, 'price': 0, 'rarity': 1, 'color': color, 'stack': 200}
    items['tas_cilasi'] = {'name': 'Taş Cilası', 'slot': 'material', 'desc': 'Ruh taşlarını bir üst dereceye çıkarırken demirci bunu kullanır. Metin taşlarından düşer, köy dükkânında da satılır.', 'lv': 1, 'price': 120000, 'rarity': 3, 'color': '#7fe3ff', 'stack': 200, 'model': 'cicek_tasi'}
    for key, name, color in [('ot_sifa', 'Şifa Otu', '#6fe06f'), ('ot_guc', 'Güç Otu', '#ff7a5a'), ('ot_ruh', 'Ruh Çiçeği', '#b98aff')]:
        items[key] = {'name': name, 'slot': 'material', 'desc': 'Yaratıklardan düşer. Simya için kullanılır.', 'lv': 1, 'price': 0, 'rarity': 1, 'color': color, 'stack': 200}
    for key, name, stat, val, color in [('el_guc', 'Güç İksiri', 'atk', 250, '#ff6a4a'), ('el_savun', 'Taş Deri İksiri', 'def', 180, '#9aa3ab'),
                                       ('el_can', 'Can İksiri', 'hp', 1800, '#6fe06f'), ('el_hiz', 'Rüzgar İksiri', 'movespeed', 35, '#9fd8ff')]:
        items[key] = {'name': name, 'slot': 'potion', 'buff': {'stat': stat, 'value': val, 'dur': 1800}, 'desc': 'Simyacı iksiri: 30 dakika boyunca etki eder.', 'lv': 1, 'price': 0, 'rarity': 2, 'color': color, 'stack': 50}
    # iksir şişeleri: kullanıcının 8 simya şişesi (tools/bottles.py)
    for k, m in [(f'p_hp{i}', 'kalp') for i in range(1, 5)] + [(f'p_mp{i}', 'mana') for i in range(1, 5)] + [('p_green', 'yesil_kristal'), ('p_speed', 'hiz'), ('el_guc', 'mor'), ('el_savun', 'tasderi'), ('el_can', 'can'), ('el_hiz', 'ruzgar')]:
        items[k]['model'] = 'iksir_' + m
    # simya otları: her güçlendirme iksirinin kendi otu var (kırmızı/mavi iksirin yok); metin taşlarından ve dünya boss'undan düşer
    for key, name, herb, color, pot in [('ot_zumrut', 'Zümrüt Dikeni', 'zumrut', '#4fd86a', 'p_green'), ('ot_altin', 'Altın Çiçek', 'altin', '#f2c94c', 'p_speed'),
                                        ('ot_alev', 'Alev Kökü', 'alev', '#ff6a3a', 'el_guc'), ('ot_kaya', 'Kaya Mantarı', 'kaya', '#8d8a82', 'el_savun'),
                                        ('ot_kan', 'Kan Gülü', 'kan', '#d6283a', 'el_can'), ('ot_bulut', 'Bulut Otu', 'bulut', '#9fd8ff', 'el_hiz')]:
        items[key] = {'name': name, 'slot': 'material', 'herb': herb, 'potion': pot, 'desc': f"Simyacı'ya götür: her ot %20 şansla 20 adet {{POT}} olur. Metin taşlarından ve dünya boss'undan düşer.", 'lv': 1, 'price': 0, 'rarity': 2, 'color': color, 'stack': 200}
    for k in [x for x in items if x.startswith('ot_') and items[x].get('potion')]:
        items[k]['desc'] = items[k]['desc'].replace('{POT}', items[items[k]['potion']]['name'])
    items['sandik_kanat'] = {'name': 'Kanat Sandığı', 'slot': 'use', 'chestKind': 'kanat', 'desc': "Aç: içinden rastgele bir kanat çıkar. Yalnız etkinliklerden %10 düşer, Nesne Market'te satılır.", 'lv': 1, 'price': 0, 'rarity': 4, 'color': '#ffd36b', 'stack': 50}
    # üç hazine sandığı: aç, içinden iksir, inci, ot, kanat tüyü ve simya otu çıkar
    for key, name, kind, color, rar, d in [('sandik_orman', 'Orman Hazinesi Sandığı', 'orman', '#6b4423', 2, 'Meşe ve yosundan yapılmış eski bir sandık.'),
                                           ('sandik_ay', 'Ay Işığı Sandığı', 'ay', '#9fc0ff', 3, 'Gümüş ve gece taşından, ay ışığıyla parlayan sandık.'),
                                           ('sandik_ejder', 'Ejder Ateşi Sandığı', 'ejder', '#b0281f', 4, 'Ejder boynuzlu, kızıl gözlü, altın dişli sandık.')]:
        items[key] = {'name': name, 'slot': 'use', 'chestKind': kind, 'desc': d + ' Aç: kırmızı ve mavi iksir (%90), inci, ot, kanat tüyü ve simya otu (her biri %20). Yalnız etkinliklerden düşer, Nesne Market de satılır.', 'lv': 1, 'price': 0, 'rarity': rar, 'color': color, 'stack': 50}
    items['istiridye'] = {'name': 'İstiridye', 'slot': 'use', 'model': 'istiridye', 'desc': 'Aç: içinden nadiren inci çıkar.', 'lv': 1, 'price': 40, 'rarity': 1, 'color': '#c8c0b0', 'stack': 200}
    for key, name, value, color in [('inci_beyaz', 'Beyaz İnci', 3000, '#f4f1e8'), ('inci_mavi', 'Mavi İnci', 9000, '#7fb3ff'), ('inci_kirmizi', 'Kırmızı İnci', 30000, '#ff6a5a')]:
        items[key] = {'name': name, 'slot': 'gem', 'model': 'inci', 'lv': 1, 'price': value * 4, 'rarity': 2, 'color': color, 'stack': 200,
                      'desc': 'Balıklardan (%25) ve istiridyeden çıkar. 5 tanesi demircide +9 evrimi için gerekir. ' + {
                          'inci_beyaz': '5 Beyaz İnci → 1 Mavi İnci dönüştürülebilir.', 'inci_mavi': '5 Mavi İnci → 1 Kırmızı İnci dönüştürülebilir.',
                          'inci_kirmizi': '5 Kırmızı İnci → 3 Kutsama Kağıdı ve 2 Efsun Değiştirme dönüştürülebilir.'}[key]}
    # değerli taşlar: tek modelin renklendirilmiş hâlleri; balıklardan nadiren çıkar, satılır
    for key, name, value, color in [('tas_yakut', 'Yakut', 20000, '#e0243c'), ('tas_safir', 'Safir', 20000, '#2a6bff'),
                                     ('tas_zumrut', 'Zümrüt', 20000, '#22c55e'), ('tas_ametist', 'Ametist', 20000, '#a55bff')]:
        GEM = {'yakut': ('necklace', 'Kolye', 'crit', 4, 'pierce', 4, 'Kritik vuruş şansı +%4 ve delici vuruş +%4.'),
               'safir': ('earring', 'Küpe', 'mp', 300, 'mpsteal', 4, 'Maks. Mana +300 ve hasardan mana çalma +%4.'),
               'zumrut': ('bracelet', 'Bilezik', 'hp', 400, 'hpregen', 8, 'Maks. Can +400 ve can yenileme +%8.'),
               'ametist': ('helmet', 'Miğfer', 'exp', 4, 'def', 20, 'Tecrübe bonusu +%4 ve savunma +20.')}[key[4:]]
        items[key] = {'name': name, 'slot': 'gem', 'model': 'mucevher_' + key[4:], 'lv': 1, 'price': value * 4, 'rarity': 3, 'color': color, 'stack': 200,
                      'stone': {'type': key[4:], 'for': GEM[0], 'stat': GEM[2], 'value': GEM[3], 'stat2': GEM[4], 'value2': GEM[5], 'grade': 0, 'fixed': True},
                      'desc': 'Nadir değerli taş. ' + GEM[1] + ' yuvasına takılır: ' + GEM[6] + ' Balıklardan (%5) çıkar; tüccara da satılır.'}
    # at
    # Işınlanma Yüzüğü: her yerden ışınlanma penceresi; kullanınca bitmez, pahalı
    items['isin_yuzugu'] = {'name': 'Işınlanma Yüzüğü', 'slot': 'use', 'desc': 'Her yerden ışınlanma penceresini açar. Kullanınca bitmez.',
                            'lv': 1, 'price': 2500000, 'rarity': 3, 'color': '#4fd1c5'}
    items['at_muhru'] = {'name': 'At Mührü', 'slot': 'use', 'desc': 'Kullanınca atına biner ya da iner. Atlıyken %60 daha hızlısın.',
                         'lv': 25, 'price': 0, 'rarity': 2, 'color': '#c9a35a'}
    items['mamut_muhru'] = {'name': 'Yünlü Mamut Mührü', 'slot': 'use', 'desc': 'Kullanınca dev yünlü mamuta biner ya da iner. Mamutun üstünde saldırabilir ve beceri kullanabilirsin; at kadar hızlıdır. Mastodont ve Dev Yünlü Mamut boss\'larından düşer.', 'lv': 40, 'price': 0, 'rarity': 3, 'color': '#b8a58a'}
    items['raptor_muhru'] = {'name': 'Avcı Raptor Mührü', 'slot': 'use', 'desc': 'Kullanınca çevik Avcı Raptora biner ya da iner. Üstünde saldırabilir ve beceri kullanabilirsin; at kadar hızlıdır. Kadim Boss Vadisi bosslarından düşer.', 'lv': 40, 'price': 0, 'rarity': 4, 'color': '#e0802f'}
    items['ejder_muhru'] = {'name': 'Sakura Ejderi Mührü', 'slot': 'use', 'desc': 'Kullanınca Sakura Ejderine biner ya da iner; havada süzülürsün. Üstünde saldırabilir ve beceri kullanabilirsin. Boss Vadisi\'ndeki Ayaz Muhafızı\'ndan düşer.', 'lv': 60, 'price': 0, 'rarity': 5, 'color': '#ff8ac8'}
    items['leviathan_muhru'] = {'name': 'Leviathan Mührü', 'slot': 'use', 'desc': 'Kullanınca dev su ejderi Leviathan\'a biner ya da iner; havada süzülürsün. Üstünde saldırabilir ve beceri kullanabilirsin. Valak\'tan nadiren düşer.', 'lv': 60, 'price': 0, 'rarity': 6, 'color': '#3a7fd8'}
    items['seething_muhru'] = {'name': 'Kızgın Rüzgâr Mührü', 'slot': 'use', 'desc': 'Kullanınca Kızgın Rüzgâr kartalına biner ya da iner; havada süzülürsün. Üstünde saldırabilir ve beceri kullanabilirsin. Valak Vadisi bosslarından nadiren düşer.', 'lv': 60, 'price': 0, 'rarity': 5, 'color': '#8a2a3a'}
    items['anka_muhru'] = {'name': 'Anka Kuşu Mührü', 'slot': 'use', 'desc': 'Kullanınca Anka Kuşuna biner ya da iner; havada süzülürsün. Üstünde saldırabilir ve beceri kullanabilirsin. Boss Vadisi bosslarından nadiren düşer.', 'lv': 60, 'price': 0, 'rarity': 5, 'color': '#4fbf8a'}
    items['karkaplan_muhru'] = {'name': 'Kar Kaplanı Mührü', 'slot': 'use', 'desc': 'Kullanınca eyerli Kar Kaplanına biner ya da iner. Üstünde saldırabilir ve beceri kullanabilirsin; at kadar hızlısın. Dev Yaban Domuzu ve Ayaz Muhafızı\'ndan düşer.', 'lv': 40, 'price': 0, 'rarity': 5, 'color': '#7fb4ff'}
    items['tuylu_muhru'] = {'name': 'Tüylü Koşucu Mührü', 'slot': 'use', 'desc': 'Kullanınca tüylü koşucu kuşa biner ya da iner. Üstünde saldırabilir ve beceri kullanabilirsin; at kadar hızlısın. Ateş Akrebi ve Zümrüt Zehir Örümceği\'nden düşer.', 'lv': 40, 'price': 0, 'rarity': 5, 'color': '#2fb0e8'}
    items['kor_muhru'] = {'name': 'Kor Savaş Atı Mührü', 'slot': 'use', 'desc': 'Kullanınca Kor Savaş Atına biner ya da iner. Üstünde saldırabilir ve beceri kullanabilirsin; at kadar hızlısın, koşarken kor saçar. Boss Vadisi, Boss Vadisi 2 ve Sakura Tapınağı bosslarından düşer.', 'lv': 40, 'price': 0, 'rarity': 5, 'color': '#d8301a'}
    items['savasati_muhru'] = {'name': 'Kızıl Savaş Atı Mührü', 'slot': 'use', 'desc': 'Kullanınca Kızıl Savaş Atına biner ya da iner. Üstünde saldırabilir ve beceri kullanabilirsin; at kadar hızlısın. Boss Vadisi 2\'deki Kızıl Savaş Atı boss\'undan düşer.', 'lv': 40, 'price': 0, 'rarity': 4, 'color': '#c0461a'}
    # ---- Kış Etkinliği (Kardan Adam Avı) ödülleri: Kar Kristali ile satın alınır (server/game/kardan.js) ----
    items['sandik_yaprak'] = {'name': 'Yaprak Sandığı', 'slot': 'use', 'chestKind': 'yaprak', 'desc': 'Aç: 1-3 adet yaprak (mor, mavi ya da kırmızı) çıkar. Balıklardan düşer.', 'lv': 1, 'price': 2000, 'rarity': 2, 'color': '#5fcf6a', 'stack': 50}
    items['sandik_kis'] = {'name': 'Kış Etkinliği Sandığı', 'slot': 'use', 'chestKind': 'kis', 'desc': 'Aç: iksirler, yaprak, kanat tüyü, Kutsama, Efsun Değiştirme ve nadiren inci çıkar. Kardan Adam Avı etkinliğinden.', 'lv': 1, 'price': 0, 'rarity': 3, 'color': '#9fe0ff', 'stack': 50}
    items['kostum_noel'] = {'name': 'Noel Kostümü', 'slot': 'costume', 'lv': 1, 'price': 0, 'rarity': 3, 'color': '#c4161c', 'tint': '#c4161c', 'atk': 20, 'hp': 300,
                            'desc': 'Kırmızı Noel kıyafeti (sınıf kıyafeti kırmızıya boyanır). Kardan Adam Avı ödülü.'}
    items['wskin_buz'] = {'name': 'Buz Silah Görünümü', 'slot': 'use', 'lv': 1, 'price': 0, 'rarity': 3, 'color': '#7fd8ff',
                          'desc': 'Kullan: silahın buz kristali gibi parlar ve kar tanesi saçar. Tekrar kullan: kapanır. Kardan Adam Avı ödülü.'}
    # ---- Gökyüzünden Gelen Felaket ödülleri (server/game/meteor.js) ----
    items['sandik_meteor'] = {'name': 'Meteor Sandığı', 'slot': 'use', 'chestKind': 'meteor', 'desc': 'Aç: Kızıl Meteor Taşı, Kanat Tüyü, Efsun Değiştirme, Kutsama Kağıdı ve nadiren Meteor kostümü çıkar. Gökyüzünden Gelen Felaket etkinliğinden.', 'lv': 1, 'price': 0, 'rarity': 4, 'color': '#ff5a1f', 'stack': 50}
    items['meteor_tasi'] = {'name': 'Kızıl Meteor Taşı', 'slot': 'material', 'desc': 'İçinde lav gibi parlayan göktaşı parçası. Meteor yaratıklarından ve Meteor Lord\'dan düşer.', 'lv': 1, 'price': 0, 'rarity': 4, 'color': '#ff4a1a', 'stack': 200}
    items['kostum_meteor'] = {'name': 'Meteor Zırhı Kostümü', 'slot': 'costume', 'lv': 1, 'price': 0, 'rarity': 5, 'color': '#d83a12', 'tint': '#d83a12', 'atk': 40, 'hp': 600,
                              'desc': 'Kızıl lav çatlaklı siyah taş görünümü (sınıf kıyafeti koyu kızıla boyanır). Meteor Lord\'dan nadiren düşer.'}
    items['kostum_magma'] = {'name': 'Magma Kostümü', 'slot': 'costume', 'lv': 1, 'price': 0, 'rarity': 5, 'color': '#ff8a1f', 'tint': '#ff8a1f', 'atk': 30, 'hp': 700,
                             'desc': 'Turuncu magma parıltılı kıyafet. Meteor Sandığından çok nadir çıkar.'}
    items['kar_muhru'] = {'name': 'Kar Bulutu Mührü', 'slot': 'use', 'lv': 1, 'price': 0, 'rarity': 3, 'color': '#d8f1ff',
                          'desc': 'Kullanınca altında kar yağdıran bir bulut belirir; üstünde süzülür, saldırabilirsin. Kardan Adam Avı ödülü.'}
    items['kanat_buz'] = {'name': 'Buz Kanadı', 'slot': 'wings', 'lv': 70, 'price': 5000000, 'rarity': 3, 'color': '#cfeeff',
                          'wing': {'kind': 'model', 'color': '#cfeeff', 'glow': '#7fd8ff', 'model': 'kanat_beyaz_melek', 'scale': 1.3},
                          'atk': 30, 'hp': 380, 'mp': 220, 'def': 12, 'desc': 'Buz gibi parlayan kanat. Kardan Adam Avı ödülü.'}
    items['bulut_muhru'] = {'name': 'Bulut Mührü', 'slot': 'use', 'desc': 'Kullanınca ayağının altında bir bulut belirir; bulutun üstünde süzülürsün. Bulutun üstünde saldırabilir ve beceri kullanabilirsin; at kadar hızlısın.',
                            'lv': 1, 'price': 0, 'rarity': 3, 'color': '#cfe6ff'}
    items['savas_muhru'] = {'name': 'Savaş Kaplanı Mührü', 'slot': 'use', 'desc': 'Kullanınca zırhlı savaş kaplanına biner ya da iner. Kaplanın üstünde saldırabilirsin; kaplan %76 daha hızlıdır.', 'lv': 50, 'price': 0, 'rarity': 2, 'color': '#e8b54a'}

    # ruh taşları (Metin2 gibi): metin taşlarından düşer, silah/zırh yuvalarına takılır, demircide +4'e kadar yükselir
    for key, name, target, stat, vals, color, desc in STONES:
        for g in range(5):
            items[f'tas_{key}_{g}'] = {'name': f'{name} +{g}', 'slot': 'stone', 'stone': {'type': key, 'for': target, 'stat': stat, 'value': vals[g], 'grade': g},
                                       'desc': desc.format(v=vals[g]) + (' Silaha takılır.' if target == 'weapon' else ' Zırha takılır.'),
                                       'lv': 1, 'price': 2000 * (g + 1) ** 2, 'rarity': 1 if g < 2 else 2, 'color': color, 'stack': 200,
                                       'model': STONE_MODELS[key]}
    # demirci yaprakları: 30. seviye ve üstü eşyaları +6'dan sonra yükseltmek için (metin taşlarından düşer)
    # görünüş eşyaları: kanat (az stat), kostüm (sadece görünüş, rengi boyar), evcil hayvan (tecrübe bonusu, peşinden gelir)
    # kanatlar: yalnız kullanıcının getirdiği modeller (client/models/wings/*.glb)
    WINGS = [
             ('kanat_kugu', 'Kuğu Kanadı', 'model', '#f4f1ea', '#fff8e0', 30, 600000, 1, {'hp': 220, 'def': 7}),
             ('kanat_isik', 'Işık Kanadı', 'model', '#fff6d8', '#ffd27a', 55, 0, 2, {'atk': 22, 'hp': 300, 'mp': 200}),
             ('kanat_ibris', 'Yanardöner Kanat', 'model', '#e8f4ff', '#b8e6ff', 65, 0, 2, {'atk': 28, 'hp': 340, 'mp': 250, 'def': 10}),
             ('kanat_karanlik', 'Düşmüş Melek Kanadı', 'model', '#2a2a30', '#c0183e', 80, 0, 2, {'atk': 38, 'hp': 420, 'def': 16}),
             ('kanat_melek', 'Melek Kanadı', 'model', '#f4f1ea', '#fff4d8', 60, 0, 2, {'atk': 24, 'hp': 320, 'mp': 220, 'def': 10}),
             ('kanat_mavi_ejder', 'Mavi Ejder Kanadı', 'model', '#2a9ad8', '#3fb8ff', 70, 0, 2, {'atk': 32, 'hp': 380, 'mp': 200, 'def': 14}),
             ('kanat_altin_anka', 'Altın Anka Kanadı', 'model', '#e8b54a', '#7fd8ff', 1, 0, 2, {'atk': 34, 'hp': 400, 'mp': 260, 'def': 12}),
             ('kanat_beyaz_melek', 'Beyaz Melek Kanadı', 'model', '#f4f1ea', '#fff4d8', 75, 0, 2, {'atk': 36, 'hp': 400, 'mp': 240, 'def': 14}),
             ('kanat_mor_simsek', 'Mor Şimşek Kanadı', 'model', '#9a4dff', '#b46bff', 75, 0, 2, {'atk': 40, 'hp': 420, 'mp': 260, 'def': 14}),
             ('kanat_kizil_tutulma', 'Kızıl Tutulma Kanadı', 'model', '#d81e1e', '#ff3a2a', 75, 0, 2, {'atk': 42, 'hp': 460, 'def': 16}),
             ('kanat_neon_ucurum', 'Neon Uçurum Kanadı', 'model', '#1e6ad8', '#4fe0ff', 75, 0, 2, {'atk': 44, 'hp': 480, 'mp': 240, 'def': 16})]   # 9.408 (Neon Abyss Wings)
    for key, name, kind, color, glow, lv, pr, rar, st in WINGS:
        items[key] = {'name': name, 'slot': 'wings', 'lv': lv, 'price': pr or 5000000, 'rarity': rar, 'color': color,
                      'wing': {'kind': kind, 'color': color, 'glow': glow, **({'model': key, 'scale': {'kanat_mavi_ejder': 0.85, 'kanat_altin_anka': 1.4, 'kanat_beyaz_melek': 1.3, 'kanat_kizil_tutulma': 1.3}.get(key, 1.15), **({'flap': 'up'} if key in ('kanat_melek', 'kanat_altin_anka', 'kanat_kizil_tutulma') else {}), **{'kanat_mor_simsek': {'spark': '#b46bff', 'pulse': 'simsek'}, 'kanat_neon_ucurum': {'spark': '#4fe0ff', 'pulse': 'kor'}, 'kanat_kizil_tutulma': {'spark': '#ff4a2a', 'pulse': 'kor', 'flapAmp': 0.7, 'flapBase': -0.22}}.get(key, {})} if kind == 'model' else {})}, 'desc': 'Sırtına takılan kanat. ' + ('Sadece boss\'lardan düşer.' if not pr else 'Kostümcüden alınır, boss\'lardan da düşebilir.'), **st}
    # taçlar (kullanıcının getirdiği modeller): miğfer yerine takılır, sadece boss'lardan nadiren düşer
    # (fiyat dükkânda satılmaz, sadece NPC'ye satarken çeyreği alınır; 'tier' yok ki sıradan düşme listelerine girmesin)
    CROWNS = [('tac_gumus', 'Mücevherli Gümüş Taç', 'gumus_tac', '#c9cdd8', 43, 400000, {'def': 42, 'hp': 160, 'mp': 100}),
              ('tac_kutsal', 'Kutsal Altın Taç', 'kutsal_tac', '#e8b54a', 71, 1200000, {'def': 85, 'hp': 320, 'mp': 200})]
    for key, name, model, color, lv, pr, st in CROWNS:
        items[key] = {'name': name, 'slot': 'helmet', 'lv': lv, 'rarity': 2, 'color': color, 'price': pr, 'model': model,
                      'desc': 'Başa takılan taç. Sadece boss\'lardan düşer.', **st}
    # yüz maskeleri (kullanıcının getirdiği 4 model): yüze bire bir oturur; her biri 2 efsun verir: delici vuruş +%2, kritik vuruş +%2. Sadece boss'lardan düşer.
    MASKS = [('maske_hayalet', 'Hayalet Yüz Maskesi', 'mask_hayalet', '#d9d2c4', 20, 150000), ('maske_kral', 'Bronz Kral Maskesi', 'mask_kral', '#b58a52', 40, 400000),
             ('maske_kemik', 'Kemik Maskesi', 'mask_kemik', '#cfc6b4', 60, 900000), ('maske_golge', 'Gölge Maskesi', 'mask_golge', '#6b6f80', 80, 1600000)]
    for key, name, model, color, lv, pr in MASKS:
        items[key] = {'name': name, 'slot': 'mask', 'lv': lv, 'rarity': 3, 'color': color, 'price': pr, 'model': model, 'bonus': {'pierce': 2, 'crit': 2},
                      'desc': 'Yüze takılan maske; karakterin yüzüne oturur. Efsunlu: delici vuruş +%2 ve kritik vuruş +%2. Sadece boss\'lardan düşer.'}
    COSTUMES = []
    for key, name, color, pr in COSTUMES:
        items[key] = {'name': name, 'slot': 'costume', 'lv': 1, 'price': pr, 'rarity': 1, 'color': color, 'tint': color,
                      'desc': 'Zırhının görünüşünü değiştirir (istatistik vermez). Kostümcüden alınır.'}
    # özel zırhlar (kullanıcının getirdiği modeller): 30. seviyeden sonra her 15 seviyede bir, sonra 95-110; bütün sınıflar giyer.
    # Sadece metin taşlarından, nadiren düşer (taşın seviyesi zırhın seviyesi ile +14 arasındaysa).
    # Yükseltmenin her basamağı üç renk yapraktan 5'er tane ister ('leaves').
    SPECIAL_ARMORS = [('zirh_kemik', 'Kemik Hayalet Zırhı', 30, '#d8d4c8'), ('zirh_paladin', 'Gök Paladin Zırhı', 45, '#5aa0e0'),
                      ('zirh_altin_pul', 'Altın Pullu Zırh', 60, '#e8b54a'), ('zirh_kizil_pul', 'Kızıl Pullu Savaş Zırhı', 75, '#c0392b'),
                      ('zirh_agir_plaka', 'Ağır Plaka Zırh', 90, '#c9ccd2'),
                      # yüksek seviye tam takımlar (miğferli): Kara Taht / Ejder Vadisi metinlerinden
                      ('zirh_yildiz', 'Yıldızdökme Muhafız Zırhı', 95, '#8fb8ff'), ('zirh_auric', 'Altın Nöbetçi Zırhı', 100, '#d08a2a'),
                      ('zirh_altin_paladin', 'Altın Paladin Zırhı', 105, '#e8cf8a'), ('zirh_ejderplaka', 'Ejder Plaka Zırhı', 110, '#6a6f7a'),
                      # bütün parçaları karaktere oturan takımlar (tools/armorwear.py)
                      ('zirh_fang', 'Gölge Diş Zırhı', 75, '#8f8fc8'), ('zirh_nobetci', 'Kızıl Nöbetçi Zırhı', 80, '#8a2a34'), ('zirh_simsek', 'Mor Şimşek Zırhı', 85, '#8a4dff'),
                      ('zirh_azur', 'Mavi Alev Zırhı', 90, '#2f8dff'), ('zirh_lav', 'Lav Lordu Zırhı', 95, '#ff6a1f'),
                      ('zirh_hacli', 'Kara Haçlı Paltosu', 78, '#5a4a30'), ('zirh_buyucu', 'Gök Büyücüsü Pelerini', 83, '#2fa8e0'), ('zirh_kizilhac', 'Kızıl Haçlı Zırhı', 88, '#d8304a'), ('zirh_kanli', 'Kan Şövalyesi Zırhı', 98, '#c0201f'), ('zirh_alev', 'Alev Savaşçısı Zırhı', 93, '#ff5a2a'),
                      ('zirh_samuray', 'Kara Samuray Zırhı', 97, '#5a5cff'), ('zirh_gece', 'Kızıl Gece Kıyafeti', 86, '#a01020'), ('zirh_ikiz', 'İkiz Ruh Zırhı', 99, '#c02a5a'),
                      # 9.416: dokuz model, yedi zırh (erkek + kadın görünüşü ZIRH_KADIN'da)
                      ('zirh_dikengolge', 'Diken Gölgesi Zırhı', 76, '#6a6f78'), ('zirh_lanetli', 'Lanetli Şövalye Zırhı', 80, '#c8863a'), ('zirh_buz', 'Buz Şövalyesi Zırhı', 84, '#7fc4ff'), ('zirh_ucurum', 'Uçurum Beyi Zırhı', 89, '#c8ccd8'),
                      ('zirh_kizilbosluk', 'Kızıl Boşluk Zırhı', 92, '#e0304a'), ('zirh_tutulma', 'Güneş Tutulması Zırhı', 95, '#f0dca0'), ('zirh_kozmik', 'Kozmik İmparator Zırhı', 99, '#ff9a2a')]
    for key, name, lv, color in SPECIAL_ARMORS:
        i = (lv - 1) / 7.0   # bu seviyedeki sıradan zırh kademesi
        items[key] = {'name': name, 'slot': 'armor', 'lv': lv, 'rarity': 2, 'color': color, 'price': lv * 20000, 'model': key,   # fiyat sadece NPC'ye satış için (dükkânda yok)
                     
                      'def': round((3 + 6 * i + 0.4 * i * i) * 1.5), 'hp': lv * 10, 'leaves': 5, 'stoneDrop': [lv, lv + 14],
                      'desc': f'Bütün sınıflar giyer. Sadece Sv. {lv}-{lv + 14} metin taşlarından nadiren düşer. Her yükseltme 5\'er Mor, Mavi ve Kırmızı Yaprak ister.'}
    # kullanıcının getirdiği silah takımları ve Ejderarması Çekici: metin taşlarından nadiren düşer (özel zırhlar gibi)
    # Ayaz takımı Sv. 80, Magma takımı Sv. 90, Ejderarması Savaş Çekici Sv. 100; Ejder Derisi Zırh Sv. 70
    SPECIAL_WEAPONS = []
    for pre, setname, lv, color, atk in [('ayaz', 'Ayaz', 80, '#bfe6ff', 258), ('magma', 'Magma', 90, '#ff5a2a', 312)]:
        SPECIAL_WEAPONS += [
            (f'{pre}_kilic', f'{setname} Kılıcı', 'sword', ['savasci', 'sura', 'ninja', 'okcu', 'saman', 'elf'], lv, color, atk),
            (f'{pre}_buyukkilic', f'{setname} Büyük Kılıcı', 'sword', ['savasci', 'sura', 'saman', 'elf'], lv, color, atk + 12),
            (f'{pre}_balta', f'{setname} Baltası', 'sword', ['savasci'], lv, color, atk + 14),
            (f'{pre}_gurz', f'{setname} Gürzü', 'sword', ['savasci', 'sura', 'saman', 'elf'], lv, color, atk + 8),
            (f'{pre}_hancer', f'{setname} Hançeri', 'sword', ['ninja', 'elf'], lv, color, atk + 10),
            (f'{pre}_asa', f'{setname} Asası', 'staff', ['saman'], lv, color, atk + 10)]
    # kullanıcının getirdiği 4 yeni silah (metin taşlarından nadiren düşer)
    SPECIAL_WEAPONS += [
        ('kok_asa', 'Kök Asa', 'staff', ['saman'], 70, '#7fbf5a', 205),
        ('kizil_kilic', 'Kızıl Kılıç', 'sword', ['savasci', 'sura', 'ninja', 'okcu', 'saman', 'elf'], 75, '#e0453a', 225),
        ('alev_kilic', 'Alev Kılıcı', 'sword', ['savasci', 'sura', 'ninja', 'okcu', 'saman', 'elf'], 95, '#ff7a2a', 345),
        ('ejderbuz_asa', 'Ejder Buz Asası', 'staff', ['saman'], 100, '#3fd0ff', 372),
        ('zumrut_asa', 'Zümrüt Küre Asası', 'staff', ['saman'], 60, '#5fd35a', 180),
        ('sihirli_asa', 'Sihirli Asa', 'staff', ['saman'], 80, '#c58bff', 300),
        ('kristal_kilic', 'Kristal Kılıç', 'sword', ['savasci', 'sura', 'ninja', 'okcu', 'saman', 'elf'], 65, '#ff8fc0', 235)]
    # Elemental Warlord Arsenal: 3 kılıç + 3 balta (tools/cephane.py)
    FK = ['savasci', 'sura', 'ninja', 'okcu', 'saman', 'elf']
    SPECIAL_WEAPONS += [('firtina_kizil', 'Kızıl Fırtına Kılıcı', 'sword', FK, 75, '#ff3a3a', 238), ('firtina_golge', 'Gölge Fırtına Kılıcı', 'sword', FK, 85, '#ff3a8a', 288), ('firtina_altin', 'Altın Fırtına Kılıcı', 'sword', FK, 95, '#ffc23a', 350),
                        ('firtina_balta_alaca', 'Alaca Fırtına Baltası', 'sword', ['savasci', 'sura'], 80, '#c88aff', 274), ('firtina_balta_altin', 'Altın Fırtına Baltası', 'sword', ['savasci', 'sura'], 90, '#ffc23a', 328), ('firtina_balta_mor', 'Mor Fırtına Baltası', 'sword', ['savasci', 'sura'], 99, '#a03aff', 382)]
    SPECIAL_WEAPONS += [('kan_yasi', 'Kan Yası Kılıcı', 'sword', FK, 98, '#ff2a4a', 368), ('tutulma_kilic', 'Tutulma Diken Kılıcı', 'sword', FK, 92, '#7a4dff', 334), ('ikiz_katana', 'İkiz Ruh Katanası', 'sword', FK, 99, '#ff3a5a', 378)]
    SPECIAL_WEAPONS.append(('ejder_cekic', 'Ejderarması Savaş Çekici', 'sword', ['savasci', 'sura', 'elf'], 100, '#b06bff', 385))
    CLS_TR = {'savasci': 'Şövalye', 'sura': 'Lanetli', 'ninja': 'Suikastçı', 'okcu': 'Fatih', 'saman': 'Büyücü', 'elf': 'Solgun Elf Suikastçısı', 'imparatorice': 'Uçurum İmparatoriçesi', 'daelithra': 'Daelithra'}
    for key, name, wtype, classes, lv, color, atk in SPECIAL_WEAPONS:
        items[key] = {'name': name, 'slot': 'weapon', 'type': wtype, 'classes': classes, 'lv': lv, 'rarity': 2, 'color': color,
                      'atk': atk, 'glow': True, 'price': lv * 25000, 'model': key, 'leaves': 5, 'stoneDrop': [lv, lv + 14],
                      'len': 1.55 if wtype == 'staff' else 0.95,
                      'desc': f"{', '.join(CLS_TR[c] for c in classes)} kullanır. Sadece Sv. {lv}-{lv + 14} metin taşlarından nadiren düşer. Her yükseltme 5'er Mor, Yeşil ve Kırmızı Yaprak ister."}
    for pre, setname, lv, color, df, hp in [('ayaz', 'Ayaz', 80, '#bfe6ff', 104, 250), ('magma', 'Magma', 90, '#ff5a2a', 122, 290), ('kanatli', 'Kanatlı', 100, '#e0b040', 140, 320)]:
        items[f'{pre}_kalkan'] = {'name': f'{setname} Kalkanı', 'slot': 'shield', 'lv': lv, 'rarity': 2, 'color': color, 'price': lv * 20000,
                                  'model': f'{pre}_kalkan', 'def': df, 'hp': hp, 'leaves': 5, 'stoneDrop': [lv, lv + 14],
                                  'desc': f"Sadece Sv. {lv}-{lv + 14} metin taşlarından nadiren düşer. Her yükseltme 5'er Mor, Yeşil ve Kırmızı Yaprak ister."}
    i70 = (70 - 1) / 7.0
    items['zirh_ejderderi'] = {'name': 'Ejder Derisi Zırh', 'slot': 'armor', 'lv': 70, 'rarity': 2, 'color': '#2c3f8a', 'price': 70 * 20000,
                               'model': 'zirh_ejderderi', 'def': round((3 + 6 * i70 + 0.4 * i70 * i70) * 1.5), 'hp': 700, 'leaves': 5, 'stoneDrop': [70, 84],
                               'desc': "Bütün sınıflar giyer. Sadece Sv. 70-84 metin taşlarından nadiren düşer. Her yükseltme 5'er Mor, Yeşil ve Kırmızı Yaprak ister."}
    # Uşak Ceketi: istatistik veren kostüm (efsunda çıkabilen en yüksek Maks. Can + saldırı 50)
    items['kostum_usak'] = {'name': 'Uşak Ceketi', 'slot': 'costume', 'lv': 1, 'price': 3000000, 'rarity': 2, 'color': '#2a2a30',
                            'tint': '#2a2a30', 'model': 'kostum_usak', 'atk': 50, 'hp': 600,
                            'desc': 'Siyah kuyruklu uşak ceketi. Saldırı +50, Maks. Can +600 (efsunun en yüksek değeri). Kostümcüden alınır.'}
    items['kostum_forma'] = {'name': 'Kırmızı Forma', 'slot': 'costume', 'lv': 1, 'price': 0, 'rarity': 1, 'color': '#d0130c',
                             'tint': '#d0130c', 'model': 'kostum_forma',
                             'desc': 'Kırmızı futbol forması (şort ve çorap dahil). Her karakter varsayılan olarak bunu giyer.'}
    items['kostum_forma_mavi'] = {'name': 'Mavi Forma', 'slot': 'costume', 'lv': 1, 'price': 500000, 'rarity': 1, 'color': '#1a3a8a',
                                  'tint': '#1a3a8a', 'model': 'kostum_forma_mavi',
                                  'desc': 'Lacivert futbol forması (şort ve çorap dahil). Kostümcüden alınır.'}
    items['kostum_tisort'] = {'name': 'Mavi Tişört', 'slot': 'costume', 'lv': 1, 'price': 400000, 'rarity': 1, 'color': '#0a2a6a',
                              'tint': '#0a2a6a', 'model': 'kostum_tisort',
                              'desc': 'Lacivert-beyaz futbol tişörtü; karakterin kendi pantolon ve botlarıyla giyilir. Kostümcüden alınır.'}
    items['kostum_suikast'] = {'name': 'Gölge Suikastçı Takımı', 'slot': 'costume', 'lv': 1, 'price': 2000000, 'rarity': 2, 'color': '#6a1a1a',
                               'tint': '#6a1a1a', 'model': 'kostum_suikast',
                               'desc': 'Kapüşonlu, kırmızı kuşaklı suikastçı takımı. Kostümcüden alınır.'}
    # evcil hayvanlar metin taşlarından düşer; her biri farklı bir güç verir
    # sadece kullanıcının getirdiği modellerle evcil hayvanlar (anahtarlar eski kayıtlar bozulmasın diye korunur)
    PETS = [            ('pet_fantazi_tilki', 'Masal Tilkisi', 'dog', '#e07a2a', {'crit': 4, 'dodge': 4, 'mp': 200}, 'Kritik +%4, kaçınma +%4, mana +200', 'masal_tilki'),
            ('pet_limon_civciv', 'Limon Tacı Civcivi', 'frog', '#f2e04a', {'hp': 450, 'mp': 200, 'def': 8}, 'Can +450, mana +200, savunma +8', 'limon_civciv'),
            ('pet_mavi_ejder', 'Mavi Ejder Yavrusu', 'dog', '#7fc4e8', {'def': 20, 'hp': 500, 'dodge': 3}, 'Savunma +20, can +500, kaçınma +%3', 'mavi_ejder'),
            ('pet_yumurta_ejder', 'Yumurtadan Çıkan Ejder', 'dog', '#f0a060', {'hp': 500, 'mp': 250, 'crit': 3}, 'Can +500, mana +250, kritik +%3', 'yumurta_ejder'),
            ('pet_kristal_ejder', 'Kristal Ejder', 'dog', '#7a5cff', {'atk': 40, 'def': 15, 'hp': 400, 'crit': 4}, 'Saldırı +40, savunma +15, can +400, kritik +%4', 'kristal_ejder'),
            ('pet_koloss', 'Kızıl Karanlık Koloss', 'dog', '#5a0e0e', {'atk': 45, 'def': 15, 'hp': 450, 'crit': 4}, 'Saldırı +45, savunma +15, can +450, kritik +%4', 'kizil_koloss'),
            ('pet_leopar', 'Kar Leoparı Yavrusu', 'dog', '#cfd8e6', {'atk': 38, 'crit': 4, 'dodge': 4, 'hp': 300}, 'Saldırı +38, kritik +%4, kaçınma +%4, can +300', 'kar_leopari'),
            ('pet_lunagaron', 'Lunagaron', 'dog', '#4a5a8a', {'atk': 55, 'crit': 6}, 'Saldırı +55, kritik +%6', 'lunagaron'),
            ('pet_saman', 'Orman Şamanı', 'dog', '#7ab030', {'atk': 40, 'mp': 300, 'crit': 4}, 'Saldırı +40, mana +300, kritik +%4', 'orman_samani'),
            ('pet_savasati', 'Kor Savaş Atı', 'dog', '#d8301a', {'atk': 45, 'def': 10, 'hp': 400, 'crit': 5}, 'Saldırı +45, savunma +10, can +400, kritik +%5', 'kor_savasati'),
            ('pet_yarasa', 'Fırtına Yarasası', 'flyer', '#3fe0d0', {'atk': 42, 'crit': 5, 'dodge': 4, 'mp': 200}, 'Saldırı +42, kritik +%5, kaçınma +%4, mana +200', 'firtina_yarasa')]
    PET_SCALE = {'kor_savasati': 1.0, 'lunagaron': 1.0, 'orman_samani': 1.0, 'fennec_tilki': 0.8, 'kar_leopari': 0.5, 'kizil_koloss': 0.4, 'horoz': 2.4, 'tavuk': 2.6, 'masal_tilki': 0.9, 'kabak': 2.4}   # küçük modeller pet olunca büyütülür
    for key, name, shape, color, bonus, text, model in PETS:
        items[key] = {'name': name, 'slot': 'pet', 'lv': 1, 'price': 5000000, 'rarity': 2 if key in ('pet_mavi_ejder', 'pet_kristal_ejder', 'pet_koloss', 'pet_leopar', 'pet_savasati', 'pet_yarasa') else 1, 'color': color,
                      'pet': {'shape': 'worm' if shape == 'snake' else shape, 'color': color, 'model': model, **({'scale': PET_SCALE[model]} if model in PET_SCALE else {}), **({'glide': True} if model == 'kizil_koloss' else {}), **({'atk': True, 'spark': '#4ff0e0'} if model == 'firtina_yarasa' else {})}, 'bonus': bonus,
                      'desc': f'Peşinden gelen evcil hayvan. {text}. Metin taşlarından düşer' + (' (çok nadir).' if key in ('pet_mavi_ejder', 'pet_kristal_ejder', 'pet_koloss', 'pet_leopar', 'pet_savasati', 'pet_yarasa') else '.')}
    for key, name, color in [('yaprak_mor', 'Mor Yaprak', '#9b59d0'), ('yaprak_mavi', 'Yeşil Yaprak', '#4fbf5a'), ('yaprak_kirmizi', 'Kırmızı Yaprak', '#e0453a')]:
        items[key] = {'name': name, 'slot': 'material', 'desc': "Demircide eşyaları +6'dan sonra yükseltmek ve +9'dan sonra evrimleştirmek için gerekir. Metin taşlarından düşer.",
                      'lv': 1, 'price': 400, 'rarity': 1, 'color': color, 'stack': 200}
    # Kutsama Kağıdı: demircide yükseltme başarısız olursa eşya seviyesi düşmez
    items['kutsama'] = {'name': 'Kutsama Kağıdı', 'slot': 'use', 'desc': 'Demircide yükseltme başarısız olursa eşyanın artısı düşmez (kağıt harcanır).',
                        'lv': 1, 'price': 75000, 'rarity': 2, 'color': '#f2e2a0', 'stack': 200, 'model': 'kutsama_kagit'}

    # ---- silah dönüşüm zincirleri (kullanıcı belirledi): +9'da demircide sıradaki silaha dönüşür ----
    # (anahtar, ad, sv, saldırı); ilk basamak metin taşından düşer, diğerleri sadece evrimle elde edilir
    SW5 = ['savasci', 'sura', 'ninja', 'okcu', 'saman', 'elf']
    EVO_WEAPON_CHAINS = [
        ('sword', SW5 + ['daelithra'], '#ff7a2a', [('alev_pala', 'Alev Palası', 70, 295), ('safir_kilic', 'Safir Savaş Kılıcı', 85, 370), ('ruh_bicen', 'Ruh Biçen Kılıç', 99, 440), ('eter_firtina', 'Eter Fırtınası Kılıcı', 100, 500), ('altin_ejder', 'Altın Ejder Palası', 100, 540), ('run_kilic', 'Uçurumun Rün Kılıcı', 100, 580), ('iblis_magma', 'İblis Magma Kılıcı', 100, 620)]),   # 9.400: dört eski kılıç zincirinin yerine
        ('sword', SW5 + ['daelithra'], '#5fe06a', [('yesil_kargi', 'Yeşil Ejder Kargısı', 70, 285), ('gok_teber', 'Gök Diş Teberi', 85, 365), ('hiclik_kargi', 'Hiçlik Dişi Kargısı', 99, 445), ('zincir_kargi', 'Cehennem Zincir Kargısı', 100, 530), ('tutulma_kargi', 'Tutulma Biçeni', 100, 610)]),   # 9.410 iki elle tutulur
        ('sword', ['ninja', 'imparatorice'], '#8a7dff', [('excalibur', 'Excalibur', 70, 270), ('zumrut_gece', 'Zümrüt Gece Hançeri', 99, 430), ('yilan_dis', 'Zümrüt Dişli Yılan Hançeri', 100, 460), ('zumrut_kiyamet', 'Zümrüt Kıyamet Hançeri', 100, 490), ('kizil_cehennem', 'Kızıl Cehennem Hançeri', 100, 520), ('yilan_bicak', 'Kızıl Pullu Yılan Bıçağı', 100, 550), ('buz_hancer', 'Buz Damgalı Hançer', 100, 580), ('kafatasi_bicak', 'Büyülü Kafatası Bıçağı', 100, 610)]),
        ('staff', ['saman'], '#5fd35a', [('kok_asa', 'Kök Asa', 35, 135), ('buz_mizrak', 'Ayaz Üçlü Mızrak Asası', 50, 185), ('ejderbuz_asa', 'Ejder Buz Asası', 65, 245), ('zumrut_asa', 'Zümrüt Küre Asası', 80, 310), ('magma_asa', 'Magma Asası', 95, 380), ('buzlu_asa', 'Buzlu Kristal Asa', 100, 440), ('mistik_asa', 'Mistik Kristal Asa', 100, 480), ('volkan_mizrak', 'Volkan Mızrağı', 100, 520)]),
        ('sword', ['savasci', 'sura', 'elf'], '#e8b54a', [('ayaz_balta', 'Ayaz Baltası', 50, 195), ('kor_pala_agir', 'Kor Pala', 88, 350), ('ejder_cekic', 'Ejderarması Savaş Çekici', 95, 385), ('magma_balta', 'Magma Baltası', 100, 420), ('kan_kilic', 'Kan Büyük Kılıcı', 100, 470), ('obsidyen_kilic', 'Obsidyen Diş Kılıcı', 100, 500), ('kemik_balta', 'Kemik Savaş Baltası', 100, 530), ('ay_cekic', 'Ay Parçası Savaş Çekici', 100, 570)]),
    ]
    for wtype, classes, color, steps in EVO_WEAPON_CHAINS:
        for n, (key, name, lv, atk) in enumerate(steps):
            wt = 'staff' if key == 'zumrut_asa_b' else wtype   # asa basamağı: asa animasyonu ve boyu
            it = items.get(key)
            if it is None:
                it = items[key] = {'name': name, 'slot': 'weapon', 'type': wt, 'rarity': 2, 'color': color, 'glow': True, 'model': {'kor_pala_agir': 'kor_pala', 'orman_kilic_b': 'orman_hanceri', 'mavi_kristal_b': 'mavi_kristal_kilic', 'zumrut_dalga_b': 'zumrut_dalga_kilic', 'gece_tasi_b': 'gece_tasi_kilic', 'zumrut_asa_b': 'zumrut_asa', 'kanatli_kilic_b': 'kanatli_kilic'}.get(key, key),
                                   'len': 1.55 if wt == 'staff' else (1.8 if key == 'stilize_mizrak' else 0.95), 'leaves': 5}
            it.update({'name': name, 'classes': classes, 'lv': lv, 'atk': atk, 'price': lv * 25000, 'type': wt})
            first = n == 0
            if first: it['stoneDrop'] = [lv, lv + 14]
            else: it.pop('stoneDrop', None)
            if n + 1 < len(steps): it['evolve'] = steps[n + 1][0]
            else: it.pop('evolve', None)
            if not first: it['evolved'] = True
            else: it.pop('evolved', None)
            where = 'Metin taşlarından nadiren düşer.' if first else 'Sadece evrimle elde edilir.'
            nxt = f" +9'da {steps[n + 1][1]} olur." if n + 1 < len(steps) else ' Zincirin son silahı.'
            it['desc'] = f"{', '.join(CLS_TR[c] for c in classes)} kullanır. {where}{nxt} Her yükseltme 5'er Mor, Yeşil ve Kırmızı Yaprak ister."
    for k in ('kristal_kilic', 'ayaz_buyukkilic'):   # zincirden çıkarıldı: metinden düşmez, evrilmez (kristal_kilic yalnız Savaşçı başlangıç silahı)
        if k in items:
            items[k].pop('stoneDrop', None); items[k].pop('evolve', None)
            items[k]['desc'] = 'Zincirden kaldırıldı; evrilmez.'
    for k in ('excalibur', 'zumrut_gece', 'yilan_dis', 'zumrut_kiyamet', 'kizil_cehennem', 'yilan_bicak', 'buz_hancer', 'kafatasi_bicak'):   # Suikastçı zinciri çift elde taşınır (9.399: kullanıcının beş silahı, eskileri kalktı)
        if k in items: items[k]['dual'] = True
    # evrim zinciri: kademe i (+9) -> kademe i+1 (+0); efsanevi (_L) olanlar efsanevi olana
    for k, v in list(items.items()):
        t = v.get('tier')
        if t is None or not (EVOLVE_FROM <= t < EVOLVE_TO) or (v.get('slot') == 'weapon' and v.get('type') in ('sword', 'staff')):
            continue
        base = k[:-2] if k.endswith('_L') else k
        nxt = base[:len(base) - len(str(t))] + str(t + 1) + ('_L' if k.endswith('_L') else '')
        if nxt in items and items[nxt]['slot'] == v['slot']:
            v['evolve'] = nxt
            items[nxt]['evolved'] = True     # sadece evrimle elde edilir: boss, metin, canavar, dükkân vermez

    # kullanıcının getirdiği 2 yeni kalkan: kalkan dönüşüm zincirinin sonuna eklendi (Ejder Kalkan -> Muhafız Kalkan -> Altın Kalkan)
    for suf in ('', '_L'):
        prev = items['shield14' + suf]; leg = suf == '_L'
        chain = [('muhafiz_kalkan', 'Muhafız Kalkan', '#9fb4ff', 1.12), ('altin_kalkan', 'Altın Kalkan', '#ffd23f', 1.25), ('ahtapot_kalkan', 'Ahtapot Kalkanı', '#4fb3a8', 1.4)]
        last = 'shield14' + suf
        for key, name, color, mul in chain:
            k = key + suf
            items[k] = {'name': ('Efsanevi ' if leg else '') + name, 'slot': 'shield', 'lv': 99, 'rarity': 2 if leg else 1, 'color': color, 'price': 0 if leg else 14000,
                        'model': key, 'def': round(prev['def'] * mul), 'hp': round(prev['hp'] * mul), 'evolved': True}
            items[last]['evolve'] = k
            last = k
    # asalar yalnızca Uçurum İmparatoriçesi'nin; silinen eşyalar; eski ayakkabılar evrimleşmez
    for k, v in items.items():
        if v.get('slot') == 'weapon' and v.get('type') == 'staff': v['skin'] = 'imparatorice'
    # Diken Asası: Diken Kraliçesi'nin kendi asası (başlangıç silahı); Kök Asa ile aynı zincirden evrimleşir
    items['diken_asa'] = {**items['kok_asa'], 'name': 'Diken Asası', 'color': '#ff2a55', 'atk': 140, 'model': 'diken_asa', 'desc': "Diken Kraliçesi'nin kızıl kristalli dikenli asası. Başlangıçta verilir. +9'da Ayaz Üçlü Mızrak Asası olur. Her yükseltme 5'er Mor, Yeşil ve Kırmızı Yaprak ister."}
    items['diken_asa'].pop('stoneDrop', None)
    for k, c in (('excalibur', '#ffd98a'), ('zumrut_gece', '#4fffc8'), ('yilan_dis', '#6fe05a'), ('zumrut_kiyamet', '#a6ff3a'), ('kizil_cehennem', '#ff3a2a'), ('alev_pala', '#ff8a2a'), ('ruh_bicen', '#5fe0c0'), ('eter_firtina', '#a85aff'), ('safir_kilic', '#4aa8ff'), ('altin_ejder', '#ffcf4a'), ('yilan_bicak', '#ff6a5a'), ('buz_hancer', '#6ff0e0'), ('kafatasi_bicak', '#d04aff'), ('run_kilic', '#8fd0ff'), ('ay_cekic', '#5ab8ff'), ('volkan_mizrak', '#ff7a2a'), ('iblis_magma', '#ff5a1a'), ('yesil_kargi', '#5fe06a'), ('gok_teber', '#5ac8ff'), ('hiclik_kargi', '#d04aff'), ('zincir_kargi', '#ff3a2a'), ('tutulma_kargi', '#ff8a2a')): items[k]['color'] = c
    for k in ('yesil_kargi', 'gok_teber', 'hiclik_kargi', 'zincir_kargi', 'tutulma_kargi'): items[k]['desc'] = 'İki elle tutulan uzun silah. ' + items[k]['desc']
    items['nurcan_kilic'] = {**items['kristal_kilic'], 'name': 'Diken Tacı Kılıcı', 'color': '#ff1f3a', 'model': 'kan_yasi', 'desc': "Nurcan'ın kan kızılı kristalli kara kılıcı. Başlangıçta verilir. Her yükseltme 5'er Mor, Yeşil ve Kırmızı Yaprak ister."}
    items['nurcan_kilic'].pop('stoneDrop', None)
    items['menekse_asa'] = {**items['kristal_kilic'], 'name': 'Fırtına Kılıcı', 'color': '#9a5cff', 'model': 'ametist_kilic', 'desc': "Fırtına Ecesi'nin şimşek yüklü ametist kılıcı. Başlangıçta verilir. Her yükseltme 5'er Mor, Yeşil ve Kırmızı Yaprak ister."}   # anahtar eski (asaydı)
    items['menekse_asa'].pop('stoneDrop', None)
    items['hilal_asa'] = {**items['kristal_kilic'], 'name': 'Hilal Kılıcı', 'color': '#8fb8ff', 'model': 'gece_tasi_kilic', 'desc': "Ay Kılıççısı'nın ay ışığı saçan gece taşı kılıcı. Başlangıçta verilir. Her yükseltme 5'er Mor, Yeşil ve Kırmızı Yaprak ister."}   # anahtar eski (asaydı): çantadaki kopyalar kendiliğinden kılıç olur
    items['hilal_asa'].pop('stoneDrop', None)
    for k_, n_, c_, m_, d_ in (('gok_kilic', 'Gök Kılıcı', '#6cc4ff', 'isik_kilic', "Gök Muhafızı'nın rüzgâr kadar hafif kılıcı."), ('ikizalev_kilic', 'İkiz Alev Kılıcı', '#ff4a22', 'lav_kilic', "İkiz Alev Lordu'nun içinde alev yanan kılıcı."), ('akejder_kilic', 'Ak Ejder Kılıcı', '#bce6ff', 'ayaz_kilic', "Ak Ejder Hükümdarı'nın buz kristalinden kılıcı.")):   # 9.407
        items[k_] = {**items['kristal_kilic'], 'name': n_, 'color': c_, 'model': m_, 'desc': d_ + " Başlangıçta verilir. Her yükseltme 5'er Mor, Yeşil ve Kırmızı Yaprak ister."}; items[k_].pop('stoneDrop', None)
    for k in ('maymun_asa', 'magma_kilic', 'ayaz_gurz', 'buz_balta', 'magma_gurz', 'magma_buyukkilic', 'celik_kilic', 'ayaz_hancer', 'magma_hancer', 'golge_hancer', 'yilan_hancer', 'fantezi_hancer', 'dikenli_hancer', 'orkide_hancer', 'buz_katana',
              'gumus_kilic', 'kivrik_kilic', 'alev_kilic', 'kizil_kilic', 'kok_ruh_kilic', 'mavi_kristal_kilic', 'zumrut_asa_b', 'zumrut_dalga_kilic', 'mor_gul_kilic', 'kor_pala', 'orman_hanceri', 'gece_tasi_kilic', 'altin_sarmasik_kilic', 'kanatli_kilic', 'zumrut_dalga_b', 'isik_kilic', 'orman_kilic_b', 'yosun_kadim_kilic', 'ametist_kilic', 'yesim_pala', 'mavi_kristal_b', 'kanatli_kilic_b', 'stilize_mizrak'):   # son iki satır: 9.400'de kalkan kılıç zincirleri
        items.pop(k, None); items.pop(k + '_L', None)
    for k, v in items.items():
        if v.get('slot') == 'shoes': v.pop('evolve', None); v.pop('evolved', None)
    # zincirde aynı görünen kademeler tek kademeye indirildi (bilezik 10/12/14, kolye 13/14, küpe 14 kaldırıldı)
    for suf in ('', '_L'):
        for slot, drop in (('bracelet', (10,)), ('necklace', ()), ('earring', (14,))):
            for i in range(9, 15):
                k = f'{slot}{i}{suf}'
                if i in drop:
                    items.pop(k, None)
            kept = [f'{slot}{i}{suf}' for i in range(9, 15) if i not in drop]
            for a, b in zip(kept, kept[1:]): items[a]['evolve'] = b
            items[kept[-1]].pop('evolve', None)
    # 9.180: kullanıcının istediği zırh/kalkan/miğfer dönüşüm sıraları; Kara kalkan, Kara ve İblis miğfer silindi
    for k in ('shield11', 'helmet11', 'helmet13'):
        items.pop(k, None); items.pop(k + '_L', None)
    def chain(keys):
        for a, b in zip(keys, keys[1:]):
            items[a]['evolve'] = b; items[b]['evolved'] = True
        items[keys[-1]].pop('evolve', None)
    # 9.415: zincirin sonuna iki zırh; her basamağın erkek ve kadın görünüşü ayrı
    for k_, name_, lv_, df_, hp_, c_ in (('zirh_obsidyen', 'Dikenli Obsidyen Zırhı', 95, 235, 900, '#d0307a'), ('zirh_karasovalye', 'Kara Ruh Zırhı', 99, 290, 1100, '#7a4dff')):
        items[k_] = {'name': name_, 'slot': 'armor', 'lv': lv_, 'rarity': 3, 'color': c_, 'price': lv_ * 25000, 'model': k_, 'def': df_, 'hp': hp_, 'leaves': 5,
                     'desc': "Bütün sınıflar giyer; erkek ve kadın karakterde görünüşü ayrıdır. Sadece evrimle elde edilir. Her yükseltme 5'er Mor, Mavi ve Kırmızı Yaprak ister."}
    # 9.418: zırh zinciri sadece kullanıcının yeni takımları: 15 basamak; kadında 8 görünüş (ZIRH_ZINCIR: erkek modeli = eşya, kadın modeli, sv, savunma, can)
    for k_, _, lv_, df_, hp_ in ZIRH_ZINCIR: items[k_].update(lv=lv_, hp=hp_); items[k_]['def'] = df_
    chain([z_[0] for z_ in ZIRH_ZINCIR])
    # zincirden çıkan eski basamaklar elde kalmasın: +9 olunca yeni zincirin ilk basamağına dönüşür
    zk_ = [z_[0] for z_ in ZIRH_ZINCIR]
    for k_ in ('armor0_L', 'armor9', 'armor3_L', 'zirh_kemik', 'armor6_L', 'armor12'): items[k_]['evolve'] = zk_[0]; items[k_]['evolved'] = True   # evolved: yaratıklardan düşmez
    for k_, v_ in items.items():   # başka eski zırh zinciri kalmaz: +9'da yeni zincirin kendinden güçlü ilk basamağına geçer
        if v_.get('slot') == 'armor' and v_.get('evolve') and k_ not in zk_: v_['evolve'] = next((q_ for q_ in zk_ if items[q_]['def'] > v_['def']), zk_[-1])
    # 9.418: üç takım kostüm oldu: zırhın üstünde görünür, güç vermez; zırh olarak artık düşmez
    for k_, name_, c_, cins_ in (('hacli', 'Kara Haçlı Paltosu Kostümü', '#5a4a30', 'e'), ('nobetci', 'Kızıl Nöbetçi Kostümü', '#8a2a34', 'k'), ('gece', 'Kızıl Gece Elbisesi Kostümü', '#a01020', 'k')):
        items['zirh_' + k_].pop('stoneDrop', None); items['zirh_' + k_]['desc'] = 'Bütün sınıflar giyer. Artık düşmez; aynı görünüş Kostümcüde kostüm olarak satılır.'
        items['kostum_' + k_] = {'name': name_, 'slot': 'costume', 'lv': 1, 'price': 2000000, 'rarity': 3, 'color': c_, 'model': 'zirh_' + k_, 'cins': cins_, 'giyim': True,
                                 'desc': ('Erkek' if cins_ == 'e' else 'Kadın') + ' karakterler giyer. Zırhının görünüşünü değiştirir, zırhın gücü aynen kalır. Kostümcüden alınır.'}
    # 9.420: kolye zinciri sadece kullanıcının dokuz kolyesi; ilki metin taşından düşer ve başlangıçta verilir
    KOLYE = [('orkide', 'Orkide Kolyesi', 70, 450, 240, '#e0307a'), ('kaya', 'Rüzgârlı Kaya Kolyesi', 74, 510, 272, '#b8b4a8'), ('zumrut', 'Rünlü Zümrüt Tılsım Kolye', 78, 570, 305, '#4fd890'),
             ('kizil_selale', 'Kızıl Şelale Kolyesi', 82, 635, 340, '#e02a3a'), ('safir_hale', 'Safir Hale Kolyesi', 86, 700, 375, '#3a6aff'), ('kelebek', 'Ametist Kelebek Kolyesi', 90, 770, 410, '#a04aff'),
             ('jaguar', 'Turkuaz Jaguar Kolyesi', 94, 845, 450, '#5fd8d0'), ('gece_goz', 'Gece Gözü Kolyesi', 97, 920, 490, '#8a5aff'), ('ejder', 'Altın Ejder Kolyesi', 99, 1000, 535, '#f0b840')]
    for n_, (k_, name_, lv_, hp_, mp_, c_) in enumerate(KOLYE):
        items['kolye_' + k_] = {'name': name_, 'slot': 'necklace', 'lv': lv_, 'rarity': 2 if n_ < 5 else 3, 'color': c_, 'price': lv_ * 20000, 'model': 'kolye_' + k_, 'hp': hp_, 'mp': mp_, 'leaves': 5}
    items['kolye_orkide']['stoneDrop'] = [70, 84]
    chain(['kolye_' + z_[0] for z_ in KOLYE])
    for k_, v_ in items.items():   # eski kolyeler elde kalmasın: +9'da yeni zincirin kendinden güçlü ilk basamağına dönüşür
        if v_.get('slot') == 'necklace' and v_.get('evolve') and not k_.startswith('kolye_'): v_['evolve'] = next('kolye_' + z_[0] for z_ in KOLYE if z_[3] > v_['hp'])
    for k_ in ('necklace14', 'necklace14_L'): items[k_]['evolve'] = next('kolye_' + z_[0] for z_ in KOLYE if z_[3] > items[k_]['hp'])
    # 9.421: küpe zinciri sadece kullanıcının beş küpesi
    KUPE = [('bronz', 'Turkuaz Yankı Küpesi', 70, 32, 380, '#5fd8c8'), ('damla', 'Turkuaz Damla Küpe', 78, 40, 470, '#6ac8f0'), ('yakut', 'Yakut Şelale Küpesi', 86, 49, 570, '#ff3060'),
            ('gunes', 'Altın Güneş Küpesi', 93, 59, 680, '#d8a040'), ('avize', 'Ametist Avize Küpe', 99, 70, 800, '#7a4aff')]
    for n_, (k_, name_, lv_, df_, hp_, c_) in enumerate(KUPE):
        items['kupe_' + k_] = {'name': name_, 'slot': 'earring', 'lv': lv_, 'rarity': 2 if n_ < 3 else 3, 'color': c_, 'price': lv_ * 20000, 'model': 'kupe_' + k_, 'def': df_, 'hp': hp_, 'leaves': 5}
    items['kupe_bronz']['stoneDrop'] = [70, 84]
    chain(['kupe_' + z_[0] for z_ in KUPE])
    for k_, v_ in items.items():   # eski dönüşümdeki küpeler +9'da yeni zincirin kendinden güçlü ilk basamağına dönüşür
        if v_.get('slot') == 'earring' and not k_.startswith('kupe_') and (v_.get('evolve') or k_ in ('earring13', 'earring13_L')): v_['evolve'] = next('kupe_' + z_[0] for z_ in KUPE if z_[4] > v_['hp'])
    # 9.401: kullanıcının Kor takımı (Molten Aegis, Emberhorn Helm) kalkan ve miğfer zincirinin sonu
    items['kor_kalkan'] = {'name': 'Kor Kalkanı', 'slot': 'shield', 'lv': 100, 'rarity': 3, 'color': '#ff5a2a', 'price': 2500000, 'model': 'kor_kalkan', 'def': 145, 'hp': 360, 'leaves': 5}
    items['kor_migfer'] = {'name': 'Kor Boynuzlu Miğfer', 'slot': 'helmet', 'lv': 100, 'rarity': 3, 'color': '#ff5a2a', 'price': 2500000, 'model': 'kor_migfer', 'def': 125, 'leaves': 5}
    items['kemik_kalkan'] = {'name': 'Hortlak Kemiği Kalkanı', 'slot': 'shield', 'lv': 100, 'rarity': 3, 'color': '#b04aff', 'price': 2500000, 'model': 'kemik_kalkan', 'def': 165, 'hp': 450, 'leaves': 5}   # 9.406 (Wraithbone Bulwark)
    chain(['shield0', 'shield13', 'altin_kalkan', 'shield14', 'shield15', 'muhafiz_kalkan', 'magma_kalkan', 'kor_kalkan', 'kemik_kalkan'])
    chain(['helmet9', 'helmet12', 'helmet14', 'helmet10', 'kor_migfer'])
    # 9.422: başlık zinciri sadece kullanıcının sekiz başlığı
    BASLIK = [('tzolkin', 'Yılanlı Güneş Başlığı', 70, 60, '#8a6a3a'), ('geyik', 'Zümrüt Geyik Başlığı', 74, 72, '#8fd890'), ('karaboynuz', 'Kara Boynuz Başlığı', 79, 85, '#8a8f9a'), ('oni', 'Altın Oni Başlığı', 84, 98, '#d8a040'),
              ('kor', 'Kor Pulu Başlığı', 89, 112, '#e0702a'), ('alev', 'Alev Perisi Başlığı', 93, 127, '#ff6a1f'), ('kemik', 'Cehennem Kemiği Başlığı', 96, 142, '#e8d8c8'), ('kral', 'Boynuzlu Kral Tacı', 99, 160, '#c8a860')]
    for n_, (k_, name_, lv_, df_, c_) in enumerate(BASLIK):
        items['baslik_' + k_] = {'name': name_, 'slot': 'helmet', 'lv': lv_, 'rarity': 2 if n_ < 5 else 3, 'color': c_, 'price': lv_ * 20000, 'model': 'baslik_' + k_, 'def': df_, 'leaves': 5}
    items['baslik_tzolkin']['stoneDrop'] = [70, 84]
    chain(['baslik_' + z_[0] for z_ in BASLIK])
    for k_, v_ in items.items():   # eski dönüşümdeki miğferler +9'da yeni zincirin kendinden güçlü ilk basamağına dönüşür
        if v_.get('slot') == 'helmet' and not k_.startswith('baslik_') and (v_.get('evolve') or k_ in ('kor_migfer', 'helmet14_L')): v_['evolve'] = next('baslik_' + z_[0] for z_ in BASLIK if z_[3] > v_['def'])
    # 9.401: ayakkabı yuvası geri geldi; zincir kullanıcının beş çizmesi. İlki metin taşından düşer, başlangıçta da verilir
    # 9.403: tılsım yuvası (Astral Eye Compass)
    items['astral_tilsim'] = {'name': 'Astral Göz Tılsımı', 'slot': 'tilsim', 'lv': 80, 'rarity': 3, 'color': '#8a6aff', 'price': 2000000, 'model': 'astral_tilsim', 'atk': 60, 'hp': 350, 'bonus': {'crit': 5, 'pierce': 3}, 'leaves': 5, 'stoneDrop': [80, 94],
                              'desc': 'Yıldızları gören göz. Tılsım yuvasına takılır: saldırı, can, kritik ve delici vuruş verir. Sv. 80-94 metin taşlarından düşer.'}
    BOOTS = [('azur_cizme', 'Azur Rün Çizmesi', 70, 55, 80, 2, '#5ab8ff'), ('bosluk_cizme', 'Boşluk Çizmesi', 85, 72, 130, 4, '#8a6aff'), ('yildiz_cizme', 'Yıldız Dokuyan Çizme', 95, 88, 180, 6, '#b08aff'),
             ('kanat_cizme', 'Göksel Kanatlı Çizme', 99, 104, 230, 8, '#9fd8ff'), ('cehennem_cizme', 'Cehennem Lordu Çizmesi', 100, 122, 300, 10, '#ff4a2a')]
    for n_, (k_, name_, lv_, df_, hp_, sp_, c_) in enumerate(BOOTS):
        items[k_] = {'name': name_, 'slot': 'shoes', 'lv': lv_, 'rarity': 2 if n_ < 3 else 3, 'color': c_, 'price': lv_ * 25000, 'model': k_, 'def': df_, 'hp': hp_, 'bonus': {'movespeed': sp_}, 'leaves': 5}
    items['azur_cizme']['stoneDrop'] = [70, 84]
    chain([b_[0] for b_ in BOOTS])
    for k in ('armor10', 'armor11', 'armor13', 'armor14', 'shield10', 'shield12', 'shield9', 'ahtapot_kalkan'):
        if k in items and k not in ('shield9',): items[k].pop('evolve', None)
    items['shield9'].pop('evolve', None)
    # eski sürümden kalan eşyalar (var olan karakterler bozulmasın)
    legacy = json.load(open(os.path.join(ROOT, 'items.json'), encoding='utf8')) if os.path.exists(
        os.path.join(ROOT, 'items.json')) else {}
    for k, v in legacy.items():
        if k in items or not ('_' in k and k.split('_')[0] in ('w', 's', 'a', 'h')):
            continue      # eski hançer ve yaylar (d_, b_) kaldırıldı: sunucu yüklerken kılıca çevirir
        v = dict(v)
        v.setdefault('lv', 1)
        v['price'] = 0
        v['legacy'] = True
        # eski kılıçlar da kullanıcının modelleriyle görünür
        LEG = {'w_wood': 'sade_kilic', 'w_iron': 'kivrik_kilic', 'w_steel': 'katana', 'w_shadow': 'mor_kilic', 'w_dragon': 'kanatli_kilic'}
        if k in LEG: v['model'] = LEG[k]; v['classes'] = ['savasci', 'sura', 'ninja', 'okcu', 'saman', 'elf']
        if k.startswith('s_'): v['model'] = 'kraliyet_asasi'
        if k.startswith('h_'): v['model'] = 'kask'
        if k.startswith('a_'): v['model'] = {'a_cloth': 'demir_zirh', 'a_leather': 'yelek', 'a_iron': 'yelek', 'a_crimson': 'gogusluk', 'a_gold': 'celik_zirh'}.get(k, 'yelek')
        items[k] = v
    for v in items.values():
        m = v.get('model')
        if v.get('slot') != 'armor' or not m: continue
        if m in ZIRH_ERKEK: v['modelK'] = m; v['model'] = ZIRH_ERKEK[m]
        elif m in ZIRH_KADIN: v['modelK'] = ZIRH_KADIN[m]
    for k_, kd_, *_ in ZIRH_ZINCIR: items[k_]['model'], items[k_]['modelK'] = k_, kd_
    return items


# ---------------------------------------------------------------- yaratıklar
def mob_stats(lv, boss=False):
    hp = 100 + lv * lv * 2.5 + lv * 20
    atk = 8 + lv * 6 + lv * lv * 0.12
    d = {
        'lv': lv, 'hp': int(hp * (27 if boss else 1)), 'atk': int(atk * (1.7 if boss else 1)),      # boss'lar: can x1,35, saldırı x1,2, savunma x1,15 (eskisine göre)
        'def': int(lv * 1.5 * (2.5 if boss else 1)),
        'exp': int((20 + lv * 9 + lv * lv * 0.35) * (15 if boss else 1)),
        'yang': [int((5 + lv * 4) * (10 if boss else 1)), int((15 + lv * 9) * (12 if boss else 1))],
    }
    return d


# (anahtar, ad, seviye, şekil, renk, ölçek, saldırganlık yarıçapı, hız, menzil)
# bütün yaratıklar kullanıcının getirdiği modellerle (kodla çizilen yaratık yok)
MAPS = [
    {'name': 'Atabis Köyü', 'lv': 1, 'theme': 'village_winter', 'village': True,
     # köy hayvanları: gerçek boylarında, uysal (sen vurmadan saldırmazlar)
     # 9. alan: {'model': client/models/mobs/<ad>.glb} – kullanıcının eklediği modeller
     # tavuk ve horoz modelleri küçük olduğu için büyütüldü; vuruş menzili boydan bağımsız ('range')
     # köyde canavar ve metin taşı yok: sadece köy
     'mobs': [], 'stones': 0,
     # köprünün ötesinde kullanıcının boss modelinden düşük seviyeli boss ('n' tane); her haritada tek tür boss
     # Sv. 70-99 sunucusu: köyde boss doğmaz ('n': 0), verisi korunur
     'bosses': [('kaplanadam', 'Kaplan Adam', 8, 'humanoid', '#e67e22', 1.4, {'model': 'kaplan_adam', 'aura': '#ffb347', 'n': 0})]},
    {'name': 'Kızılçam Ormanı', 'lv': 15, 'theme': 'pine_forest',
     'mobs': [('vkurt', 'Vahşi Kurt', 15, 'wolf', '#5a4a3a', 1.15, 10, 5.8, {'model': 'kurt'}),
              ('kkaplan', 'Benekli Kaplan', 17, 'wolf', '#e67e22', 1.1, 8, 5.2, {'model': 'kaplan'}),
              ('kertyavru', 'Ateş Kertenkelesi Yavrusu', 19, 'frog', '#b0362b', 1.0, 8, 4.6, {'model': 'kertenkele'})],
     'bosses': [('cehennemsov', 'Cehennem Şövalyesi', 19, 'humanoid', '#2a2522', 1.35, {'model': 'cehennem_sovalyesi', 'aura': '#ff6a3d', 'n': 2})]},
    {'name': 'Sisli Orman', 'lv': 22, 'theme': 'forest_mist',
     'mobs': [('sisorumcek', 'Sis Kuzgunu', 22, 'flyer', '#5a5e6a', 1.0, 9, 5.5, {'model': 'kuzgun', 'tint': '#8a90a0'}),
              ('golgekurt', 'Gölge Kurdu', 24, 'wolf', '#2c2f3a', 1.15, 11, 6.0, {'model': 'kurt', 'tint': '#5a5f78'}),
              ('agacruhu', 'Ağaç Ruhu', 26, 'golem', '#4a6a35', 1.0, 7, 3.8, {'model': 'yaratik', 'tint': '#7a9a5a'})],
     'bosses': [('suelementi', 'Su Elementali', 26, 'golem', '#4fa3ff', 1.6, {'model': 'su_elementi', 'aura': '#4fa3ff', 'n': 2})]},
    {'name': 'Taş Vadisi', 'lv': 29, 'theme': 'rocky',
     'mobs': [('tasgolem', 'Taş Golem', 29, 'golem', '#8d8a82', 0.9, 7, 3.6, {'model': 'golem'}),
              ('kayaakrep', 'Kaya Kertenkelesi', 31, 'frog', '#6a5a4a', 1.1, 9, 5.0, {'model': 'kertenkele', 'tint': '#9a8a78'}),
              ('haydut', 'Vadi Haydudu', 33, 'humanoid', '#6b4a2e', 1.0, 11, 5.4, {'model': 'savasci', 'tint': '#a07850'})],
     'bosses': [('devgolem', 'Kadim Taş Golem', 33, 'golem', '#8d8a82', 1.7, {'model': 'golem', 'aura': '#9fff7f', 'hitR': 2.6, 'n': 2})]},
    {'name': 'Kuru Çöl', 'lv': 36, 'theme': 'desert_dunes',
     'mobs': [('kumakrep', 'Kum Kertenkelesi', 36, 'frog', '#c9a35a', 1.05, 9, 5.2, {'model': 'kertenkele', 'tint': '#e0c080'}),
              ('colkurt', 'Benekli Sırtlan', 38, 'wolf', '#c9a36a', 1.0, 11, 6.2, {'model': 'sirtlan'}),
              ('solucan', 'Kum Yılanı', 40, 'worm', '#b08a5a', 1.1, 8, 4.4, {'model': 'yilan', 'tint': '#d8b070'})],
     'bosses': [('sirtlanreis', 'Sırtlan Reisi Kahkaha', 40, 'wolf', '#c9a36a', 2.4, {'model': 'sirtlan', 'aura': '#ffb347', 'hitR': 2.4, 'n': 2})]},
    {'name': 'Kızıl Kanyon', 'lv': 43, 'theme': 'desert_canyon',
     'mobs': [('colhaydut', 'Çöl Haydudu', 43, 'humanoid', '#c9a35a', 1.0, 11, 5.6, {'model': 'savasci', 'tint': '#d8b880'}),
              ('mumya', 'Mumya', 45, 'humanoid', '#d9cfb8', 1.0, 8, 3.8, {'model': 'mumya'}),
              ('akbaba', 'Akbaba', 47, 'flyer', '#3a2a1c', 1.0, 12, 6.5, {'model': 'sekreter', 'tint': '#6a5040'})],
     'bosses': [('lavcanavari', 'Lav Canavarı', 47, 'frog', '#b0362b', 2.0, {'model': 'lav_canavari', 'aura': '#ff3b2f', 'breath': '#ff6a3d', 'n': 2})]},
    {'name': 'Kara Bataklık', 'lv': 50, 'theme': 'swamp',
     'mobs': [('kurbaga', 'Boynuzlu Bataklık Kurbağası', 50, 'frog', '#4a6a35', 1.0, 8, 5.0, {'model': 'kurbaga'}),
              ('yilan', 'Zehirli Yılan', 52, 'worm', '#3f7535', 0.9, 10, 5.6, {'model': 'yilan', 'tint': '#6fbf5a'}),
              ('camur', 'Çamur Golemi', 54, 'golem', '#4a3a2a', 1.0, 7, 3.8, {'model': 'golem', 'tint': '#7a6048'})],
     'bosses': [('kurbagakral', 'Kurbağa Kralı Vırak', 54, 'frog', '#4a6a35', 3.2, {'model': 'kurbaga', 'aura': '#9fff7f', 'hitR': 2.6, 'n': 2})]},
    {'name': 'Karlı Dağlar', 'lv': 57, 'theme': 'snow',
     'mobs': [('karkurt', 'Kar Kurdu', 57, 'wolf', '#e8eef2', 1.15, 12, 6.2, {'model': 'kurt', 'tint': '#f0f4ff'}),
              ('buzayi', 'Kar Kaplanı', 59, 'wolf', '#dfe8ee', 1.2, 9, 4.8, {'model': 'kaplan', 'tint': '#eef2ff'}),
              ('yeti', 'Yeti', 61, 'humanoid', '#f4f6f8', 1.25, 9, 4.6, {'model': 'yaratik', 'tint': '#ffffff'}),
              ('mastodont', 'Mastodont', 60, 'golem', '#8a7a6a', 1.0, 8, 4.0, {'model': 'mastodont'})],
     'bosses': [('buzdevi', 'Buz Devi', 61, 'golem', '#9fd8ff', 2.6, {'model': 'su_elementi', 'aura': '#9fd8ff', 'tint': '#bfe6ff', 'hitR': 2.6, 'n': 2})]},
    {'name': 'Buz Mağarası', 'lv': 64, 'theme': 'ice_cave',
     'mobs': [('buzorumcek', 'Buz Yaratığı', 64, 'spider', '#9fd8ff', 1.0, 10, 5.6, {'model': 'uzayli', 'tint': '#a8d8ff'}),
              ('kristalgolem', 'Kristal Golem', 66, 'golem', '#c8d0ff', 1.0, 7, 3.8, {'model': 'golem', 'tint': '#a8c4ff'}),
              ('ayazruhu', 'Ayaz Ruhu', 68, 'ghost', '#e8f4ff', 0.8, 12, 5.8, {'model': 'su_elementi', 'tint': '#e0f0ff'})],
     'bosses': [('ayazkralice', 'Ayaz Kraliçesi', 68, 'ghost', '#7fb3ff', 1.6, {'model': 'buyucu', 'aura': '#7fb3ff', 'tint': '#a8ccff', 'n': 2})]},
    {'name': 'Volkan Eteği', 'lv': 71, 'theme': 'volcanic',
     'mobs': [('atesbocek', 'Ateş Tükürgeci', 71, 'humanoid', '#3d6b38', 1.0, 10, 6.0, {'model': 'ates_tukurgec'}),
              ('lavgolem', 'Lav Golemi', 73, 'golem', '#5a2a1c', 1.05, 7, 3.6, {'model': 'golem', 'tint': '#ff8a5a'}),
              ('korkurt', 'Kor Kurdu', 75, 'wolf', '#c0392b', 1.2, 12, 6.4, {'model': 'kurt', 'tint': '#ff7a5a'}),
              ('cehennemkopegi', 'Cehennem Köpeği', 74, 'wolf', '#8a1a12', 1.0, 12, 6.6, {'model': 'cehennem_kopegi', 'tint': '#6a1c12'})],
     'bosses': [('ejderyavru', 'Ateş Ejderhası', 75, 'dragon', '#c0392b', 1.4, {'model': 'ejder', 'aura': '#ff6a3d', 'breath': '#ff6a3d', 'hitR': 2.4, 'n': 2})]},
    {'name': 'Ejder Kalesi', 'lv': 78, 'theme': 'castle',
     'mobs': [('muhafiz', 'Kale Muhafızı', 78, 'humanoid', '#7d7f86', 1.0, 10, 5.2, {'model': 'kara_sovalye', 'tint': '#c8ccd8'}),
              ('karasovalye', 'Lanetli Şövalye', 80, 'humanoid', '#2a2a2a', 1.0, 11, 5.4, {'model': 'lanetli_sovalye'}),
              ('gargoyl', 'Gargoyl', 82, 'flyer', '#5a5e6a', 1.25, 12, 6.2, {'model': 'kuzgun', 'tint': '#7a7e8a'})],
     'bosses': [('sovalyelord', 'Kara Şövalye Lordu', 82, 'humanoid', '#1a1a1a', 1.5, {'model': 'kara_sovalye', 'aura': '#8a7dff', 'n': 2}),
                ('dortelli', 'Dört Elli Canavar', 84, 'humanoid', '#5a2a3a', 1.0, {'model': 'dort_el', 'tint': '#8a3a52', 'aura': '#ff5a7a', 'hitR': 3.0, 'n': 2})]},
    {'name': 'Lanetli Harabeler', 'lv': 85, 'theme': 'ruins',
     'mobs': [('iskelet', 'Kemik Şövalye', 85, 'humanoid', '#e8e2d0', 1.0, 11, 5.4, {'model': 'kara_sovalye', 'tint': '#e8e2d0'}),
              ('hayalet', 'Hayalet', 87, 'ghost', '#c8d0ff', 1.0, 12, 5.8, {'model': 'su_elementi', 'tint': '#c8b8ff'}),
              ('buyucu', 'Yozlaştırıcı', 89, 'humanoid', '#6c3483', 1.0, 13, 5.0, {'model': 'yozlastirici'})],
     'bosses': [('curukagac', 'Çürük Ağaç Ruhu', 89, 'humanoid', '#5a6a2a', 1.5, {'model': 'curuk_agac', 'aura': '#9aff5a', 'hitR': 2.6, 'n': 2})]},
    {'name': 'İblis Kulesi', 'lv': 92, 'theme': 'demon',
     'mobs': [('iblismuhafiz', 'İblis Muhafız', 92, 'humanoid', '#4a4a8a', 1.0, 11, 5.4, {'model': 'iblis'}),
              ('alevib', 'Alev İblisi', 94, 'ghost', '#ff6a3d', 0.8, 12, 6.0, {'model': 'iblis', 'tint': '#ff8a50'}),
              ('suikastci', 'Solgun Elf Suikastçı', 96, 'humanoid', '#1a1a1a', 1.0, 14, 7.0, {'model': 'solgun_elf'})],
     'bosses': [('iblislord', 'Mor İblis Lordu', 96, 'humanoid', '#6a3a9a', 1.8, {'model': 'iblis_mor', 'aura': '#b06bff', 'hitR': 2.4, 'n': 2})]},
    {'name': 'Ejder Vadisi', 'lv': 99, 'theme': 'dragon_valley',
     'mobs': [('gencejder', 'Genç Ejder', 99, 'dragon', '#3f7535', 0.7, 12, 6.0, {'model': 'ejder', 'tint': '#7fcf6a'}),
              ('ejdermuhafiz', 'Ejder Muhafızı', 101, 'frog', '#ffb347', 2.6, 11, 5.4, {'model': 'kertenkele', 'tint': '#ffc870'}),
              ('ejderbuyucu', 'Ejder Büyücüsü', 103, 'ghost', '#ffb347', 1.1, 13, 5.6, {'model': 'buyucu', 'tint': '#ffc870'})],
     'bosses': [('gokejder', 'Gök Ejderi', 103, 'dragon', '#7fb3ff', 1.9, {'model': 'ejder', 'aura': '#7fb3ff', 'tint': '#1f6fff', 'breath': '#7fb3ff', 'hitR': 3.0, 'n': 2})]},
    {'name': 'Kara Taht', 'lv': 106, 'theme': 'dark_throne',
     'mobs': [('karaasker', 'Kara Ordu Askeri', 106, 'humanoid', '#2a2a2a', 1.0, 12, 5.6, {'model': 'savasci', 'tint': '#5a5a66'}),
              ('karakomutan', 'Kara Ordu Komutanı', 108, 'humanoid', '#4a1a1a', 1.15, 12, 5.6, {'model': 'kara_sovalye', 'tint': '#c86a6a'}),
              ('hiclik', 'Hiçlik Yozlaştırıcısı', 110, 'humanoid', '#3a1a4a', 1.15, 14, 6.0, {'model': 'yozlastirici', 'tint': '#c8a0ff'})],
     'bosses': [('hiclikejder', 'Hiçlik Ejderi', 110, 'dragon', '#3a1a4a', 2.4, {'model': 'ejder', 'aura': '#8a5aff', 'tint': '#3a1a5a', 'breath': '#b06bff', 'hitR': 3.6, 'n': 2}),
                ('golgeejder', 'Gölge Ejder', 112, 'dragon', '#2a1a3a', 1.0, {'model': 'golge_ejder', 'aura': '#6a3aff', 'breath': '#8a5aff', 'hitR': 3.6, 'n': 2})]},
]

# ---------------------------------------------------------------- Sv. 70-99 sunucusu
# Oyunda açık haritalar (bu sırayla geçitlerle bağlı): köy, 3 metin haritası, 2 boss (level atlama) haritası.
# Diğer haritalar ve boss'ları silinmez; 'hidden' olur, yaratık çıkmaz (veriler mobs.json'da kalır).
ACTIVE = [0, 9, 12, 10, 13, 11]   # seviyeye göre: metin 70 -> boss 70 -> metin 80 -> boss 85 -> metin 90
METIN_MAPS = {  # harita sırası -> (ad, en düşük seviye, taş seviye aralığı, eşya kademesi)
    9: ('Volkan Metin Ovası', 70, [70, 79], 10),
    10: ('Kale Metin Meydanı', 80, [80, 89], 11),
    11: ('Lanetli Metin Harabesi', 90, [90, 99], 13),
}
# level atlama haritaları: oyundaki en iyi boss modelleri, çok sayıda, hızlı doğar ve bol tecrübe verir
LEVEL_MAPS = {
    12: ('Boss Vadisi', 70, 'demon', 11, [
        ('lb_ates', 'Ateş Kertenkelesi', 74, 'frog', '#d8402b', 2.4, {'model': 'kertenkele', 'aura': '#ff6a3d', 'tint': '#ff5a3a', 'breath': '#ff6a3d', 'hitR': 2.6, 'n': 3})]),
    13: ('Kadim Boss Vadisi', 85, 'dragon_valley', 13, [
        ('lb_sirtlan', 'Sırtlan Reisi Kahkaha', 87, 'wolf', '#c9a36a', 2.6, {'model': 'sirtlan', 'aura': '#ffb347', 'hitR': 2.6, 'n': 3}),
        ('lb_uzayli', 'Uzaylı Avcı', 88, 'humanoid', '#7fd1a8', 2.4, {'model': 'uzayli', 'aura': '#7fffd4', 'hitR': 3.0, 'n': 3})]),
}
BV_SPOTS = [[103,103],[103,-53],[-53,103],[25,13],[25,93],[33,-55],[89,37],[69,-15],[45,53],[65,89],[105,1],[69,-55]]   # Boss Vadisi'nin 12 eski boss noktası
ALLOWED_BOSSES = {'hisar_lord', 'kaya_golem', 'soytari_orumcek', 'kurt_lord', 'iblis_lord', 'mantar_dev', 'kafatasi_lord', 'gece_lord', 'dev_domuz', 'ates_akrebi', 'fildisi_tarantula', 'kurt_orumcek', 'ayaz_muhafizi', 'zumrut_orumcek', 'chaos', 'humanity', 'cehennem_kurdu', 'mantis', 'bahamut', 'valak', 'b2at', 'b1ates', 'b2alev', 'b2iblis', 'daelithra', 'dragona', 'sakura_ejder', 'galiark', 'gulyabani', 'kobra', 'hiclik', 'ejdermuhafiz', 'noel_boss', 'lb_uzayli', 'lb_sirtlan', 'lb_ates', 'zej_golge', 'zkralice', 'dunyaboss', 'b2golem', 'b2treant', 'b2magma', 'b2cerberus', 'b2kurbaga', 'b2mantar', 'b2orumcek'}   # oyunda kalan tüm boss'lar
KEEP_BOSSES = {'zkralice', 'dunyaboss'}   # olay sistemleri buna bağlı: zindan ve dünya boss'u
# metin haritalarının dev boss'ları: para ve level kasılır (her harita farklı, 3'er tane, çok büyük)
GIANT_BOSSES = {
    9: ('dev_golem', 'Dev Kadim Golem', 76, 'golem', '#8d5a42', 4.2, {'model': 'golem', 'aura': '#ff6a3d', 'tint': '#a0522d', 'hitR': 4.2, 'n': 3, 'giant': True}),
    10: ('dev_cehennem', 'Dev Cehennem Şövalyesi', 86, 'humanoid', '#2a2522', 3.6, {'model': 'cehennem_sovalyesi', 'aura': '#ff3b2f', 'hitR': 3.4, 'n': 3, 'giant': True}),
    11: ('dev_buz', 'Dev Buz Elementali', 96, 'golem', '#6a4aff', 4.6, {'model': 'su_elementi', 'aura': '#b06bff', 'tint': '#7a5aff', 'hitR': 4.4, 'n': 3, 'giant': True}),
}
GIANT_YANG = 1_000_000   # her ölümde kesin 1M Yang
GIANT_LEAF = 0.10        # her yaprak rengi %10
LEVEL_BOSS_EXP = 2.2    # sıradan boss tecrübesinin katı
LEVEL_BOSS_HP = 0.8     # sıradan boss canının katı (hızlı kesilsin)
LEVEL_BOSS_RESPAWN = 40  # saniye

# tek köy var: bütün alışveriş Atabis Köyü'nde (harita sırası -> (iksirler, satılan kademeler))
SHOPS = {
    # kırmızı ve mavi iksirler satıcıda; yeşil iksir sadece metin taşlarından düşer. Eşyalar 9-10. kademe (gerisi evrimle)
    0: (['p_hp2', 'p_hp3', 'p_hp4', 'p_mp2', 'p_mp3', 'p_mp4', 'p_speed', 'kutsama', 'isin_yuzugu', 'tas_cilasi'], [9]),
}

# harita sınırları: köy haritası orta boy, vahşi haritalar büyük
VILLAGE_BOUNDS = [-150, 210]   # ilk köy haritası (diğerlerinden büyük)
# köy haritası: köyün doğusunda köprülü nehir; boss'lar köprünün ötesinde
VILLAGE_RIVER = {'x': 100, 'w': 12, 'bridge': [20, 30]}
VILLAGE_RADIUS = 62
WILD_BOUNDS = [-65, 115]


def tier_for_map(i):
    return min(i + 1, len(TIERS) - 1) if i > 0 else 0


# kullanıcının istediği silmeler: anahtar ya da model (aynı yaratığın başka adla görünümü de gider)
DEL_MOBS = {'vkurt', 'agacruhu', 'solucan', 'colhaydut', 'akbaba', 'muhafiz', 'suikastci', 'zorumcek', 'zzehir', 'yilan', 'buzorumcek', 'kizilkoloss', 'cehennemkopegi'}
DEL_MODELS = {'dort_el', 'cehennem_kopegi', 'curuk_agac', 'uzayli', 'yilan', 'kizil_koloss', 'solgun_elf', 'sekreter'}


def build(items):
    mobs, maps = {}, []
    for i, m in enumerate(MAPS):
        m = dict(m)
        if i in METIN_MAPS:
            m['name'], m['lv'], m['stoneLv'], m['tier'] = METIN_MAPS[i]
            m['mobCount'], m['stones'] = 0, 28      # sadece metin taşları, haritaya dengeli dağılmış
            m['bosses'] = []   # metin haritalarında boss yok
        if i in LEVEL_MAPS:
            m['name'], m['lv'], m['theme'], m['tier'], new = LEVEL_MAPS[i]
            # eski boss'lar ve yaratıklar doğmaz ama verileri kalır
            m['bosses'] = list(new)
            m['mobCount'], m['levelMap'], m['stones'] = 0, True, 0
        if i not in LEVEL_MAPS:
            m['bosses'] = [b for b in m['bosses'] if b[0] in KEEP_BOSSES]
        tier = m.get('tier', tier_for_map(i))
        spawns, bosses = [], []
        # evrimle dönüşen eşyalar (10-14. kademe) hiçbir yerden düşmez; onların yerine 9. kademe temel eşyalar düşer
        ok = lambda v: not v.get('evolved')
        base_t = tier if any(v.get('tier') == tier and ok(v) for v in items.values()) else EVOLVE_FROM
        own = [k for k, v in items.items() if v.get('tier') == base_t and ok(v) and not k.endswith('_L')]
        nxt = [k for k, v in items.items() if v.get('tier') == min(tier + 1, len(TIERS) - 1) and ok(v) and not k.endswith('_L')]
        leg = [k for k, v in items.items() if v.get('tier') == base_t and ok(v) and k.endswith('_L')]
        low = [k for k, v in items.items() if v.get('tier') == max(0, tier - 1) and ok(v) and not k.endswith('_L')]
        for t in m['mobs']:
            if t[0] in DEL_MOBS or (len(t) > 8 and t[8].get('model') in DEL_MODELS): continue
            key, name, lv, shape, color, scale, aggro, speed = t[:8]
            d = mob_stats(lv)
            style = dict(t[8]) if len(t) > 8 else None
            rng = style.pop('range', None) if style else None
            if style:
                d['style'] = style
            d.update({'name': name, 'shape': shape, 'color': color, 'scale': scale, 'aggro': aggro,
                      'speed': speed, 'range': rng or 2.4 * max(1, scale), 'cd': 1600, 'boss': False,
                      'drops': [[k, 0.012] for k in own] + [[k, 0.02] for k in low],
                      'potions': [[('p_hp1' if lv < 15 else 'p_hp2' if lv < 40 else 'p_hp3' if lv < 75 else 'p_hp4'), 0.08],
                                  [('p_mp1' if lv < 15 else 'p_mp2' if lv < 40 else 'p_mp3' if lv < 75 else 'p_mp4'), 0.05]]})
            mobs[key] = d
            if m.get('mobCount', 1):
                spawns.append({'mob': key, 'count': m.get('mobCount', 26 if i == 0 else 20)})
        for key, name, lv, shape, color, scale, style in m['bosses']:
            d = mob_stats(lv, boss=True)
            style = dict(style); hit_r = style.pop('hitR', None)   # çok büyük boss'larda gövde yarıçapı
            copies = style.pop('n', 1)                              # haritada kaç tane
            giant = style.pop('giant', False)
            d.update({'name': name, 'shape': shape, 'color': color, 'scale': scale, 'aggro': 0,
                      'speed': 5.2, 'range': min(3.6, 2.4 * scale), 'cd': 2000, 'boss': True, 'respawn': 120,
                      'drops': [[k, 0.28] for k in own] + [[k, 0.12] for k in nxt] + [[k, 0.035] for k in leg]
                               + [['kanat_isik', 0.003], ['kanat_ibris', 0.002], ['kanat_karanlik', 0.0015], ['kanat_kugu', 0.01], ['pet_kristal_ejder', 0.005], 
                                  ['tac_gumus', 0.006], ['tac_kutsal', 0.003], ['maske_hayalet', 0.004], ['maske_kral', 0.003], ['maske_kemik', 0.002], ['maske_golge', 0.0015]],
                      'potions': [[('p_hp2' if lv < 40 else 'p_hp3' if lv < 75 else 'p_hp4'), 1.0],
                                  [('p_mp2' if lv < 40 else 'p_mp3' if lv < 75 else 'p_mp4'), 1.0],
                                  ['p_green', 0.3], ['p_speed', 0.3], ['efsun_degis', 0.2]],
                      'style': style})
            if hit_r:
                d['hitR'] = hit_r
                d['range'] = hit_r + 1.0
            if giant:
                d['exp'] = int(d['exp'] * 1.5)                # level kasılır (normal boss'un 1,5 katı)
                d['hp'] = int(d['hp'] * 1.6)
                d['atk'] = int(d['atk'] * 1.15)
                d['yang'] = [GIANT_YANG, GIANT_YANG]          # para her zaman 1M
                d['potions'] = d['potions'] + [[k, GIANT_LEAF] for k in ('yaprak_kirmizi', 'yaprak_mavi', 'yaprak_mor')]
                d['respawn'] = 75
                d['giant'] = True
            if m.get('levelMap') and copies:
                d['exp'] = int(d['exp'] * LEVEL_BOSS_EXP)
                d['hp'] = int(d['hp'] * LEVEL_BOSS_HP)
                d['respawn'] = LEVEL_BOSS_RESPAWN
            mobs[key] = d
            bosses.extend([key] * copies)
        lo, hi = VILLAGE_BOUNDS if m.get('village') else WILD_BOUNDS
        entry = {
            'id': i, 'name': m['name'], 'minLevel': m['lv'], 'theme': m['theme'],
            'village': bool(m.get('village')), 'tier': tier, 'seed': 1000 + i * 97,
            'bounds': [lo, hi],
            'spawns': spawns, 'bosses': bosses,
            'stoneDrops': own, 'stones': m.get('stones', 6 if m.get('village') else 5),
            'pumpkin': m.get('pumpkin', 0),
            'spawn': [25, 29] if m.get('village') else [lo + 8, 25],
            'portals': [],
        }
        if i in ACTIVE:
            k = ACTIVE.index(i)
            if k > 0: entry['portals'].append({'to': ACTIVE[k - 1], 'x': lo + 3, 'z': 25})
            if k < len(ACTIVE) - 1: entry['portals'].append({'to': ACTIVE[k + 1], 'x': hi - 3, 'z': 25})
        else:
            # oyunda olmayan eski harita: gizli ve boş (yaratık ve boss verileri mobs.json'da kalır)
            entry.update({'hidden': True, 'retired': True, 'spawns': [], 'bosses': [], 'stones': 0})
        if m.get('stoneLv'):
            entry['stoneLv'] = m['stoneLv']
            if i == 10: entry['ozelTas'] = ['Eter Prizması', 'Lav Damarı', 'Kristal Zırhlı']; entry['ozelPay'] = 0.8; entry['zemin'] = 'bosluk_kaya'; entry['noRoad'] = True   # Kale Metin Meydanı: taşların %80'i kullanıcının üç taşından biri; zemin Void Ground
            if m.get('theme') == 'volcanic': entry['ates'] = 0.4   # Volkan Metin Ovası: taşların %40'ı Ateş Metini (Firestone modeli)
            entry['metin'] = True
        if m.get('levelMap'):
            entry['levelMap'] = True
        if m.get('village'):
            entry['river'] = VILLAGE_RIVER
            entry['villageR'] = VILLAGE_RADIUS
            # Pazar Yeri: köyün batısında; tezgâh yuvaları kuzey ve güney sıralarda (sunucu en yakın boş yuvaya oturtur)
            MKX, MKZ = -2, 34
            entry['market'] = {'x': MKX, 'z': MKZ, 'r': 10,
                               'slots': [[MKX - 7.5 + k * 3, MKZ + sz] for sz in (-7, 7) for k in range(6)]}
            entry['shrine'] = [4, 10]
        if i == 0:
            # Demirci malzemesi (ocak): açık alandaki demircinin (34.5, 17.0) arkasında, demirciye bakar
            entry['decor'] = [['demirci_ocagi', 34.5, 13.3, 0.0]]
        if i == 1:
            # Kızılçam Ormanı: ortasında kullanıcının getirdiği Uyanış Adası modeli (tools/takiglb.py + tools/mapglb.py)
            entry['model'] = {'file': 'ada_koy', 'scale': 70, 'x': 25, 'z': 25}
        if i in SHOPS:
            potions, tiers = SHOPS[i]
            entry['shop'] = {
                'potions': potions,
                'weapons': [k for k, v in items.items() if v['slot'] == 'weapon' and v.get('tier') in tiers and not k.endswith('_L')],
                'armor': [k for k, v in items.items() if v['slot'] in ('armor', 'helmet', 'shoes', 'bracelet', 'earring', 'shield', 'necklace')
                          and v.get('tier') in tiers and not k.endswith('_L')],
                'cosmetics': [k for k, v in items.items() if v.get('giyim')] + [k for k, v in items.items() if v['slot'] in ('wings', 'pet') and v['price'] < 5000000],
            }
        maps.append(entry)
    # balık tutma haritası: yaratık yok, sadece ışınlayıcıyla gelinir
    maps.append({'id': len(maps), 'name': 'Gümüş Göl', 'minLevel': 30, 'theme': 'lake', 'village': False, 'fishing': True,
                 'safe': True, 'tier': 0, 'seed': 4242, 'bounds': [-15, 90], 'spawns': [], 'bosses': [], 'stoneDrops': [], 'stones': 0,
                 'spawn': [25, 22], 'portals': [], 'lake': {'x': 25, 'z': 55, 'r': 26}, 'decor': [],
                 'shop': {'potions': ['yem', 'p_hp1', 'p_mp1'], 'weapons': [], 'armor': []}})
    # krallık savaşı meydanı: sadece savaş sırasında girilir, üç krallığın üssü üç köşede
    # model: kullanıcının getirdiği Nexus Arena; üsler arenanın kuzey meydanında ve iki güney yolunun ucunda
    maps.append({'id': len(maps), 'name': 'Savaş Meydanı', 'minLevel': 20, 'theme': 'arena', 'village': False, 'hidden': True, 'war': True,
                 'tier': 0, 'seed': 5151, 'bounds': [-15, 65], 'spawns': [], 'bosses': [], 'stoneDrops': [], 'stones': 0,
                 'spawn': [25, 24.7], 'portals': [], 'bases': {'1': [24.9, 4.7], '2': [-0.6, 55.2], '3': [49.9, 55.2]},
                 'model': {'file': 'arena', 'scale': 45, 'x': 25, 'z': 25}})
    # grup zindanı: Karanlık Mağara (dalgalar + kraliçe), zindan kapısından girilir
    q = mob_stats(40, boss=True)
    q.update({'name': 'Mağara Golemi', 'shape': 'golem', 'color': '#8d8a82', 'scale': 2.4, 'aggro': 0, 'speed': 4.6, 'range': 6.0, 'cd': 1800,
              'boss': True, 'respawn': 0, 'hitR': 3.2, 'drops': [], 'potions': [['p_hp3', 1.0]], 'style': {'model': 'golem', 'aura': '#c03aff'}})
    q['hp'] = q['hp'] * 3
    mobs['zkralice'] = q
    maps.append({'id': len(maps), 'name': 'Karanlık Mağara', 'minLevel': 30, 'theme': 'dungeon', 'village': False, 'hidden': True, 'dungeon': True,
                 'tier': 4, 'seed': 6161, 'bounds': [-15, 65], 'spawns': [], 'bosses': [], 'stoneDrops': [], 'stones': 0,
                 'spawn': [25, -8], 'portals': []})
    # dünya boss'u: haftada bir (Pazar 21:00) bütün sunucu birlikte vurur; can katılanların gücüne göre büyür
    w = mob_stats(70, boss=True)
    w.update({'name': 'Kadim Lav Ejderi', 'shape': 'bear', 'color': '#5a2a1a', 'scale': 6.5, 'aggro': 0, 'speed': 0, 'range': 9.0, 'cd': 2200,
              'boss': True, 'respawn': 0, 'hitR': 5.2, 'drops': [], 'potions': [], 'worldBoss': True,
              'style': {'model': 'lav_canavari', 'aura': '#ff5a1a', 'breath': '#ff7a2a'}})
    mobs['dunyaboss'] = w
    maps.append({'id': len(maps), 'name': 'Ejder Yuvası', 'minLevel': 10, 'theme': 'volcanic', 'village': False, 'hidden': True, 'worldBoss': True,
                 'tier': 10, 'seed': 7171, 'bounds': [-25, 75], 'spawns': [], 'bosses': [], 'stoneDrops': [], 'stones': 0,
                 'spawn': [25, -14], 'portals': []})
    # Crimson Dragon PvP arenası: etkinlik penceresinden girilir; herkes herkese, bekleme platformu güvenli
    maps.append({'id': len(maps), 'name': 'Crimson Dragon Arenası', 'minLevel': 20, 'theme': 'crimson_arena', 'village': False, 'hidden': True,
                 'pvp': True, 'tier': 0, 'seed': 9191, 'bounds': [-67, 117], 'spawns': [], 'bosses': [], 'stoneDrops': [], 'stones': 0,
                 'spawn': [25, -29], 'arenaSpawns': [[25, -29], [25, 79]], 'waitZone': {'x': -31, 'z': 25, 'r': 13},
                 'portals': [{'to': 13, 'x': 89, 'z': 25}, {'to': 0, 'x': -39, 'z': 25}],
                 'model': {'file': 'crimson_arena', 'lod': 'crimson_arena_lod', 'scale': 1, 'x': 25, 'z': 25, 'noSkirt': True, 'fx': 'crimson'}})
    # Kabak Diyarı: sadece Kabak Şenliği etkinliğinde açılır; lavlı karanlık harita, bütün metinler Kabak Metini
    maps.append({'id': len(maps), 'name': 'Kabak Diyarı', 'minLevel': 20, 'theme': 'kabak', 'village': False, 'hidden': True, 'kabak': True,
                 'tier': 10, 'seed': 3131, 'bounds': [-25, 75], 'spawns': [], 'bosses': [], 'stoneDrops': [], 'stones': 0, 'stoneCount': 14,
                 'stoneLv': [60, 69], 'pumpkin': 1.0, 'spawn': [25, 25], 'portals': []})
    # Kış Ovası: kullanıcının getirdiği kar arazisi (tools/snowmap.py + tools/mapglb.py); kasılmalık boss haritası (Boss Vadisi gibi: hızlı doğar, bol tecrübe)
    kis_tier = 4
    k_own = [k for k, v in items.items() if v.get('tier') == kis_tier and not v.get('evolved') and not k.endswith('_L')]
    k_nxt = [k for k, v in items.items() if v.get('tier') == kis_tier + 1 and not v.get('evolved') and not k.endswith('_L')]
    k_leg = [k for k, v in items.items() if v.get('tier') == kis_tier and not v.get('evolved') and k.endswith('_L')]
    KIS_BOSSES = [
        ('kb_buz', 'Buz Devi', 34, 'golem', '#9fd8ff', 2.8, {'model': 'su_elementi', 'aura': '#9fd8ff', 'tint': '#bfe6ff', 'hitR': 2.8, 'n': 3}),
        ('kb_leopar', 'Kar Leoparı Melezi', 37, 'wolf', '#cfd8e6', 1.5, {'model': 'kar_leopari', 'aura': '#bfe6ff', 'hitR': 2.8, 'n': 3}),
        ('kb_mamut', 'Dev Yünlü Mamut', 39, 'golem', '#8a5a3a', 1.0, {'model': 'yunlu_mamut', 'aura': '#ffd9a0', 'hitR': 3.6, 'n': 2}),
        ('kb_golem', 'Kış Golemi', 40, 'golem', '#8fb6d4', 2.4, {'model': 'golem', 'aura': '#9fd8ff', 'tint': '#a9c8e0', 'hitR': 3.0, 'n': 3}),
    ]
    kis_boss_keys = []
    for key, name, lv, shape, color, scale, style in KIS_BOSSES:
        d = mob_stats(lv, boss=True); style = dict(style); hit_r = style.pop('hitR', None); copies = style.pop('n', 1)
        d.update({'name': name, 'shape': shape, 'color': color, 'scale': scale, 'aggro': 0, 'speed': 5.2, 'range': min(3.6, 2.4 * scale), 'cd': 2000,
                  'boss': True, 'respawn': LEVEL_BOSS_RESPAWN,
                  'drops': [[k, 0.28] for k in k_own] + [[k, 0.12] for k in k_nxt] + [[k, 0.035] for k in k_leg],
                  'potions': [['p_hp2', 1.0], ['p_mp2', 1.0], ['p_green', 0.3], ['p_speed', 0.3], ['efsun_degis', 0.2]], 'style': style})
        d['exp'] = int(d['exp'] * LEVEL_BOSS_EXP); d['hp'] = int(d['hp'] * LEVEL_BOSS_HP)
        if hit_r: d['hitR'] = hit_r; d['range'] = hit_r + 1.0
        mobs[key] = d; kis_boss_keys += [key] * copies
    maps.append({'id': len(maps), 'name': 'Kış Ovası', 'minLevel': 25, 'theme': 'kis_ovasi', 'village': False, 'tier': kis_tier, 'seed': 8181,
                 'levelMap': True, 'bounds': [-35, 85], 'spawns': [], 'bosses': kis_boss_keys, 'stoneDrops': k_own, 'stones': 0,
                 'bossSpots': [[64.5, 22.6], [-14.5, 29.1], [27.5, 64.6], [14.0, -13.4], [32.5, 14.1], [54.5, 51.1], [14.0, 37.6], [41.5, -11.4], [6.0, 12.1], [4.5, 59.1]],
                 'spawn': [25, 25], 'portals': [{'to': 0, 'x': 5, 'z': 25}],
                 'model': {'file': 'kis_ovasi', 'lod': 'kis_ovasi_lod', 'scale': 1, 'x': 25, 'z': 25},
                 'decor': [['karli_dag', 45.1, 124.0, 0.0], ['karli_dag_b', 125.0, 116.8, 2.4], ['karli_dag', 125.3, 36.5, 4.8], ['karli_dag_b', 143.0, -41.6, 0.92], ['karli_dag', 71.1, -76.0, 3.32], ['karli_dag_b', 1.6, -90.7, 5.72], ['karli_dag', -60.6, -53.5, 1.84], ['karli_dag_b', -92.2, 11.5, 4.24], ['karli_dag', -76.0, 82.0, 0.36], ['karli_dag_b', -28.9, 143.0, 2.76], ['buz_asasi', 37.2, 30.9, -2.02], ['buz_yuvasi', 64.5, -3.0, 0.0], ['buz_yuvasi', 61.9, 39.2, 1.7], ['buz_yuvasi', 68.3, 67.5, 3.4], ['buz_yuvasi', 63.9, -19.8, 5.1], ['buz_yuvasi', -18.6, -17.9, 0.52], ['buz_yuvasi', 44.4, -20.5, 2.22], ['buz_yuvasi', -15.4, 70.3, 3.92], ['buz_yuvasi', 19.0, 7.9, 5.62], ['buz_yuvasi', 19.6, 46.4, 1.04]]})   # 9.411 kullanıcının karlı dağı ve buz yuvaları
    # Kum Denizi: çöl haritası (tools/gen_data.py'de koordinatlar; istemci buildDesertRealm ile çizer, sunucu spawnZones ile yaratık doğurur)
    # Mevcut Kuru Çöl / Kızıl Kanyon yaratıkları kullanılır (mumya, sırtlan, akbaba vb.); bölgesel doğma + boss alanı
    ds_tier = 5
    ds_own = [k for k, v in items.items() if v.get('tier') == ds_tier and not v.get('evolved') and not k.endswith('_L')]
    DS_BOSSES = [   # çöl boss'ları: kurbağa ve kaplumbağa (iki çeşit)
        ('col_kurbaga', 'Çöl Kurbağa Kralı', 44, 'frog', '#7a8a3a', 3.0, {'model': 'kurbaga', 'tint': '#c9b36a', 'aura': '#ffd36a', 'hitR': 2.8}),
        ('col_kaplumbaga', 'Kadim Çöl Kaplumbağası', 48, 'golem', '#6a7a3a', 2.6, {'model': 'kaplumbaga', 'aura': '#9fff7f', 'hitR': 3.2}),
    ]
    ds_nxt = [k for k, v in items.items() if v.get('tier') == ds_tier + 1 and not v.get('evolved') and not k.endswith('_L')]
    ds_leg = [k for k, v in items.items() if v.get('tier') == ds_tier and not v.get('evolved') and k.endswith('_L')]
    for key, name, lv, shape, color, scale, style in DS_BOSSES:
        d = mob_stats(lv, boss=True); style = dict(style); hit_r = style.pop('hitR', None)
        d.update({'name': name, 'shape': shape, 'color': color, 'scale': scale, 'aggro': 0, 'speed': 5.2, 'range': min(3.6, 2.4 * scale), 'cd': 2000,
                  'boss': True, 'respawn': 120,
                  'drops': [[k, 0.28] for k in ds_own] + [[k, 0.12] for k in ds_nxt] + [[k, 0.035] for k in ds_leg],
                  'potions': [['p_hp2', 1.0], ['p_mp2', 1.0], ['p_green', 0.3], ['p_speed', 0.3], ['efsun_degis', 0.2]], 'style': style})
        if hit_r: d['hitR'] = hit_r; d['range'] = hit_r + 1.0
        mobs[key] = d
    DESERT = {
        'village': [-8, 25, 15],                       # Sarı Kum Köyü: x, z, yarıçap (güvenli, yaratık doğmaz)
        'oasis': [20, 50, 6.5],                        # vaha gölü
        'temples': [[42, -3, 'main'], [72, 62, 'ruin']],
        'cave': [8, -16],                              # mağara / zindan girişi (dağın içinde)
        'arena': [66, 25, 15],                         # boss savaş alanı
        'camp': [-18, 72],                             # haydut kampı
        'mountains': [[-30, -26, 9], [-18, -29, 11], [-4, -30, 10], [8, -31, 12], [24, -31, 11], [38, -29, 9], [52, -31, 12], [66, -30, 10], [80, -28, 9],
                      [-32, 80, 8], [-14, 82, 9], [10, 83, 8], [40, 83, 9], [66, 82, 8], [82, 78, 9], [82, 4, 8], [83, 48, 8], [-33, 4, 7], [-33, 46, 7]],
    }
    ds_spawns = [('kumakrep', 10, [0, 62, 16]), ('colkurt', 6, [20, 50, 10]), ('mumya', 9, [42, 0, 13]), ('mumya', 6, [72, 62, 11]), ('kumakrep', 8, [34, 76, 10])]
    maps.append({'id': len(maps), 'name': 'Kum Denizi', 'minLevel': 36, 'theme': 'desert_realm', 'village': False, 'tier': ds_tier, 'seed': 7373,
                 'camClamp': True, 'bounds': [-35, 85], 'desert': DESERT,
                 'spawns': [{'mob': k, 'count': n, 'zone': z} for k, n, z in ds_spawns],
                 'bosses': ['col_kurbaga', 'col_kurbaga', 'col_kaplumbaga', 'col_kaplumbaga'], 'bossSpots': [[58, 25], [70, 16], [70, 34], [64, 25]],
                 'noSpawn': [[-8, 25, 17], [-27, 25, 10], [20, 50, 7]],
                 'stoneDrops': ds_own, 'stones': 0, 'spawn': [-27, 25], 'portals': [{'to': 0, 'x': -32, 'z': 25}],
                 'npcList': [{'kind': 'potions', 'name': 'Vaha Tüccarı', 'x': -4, 'z': 19}, {'kind': 'blacksmith', 'name': 'Çöl Demircisi', 'x': -13, 'z': 31},
                             {'kind': 'dungeon', 'name': 'Zindan Bekçisi', 'x': 8, 'z': -9}],
                 'shop': {'potions': ['p_hp2', 'p_hp3', 'p_mp2', 'p_mp3', 'p_speed'], 'weapons': [], 'armor': []}})
    # Çöl Ovası: kullanıcının çöl modeli görünümü (turuncu kum, kuru ağaçlar); Kum Denizi yaratıkları, açık arazi
    maps.append({'id': len(maps), 'name': 'Çöl Ovası', 'minLevel': 36, 'theme': 'col_ovasi', 'village': False, 'tier': ds_tier, 'seed': 9191,
                 'camClamp': True, 'bounds': [-35, 85],
                 'spawns': [{'mob': k, 'count': n, 'zone': z} for k, n, z in [('kumakrep', 10, [15, 10, 16]), ('colkurt', 8, [55, 40, 14]), ('kumakrep', 8, [10, 60, 13]),
                                                                                ('mumya', 8, [60, 5, 13]), ('mumya', 6, [30, 45, 15]), ('colkurt', 6, [45, 70, 11])]],
                 'bosses': ['col_kurbaga', 'col_kurbaga', 'col_kaplumbaga', 'col_kaplumbaga'], 'bossSpots': [[70, 25], [75, 40], [75, 10], [72, 32]],
                 'noSpawn': [[-27, 25, 10]], 'stoneDrops': ds_own, 'stones': 0, 'spawn': [-27, 25], 'portals': [{'to': 0, 'x': -32, 'z': 25}]})
    # Gölge Ejder Mağarası: ejderha ayrı, zindan gibi bir haritada TEK başına durur; çok zor ölür, içinden iksir, yaprak ve bol Yang çıkar
    zd = mob_stats(99, boss=True)
    zd.update({'name': 'Gölge Ejder', 'shape': 'dragon', 'color': '#2a1a3a', 'scale': 1.6, 'aggro': 0, 'speed': 5.4, 'range': 5.0, 'cd': 1700,
               'boss': True, 'respawn': 900, 'hitR': 4.2, 'worldBoss': False,
               'hp': int(zd['hp'] * 9), 'atk': int(zd['atk'] * 1.35), 'def': int(zd['def'] * 1.4), 'exp': int(zd['exp'] * 4),
               'yang': [3_000_000, 5_000_000],
               'drops': [['kutsama', 0.8], ['efsun', 0.7], ['kanat_isik', 0.01], ['pet_kristal_ejder', 0.02]],
               'potions': [['p_hp4', 1.0], ['p_mp4', 1.0], ['p_green', 1.0], ['p_speed', 1.0], ['el_guc', 0.5], ['el_savun', 0.5], ['el_can', 0.5], ['el_hiz', 0.5],
                           ['yaprak_kirmizi', 0.85], ['yaprak_mavi', 0.85], ['yaprak_mor', 0.85], ['efsun_degis', 0.6]],
               'style': {'model': 'golge_ejder', 'aura': '#6a3aff', 'breath': '#8a5aff'}})
    mobs['zej_golge'] = zd
    zid = len(maps)
    maps.append({'id': zid, 'name': 'Gölge Ejder Mağarası', 'minLevel': 90, 'theme': 'dark_throne', 'village': False, 'tier': 13, 'seed': 6767,
                 'bounds': [-15, 85], 'spawns': [], 'bosses': ['zej_golge'], 'bossSpots': [[55, 25]], 'stoneDrops': [], 'stones': 0,
                 'spawn': [-5, 25], 'portals': [{'to': 11, 'x': -12, 'z': 25}]})
    maps[11]['portals'].append({'to': zid, 'x': WILD_BOUNDS[1] - 3, 'z': 25, 'label': 'Gölge Ejder Mağarası'})
    # Slavica Köyü: kullanıcının Slavica .blend kataloğundan kurulan köy (tools/blend/village.py); yaratıksız, güvenli; NPC'ler meydanda.
    # Model gerçek boyutta (scale 1), merkez (25,25); dünya x = 25 + blender x, dünya z = 25 - blender y
    maps.append({'id': len(maps), 'name': 'Slavica Köyü', 'minLevel': 1, 'theme': 'slavica', 'village': False, 'safe': True, 'tpOk': True, 'tier': 0, 'seed': 5151,
                 'bounds': [-35, 85], 'spawns': [], 'bosses': [], 'stoneDrops': [], 'stones': 0, 'spawn': [25, 20],
                 'portals': [{'to': 0, 'x': 25, 'z': 80}],
                 'npcList': [{'kind': 'potions', 'name': 'Market (İksir)', 'x': 21, 'z': 29}, {'kind': 'weapons', 'name': 'Silahçı', 'x': 24, 'z': 29},
                             {'kind': 'armor', 'name': 'Zırhçı', 'x': 27, 'z': 29}, {'kind': 'blacksmith', 'name': 'Demirci', 'x': 30, 'z': 29},
                             {'kind': 'depot', 'name': 'Depo', 'x': 21, 'z': 23}, {'kind': 'stable', 'name': 'Seyis', 'x': 24, 'z': 23},
                             {'kind': 'teleport', 'name': 'Işınlayıcı', 'x': 27, 'z': 23}, {'kind': 'cosmetics', 'name': 'Kostümcü', 'x': 30, 'z': 23}],
                 'model': {'file': 'slavica_koy', 'scale': 1, 'x': 25, 'z': 25, 'noSkirt': True}})
    # Taş Ocağı: yaratık yok; normal taşlar kazmayla kırılır, her taştan %7,5 Taş Cilası çıkar. Köydeki ışınlayıcıdan gidilir
    maps.append({'id': len(maps), 'name': 'Taş Ocağı', 'minLevel': 1, 'theme': 'rocky', 'village': False, 'quarry': True,
                 'tier': 0, 'seed': 5757, 'bounds': [-15, 65], 'spawns': [], 'bosses': [], 'stoneDrops': [], 'stones': 22,
                 'spawn': [25, 25], 'portals': [], 'npcList': [{'kind': 'teleport', 'name': 'Işınlayıcı', 'x': 29, 'z': 21}]})
    # Ejder Çukuru: kullanıcının getirdiği iki ejderha (Cehennem Ejderi ve dik duran Karanlık Kraliçe Ejderi) tek haritada boss; Lanetli Metin Harabesi'nden geçit
    boss_drops = [['kutsama', 0.8], ['efsun', 0.7], ['kanat_isik', 0.01], ['pet_kristal_ejder', 0.02]]
    boss_pots = [['p_hp4', 1.0], ['p_mp4', 1.0], ['p_green', 1.0], ['p_speed', 1.0], ['el_guc', 0.5], ['el_savun', 0.5], ['el_can', 0.5], ['el_hiz', 0.5],
                 ['yaprak_kirmizi', 0.85], ['yaprak_mavi', 0.85], ['yaprak_mor', 0.85], ['efsun_degis', 0.6]]
    for key, name, lv, color, mult, rng, hit, yang, style in (
            ('ej_demon', 'Cehennem Ejderi', 104, '#5a1a14', 7, 5.5, 3.8, [2_500_000, 4_000_000], {'model': 'demon_ejder', 'aura': '#ff4a1a', 'breath': '#ff4a10', 'hitR': 3.8, 'n': 2}),
            ('ej_cadi', 'Karanlık Kraliçe Ejderi', 108, '#2e2535', 8, 8.0, 6.0, [3_000_000, 5_000_000], {'model': 'cadi_ejder', 'aura': '#8a5aff', 'breath': '#6aff4a', 'hitR': 6.0, 'n': 2})):
        b = mob_stats(lv, boss=True)
        b.update({'name': name, 'shape': 'dragon', 'color': color, 'scale': 1.0, 'aggro': 0, 'speed': 4.6, 'range': rng, 'cd': 1800, 'boss': True, 'respawn': 900,
                  'hitR': hit, 'worldBoss': False, 'hp': int(b['hp'] * mult), 'atk': int(b['atk'] * 1.3), 'def': int(b['def'] * 1.4), 'exp': int(b['exp'] * 4),
                  'yang': yang, 'drops': boss_drops, 'potions': boss_pots, 'style': style})
        mobs[key] = b
    ecid = len(maps)
    maps.append({'id': ecid, 'name': 'Ejder Çukuru', 'minLevel': 95, 'theme': 'dark_throne', 'village': False, 'tier': 13, 'seed': 7373,
                 'bounds': [-15, 105], 'spawns': [], 'bosses': ['ej_demon', 'ej_cadi'], 'bossSpots': [[45, 25], [85, 25]], 'stoneDrops': [], 'stones': 0,
                 'spawn': [-5, 25], 'portals': [{'to': 11, 'x': -12, 'z': 25}]})
    maps[11]['portals'].append({'to': ecid, 'x': WILD_BOUNDS[1] - 3, 'z': 55, 'label': 'Ejder Çukuru'})
    # Noel Baba Diyarı: sadece Noel Baba Avı etkinliğinde açılır; 3 Noel Baba aynı haritada rastgele yerlere ışınlanır, ganimetleri ot ve hediyedir
    nb = mob_stats(52, boss=True)
    nb_own = [k for k, v in items.items() if v.get('tier') == 6 and not v.get('evolved') and not k.endswith('_L')]
    nb.update({'name': 'Noel Baba', 'shape': 'golem', 'color': '#d8332b', 'scale': 1.0, 'aggro': 0, 'speed': 5.0, 'range': 3.4, 'cd': 1900, 'boss': True,
               'respawn': 90, 'hitR': 2.4, 'teleport': 9000, 'hp': int(nb['hp'] * 3), 'exp': int(nb['exp'] * 2),
               'drops': [[k, 0.9] for k in ('ot_sifa', 'ot_guc', 'ot_ruh')] + [[k, 0.5] for k in ('ot_zumrut', 'ot_altin', 'ot_alev', 'ot_kaya', 'ot_kan', 'ot_bulut')]
                        + [[k, 0.15] for k in nb_own] + [['sandik_orman', 0.25], ['sandik_ay', 0.05]],
               'potions': [['p_hp3', 1.0], ['p_mp3', 1.0], ['p_green', 0.3], ['efsun_degis', 0.15]],
               'style': {'model': 'noelbaba_yuru', 'aura': '#ff4a4a'}})
    mobs['noel_boss'] = nb
    maps.append({'id': len(maps), 'name': 'Noel Baba Diyarı', 'minLevel': 25, 'theme': 'kis_ovasi', 'village': False, 'hidden': True, 'noel': True, 'tier': 6,
                 'seed': 8182, 'levelMap': True, 'bounds': [-35, 85], 'spawns': [], 'bosses': ['noel_boss'] * 3, 'stoneDrops': [], 'stones': 0,
                 'bossSpots': [[64.5, 22.6], [-14.5, 29.1], [27.5, 64.6], [14.0, -13.4], [32.5, 14.1], [54.5, 51.1], [14.0, 37.6], [41.5, -11.4], [6.0, 12.1], [4.5, 59.1]],
                 'spawn': [25, 25], 'portals': [{'to': 0, 'x': 5, 'z': 25}],
                 'model': {'file': 'kis_ovasi', 'lod': 'kis_ovasi_lod', 'scale': 1, 'x': 25, 'z': 25}, 'decor': []})
    # Demirci Köyü (herkes Işınlanma Yüzüğü ile gider): kuru çimen zemin, demirci evi ve arkasında ayrı demirci ocağı
    # ateş vuruşlu taş golem: yere eliyle sertçe vurur, yerden ateş çıkar (istemci style.fireSlam)
    fg = dict(mobs['tasgolem']); fg['name'] = 'Ateş Vuruşlu Taş Golem'; fg['style'] = {'model': 'golem', 'fireSlam': True, 'tint': '#d8b090'}; fg['scale'] = 1.75
    fg['range'] = 3.2; fg['cd'] = 2400; fg['hp'] = int(fg['hp'] * 1.4)
    mobs['ateskolem'] = fg
    # Boss Vadisi 2: oyuncuların kasıldığı büyük harita (Demirci Köyü'nden dönüştü): ateş golemleri, büyük kurbağalar, iki boss
    fr = dict(mobs['kurbaga']); fr['scale'] = 2.6; fr['range'] = 3.6; fr['hp'] = int(fr['hp'] * 1.3); mobs['kurbaga2'] = fr
    bg = dict(fg); bg.update({'name': 'Kadim Ateş Golemi', 'scale': 3.6, 'hp': fg['hp'] * 12, 'atk': int(fg['atk'] * 1.4), 'boss': True, 'respawn': 120, 'hitR': 3.4, 'range': 4.4, 'aggro': 9,
                              'style': {'model': 'golem', 'fireSlam': True, 'tint': '#d8b090', 'aura': '#ff6a3d'}}); mobs['b2golem'] = bg
    bf = dict(mobs['kurbaga']); bf.update({'name': 'Boynuzlu Kurbağa Reisi', 'scale': 2.6, 'hp': bf['hp'] * 12, 'atk': int(bf['atk'] * 1.4), 'boss': True, 'respawn': 120, 'hitR': 2.4, 'range': 3.6, 'aggro': 9,
                                           'style': {'model': 'kurbaga', 'aura': '#9fff7f'}}); mobs['b2kurbaga'] = bf
    bm = dict(mobs['kurbaga']); bm.update({'name': 'Mantar Muhafızı', 'scale': 2.2, 'hp': bm['hp'] * 14, 'atk': int(bm['atk'] * 1.5), 'boss': True, 'respawn': 120, 'hitR': 2.2, 'range': 3.4, 'aggro': 11,
                                           'style': {'model': 'mantar', 'aura': '#c77dff'}}); mobs['b2mantar'] = bm   # girişin bekçisi: iskeletli, animasyonlu mantar yaratığı
    bo = dict(mobs['kurbaga']); bo.update({'name': 'Şeytani Örümcek', 'scale': 2.2, 'hp': bo['hp'] * 14, 'atk': int(bo['atk'] * 1.5), 'boss': True, 'respawn': 120, 'hitR': 2.2, 'range': 3.4, 'aggro': 11,
                                           'style': {'model': 'orumcek', 'aura': '#ff4d3d'}}); mobs['b2orumcek'] = bo; bo['treant'] = True; bo['bossCfg'] = {'theme': 'claw', 'rooted': False, 'fw': 2.6, 'dmg': 0.7}; bm['treant'] = True; bm['bossCfg'] = {'theme': 'poison', 'rooted': False, 'fw': 4.0, 'dmg': 0.7}   # girişin ikinci bekçisi
    bh = dict(mobs['kurbaga']); bh.update({'name': 'Kızıl Savaş Atı', 'scale': 2.4, 'hp': bh['hp'] * 14, 'atk': int(bh['atk'] * 1.5), 'boss': True, 'respawn': 120, 'hitR': 2.4, 'range': 3.6, 'aggro': 12,
                                           'style': {'model': 'tekboynuz', 'aura': '#ff8a3a'}}); mobs['b2at'] = bh; bh.setdefault('drops', []).append(['savasati_muhru', 0.08]); bh['treant'] = True; bh['bossCfg'] = {'theme': 'fire', 'rooted': False, 'dash': True, 'fw': 3.2, 'dmg': 0.75}   # ileri hamle (dash) yapan atlı boss
    # Boss Vadisi'nin istenen boss'ları: Ateş Tükürgeci, Alev İblisi, İblis Muhafızı (hepsi büyütülmüş iskeletli boss'lar; saldırı yapay zekâsını aşağıdaki genel döngü verir)
    for key, src, nm, aura in (('b1ates', 'atesbocek', 'Ateş Tükürgeci', '#ff6a3d'), ('b2alev', 'alevib', 'Alev İblisi', '#ff5a2a'), ('b2iblis', 'iblismuhafiz', 'İblis Muhafızı', '#b06bff')):
        bb = json.loads(json.dumps(mobs[src])); bb.update({'name': nm, 'scale': round(bb.get('scale', 1.0) * 2.0, 2), 'hp': bb['hp'] * 14, 'atk': int(bb['atk'] * 1.5), 'boss': True, 'respawn': 120, 'hitR': 2.6, 'range': max(3.4, bb.get('range', 3.0) * 1.4), 'aggro': 11})
        bb['style'] = dict(bb.get('style') or {}, aura=aura); mobs[key] = bb
    mobs['b2kurbaga']['name'] = 'Boynuzlu Bataklık Kurbağası'
    tr = dict(mobs['b2golem']); tr.update({'name': 'Treant, Kadim Orman Devi', 'scale': 1.0, 'hp': int(fg['hp'] * 16), 'atk': int(fg['atk'] * 1.5), 'respawn': 150, 'hitR': 3.6, 'range': 5.5, 'aggro': 14, 'speed': 2.6,
                                           'treant': True, 'style': {'model': 'treant', 'aura': '#7dff6a'}}); mobs['b2treant'] = tr
    mg = dict(mobs['b2golem']); mg.update({'name': 'Magma Elementali', 'scale': 1.0, 'hp': int(fg['hp'] * 16), 'atk': int(fg['atk'] * 1.5), 'respawn': 150, 'hitR': 3.4, 'range': 5.5, 'aggro': 14, 'speed': 2.8,
                                           'treant': True, 'bossCfg': {'theme': 'fire', 'rooted': False, 'fw': 0.6}, 'style': {'model': 'magmael', 'aura': '#ff7a2a'}}); mobs['b2magma'] = mg
    cb = dict(mobs['b2golem']); cb.update({'name': 'Cerberus, Cehennem Bekçisi', 'scale': 1.0, 'hp': int(fg['hp'] * 16), 'atk': int(fg['atk'] * 1.5), 'respawn': 150, 'hitR': 3.2, 'range': 4.6, 'aggro': 16, 'speed': 4.4,
                                           'treant': True, 'bossCfg': {'theme': 'dark', 'rooted': False, 'dash': True}, 'style': {'model': 'cerberus', 'aura': '#a05aff'}}); mobs['b2cerberus'] = cb
    maps.append({'id': len(maps), 'name': 'Boss Vadisi 2', 'minLevel': 1, 'theme': 'forge_village', 'village': False,
                 'tier': 0, 'seed': 8181, 'bounds': [-95, 145], 'spawns': [{'mob': 'ateskolem', 'count': 18}, {'mob': 'kurbaga2', 'count': 22}],
                 'bosses': ['b2orumcek'] * 3 + ['b2alev'] * 3 + ['b2iblis'] * 3 + ['b2kurbaga'] * 3 + ['b2at'], 'stoneDrops': [], 'stones': 0, 'noSpawn': [[25, 14, 22]],
                 'bossSpots': [[25, 24], [18, 25], [133, 133], [133, -83], [-83, 133], [25, 15], [25, 127], [29, -85], [125, 15], [81, 75], [81, -37], [25, 71], [77, 135], [133, 67]],   # 1. nokta: girişte Mantar Muhafızı, 2.: Şeytani Örümcek; kalanlar eski otomatik noktalar (aynı sırayla)
                 'spawn': [25, 14], 'portals': [], 'decor': []})
    # Tapınak Meydanı: kullanıcının getirdiği oyulmuş daire tapınak; güvenli, yaratıksız; Işınlayıcı ile girilip çıkılır (mevcut haritaların kimlikleri değişmez: sona eklenir)
    maps.append({'id': len(maps), 'name': 'Tapınak Meydanı', 'minLevel': 1, 'theme': 'ruins', 'village': False, 'safe': True, 'tpOk': True,
                 'tier': 0, 'seed': 1122, 'bounds': [-35, 85], 'spawns': [], 'bosses': [], 'stoneDrops': [], 'stones': 0, 'spawn': [25, 25], 'portals': [],
                 'npcList': [{'kind': 'teleport', 'name': 'Işınlayıcı', 'x': 25, 'z': 31}],
                 'model': {'file': 'tapinak', 'scale': 3, 'x': 25, 'z': 25, 'noSkirt': True}})
    # Valak Vadisi: kullanıcının getirdiği kayalık vadi haritası; ortasında boss Valak. Girişte Işınlayıcı (çıkış için).
    maps.append({'id': len(maps), 'name': 'Valak Vadisi', 'minLevel': 100, 'theme': 'ruins', 'village': False, 'tpOk': True, 'tier': 13, 'seed': 3344, 'bounds': [-70, 120],
                 'spawns': [], 'bosses': ['valak', 'mantis', 'bahamut', 'cehennem_kurdu', 'cehennem_kurdu', 'cehennem_kurdu', 'humanity', 'chaos'], 'bossSpots': [[25, 25], [-15, -15], [25, 65], [55, 35], [-5, -15], [45, -5], [85, 35], [60, 70]], 'stoneDrops': [], 'stones': 0, 'spawn': [25, 85], 'portals': [],
                 'npcList': [{'kind': 'teleport', 'name': 'Işınlayıcı', 'x': 25, 'z': 80}],
                 'model': {'file': 'valak_vadisi', 'scale': 2.5, 'x': 25, 'z': 25, 'noSkirt': True}})
    # Treant'ta eklenen telegraflı boss savaşı (yerde uyarı, alev/ışık efektli yetenekler, öfke modu) tüm boss'lara da verilir.
    # Hariç: dünya boss'u, zindan kraliçesi, ışınlanan Noel boss'u (kendi yapay zekâları var), zaten Treant tarzı olanlar.
    AUTO_BOSS_AI = False   # istenen: tüm boss'lar kendi doğal vuruşunu yapar (otomatik sütun/ışın/yer telegrafı yok)
    SKIP_AI = {'dunyaboss', 'zkralice', 'noel_boss'}
    BEAST_MODELS = {'sirtlan', 'kar_leopari', 'yunlu_mamut', 'kurbaga', 'kaplumbaga', 'kertenkele', 'golge_ejder', 'demon_ejder', 'cadi_ejder'}
    for k, d in mobs.items():
        if not d.get('boss') or d.get('treant') or d.get('worldBoss') or k in SKIP_AI or d.get('teleport'): continue
        if AUTO_BOSS_AI is False or (d.get('style') or {}).get('model') in BEAST_MODELS: continue   # hayvan/ejder boss'lar sütun-ışın yerine kendi doğal ısırık/pençe vuruşunu yapar
        aura = str((d.get('style') or {}).get('aura', '')).lstrip('#')
        warm = len(aura) == 6 and int(aura[0:2], 16) > 0xb0 and int(aura[4:6], 16) < 0x90
        d['treant'] = True; d['bossCfg'] = {'theme': 'fire' if warm or not aura else 'dark', 'rooted': False, 'dmg': 0.7}
    # boss'lar uzaktan değil yakından vurur: menzil gövde boyuna göre kısılır (menzilli/nefesli/dünya boss'ları hariç)
    for k, d in mobs.items():
        if not d.get('boss') or d.get('treant') or k in ('dunyaboss', 'zkralice', 'ej_cadi', 'ej_demon', 'noel_boss', 'ejdermuhafiz'): continue
        st = d.get('style') or {}
        if st.get('breath') or st.get('inferno') or st.get('hitR') or d.get('range') is None: continue
        d['range'] = round(min(d['range'], max(1.8, 0.9 + 0.55 * (d.get('scale') or 1.0))), 1)
    if 'b2golem' in mobs and mobs['b2golem'].get('bossCfg'): mobs['b2golem']['bossCfg']['fw'] = 3.0   # golem yumrukları ~3 m önde yere iner
    for m in maps:   # silinen haritalar: kimse giremez, yaratık doğmaz (harita numaraları kaymasın diye kayıt kalır)
        if m['name'] in ('Kum Denizi', 'Çöl Ovası', 'Noel Baba Diyarı'):
            m.update({'hidden': True, 'spawns': [], 'bosses': [], 'bossSpots': [], 'portals': [], 'stones': 0, 'removed': True})
    return mobs, maps


# ---------------------------------------------------------------- beceriler
# 5. seviyede açılır; her seviyede 1 puan; beceri seviyesi 1-17, sonra M1-M3 (18-20)
def sk(key, name, desc, target, mp, mpLv, cd, color, **kw):
    d = {'key': key, 'name': name, 'desc': desc, 'target': target, 'mp': mp, 'mpLv': mpLv, 'cd': cd, 'color': color}
    d.update(kw)
    return d

SKILLS = {
    'savasci': [
        sk('s_ucluk', 'Kartal Pençesi', 'Önündeki düşmanlara üç yönlü güçlü bir kesik.', 'front', 15, 3, 6, '#ff6a5a', radius=5, mult=1.6, multLv=0.12, combo=1),
        sk('s_firtina', 'Kasırga', 'Havaya sıçrayıp dönerek yere çakılır; çevresindekileri biçer ve 1 saniye sersemletir.', 'aoe', 25, 4, 10, '#ff7a2a', radius=4.5, mult=1.3, multLv=0.1, combo=1, stun=1.2),
        sk('s_hamle', 'Yıldırım Atılışı', 'İleri atılır, vardığı yerdeki düşmanlara vurur.', 'dash', 20, 3, 12, '#ff5a1a', radius=3, dist=7, mult=1.8, multLv=0.14, combo=2),
        sk('s_demir', 'Tunç Deri', '60 saniye savunmanı artırır.', 'self', 30, 3, 60, '#ffb02e', buff={'stat': 'def', 'base': 10, 'perLv': 4, 'dur': 60}),
        sk('s_ofke', 'Öfke', 'Çömelip kükrer; 30 saniye saldırı gücünü, saldırı hızını ve hareket hızını artırır (Metin2 Şövalye öfkesi).', 'self', 40, 3, 60, '#ff2a1a', buff={'stat': 'atk', 'base': 15, 'perLv': 6, 'dur': 30, 'extra': {'atkspeed': 15, 'movespeed': 10}}),
    ],
    'ninja': [
        sk('n_golge', 'Gölge Darbesi', 'Hedefin arkasına sıçrar; her zaman kritik vuran, kısa süre sersemleten sinsi bir darbe.', 'single', 18, 3, 7, '#3fe0ff', range=4.8, mult=2.0, multLv=0.15, crit=True, combo=2, stun=0.8),
        sk('n_zehir', 'Zehirli Hançer', 'Vurur ve 8 saniye zehirler.', 'single', 15, 2, 9, '#6fd36f', range=4.8, mult=1.0, multLv=0.06, dot={'mult': 0.45, 'multLv': 0.05, 'sec': 8}, combo=0),
        sk('n_yagmur', 'Hançer Yağmuru', 'Çevresine hançer yağdırır.', 'aoe', 28, 4, 12, '#3fe0ff', radius=5, mult=1.2, multLv=0.1, combo=1),
        sk('n_adim', 'Kaçış Adımı', '30 saniye hareket hızını, saldırı hızını ve saldırı gücünü artırır.', 'self', 25, 2, 45, '#7be08f', buff={'stat': 'movespeed', 'base': 15, 'perLv': 1, 'dur': 30, 'extra': {'atkspeed': 10, 'atk': 40}}),
    ],
    'sura': [
        sk('u_kara', 'Karanlık Kılıç', '60 saniye saldırı gücünü artırır.', 'self', 30, 3, 60, '#8e44ad', buff={'stat': 'atk', 'base': 8, 'perLv': 5, 'dur': 60}),
        sk('u_emme', 'Ruh Emme', 'Vurduğu hasarın %30\'u kadar can çalar.', 'single', 20, 3, 8, '#b06bff', range=5.5, mult=1.7, multLv=0.12, lifesteal=0.3, combo=2),
        sk('u_alev', 'Kara Alev', 'Çevresini kara alevlerle yakar.', 'aoe', 35, 5, 12, '#6c3483', radius=5.5, mult=1.5, multLv=0.12, dot={'mult': 0.3, 'multLv': 0.03, 'sec': 5}, combo=1),
        sk('u_kalkan', 'Gölge Kalkanı', '60 saniye savunmanı artırır.', 'self', 25, 3, 60, '#5a5e6a', buff={'stat': 'def', 'base': 8, 'perLv': 3, 'dur': 60}),
    ],
    'saman': [
        sk('m_ejdatis', 'Gök Mızrağı', 'Gökten altın yıldırım mızrağı indirir; çarptığı yerde yer yarılır, çevresine de vurur ve 6 saniye yakar.', 'single', 24, 3, 7, '#ffd23f', range=6.5, splash=3.0, mult=2.4, multLv=0.17, dot={'mult': 0.35, 'multLv': 0.03, 'sec': 6}, combo=1),
        sk('m_kukreme', 'Fırtına Çöküşü', 'Çevrende mavi-beyaz yıldırım fırtınası koparır; halka halka enerji dalgasıyla ezer ve sersemletir.', 'aoe', 42, 5, 14, '#4fa8ff', radius=6.5, mult=1.9, multLv=0.14, stun=1.0, combo=1),
        sk('m_cagir', 'Kutsal Yıldırım', 'Hedefin üstüne devasa altın-beyaz bir yıldırım sütunu düşürür; çevreyi sarsar ve sersemletir.', 'single', 36, 4, 12, '#fff2b0', range=6.5, splash=3.6, mult=2.6, multLv=0.18, stun=1.3, combo=1),
        sk('m_pence', 'Zincir Şimşek', 'Mavi şimşek düşmandan düşmana sıçrar (3 hedef, 10. seviyede 4, M1\'de 5); her hedefe yıldırım çarpar.', 'chain', 28, 3, 9, '#7fd0ff', range=6.5, mult=1.6, multLv=0.13, combo=1),
    ],
    'okcu': [
        sk('w_kesik', 'Ejder Kesiği', 'Yakından üç hızlı kılıç darbesi savurur; son darbede önüne kızıl-altın alevli ejder hilali gönderir.', 'front', 16, 3, 5, '#ff5a3c', radius=6.5, mult=1.7, multLv=0.13, combo=1),
        sk('w_patlama', 'Kızıl Ejder Patlaması', 'Silahını yere saplar; kızıl-siyah enerji sütunları ve dev alev ejder başı çevredekileri yakıp sersemletir.', 'aoe', 28, 4, 11, '#ff3b2f', radius=5.5, mult=2.0, multLv=0.15, stun=1.2, combo=1),
        sk('w_meteor', 'Ejder Meteoru', 'Havaya sıçrayıp kılıcıyla yere iner; çevresine alev alev ejder meteorları yağar, düşenler patlar ve yakar.', 'aoe', 40, 5, 16, '#ffb02e', radius=9, mult=2.3, multLv=0.17, dot={'mult': 0.25, 'multLv': 0.02, 'sec': 4}),
        sk('w_nefes', 'Cehennem Ejder Nefesi', 'Önüne dev kızıl ejder ateşi püskürtür; düşmanları geri savurur.', 'front', 34, 4, 13, '#ff7a1a', radius=10, mult=2.2, multLv=0.16, knock=4.5, combo=1),
    ],
    # Uçurum İmparatoriçesi (Kam görünümü): Metin2 eski Suikastçı havasında kırmızı-siyah-mor-gümüş bıçak becerileri
    'imparatorice': [
        sk('i_darbe', 'Suikastçı Darbe', 'Hedefin yanına gölge izi bırakarak ışınlanır; çift bıçakla çapraz keser, düşmanın üzerinde X izi kalır. Her zaman kritik vurur.', 'single', 20, 3, 7, '#d81e2e', range=7.5, blink=True, crit=True, mult=2.2, multLv=0.16, stun=0.6, combo=2),
        sk('i_klon', 'Gölge Klonu', 'Arkanda iki karanlık kopya belirir; üçünüz farklı açılardan aynı anda saldırır, son vuruşta kopyalar dağılır.', 'single', 32, 4, 11, '#8a3cff', range=7.5, splash=3.2, mult=2.0, multLv=0.15, combo=2),
        sk('i_hilal', 'Kanlı Hilal', 'Çift bıçağını çapraz savurur; önüne büyük kızıl bir hilal enerji dalgası gönderir. Asa kuşanıyken havaya sıçrayıp asayı yere sert vurur; yerden halka halka alev dalgası, çatlaklar ve alev sütunları çıkar.', 'front', 26, 3, 8, '#ff2a3a', radius=9, mult=1.9, multLv=0.15, knock=2.5, combo=2),
        sk('i_kesis', 'Sonsuz Kesiş', 'İnanılmaz hızla hedefin çevresinde döner, art arda keser; son darbede büyük kızıl enerji patlaması koparır.', 'single', 55, 5, 22, '#ff1a2a', range=7.5, blink=True, splash=4.0, mult=3.4, multLv=0.22, stun=1.4, dot={'mult': 0.3, 'multLv': 0.03, 'sec': 5}, combo=2),
    ],
    'elf': [
        sk('e_golge', 'Gölge Atılışı', 'Hedefin arkasına ışınlanır ve karanlık bir kesikle vurur; sersemletir.', 'single', 18, 3, 7, '#ff3b2f', range=7.5, blink=True, mult=2.0, multLv=0.15, stun=0.8, combo=2),
        sk('e_kilic', 'Şeytan Kılıcı', 'Kılıcını kızıl alevlere boğar; 60 saniye saldırı gücünü artırır.', 'self', 30, 3, 60, '#ff4a3a', buff={'stat': 'atk', 'base': 10, 'perLv': 5, 'dur': 60}),
        sk('e_hayalet', 'Hayalet Kesik', 'Gölge klonlar çağırır; en yakın üç düşmana aynı anda saldırırlar.', 'multi', 32, 4, 10, '#ff5a4a', range=8, count=3, mult=1.9, multLv=0.14, combo=2),
        sk('e_kiyamet', 'Kıyamet', 'Dev karanlık kanatlar açar; devasa kızıl enerji patlamasıyla çevreyi yok eder.', 'aoe', 60, 6, 45, '#ff6a4a', radius=10, mult=3.4, multLv=0.22, stun=1.8, dot={'mult': 0.35, 'multLv': 0.03, 'sec': 6}, combo=1),
    ],
}

# Daelithra (Suikastçı tabanlı görünüm): Suikastçı becerileri + kendine özel sinematik beceri
SKILLS['daelithra'] = [
    sk('d_yer', 'Alevli Kılıç', 'Kılıcını iki elle başının üstüne kaldırıp yere var gücüyle indirir. Çarpma anında önüne doğru yayılan bir alev dalgası düşmanları savurur, sersemletir ve yakar.', 'aoe', 60, 6, 25, '#ff4a10', radius=7.5, ahead=2.5, mult=4.6, multLv=0.3, knock=4, stun=1.2, combo=2, dot={'mult': 0.3, 'multLv': 0.04, 'sec': 6},
       hits=[[1.0, 0.65], [1.3, 0.35]]),
    sk('d_uclu', 'Kasırga Kılıç', 'Kendi etrafında üç kez dönerek kılıcıyla çevresine kesikler savurur. Her dönüş farklı bir açıdan keser ve her vuruş bir öncekinden güçlüdür. Son dönüş düşmanları geriye fırlatır.', 'aoe', 50, 5, 18, '#ff2a2a', radius=5, ahead=3, mult=4.2, multLv=0.28, knock=6, stun=0.8, combo=2, dot={'mult': 0.25, 'multLv': 0.03, 'sec': 4},
       hits=[[0.45, 0.3], [0.95, 0.3], [1.45, 0.4]]),
    sk('d_diz', 'Karanlık Ay Kesişi', 'Kılıcını geriye çeker, havaya sıçrayıp 180 derece dönerek çapraz ve çok sert bir darbe indirir. Devasa kırmızı-siyah bir hilal enerji dalgası ileri fırlar, çarptığı yerde patlar ve ekranı sarsar.', 'aoe', 55, 5, 22, '#ff3a10', radius=4, ahead=1.8, approach=8, mult=4.8, multLv=0.32, knock=7, stun=1.5, combo=2, dot={'mult': 0.3, 'multLv': 0.04, 'sec': 5},
       hits=[[1.0, 0.35], [1.3, 0.65]]),
    sk('d_firtina', 'Kızıl Fırtına', 'İki silahını yana açıp hızla döner; her dönüşte kızıl enerji dalgaları saçar. Son dönüşte havaya sıçrayıp silahlarını yere şiddetle indirir; devasa kızıl patlama zemini çatlatır, yakındaki düşmanları savurur ve sersemletir.', 'aoe', 60, 5, 30, '#ff1a2a', radius=9, mult=3.8, multLv=0.25, knock=5, stun=1.5, combo=2,
       hits=[[0.75, 0.13], [1.15, 0.13], [1.55, 0.13], [1.95, 0.13], [2.58, 0.48]]),
]

# Paladin (kadın savaşçı): 4 sinematik beceri (Şövalye becerileri yok)
SKILLS['paladin'] = [
    sk('f_dans', 'Hayalet Dansı', 'Çok hızlı dönen kılıç kombosu: 3 hayalet kopya farklı birer kılıç darbesi vurur, sonunda dev dairesel enerji şok dalgası patlar.', 'aoe', 40, 5, 12, '#ff5fb8', radius=6, mult=3.2, multLv=0.22, knock=3, combo=2,
       hits=[[0.35, 0.15], [0.7, 0.15], [1.05, 0.15], [1.7, 0.55]]),
    sk('f_ay', 'Kızıl Ay', 'Yükseğe sıçrar, arkasında dev kızıl-mor bir enerji ayı çağırır ve düşmanlara kılıçla dalar; çarpışmada hilal biçimli dev patlama olur.', 'aoe', 60, 6, 25, '#ff2a55', radius=6, ahead=4, mult=4.8, multLv=0.3, knock=4, stun=1.5, combo=2,
       hits=[[1.52, 1.0]]),
    sk('f_ejder', 'Ejder Ruhu Hücumu', 'Kılıcıyla öne atılır; arkasından pembe, mor ve gümüş enerjiden dev saydam bir ejder çıkar, onu izler ve düşmanların üstüne çarparak yıkıcı bir patlama yapar.', 'dash', 50, 5, 20, '#c77dff', radius=4.5, dist=9, ahead=9, mult=4.4, multLv=0.28, knock=3, combo=2,
       hits=[[1.1, 1.0]]),
    sk('f_idam', 'Göksel İnfaz', 'Büyülü enerjiyle havaya yükselir, etrafında yüzlerce ışıltılı kılıç belirir; hepsi hedefe fırlar, ardından dev dikey enerji patlaması ve zemin şok dalgası gelir.', 'aoe', 90, 8, 50, '#7fd8ff', radius=7, ahead=5, mult=6.5, multLv=0.4, stun=2, knock=3, combo=2,
       hits=[[1.7, 0.2], [2.0, 0.2], [2.3, 0.2], [2.55, 0.4]]),
]

# Gölge Elfi: kullanıcının pençe, çiçek ve balta modelleriyle yapılan 4 özel beceri (client/js/fx.js g_*)
SKILLS['elf_golge'] = [
    sk('g_girdap', 'Vakum Girdabı', 'Önünde rüzgâr hilallerinden bir girdap açar; düşmanları ortasına çeker, sonra dev çapraz kesikle patlatır.', 'aoe', 28, 3, 9, '#7fd0ff', radius=6, ahead=5, mult=3.2, multLv=0.22, pull=2.2, stun=0.8, combo=2,
       hits=[[0.4, 0.15], [0.75, 0.15], [1.1, 0.15], [1.5, 0.55]]),
    sk('g_orkide', 'Kan Orkidesi', 'Düşmanların altında dev bir orkide açar. Yapraklar kapanıp onları hapseder, canlarını emip sana verir, sonunda ezip patlar.', 'aoe', 46, 5, 16, '#ff1f5a', radius=6, ahead=4.5, mult=4.0, multLv=0.27, stun=1.5, trap=True, lifesteal=0.12, combo=1,
       hits=[[0.6, 0.18], [1.0, 0.18], [1.4, 0.18], [1.9, 0.46]]),
    sk('g_infaz', 'Gölge İnfazı', 'Gölgeye karışıp kaybolur; altı gölgesi hedefleri sarıp pençeler, kendisi gökten inip bitirir. Her vuruş kritiktir; canı %35 altındaki yaratıklara %50 fazla vurur.', 'aoe', 62, 6, 24, '#8a4bff', radius=5.5, ahead=4, mult=3.4, multLv=0.22, crit=True, execute=1.5, stun=1.2, combo=1,
       hits=[[0.4, 0.09], [0.55, 0.09], [0.7, 0.09], [0.85, 0.09], [1.0, 0.09], [1.15, 0.09], [1.55, 0.46]]),
    sk('g_hukum', 'Altın Hüküm', 'Göğe yükselip yere altın mührünü açar. Altı ejder baltası sırayla düşer; son hükümle mühürden ışık sütunu fışkırır ve her şeyi yakar.', 'aoe', 92, 8, 50, '#ffb42a', radius=8, mult=7.2, multLv=0.45, stun=2, dot={'mult': 0.35, 'multLv': 0.03, 'sec': 5}, combo=1,
       hits=[[0.9, 0.07], [1.1, 0.07], [1.3, 0.07], [1.5, 0.07], [1.7, 0.07], [1.9, 0.07], [2.5, 0.58]]),
]

# Nurcan: gül ve diken becerileri (client/js/fx.js r_*)
SKILLS['nurcan'] = [
    sk('r_diken', 'Diken Yolu', 'Önünde yeri yararak dikenli sarmaşıklar fışkırtır; yolun sonunda dikenler patlar. Yaralar kanamaya devam eder.', 'aoe', 28, 3, 8, '#ff1f3a', radius=5.5, ahead=5, mult=3.1, multLv=0.22, dot={'mult': 0.3, 'multLv': 0.03, 'sec': 5}, combo=1,
       hits=[[0.45, 0.25], [0.75, 0.2], [1.15, 0.55]]),
    sk('r_kirbac', 'Dikenli Kırbaç', 'Dev dikenli sarmaşıkları çevresinde döndürür; düşmanları kendine çeker, sonra dikenleri dört yana fışkırtır.', 'aoe', 40, 4, 13, '#ff4058', radius=7, mult=3.6, multLv=0.25, pull=2.6, stun=1, combo=2,
       hits=[[0.4, 0.2], [0.8, 0.2], [1.3, 0.6]]),
    sk('r_gul', 'Kanlı Gül', 'Düşmanların altında dev bir gül açar; sarmaşıklar onları hapseder, gül canlarını emip sana verir, sonunda yaprak yağmuruyla patlar.', 'aoe', 55, 5, 20, '#d00828', radius=6, ahead=4.5, mult=4.3, multLv=0.29, stun=1.5, trap=True, lifesteal=0.14, combo=1,
       hits=[[0.6, 0.17], [1.0, 0.17], [1.4, 0.17], [1.9, 0.49]]),
    sk('r_bahce', 'Kraliçenin Bahçesi', 'Çevresini dikenli bir kafesle sarar, güller açtırır ve dev bir gülün üstünde yükselir. Sonunda bütün bahçe düşmanların üstüne kapanır.', 'aoe', 95, 8, 50, '#ff1f3a', radius=8.5, mult=7.2, multLv=0.45, stun=2, lifesteal=0.05, dot={'mult': 0.35, 'multLv': 0.03, 'sec': 5}, combo=1,
       hits=[[0.9, 0.1], [1.3, 0.1], [1.7, 0.1], [2.1, 0.1], [2.5, 0.6]]),
]

# Savaş Sanatları: bütün karakterlerin ortak on becerisi (client/js/beceri/). lv: açıldığı seviye; puanı ayrıdır (rules.js sanatPoints).
# 'hat': en genişliğinde şerit; dalga `bas` saniyesinde çıkar, `hiz` m/sn ilerler, hasar düşmana ulaştığı anda işler. Zamanlar modüllerdeki hareketlerle aynıdır.
SKILLS['sanat'] = [
    sk('k_dalga', 'Kızıl Dalga', 'İki kez savurur; ikincisinden çıkan kızıl enerji hilali yeri yararak ilerler ve değdiği her düşmanı biçer.', 'hat', 22, 2, 8, '#ff2a24', lv=10, range=11, en=4.6, bas=0.72, hiz=20, mult=2.0, multLv=0.14, combo=2),
    sk('k_ates', 'Ateş Seli', 'Kılıcını yere vurur; kabaran ateş dalgası düşmana doğru yuvarlanır, vurduğunu 4 saniye yakar.', 'hat', 30, 3, 12, '#ff7a14', lv=15, range=11.5, en=5.4, bas=0.62, hiz=12, mult=1.9, multLv=0.14, dot={'sec': 4, 'mult': 0.12, 'multLv': 0.006}, combo=2),
    sk('k_savur', 'Göğe Savuran', 'Aşağıdan yukarı savurup düşmanları havaya uçurur, peşlerinden sıçrayıp yere çakar.', 'aoe', 32, 3, 14, '#ffb82e', lv=20, radius=4.4, ahead=2, mult=2.4, multLv=0.16, savur=0.78, stun=0.9, combo=2, hits=[[0.4, 0.4], [1.12, 0.6]]),
    sk('k_buz', 'Buz Kıyameti', 'Silahını yere saplar; çevrende buz kristalleri büyür, düşmanlar donar. Sonra buzlar parçalanır.', 'aoe', 38, 3, 17, '#6fd0f5', lv=25, radius=6.5, mult=2.4, multLv=0.16, stun=1.3, freeze=True, trap=True, combo=2, hits=[[0.56, 0.4], [1.5, 0.6]]),
    sk('k_zincir', 'Yıldırım Zinciri', 'Silahına gökten yıldırım çeker; yıldırım düşmandan düşmana sıçrar (10. seviyede 4, M1\'de 5 hedef).', 'chain', 34, 3, 12, '#4fb0ff', lv=30, range=9, gecik=0.42, sekme=0.11, mult=2.6, multLv=0.18, stun=0.7, combo=2),
    sk('k_halka', 'Ruh Çarkı', 'Çevrende dört saniye dönen enerji halkası; yürürken de sana eşlik eder, değdiğini biçer.', 'aoe', 44, 4, 22, '#38f0a0', lv=35, radius=4.6, mult=3.4, multLv=0.22, combo=2, hits=[[0.6 + i * 0.5, 0.11] for i in range(7)] + [[4.1, 0.23]]),
    sk('k_sok', 'Yer Sarsan', 'Yükseğe sıçrayıp yere iner; zemin yarılır, şok dalgası çevredekileri sersemletir.', 'aoe', 46, 4, 20, '#e0a050', lv=40, radius=7, mult=3.2, multLv=0.2, stun=1.4, combo=2, hits=[[0.79, 0.65], [1.12, 0.35]]),
    sk('k_sutun', 'Cehennem Sütunları', 'Düşmanların altından sırayla dev ateş sütunları fışkırır, sonuncusu ortada patlar.', 'aoe', 58, 5, 26, '#ff5a14', lv=45, radius=6.5, ahead=5, mult=3.9, multLv=0.25, stun=0.8, combo=2, hits=[[0.8, 0.14], [1.05, 0.14], [1.3, 0.14], [1.55, 0.14], [1.95, 0.44]]),
    sk('k_ejder', 'Kızıl Ejder', 'Kızıl enerji ejdere dönüşür; gösterdiğin yöne kıvrılarak uçar ve yolundaki herkesi yakar.', 'hat', 80, 6, 42, '#ff2a24', lv=50, range=14, en=5.6, bas=0.86, hiz=14, mult=5.2, multLv=0.32, stun=1.2, crit=True, combo=2),
    sk('k_gok', 'Göksel Yıkım', 'Gökte bir kapı açar; dev enerji küresi düşmanların üstüne düşer ve her şeyi yerle bir eder.', 'aoe', 95, 7, 55, '#9a62ff', lv=55, radius=8, ahead=6, mult=6.2, multLv=0.38, stun=1.8, crit=True, combo=2, hits=[[2.0, 0.75], [2.35, 0.25]]),
]

# Fırtına Ecesi: hepsi kılıç ve şimşek (client/js/fx.js v_*). Anahtarlar eski adlarından kaldı (oyuncuların beceri puanı silinmesin)
SKILLS['orman_ecesi'] = [
    sk('v_sarmasik', 'Şimşek Kesiği', 'Kılıcını çapraz iki kez savurur, şimşek düşmandan düşmana sıçrar. Son darbede X şeklinde keser ve önündeki yeri yarar.', 'aoe', 28, 3, 7, '#9a5cff', radius=5.5, ahead=5, mult=3.2, multLv=0.22, stun=0.8, combo=2,
       hits=[[0.35, 0.22], [0.65, 0.22], [1.05, 0.56]]),
    sk('v_spor', 'Kılıç Yağmuru', 'Kılıcını göğe kaldırır; düşmanların üstüne dalga dalga ışık kılıçları iner. Sonunda ortaya dev bir kılıç saplanır.', 'aoe', 42, 4, 13, '#b48cff', radius=6.5, ahead=5, mult=3.9, multLv=0.27, stun=1, combo=2,
       hits=[[0.5, 0.17], [0.85, 0.17], [1.2, 0.17], [1.6, 0.49]]),
    sk('v_nefes', 'Fırtına Dansı', 'Kılıcıyla dönerek şimşekli bir kasırga koparır. Her turda düşmanların canını emer, sonunda fırtına patlar.', 'aoe', 54, 5, 20, '#7a4dff', radius=7, mult=4.0, multLv=0.27, lifesteal=0.16, stun=0.8, combo=2,
       hits=[[0.5, 0.18], [0.9, 0.18], [1.3, 0.18], [1.8, 0.46]]),
    sk('v_kadim', 'Gökyaran', 'Gökteki şimşekleri kılıcında toplar. Kılıç dev boya ulaşır, sonra düşmanların üstüne inip yeri ikiye böler.', 'aoe', 98, 8, 50, '#9a5cff', radius=8.5, ahead=4, mult=7.4, multLv=0.46, stun=2, crit=True, combo=2,
       hits=[[0.9, 0.1], [1.3, 0.1], [1.7, 0.1], [2.1, 0.1], [2.6, 0.6]]),
]

# Ay Kılıççısı: hepsi kılıç hareketi (client/js/fx.js y_*). y_iksir anahtarı eski adından kaldı (oyuncuların beceri puanı silinmesin)
SKILLS['ay_buyucusu'] = [
    sk('y_hilal', 'Ay Hilali', 'Kılıcını üç kez savurur: iki hızlı hilalin ardından üçüncüsü dev bir ay kesiği olup önündekileri biçer.', 'aoe', 26, 3, 7, '#8fb8ff', radius=5.5, ahead=5, mult=3.1, multLv=0.22, knock=2.5, combo=2,
       hits=[[0.4, 0.22], [0.7, 0.22], [1.05, 0.56]]),
    sk('y_iksir', 'Ay Işığı Dansı', 'Kılıcını yana açıp üç tam tur döner. Her tur çevresine ay hilalleri saçar; son turda hepsi birden patlar.', 'aoe', 42, 4, 13, '#a9c4ff', radius=6.5, mult=3.8, multLv=0.26, stun=1, combo=2,
       hits=[[0.45, 0.27], [0.95, 0.27], [1.45, 0.46]]),
    sk('y_yildiz', 'Yıldız Kesiği', 'Beş hızlı kılıç darbesiyle yere bir yıldız çizer. Son darbede yıldızın uçlarına ışık kılıçları saplanır ve yıldız patlar.', 'aoe', 58, 5, 20, '#ffe08a', radius=7, ahead=4, mult=4.6, multLv=0.31, stun=1.2, combo=2,
       hits=[[0.3, 0.1], [0.5, 0.1], [0.7, 0.1], [0.9, 0.1], [1.1, 0.1], [1.6, 0.5]]),
    sk('y_tutulma', 'Ay Tutulması', 'Kılıcını dolunaya kaldırıp onu karartır, ışığını kılıcında toplar. Sonra kara ayla birlikte yere iner ve her şeyi ikiye böler.', 'aoe', 98, 8, 50, '#7a4dff', radius=8.5, ahead=3, mult=7.4, multLv=0.46, stun=2, crit=True, combo=2,
       hits=[[0.9, 0.1], [1.3, 0.1], [1.7, 0.1], [2.1, 0.1], [2.6, 0.6]]),
]

# 9.407 üç erkek karakter. Görüntü, hareket ve ses client/js/beceri/gok_muhafizi.js, alev_lordu.js, ak_ejder.js içinde; zamanlar orayla aynıdır
SKILLS['gok_muhafizi'] = [
    sk('h_ruzgar', 'Rüzgâr Hilali', 'Kılıcını üç kez savurur; her savuruştan gök mavisi rüzgâr hilalleri uçar. Sonuncusu dev bir çapraz kesiktir.', 'aoe', 26, 3, 7, '#6cc4ff', radius=5.5, ahead=5, mult=3.1, multLv=0.22, knock=2, combo=2,
       hits=[[0.4, 0.22], [0.7, 0.22], [1.08, 0.56]]),
    sk('h_kilic', 'Uçan Kılıçlar', 'Çevresinde ışıktan kılıçlar döner. Parmağıyla buyurunca düşmanlara saplanır, havada toplanıp ortaya birlikte iner.', 'aoe', 42, 4, 13, '#8fd4ff', radius=6.5, ahead=5, mult=3.9, multLv=0.27, stun=1, combo=2,
       hits=[[0.85, 0.17], [1.05, 0.17], [1.25, 0.17], [1.7, 0.49]]),
    sk('h_adim', 'Gök Adımı', 'Göz görmez hızla düşmanların arasından geçer, ardında parlak kesikler bırakır. Durduğu anda bütün kesikler patlar.', 'aoe', 56, 5, 20, '#4aa8ff', radius=7, ahead=4, mult=4.5, multLv=0.3, stun=1.2, crit=True, combo=2,
       hits=[[0.35, 0.12], [0.55, 0.12], [0.75, 0.12], [0.95, 0.12], [1.5, 0.52]]),
    sk('h_hukum', 'Göğün Hükmü', 'Göğe yükselir; bulutların arasından inen kılıçlar düşmanları çembere alır. Sonunda dev bir kılıç ortaya iner.', 'aoe', 98, 8, 50, '#6cc4ff', radius=8.5, ahead=4, mult=7.4, multLv=0.46, stun=2, crit=True, combo=2,
       hits=[[1.5, 0.1], [1.7, 0.1], [1.9, 0.1], [2.1, 0.1], [2.65, 0.6]]),
]
SKILLS['alev_lordu'] = [
    sk('a_isik', 'Alev Kılıcı', 'Kılıcını göğe kaldırır ve tutuşturur. Kılıç 45 saniye ışık saçarak yanar, saldırı gücün artar. İksirlerin üstüne eklenir.', 'self', 34, 3, 60, '#ffb040', buff={'stat': 'atk', 'yer': 'atk_kilic', 'base': 20, 'perLv': 17, 'dur': 45}),
    sk('a_deprem', 'Deprem Darbesi', 'Sıçrayıp kılıcını yere vurur. Yer üç kez sarsılır, yarıklardan kaya ve alev fışkırır; düşmanlar sersemler.', 'aoe', 62, 6, 20, '#ff6a1a', radius=7.5, mult=5.8, multLv=0.38, stun=1.6, combo=2,
       hits=[[0.75, 0.45], [1.1, 0.2], [1.45, 0.35]]),
    sk('a_cift', 'Çift Vuruş', 'Art arda iki güçlü kılıç darbesi: biri kızıl, biri kara alevden. İkisi düşmanın üstünde çapraz birleşip patlar.', 'aoe', 30, 3, 7, '#ff3a1a', radius=5, ahead=3.5, mult=3.8, multLv=0.26, combo=2,
       hits=[[0.4, 0.45], [0.8, 0.55]]),
    sk('a_cark', 'Alev Çarkı', 'Kollarını açıp döner; iki alev kolu çevresini biçer, ateş çemberi her vuruşta büyür. Düşmanların canını emer.', 'aoe', 44, 4, 14, '#ff7a14', radius=6.5, mult=3.9, multLv=0.27, lifesteal=0.12, stun=0.8, combo=2,
       hits=[[0.5, 0.17], [0.85, 0.17], [1.2, 0.17], [1.65, 0.49]]),
]
SKILLS['ak_ejder'] = [
    sk('j_pence', 'Ejder Pençesi', 'Ejder pençesi gibi üçer yarık açan darbeler indirir. Son darbede yarıklardan buz kristalleri fışkırır.', 'aoe', 27, 3, 7, '#bce6ff', radius=5.5, ahead=5, mult=3.2, multLv=0.22, stun=0.7, combo=2,
       hits=[[0.35, 0.22], [0.65, 0.22], [1.05, 0.56]]),
    sk('j_nefes', 'Ayaz Nefesi', 'Arkasında dev bir ak ejder belirir ve önüne ayaz püskürtür. Donan düşmanlar sonunda buzla birlikte parçalanır.', 'aoe', 46, 4, 15, '#8fdcf8', radius=6.5, ahead=5, mult=4.0, multLv=0.27, stun=1.3, freeze=True, trap=True, combo=1,
       hits=[[0.7, 0.13], [1.0, 0.13], [1.3, 0.13], [1.6, 0.13], [1.9, 0.48]]),
    sk('j_sarmal', 'Ejder Sarmalı', 'Ak ejder ve mor şimşek kapıları çevresinde döner, değdiğini biçer. Düşmanların canını sana verir, sonunda göğe fırlar.', 'aoe', 56, 5, 20, '#4a98ea', radius=7, mult=4.3, multLv=0.29, lifesteal=0.14, stun=0.8, combo=2,
       hits=[[0.5, 0.13], [0.85, 0.13], [1.2, 0.13], [1.6, 0.13], [2.0, 0.48]]),
    sk('j_gazap', 'Ak Ejderin Gazabı', 'Ak ejder göğe yükselirken mor şimşekler iner. Sonra düşmanların üstüne dalar; düştüğü yere dev bir şimşek çakar ve buz çiçeği açar.', 'aoe', 98, 8, 50, '#bce6ff', radius=8.5, ahead=4, mult=7.4, multLv=0.46, stun=2, crit=True, combo=1,
       hits=[[0.9, 0.13], [1.3, 0.13], [1.7, 0.14], [2.55, 0.6]]),
]

if __name__ == '__main__':
    items = build_items()
    mobs, maps = build(items)
    # silahlar: canavar ve boss'lardan hiçbir silah düşmez; sadece dönüşüm zincirlerinin ilk silahları (stoneDrop) metin taşlarından düşer
    for k, d in mobs.items():
        if (d.get('style') or {}).get('model') == 'mastodont':
            d.setdefault('drops', []).append(['mamut_muhru', 0.06 if d.get('boss') else 0.004])
    for k in ('kb_mamut',):
        if k in mobs: mobs[k].setdefault('drops', []).append(['mamut_muhru', 0.08])
    for k in ('lb_albino',):
        if k in mobs: mobs[k].setdefault('drops', []).append(['raptor_muhru', 0.08])
    for k in ('lb_uzayli', 'lb_sirtlan', 'lb_golem'):
        if k in mobs: mobs[k].setdefault('drops', []).append(['raptor_muhru', 0.05])
    for d in mobs.values():
        if d.get('drops'):
            d['drops'] = [x for x in d['drops'] if (items.get(x[0]) or {}).get('slot') != 'weapon']
    # Boss Vadisi: Hiçlik Yozlaştırıcısı (kılıçlı, ağır vuruşlu) ve Ejder Muhafızı (alev püskürtür), her birinden 5; ölen 1 dk sonra geri gelir
    if 'hiclik' in mobs and 'ejdermuhafiz' in mobs:
        mobs['hiclik']['aggro'] = 0; mobs['ejdermuhafiz']['aggro'] = 0; mobs['ejdermuhafiz']['scale'] = 4.2   # boss'lar kendiliğinden saldırmaz: önce vurulmalı
        mobs['hiclik']['respawn'] = 60; mobs['hiclik']['style'].update({'sword': '#b48aff', 'swordModel': 'mor_kilic', 'heavy': True})
        mobs['ejdermuhafiz']['respawn'] = 60; mobs['ejdermuhafiz']['range'] = 9.0; mobs['ejdermuhafiz']['style']['breath'] = '#ff6a3d'; mobs['ejdermuhafiz']['style']['inferno'] = True
        # Kobra: yeşil zehir püskürten yılan boss (Boss Vadisi); Ejder Muhafızı'ndan güçlü
        kb = json.loads(json.dumps(mobs['ejdermuhafiz']))
        kb.update({'name': 'Kobra', 'lv': 105, 'hp': int(kb['hp'] * 1.6), 'atk': int(kb['atk'] * 1.25), 'def': int(kb['def'] * 1.2), 'exp': int(kb['exp'] * 1.8), 'scale': 2.4,
                   'color': '#2f7a3a', 'speed': 5.0, 'range': 9.0, 'aggro': 0, 'respawn': 60, 'style': {'model': 'kobra', 'breath': '#4bff4b'}})
        mobs['kobra'] = kb
        # Boss Vadisi'ne yeni bosslar: Sakura Ejderi (pembe ateş), Galiark Kraliçesi (tırpan), Gulyabani
        def _boss(key, name, lv, hpx, atkx, scale, rng, color, style):
            b = json.loads(json.dumps(mobs['ejdermuhafiz']))
            b.update({'name': name, 'lv': lv, 'hp': int(b['hp'] * hpx), 'atk': int(b['atk'] * atkx), 'def': int(b['def'] * 1.1), 'exp': int(b['exp'] * hpx), 'scale': scale,
                      'color': color, 'speed': 5.2, 'range': rng, 'aggro': 0, 'respawn': 60, 'style': style})
            mobs[key] = b
        _boss('sakura_ejder', 'Sakura Ejderi', 108, 2.2, 1.35, 1.0, 9.0, '#ffb3d0', {'model': 'sakura_ejder', 'breath': '#ff8ac8'})
        mobs['sakura_ejder'].setdefault('drops', []).append(['ejder_muhru', 0.05])
        _boss('chaos', 'Chaos', 124, 3.6, 1.9, 1.0, 9.0, '#2a3a8a', {'model': 'chaos', 'aura': '#7a9aff'})
        _boss('humanity', 'Humanity', 122, 3.4, 1.8, 1.0, 14.0, '#2a1a3a', {'model': 'humanity', 'breath': '#9a5aff'})
        _boss('cehennem_kurdu', 'Cehennem Kurdu', 106, 1.7, 1.4, 1.0, 3.0, '#c8421a', {'model': 'cehennem_kurdu', 'aura': '#ff5a1a'})
        _boss('mantis', 'Gölge Alev Mantisi', 114, 2.6, 1.6, 1.0, 5.0, '#c0561a', {'model': 'mantis', 'aura': '#ff7a1c'})
        _boss('bahamut', 'Bahamut', 118, 3.0, 1.7, 1.0, 12.0, '#7a1a2a', {'model': 'bahamut', 'breath': '#5fffb0'})
        _boss('valak', 'Valak', 112, 2.4, 1.5, 1.0, 5.0, '#8a2a2a', {'model': 'valak', 'aura': '#ff3a3a'})
        _boss('galiark', 'Galiark Kraliçesi', 107, 1.9, 1.3, 1.0, 3.6, '#7a1a2a', {'model': 'galiark'})
        _boss('daelithra', 'Daelithra', 110, 2.1, 1.6, 1.0, 3.4, '#3a1a3a', {'model': 'daelithra', 'sword': '#ff2a4a', 'swordModel': 'daelithra_kilic', 'swordPos': [-0.8, 1.25, 0.3], 'swordScale': 1.3, 'heavy': True})
        _boss('dragona', 'Dragona Savaşçısı', 109, 2.0, 1.7, 1.0, 3.6, '#6a3a5a', {'model': 'dragona', 'heavy': True})
        mobs['dragona']['treant'] = True; mobs['dragona']['bossCfg'] = {'theme': 'dark', 'rooted': False, 'fw': 2.6, 'dmg': 0.5}   # elini kaldırıp vurur (punch) + ağzından zehir (diğer yetenekler)
        _boss('gulyabani', 'Gulyabani', 104, 1.4, 1.15, 1.0, 3.0, '#3f6a3a', {'model': 'gulyabani'})
        for m in maps:
            if m['name'] == 'Boss Vadisi':
                m['fixedMobs'] = [{'mob': 'dragona', 'x': -46, 'z': zz} for zz in (13, 19, 25, 31, 37)]   # giriş (portal x=-62, doğuş x=-57) önünde 5 nöbetçi
                m['bosses'] = ['b1ates'] * 6 + ['galiark'] * 6 + ['lb_sirtlan'] * 6 + ['b2mantar'] * 6 + ['sakura_ejder'] * 2   # istenen: Ateş Tükürgeci, Galiark Kraliçesi, Sırtlan Reisi, Mantar Muhafızı (+ Sakura Ejderi: ejder bineğinin düştüğü yer)
    # Boss Vadisi (9.359): eski boss'lar ve girişteki Dragona nöbetçileri kalktı; yalnız Ayaz Muhafızı (kullanıcının Frostbound Warden modeli).
    # Tecrübe/ganimet tabanı Sırtlan Reisi; Sakura Ejderi Mührü artık buradan düşer (tek kaynağı Sakura Ejderi idi)
    am = json.loads(json.dumps(mobs['lb_sirtlan']))
    am.update({'name': 'Ayaz Muhafızı', 'lv': 88, 'hp': int(am['hp'] * 1.25), 'atk': int(am['atk'] * 1.1), 'exp': int(am['exp'] * 1.2), 'shape': 'humanoid', 'color': '#3aa8e8', 'scale': 1.0,
               'speed': 4.6, 'range': 8.0, 'cd': 2000, 'respawn': 60, 'hitR': 2.4, 'style': {'model': 'ayaz_muhafizi', 'aura': '#5fd0ff', 'breath': '#6fdcff'}})
    am['drops'] += [[g + '9', 0.02] for g in ('helmet', 'bracelet', 'earring', 'shield', 'necklace')] + [['ejder_muhru', 0.02], ['kanat_mor_simsek', 0.003]];   # 9. kademe takılar eskiden Ateş Tükürgeci'nden düşerdi
    mobs['ayaz_muhafizi'] = am
    # Zümrüt Zehir Örümceği (kullanıcının Emerald Venom Spider modeli): alanı önce yerde gösterilen zehir yetenekleri (treant.js, poison)
    zo = json.loads(json.dumps(am)); zo.update({'name': 'Zümrüt Zehir Örümceği', 'lv': 90, 'hp': int(am['hp'] * 1.15), 'exp': int(am['exp'] * 1.15), 'shape': 'frog', 'color': '#2fd06a', 'speed': 5.4, 'range': 4.4, 'cd': 1600, 'hitR': 2.8,
               'style': {'model': 'zumrut_orumcek', 'aura': '#4dff8a'}, 'treant': True, 'bossCfg': {'theme': 'poison', 'rooted': False, 'fw': 3.4, 'dmg': 0.75}})
    zo['drops'] = [d for d in zo['drops'] if d[0] not in ('ejder_muhru', 'kanat_mor_simsek')] + [['kanat_kizil_tutulma', 0.003]]; mobs['zumrut_orumcek'] = zo
    # Dev Kurt Örümceği (kullanıcının Giant Wolf Spider modeli): Zümrüt'ten iri ve dayanıklı; zehir yetenekleri aynı düzen
    ko = json.loads(json.dumps(zo)); ko.update({'name': 'Dev Kurt Örümceği', 'lv': 92, 'hp': int(zo['hp'] * 1.15), 'exp': int(zo['exp'] * 1.15), 'color': '#d8d2c4', 'speed': 5.8, 'range': 4.8, 'hitR': 3.2, 'style': {'model': 'kurt_orumcek', 'aura': '#e8f0c0'}}); mobs['kurt_orumcek'] = ko
    # Fildişi Tarantula (kullanıcının Ivory Fang Tarantula modeli): Dağ Konağı Köyü'nün arkasındaki av alanında
    ft = json.loads(json.dumps(zo)); ft.update({'name': 'Fildişi Tarantula', 'lv': 94, 'hp': int(zo['hp'] * 1.3), 'exp': int(zo['exp'] * 1.3), 'color': '#f0dcc4', 'speed': 5.0, 'range': 5.2, 'hitR': 3.4, 'style': {'model': 'fildisi_tarantula', 'aura': '#ffd9a8'}}); mobs['fildisi_tarantula'] = ft
    # Dev Yaban Domuzu (kullanıcının Boar Boss modeli): Boss Vadisi'nde; çizgi boyunca hücum eder
    dz = json.loads(json.dumps(zo)); dz.update({'name': 'Dev Yaban Domuzu', 'lv': 86, 'hp': int(am['hp'] * 1.1), 'exp': int(am['exp'] * 1.1), 'color': '#6a4a3a', 'speed': 5.8, 'range': 4.4, 'hitR': 2.8, 'style': {'model': 'dev_domuz', 'aura': '#ff9a5a'}, 'bossCfg': {'theme': 'claw', 'rooted': False, 'dash': True, 'fw': 2.8, 'dmg': 0.75}}); mobs['dev_domuz'] = dz
    # Ateş Akrebi (kullanıcının Inferno Scorpion modeli): Volkan Metin Ovası'nda iki tane
    aa = json.loads(json.dumps(zo)); aa.update({'name': 'Ateş Akrebi', 'lv': 80, 'hp': int(am['hp'] * .8), 'atk': int(am['atk'] * .85), 'exp': int(am['exp'] * .85), 'color': '#ff7a2a', 'speed': 5.2, 'range': 4.6, 'hitR': 3.0, 'respawn': 90, 'style': {'model': 'ates_akrebi', 'aura': '#ff7a2a'}, 'bossCfg': {'theme': 'fire', 'rooted': False, 'fw': 3.0, 'dmg': 0.6}}); mobs['ates_akrebi'] = aa
    for m in maps:
        if m['name'] == 'Volkan Metin Ovası': m['bosses'] = ['ates_akrebi'] * 2
    # Boss Vadisi girişinin iki savaş lordu (kullanıcının Skullbound Warlord ve Nightforged Warlord modelleri): kılıçla vurur
    kl = json.loads(json.dumps(zo)); kl.update({'name': 'Kafatası Savaş Lordu', 'lv': 88, 'hp': int(am['hp'] * 1.2), 'exp': int(am['exp'] * 1.2), 'shape': 'humanoid', 'color': '#c8b89a', 'speed': 5.2, 'range': 4.6, 'hitR': 2.6, 'style': {'model': 'kafatasi_lord', 'aura': '#ff5a2a'}, 'bossCfg': {'yalniz': True, 'fw': 3.2, 'dmg': 0.75}}); mobs['kafatasi_lord'] = kl
    gl = json.loads(json.dumps(zo)); gl.update({'name': 'Gece Zırhlı Savaş Lordu', 'lv': 91, 'hp': int(am['hp'] * 1.4), 'exp': int(am['exp'] * 1.4), 'shape': 'humanoid', 'color': '#3a3550', 'speed': 5.0, 'range': 4.8, 'hitR': 2.8, 'style': {'model': 'gece_lord', 'aura': '#8a5cff'}, 'bossCfg': {'yalniz': True, 'fw': 3.4, 'dmg': 0.75}}); mobs['gece_lord'] = gl
    il = json.loads(json.dumps(zo)); il.update({'name': 'Karanlık İblis Lordu', 'lv': 94, 'hp': int(am['hp'] * 1.6), 'exp': int(am['exp'] * 1.6), 'shape': 'humanoid', 'color': '#2a2438', 'speed': 5.4, 'range': 5.0, 'hitR': 3.0, 'style': {'model': 'iblis_lord', 'aura': '#c02aff'}, 'bossCfg': {'yalniz': True, 'fw': 3.6, 'dmg': 0.8}}); mobs['iblis_lord'] = il
    od = json.loads(json.dumps(zo)); od.update({'name': 'Mantarlı Orman Devi', 'lv': 85, 'hp': int(am['hp'] * 1.3), 'exp': int(am['exp'] * 1.2), 'shape': 'humanoid', 'color': '#6a6a3a', 'speed': 4.4, 'range': 5.0, 'hitR': 3.0, 'style': {'model': 'mantar_dev', 'aura': '#8aff5a'}, 'bossCfg': {'yalniz': True, 'fw': 3.4, 'dmg': 0.75}}); mobs['mantar_dev'] = od
    kw = json.loads(json.dumps(zo)); kw.update({'name': 'Bozkurt Savaş Lordu', 'lv': 92, 'hp': int(am['hp'] * 1.5), 'exp': int(am['exp'] * 1.5), 'shape': 'humanoid', 'color': '#7a90a0', 'speed': 6.2, 'range': 4.8, 'hitR': 2.8, 'style': {'model': 'kurt_lord', 'aura': '#ff8a2a'}, 'bossCfg': {'yalniz': True, 'fw': 3.2, 'dmg': 0.8}}); mobs['kurt_lord'] = kw
    # Yeşil Kaya Golemi (Verdant Crag Golem) ve Soytarı Örümcek (Mechanical Jester Spider): girişin son çifti, kendi vuruş animasyonlarıyla
    kg = json.loads(json.dumps(zo)); kg.update({'name': 'Yeşil Kaya Golemi', 'lv': 89, 'hp': int(am['hp'] * 1.7), 'exp': int(am['exp'] * 1.4), 'shape': 'humanoid', 'color': '#7a8070', 'speed': 4.4, 'range': 5.0, 'hitR': 3.0, 'style': {'model': 'kaya_golem', 'aura': '#9aff3a'}, 'bossCfg': {'yalniz': True, 'fw': 3.4, 'dmg': 0.8}}); mobs['kaya_golem'] = kg
    sj = json.loads(json.dumps(zo)); sj.update({'name': 'Soytarı Örümcek', 'lv': 95, 'hp': int(am['hp'] * 1.6), 'exp': int(am['exp'] * 1.7), 'shape': 'frog', 'color': '#a02a2a', 'speed': 6.0, 'range': 5.2, 'hitR': 3.4, 'style': {'model': 'soytari_orumcek', 'aura': '#ff3a3a'}, 'bossCfg': {'yalniz': True, 'fw': 3.6, 'dmg': 0.85}}); mobs['soytari_orumcek'] = sj
    for m in maps:
        if m['name'] == 'Boss Vadisi': m['zemin'] = 'kizil_harabe'; m['noRoad'] = True; m.pop('fixedMobs', None); m['bosses'] = ['kafatasi_lord', 'gece_lord', 'iblis_lord', 'mantar_dev', 'kurt_lord', 'kaya_golem', 'soytari_orumcek'] + ['dev_domuz', 'ayaz_muhafizi', 'zumrut_orumcek', 'kurt_orumcek'] * 3; m['bossSpots'] = [[-34, 17], [-34, 33], [-19, 18], [-19, 32], [-4, 19], [-4, 31], [11, 28.5]] + BV_SPOTS   # ilk yedisi girişte, yolun iki yanında; kalanlar üçer tane, eski yerlerinde
    # Boss Vadisi süsü: Ametist Kristal Ağaçlar (düz yerlerde; yol, giriş ve boss noktalarından uzak)
    AMETIST = [[-15.4,-18.7,0],[74.5,108.8,2.4],[11.6,57.8,4.8],[83.9,-24.8,0.92],[-47.9,90.6,3.32],[32.3,-44.8,5.72],[107.9,66.5,1.84],[36.5,0.9,4.24],[-48.9,44.6,0.36],[54.4,71.6,2.76],[-54.6,-24.9,5.16],[-6.2,-57.3,1.28],[-12.5,108,3.68],[77.7,41.6,6.08],[-20.4,65.6,2.2],[0.3,9.9,4.6],[-36.3,5.9,0.72],[42.3,101.5,3.12],[-36,-50.9,5.52],[65.8,9.2,1.64],[41.8,38.5,4.04],[53.2,-23,0.16]]
    for m in maps:
        if m['name'] == 'Lanetli Metin Harabesi': m['decor'] = [['aci_kayasi', 44, -16, -0.1]]; m['keepOut'] = [[31, -30, 57, -2]]; m['noSpawn'] = [[44, -16, 13]]   # Acılar Kayası (SkullRock and temple): yolun kuzeyindeki düzlükte dev kaya
        if m['name'] == 'Boss Vadisi': m['decor'] = [['ametist_agac', x, z, r] for x, z, r in AMETIST]
    for m in maps:   # izin verilmeyen boss'lar her haritadan kalktı
        bs = m.get('bosses') or []
        if bs and isinstance(bs[0], str):
            idx = [i for i, k in enumerate(bs) if k in ALLOWED_BOSSES]
            if m.get('bossSpots'): m['bossSpots'] = [m['bossSpots'][i] for i in idx if i < len(m['bossSpots'])]
            m['bosses'] = [bs[i] for i in idx]
    for d in mobs.values():   # iki kollu iskeleti olan treant boss'lar: 4 farklı kemik animasyonlu yumruk (tek kol, çift, yatay, ayak basma)
        if d.get('treant') and (d.get('style') or {}).get('model') in ('dragona', 'uzayli', 'sirtlan'):
            d.setdefault('bossCfg', {})['moves'] = True
    for k in ('fildisi_tarantula', 'kurt_orumcek', 'ayaz_muhafizi', 'zumrut_orumcek', 'valak', 'galiark', 'b1ates', 'lb_sirtlan', 'lb_uzayli', 'b2mantar', 'sakura_ejder'):   # Anka Kuşu Mührü: Boss Vadisi / Kadim Boss Vadisi bosslarından nadiren
        if k in mobs and not any(d[0] == 'anka_muhru' for d in mobs[k].get('drops', [])): mobs[k].setdefault('drops', []).append(['anka_muhru', 0.04 if k in ('sakura_ejder', 'valak') else 0.02])
    for k in ('ayaz_muhafizi', 'zumrut_orumcek', 'kurt_orumcek', 'b2at'):   # Kor Savaş Atı Mührü
        if k in mobs: mobs[k].setdefault('drops', []).append(['kor_muhru', 0.05])
    for k, it_ in (('dev_domuz', 'karkaplan_muhru'), ('ayaz_muhafizi', 'karkaplan_muhru'), ('ates_akrebi', 'tuylu_muhru'), ('zumrut_orumcek', 'tuylu_muhru')): mobs[k].setdefault('drops', []).append([it_, 0.05])
    for k in ('mantis', 'bahamut'):
        if k in mobs: mobs[k].setdefault('drops', []).extend([['seething_muhru', 0.03], ['anka_muhru', 0.03]])
    if 'valak' in mobs and not any(d[0] == 'leviathan_muhru' for d in mobs['valak'].get('drops', [])): mobs['valak'].setdefault('drops', []).append(['leviathan_muhru', 0.03])
    # ---- Kardan Adam Avı yaratıkları (yalnız etkinlikte doğar; server/game/kardan.js) ----
    def _snow(key, name, lv, boss, hpm, atkm, spd, rng, cd, scl, model, extra=None):
        b = mob_stats(lv, boss); b['hp'] = int(b['hp'] * hpm); b['atk'] = int(b['atk'] * atkm)
        b.update({'name': name, 'shape': 'golem', 'color': '#eef6ff', 'scale': scl, 'aggro': 14 if boss else 9, 'speed': spd, 'range': rng, 'cd': cd, 'boss': boss,
                  'snowman': True, 'style': {'model': model}, 'respawn': 20, 'potions': [['p_hp3', 0.25], ['p_mp3', 0.2]], 'drops': [], 'hitR': 1.4 if not boss else 4.2})
        if extra: b.update(extra)
        mobs[key] = b
    _snow('kardan_adam', 'Kardan Adam', 70, False, 1.0, 1.0, 3.3, 2.4, 2600, 1.0, 'kardan_adam', {'snowKind': 'normal', 'drops': [['kutsama', 0.01]]})
    _snow('buz_kardan', 'Buz Kardan Adamı', 72, False, 2.2, 1.25, 3.8, 2.6, 2400, 1.0, 'buz_kardan', {'snowKind': 'buz', 'drops': [['kutsama', 0.03], ['efsun_degis', 0.01]]})
    _snow('dev_kardan', 'Dev Kardan Adam', 70, True, 1.0, 1.0, 3.0, 5.6, 3000, 1.0, 'dev_kardan', {'snowKind': 'boss', 'hitR': 4.6,
          'drops': [['kutsama', 0.8], ['efsun_degis', 0.6], ['kanat_tuyu', 0.9], ['sandik_kis', 0.5]]})
    # ---- Ganimet düzeni (9.356): iksirler hiçbir yaratıktan düşmez (yalnız simya); bosslar %100 kırmızı+mavi iksir, Kutsama %4, Efsun %4, Efsun Değiştirme %3, Kanat Tüyü %5 verir ----
    POTION_PREFIX = ('p_', 'oto_', 'el_')
    BOSS_KEYS = ('kutsama', 'efsun', 'efsun_degis', 'kanat_tuyu')
    for mk, md in mobs.items():
        md['potions'] = [x for x in md.get('potions', []) if not x[0].startswith(POTION_PREFIX)]
        md['drops'] = [x for x in md.get('drops', []) if not x[0].startswith(POTION_PREFIX)]
        if md.get('boss'):
            lvb = md['lv']; t = '4' if lvb >= 75 else '3'
            md['potions'] = [x for x in md['potions'] if x[0] not in BOSS_KEYS]
            md['drops'] = [x for x in md['drops'] if x[0] not in BOSS_KEYS]
            md['potions'] = [['p_hp' + t, 1.0], ['p_mp' + t, 1.0], ['kutsama', 0.04], ['efsun', 0.04], ['efsun_degis', 0.03], ['kanat_tuyu', 0.05]]
    # kanatlar Sv.99'dan sonra giyilir
    for ik, iv in items.items():
        if iv.get('slot') == 'wings': iv['lv'] = 99
    # ---- Gökyüzünden Gelen Felaket (meteor etkinliği; server/game/meteor.js) ----
    def _met(key, name, lv, boss, hpm, atkm, spd, rng, cd, scl, aggro, extra=None):
        b = mob_stats(lv, boss); b['hp'] = int(b['hp'] * hpm); b['atk'] = int(b['atk'] * atkm)
        b.update({'name': name, 'shape': 'golem', 'color': '#2a2024', 'scale': scl, 'aggro': aggro, 'speed': spd, 'range': rng, 'cd': cd, 'boss': boss,
                  'meteor': True, 'style': {'model': key}, 'respawn': 0, 'potions': [], 'drops': [['meteor_tasi', 0.06]], 'hitR': 1.6})
        if boss: b['drops'] = []
        if extra: b.update(extra)
        mobs[key] = b
    _met('meteor_muhafiz', 'Meteor Muhafızı', 78, False, 3.2, 1.6, 2.9, 3.3, 2300, 1.0, 22, {'hitR': 2.0})
    _met('meteor_savasci', 'Kızıl Meteor Savaşçısı', 76, False, 1.4, 1.1, 6.6, 2.6, 1100, 1.0, 26)
    _met('meteor_parazit', 'Meteor Paraziti', 74, False, 0.35, 0.55, 7.4, 1.5, 900, 1.0, 24, {'hitR': 0.8})
    _met('meteor_lord', 'Meteor Lord – Kızıl Felaket', 85, True, 1.6, 1.0, 3.4, 6.5, 3000, 1.0, 40, {'meteorBoss': True, 'hitR': 5.0})
    # Sv. 70-99 sunucusu: karakterler 70'te başlar; 70'in altında seviye isteyen donanım, yaratık ve harita kalmaz
    LV0 = 70
    for it in items.values():
        if it.get('slot') in ('weapon', 'armor', 'helmet', 'shield', 'necklace', 'earring', 'bracelet', 'wings', 'mask', 'costume') and (it.get('lv') or 1) < LV0: it['lv'] = LV0
    for d in mobs.values():
        if (d.get('lv') or 1) < LV0: d['lv'] = LV0
    for mp in maps:
        if not mp.get('village') and (mp.get('minLevel') or 1) < LV0: mp['minLevel'] = LV0
    # Buz Savaş Beyi (9.417; Frostbound Warlord, tools/klipaktar.py): Kış Ovası'nın sıradan yaratığı, buz kılıcıyla çapraz savurur
    bs = mob_stats(72); bk = next(mp for mp in maps if mp['name'] == 'Kış Ovası')
    bs.update({'name': 'Buz Savaş Beyi', 'shape': 'humanoid', 'color': '#8fb8ff', 'scale': 1.0, 'aggro': 9, 'speed': 5.0, 'range': 3.0, 'cd': 2000, 'boss': False, 'hitR': 1.5,
               'hp': 24000, 'atk': 520, 'exp': int(bs['exp'] * 2.2), 'style': {'model': 'buz_lordu'},
               'drops': [['kutsama', 0.02], ['efsun_degis', 0.01]] + [[k, 0.02] for k in bk['stoneDrops']], 'potions': [['p_hp3', 0.25], ['p_mp3', 0.2]]})
    mobs['buz_savas_beyi'] = bs
    bk['spawns'] = [{'mob': 'buz_savas_beyi', 'count': n, 'zone': z} for n, z in ((3, [50, 48, 14]), (3, [6, 46, 13]), (3, [50, 2, 14]), (2, [2, 2, 12]))]
    # Orman Köyü (9.360): kullanıcının Meshy haritası, parçalı ve dokulu (tools/mapmeshy.py); güvenli köy, NPC'ler meydanda. Merkez (25,25), 1 birim = 60 m
    maps.append({'id': len(maps), 'name': 'Orman Köyü', 'minLevel': 1, 'theme': 'orman_koyu', 'village': False, 'safe': True, 'tpOk': True, 'noRoad': True, 'tier': 0, 'seed': 6161,
                 'bounds': [-35, 85], 'spawns': [], 'bosses': [], 'stoneDrops': [], 'stones': 0, 'spawn': [34, 43],
                 'portals': [{'to': 0, 'x': 25, 'z': 57}],
                 'npcList': [{'kind': 'potions', 'name': 'Market (İksir)', 'x': 36.2, 'z': 28.3}, {'kind': 'weapons', 'name': 'Silahçı', 'x': 12.8, 'z': 34.6},
                             {'kind': 'armor', 'name': 'Zırhçı', 'x': 12.8, 'z': 32}, {'kind': 'blacksmith', 'name': 'Demirci', 'x': 15, 'z': 29},
                             {'kind': 'depot', 'name': 'Depo', 'x': 36, 'z': 39.5}, {'kind': 'stable', 'name': 'Seyis', 'x': 37.2, 'z': 35.8},
                             {'kind': 'cosmetics', 'name': 'Kostümcü', 'x': 37.2, 'z': 32}, {'kind': 'teleport', 'name': 'Işınlayıcı', 'x': 20.5, 'z': 41.5}],
                 'model': {'file': 'orman_koyu', 'chunks': 'orman_koyu/manifest.json', 'scale': 60, 'x': 25, 'z': 25, 'noSkirt': True}})
    # Dağ Konağı Köyü (9.368): kullanıcının Pavilions in the Mountain Mist modeli; havuzlu avlu, girilebilen ana salon, güneyde satıcılı giriş yolu. 1 birim = 28 m
    maps.append({'id': len(maps), 'name': 'Dağ Konağı Köyü', 'minLevel': 1, 'theme': 'dag_konagi', 'village': False, 'safe': True, 'tpOk': True, 'noRoad': True, 'roadRect': [21.8, 28.2, 40, 88], 'tier': 0, 'seed': 6262,
                 'bounds': [-35, 85], 'spawns': [], 'bosses': ['fildisi_tarantula'], 'stoneDrops': [], 'stones': 0, 'spawn': [25, 66],
                 'portals': [{'to': 0, 'x': 25, 'z': 79}],
                 'npcList': [{'kind': 'potions', 'name': 'Market (İksir)', 'x': 19, 'z': 57}, {'kind': 'weapons', 'name': 'Silahçı', 'x': 31, 'z': 57},
                             {'kind': 'armor', 'name': 'Zırhçı', 'x': 31, 'z': 60.5}, {'kind': 'blacksmith', 'name': 'Demirci', 'x': 31, 'z': 64},
                             {'kind': 'depot', 'name': 'Depo', 'x': 19, 'z': 60.5}, {'kind': 'stable', 'name': 'Seyis', 'x': 19, 'z': 64},
                             {'kind': 'cosmetics', 'name': 'Kostümcü', 'x': 16.5, 'z': 67.5}, {'kind': 'teleport', 'name': 'Işınlayıcı', 'x': 34.5, 'z': 68}],
                 'hunt': [25, -19, 16], 'bossSpots': [[25, -20]], 'keepOut': [[8, -40, 42, 0], [-5, -8, 55, 56], [12, 50, 39, 90]], 'decor': [['j_maple', -18.5, 23.4, 0.44], ['j_maple', 55.7, -7.6, 1.4], ['j_maple', 69.8, -15.3, 5.39], ['j_maple', -10.9, 10.8, 5.13], ['j_maple', -5.0, 38.2, 4.01], ['j_maple', -16.1, -14.0, 1.29], ['j_maple', -18.3, 46.8, 4.8], ['j_maple', 12, 58, 1.0], ['j_maple', 38.5, 60, 2.6], ['j_lamp_1', 21.4, 54, 0], ['j_lamp_1', 28.6, 54, 0], ['j_lamp_1', 21.4, 60, 0], ['j_lamp_1', 28.6, 60, 0], ['j_lamp_1', 21.4, 66, 0], ['j_lamp_1', 28.6, 66, 0], ['j_tori_gate', 25, 71, 0], ['j_bench', 19.5, 70, 1.57], ['j_bench', 30.5, 70, -1.57]],
                 'model': {'file': 'dag_konagi', 'chunks': 'dag_konagi/manifest.json', 'scale': 28, 'x': 25, 'z': 25, 'noSkirt': True}})
    # Zindan Portalı (kullanıcının modeli): Atabis Köyü kuzey yolunun ucunda, önünde Zindan Bekçisi
    # Sakura İblis Tapınağı (kullanıcının Sakura Demon Shrine modeli): yüksek boss arenası; dipteki torii kapısında köye dönüş portalı. 1 birim = 42 m
    se = mobs['sakura_ejder']; base_ = mobs['ayaz_muhafizi']; se.update({'lv': 100, 'hp': int(base_['hp'] * 1.8), 'exp': int(base_['exp'] * 1.8), 'def': base_['def'], 'yang': [int(v * 1.6) for v in base_['yang']], 'boss': True, 'respawn': 120, 'hitR': 3.0, 'potions': base_.get('potions', [])})
    se['drops'] = [d for d in base_['drops'] if d[0] not in ('ejder_muhru', 'anka_muhru')] + [['ejder_muhru', 0.05], ['anka_muhru', 0.04]]
    maps.append({'id': len(maps), 'name': 'Sakura İblis Tapınağı', 'minLevel': 90, 'theme': 'sakura_tapinak', 'village': False, 'noRoad': True, 'tier': 9, 'seed': 6363,
                 'bounds': [-14, 64], 'spawns': [], 'bosses': ['sakura_ejder'], 'bossSpots': [[27.5, 29]], 'hunt': [27.5, 31.5, 25], 'stoneDrops': [], 'stones': 0, 'spawn': [25.6, 55.5],
                 'keepOut': [[-12, -18, 62, 68]], 'portals': [{'to': 0, 'x': 27.6, 'z': -4.6}],
                 'model': {'file': 'sakura_tapinak', 'chunks': 'sakura_tapinak/manifest.json', 'scale': 42, 'x': 25, 'z': 25, 'noSkirt': True}})
    # Kızıl Enginlik (kullanıcının Crimson Expanse modeli): kanyonla çevrili kum ovası, metal harabeler. 1 birim = 80 m (tools/mapmeshy.py --scale 80 --seed 0,17 --clear 2.4 --wall)
    maps.append({'id': len(maps), 'name': 'Kızıl Enginlik', 'minLevel': 70, 'theme': 'kizil_enginlik', 'village': False, 'tpOk': True, 'noRoad': True, 'tier': 5, 'seed': 6464,
                 'bounds': [-52, 102], 'spawns': [{'mob': 'kumakrep', 'count': 14}, {'mob': 'colkurt', 'count': 14}], 'bosses': ['ates_akrebi'] * 2, 'bossSpots': [[24, 2], [26, -20]], 'stoneDrops': [], 'stones': 0,
                 'spawn': [34, 58], 'noSpawn': [[34, 58, 13], [26, -42, 9]], 'keepOut': [[-60, -60, 110, 110]], 'portals': [{'to': 0, 'x': 26, 'z': -42}],
                 'grid': True, 'tpGate': [42.5, 53, -0.9, 0.4], 'npcList': [{'kind': 'teleport', 'name': 'Işınlayıcı', 'x': 40, 'z': 59}],
                 'model': {'file': 'kizil_enginlik', 'chunks': 'kizil_enginlik/manifest.json', 'scale': 80, 'x': 25, 'z': 25, 'noSkirt': True}})
    # Gölge Kalesi (kullanıcının Fortress of Shadows modeli): zindanın girişi. Yalnız köprü yürünür; kapıdaki mor daire Karanlık Mağara'ya götürür (zindanGiris, server/game/dungeon.js)
    # tools/mapmeshy.py --scale 60 --grid 5 --seed 0,46 --step 0.4 --clear 2.4 --cell 0.3 --wall --only=-5.2,18.5,5.2,51 --doldur 40
    maps.append({'id': len(maps), 'name': 'Gölge Kalesi', 'minLevel': 30, 'theme': 'golge_kalesi', 'village': False, 'tpOk': True, 'noRoad': True, 'koy': 0, 'tier': 4, 'seed': 6565,
                 'bounds': [-42, 92], 'spawns': [], 'bosses': [], 'stoneDrops': [], 'stones': 0, 'spawn': [24.5, 67], 'keepOut': [[-60, -60, 110, 110]],
                 'zindanGiris': [24.5, 44.5], 'portals': [{'to': 0, 'x': 24.5, 'z': 73.5, 'cik': [24.5, 67]}], 'grid': True,
                 'model': {'file': 'golge_kalesi', 'chunks': 'golge_kalesi/manifest.json', 'scale': 60, 'x': 25, 'z': 25, 'noSkirt': True}})
    maps[0]['portals'].append({'to': maps[-1]['id'], 'x': 25, 'z': -7.5, 'gizli': True, 'cik': [25, -1]})   # Zindan Portalı artık kaleye çıkar
    # Mor Muhafızlar Hisarı (kullanıcının Citadel of the Violet Wardens modeli): mor rün dairesinde büyük boss
    # tools/mapmeshy.py --scale 50 --grid 5 --seed 0,20 --step 0.45 --clear 2.4 --cell 0.3 --wall --doldur 120 --bridge=0,-16,-27,0,-26,-24,13 --bridge=0,-25,-24,0,-31,-22.5,4
    mobs['gece_lord']['drops'] = mobs['gece_lord']['drops'] + [['kanat_neon_ucurum', 0.003]]   # 9.408
    hl = json.loads(json.dumps(mobs['gece_lord'])); hl.update({'name': 'Mor Hisar Lordu', 'lv': 97, 'hp': int(hl['hp'] * 1.5), 'exp': int(hl['exp'] * 1.5), 'yang': [int(v * 1.5) for v in hl['yang']], 'scale': 1.5, 'range': 6.2, 'hitR': 4.0, 'bossCfg': {**hl['bossCfg'], 'fw': 4.8, 'dmg': 0.9}}); mobs['hisar_lord'] = hl   # Gece Zırhlı Savaş Lordu'nun iri hali (6,6 m)
    maps.append({'id': len(maps), 'name': 'Mor Muhafızlar Hisarı', 'minLevel': 85, 'theme': 'mor_hisar', 'village': False, 'tpOk': True, 'noRoad': True, 'koy': 0, 'tier': 9, 'seed': 6666,
                 'bounds': [-26, 76], 'spawns': [], 'bosses': ['hisar_lord'], 'bossSpots': [[25, 24]], 'hunt': [25, 33, 24], 'stoneDrops': [], 'stones': 0, 'spawn': [25, 52], 'zemin': 'bosluk_kaya',
                 'keepOut': [[-60, -60, 110, 110]], 'portals': [{'to': 0, 'x': 25, 'z': 56}], 'grid': True,
                 'model': {'file': 'mor_hisar', 'chunks': 'mor_hisar/manifest.json', 'scale': 50, 'x': 25, 'z': 25, 'noSkirt': True}})
    # Dağ Konağı, Atabis Köyü'nde: güney yolunun ucunda, kapısı meydana bakar (hafif sürüm: tools/mapmeshy.py --far 70000 --tex 2048)
    maps[0]['building'] = {'file': 'dag_konagi_koy', 'base': 28, 'scale': 19, 'x': 24, 'z': 64.5, 'back': True}
    maps[0]['keepOut'] = [[4, 42.5, 45, 88]]; maps[0]['tpGate'] = [33.5, 42.6, -0.35, -0.94]   # ışınlanma portalı yolu kapatmasın
    maps[0]['decor'] = (maps[0].get('decor') or []) + [['kafatasi_ayna', 18.4, -7.2, 0.3], ['kafatasi_ayna', 31.6, -7.2, -0.3]]   # Lanetli Aynalar (Crimson Skull in an Ornate Frame): Zindan Portalı'nın iki yanında
    # Atabis Köyü suru (Obsidian Arcane Gate + Azure Runic Obelisk), dört köşede Kor Feneri Kulesi (Ember Crown), doğu yolunda Çarkçı Atölyesi (Cogsmith's Workshop), surun içi arnavut kaldırımı
    maps[0]['sur'] = True; maps[0]['surZemin'] = 'koy_tas'
    maps[0]['decor'] += [['kor_fener_kulesi', round(25 + sx_ * 62 * 0.7071, 1), round(25 + sz_ * 62 * 0.7071, 1), 0.7854] for sx_ in (-1, 1) for sz_ in (-1, 1)] + [['carkci_atolyesi', 69, 5, 0.0], ['kara_pagoda', 60, 49, 0.0]]
    maps[0]['dungeonGate'] = [25, -9, 0]; maps[0]['npcList'] = [{'kind': 'dungeon', 'name': 'Zindan Bekçisi', 'x': 27.6, 'z': 0.4}]
    for name, data in (('items.json', items), ('mobs.json', mobs), ('maps.json', maps), ('skills.json', SKILLS)):
        with open(os.path.join(ROOT, name), 'w', encoding='utf8') as f:
            json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
    print(f'{len(items)} eşya, {len(mobs)} yaratık, {len(maps)} harita yazıldı.')
