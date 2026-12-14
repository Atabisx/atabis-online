// Yönetim paneli: oyun verisi düzenleme (düşme oranları, yaratıklar, eşyalar, haritalar).
// Değişiklikler sunucuda saklanır ve anında oyuna yansır.
export function editorPage(ctx) {
  const { api, run, upload, esc, openModal, closeModal, data, reload, icon, has3D, viewer, itemObject, buildMob, MOB_MODELS } = ctx;
  const mobIcon = (d) => { const m = d.style && d.style.model; const sp = m && MOB_MODELS[m]; return `<div class="ic" style="border-color:${esc(d.color)}">${d.boss ? '👑' : '🐾'}${m ? `<i>${sp && sp.kind === 'skel' ? 'ANİM' : '3D'}</i>` : ''}</div>`; };
  const main = document.getElementById('main');
  let tab = 'genel', q = '', cat = 'hepsi', mcat = 'hepsi', info = null;

  const itemOptions = () => Object.entries(data().ITEMS).map(([k, d]) => `<option value="${esc(k)}">${esc(d.name)}</option>`).join('');
  const mobOptions = () => Object.entries(data().MOBS).map(([k, d]) => `<option value="${esc(k)}">${esc(d.name)} (Sv.${d.lv})</option>`).join('');
  const resolveKey = (v, dict) => {
    v = String(v || '').trim(); if (dict[v]) return v;
    const hit = Object.entries(dict).find(([, d]) => d.name.toLocaleLowerCase('tr') === v.toLocaleLowerCase('tr'));
    return hit ? hit[0] : null;
  };
  const changed = (sec, key) => !!(info && info.saved[sec] && info.saved[sec][key]);

  async function render() {
    info = await api('/api/admin/data');
    const chips = [['genel', 'Genel'], ['mobs', 'Yaratıklar'], ['items', 'Eşyalar'], ['maps', 'Haritalar'], ['skills', 'Beceriler'], ['classes', 'Sınıflar'], ['shops', 'Dükkânlar'], ['objects', 'Nesneler'], ['rules', 'Kurallar']]
      .map(([k, l]) => `<button data-k="${k}" class="${tab === k ? 'on' : ''}">${l}</button>`).join('');
    main.innerHTML = `<h2>Oyun Ayarları</h2><div class="chips" id="ech">${chips}</div><div id="ebody" style="margin-top:10px"></div>
      <datalist id="dlItems">${itemOptions()}</datalist><datalist id="dlMobs">${mobOptions()}</datalist>`;
    main.querySelectorAll('#ech button').forEach((b) => (b.onclick = () => { tab = b.dataset.k; q = ''; render(); }));
    ({ genel, mobs: listMobs, items: listItems, maps: listMaps, skills: listSkills, classes: listClasses, shops: listShops, objects: listObjects, rules })[tab]();
  }

  // ---------- genel ----------
  function genel() {
    const g = info.global;
    document.getElementById('ebody').innerHTML = `<div class="card">
      <h3 style="margin-top:0">Düşme ve yang çarpanları (bütün haritalar)</h3>
      <div class="row"><label class="f" style="flex:1">Eşya düşme çarpanı<input class="in" id="gDrop" type="number" step="0.1" min="0" max="100" value="${g.dropMul}"></label>
      <label class="f" style="flex:1">Yang düşme çarpanı<input class="in" id="gYang" type="number" step="0.1" min="0" max="100" value="${g.yangMul}"></label></div>
      <p class="muted">1 = normal, 2 = iki katı, 0 = hiç düşmez. Tecrübe oranı ve etkinlikler "Duyuru, EXP ve Etkinlik" sekmesinde.</p>
      <div class="row"><button class="btn gold" id="gSave">Kaydet</button><button class="btn" id="gRespawn">Bütün haritaları yeniden doldur</button></div></div>
      <div class="card" style="margin-top:10px"><b>Nasıl çalışır?</b><p class="muted" style="margin:6px 0 0">Yaratıklar sekmesinden can, saldırı, savunma, tecrübe, yang, doğma süresi ve düşürdükleri eşyaları; Eşyalar sekmesinden fiyat, seviye ve değerleri; Haritalar sekmesinden hangi boss ve yaratıkların doğacağını değiştirirsin. Kaydedince anında oyuna yansır ve sunucu yeniden başlasa da kalır. "Özgün değerlere dön" düğmesi kendi yaptığın değişikliği siler.</p></div>`;
    document.getElementById('gSave').onclick = () => run('/api/admin/global', { dropMul: Number(document.getElementById('gDrop').value), yangMul: Number(document.getElementById('gYang').value) }, render);
    document.getElementById('gRespawn').onclick = () => run('/api/admin/respawn', {});
  }


  // ---------- beceriler ve sınıflar ----------
  const CLS_NAME = { savasci: 'Şövalye', ninja: 'Suikastçı', sura: 'Lanetli', saman: 'Büyücü', okcu: 'Ejder Fatihi', elf: 'Solgun Elf Suikastçısı' };
  const TARGET = { front: ['⚔️', 'Öndekilere'], aoe: ['💥', 'Çevre (alan)'], single: ['🎯', 'Tek hedef'], self: ['✨', 'Kendine'], dash: ['💨', 'Atılış'], chain: ['⚡', 'Zincir'], multi: ['🏹', 'Çoklu'] };
  const skillIcon = (sk) => `<div class="ic" style="border-color:${esc(sk.color)};box-shadow:inset 0 0 14px ${esc(sk.color)}66">${(TARGET[sk.target] || ['✨'])[0]}</div>`;
  const classIcon = (c) => `<div class="ic" style="border-color:${esc(c.color)};box-shadow:inset 0 0 14px ${esc(c.color)}66">🧙</div>`;
  const flatSkills = () => Object.entries(data().SKILLS).flatMap(([cls, arr]) => arr.map((sk) => ({ ...sk, cls })));
  const SKILL_FIELDS = [['mult', 'Hasar çarpanı', 0.05], ['multLv', 'Seviye başı hasar', 0.01], ['mp', 'Mana', 1], ['mpLv', 'Seviye başı mana', 0.5], ['cd', 'Bekleme (sn)', 0.5], ['radius', 'Menzil/yarıçap', 0.5],
    ['range', 'Uzaklık', 0.5], ['dist', 'Atılış mesafesi', 0.5], ['stun', 'Sersemletme (sn)', 0.1], ['knock', 'Savurma', 0.5], ['splash', 'Sıçrama', 0.5], ['crit', 'Kritik %', 1], ['dot', 'Zamanla hasar', 0.05], ['lifesteal', 'Can çalma', 0.01],
    ['count', 'Adet', 1], ['combo', 'Vuruş sayısı', 1], ['blink', 'Işınlanma', 0.5]];
  function listSkills() {
    listShell('Beceri ara…');
    fill = () => {
      const rows = flatSkills().filter((sk) => !q || lc(sk.name).includes(lc(q)) || lc(CLS_NAME[sk.cls]).includes(lc(q)));
      document.getElementById('elist').innerHTML = rows.map((sk) => `<div class="it" data-k="${esc(sk.key)}">${skillIcon(sk)}<div class="t"><b>${esc(sk.name)}${changed('skills', sk.key) ? ' ✎' : ''}</b><span>${esc(CLS_NAME[sk.cls] || sk.cls)} · ${(TARGET[sk.target] || ['', sk.target])[1]} · ${sk.mp} mana · ${sk.cd} sn</span></div></div>`).join('') || '<div class="muted">Bulunamadı.</div>';
      document.querySelectorAll('#elist .it').forEach((e) => (e.onclick = () => openSkill(e.dataset.k)));
    }; fill();
  }
  function openSkill(key) {
    const d = flatSkills().find((x) => x.key === key);
    const fields = SKILL_FIELDS.filter(([f]) => d[f] !== undefined || ['mult', 'mp', 'cd'].includes(f));
    openModal(`<div class="mhead">${skillIcon(d)}<h2>${esc(d.name)}</h2><button class="btn sm" data-close>✕</button></div>
      <div class="muted" style="margin-bottom:6px">${esc(CLS_NAME[d.cls] || d.cls)} · ${(TARGET[d.target] || ['', d.target])[1]}</div>
      <div class="kv" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr))">${txtField('name', 'Ad', d.name)}${fields.map(([f, l, st]) => numField(f, l, d[f] ?? 0, st)).join('')}</div>
      <label class="f" style="margin-top:8px">Açıklama<textarea class="in" data-f="desc" rows="3">${esc(d.desc || '')}</textarea></label>
      <p class="muted">Seviye başına: hasar = çarpan + seviye başı hasar × (seviye-1), mana benzer. Değişiklik anında kaydolur; oyuncular sayfayı yenileyince görür.</p>
      ${foot('skills', key)}`);
    const box = document.getElementById('mbox');
    box.querySelector('#fSave').onclick = () => {
      try {
        const patch = {};
        for (const f of ['name', 'desc']) { const v = readNum(box, f); if (v !== undefined && v !== d[f]) patch[f] = v; }
        for (const [f] of fields) { const v = readNum(box, f); if (v === '' || v === undefined) continue; if (Number(v) !== (d[f] ?? 0)) patch[f] = Number(v); }
        if (!Object.keys(patch).length) return ctx.toast('Değişiklik yok.');
        save('skills', key, patch);
      } catch (e) { ctx.toast(e.message, true); }
    };
    const rs = box.querySelector('#fReset'); if (rs) rs.onclick = () => resetBtn('skills', key);
  }
  function listClasses() {
    document.getElementById('ebody').innerHTML = '<div class="grid" id="elist" style="grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:8px"></div>';
    document.getElementById('elist').innerHTML = Object.entries(data().CLASSES).map(([k, c]) => `<div class="it" data-k="${esc(k)}">${classIcon(c)}<div class="t"><b>${esc(c.name)}${changed('classes', k) ? ' ✎' : ''}</b><span>Can ${c.hp} · Mana ${c.mp} · Saldırı ×${c.atk} · Savunma ${c.def}</span></div></div>`).join('');
    document.querySelectorAll('#elist .it').forEach((e) => (e.onclick = () => openClass(e.dataset.k)));
  }
  function openClass(key) {
    const d = data().CLASSES[key];
    openModal(`<div class="mhead">${classIcon(d)}<h2>${esc(d.name)}</h2><button class="btn sm" data-close>✕</button></div>
      <div class="kv" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr))">${txtField('name', 'Ad', d.name)}${numField('hp', 'Başlangıç canı', d.hp)}${numField('mp', 'Başlangıç manası', d.mp)}${numField('atk', 'Saldırı çarpanı', d.atk, 0.05)}${numField('def', 'Savunma', d.def)}</div>
      <label class="f" style="margin-top:8px">Açıklama<textarea class="in" data-f="desc" rows="3">${esc(d.desc || '')}</textarea></label>
      <p class="muted">Bu değerler karakterin temel değerleridir; seviye, eşya ve durum puanları üstüne eklenir.</p>
      ${foot('classes', key)}`);
    const box = document.getElementById('mbox');
    box.querySelector('#fSave').onclick = () => {
      try {
        const patch = {};
        for (const f of ['name', 'desc']) { const v = readNum(box, f); if (v !== undefined && v !== d[f]) patch[f] = v; }
        for (const f of ['hp', 'mp', 'atk', 'def']) { const v = readNum(box, f); if (v === '' || v === undefined) continue; if (Number(v) !== d[f]) patch[f] = Number(v); }
        if (!Object.keys(patch).length) return ctx.toast('Değişiklik yok.');
        save('classes', key, patch);
      } catch (e) { ctx.toast(e.message, true); }
    };
    const rs = box.querySelector('#fReset'); if (rs) rs.onclick = () => resetBtn('classes', key);
  }

  // ---------- dükkânlar ve NPC'ler ----------
  const SHOP_KINDS = [['potions', '🧪 İksir ve özel'], ['weapons', '⚔️ Silah'], ['armor', '🛡️ Zırh ve takı'], ['cosmetics', '👗 Kostüm ve kanat']];
  const NPC_KIND = { potions: '🧪', blacksmith: '🔨', dungeon: '🏰', shop: '🏪' };
  function listShops() {
    const maps = data().MAPS.filter((m) => m.shop);
    document.getElementById('ebody').innerHTML = `<div class="grid" id="elist" style="grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:8px"></div>`;
    document.getElementById('elist').innerHTML = maps.map((m) => `<div class="it" data-k="${m.id}"><div class="ic">🏪</div><div class="t"><b>${esc(m.name)}${changed('maps', m.id) && info.saved.maps[m.id].shop ? ' ✎' : ''}</b><span>${Object.values(m.shop).reduce((a, l) => a + l.length, 0)} ürün · ${(m.npcList || []).length} NPC</span></div></div>`).join('');
    document.querySelectorAll('#elist .it').forEach((e) => (e.onclick = () => openShop(Number(e.dataset.k))));
  }
  function openShop(id) {
    const m = data().MAPS.find((x) => x.id === id), items = data().ITEMS;
    const priceOf = (k) => (items[k] && items[k].price !== undefined ? items[k].price : null);
    const tot = (l) => l.reduce((a, k) => a + (priceOf(k) || 0), 0);
    openModal(`<div class="mhead"><div class="ic">🏪</div><h2>${esc(m.name)} dükkânı</h2><button class="btn sm" data-close>✕</button></div>
      <p class="muted">Eşya adını yazman yeterli. Fiyat ve özellikler "Eşyalar" sekmesinden değişir. Sıra, dükkândaki sıradır.</p>
      ${SHOP_KINDS.map(([k, t]) => listEditor('s_' + k, `${t} <span class="muted">(${m.shop[k] ? m.shop[k].length : 0} ürün)</span>`, 'item', m.shop[k] || [])).join('')}
      ${(m.npcList || []).length ? `<h3>NPC'ler</h3>${m.npcList.map((n, i) => `<div class="row" data-npc="${i}" style="margin-bottom:6px"><span style="font-size:22px">${NPC_KIND[n.kind] || '🧍'}</span><input class="in" data-n="name" value="${esc(n.name)}" style="flex:1;min-width:120px"><input class="in" data-n="x" type="number" value="${n.x}" style="width:70px" title="x"><input class="in" data-n="z" type="number" value="${n.z}" style="width:70px" title="z"></div>`).join('')}<div class="muted">Ad, x ve z (harita üzerindeki konum). NPC türü değişmez.</div>` : ''}
      ${foot('maps', id)}`);
    const box = document.getElementById('mbox'); wire(box);
    box.querySelector('#fSave').onclick = () => {
      try {
        const patch = {}, shop = {};
        for (const [k] of SHOP_KINDS) { const l = readList(box, 's_' + k); if (l.length || m.shop[k]) shop[k] = l; }
        if (!sameJSON(shop, { potions: [], weapons: [], armor: [], cosmetics: [], ...m.shop })) patch.shop = shop;
        if (m.npcList) {
          const npcs = [...box.querySelectorAll('[data-npc]')].map((r, i) => ({ name: r.querySelector('[data-n=name]').value, x: Number(r.querySelector('[data-n=x]').value), z: Number(r.querySelector('[data-n=z]').value) }));
          if (!sameJSON(npcs, m.npcList.map((n) => ({ name: n.name, x: n.x, z: n.z })))) patch.npcList = npcs;
        }
        if (!Object.keys(patch).length) return ctx.toast('Değişiklik yok.');
        save('maps', id, patch);
      } catch (e) { ctx.toast(e.message, true); }
    };
    const rs = box.querySelector('#fReset'); if (rs) rs.onclick = () => resetBtn('maps', id);
  }

  // ---------- kurallar (genel sayılar) ----------
  const WB_TIERS = [['first', '🥇 1. sıra'], ['top3', '🥈 2-3. sıra'], ['top10', '🥉 4-10. sıra'], ['all', '👥 Katılan herkes (boss ölürse)'], ['lastHit', '🗡️ Son vuruşu yapan']];
  const wbRow = (it = []) => `<div class="row" data-wrow style="margin-bottom:4px"><input class="in" data-wk list="dlItems" style="flex:1;min-width:120px" placeholder="eşya adı" value="${esc(it[0] && data().ITEMS[it[0]] ? data().ITEMS[it[0]].name : '')}"><input class="in" data-wn type="number" min="1" style="width:64px" title="adet" value="${it[1] ?? 1}"><input class="in" data-wc type="number" min="0" max="100" style="width:70px" title="şans %" value="${it[2] ?? 100}"><button class="btn sm red" data-wdel>✕</button></div>`;
  function rules() {
    const t = info.tune.now, b = info.tune.base, sv = info.tune.saved || {};
    const one = (id, label, step, hint) => `<label class="f">${label}${sv[id] !== undefined ? ' ✎' : ''}<input class="in" data-t="${id}" type="number" step="${step}" value="${t[id]}"><span class="muted" style="font-size:11px">${hint} · özgün: ${b[id]}</span></label>`;
    const arr = (id, title, names) => `<h3>${title}${sv[id] !== undefined ? ' ✎' : ''}</h3><div class="kv" style="grid-template-columns:repeat(auto-fill,minmax(88px,1fr))">${t[id].map((v, i) => `<label class="f">${names(i)}<input class="in" data-ta="${id}" data-i="${i}" type="number" step="1" min="0" max="100" value="${v}"></label>`).join('')}</div><div class="muted">Özgün: ${b[id].join(', ')}</div>`;
    document.getElementById('ebody').innerHTML = `<div class="card"><h3 style="margin-top:0">Tecrübe ve gelişim</h3>
      <div class="kv" style="grid-template-columns:repeat(auto-fill,minmax(210px,1fr))">
      ${one('expGainMul', 'Tecrübe kazanma çarpanı', 0.1, 'yaratık/boss/taştan gelen EXP × bu sayı')}${one('expNeedMul', 'Seviye için gereken EXP çarpanı', 0.05, 'küçük = daha çabuk seviye atlar')}
      ${one('statPerLevel', 'Seviye başı durum puanı', 1, 'her seviyede kazanılan puan')}${one('mountSpeed', 'Binek hız çarpanı', 0.1, 'ata binince hız ×')}</div></div>
      <div class="card" style="margin-top:10px"><h3 style="margin-top:0">🐉 Dünya boss'u (Pazar 21:00)</h3>
      <div class="kv" style="grid-template-columns:repeat(auto-fill,minmax(210px,1fr))">${one('skillDmgMul', 'Beceri hasar çarpanı', 0.05, 'tüm becerilerin hasarı × bu sayı (1 = eski)')}${one('wbMinLevel', 'Giriş seviyesi', 1, 'katılmak için gereken seviye')}${one('wbMinutes', 'Süre (dakika)', 1, 'boss ne kadar kalır')}${one('wbBaseHp', 'Boss canı', 10000, 'her katılımcıyla büyür')}${one('wbRewardMul', 'Yang ödül çarpanı', 0.1, 'ödül yangı × bu sayı')}</div></div>
      <div class="card" style="margin-top:10px"><h3 style="margin-top:0">🏰 Zindan</h3>
      <div class="kv" style="grid-template-columns:repeat(auto-fill,minmax(210px,1fr))">${one('dgMinLevel', 'Giriş seviyesi', 1, 'gruptaki herkes için')}${one('dgMinutes', 'Süre sınırı (dakika)', 1, 'zindanı bitirme süresi')}${one('dgCooldown', 'Bekleme (dakika)', 1, 'tekrar girmek için')}</div></div>
      <div class="card" style="margin-top:10px"><h3 style="margin-top:0">Demirci ve evrim</h3>
      <div class="kv" style="grid-template-columns:repeat(auto-fill,minmax(210px,1fr))">${one('upgradeCostMul', 'Yükseltme ücreti çarpanı', 0.1, '1 = normal, 0 = bedava')}${one('evolveChance', 'Evrim başarı şansı (%)', 1, '+9 eşyanın üst kademeye evrimi')}</div>
      ${arr('upChance', 'Yükseltme başarı şansı (%)', (i) => '+' + (i + 1))}
      ${arr('stoneUpChance', 'Ruh taşı yükseltme şansı (%)', (i) => 'taş +' + (i + 1))}
      ${arr('stoneAddChance', 'Taş takma şansı (%)', (i) => 'taş +' + i)}</div>
      <div class="card" style="margin-top:10px"><h3 style="margin-top:0">💎 Ruh taşı yükseltme: ekstra eşya${sv.stoneUpItems !== undefined ? ' ✎' : ''}</h3>
      <div class="muted" style="margin-bottom:6px">Taşı bir üst dereceye çıkarmak için Yang'a ek olarak istenen eşyalar. Boş bırakırsan ekstra eşya istenmez. Başarısız olsa da eşyalar harcanır.</div>
      ${[0, 1, 2, 3].map((g) => `<div data-stier="${g}" style="border-top:1px solid #333;padding-top:6px;margin-top:6px"><b>Taş +${g} → +${g + 1}</b><div data-sitems>${t.stoneUpItems[g].map((it) => wbRow([it[0], it[1], 100]).replace(/<input class="in" data-wc[^>]*>/, '')).join('')}</div><button class="btn sm" data-sadd>+ Eşya</button></div>`).join('')}</div>
      <div class="card" style="margin-top:10px"><h3 style="margin-top:0">🎁 Dünya boss'u ödülleri${sv.wbRewards !== undefined ? ' ✎' : ''}</h3>
      <div class="muted" style="margin-bottom:6px">Boss ölünce verilir. İlk 3 / ilk 10 grubu ve "herkes" ödülü birlikte alınır; Ejder Parası en yüksek gruptan gelir. Şans: 100 = kesin.</div>
      ${WB_TIERS.map(([k, l]) => `<div data-tier="${k}" style="border-top:1px solid #333;padding-top:6px;margin-top:6px"><b>${l}</b>
        <div class="row" style="margin:4px 0"><label class="f" style="flex:1">Yang<input class="in" data-w="yang" type="number" min="0" value="${t.wbRewards[k].yang}"></label><label class="f" style="flex:1">Ejder Parası<input class="in" data-w="ep" type="number" min="0" value="${t.wbRewards[k].ep}"></label></div>
        <div data-items>${t.wbRewards[k].items.map(wbRow).join('')}</div><button class="btn sm" data-wadd>+ Eşya</button></div>`).join('')}</div>
      <div class="row" style="margin-top:10px"><button class="btn gold" id="rSave">Kaydet</button><button class="btn red" id="rReset">Hepsini özgün değerlere döndür</button></div>`;
    const wireS = () => {
      document.querySelectorAll('[data-sadd]').forEach((b) => (b.onclick = () => { b.previousElementSibling.insertAdjacentHTML('beforeend', wbRow().replace(/<input class="in" data-wc[^>]*>/, '')); wireS(); }));
      document.querySelectorAll('[data-stier] [data-wdel]').forEach((b) => (b.onclick = () => b.closest('[data-wrow]').remove()));
    }; wireS();
    const readS = () => [0, 1, 2, 3].map((g) => [...document.querySelectorAll(`[data-stier="${g}"] [data-wrow]`)].flatMap((r) => {
      const raw = r.querySelector('[data-wk]').value.trim(); if (!raw) return [];
      const key = resolveKey(raw, data().ITEMS); if (!key) throw new Error('Bulunamadı: ' + raw);
      return [[key, Number(r.querySelector('[data-wn]').value)]];
    }));
    const wireW = () => {
      document.querySelectorAll('[data-wadd]').forEach((b) => (b.onclick = () => { b.previousElementSibling.insertAdjacentHTML('beforeend', wbRow()); wireW(); }));
      document.querySelectorAll('[data-tier] [data-wdel]').forEach((b) => (b.onclick = () => b.closest('[data-wrow]').remove()));
    }; wireW();
    const readW = () => {
      const out = {};
      for (const [k] of WB_TIERS) {
        const box = document.querySelector(`[data-tier="${k}"]`), items = [];
        for (const r of box.querySelectorAll('[data-wrow]')) {
          const raw = r.querySelector('[data-wk]').value.trim(); if (!raw) continue;
          const key = resolveKey(raw, data().ITEMS); if (!key) throw new Error('Bulunamadı: ' + raw);
          items.push([key, Number(r.querySelector('[data-wn]').value), Number(r.querySelector('[data-wc]').value)]);
        }
        out[k] = { yang: Number(box.querySelector('[data-w="yang"]').value), ep: Number(box.querySelector('[data-w="ep"]').value), items };
      }
      return out;
    };
    const read = () => {
      const out = {};
      const w = readW(); if (!sameJSON(w, t.wbRewards)) out.wbRewards = w;
      const su = readS(); if (!sameJSON(su, t.stoneUpItems)) out.stoneUpItems = su;
      document.querySelectorAll('[data-t]').forEach((el) => { const v = Number(el.value); if (el.value !== '' && v !== t[el.dataset.t]) out[el.dataset.t] = v; });
      for (const id of ['upChance', 'stoneUpChance', 'stoneAddChance']) {
        const a = [...document.querySelectorAll(`[data-ta="${id}"]`)].map((el) => Number(el.value));
        if (JSON.stringify(a) !== JSON.stringify(t[id])) out[id] = a;
      }
      return out;
    };
    document.getElementById('rSave').onclick = async () => { let p; try { p = read(); } catch (e) { return ctx.toast(e.message, true); } if (!Object.keys(p).length) return ctx.toast('Değişiklik yok.'); if (await run('/api/admin/tune', p)) render(); };
    document.getElementById('rReset').onclick = async () => {
      if (!confirm('Bütün kural ayarları özgün değerlere dönsün mü?')) return;
      const p = {}; Object.keys(sv).forEach((k) => (p[k] = null)); if (!Object.keys(p).length) return ctx.toast('Zaten özgün.');
      if (await run('/api/admin/tune', p)) render();
    };
  }

  // ---------- listeler ----------
  function listShell(placeholder, extra = '') {
    document.getElementById('ebody').innerHTML = `<div class="row" style="margin-bottom:8px"><input class="in" id="eq" placeholder="${placeholder}" value="${esc(q)}" style="flex:1">${extra}</div><div class="grid items" id="elist"></div>`;
    const inp = document.getElementById('eq'); inp.oninput = () => { q = inp.value; fill(); };
    return inp;
  }
  let fill = () => {};
  const lc = (s) => String(s || '').toLocaleLowerCase('tr');
  function listMobs() {
    listShell('Yaratık ara…', `<button class="btn gold" id="eNew">+ Yeni</button><select class="in" id="emc" style="width:auto"><option value="hepsi" ${mcat === 'hepsi' ? 'selected' : ''}>Hepsi</option><option value="boss" ${mcat === 'boss' ? 'selected' : ''}>Sadece boss</option><option value="normal" ${mcat === 'normal' ? 'selected' : ''}>Sadece normal</option></select>`);
    document.getElementById('emc').onchange = (e) => { mcat = e.target.value; fill(); };
    document.getElementById('eNew').onclick = () => newEntry('mobs');
    fill = () => {
      const rows = Object.entries(data().MOBS).filter(([k, d]) => !d.deleted && (mcat === 'hepsi' || (mcat === 'boss') === !!d.boss) && (!q || lc(d.name).includes(lc(q)) || k.includes(lc(q)))).sort((a, b) => a[1].lv - b[1].lv);
      document.getElementById('elist').innerHTML = rows.map(([k, d]) => `<div class="it" data-k="${esc(k)}">${mobIcon(d)}<div class="t"><b>${esc(d.name)}</b><span>Sv.${d.lv} · ${d.boss ? 'boss · ' : ''}${changed('mobs', k) ? '✎ değişti' : 'özgün'}</span></div></div>`).join('') || '<div class="muted">Bulunamadı.</div>';
      document.querySelectorAll('#elist .it').forEach((e) => (e.onclick = () => openMob(e.dataset.k)));
    }; fill();
  }
  function listItems() {
    const cats = [['hepsi', 'Hepsi', () => true], ['weapon', 'Silah', (d) => d.slot === 'weapon'], ['armor', 'Zırh/Kask/Kalkan', (d) => ['armor', 'helmet', 'shield'].includes(d.slot)], ['taki', 'Takı', (d) => ['shoes', 'bracelet', 'earring', 'necklace'].includes(d.slot)], ['pet', 'Evcil hayvan (pet)', (d) => d.slot === 'pet'], ['koz', 'Kanat/Kostüm', (d) => ['wings', 'costume'].includes(d.slot)], ['use', 'İksir/Diğer', (d) => !['weapon', 'armor', 'helmet', 'shield', 'shoes', 'bracelet', 'earring', 'necklace', 'wings', 'costume', 'pet'].includes(d.slot)]];
    listShell('Eşya ara…', `<button class="btn gold" id="eNew">+ Yeni</button><select class="in" id="ecat" style="width:auto">${cats.map(([k, l]) => `<option value="${k}" ${k === cat ? 'selected' : ''}>${l}</option>`).join('')}</select>`);
    document.getElementById('ecat').onchange = (e) => { cat = e.target.value; fill(); };
    document.getElementById('eNew').onclick = () => newEntry('items');
    fill = () => {
      const f = cats.find((c) => c[0] === cat)[2];
      const rows = Object.entries(data().ITEMS).filter(([k, d]) => !d.deleted && f(d) && (!q || lc(d.name).includes(lc(q)) || k.includes(lc(q)))).sort((a, b) => a[1].lv - b[1].lv).slice(0, 300);
      document.getElementById('elist').innerHTML = rows.map(([k, d]) => `<div class="it" data-k="${esc(k)}">${icon(d)}<div class="t"><b>${esc(d.name)}</b><span>Sv.${d.lv} · ${changed('items', k) ? '✎ değişti' : 'özgün'}</span></div></div>`).join('') || '<div class="muted">Bulunamadı.</div>';
      document.querySelectorAll('#elist .it').forEach((e) => (e.onclick = () => openItem(e.dataset.k)));
    }; fill();
  }
  function listMaps() {
    listShell('Harita ara…');
    fill = () => {
      const rows = data().MAPS.filter((m) => !q || lc(m.name).includes(lc(q)));
      document.getElementById('elist').innerHTML = rows.map((m) => `<div class="it" data-k="${m.id}"><div class="t"><b>${esc(m.name)}</b><span>#${m.id} · Sv.${m.minLevel} · ${changed('maps', m.id) ? '✎ değişti' : 'özgün'}</span></div></div>`).join('');
      document.querySelectorAll('#elist .it').forEach((e) => (e.onclick = () => openMap(Number(e.dataset.k))));
    }; fill();
  }

  // ---------- form parçaları ----------
  const numField = (id, label, v, step = 1) => `<label class="f">${label}<input class="in" data-f="${id}" type="number" step="${step}" value="${v ?? ''}"></label>`;
  const txtField = (id, label, v) => `<label class="f">${label}<input class="in" data-f="${id}" value="${esc(v ?? '')}"></label>`;
  // tekrarlı satırlar: kind 'drop' (eşya + yüzde), 'mob' (yaratık), 'item' (eşya), 'spawn' (yaratık + adet)
  function rowHtml(kind, r = []) {
    const dl = kind === 'mob' || kind === 'spawn' ? 'dlMobs' : 'dlItems';
    const dict = kind === 'mob' || kind === 'spawn' ? data().MOBS : data().ITEMS;
    const key = kind === 'spawn' ? r.mob : kind === 'drop' ? r[0] : r;
    const name = key && dict[key] ? dict[key].name : '';
    const extra = kind === 'drop' ? `<input class="in" data-x type="number" step="0.001" min="0" max="100" style="width:90px" value="${r[1] !== undefined ? +(r[1] * 100).toFixed(4) : ''}" placeholder="%">` : kind === 'spawn' ? `<input class="in" data-x type="number" min="0" max="300" style="width:80px" value="${r.count ?? ''}" placeholder="adet">` : '';
    return `<div class="row" data-row data-zone='${kind === 'spawn' && r.zone ? JSON.stringify(r.zone) : ''}' style="margin-bottom:6px"><input class="in" data-k list="${dl}" style="flex:1;min-width:140px" value="${esc(key || '')}" placeholder="seç / yaz" title="${esc(name)}"><span class="muted" style="font-size:12px;min-width:90px">${esc(name)}</span>${extra}<button class="btn sm red" data-del>✕</button></div>`;
  }
  function listEditor(id, title, kind, arr, hint = '') {
    return `<h3>${title}</h3>${hint ? `<div class="muted" style="margin:-4px 0 6px">${hint}</div>` : ''}<div id="${id}" data-kind="${kind}">${(arr || []).map((r) => rowHtml(kind, r)).join('')}</div><button class="btn sm" data-add="${id}">+ Ekle</button>`;
  }
  function wire(box) {
    box.querySelectorAll('[data-add]').forEach((b) => (b.onclick = () => { const el = box.querySelector('#' + b.dataset.add); el.insertAdjacentHTML('beforeend', rowHtml(el.dataset.kind)); wire(box); }));
    box.querySelectorAll('[data-del]').forEach((b) => (b.onclick = () => b.closest('[data-row]').remove()));
  }
  function readList(box, id) {
    const el = box.querySelector('#' + id), kind = el.dataset.kind, out = [];
    for (const row of el.querySelectorAll('[data-row]')) {
      const dict = kind === 'mob' || kind === 'spawn' ? data().MOBS : data().ITEMS;
      const raw = row.querySelector('[data-k]').value.trim(); if (!raw) continue;
      const key = resolveKey(raw, dict); if (!key) throw new Error('Bulunamadı: ' + raw);
      const x = row.querySelector('[data-x]');
      if (kind === 'drop') out.push([key, Number(x.value) / 100]);
      else if (kind === 'spawn') { const s = { mob: key, count: Number(x.value) || 0 }; if (row.dataset.zone) s.zone = JSON.parse(row.dataset.zone); out.push(s); }
      else out.push(key);
    }
    return out;
  }
  const readNum = (box, f) => { const el = box.querySelector(`[data-f="${f}"]`); return el ? el.value : undefined; };
  const sameJSON = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  async function save(section, key, patch) {
    const r = await run('/api/admin/set', { section, key, patch });
    if (r) { await reload(); closeModal(); render(); }
  }
  async function resetBtn(section, key) {
    if (!confirm('Bu kaydın bütün değişiklikleri silinip özgün değerlere dönülsün mü?')) return;
    const r = await run('/api/admin/reset', { section, key });
    if (r) { await reload(); closeModal(); render(); }
  }
  const foot = (section, key) => `<div class="row" style="margin-top:16px"><button class="btn gold" id="fSave">Kaydet</button><button class="btn" data-close>Kapat</button><span style="flex:1"></span>${section === 'items' || section === 'mobs' ? `<button class="btn red" data-del="${section}:${key}">Sil</button>` : ''}${changed(section, key) ? '<button class="btn red" id="fReset">Özgün değerlere dön</button>' : ''}</div>`;

  // ---------- yaratık ----------
  function openMob(key) {
    const d = data().MOBS[key];
    openModal(`<div class="mhead">${mobIcon(d)}<h2>${esc(d.name)}</h2><button class="btn sm" data-close>✕</button></div>
      <div class="view" id="view"><div class="clips"><button class="btn sm" data-a="idle">Boşta</button><button class="btn sm" data-a="walk">Yürü</button><button class="btn sm" data-a="atk">Saldır</button></div><div class="hint">Parmağınla çevir, iki parmakla yakınlaş</div></div>
      <div class="kv" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr))">${txtField('name', 'Ad', d.name)}${numField('lv', 'Seviye', d.lv)}${numField('hp', 'Can', d.hp)}${numField('atk', 'Saldırı', d.atk)}${numField('def', 'Savunma', d.def)}${numField('exp', 'Tecrübe', d.exp)}${numField('respawn', 'Yeniden doğma (sn)', d.respawn ?? (d.boss ? 120 : 12))}${numField('speed', 'Hız', d.speed, 0.1)}${numField('aggro', 'Saldırı mesafesi (fark etme)', d.aggro, 0.5)}${numField('range', 'Vuruş menzili', d.range, 0.1)}${numField('cd', 'Saldırı arası (ms)', d.cd, 100)}${numField('scale', 'Boyut', d.scale, 0.05)}
      ${numField('yangMin', 'Yang en az', d.yang ? d.yang[0] : 0)}${numField('yangMax', 'Yang en çok', d.yang ? d.yang[1] : 0)}</div>
      ${listEditor('lDrops', 'Düşen eşyalar (şans %)', 'drop', d.drops, 'Örnek: 0,5 = yüzde yarım. Eşya adını yazman yeterli.')}
      ${listEditor('lPot', 'Düşen iksirler (şans %)', 'drop', d.potions)}
      ${foot('mobs', key)}`);
    {
      const st = { moving: false, atk: 0 }; let v = null;
      try {
        viewer(document.getElementById('view'), () => {
          v = buildMob({ ...d, boss: false }, null);
          return { obj: v.root, tick: (t, dt) => { if (st.atk > 0) st.atk = Math.max(0, st.atk - dt); const a = st.atk > 0 ? Math.sin((1 - st.atk / 0.4) * Math.PI) : 0; if (v.update) v.update(t, st.moving, a, dt); } };
        }, { ground: true });
      } catch (e) { console.warn(e); }
      document.querySelectorAll('#view [data-a]').forEach((bt) => (bt.onclick = () => { const a = bt.dataset.a; st.moving = a === 'walk'; if (a === 'atk') st.atk = 0.4; }));
    }
    const box = document.getElementById('mbox'); wire(box);
    box.querySelector('#fSave').onclick = () => {
      try {
        const patch = {};
        for (const f of ['name', 'lv', 'hp', 'atk', 'def', 'exp', 'respawn', 'speed', 'aggro', 'range', 'cd', 'scale']) {
          const v = readNum(box, f); if (v === '' || v === undefined) continue;
          const nv = f === 'name' ? v : Number(v); const cur = f === 'respawn' ? (d.respawn ?? (d.boss ? 120 : 12)) : d[f];
          if (nv !== cur) patch[f] = nv;
        }
        const yang = [Number(readNum(box, 'yangMin')), Number(readNum(box, 'yangMax'))];
        if (!sameJSON(yang, d.yang || [0, 0])) patch.yang = yang;
        const drops = readList(box, 'lDrops'), pots = readList(box, 'lPot');
        if (!sameJSON(drops, d.drops || [])) patch.drops = drops;
        if (!sameJSON(pots, d.potions || [])) patch.potions = pots;
        if (!Object.keys(patch).length) return ctx.toast('Değişiklik yok.');
        save('mobs', key, patch);
      } catch (e) { ctx.toast(e.message, true); }
    };
    const rs = box.querySelector('#fReset'); if (rs) rs.onclick = () => resetBtn('mobs', key);
  }

  // ---------- eşya ----------
  function openItem(key) {
    const d = data().ITEMS[key];
    const nums = ['lv', 'rarity', 'price', 'atk', 'def', 'hp', 'mp', 'stack', 'heal', 'mana', 'leaves'].filter((f) => d[f] !== undefined || ['price', 'lv'].includes(f));
    const labels = { lv: 'Seviye', rarity: 'Nadirlik (0-9)', price: 'Fiyat', atk: 'Saldırı', def: 'Savunma', hp: 'Can', mp: 'Mana', stack: 'Yığın', heal: 'İyileştirme', mana: 'Mana verme', leaves: 'Yükseltme yaprağı' };
    openModal(`<div class="mhead">${icon(d)}<h2>${esc(d.name)}</h2><button class="btn sm" data-close>✕</button></div>
    ${has3D(d) ? '<div class="view" id="view"><div class="hint">Parmağınla çevir, iki parmakla yakınlaş</div></div>' : ''}
      <div class="kv" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr))">${txtField('name', 'Ad', d.name)}${nums.map((f) => numField(f, labels[f], d[f])).join('')}
      ${d.stoneDrop ? numField('sdMin', 'Metin taşı seviye en az', d.stoneDrop[0]) + numField('sdMax', 'Metin taşı seviye en çok', d.stoneDrop[1]) : ''}</div>
      ${d.slot === 'weapon' || d.evolve !== undefined ? txtField('evolve', `Evrim sonrası eşya (anahtar, boş = son kademe)${d.evolve && data().ITEMS[d.evolve] ? ' → ' + esc(data().ITEMS[d.evolve].name) : ''}`, d.evolve) : ''}
      ${txtField('desc', 'Açıklama', d.desc)}${foot('items', key)}`);
    const box = document.getElementById('mbox');
    box.querySelector('#fSave').onclick = () => {
      try {
        const patch = {};
        for (const f of ['name', 'desc', ...nums]) {
          const v = readNum(box, f); if (v === undefined) continue;
          if (f === 'name' || f === 'desc') { if (v !== (d[f] ?? '')) patch[f] = v; } else if (v !== '' && Number(v) !== d[f]) patch[f] = Number(v);
        }
        { const ev = readNum(box, 'evolve'); if (ev !== undefined && ev.trim() !== (d.evolve || '')) patch.evolve = ev.trim(); }
        if (d.stoneDrop) { const sd = [Number(readNum(box, 'sdMin')), Number(readNum(box, 'sdMax'))]; if (!sameJSON(sd, d.stoneDrop)) patch.stoneDrop = sd; }
        if (!Object.keys(patch).length) return ctx.toast('Değişiklik yok.');
        save('items', key, patch);
      } catch (e) { ctx.toast(e.message, true); }
    };
    const rs = box.querySelector('#fReset'); if (rs) rs.onclick = () => resetBtn('items', key);
  }

  // ---------- harita ----------
  function openMap(id) {
    const m = data().MAPS.find((x) => x.id === id);
    openModal(`<div class="mhead"><h2>${esc(m.name)} <span class="muted">#${m.id}</span></h2><button class="btn sm" data-close>✕</button></div>
      <div class="kv" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr))">${txtField('name', 'Ad', m.name)}${numField('minLevel', 'Giriş seviyesi', m.minLevel)}${numField('stones', 'Metin taşı sayısı', m.stones ?? 0)}</div>
      ${listEditor('lBoss', 'Boss\'lar', 'mob', m.bosses, 'Sırayla boss noktalarına konur; boss yeri sayısından fazlaysa noktalar tekrar kullanılır.')}
      ${listEditor('lSpawn', 'Doğan yaratıklar (adet)', 'spawn', m.spawns)}
      ${m.stoneDrops ? listEditor('lStone', 'Metin taşından düşen eşyalar', 'item', m.stoneDrops) : ''}
      <div class="muted" style="margin-top:10px">Kaydedince bu haritadaki bütün yaratıklar silinip yeni listeyle yeniden doğar.</div>${foot('maps', id)}`);
    if (has3D(d)) { try { viewer(document.getElementById('view'), () => itemObject(d, key)); } catch (e) { console.warn(e); } }
    const box = document.getElementById('mbox'); wire(box);
    box.querySelector('#fSave').onclick = () => {
      try {
        const patch = {};
        const nm = readNum(box, 'name'); if (nm !== m.name) patch.name = nm;
        for (const f of ['minLevel', 'stones']) { const v = readNum(box, f); if (v !== '' && Number(v) !== (m[f] ?? 0)) patch[f] = Number(v); }
        const bosses = readList(box, 'lBoss'); if (!sameJSON(bosses, m.bosses)) patch.bosses = bosses;
        const spawns = readList(box, 'lSpawn'); if (!sameJSON(spawns, m.spawns.map((s) => ({ mob: s.mob, count: s.count, ...(s.zone ? { zone: s.zone } : {}) })))) patch.spawns = spawns;
        if (m.stoneDrops) { const sd = readList(box, 'lStone'); if (!sameJSON(sd, m.stoneDrops)) patch.stoneDrops = sd; }
        if (!Object.keys(patch).length) return ctx.toast('Değişiklik yok.');
        save('maps', id, patch);
      } catch (e) { ctx.toast(e.message, true); }
    };
    const rs = box.querySelector('#fReset'); if (rs) rs.onclick = () => resetBtn('maps', id);
  }

  // ---------- yeni eşya / yaratık / boss ekle, sil ----------
  document.addEventListener('click', async (e) => {
    const b = e.target.closest && e.target.closest('[data-del]'); if (!b) return;
    const [sec, key] = b.dataset.del.split(':');
    if (!confirm('Bu kayıt silinsin mi? Dükkânlardan, düşme listelerinden ve haritalardan çıkarılır. (Oyuncuların elindeki kopyalar bozulmaz.)')) return;
    const r = await run('/api/admin/delete', { section: sec, key });
    if (r) { await reload(); closeModal(); render(); }
  });
  function newEntry(sec) {
    const mob = sec === 'mobs', dict = mob ? data().MOBS : data().ITEMS;
    const opts = Object.entries(dict).filter(([, d]) => !d.deleted).sort((a, b) => (a[1].lv || 0) - (b[1].lv || 0)).map(([k, d]) => `<option value="${esc(k)}">${esc(d.name)} (Sv.${d.lv || 1})</option>`).join('');
    openModal(`<div class="mhead"><h2>${mob ? 'Yeni yaratık / boss' : 'Yeni eşya'}</h2><button class="btn sm" data-close>✕</button></div>
      <p class="muted">Var olan bir ${mob ? 'yaratığın' : 'eşyanın'} kopyasıyla başlar (görünüşü ve değerleri oradan gelir); sonra açılan ekranda istediğin gibi düzenlersin.</p>
      <label class="f">Örnek alınacak ${mob ? 'yaratık' : 'eşya'}<select class="in" id="nBase">${opts}</select></label>
      <label class="f" style="margin-top:8px">Yeni ad<input class="in" id="nName" maxlength="40"></label>
      ${mob ? '<label class="f" style="margin-top:8px"><span><input type="checkbox" id="nBoss"> Boss olsun</span></label><p class="muted">Boss\'u bir haritada çıkarmak için Haritalar → o harita → boss listesine ekle.</p>' : ''}
      <div class="row" style="margin-top:12px"><button class="btn gold" id="nOk">Ekle</button><button class="btn" data-close>Vazgeç</button></div>`);
    document.getElementById('nOk').onclick = async () => {
      const r = await run('/api/admin/create', { section: sec, base: document.getElementById('nBase').value, name: document.getElementById('nName').value, boss: mob ? document.getElementById('nBoss').checked : undefined });
      if (!r) return;
      await reload(); closeModal(); render(); setTimeout(() => (mob ? openMob : openItem)(r.key), 50);
    };
  }

  // ---------- nesneler: GLB / FBX yükle, haritaya yerleştir ----------
  let objMap = null, objProps = null;
  async function listObjects() {
    const { files } = await api('/api/admin/models');
    const maps = data().MAPS;
    if (objMap === null) objMap = maps[0].id;
    const mp = maps.find((m) => m.id === objMap) || maps[0];
    if (!objProps || objProps.id !== mp.id) objProps = { id: mp.id, list: JSON.parse(JSON.stringify(mp.props || [])).map((p) => ({ ...p, deg: Math.round((p.ry || 0) * 180 / Math.PI) })) };
    const fopts = (sel) => files.map((f) => `<option value="${esc(f.file)}" ${f.file === sel ? 'selected' : ''}>${esc(f.file.replace('models/custom/', ''))}</option>`).join('');
    const rows = objProps.list.map((p, i) => `<div class="card" style="margin-top:6px" data-i="${i}">
      <label class="f">Model<select class="in" data-p="model">${fopts(p.model)}</select></label>
      <div class="kv" style="grid-template-columns:repeat(auto-fill,minmax(110px,1fr))">${numField('x', 'X', p.x, 0.5)}${numField('z', 'Z', p.z, 0.5)}${numField('y', 'Yükseklik', p.y || 0, 0.1)}${numField('deg', 'Dönüş (°)', p.deg || 0, 5)}${numField('scale', 'Boy (metre)', p.scale ?? 1, 0.1)}</div>
      <label class="f"><span><input type="checkbox" data-p="solid" ${p.solid ? 'checked' : ''}> Çarpışma olsun (içinden geçilmesin)</span></label>
      <button class="btn red sm" data-rm="${i}">Kaldır</button></div>`).join('');
    document.getElementById('ebody').innerHTML = `<div class="card"><h3 style="margin-top:0">Model yükle (.glb / .fbx)</h3>
      <div class="row"><input type="file" id="oFile" accept=".glb,.fbx" class="in" style="flex:1"><button class="btn gold" id="oUp">Yükle</button></div>
      <p class="muted">En çok 60 MB. Büyük ve ağır modeller telefonlarda oyunu yavaşlatır; mümkünse GLB kullan. Yüklenen dosyalar oyun açılışında indirilmez, o haritaya girilince inen nesnelerle birlikte yüklenir.</p>
      ${files.length ? files.map((f) => `<div class="row" style="margin-top:4px"><span style="flex:1">${esc(f.file.replace('models/custom/', ''))} · ${(f.size / 1048576).toFixed(1)} MB</span><button class="btn red sm" data-mdel="${esc(f.file)}">Sil</button></div>`).join('') : '<p class="muted">Henüz model yüklenmedi.</p>'}</div>
      <div class="card" style="margin-top:10px"><h3 style="margin-top:0">Haritaya yerleştir</h3>
      <label class="f">Harita<select class="in" id="oMap">${maps.filter((m) => !m.deleted).map((m) => `<option value="${m.id}" ${m.id === mp.id ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select></label>
      <p class="muted">Harita sınırları: ${esc(JSON.stringify(mp.bounds || [-15, 65]))} (X ve Z bu aralıkta). Oyuncular haritaya yeniden girince görür.</p>
      <div id="oRows">${rows || '<p class="muted">Bu haritada yüklenmiş nesne yok.</p>'}</div>
      <div class="row" style="margin-top:10px"><button class="btn" id="oAdd" ${files.length ? '' : 'disabled'}>+ Nesne ekle</button><button class="btn gold" id="oSave">Kaydet</button><button class="btn red" id="oReset">Hepsini kaldır</button></div></div>`;
    const readRows = () => [...document.querySelectorAll('#oRows [data-i]')].map((el) => {
      const g = (f) => el.querySelector(`[data-f="${f}"]`).value;
      return { model: el.querySelector('[data-p="model"]').value, x: Number(g('x')), z: Number(g('z')), y: Number(g('y')), deg: Number(g('deg')), scale: Number(g('scale')), solid: el.querySelector('[data-p="solid"]').checked };
    });
    document.getElementById('oMap').onchange = (e) => { objMap = Number(e.target.value); objProps = null; listObjects(); };
    document.getElementById('oUp').onclick = async () => {
      const f = document.getElementById('oFile').files[0]; if (!f) return ctx.toast('Önce bir dosya seç.', true);
      try { ctx.toast('Yükleniyor…'); const r = await upload(f.name, f); ctx.toast('Yüklendi: ' + r.file.replace('models/custom/', '')); listObjects(); } catch (e2) { ctx.toast(e2.message, true); }
    };
    document.querySelectorAll('[data-mdel]').forEach((b) => (b.onclick = async () => { if (confirm('Dosya silinsin mi?') && await run('/api/admin/delete-model', { file: b.dataset.mdel })) listObjects(); }));
    document.getElementById('oAdd').onclick = () => { objProps.list = readRows(); const mid = ((mp.bounds || [-15, 65])[0] + (mp.bounds || [-15, 65])[1]) / 2; objProps.list.push({ model: files[0].file, x: mid, z: mid, y: 0, deg: 0, scale: 2, solid: true }); listObjects(); };
    document.querySelectorAll('[data-rm]').forEach((b) => (b.onclick = () => { objProps.list = readRows(); objProps.list.splice(Number(b.dataset.rm), 1); listObjects(); }));
    document.getElementById('oSave').onclick = async () => {
      const list = readRows().map((p) => ({ model: p.model, x: p.x, z: p.z, y: p.y, ry: p.deg * Math.PI / 180, scale: p.scale, solid: p.solid }));
      const r = await run('/api/admin/set', { section: 'maps', key: String(mp.id), patch: { props: list } });
      if (r) { await reload(); objProps = null; listObjects(); }
    };
    document.getElementById('oReset').onclick = async () => { if (!confirm('Bu haritadaki bütün yüklenmiş nesneler kaldırılsın mı?')) return; const r = await run('/api/admin/set', { section: 'maps', key: String(mp.id), patch: { props: [] } }); if (r) { await reload(); objProps = null; listObjects(); } };
  }

  return render();
}
