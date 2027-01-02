# Meshy zırhını giyilebilir yapar: her köşeye hangi vücut parçasına ait olduğunu (gövde, üst kol, önkol, uyluk, baldır, ayak, etek) yazar,
# zırhın kendi eklem yerlerini de dosyaya koyar; client/js/entities/armorparts.js (fitWear) bunları karakterin kemiklerine taşır.
# Kullanım: python3 tools/armorwear.py ara.glb client/models/items/zirh_lav.glb lav     (ara.glb: meshypet.py çıktısı)
import sys, numpy as np, meshyout as M
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
SEG = ['torso', 'armL', 'foreL', 'armR', 'foreR', 'upL', 'legL', 'footL', 'upR', 'legR', 'footR', 'skirt', 'yok']
# hips/neck: gövde ekseni; kollar/bacaklar sol taraf (+x), sağ ayna; half/depth: göğüs yarı eni ve derinliği; zc: gövdenin z ortası; skirtY: altı etek; hand: önkolda bu orandan sonrası (el) giyilmez
C = {'lav': dict(hips=(0, .30, 0), neck=(0, 1.62, -.04), arm=[(.55, 1.45, -.07), (.80, .55, -.05)], half=.47, depth=.38, zc=.0, armX=.50, glow=.5),
     'simsek': dict(hips=(0, .97, 0), neck=(0, 1.60, -.03), arm=[(.45, 1.60, -.06), (.62, 1.28, -.06)], fore=[(.47, 1.17, -.08), (.49, .90, -.08)], leg=[(.10, .90, .0), (.12, .50, .01), (.155, .08, -.02)], half=.255, depth=.17, zc=0,
                    parts={0: 'yok', 11: 'yok', 2: 'yok', 12: 'yok', 1: 'yok', 10: 'yok', 7: 'yok', 3: 'armR', 8: 'armL', 4: 'foreR', 9: 'foreL', 5: 'torso', 6: 'legs'}, glow=.4),
     'azur': dict(hips=(0, 1.17, .04), neck=(0, 1.69, .0), arm=[(.17, 1.62, 0), (.43, 1.62, 0)], fore=[(.43, 1.62, 0), (.70, 1.62, 0)], leg=[(.09, 1.10, .05), (.10, .60, .06), (.11, .10, .05)], half=.172, depth=.13, zc=.05, armX=.17, skirtY=1.17, long=1, hand=1.03, legR=.078, legTop=.76, glow=.35),
     'fang': dict(hips=(0, .555, 0), neck=(0, .90, 0), arm=[(.095, .90, -.03), (.195, .765, -.03)], fore=[(.215, .74, 0), (.275, .60, .01)], leg=[(.06, .53, .0), (.07, .31, .01), (.075, .06, -.02)], half=.088, depth=.075, zc=.015, skirtY=.50, hand=1.0, exploded=1, glow=.3),
     'nobetci': dict(hips=(0, .78, 0), neck=(0, 1.48, -.02), arm=[(.25, 1.38, -.04), (.52, 1.10, -.04)], fore=[(.52, 1.10, -.04), (.86, .82, 0)], half=.235, depth=.20, zc=.02, armX=.26, skirtY=.78, hand=1.2, glow=.28),
     'hacli': dict(hips=(0, 1.17, .05), neck=(0, 1.72, .02), arm=[(.21, 1.62, .0), (.45, 1.42, .0)], fore=[(.45, 1.42, .0), (.72, 1.24, .02)], half=.235, depth=.19, zc=.08, armX=.19, armY=1.50, armD=(.16, .14), skirtY=1.17, long=1, hand=1.2, glow=.9),
     'kizilhac': dict(hips=(0, 1.15, .0), neck=(0, 1.72, -.03), arm=[(.24, 1.68, -.04), (.33, 1.38, -.05)], fore=[(.33, 1.38, -.05), (.40, 1.12, .0)], leg=[(.11, 1.05, -.02), (.15, .58, -.02), (.18, .10, -.07)], half=.20, depth=.14, zc=0, armX=.17, armY=1.52, armD=(.11, .088), skirtY=1.10, hand=1.02, legR=.115, legTop=.93, knee=.58, glow=.3),
     'kanli': dict(hips=(0, 1.13, .0), neck=(0, 1.70, -.05), arm=[(.22, 1.68, -.06), (.32, 1.36, -.05)], fore=[(.32, 1.36, -.05), (.39, 1.12, .0)], leg=[(.10, 1.03, -.02), (.17, .62, -.02), (.20, .12, -.07)], half=.20, depth=.15, zc=-.01, armX=.17, armY=1.50, armD=(.12, .10), skirtY=1.06, hand=1.02, legR=.125, legTop=.93, knee=.62, glow=.3),
     'buyucu': dict(hips=(0, 1.20, .0), neck=(0, 1.72, -.0), arm=[(.18, 1.66, -.02), (.235, 1.36, -.02)], fore=[(.235, 1.36, -.02), (.27, 1.12, .02)], leg=[(.09, 1.10, .0), (.13, .60, .0), (.17, .12, -.02)], half=.165, depth=.14, zc=0, armX=.15, armY=1.60, armD=(.10, .085), only='R', skirtY=1.20, long=1, hand=.97, handX=.20, legR=.075, legTop=.85, knee=.60, shift=.245, single=1, glow=.35),
     'samuray': dict(hips=(0, 1.19, .0), neck=(0, 1.78, -.03), arm=[(.27, 1.66, -.02), (.46, 1.33, .0)], fore=[(.46, 1.33, .0), (.57, 1.06, .14)], leg=[(.13, 1.10, .0), (.215, .62, -.03), (.30, .15, -.05)], half=.21, depth=.17, zc=.0, armX=.20, armY=1.50, armD=(.24, .13), sode=(.115, 1.18), skirtY=1.17, hand=1.02, legR=.15, legTop=.76, knee=.62, glow=.3),   # sode: geniş omuz plakası ön kolla bükülmez
     'gece': dict(hips=(0, 1.24, .06), neck=(0, 1.80, .03), arm=[(.20, 1.72, .03), (.285, 1.43, .04)], fore=[(.285, 1.43, .04), (.36, 1.14, .06)], half=.17, depth=.105, zc=.066, armX=.16, armY=1.68, armD=(.085, .09), skirtY=1.24, long=1, hand=9, glow=.55, bel=(1.27, .17, .34), cuff=(1.28, .232, .28, .765)),   # elbise: kol fırfırı eteğe yapışıktı, kesilip kola verilir, eteğin yanı arkadan kopyayla kapanır
     'ikiz': dict(hips=(0, 1.25, .06), neck=(0, 1.80, .02), arm=[(.215, 1.73, .03), (.30, 1.45, .02)], fore=[(.30, 1.45, .02), (.40, 1.19, .06)], leg=[(.12, 1.15, .06), (.125, .69, .07), (.13, .15, .0)], half=.142, depth=.098, zc=.035, armX=.165, armY=1.47, armD=(.10, .115), skirtY=1.24, hand=1.0, handX=.28, legR=.09, legTop=1.02, knee=.69, long=1, glow=.45),   # dikenli kırmızı-mavi takım (tools/zirhayir.py)
     'dikenli': dict(hips=(0, 1.19, .05), neck=(0, 1.76, .02), arm=[(.235, 1.63, -.01), (.33, 1.38, .0)], fore=[(.33, 1.38, .0), (.385, 1.11, .05)], half=.185, depth=.135, zc=.015, armX=.19, armY=1.50, armD=(.13, .115), skirtY=1.18, long=1, hand=1.02, handX=.30, glow=.2, kolDis=.36, yapis=.96, bel=(1.37, .13, .34), onEtek=(1.14, .09)),   # Dreadthorn Warlord: göğüslü uzun etekli takım
     'alev': dict(hips=(0, 1.16, .0), neck=(0, 1.73, -.03), arm=[(.215, 1.615, -.03), (.48, 1.615, -.03)], fore=[(.48, 1.615, -.03), (.735, 1.615, -.02)], leg=[(.13, 1.08, .0), (.175, .585, .01), (.205, .18, -.06)], half=.215, depth=.16, zc=-.02, armX=.215, skirtY=1.12, hand=1.02, legR=.108, legTop=.95, knee=.585, omuz=(1.70, 1.725, .42), armLo=1.50, boyun=(1.64, .085, -.02), glow=.5)}
