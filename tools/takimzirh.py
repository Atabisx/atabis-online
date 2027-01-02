# Baştan ayağa tam takım zırhı giyilebilir yapar: her köşeyi en yakın kemiğe (gövde, kol, bacak, ayak, etek/pelerin) bağlar, miğfer ve elleri atar.
# armorwear.py ile aynı 'wear' bilgisini yazar (client/js/entities/armorparts.js fitWear); 'tam': karakterin kendi kıyafetinin yerine geçer.
# Kullanım: python3 tools/takimzirh.py ad     (client/models/items/zirh_<ad>.glb yerinde değişir; kaynak eski düz GLB ya da meshyout çıktısı)
import sys, json, struct, numpy as np, meshyout as M
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
SEG = ['torso', 'armL', 'foreL', 'armR', 'foreR', 'upL', 'legL', 'footL', 'upR', 'legR', 'footR', 'skirt', 'yok']
ay = lambda *q: (q, [(-a, b, c) for a, b, c in q])   # simetrik takım
C = {
 'altin_paladin': dict(hips=(-.01, 1.03, .06), neck=(-.01, 1.62, .0), kol=([(.19, 1.52, .04), (.31, 1.25, .05), (.30, 1.0, .15)], [(-.21, 1.52, -.09), (-.32, 1.26, -.14), (-.32, 1.0, -.04)]),
   bacak=([(.09, 1.0, .06), (.13, .62, .12), (.20, .13, .05)], [(-.11, 1.0, .04), (-.17, .62, .02), (-.14, .13, -.13)]), kafa=(1.60, .125, .04), pelerin=-.165, long=1, glow=.16),
 'yildiz': dict(hips=(0, 1.02, -.01), neck=(0, 1.62, -.04), kol=ay((.20, 1.53, -.06), (.31, 1.25, -.06), (.405, 1.0, .0)), bacak=ay((.11, .97, -.01), (.155, .60, .01), (.20, .13, -.05)), kafa=(1.625, .108, .01), glow=.16),
 'auric': dict(hips=(-.02, 1.03, .02), neck=(-.02, 1.60, .0), kol=([(.17, 1.48, .0), (.25, 1.22, .08), (.235, 1.0, .16)], [(-.21, 1.48, -.09), (-.30, 1.24, -.14), (-.325, 1.0, -.07)]),
   bacak=([(.09, .95, .04), (.15, .58, .10), (.21, .13, .02)], [(-.12, .95, .0), (-.19, .58, -.09), (-.17, .13, -.18)]), kafa=(1.57, .112, .05), glow=.2),
 'agir_plaka': dict(hips=(0, 1.05, -.02), neck=(0, 1.62, -.05), kol=ay((.22, 1.55, -.06), (.40, 1.27, -.06), (.545, 1.06, .0)), bacak=ay((.12, .98, -.02), (.19, .60, -.04), (.235, .16, -.10)), kafa=(1.60, .10, -.03), glow=.16),
}
C['ejderplaka'] = dict(hips=(0, .84, 0), neck=(0, 1.37, 0), kol=ay((.30, 1.47, -.03), (.44, 1.05, -.03), (.68, .86, .05)), bacak=ay((.19, 1.0, 0), (.19, .60, 0), (.19, .12, -.06)), glow=.25)   # parça parça duran takım
C['kemik'] = dict(hips=(0, .62, 0), neck=(0, 1.78, -.02), kol=ay((.5, 1.5, 0), (.6, 1, 0), (.7, .5, 0)), bacak=ay((.1, .5, 0), (.1, .3, 0), (.1, .1, 0)), glow=.2, govde=(.44, .40))   # yalnız göğüslük: (yarı en, derinlik)
C['karasovalye'] = dict(hips=(0, 1.0, .0), neck=(0, 1.60, -.02), kol=ay((.22, 1.50, -.02), (.315, 1.22, -.02), (.37, .99, .06)), bacak=ay((.11, .95, .0), (.16, .55, .0), (.235, .13, -.04)), kafa=(1.585, .125, .02), pelerin=-.135, egik=0, long=1, glow=.3)   # Dark Armor Knight
# Obsidian Warlord: parçalar dosyada dağınık; etiket -> (kemik, yana kaydırma) ve her parçanın kendi ekseni
C['obsidyen'] = dict(hips=(-.045, .93, .0), neck=(-.045, 1.53, -.02), kol=([(.23, 1.50, .05), (.30, 1.25, .05), (.30, .93, .1)], [(-.31, 1.48, -.09), (-.385, 1.24, -.09), (-.44, .93, 0)]), bacak=([(.52, .62, 0), (.52, .62, 0), (.52, .16, 0)], [(.26, .62, 0), (.26, .62, 0), (.26, .16, 0)]), long=0, glow=.35,
  parca={3: 'torso', 5: 'armL', 2: 'armR', 6: 'foreL', 1: 'foreR', 0: 'skirt', 7: 'legL', 4: 'legR'})
