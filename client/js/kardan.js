// Kardan Adam Avı (kış etkinliği) istemcisi: uyarı alanları, efektler, sağ üst panel, boss can barı, NPC penceresi.
// Hasar, kristal, ödül ve görev ilerlemesi SUNUCUDA hesaplanır; burada yalnız gösterilir ve istekler gönderilir.
import * as THREE from 'three';

const EVENT_MAPS = ['Kış Ovası', 'Volkan Metin Ovası', 'Kale Metin Meydanı'];
const ICE = ['#ffffff', '#cfefff', '#8fd8ff'];
const rnd = (a, b) => a + Math.random() * (b - a);

export function initKardan(A) {
  const { socket, fx, scene, mobs, effects } = A;
  let st = null;            // sunucudan gelen durum (karState)
  let tab = 0;
  let boss = null;          // boss can barı için izlenen yaratık
  let lastHud = '';

  // ---------- DOM ----------
  const css = document.createElement('style');
  css.textContent = `
#karHud{position:fixed;right:70px;top:86px;z-index:6;min-width:176px;max-width:230px;padding:6px 9px;border-radius:8px;background:linear-gradient(180deg,rgba(14,34,56,.88),rgba(8,20,36,.88));border:1px solid #7fd8ff;color:#e8f6ff;font-size:11.5px;line-height:1.35;display:none;pointer-events:auto;text-shadow:0 1px 2px #000;box-shadow:0 0 14px rgba(127,216,255,.35)}
#karHud b{color:#9fe6ff;font-size:12.5px}#karHud .kt{float:right;color:#ffe9a8;font-weight:800}
#karHud .kq{display:flex;justify-content:space-between;gap:6px;opacity:.95}#karHud .kq.ok{color:#9dff9d}
#snBoss{position:fixed;top:46px;left:50%;transform:translateX(-50%);width:min(480px,56vw);z-index:6;display:none;pointer-events:none;text-shadow:0 2px 6px #000}
#snBoss .nm{display:flex;justify-content:space-between;align-items:baseline;gap:8px}#snBoss .nm b{color:#bfeaff;font-size:15px;letter-spacing:.05em}#snBoss .nm small{color:#fff;font-size:12px;font-weight:700}
#snBoss .bar{position:relative;height:17px;border-radius:9px;background:rgba(6,18,32,.88);border:2px solid #9fe6ff;overflow:hidden;box-shadow:0 0 12px rgba(127,216,255,.5)}
#snBoss .bar i{position:absolute;left:0;top:0;bottom:0;background:linear-gradient(90deg,#2a7fd0,#7fd8ff 65%,#ffffff);transition:width .35s}
#snBoss .bar span{position:absolute;inset:0;text-align:center;font-size:11px;font-weight:800;line-height:16px;color:#fff;text-shadow:0 1px 3px #000}
#snBoss.rage .bar{border-color:#ff6a3d;box-shadow:0 0 14px rgba(255,90,40,.7)}#snBoss.rage .bar i{background:linear-gradient(90deg,#8a1a0a,#ff4a1a 60%,#ffb347)}
#karWin{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(430px,94vw);max-height:84vh;z-index:30;display:none;flex-direction:column;border:3px solid #b08a3e;border-radius:6px;background:linear-gradient(180deg,#2a2218,#17120b);color:#f4e9cf;box-shadow:0 0 0 2px #0b0804,0 10px 40px rgba(0,0,0,.8);font-size:13px}
#karWin.open{display:flex}
#karWin .th{display:flex;align-items:center;justify-content:space-between;padding:7px 10px;background:linear-gradient(180deg,#5a4624,#3a2d15);border-bottom:2px solid #0b0804;font-weight:800;letter-spacing:.04em;color:#ffe9a8}
#karWin .th button{background:#6a2a1a;border:1px solid #c8a05a;color:#fff;border-radius:3px;font-size:15px;line-height:1;padding:3px 8px}
#karWin .tabs{display:flex;gap:2px;padding:6px 6px 0;background:#1d160d}
#karWin .tabs button{flex:1;padding:7px 2px;background:#33281a;border:1px solid #6a5328;border-bottom:0;color:#cdbb92;font-size:12px;border-radius:4px 4px 0 0}
#karWin .tabs button.on{background:#4a3a20;color:#fff3c4;border-color:#c8a05a}
#karWin .bd{padding:10px;overflow:auto;flex:1;background:#241b10;border-top:1px solid #c8a05a}
#karWin .row{display:flex;align-items:center;gap:8px;padding:7px 8px;margin-bottom:5px;background:#33281a;border:1px solid #5a4624;border-radius:4px}
#karWin .row .tx{flex:1;min-width:0}#karWin .row .tx b{color:#ffe9a8;font-size:13px}#karWin .row .tx small{display:block;color:#b9a888;font-size:11px;line-height:1.25}
#karWin .row button{background:linear-gradient(180deg,#4a8fd0,#245a96);border:1px solid #9fe6ff;color:#fff;border-radius:4px;padding:6px 9px;font-weight:800;font-size:12px;white-space:nowrap}
#karWin .row button:disabled{background:#3a3a3a;border-color:#666;color:#999}
#karWin .big{font-size:26px;font-weight:900;color:#9fe6ff;text-shadow:0 0 12px #3fa8ff;text-align:center;margin:8px 0}
#karWin .pg{height:7px;border-radius:4px;background:#120d07;border:1px solid #5a4624;margin-top:4px;overflow:hidden}#karWin .pg i{display:block;height:100%;background:linear-gradient(90deg,#2a7fd0,#9fe6ff)}
#karWin p{margin:0 0 8px;line-height:1.4;color:#e0d4b4}
`;
  document.head.appendChild(css);
  const hud = document.createElement('div'); hud.id = 'karHud'; document.body.appendChild(hud);
  const bossEl = document.createElement('div'); bossEl.id = 'snBoss';
  bossEl.innerHTML = '<div class="nm"><b>❄ DEV KARDAN ADAM</b><small></small></div><div class="bar"><i></i><span></span></div>';
  document.body.appendChild(bossEl);
  const win = document.createElement('div'); win.id = 'karWin'; document.body.appendChild(win);

  const fmt = (n) => Math.floor(n).toLocaleString('tr-TR');
  const left = () => { const s = Math.max(0, Math.floor((st.ends - Date.now()) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

  // ---------- panel (sağ üst) ----------
  function renderHud() {
    if (!st || !st.on || st.ends <= Date.now()) { hud.style.display = 'none'; return; }
    const q = st.quests;
    const html = `<b>⛄ Kardan Adam Avı</b><span class="kt">${left()}</span><br>Öldürülen: <b style="color:#fff">${st.n1 + st.n2 + st.nb}</b> · ❄ Kristal: <b style="color:#ffe9a8">${fmt(st.c)}</b>` +
      q.map((x, i) => `<div class="kq${x.done ? ' ok' : ''}"><span>${['Kardan Adam', 'Buz Kardan', 'Boss', 'Kristal'][i]}</span><span>${x.have}/${x.need}${x.claimed ? ' ✔' : ''}</span></div>`).join('');
    if (html !== lastHud) { hud.innerHTML = html; lastHud = html; }
    hud.style.display = 'block';
  }
  hud.addEventListener('click', () => open(0));

  // ---------- boss can barı ----------
  function tickBoss() {
    boss = null;
    for (const m of Object.values(mobs)) if (m.key === 'dev_kardan') { boss = m; break; }
    if (!boss) { bossEl.style.display = 'none'; return; }
    bossEl.style.display = 'block';
    const pc = Math.max(0, boss.hp / boss.max * 100);
    bossEl.querySelector('i').style.width = pc + '%';
    bossEl.querySelector('span').textContent = `${fmt(boss.hp)} / ${fmt(boss.max)}`;
    bossEl.querySelector('small').textContent = `Sv. ${boss.def.lv}`;
    bossEl.classList.toggle('rage', !!boss.snRage);
  }
  setInterval(() => { try { tickBoss(); renderHud(); } catch (e) {} }, 250);

  // ---------- pencere ----------
  function open(t) { if (typeof t === 'number') tab = t; win.classList.add('open'); socket.emit('karGet'); render(); }
  function close() { win.classList.remove('open'); }
  function render() {
    if (!win.classList.contains('open')) return;
    const T = ['Bilgi', 'Kar Kristalleri', 'Ödül Mağazası', 'Görevler'];
    let body = '';
    if (!st) body = '<p>Yükleniyor…</p>';
    else if (tab === 0) {
      body = `<p>⛄ <b>Kardan Adam Avı</b> — ${st.on ? `<b style="color:#9dff9d">ŞU AN AÇIK</b> · kalan süre ${left()}` : '<b style="color:#ff9a8a">şu an kapalı</b> (her gün 17:00)'}</p>
        <p>Kış Ovası, Volkan Metin Ovası ve Kale Metin Meydanı'nda Kardan Adamlar ve güçlü Buz Kardan Adamları doğar. Dev Kardan Adam Bossu Kış Ovası'nda belirli aralıklarla çıkar.</p>
        <p>Yaratıkların saldırıları önce yerde mavi uyarı alanı gösterir: alandan çıkarsan hasar almazsın. Buz Darbesi seni kısa süre dondurur.</p>
        <p>Öldürdükçe <b>Kar Kristali</b> kazanırsın: Kardan Adam 1-3, Buz Kardan 3-6, Boss 20-50. Kristallerle Ödül Mağazası'ndan sandık, Noel kostümü, buz silah görünümü, kar bulutu bineği, buz kanadı ve geliştirme malzemeleri alırsın.</p>`;
    } else if (tab === 1) {
      body = `<div class="big">❄ ${fmt(st.c)}</div><p style="text-align:center">Elindeki Kar Kristali</p>
        <div class="row"><div class="tx"><b>Bugün toplanan</b></div><div>${fmt(st.ce)}</div></div>
        <div class="row"><div class="tx"><b>Toplam kazanılan</b></div><div>${fmt(st.tot)}</div></div>
        <div class="row"><div class="tx"><b>Bugün öldürülen</b><small>Kardan Adam / Buz Kardan / Boss</small></div><div>${st.n1} / ${st.n2} / ${st.nb}</div></div>`;
    } else if (tab === 2) {
      body = st.shop.map((s) => `<div class="row"><div class="tx"><b>${s.name}</b><small>${s.desc || ''}</small></div><button data-buy="${s.id}" ${s.owned || st.c < s.cost ? 'disabled' : ''}>${s.owned ? 'Sahipsin' : '❄ ' + s.cost}</button></div>`).join('');
    } else {
      body = st.quests.map((q) => `<div class="row"><div class="tx"><b>${q.name}</b><small>Ödül: ${q.reward}</small><div class="pg"><i style="width:${100 * q.have / q.need}%"></i></div><small>${q.have} / ${q.need}</small></div><button data-claim="${q.id}" ${q.claimed || !q.done ? 'disabled' : ''}>${q.claimed ? 'Alındı' : 'Ödülü Al'}</button></div>`).join('') + '<p style="font-size:11px;color:#b9a888">Görevler her gün gece yarısı sıfırlanır; ilerleme yalnız etkinlik açıkken artar.</p>';
    }
    win.innerHTML = `<div class="th"><span>⛄ KIŞ ETKİNLİĞİ GÖREVLİSİ</span><button data-x>✕</button></div><div class="tabs">${T.map((n, i) => `<button data-t="${i}" class="${i === tab ? 'on' : ''}">${n}</button>`).join('')}</div><div class="bd">${body}</div>`;
  }
  win.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.x !== undefined) close();
    else if (b.dataset.t !== undefined) { tab = +b.dataset.t; render(); }
    else if (b.dataset.buy) socket.emit('karBuy', b.dataset.buy);
    else if (b.dataset.claim !== undefined) socket.emit('karClaim', +b.dataset.claim);
  });

  socket.on('karState', (s) => { st = s; lastHud = ''; render(); renderHud(); applyWeather(); });
  socket.on('karGain', ({ n, boss: isBoss }) => {
    const me = A.players()[A.getMyId()]; if (!me) return;
    A.floatText(`+${n} ❄ Kar Kristali`, me.group.position.x, 3.0, me.group.position.z, !!isBoss);
  });

  // ---------- hafif kar yağışı: etkinlik haritalarında ----------
  function applyWeather() {
    const here = EVENT_MAPS.includes(A.getMapName());
    if (st && st.on && st.ends > Date.now() && here) A.setWeather('snow');
    else if (A.mapWeather() !== 'snow') A.setWeather(null);
  }

  // ---------- efektler ----------
  const snowBurst = (x, y, z, n, sp, size = 0.3, life = 0.9) => {
    for (let i = 0; i < n; i++) { const a = rnd(0, 6.283), v = rnd(0.3, 1) * sp;
      fx.emit(x, y, z, { vx: Math.cos(a) * v, vy: rnd(1, 0.5 * sp + 1.5), vz: Math.sin(a) * v, color: ICE[i % 3], size: rnd(size * 0.6, size), life: rnd(life * 0.6, life), gravity: 6, drag: 1 }); }
  };
  function spawnFx({ id, x, z, boss: isBoss }) {
    snowBurst(x, 0.4, z, isBoss ? 70 : 28, isBoss ? 9 : 5, isBoss ? 0.55 : 0.35, 1.2);
    fx.shockwave(x, z, isBoss ? 9 : 2.6, '#cfefff', 0.8);
    if (isBoss) { fx.shockwave(x, z, 14, '#7fd8ff', 1.1); fx.camShake(1.3, 1.2, x, z); fx.flash(x, 3, z, '#9fe6ff', 300, 0.9); }
  }
  function deathFx({ x, z, boss: isBoss }) {
    snowBurst(x, 1.2, z, 60, 8, 0.5, 1.4); fx.shockwave(x, z, 6, '#ffffff', 0.9);
    for (let i = 0; i < 18; i++) { const a = rnd(0, 6.283), d = rnd(0.5, 3); fx.emit(x + Math.cos(a) * d, 0.5, z + Math.sin(a) * d, { vx: Math.cos(a) * 3, vy: rnd(3, 7), vz: Math.sin(a) * 3, color: '#8fd8ff', size: rnd(0.25, 0.5), life: 1.2, gravity: 14 }); }
  }
  function bossDeathFx({ x, z }) {   // boss ölürken özel buz efekti: halkalar, yükselen buz sütunları, kamera sarsıntısı
    for (let i = 0; i < 4; i++) fx.later(() => { fx.shockwave(x, z, 6 + i * 5, i % 2 ? '#ffffff' : '#7fd8ff', 0.9); }, i * 160);
    for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283, d = rnd(3, 11); A.spikeFx(x + Math.cos(a) * d, z + Math.sin(a) * d, rnd(2.5, 5), rnd(0.35, 0.7), '#bfeaff', 1400, 0, 0, i * 0.04); }
    snowBurst(x, 3, z, 160, 14, 0.7, 2.0); fx.flash(x, 4, z, '#bfeaff', 500, 1.0); fx.camShake(1.8, 1.4, x, z);
  }
  function coneTele(c) {   // Kar Fırtınası uyarısı: hedefe doğru uzanan yelpaze
    const g = new THREE.Group(); g.position.set(c.x, 0.09, c.z); g.rotation.y = Math.atan2(c.dx, c.dz);
    const geo = new THREE.CircleGeometry(c.len, 28, -Math.PI / 2 - c.half, c.half * 2);
    const fill = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#2a8fff', transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide }));
    const grow = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#9fe6ff', transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide }));
    fill.rotation.x = grow.rotation.x = -Math.PI / 2; g.add(fill, grow); scene.add(g);
    effects.push({ m: g, t: 0, dur: c.delay / 1000 + 1.3, update(k) { const u = Math.min(1, k * (c.delay + 1300) / c.delay); grow.scale.setScalar(Math.max(0.03, u)); grow.material.opacity = 0.18 + 0.2 * Math.abs(Math.sin(k * 40)); } });
  }
  function windup(m, delay) {   // kolları kaldırıp vurma klibi: yere vuruş anı ≈ 0.39 sn
    if (!m) return;
    setTimeout(() => { const mm = mobs[m.id]; if (mm) mm.atkT = 0.4; }, Math.max(0, delay - 400));
  }
  function castFx(c) {
    const m = mobs[c.id], icy = c.kind === 'ice';
    if (m) { const mp = m.v.root.position; m.ry = Math.atan2((c.dx != null ? c.dx : c.x - mp.x), (c.dz != null ? c.dz : c.z - mp.z)); }
    windup(m, c.delay);
    if (c.kind === 'punch' || c.kind === 'ice') {
      A.teleDisc(c.x, c.z, c.r, c.delay, () => {
        if (c.kind === 'punch') { snowBurst(c.x, 0.4, c.z, c.boss ? 50 : 22, c.boss ? 8 : 5, 0.4, 1.0); fx.shockwave(c.x, c.z, c.r, '#ffffff', 0.5); fx.shockwave(c.x, c.z, c.r * 0.6, '#9fe6ff', 0.4); if (c.boss) fx.camShake(1.0, 0.7, c.x, c.z); else fx.camShake(0.35, 0.25, c.x, c.z); }
        else {   // Buz Darbesi: yerden buz dikenleri ve genişleyen buz dalgası
          for (let i = 0; i < 3; i++) fx.later(() => fx.shockwave(c.x, c.z, c.r * (0.45 + i * 0.28), i % 2 ? '#ffffff' : '#7fd8ff', 0.7), i * 110);
          const n = c.boss ? 22 : 12; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + rnd(-0.1, 0.1), d = c.r * rnd(0.35, 0.95); A.spikeFx(c.x + Math.cos(a) * d, c.z + Math.sin(a) * d, rnd(1.4, 2.8) * (c.boss ? 1.4 : 1), rnd(0.25, 0.45), '#bfeaff', 1100, 0, 0, i * 0.02); }
          snowBurst(c.x, 0.6, c.z, c.boss ? 80 : 40, c.boss ? 12 : 7, 0.45, 1.2); fx.camShake(c.boss ? 1.4 : 0.6, 0.6, c.x, c.z);
        }
      }, icy ? '#4fb8ff' : '#9fe6ff');
    } else {   // storm
      coneTele(c);
      const t0 = performance.now(), iv = setInterval(() => {
        const e = performance.now() - t0 - c.delay;
        if (e > 1500) { clearInterval(iv); return; }
        if (e < 0) return;
        for (let i = 0; i < 9; i++) { const f = rnd(1, c.len), a = rnd(-c.half, c.half), ang = Math.atan2(c.dx, c.dz) + a;
          const sx = c.x + Math.sin(ang) * f * 0.3, sz = c.z + Math.cos(ang) * f * 0.3;
          fx.emit(sx, rnd(0.4, 2.2), sz, { vx: Math.sin(ang) * rnd(12, 20), vy: rnd(-0.5, 0.8), vz: Math.cos(ang) * rnd(12, 20), color: ICE[i % 3], size: rnd(0.25, 0.5), life: rnd(0.5, 0.9), drag: 0.3 }); }
        if (Math.random() < 0.3) fx.camShake(0.3, 0.2, c.x, c.z);
      }, 50);
    }
  }
  function hitChips(mob) {   // hasar alınca kar parçaları saçılır
    const p = mob.v.root.position; snowBurst(p.x, (mob.height || 2) * 0.55, p.z, mob.def.boss ? 8 : 6, 3.2, 0.22, 0.6);
  }

  socket.on('snSpawn', spawnFx);
  socket.on('snCast', castFx);
  socket.on('snBossDie', bossDeathFx);
  socket.on('snEnrage', ({ id }) => { const m = mobs[id]; if (!m) return; m.snRage = true; const p = m.v.root.position; fx.shockwave(p.x, p.z, 10, '#ff6a3d', 0.9); fx.camShake(1.0, 0.8, p.x, p.z); A.toast('Dev Kardan Adam öfkelendi!'); });

  // ---------- Buz Silah Görünümü: silah buz gibi parlar, kar tanesi saçar ----------
  const _v = new THREE.Vector3();
  function iceWeapon(p, dt, t) {
    const on = p.look && p.look.iceW && p.wMesh;
    if (!on) return;
    const wm = p.wMesh;
    if (!wm.userData.iceDone) {
      let n = 0;
      wm.traverse((o) => { if (o.isMesh && o.material) { n++; o.material = o.material.clone(); const mt = o.material; if (mt.color) mt.color.lerp(new THREE.Color('#9fe0ff'), 0.55); if ('emissive' in mt) { mt.emissive = new THREE.Color('#4fb8ff'); mt.emissiveIntensity = 0.9; } } });
      if (n) wm.userData.iceDone = true;
      return;
    }
    p.iceAcc = (p.iceAcc || 0) + dt * 14;
    while (p.iceAcc > 1) { p.iceAcc -= 1; _v.set((Math.random() - 0.5) * 0.06, 0.1 + Math.random() * 1.0, 0); wm.localToWorld(_v);
      fx.emit(_v.x, _v.y, _v.z, { vx: (Math.random() - 0.5) * 0.5, vy: -0.3 - Math.random() * 0.4, vz: (Math.random() - 0.5) * 0.5, color: ICE[(Math.random() * 3) | 0], size: 0.12, life: 0.8 }); }
  }

  return { open, close, hitChips, deathFx, iceWeapon, applyWeather, isOpen: () => win.classList.contains('open') };
}