j, im, P, N, U, T, *_ = M.read(sys.argv[1]); P = P.astype(float); c = C[sys.argv[3]]; ix = {k: i for i, k in enumerate(SEG)}; ss = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
if 'shift' in c: P[:, 0] += c['shift']
if 'single' in c:   # dosyada zırhın küçük bir kopyası daha var: yalnız büyük parça kalır
    u0, i0 = np.unique(P, axis=0, return_inverse=True); i0 = i0.ravel(); t0 = i0[T]; _, l0 = connected_components(coo_matrix((np.ones(len(T) * 2), (np.r_[t0[:, 0], t0[:, 1]], np.r_[t0[:, 1], t0[:, 2]])), shape=(len(u0),) * 2), False); cx = np.bincount(l0, u0[:, 0]) / np.bincount(l0); T = T[(cx[l0] < .5)[t0[:, 0]]]
up, inv = np.unique(P, axis=0, return_inverse=True); inv = inv.ravel(); w = inv[T]; e = np.concatenate([w[:, :2], w[:, 1:], w[:, [2, 0]]]); G = coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(len(up),) * 2).tocsr(); G.data[:] = 1; _, lab = connected_components(G, False)
Q = up; x, y, z = Q.T; W = np.zeros((len(Q), len(SEG))); W[:, 0] = 1; H = c['neck'][1] - c['hips'][1]
def seg(a, b): a, b = np.array(a, float), np.array(b, float); q = np.stack([np.abs(x), y, z], 1); v = b - a; t = ((q - a) @ v) / (v @ v); return t, np.linalg.norm(q - a - np.clip(t, 0, 1)[:, None] * v, axis=1)
def put(m, k): W[m] = 0; W[m, ix[k]] = 1
for S, sg in (('L', x > 0), ('R', x <= 0)):
    if 'parts' in c: break
    if c.get('only', S) != S: continue
    a_t, a_d = seg(*c['arm'])
    if c.get('exploded'):   # Shadowfang: omuzluk, kolluk ve çizmeler ayrı duruyor
        for l in np.unique(lab[sg]):
            m = (lab == l) & sg; q = Q[m]; cx, cy = np.abs(q[:, 0]).mean(), q[:, 1].mean()
            if cy < .36: k = 'leg'
            elif cx > .175 and cy < .78: k = 'fore'
            elif cx > .085 and cy > .78: k = 'arm'
            else: continue
            put(m, k + S)
    else:
        f = 1 if 'fore' not in c else ss(a_t, .85, 1.15) * (1 - ss(seg(*c['fore'])[1], c['sode'][0] - .02, c['sode'][0] + .02) * (y > c['sode'][1]) if 'sode' in c else 1); a = ss(np.abs(x), c['armX'] - .035 * H, c['armX'] + .035 * H) * (y > c['hips'][1] - (.1 if 'fore' in c else -.05) * H) * sg
        if sys.argv[3] == 'nobetci': a = np.where((np.minimum(a_d, seg(*c['fore'])[1]) < .15) & (np.abs(x) > .19), ss(a_t, -.12, .16), 0) * ((y > c['hips'][1]) | (np.abs(x) > .56)) * sg
        if 'armD' in c: a = ((y > c['armY']) & (np.abs(x) > c['armX']) | (a_d < c['armD'][0]) & (np.abs(x) > c['armX']) | (seg(*c['fore'])[1] < c['armD'][1])) * ss(a_t, -.12, .16) * (y > c['hips'][1] - .12 * H if c.get('hand', 0) > 1.1 else True) * sg
        if sys.argv[3] == 'azur' or 'omuz' in c: o0, o1, ox = c.get('omuz', (1.655, 1.68, .40)); a = a * (1 - ss(y, o0, o1) * (np.abs(x) < ox))   # alevli omuzluk gövdeyle durur, kolla yana yatmaz
        if 'armLo' in c: a = a * ss(y, c['armLo'] - .03, c['armLo'] + .02)   # göğsün yanı kola yapışmasın
        W[:, 0] *= 1 - a; W[:, ix['arm' + S]] = a * (1 - f if 'fore' in c else 1); W[:, ix['fore' + S]] = a * f if 'fore' in c else 0
    if 'armD' in c and c['hand'] < 1.1:   # kolun ucundaki el: gövdeye/eteğe yapışmasın
        f0, f1 = np.array(c['fore'][0], float), np.array(c['fore'][1], float); tt = seg(f0, f1)[0]; hd = seg(f1, f1 + (f1 - f0) * .85 + [.01, 0, .03])[1]; H_ = sg & (tt > c['hand']) & (hd < .10) & (np.abs(x) > c.get('handX', .30))
        put(H_, 'yok')
    if 'fore' in c: put(sg & (seg(*c['fore'])[0] > c.get('hand', 9)) & (W[:, ix['fore' + S]] > .5), 'yok')