ad = sys.argv[1]; c = C[ad]; src = sys.argv[2] if len(sys.argv) > 2 else f'client/models/items/zirh_{ad}.glb'
j, im, P, N, U, T = M.read(src); P = P.astype(float); N = N.copy()
Q, inv = np.unique(P, axis=0, return_inverse=True); inv = inv.ravel(); w = inv[T]; e = np.concatenate([w[:, :2], w[:, 1:], w[:, [2, 0]]]); n = len(Q); G = coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(n, n)).tocsr(); G.data[:] = 1
x, y, z = Q.T; ix = {k: i for i, k in enumerate(SEG)}; hy = c['hips'][1]
if 'parca' in c:
    l = connected_components(G, False)[1]; W = np.zeros((n, len(SEG))); c['kol'] = [list(k) for k in c['kol']]; c['bacak'] = [list(k) for k in c['bacak']]; dil = lambda m, a, b: Q[m & (y > a) & (y < b)].mean(0)
    for k, nm in c['parca'].items():
        m = l == k; yon = nm[-1]; i = 0 if yon == 'L' else 1; W[m, ix[nm]] = 1; v = m[inv]
        if nm == 'skirt': o = np.array([*[(Q[m & (y > .60)][:, a].min() + Q[m & (y > .60)][:, a].max()) / 2 for a in (0,)], .69, (Q[m & (y > .60)][:, 2].min() + Q[m & (y > .60)][:, 2].max()) / 2]); h = np.array([c['hips'][0], .99, .01]); P[v] = (P[v] - o) * [1.0, 1, 1.0] + h
        if nm[:4] == 'fore':
            t = y[m].max(); a, b = dil(m, t - .16, t - .04), dil(m, t - .30, t - .25); c['kol'][i] = [c['kol'][i][0], c['kol'][i][1], tuple(b)]; c.setdefault('kol2', [0, 0])[i] = (tuple(a), tuple(b)); d = (b - a) / np.linalg.norm(b - a); W[m & ((Q - b) @ d > .0)] = np.eye(len(SEG))[ix['yok']]
        if nm[:3] == 'leg':   # çizme: burnu öne çevrilir
            a, b = dil(m, .50, .62), dil(m, .20, .27); q = Q[m & (y < .12)] - b; r = np.hypot(q[:, 0], q[:, 2]); u = q[r > np.percentile(r, 90)].mean(0); th = np.arctan2(u[0], u[2]); R = np.array([[np.cos(th), 0, -np.sin(th)], [0, 1, 0], [np.sin(th), 0, np.cos(th)]]); don = lambda q: (q - b) @ R.T + b
            P[v] = don(P[v]); N[v] = (N[v].astype(float) @ R.T).round().clip(-127, 127).astype(N.dtype); a = don(a[None])[0]; c['bacak'][i] = [(a[0], 1.0, a[2]), (a[0], .62, a[2]), (b[0], .17, b[2])]; f = np.clip((.22 - y) / .07, 0, 1); W[m, ix['leg' + yon]] = (1 - f)[m]; W[m, ix['foot' + yon]] = f[m]
    c['bacak'] = [[tuple(float(t) for t in q) for q in B] for B in c['bacak']]; c['kol2'] = [[tuple(float(t) for t in q) for q in B] for B in c['kol2']]
    bag = W[:, ix['torso']] > 0; f = np.clip((1.0 - y) / .12, 0, 1); W[bag, 0] = 1 - f[bag]; W[bag, ix['skirt']] = f[bag]   # kemer plakaları etekle oynar
