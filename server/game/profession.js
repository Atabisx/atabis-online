// Meslekler: simya (iksir), zanaat (cevherden değerli eşya). Cevherler yaratıklardan düşer.
// Veri oyuncunun kayıtlı `quests.prof` alanında tutulur; veritabanı değişikliği gerekmez.
const R = require('./rules');

const MAX_LV = 10;
const need = (lv) => 20 * lv * lv;               // bir sonraki seviye için gereken tecrübe
const PROFS = { alch: 'Simya', craft: 'Zanaat' };
// cevher tablosu: [anahtar, gereken meslek sv., gereken harita sv., ağırlık, tecrübe]
const ORES = [['cevher_bakir', 1, 0, 40, 2], ['cevher_demir', 1, 20, 30, 3], ['cevher_gumus', 3, 36, 18, 5], ['cevher_altin', 5, 50, 9, 8], ['cevher_mithril', 7, 64, 3, 14]];
// tarifler: [anahtar] => { prof, lv, name, cost(yang), in:[[eşya,adet]], out:[eşya,adet], xp }
const RECIPES = {
  a_hp: { prof: 'alch', lv: 1, name: 'Büyük Can İksiri x10', cost: 20000, in: [['ot_sifa', 3]], out: ['p_hp4', 10], xp: 6 },
  a_guc: { prof: 'alch', lv: 2, name: 'Güç İksiri', cost: 60000, in: [['ot_guc', 4], ['ot_sifa', 2]], out: ['el_guc', 1], xp: 10 },
  a_savun: { prof: 'alch', lv: 3, name: 'Taş Deri İksiri', cost: 80000, in: [['ot_guc', 3], ['cevher_demir', 2]], out: ['el_savun', 1], xp: 12 },
  a_can: { prof: 'alch', lv: 4, name: 'Can İksiri', cost: 100000, in: [['ot_sifa', 6], ['ot_ruh', 1]], out: ['el_can', 1], xp: 16 },
  a_hiz: { prof: 'alch', lv: 5, name: 'Rüzgar İksiri', cost: 120000, in: [['ot_ruh', 3]], out: ['el_hiz', 1], xp: 20 },
  c_yaprak: { prof: 'craft', lv: 1, name: 'Yükseltme Yaprağı (3 renk)', cost: 100000, in: [['cevher_bakir', 6]], out: ['yaprak_mor', 1], also: [['yaprak_mavi', 1], ['yaprak_kirmizi', 1]], xp: 8 },
  c_kutsama: { prof: 'craft', lv: 2, name: 'Kutsama Kağıdı', cost: 150000, in: [['cevher_demir', 4], ['cevher_gumus', 2]], out: ['kutsama', 1], xp: 14 },
  c_efsun: { prof: 'craft', lv: 4, name: 'Efsun Değiştirme', cost: 300000, in: [['cevher_gumus', 3], ['cevher_altin', 2]], out: ['efsun_degis', 1], xp: 24 },
  c_tuy: { prof: 'craft', lv: 8, name: 'Kanat Tüyü x2', cost: 600000, in: [['cevher_altin', 3], ['cevher_mithril', 3]], out: ['kanat_tuyu', 2], xp: 48 },
};
const NEW_HERBS = ['ot_zumrut', 'ot_altin', 'ot_alev', 'ot_kaya', 'ot_kan', 'ot_bulut'];
const HERB_TABLE = [['ot_sifa', 55], ['ot_guc', 35], ['ot_ruh', 10]];