if 'parts' in c:
    for l, k in c['parts'].items():
        if k != 'legs': put(lab == l, k)
        else:
            m = lab == l; hipw = ss(y, .74, .90); W[m] = 0
            for S, s in (('L', 1), ('R', -1)): sd = ss(s * x, -.03, .03); kn = ss(-y, -.56, -.44); W[m, ix['up' + S]] = (sd * (1 - hipw) * (1 - kn))[m]; W[m, ix['leg' + S]] = (sd * kn)[m]
            W[m, 0] = (hipw)[m]
elif 'leg' in c or 'skirtY' in c:
    legs = np.zeros(len(Q), bool)
    cloth = np.hypot(np.abs(x) - (c['leg'][2][0] if 'leg' in c else 0), 0) > .11   # uzun eteğin yere değen kenarı ayak sayılmaz
    if 'legR' in c:   # bol eteğin içindeki bacak zırhı
        for S, s in (('L', 1), ('R', -1)): t, d = seg(c['leg'][0], c['leg'][2]); m = (s * x > 0) & (d < c['legR'] + .0) & (y < c['legTop']) | (s * x > 0) & (y < (.13 if 'knee' in c else .10)) & (np.hypot(s * x - c['leg'][2][0], z - c['leg'][2][2]) < .36) & (~cloth if c.get('long') else True); m |= (s * x > 0) & (y < .50) & ('long' not in c); legs |= m; ky = c.get('knee', .60); kn = ss(-y, -ky - .06, -ky + .06); W[m] = 0; W[m, ix['up' + S]] = 1 - kn[m]; W[m, ix['leg' + S]] = kn[m]
    m = (y < c['skirtY'] + .04 * H) & ~legs & (W[:, 0] > .5); f = ss(-y, -c['skirtY'] - .04 * H, -c['skirtY'] + .04 * H); W[m, ix['skirt']] = f[m]; W[m, 0] = 1 - f[m]
