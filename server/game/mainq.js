// Ana görevler (Menü › Görevler penceresinde): envanterin 2. ve 3. sayfası ile savaş atı.
// Seviyesi gelince görev kendiliğinden başlar; ilerleme canavar, metin taşı ve boss'larla artar.
// Durum karakterin görevlerinde saklanır: p.quests.mq[id] = { st: 'active'|'ready'|'done', c: { sayaçlar } }
const R = require('./rules');

const MAIN = [
  // başlangıç görevleri: yeni karakteri oyunda tutar ve beceri ekranına yönlendirir
  { id: 'ilk', name: 'İlk Adımlar', lv: 1, text: 'Başlangıç haritasında 10 canavar yen.', goals: { kill: 10 },
    reward: '10 Mor Yaprak.', give: [['yaprak_mor', 10]] },
  { id: 'beceri', name: 'Beceri Çırağı', lv: 5, after: 'ilk', text: 'Beceri ekranını (sol taraftaki kılıç düğmesi) aç ve 3 beceri puanı harca.', goals: { skillup: 3 },
    reward: '10 Mavi Yaprak.', give: [['yaprak_mavi', 10]] },
  { id: 'avci1', name: 'Vahşi Avcı', lv: 5, after: 'beceri', text: 'Herhangi bir haritada 60 canavar yen.', goals: { kill: 60 },
    reward: '15 Kırmızı Yaprak.', give: [['yaprak_kirmizi', 15]] },
  { id: 'metin1', name: 'İlk Metin', lv: 10, after: 'avci1', text: '3 metin taşı kır.', goals: { stone: 3 },
    reward: '15 Mor Yaprak, 15 Mavi Yaprak.', give: [['yaprak_mor', 15], ['yaprak_mavi', 15]] },
  { id: 'boss1', name: 'Boss Avı', lv: 20, after: 'metin1', text: '1 boss yen. Boss\'lar zordur; arkadaşlarınla birlikte dene.', goals: { boss: 1 },
    reward: '20 Mor, 20 Mavi, 20 Kırmızı Yaprak.', give: [['yaprak_mor', 20], ['yaprak_mavi', 20], ['yaprak_kirmizi', 20]] },
  { id: 'bag2', name: 'Çanta Ustası I', lv: 10, text: 'Herhangi bir haritada 150 canavar yen.', goals: { kill: 150 },
    reward: 'Envanterin 2. sayfası açılır (+45 yuva).' },
  { id: 'bag3', name: 'Çanta Ustası II', lv: 30, after: 'bag2', text: '10 metin taşı kır ve 3 boss yen.', goals: { stone: 10, boss: 3 },
    reward: 'Envanterin 3. sayfası açılır (+45 yuva).' },
  { id: 'warhorse', name: 'Savaş Kaplanı', lv: 50, needHorse: true, text: 'Seviyesi 45 ve üstü 100 canavar yen. (Önce Seyis\'in at görevini bitirmiş olmalısın.)',
    goals: { kill45: 100 }, reward: 'Savaş Kaplanı Mührü: zırhlı kaplana binersin; üstündeyken saldırabilirsin ve attan hızlı koşar.' },
  { id: 'petmetin', name: 'Metin Avcısı', lv: 10, text: '50 metin taşı kır.', goals: { stone: 50 },
    reward: 'Pet Geliştirme Perşömeni: kuşandığın evcil hayvan 1 seviye atlar.' },
];
const LABEL = { skillup: 'Beceri puanı', kill: 'Canavar', kill45: 'Canavar (Sv. 45+)', stone: 'Metin', boss: 'Boss' };

function createMainQuests(W) {
  const state = (p) => { p.quests.mq = p.quests.mq || {}; return p.quests.mq; };
  function list(p) {
    const mq = state(p);
    return MAIN.map((q) => {
      const s = mq[q.id], c = (s && s.c) || {};
      const need = Object.values(q.goals).reduce((a, b) => a + b, 0);
      const have = Object.entries(q.goals).reduce((a, [k, n]) => a + Math.min(n, c[k] || 0), 0);
      const parts = Object.entries(q.goals).map(([k, n]) => `${LABEL[k]} ${Math.min(n, c[k] || 0)}/${n}`).join(' · ');
      const st = s ? s.st : p.level < q.lv ? 'locked' : 'wait';
      return { id: q.id, name: q.name, lv: q.lv, text: q.text, reward: q.reward, st, have, need, parts };
    });
  }
  function send(p) { if (p.socket) p.socket.emit('mainQuests', list(p)); }
  // seviyesi gelen (ve öncekisi biten) görevleri başlat
  function refresh(p, quiet = false) {
    const mq = state(p);
    for (const q of MAIN) {
      if (mq[q.id] || p.level < q.lv) continue;
      if (q.after && !(mq[q.after] && mq[q.after].st === 'done')) continue;
      if (q.needHorse && p.quests.horse !== 'done') continue;
      mq[q.id] = { st: 'active', c: {} };
      if (!quiet) W.notice(p, `Yeni görev: ${q.name}. Menü › Görevler'e bak.`);
    }
    send(p);
  }
  function bump(p, key, n = 1) {
    const mq = state(p);
    for (const q of MAIN) {
      const s = mq[q.id];
      if (!s || s.st !== 'active' || !q.goals[key]) continue;
      s.c[key] = Math.min(q.goals[key], (s.c[key] || 0) + n);
      if (Object.entries(q.goals).every(([k, v]) => (s.c[k] || 0) >= v)) {
        s.st = 'ready';
        W.notice(p, `${q.name} tamamlandı! Menü › Görevler'den ödülünü al.`);
      }
      send(p);
    }
  }
  function claim(p, id) {
    const q = MAIN.find((x) => x.id === id), mq = state(p), s = q && mq[q.id];
    if (!s || s.st !== 'ready') return;
    if (id === 'bag2') p.quests.bag = Math.max(1, p.quests.bag || 0);
    if (id === 'bag3') p.quests.bag = Math.max(2, p.quests.bag || 0);
    if (id === 'warhorse') {
      // eski At Mührü'nün yerine Savaş Kaplanı Mührü
      const old = p.inventory.findIndex((i) => i.key === 'at_muhru');
      if (old >= 0) p.inventory.splice(old, 1);
      if (!W.addItem(p, 'savas_muhru', 1)) { if (old >= 0) W.addItem(p, 'at_muhru', 1); W.notice(p, 'Envanterinde yer aç.'); return; }
      p.quests.warhorse = 'done';
    }
    if (q.give) {
      for (const [k, n] of q.give) if (!W.addItem(p, k, n)) { W.notice(p, 'Envanterinde yer aç.'); return; }
    }
    if (id === 'petmetin') { if (!W.addItem(p, 'pet_persomen', 1)) { W.notice(p, 'Envanterinde yer aç.'); return; } }
    s.st = 'done';
    W.notice(p, `${q.name} ödülü: ${q.reward}`);
    W.sendInv(p); W.save(p);
    refresh(p);
  }
  return {
    MAIN,
    onConnect(p, socket) {
      socket.on('mainGet', () => refresh(p, true));
      socket.on('mainClaim', (id) => claim(p, String(id)));
      refresh(p, true);
    },
    onLevel(p) { refresh(p); },
    onMobKilled(p, m) {
      bump(p, 'kill');
      if ((m.d.lv || 0) >= 45) bump(p, 'kill45');
      if (m.d.boss) bump(p, 'boss');
    },
    onSkillUp(p) { bump(p, 'skillup'); },
    onStoneBroken(p) { bump(p, 'stone'); },
    refresh,
  };
}

module.exports = { createMainQuests, MAIN };