elif 'govde' in c: W = np.zeros((n, len(SEG))); W[:, 0] = 1; W[y < c['hips'][1] - .12] = np.eye(len(SEG))[ix['yok']]
elif ad == 'ejderplaka':   # miğfer, göğüs, kemer, omuzluk, kolluk, dizlik ayrı ayrı: her parça kendi kemiğine
    c['kol'] = ay((.30, 1.47, -.03), (.42, 1.10, -.03)); c['kol2'] = ay((.55, 1.16, -.03), (.68, .86, .05)); P[:, 0] += .19; Q[:, 0] += .19; x = Q[:, 0]; W = np.zeros((n, len(SEG))); l = connected_components(G, False)[1]; say = np.bincount(l); O = np.stack([np.bincount(l, Q[:, i]) / say for i in range(3)], 1)[l]; yk = np.zeros(n)
    for S, s in (('L', 1), ('R', -1)):
        m = (s * O[:, 0] > .2) & (O[:, 1] > .6); g = m & (O[:, 0] * s > .48) & (O[:, 1] < 1.25); W[m & ~g, ix['arm' + S]] = 1; W[g, ix['fore' + S]] = 1; W[g & (O[:, 1] < .80) & (say[l] > 90)] = np.eye(len(SEG))[ix['yok']]
        m = (s * O[:, 0] > 0) & (O[:, 1] < .62); f = np.clip((.19 - y) / .06, 0, 1); W[m, ix['leg' + S]] = (1 - f)[m]; W[m, ix['foot' + S]] = f[m]
    tek = (O[:, 0] > .7) & (O[:, 1] > 1.05); W[tek] = np.eye(len(SEG))[ix['yok']]   # yalnız bir yanda duran yedek parçalar
    m = W.sum(1) == 0; W[m, 0] = 1; W[m & (O[:, 1] > 1.4)] = np.eye(len(SEG))[ix['yok']]; kemer = m & (O[:, 1] < .86); P[kemer[inv], 1] += .13
else:
    def cap(a, b, olc=(1, 1, 1)):
        a, b, o = np.array(a, float), np.array(b, float), np.array(olc); q = Q * o; a, b = a * o, b * o; v = b - a; t = ((q - a) @ v) / (v @ v); return t, np.linalg.norm(q - a - np.clip(t, 0, 1)[:, None] * v, axis=1)
    D = np.full((n, len(SEG)), 9.); D[:, 0] = cap(np.array(c['hips']) + [0, .02, 0], np.array(c['neck']) - [0, .08, 0], (.75, 1, 1))[1] / .135
    for S, K, B in (('L', c['kol'][0], c['bacak'][0]), ('R', c['kol'][1], c['bacak'][1])):
        D[:, ix['arm' + S]] = cap(K[0], K[1])[1] / .085; tf, d = cap(K[1], K[2]); el = np.array(K[2]) + (np.array(K[2]) - K[1]) * .55; D[:, ix['fore' + S]] = np.minimum(d, cap(K[2], el)[1]) / .062
        D[:, ix['up' + S]] = cap(np.array(B[0]) - [0, .05, 0], B[1])[1] / .10; D[:, ix['leg' + S]] = cap(B[1], B[2])[1] / .08
        s = 1 if S == 'L' else -1; mid = c['hips'][0]
        for k in ('up', 'leg'): D[(x - mid) * s < 0, ix[k + S]] += .6 if 'pelerin' not in c else .3
        D[y > hy + .03, ix['up' + S]] = 9
    L = D.argmin(1)
    mid = c['hips'][0]; et = (np.abs(x - mid) < .065) & (y < hy - .04) & (y > .48) & ((L == ix['upL']) | (L == ix['upR']) | (L == 0)) & (np.abs(z - c['hips'][2]) > .07); L[et] = ix['skirt']   # önlük ve arka etek
    kd = np.minimum(D[:, [ix[k] for k in ('armL', 'foreL')]].min(1), D[:, [ix[k] for k in ('armR', 'foreR')]].min(1))
    if 'pelerin' in c: L[(y > .175) & (y < 1.3) & (kd > 1.15) & ((z < c['pelerin'] + c.get('egik', .45) * np.clip(x, 0, 1)) | (np.abs(x) > .265) & (y < .85))] = ix['skirt']   # beden hafif dönük: pelerin düzlemi de eğik
    for _ in range(2):   # tek tük yanlış etiketler komşulara uyar
        O = np.eye(len(SEG))[L]; L = (G @ O + .5 * O).argmax(1)
    W = np.eye(len(SEG))[L]; dg = np.asarray(G.sum(1)).ravel().clip(1)[:, None]
    for _ in range(7): W = .5 * W + .5 * (G @ W) / dg
    for S, B in (('L', c['bacak'][0]), ('R', c['bacak'][1])):   # bilekten aşağısı ayakla döner
        f = np.clip((B[2][1] + .05 - y) / .07, 0, 1); f = f * f * (3 - 2 * f); W[:, ix['foot' + S]] = W[:, ix['leg' + S]] * f; W[:, ix['leg' + S]] *= 1 - f
    def put(m): W[m] = 0; W[m, ix['yok']] = 1
    ky, kr, kz = c['kafa']; put((y > ky) & (np.hypot(x - c['neck'][0], z - kz) < kr)); put((y > c['neck'][1] + .11) | (y > ky) & (np.abs(x - c['neck'][0]) < kr * .8) & (z > kz - .05))
    for S, K in (('L', c['kol'][0]), ('R', c['kol'][1])): put((cap(K[1], K[2])[0] > 1.02) & (L == ix['fore' + S]))
    bad = W[:, ix['yok']] > .4; k = ~(bad[e[:, 0]] | bad[e[:, 1]]); _, l2 = connected_components(coo_matrix((np.ones(k.sum()), (e[k, 0], e[k, 1])), shape=(n, n)), False); put(np.bincount(l2)[l2] < 12)   # kesilen miğferden kalan kırıntılar