if 'leg' in c:   # bilekten aşağısı ayakla döner
    for S in 'LR': f = ss(-y, -c['leg'][2][1] - .03 * H, -c['leg'][2][1] + .02 * H); W[:, ix['foot' + S]] = W[:, ix['leg' + S]] * f; W[:, ix['leg' + S]] *= 1 - f
if 'parts' not in c and not c.get('exploded'):
    dg = np.asarray(G.sum(1)).ravel().clip(1); hard = W[:, ix['yok']] > 0
    for _ in range(3): W2 = .5 * W + .5 * (G @ W) / dg[:, None]; W2[:, ix['yok']] = 0; W = np.where(hard[:, None], W, W2 / W2.sum(1, keepdims=True).clip(1e-6))
if 'boyun' in c: put((y > c['boyun'][0]) & (np.hypot(x, z - c['boyun'][2]) < c['boyun'][1]), 'yok')   # yakanın içindeki boyun kütüğü
if 'armD' in c and 'single' not in c:   # el kesilince boşta kalan kırıntılar
    bad = W[:, ix['yok']] > .4; k = ~(bad[e[:, 0]] | bad[e[:, 1]]); _, l2 = connected_components(coo_matrix((np.ones(k.sum()), (e[k, 0], e[k, 1])), shape=(len(Q),) * 2), False); n2 = np.bincount(l2); put((n2[l2] < 150) & (np.abs(x) > .28) & (y < c['hips'][1] + .05) & (W[:, ix['skirt']] + W[:, 0] > .5), 'yok')
