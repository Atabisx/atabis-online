// Giriş ekranı: sinematik arka plan (kale, kızıl bulutlar, ejderha, sis, kar) ve ekran davranışları.
// Tek 2D canvas; ekran görünmezken çizim durur, çözünürlük ve parçacık sayısı cihaza göre ayarlanır.
import { VERSION, BUILD_DATE, DISCORD_URL, SERVERS, NEWS, EVENTS } from './loginconf.js';

const $ = (id) => document.getElementById(id);
const TAU = Math.PI * 2;
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

function offscreen(w, h) { const c = document.createElement('canvas'); c.width = Math.max(2, Math.floor(w)); c.height = Math.max(2, Math.floor(h)); return c; }

// ---------- sahne ----------
function createScene(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const S = { W: 0, H: 0, q: 1, run: false, raf: 0, t0: 0, last: 0, zoom: 0, zoomDur: 0, slow: 0, hero: null, heroT: 0 };
  let sky, cloudA, cloudB, fogA, fogB, farC, nearC, lights = [], patrol = [], snow = [], dust = [], castleBox = { cx: 0, top: 0, base: 0 };
  const small = () => Math.min(innerWidth, innerHeight) < 700;

  function build() {
    const W = S.W, H = S.H, R = rng(7);
    // gökyüzü: siyahtan kızıla, ufukta ateş parıltısı, kızıl ay
    sky = offscreen(W, H); let g = sky.getContext('2d');
    let gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#0b0b0d'); gr.addColorStop(0.3, '#2a2a2b'); gr.addColorStop(0.6, '#5b5a56'); gr.addColorStop(0.85, '#6f6a60'); gr.addColorStop(1, '#2a2826');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    const mx = W * 0.72, my = H * 0.24, mr = Math.min(W, H) * 0.075;
    let rg = g.createRadialGradient(mx, my, mr * 0.2, mx, my, mr * 5);
    rg.addColorStop(0, 'rgba(230,220,200,.28)'); rg.addColorStop(0.3, 'rgba(160,150,140,.12)'); rg.addColorStop(1, 'rgba(120,110,100,0)');
    g.fillStyle = rg; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(210,205,195,.35)'; g.beginPath(); g.arc(mx, my, mr, 0, TAU); g.fill();
    g.fillStyle = 'rgba(90,85,80,.35)'; for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(mx + (R() - 0.5) * mr, my + (R() - 0.5) * mr, mr * (0.1 + R() * 0.18), 0, TAU); g.fill(); }
    // yıldız tozu
    g.fillStyle = 'rgba(255,220,200,.7)'; for (let i = 0; i < 70; i++) g.fillRect(R() * W, R() * H * 0.45, 1, 1);

    cloudA = clouds(W * 2, H * 0.5, 21, 0.9); cloudB = clouds(W * 2, H * 0.4, 33, 0.7);
    fogA = fog(W * 2, H * 0.34, 5); fogB = fog(W * 2, H * 0.3, 9);
    castleBox = { cx: W * 0.5, top: H * 0.2, base: H * 0.86 };
    farC = castleLayer(W, H, true); nearC = castleLayer(W, H, false);
    // kar ve altın toz
    const n = small() ? 70 : 130;
    snow = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, r: 0.6 + Math.random() * 1.9, vy: 18 + Math.random() * 40, vx: -8 - Math.random() * 14, ph: Math.random() * TAU }));
    dust = Array.from({ length: small() ? 18 : 34 }, () => ({ x: Math.random() * W, y: H * (0.5 + Math.random() * 0.5), r: 0.8 + Math.random() * 1.6, vy: -(10 + Math.random() * 22), ph: Math.random() * TAU }));
  }

  function clouds(w, h, seed, dark) {
    const c = offscreen(w, h), g = c.getContext('2d'), R = rng(seed);
    for (let i = 0; i < 46; i++) {
      const x = R() * w, y = R() * h * 0.9, r = (0.06 + R() * 0.14) * Math.min(w / 2, h * 2.2);
      const rg = g.createRadialGradient(x, y, 0, x, y, r);
      const hot = R() < 0.35;
      rg.addColorStop(0, hot ? 'rgba(140,120,105,.3)' : `rgba(22,22,24,${0.55 * dark})`);
      rg.addColorStop(0.55, hot ? 'rgba(110,95,85,.14)' : `rgba(40,40,42,${0.3 * dark})`);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    return c;
  }
  function fog(w, h, seed) {
    const c = offscreen(w, h), g = c.getContext('2d'), R = rng(seed);
    for (let i = 0; i < 34; i++) {
      const x = R() * w, y = h * (0.35 + R() * 0.55), rx = w * (0.05 + R() * 0.08), ry = h * (0.14 + R() * 0.2);
      const rg = g.createRadialGradient(x, y, 0, x, y, rx);
      rg.addColorStop(0, 'rgba(200,198,190,.22)'); rg.addColorStop(1, 'rgba(120,118,112,0)');
      g.save(); g.translate(x, y); g.scale(1, ry / rx); g.translate(-x, -y); g.fillStyle = rg; g.fillRect(x - rx, y - rx, rx * 2, rx * 2); g.restore();
    }
    return c;
  }

  // ---------- kale ----------
  function tower(g, x, w, top, base, roof, col, crenel) {
    g.fillStyle = col; g.fillRect(x - w / 2, top, w, base - top);
    if (crenel) { const n = Math.max(3, Math.round(w / (crenel * 2))); for (let i = 0; i < n; i++) g.fillRect(x - w / 2 + (i * w) / n + 1, top - crenel, w / n * 0.55, crenel); }
    if (roof) { g.beginPath(); g.moveTo(x - w * 0.62, top); g.lineTo(x, top - roof); g.lineTo(x + w * 0.62, top); g.closePath(); g.fill(); g.fillRect(x - 1, top - roof - w * 0.35, 2, w * 0.35); }
  }
  function pitched(g, x0, x1, yEave, yRidge, lean) { g.beginPath(); g.moveTo(x0 - 6, yEave); g.lineTo((x0 + x1) / 2 + (lean || 0), yRidge); g.lineTo(x1 + 6, yEave); g.closePath(); g.fill(); }
  function castleLayer(W, H, far) {
    const c = offscreen(W, H), g = c.getContext('2d'), R = rng(far ? 3 : 12), u = Math.min(W * 0.009, H * 0.0066);
    if (far) {
      // sisin içinde uçurum tepesindeki uzak şato
      const cx = W * 0.33, base = H * 0.4; g.fillStyle = '#2b2c30';
      g.beginPath(); g.moveTo(cx - 17 * u, base + 3 * u); g.lineTo(cx - 14 * u, base - 2 * u); g.lineTo(cx + 15 * u, base - 2 * u); g.lineTo(cx + 18 * u, base + 4 * u); g.lineTo(cx + 8 * u, base + 13 * u); g.lineTo(cx + 2 * u, base + 20 * u); g.lineTo(cx - 6 * u, base + 12 * u); g.closePath(); g.fill();
      const t = [[-12, 14, 3, 9], [-7, 24, 3.4, 12], [-1, 34, 4, 15], [5, 22, 3.2, 11], [11, 15, 3, 9], [15, 9, 2.4, 7]];
      for (const [dx, h, w, r] of t) tower(g, cx + dx * u, w * u, base - h * u, base, r * u, '#2b2c30', 0);
      g.fillRect(cx - 14 * u, base - 8 * u, 30 * u, 8 * u);
      // sis perdesi: şatoyu silikleştirir
      const f = g.createLinearGradient(0, base - 40 * u, 0, base + 22 * u); f.addColorStop(0, 'rgba(90,90,88,0)'); f.addColorStop(1, 'rgba(95,92,88,.85)');
      g.globalCompositeOperation = 'source-atop'; g.fillStyle = f; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over';
      return c;
    }
    // yakın sıra: sol sokak bloğu, orta kule-ev, sağ evler, köprüler
    const col = '#0a0a0b', win = []; const gy = H * 0.9;
    const bgf = g.createLinearGradient(0, H * 0.3, 0, gy); bgf.addColorStop(0, 'rgba(26,26,28,0)'); bgf.addColorStop(0.5, 'rgba(18,18,20,.88)'); bgf.addColorStop(1, 'rgba(10,10,11,1)'); g.fillStyle = bgf; g.fillRect(0, H * 0.3, W, gy - H * 0.3); g.fillStyle = col;
    // sol blok (kademeli çatılar)
    g.fillRect(0, H * 0.16, W * 0.2, gy - H * 0.16); pitched(g, 0, W * 0.2, H * 0.16, H * 0.08, 20 * u);
    g.fillRect(W * 0.2, H * 0.3, W * 0.05, gy - H * 0.3); pitched(g, W * 0.2, W * 0.25, H * 0.3, H * 0.25, 0);
    // orta kule-ev: dar, yüksek, çok katlı çıkmalarla
    const mx0 = W * 0.425, mx1 = W * 0.575;
    g.fillRect(mx0, H * 0.14, mx1 - mx0, gy - H * 0.14);
    for (let k = 0; k < 4; k++) { const o = (3 - k) * 2.4 * u; g.fillRect(mx0 - o, H * 0.3 + k * H * 0.12, mx1 - mx0 + o * 2, H * 0.06); }
    pitched(g, mx0 - 1.5 * u, mx1 + 1.5 * u, H * 0.14, H * -0.04, -2 * u); pitched(g, mx0 + 3 * u, mx1 - 3 * u, H * 0.02, H * -0.08, 0);
    // köprüler (orta ↔ sağ ve sol)
    g.fillRect(mx1, H * 0.27, W * 0.3, H * 0.035); g.fillRect(W * 0.25, H * 0.33, mx0 - W * 0.25, H * 0.03);
    for (let i = 0; i < 9; i++) g.fillRect(mx1 + i * W * 0.034, H * 0.3, 2, H * 0.14);
    // sağ evler
    g.fillRect(W * 0.8, H * 0.2, W * 0.2, gy - H * 0.2); pitched(g, W * 0.8, W, H * 0.2, H * 0.06, 40 * u);
    g.fillRect(W * 0.74, H * 0.46, W * 0.07, gy - H * 0.46); pitched(g, W * 0.74, W * 0.81, H * 0.46, H * 0.4, 0);
    // uzak arka cepheler (daha açık, sis içinde)
    g.fillStyle = '#17171a'; for (let i = 0; i < 8; i++) { const x = W * (0.26 + R() * 0.5); if (x > mx0 - 10 && x < mx1 + 10) continue; const w = W * (0.03 + R() * 0.04), top = H * (0.45 + R() * 0.15); g.fillRect(x, top, w, gy - top); pitched(g, x, x + w, top, top - w * 0.6, 0); }
    // zemin ve taş yol
    g.fillStyle = col; g.fillRect(0, gy, W, H - gy);
    g.beginPath(); g.moveTo(0, H); g.lineTo(0, gy + 6 * u); g.quadraticCurveTo(W * 0.5, gy - 4 * u, W, gy + 5 * u); g.lineTo(W, H); g.fill();
    // pencereler (turuncu ışık) ve meşaleler
    const W1 = (x, y, w, h) => win.push({ x, y, w, h, ph: R() * 9 });
    for (let i = 0; i < 26; i++) { const side = R(); let x, y; if (side < 0.3) { x = W * (0.01 + R() * 0.18); y = H * (0.2 + R() * 0.5); } else if (side < 0.65) { x = mx0 + 2 * u + R() * (mx1 - mx0 - 5 * u); y = H * (0.18 + R() * 0.55); } else { x = W * (0.81 + R() * 0.17); y = H * (0.25 + R() * 0.45); } W1(x, y, 1.2 * u, 1.9 * u); }
    lights.length = 0; for (const w of win) lights.push(w);
    lights.gate = { x: W * 0.88, y: H * 0.56, w: 0, u: u * 1.3 };
    lights.torches = [[W * 0.84, H * 0.42], [W * 0.1, H * 0.5], [W * 0.5, H * 0.6]];
    patrol = [{ y: H * 0.325, x0: mx1 + 2 * u, x1: W * 0.76, sp: 0.04, ph: 0 }, { y: H * 0.36, x0: W * 0.27, x1: mx0 - 2 * u, sp: 0.03, ph: 2 }];
    S.beacon = null;
    return c;
  }

  // ---------- ejderha siluetleri ----------
  function dragon(g, size, t, col) {
    const flap = Math.sin(t * 2.6), wingK = 0.25 + 0.75 * (0.5 + 0.5 * flap);
    g.fillStyle = col; g.strokeStyle = 'rgba(120,110,100,.4)'; g.lineWidth = Math.max(1, size * 0.008);
    // uzak kanat
    const wing = (k, dx) => {
      g.save(); g.translate(size * (0.04 + dx), -size * 0.03); g.scale(1, -k);
      g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-size * 0.1, size * 0.15, -size * 0.2, size * 0.45, -size * 0.38, size * 0.62);
      g.lineTo(-size * 0.43, size * 0.4); g.lineTo(-size * 0.52, size * 0.55); g.lineTo(-size * 0.56, size * 0.28); g.lineTo(-size * 0.7, size * 0.36); g.lineTo(-size * 0.5, size * 0.02); g.closePath(); g.fill(); g.stroke(); g.restore();
    };
    wing(wingK * 0.8, -0.05);
    // gövde, boyun, baş, kuyruk
    g.beginPath(); g.moveTo(-size, size * 0.18);
    g.bezierCurveTo(-size * 0.7, size * 0.1, -size * 0.45, size * 0.06, -size * 0.2, size * 0.02);
    g.bezierCurveTo(size * 0.1, -size * 0.02, size * 0.28, -size * 0.1, size * 0.36, -size * 0.2);
    g.lineTo(size * 0.42, -size * 0.27); g.lineTo(size * 0.47, -size * 0.3); g.lineTo(size * 0.6, -size * 0.25); g.lineTo(size * 0.7, -size * 0.2);
    g.lineTo(size * 0.6, -size * 0.17); g.lineTo(size * 0.48, -size * 0.17);
    g.bezierCurveTo(size * 0.4, -size * 0.08, size * 0.3, size * 0.04, size * 0.1, size * 0.09);
    g.bezierCurveTo(-size * 0.2, size * 0.13, -size * 0.5, size * 0.1, -size, size * 0.18); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(size * 0.44, -size * 0.28); g.lineTo(size * 0.4, -size * 0.38); g.lineTo(size * 0.5, -size * 0.3); g.moveTo(size * 0.48, -size * 0.3); g.lineTo(size * 0.47, -size * 0.4); g.lineTo(size * 0.54, -size * 0.29); g.fill();
    wing(wingK, 0);
  }

  // ---------- çizim ----------
  function frame(now) {
    if (!S.run) return;
    S.raf = requestAnimationFrame(frame);
    const dtRaw = Math.min(0.1, (now - S.last) / 1000 || 0.016); S.last = now;
    // yavaş cihazlarda çözünürlüğü düşür
    S.slow = S.slow * 0.95 + dtRaw * 0.05;
    if (S.slow > 0.032 && S.q > 0.6) { S.q = Math.max(0.6, S.q - 0.05); resize(true); }
    const t = (now - S.t0) / 1000, W = S.W, H = S.H;
    let z = 0;
    if (S.zoomDur) { z = Math.min(1, (performance.now() - S.zoomStart) / S.zoomDur); z = z * z * (3 - 2 * z); }
    ctx.setTransform(S.q, 0, 0, S.q, 0, 0);
    // yakınlaşma: kaleye doğru uçuş
    const zs = 1 + z * 0.9, zx = castleBox.cx, zy = castleBox.base - 40 * (Math.min(W * 0.009, H * 0.0066));
    ctx.save(); ctx.translate(zx, zy); ctx.scale(zs, zs); ctx.translate(-zx, -zy);
    ctx.drawImage(sky, 0, 0, W, H);
    // bulutlar
    ctx.globalAlpha = 1; const offA = (t * 5) % (W * 1), offB = (t * 11) % (W * 1);
    ctx.drawImage(cloudA, -offA, 0, W * 2, H * 0.5); ctx.drawImage(cloudA, W * 2 - offA, 0, W * 2, H * 0.5);
    ctx.drawImage(cloudB, -offB, H * 0.12, W * 2, H * 0.4); ctx.drawImage(cloudB, W * 2 - offB, H * 0.12, W * 2, H * 0.4);
    // şimşek parıltısı (nadir)
    const fl = Math.max(0, Math.sin(t * 0.37) * Math.sin(t * 2.3 + 1)) ** 14; if (fl > 0.02) { ctx.fillStyle = `rgba(210,215,225,${fl * 0.2})`; ctx.fillRect(0, 0, W, H * 0.7); }
    // ejderhalar
    const dsz = Math.min(W * 0.1, H * 0.17), span = W + dsz * 3, dx = ((t * W * 0.028) % span) - dsz * 1.4;
    ctx.save(); ctx.translate(dx, H * 0.2 + Math.sin(t * 0.7) * H * 0.025); ctx.rotate(Math.sin(t * 0.7) * 0.05 - 0.04); ctx.globalAlpha = 0.7; dragon(ctx, dsz, t, '#0b0a0c'); ctx.globalAlpha = 1; ctx.restore();
    const d2 = dsz * 0.38, dx2 = W - (((t * W * 0.02) + span * 0.45) % span) + dsz; ctx.save(); ctx.translate(dx2, H * 0.34 + Math.sin(t * 0.9 + 2) * H * 0.02); ctx.scale(-1, 1); ctx.globalAlpha = 0.8; dragon(ctx, d2, t * 1.15 + 1, '#12060a'); ctx.restore();
    // uzak kale + sis
    ctx.drawImage(farC, 0, 0, W, H);
    ctx.globalAlpha = 0.55; ctx.drawImage(fogA, -((t * 9) % W), H * 0.55, W * 2, H * 0.34); ctx.drawImage(fogA, W * 2 - ((t * 9) % W), H * 0.55, W * 2, H * 0.34);
    ctx.globalAlpha = 1;
    // yakın kale
    ctx.drawImage(nearC, 0, 0, W, H);
    // pencere ışıkları (titreşir), kapı ateşi, devriye meşaleleri, burç ışığı
    ctx.globalCompositeOperation = 'lighter';
    for (const L of lights) {
      const a = 0.55 + 0.35 * Math.sin(t * 3 + L.ph * 2) * Math.sin(t * 1.3 + L.ph);
      if (a < 0.28) continue;
      ctx.fillStyle = `rgba(255,${130 + (L.ph * 9 | 0)},50,${a})`; ctx.fillRect(L.x - L.w / 2, L.y, L.w, L.h);
    }
    const gt = null; if (gt) {
      const fa = 0.7 + 0.3 * Math.sin(t * 9) * Math.sin(t * 5.3), rg = ctx.createRadialGradient(gt.x, gt.y, 0, gt.x, gt.y, gt.u * 14);
      rg.addColorStop(0, `rgba(255,140,50,${0.75 * fa})`); rg.addColorStop(0.4, `rgba(220,60,20,${0.3 * fa})`); rg.addColorStop(1, 'rgba(120,10,0,0)'); ctx.fillStyle = rg; ctx.fillRect(gt.x - gt.u * 14, gt.y - gt.u * 14, gt.u * 28, gt.u * 28);
    }
    if (lights.torches) for (const [tx, ty] of lights.torches) { const fa = 0.7 + 0.3 * Math.sin(t * 11 + tx) * Math.sin(t * 6.7), r = (lights.gate ? lights.gate.u : 8) * 7; const rg = ctx.createRadialGradient(tx, ty, 0, tx, ty, r); rg.addColorStop(0, `rgba(255,170,70,${0.8 * fa})`); rg.addColorStop(0.3, `rgba(220,90,20,${0.3 * fa})`); rg.addColorStop(1, 'rgba(120,30,0,0)'); ctx.fillStyle = rg; ctx.fillRect(tx - r, ty - r, r * 2, r * 2); }
    for (const p of patrol) {
      const k = 0.5 + 0.5 * Math.sin(t * p.sp * 6 + p.ph), x = p.x0 + (p.x1 - p.x0) * k, y = p.y + Math.sin(t * 6 + p.ph) * 0.6, r = (S.beacon ? S.beacon.u : 6) * 2.2;
      const rg = ctx.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, 'rgba(255,200,110,.9)'); rg.addColorStop(0.3, 'rgba(255,120,40,.35)'); rg.addColorStop(1, 'rgba(255,60,0,0)'); ctx.fillStyle = rg; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    if (S.beacon) {
      const b = S.beacon, ang = -Math.PI / 2 + Math.sin(t * 0.45) * 0.9, len = b.u * 120;
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(ang);
      const bg = ctx.createLinearGradient(0, 0, len, 0); bg.addColorStop(0, 'rgba(255,90,60,.5)'); bg.addColorStop(1, 'rgba(255,60,40,0)');
      ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len, -b.u * 7); ctx.lineTo(len, b.u * 7); ctx.closePath(); ctx.fill(); ctx.restore();
      const rg = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.u * 8); rg.addColorStop(0, 'rgba(255,120,80,.95)'); rg.addColorStop(1, 'rgba(255,40,20,0)'); ctx.fillStyle = rg; ctx.fillRect(b.x - b.u * 8, b.y - b.u * 8, b.u * 16, b.u * 16);
    }
    ctx.globalCompositeOperation = 'source-over';
    // ön sis
    ctx.globalAlpha = 0.75; ctx.drawImage(fogB, -((t * 17) % W), H * 0.66, W * 2, H * 0.34); ctx.drawImage(fogB, W * 2 - ((t * 17) % W), H * 0.66, W * 2, H * 0.34);
    ctx.globalAlpha = 1;
    ctx.restore();
    // kahraman: sahnedeki karakter formun solunda (dar ekranda altta) nefes alır, arkasında sıcak ışık
    if (S.hero) {
      const h = S.hero, a = Math.min(1, (t - S.heroT) / 1.2), narrow = W < 700 || W < H;
      const hh = narrow ? H * 0.3 : H * 0.66, ww = hh * h.width / h.height;
      const cx = narrow ? W * 0.82 : Math.max(ww * 0.5 + 8, W * 0.5 - 190 - ww * 0.5), by = H * (narrow ? 0.99 : 0.97);
      const br = 1 + Math.sin(t * 1.5) * 0.006;
      const gl = ctx.createRadialGradient(cx, by - hh * 0.5, 0, cx, by - hh * 0.5, hh * 0.75);
      gl.addColorStop(0, 'rgba(255,170,80,' + (0.22 + Math.sin(t * 1.1) * 0.05) * a + ')'); gl.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = gl; ctx.fillRect(cx - hh, by - hh * 1.3, hh * 2, hh * 1.5);
      ctx.save(); ctx.globalAlpha = a; ctx.translate(cx, by); ctx.scale(1, br);
      ctx.shadowColor = 'rgba(255,150,70,.55)'; ctx.shadowBlur = hh * 0.05;
      ctx.drawImage(h, -ww / 2, -hh, ww, hh); ctx.restore();
    }
    // kar ve altın toz (yakınlaşmadan etkilenmez)
    ctx.fillStyle = '#fff';
    for (const p of snow) {
      p.y += p.vy * dtRaw; p.x += (p.vx + Math.sin(t + p.ph) * 12) * dtRaw;
      if (p.y > H + 4) { p.y = -4; p.x = Math.random() * W; } if (p.x < -4) p.x = W + 4;
      ctx.globalAlpha = 0.35 + p.r * 0.25; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = '#ffd36b';
    for (const p of dust) {
      p.y += p.vy * dtRaw; p.x += Math.sin(t * 0.8 + p.ph) * 8 * dtRaw; if (p.y < -6) { p.y = H + 6; p.x = Math.random() * W; }
      ctx.globalAlpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * 3 + p.ph)); ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function resize(keep) {
    const r = canvas.parentElement.getBoundingClientRect();
    const W = Math.max(320, Math.round(r.width)), H = Math.max(240, Math.round(r.height));
    const dpr = Math.min(window.devicePixelRatio || 1, small() ? 1.25 : 1.5);
    if (!keep) S.q = Math.min(1, dpr * (small() ? 0.8 : 0.9));
    canvas.width = Math.round(W * S.q); canvas.height = Math.round(H * S.q);
    if (W !== S.W || H !== S.H || !sky) { S.W = W; S.H = H; build(); }
  }
  let rt = 0;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (S.W) resize(); }, 150); });
  return {
    start() { if (S.run) return; if (!S.W) resize(); S.run = true; S.zoomDur = 0; S.t0 = performance.now(); S.last = S.t0; S.raf = requestAnimationFrame(frame); },
    stop() { S.run = false; cancelAnimationFrame(S.raf); },
    setHero(c) { S.hero = c; S.heroT = (performance.now() - S.t0) / 1000; },
    zoom(ms) { S.zoomStart = performance.now(); S.zoomDur = ms; },
    resetZoom() { S.zoomDur = 0; },
  };
}