function createProfession(W) {
  const { notice, addItem, sendInv, save, countItem, takeItem } = W;
  const st = (p) => {
    p.quests = p.quests || {};
    const o = p.quests.prof || (p.quests.prof = {});
    for (const k of Object.keys(PROFS)) o[k] = o[k] || { lv: 1, xp: 0 };
    return o;
  };
  function gain(p, prof, xp) {
    const s = st(p)[prof];
    if (s.lv >= MAX_LV) return;
    s.xp += xp;
    while (s.lv < MAX_LV && s.xp >= need(s.lv)) { s.xp -= need(s.lv); s.lv++; notice(p, `${PROFS[prof]} seviye ${s.lv} oldu!`); }
    if (s.lv >= MAX_LV) s.xp = 0;
  }
  function canFit(p, items) {
    const sim = { inventory: p.inventory.map((i) => ({ ...i })), nextUid: p.nextUid, quests: p.quests };
    for (const [k, n] of items) if (!addItem(sim, k, n)) return false;
    return true;
  }
  const view = (p) => {
    const s = st(p);
    return { profs: Object.keys(PROFS).map((k) => ({ key: k, name: PROFS[k], lv: s[k].lv, xp: s[k].xp, need: s[k].lv >= MAX_LV ? 0 : need(s[k].lv), max: MAX_LV })),
      herbs: NEW_HERBS.map((k) => ({ key: k, name: R.ITEMS[k].name, pot: R.ITEMS[R.ITEMS[k].potion].name, have: countItem(p, k) })),
      recipes: Object.entries(RECIPES).map(([key, r]) => ({ key, prof: r.prof, lv: r.lv, name: r.name, cost: r.cost, in: r.in.map(([k, n]) => ({ key: k, name: R.ITEMS[k].name, n, have: countItem(p, k) })), out: [r.out, ...(r.also || [])].map(([k, n]) => ({ key: k, name: R.ITEMS[k].name, n })) })) };
  };
  const send = (p) => p.socket.emit('prof', view(p));

  // ---- üretim ----
  function make(p, key) {
    const r = RECIPES[key]; if (!r) return;
    const s = st(p)[r.prof];
    if (s.lv < r.lv) { notice(p, `${PROFS[r.prof]} seviyen ${r.lv} olmalı.`); return; }
    if (p.yang < r.cost) { notice(p, `${r.cost.toLocaleString('tr-TR')} Yang gerekir.`); return; }
    for (const [k, n] of r.in) if (countItem(p, k) < n) { notice(p, `Yetersiz malzeme: ${R.ITEMS[k].name} x${n}`); return; }
    const outs = [r.out, ...(r.also || [])];
    for (const [k, n] of r.in) takeItem(p, k, n);          // malzemeyi önce çek, yer açılmış olabilir
    if (!canFit(p, outs)) { for (const [k, n] of r.in) addItem(p, k, n); sendInv(p); notice(p, 'Çantanda yer aç.'); return; }
    p.yang -= r.cost;
    for (const [k, n] of outs) addItem(p, k, n);
    gain(p, r.prof, r.xp);
    notice(p, `${r.name} hazır!`);
    sendInv(p); send(p); save(p);
  }
  // yaratık kesince nadiren ot düşer
  function onKill(p, m) {
    if (!m || (m.d && m.d.lv < 10)) return;
    // cevher: yaratıktan düşer (yaratık seviyesine uygun türler; boss 3 adet, daha bol)
    if (Math.random() < (m.d.boss ? 0.6 : 0.05)) {
      const ok = ORES.filter((o) => o[2] <= (m.d.lv || 0));
      let r = Math.random() * ok.reduce((a, o) => a + o[3], 0), ore = ok[0];
      for (const o of ok) { r -= o[3]; if (r <= 0) { ore = o; break; } }
      if (ore && addItem(p, ore[0], m.d.boss ? 3 : 1)) { notice(p, `${R.ITEMS[ore[0]].name} düştü.`); sendInv(p); }
    }
    if (Math.random() < (m.d.boss ? 0.5 : 0.03)) {
      let r = Math.random() * 100, key = HERB_TABLE[0][0];
      for (const [k, w] of HERB_TABLE) { r -= w; if (r <= 0) { key = k; break; } }
      if (addItem(p, key, m.d.boss ? 3 : 1)) { sendInv(p); }
    }
  }
  function onLevel(p) {
  }
  function onConnect(p, socket) {
    st(p); onLevel(p);
    socket.on('profGet', () => send(p));
    socket.on('craftMake', (k) => make(p, String(k)));
    // Simyacı: her ot %20 şansla 20 iksir olur (başarısız olursa ot yanar)
    socket.on('alchHerb', (k, all) => {
      k = String(k); if (!NEW_HERBS.includes(k)) return;
      const def = R.ITEMS[k], pot = def && def.potion; if (!pot) return;
      let n = all ? Math.min(countItem(p, k), 20) : Math.min(1, countItem(p, k));
      if (n < 1) { notice(p, 'Bu otun yok.'); return; }
      let win = 0; for (let i = 0; i < n; i++) if (Math.random() < 0.2) win++;
      takeItem(p, k, n);
      if (win && !canFit(p, [[pot, 20 * win]])) { addItem(p, k, n); sendInv(p); notice(p, 'Çantanda yer aç.'); return; }
      if (win) { addItem(p, pot, 20 * win); notice(p, `Simyacı ${win} otu iksire çevirdi: ${R.ITEMS[pot].name} x${20 * win}!`); }
      else notice(p, `Simyacı denedi ama ${n > 1 ? 'otlar' : 'ot'} yandı. (%20 şans)`);
      sendInv(p); send(p);
    });
  }
  return { onConnect, onKill, onLevel };
}
module.exports = { createProfession, RECIPES };