if 'bel' in c:   # korse beli karakterin kendi kıyafetinden dar kalmasın
    v = 1 + c['bel'][2] * np.exp(-((P[:, 1] - c['bel'][0]) / c['bel'][1]) ** 2) * (W[:, 0] + W[:, ix['skirt']])[inv].clip(0, 1); P[:, 0] *= 1 + (v - 1) * .6; P[:, 2] = c['zc'] + .03 + (P[:, 2] - c['zc'] - .03) * v
if 'cuff' in c:
    y0, x0, k0, y1 = c['cuff']; m = (y < y0) & (y > y1) & (np.abs(x) > x0 + (y0 - y) * k0); W[y < y0] *= (1 - np.isin(np.arange(len(SEG)), [ix[k] for k in ('armL', 'armR', 'foreL', 'foreR')])); e0 = (W.sum(1) < 1e-3) & ~m; put(e0, 'skirt')
    put(m & (x > 0), 'foreL'); put(m & (x <= 0), 'foreR'); mt = m[w]; low = y[w].max(1) < y0 - .01; mix = mt.any(1) & ~mt.all(1) & low; T = T[~mix]
    ang = np.arctan2(x, -(z - .02)); pt = w[~mix]; back = (np.abs(ang)[pt] < .95).all(1) & (y[pt] > .70).all(1) & (y[pt] < 1.20).all(1) & ~mt[~mix].any(1)   # arka etek kırmaları yana döndürülüp boşluğu kapatır
    t0 = T[back]
    for s in (1, -1):
        u0, q0 = np.unique(t0, return_inverse=True); p0, n0 = P[u0].copy(), N[u0].copy(); r0 = -(p0[:, 2] - .02); yy = p0[:, 1]; base = np.interp(yy, [.70, .85, 1.0, 1.1, 1.2], [.355, .325, .285, .25, .215]); ref = np.array([np.percentile(r0[np.abs(yy - v) < .05], 75) for v in yy])
        p1 = np.stack([s * r0 * base / ref, yy, .06 + s * p0[:, 0] * .72], 1); n1 = np.stack([-s * n0[:, 2], n0[:, 1], s * n0[:, 0]], 1); k = len(P)
        P = np.r_[P, p1]; N = np.r_[N, n1.astype(N.dtype)]; U = np.r_[U, U[u0]]; T = np.r_[T, (q0.reshape(-1, 3) + k).astype(T.dtype)]; ws = np.zeros((1, len(SEG))); ws[0, ix['skirt']] = 1; inv = np.r_[inv, np.arange(len(u0)) + len(W)]; W = np.r_[W, np.repeat(ws, len(u0), 0)]
if 'kolDis' in c:   # önkolun dikenleri gövdeye yapışıp uzamasın
    for S, sg_ in (('L', x > c['kolDis']), ('R', x < -c['kolDis'])): m = sg_ & (y < 1.5) & (y > 1.05); W[m, ix['fore' + S]] += W[m, 0] + W[m, ix['skirt']]; W[m, 0] = 0; W[m, ix['skirt']] = 0
if 'onEtek' in c:   # kapalı uzun eteğin önü bacakların önünde kalsın
    h, e_ = c['onEtek']; P[:, 2] += e_ * ss(h - P[:, 1], 0, .18) * ss(P[:, 2], .02, .09) * W[:, ix['skirt']][inv]
W /= W.sum(1, keepdims=True).clip(1e-6); o = M.Out(j, im); ms = o.mesh(P, N, U, T, W[inv]); mir = lambda q: [-q[0], q[1], q[2]]; sg = {}
for S in 'LR':
    f = (lambda q: list(q)) if S == 'L' else mir
    for k, q in (('arm', c.get('arm')), ('fore', c.get('fore')), ('up', c['leg'][:2] if 'leg' in c else None), ('leg', c['leg'][1:] if 'leg' in c else None)):
        if q: sg[k + S] = [f(q[0]), f(q[1])]
o.write(sys.argv[2], [{'mesh': 0, 'name': 'zirh', 'extras': {'wear': {'segs': SEG, 'hips': c['hips'], 'neck': c['neck'], 'seg': sg, 'half': c['half'], 'depth': c['depth'], 'zc': c['zc'], 'long': c.get('long', 0), 'foot': 0, 'glow': c['glow'], **({'yapis': c['yapis']} if 'yapis' in c else {})}}}], [ms])
print({k: int((W.argmax(1) == i).sum()) for k, i in ix.items()})