W /= W.sum(1, keepdims=True).clip(1e-6); o = M.Out(j, im); ms = o.mesh(P, N, U, T, W[inv]); sg = {}
for S, K, B in () if 'govde' in c else (('L', c['kol'][0], c['bacak'][0]), ('R', c['kol'][1], c['bacak'][1])): sg.update({'arm' + S: K[:2], 'fore' + S: c['kol2'][0 if S == 'L' else 1] if 'kol2' in c else K[1:], 'up' + S: B[:2], 'leg' + S: B[1:]})
o.write(f'client/models/items/zirh_{ad}.glb', [{'mesh': 0, 'name': 'zirh', 'extras': {'wear': {'segs': SEG, 'hips': c['hips'], 'neck': c['neck'], 'seg': {k: [list(q) for q in v] for k, v in sg.items()}, 'half': c['govde'][0] if 'govde' in c else .2, 'depth': c['govde'][1] if 'govde' in c else .2 if 'kol2' in c else .15, 'zc': 0, 'long': c.get('long', 0), 'foot': 0, 'glow': c['glow'], 'tam': 0 if 'kol2' in c or 'govde' in c else 1, 'omuz': c['kol'][0][0][0] - c['kol'][1][0][0]}}}], [ms])
print({k: int((W.argmax(1) == i).sum()) for k, i in ix.items()})
if '--renk' in sys.argv:   # denetim: parçaları renkli nokta olarak çizer
    from PIL import Image
    I = np.zeros((1000, 1100, 3), 'u1'); R = np.array([[200, 200, 200], [255, 80, 80], [255, 180, 60], [80, 120, 255], [60, 220, 255], [80, 220, 80], [200, 255, 80], [255, 255, 0], [200, 80, 255], [255, 120, 220], [255, 0, 160], [0, 160, 120], [60, 60, 60]], 'u1'); lab = W.argmax(1)
    for ox, q, dr in ((275, x, z), (825, z, -x)):
        for i in np.argsort(dr): a, b = int(ox + q[i] * 500), int(980 - y[i] * 500); I[b - 1:b + 2, a - 1:a + 2] = R[lab[i]]
    Image.fromarray(I).save(f'/tmp/h/seg_{ad}.png')
