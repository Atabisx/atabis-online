// Giriş ekranı içeriği: duyurular, etkinlikler, sürüm ve Discord bağlantısı buradan düzenlenir.
export const VERSION = '0.9.26';
export const BUILD_DATE = 'Kasım 2026';
// Discord davet bağlantını buraya yaz (örn. 'https://discord.gg/xxxxx'); boşsa buton bilgi verir.
export const DISCORD_URL = '';

export const SERVERS = [
  { id: 1, name: 'Atabis · Ana Sunucu', sub: 'Sv. 1-99 · Türkçe', live: true },
  { id: 2, name: 'Atabis · Test Sunucusu', sub: 'Yeni sürüm denemeleri', live: false },
];

export const NEWS = [
  { tag: 'GÜNCELLEME', date: '29 Kas', title: 'Metin2 tarzı Atabis Köyü', text: 'Köy kırmızı sütunlu, kıvrık çatılı saray evleri ve "ATABİS KÖYÜ" kapılarıyla yenilendi. Depo ve Kâhin NPC\'leri geldi.' },
  { tag: 'EŞYA', date: '29 Kas', title: 'Yeni dönüşüm zincirleri', text: 'Zırh, kalkan, küpe ve kolye evrim zincirleri güncellendi; inciler artık kendi modelini kullanıyor.' },
  { tag: 'ZİNDAN', date: '28 Kas', title: 'Karanlık Mağara ve Mağara Golemi', text: 'Zindanda tek boss: Mağara Golemi. Pet ve kadim eşyalar (Efsun, Değiştirme Taşı, Kutsama) oyunda.' },
];

export const EVENTS = [
  { title: 'Yılbaşı Köyü', text: 'Köy süslendi; meydanda tavuklar dolaşıyor.', badge: 'AKTİF' },
  { title: 'Mağara Golemi', text: 'Karanlık Mağara zindanında tek boss seni bekliyor.', badge: 'AKTİF' },
];
