// Yönetim paneli: oyun verisi düzenleme (düşme oranları, yaratıklar, eşyalar, haritalar).
// Değişiklikler sunucuda saklanır ve anında oyuna yansır.
export function editorPage(ctx) {
  const { api, run, esc, openModal, closeModal, data, reload, icon, has3D, viewer, itemObject, buildMob, MOB_MODELS } = ctx;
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
    const chips = [['genel', 'Genel'], ['mobs', 'Yaratıklar'], ['items', 'Eşyalar'], ['maps', 'Haritalar']]
      .map(([k, l]) => `<button data-k="${k}" class="${tab === k ? 'on' : ''}">${l}</button>`).join('');
    main.innerHTML = `<h2>Oyun Ayarları</h2><div class="chips" id="ech">${chips}</div><div id="ebody" style="margin-top:10px"></div>
      <datalist id="dlItems">${itemOptions()}</datalist><datalist id="dlMobs">${mobOptions()}</datalist>`;
    main.querySelectorAll('#ech button').forEach((b) => (b.onclick = () => { tab = b.dataset.k; q = ''; render(); }));
    ({ genel, mobs: listMobs, items: listItems, maps: listMaps })[tab]();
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

  // ---------- listeler ----------
  function listShell(placeholder, extra = '') {
    document.getElementById('ebody').innerHTML = `<div class="row" style="margin-bottom:8px"><input class="in" id="eq" placeholder="${placeholder}" value="${esc(q)}" style="flex:1">${extra}</div><div class="grid items" id="elist"></div>`;
    const inp = document.getElementById('eq'); inp.oninput = () => { q = inp.value; fill(); };
    return inp;
  }
  let fill = () => {};
  const lc = (s) => String(s || '').toLocaleLowerCase('tr');
  function listMobs() {
    listShell('Yaratık ara…', `<select class="in" id="emc" style="width:auto"><option value="hepsi" ${mcat === 'hepsi' ? 'selected' : ''}>Hepsi</option><option value="boss" ${mcat === 'boss' ? 'selected' : ''}>Sadece boss</option><option value="normal" ${mcat === 'normal' ? 'selected' : ''}>Sadece normal</option></select>`);
    document.getElementById('emc').onchange = (e) => { mcat = e.target.value; fill(); };
    fill = () => {
      const rows = Object.entries(data().MOBS).filter(([k, d]) => (mcat === 'hepsi' || (mcat === 'boss') === !!d.boss) && (!q || lc(d.name).includes(lc(q)) || k.includes(lc(q)))).sort((a, b) => a[1].lv - b[1].lv);
      document.getElementById('elist').innerHTML = rows.map(([k, d]) => `<div class="it" data-k="${esc(k)}">${mobIcon(d)}<div class="t"><b>${esc(d.name)}</b><span>Sv.${d.lv} · ${d.boss ? 'boss · ' : ''}${changed('mobs', k) ? '✎ değişti' : 'özgün'}</span></div></div>`).join('') || '<div class="muted">Bulunamadı.</div>';
      document.querySelectorAll('#elist .it').forEach((e) => (e.onclick = () => openMob(e.dataset.k)));
    }; fill();
  }
  function listItems() {
    const cats = [['hepsi', 'Hepsi', () => true], ['weapon', 'Silah', (d) => d.slot === 'weapon'], ['armor', 'Zırh/Kask/Kalkan', (d) => ['armor', 'helmet', 'shield'].includes(d.slot)], ['taki', 'Takı', (d) => ['shoes', 'bracelet', 'earring', 'necklace'].includes(d.slot)], ['pet', 'Evcil hayvan (pet)', (d) => d.slot === 'pet'], ['koz', 'Kanat/Kostüm', (d) => ['wings', 'costume'].includes(d.slot)], ['use', 'İksir/Diğer', (d) => !['weapon', 'armor', 'helmet', 'shield', 'shoes', 'bracelet', 'earring', 'necklace', 'wings', 'costume', 'pet'].includes(d.slot)]];
    listShell('Eşya ara…', `<select class="in" id="ecat" style="width:auto">${cats.map(([k, l]) => `<option value="${k}" ${k === cat ? 'selected' : ''}>${l}</option>`).join('')}</select>`);
    document.getElementById('ecat').onchange = (e) => { cat = e.target.value; fill(); };
    fill = () => {
      const f = cats.find((c) => c[0] === cat)[2];
      const rows = Object.entries(data().ITEMS).filter(([k, d]) => f(d) && (!q || lc(d.name).includes(lc(q)) || k.includes(lc(q)))).sort((a, b) => a[1].lv - b[1].lv).slice(0, 300);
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
  const foot = (section, key) => `<div class="row" style="margin-top:16px"><button class="btn gold" id="fSave">Kaydet</button><button class="btn" data-close>Kapat</button><span style="flex:1"></span>${changed(section, key) ? '<button class="btn red" id="fReset">Özgün değerlere dön</button>' : ''}</div>`;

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
      ${txtField('desc', 'Açıklama', d.desc)}${foot('items', key)}`);
    const box = document.getElementById('mbox');
    box.querySelector('#fSave').onclick = () => {
      try {
        const patch = {};
        for (const f of ['name', 'desc', ...nums]) {
          const v = readNum(box, f); if (v === undefined) continue;
          if (f === 'name' || f === 'desc') { if (v !== (d[f] ?? '')) patch[f] = v; } else if (v !== '' && Number(v) !== d[f]) patch[f] = Number(v);
        }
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

  return render();
}