// ---------- ekran davranışları ----------
export function initLogin() {
  const canvas = $('loginCanvas'), scene = createScene(canvas), screen = $('authScreen');
  let active = false, poll = 0;
  // sürüm, duyurular, etkinlikler
  $('lgVersion').textContent = `Sürüm ${VERSION} · ${BUILD_DATE}`;
  $('lgNews').innerHTML = NEWS.map((n) => `<article><div><span class="tag">${n.tag}</span><time>${n.date}</time></div><b>${n.title}</b><p>${n.text}</p></article>`).join('');
  $('lgEvents').innerHTML = EVENTS.map((e) => `<div class="ev"><span class="badge">${e.badge}</span><b>${e.title}</b><p>${e.text}</p></div>`).join('');
  // sunucu listesi ve durum
  const list = $('lgServers');
  list.innerHTML = SERVERS.map((s, i) => `<button type="button" class="srv${i === 0 ? ' on' : ''}" data-id="${s.id}" role="radio" aria-checked="${i === 0}" ${s.live ? '' : 'disabled'}>
    <i class="dot"></i><span class="nm"><b>${s.name}</b><small>${s.sub}</small></span><em class="st" data-st="${s.id}">${s.live ? 'Kontrol ediliyor' : 'Bakımda'}</em></button>`).join('');
  // masaüstü panelindeki seçili sunucu satırı (telefonda gizli)
  const cur = $('lgSrvCur');
  function syncCur() {
    const b = list.querySelector('.srv.on') || list.firstElementChild; if (!b || !cur) return;
    cur.querySelector('b').textContent = b.querySelector('.nm b').textContent;
    cur.querySelector('.st').textContent = b.querySelector('.st').textContent;
    cur.classList.toggle('up', b.classList.contains('up')); cur.classList.toggle('down', b.classList.contains('down') || b.disabled);
  }
  list.addEventListener('click', (e) => {
    const b = e.target.closest('.srv'); if (!b || b.disabled) return;
    for (const x of list.children) { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', x === b); }
    syncCur();
  });
  async function status() {
    const el = list.querySelector('[data-st="1"]'), b = el && el.closest('.srv'); if (!el) return;
    try {
      const r = await fetch('/api/status', { cache: 'no-store' }), d = await r.json();
      if (!d.ok) throw new Error('x');
      el.textContent = d.online != null ? `Aktif · ${d.online} oyuncu` : 'Aktif'; b.classList.add('up'); b.classList.remove('down');
    } catch (e) { el.textContent = 'Bakımda'; b.classList.add('down'); b.classList.remove('up'); }
    syncCur();
  }
  // Discord, şifremi unuttum
  $('lgDiscord').addEventListener('click', () => {
    if (DISCORD_URL) window.open(DISCORD_URL, '_blank', 'noopener');
    else { $('authMsg').textContent = 'Discord bağlantısı henüz eklenmedi.'; }
  });
  const modal = (btn, id) => { const m = $(id); $(btn).addEventListener('click', () => m.classList.add('show')); m.addEventListener('click', (e) => { if (e.target === m || e.target.hasAttribute('data-close')) m.classList.remove('show'); }); };
  modal('lgOptBtn', 'lgOpt'); modal('lgAboutBtn', 'lgAbout');
  if (cur) cur.addEventListener('click', () => $('lgOpt').classList.add('show'));
  syncCur();
  $('lgExitBtn').addEventListener('click', () => { try { window.close(); } catch (e) {} setTimeout(() => { $('authMsg').textContent = 'Uygulamayı kapatmak için tarayıcı/uygulama sekmesini kapat.'; }, 300); });
  const forgot = $('forgotHelp');
  $('forgotLink').addEventListener('click', (e) => { e.preventDefault(); forgot.classList.add('show'); });
  $('forgotClose').addEventListener('click', () => forgot.classList.remove('show'));
  forgot.addEventListener('click', (e) => { if (e.target === forgot) forgot.classList.remove('show'); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) scene.stop(); else if (active) scene.start(); });
  return {
    // ekran gösterilince çizim başlar, gizlenince durur
    active(on) {
      if (on === active) return; active = on;
      if (on) { screen.classList.remove('cine'); scene.resetZoom(); scene.start(); status(); poll = setInterval(status, 20000); }
      else { scene.stop(); clearInterval(poll); }
    },
    reset() { screen.classList.remove('cine'); scene.resetZoom(); },
    setHero(c) { scene.setHero(c); },
    // giriş sonrası sinematik geçiş: kaleye uçuş, panel kararır, altın parlama
    cinematic() {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return Promise.resolve();
      screen.classList.add('cine'); scene.zoom(1100);
      return new Promise((r) => setTimeout(r, 1150));
    },
  };
}

// Telefonda giriş ekranına ilk dokunuşta tam ekrana geç (adres çubuğu kaybolsun)
(() => {
  const scr = document.getElementById('authScreen');
  if (!scr || !('ontouchstart' in window)) return;
  scr.addEventListener('pointerdown', () => {
    const d = document.documentElement;
    if (document.fullscreenElement || !d.requestFullscreen) return;
    d.requestFullscreen().catch(() => {});
  }, { once: true });
})();
