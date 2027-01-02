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
# 9.416: dokuz zırh. Eklemlerde z yazılmaz (ölçülür); pelerin=(a, b): z < a + b*y olan kumaş
ik = lambda *q: ay(*[(a, b, None) for a, b in q])
C['dikengolge'] = dict(hips=(0, .99, .0), neck=(0, 1.57, -.01), kol=ik((.215, 1.49), (.30, 1.21), (.345, .95)), bacak=ik((.11, .95), (.16, .55), (.20, .14)), kafa=(1.58, .125, .04), glow=.25)   # Thornshadow Knight
C['lanetli'] = dict(hips=(0, .98, .04), neck=(0, 1.50, .01), kol=ik((.215, 1.42), (.36, 1.16), (.455, .97)), bacak=ik((.11, .93), (.155, .55), (.19, .14)), kafa=(1.515, .12, .05), pelerin=(-.09, 0), long=1, glow=.35)   # Corrupted Knight
C['tutulma'] = dict(hips=(0, 1.01, .02), neck=(0, 1.57, -.02), kol=ik((.21, 1.48), (.36, 1.20), (.455, .99)), bacak=ik((.11, .95), (.17, .62), (.20, .13)), kafa=(1.57, .11, .05), glow=.2)   # Eclipse Paladin
C['kizilbosluk'] = dict(hips=(0, .99, .08), neck=(0, 1.58, .0), kol=ik((.21, 1.50), (.315, 1.23), (.355, 1.0)), bacak=([(.11, .95, None), (.20, .55, None), (.30, .14, None)], [(-.11, .95, None), (-.15, .55, None), (-.22, .14, None)]), kafa=(1.60, .115, .05), pelerin=(-.10, .05), sal=(.36, 1.32), long=1, glow=.3)   # Crimson Void Knight
C['ucurum'] = dict(hips=(0, .99, .10), neck=(0, 1.58, .05), kol=ik((.205, 1.47), (.305, 1.21), (.345, 1.03)), bacak=ik((.11, .95), (.155, .58), (.215, .16)), kafa=(1.595, .13, .07), pelerin=(-.17, .13), long=1, glow=.3)   # Abyssal Horned Warlord
C['valkur'] = dict(hips=(0, .97, .03), neck=(0, 1.46, .0), kol=ik((.19, 1.38), (.275, 1.12), (.35, .92)), bacak=ik((.11, .92), (.15, .58), (.22, .14)), kafa=(1.485, .10, .02), pelerin=(-.13, 0), etAlt=.2, long=1, glow=.25)   # Crimson Valkyrie: göğüslü
C['kozmik'] = dict(hips=(0, .88, .10), neck=(0, 1.38, .04), kol=ik((.19, 1.28), (.265, 1.04), (.305, .83)), bacak=ik((.10, .84), (.125, .49), (.165, .13)), kafa=(1.41, .115, .08), pelerin=(-.06, 0), etAlt=.25, long=1, glow=.5)   # Ancient Cosmic Emperor
C['buz'] = dict(hips=(0, .99, .03), neck=(0, 1.56, -.02), kol=ik((.265, 1.46), (.405, 1.18), (.525, .97)), bacak=ik((.13, .93), (.225, .57), (.285, .14)), kafa=(1.57, .12, .03), etAlt=.22, glow=.35)   # Ice Knight
C['ucurumkanat'] = dict(don=18, hips=(-.01, .95, .10), neck=(-.01, 1.37, .04), kol=([(.195, 1.29, .01), (.222, 1.06, .01), (.325, .82, .08)], [(-.22, 1.29, .03), (-.268, 1.06, .055), (-.375, .82, .10)]), bacak=([(.08, .88, .10), (.057, .50, .08), (.036, .14, -.06)], [(-.105, .88, .12), (-.106, .50, .20), (-.087, .14, .17)]),
  kafa=(1.395, .165, .05), pelerin=(-.02, 0), elR=.105, long=1, glow=.45)   # Eclipsara: göğüslü, sırtı kanatlı; beden 18 derece dönük duruyor, düzeltilir
C['isis'] = dict(hips=(0, 1.24, .03), neck=(0, 1.80, .0), kol=ik((.215, 1.74), (.32, 1.46)), kol2=ik((.365, 1.42), (.465, 1.10)), bacak=ik((.13, 1.15), (.16, .63), (.165, .13)), yari=(.175, .125), long=1, glow=.3, etek=1.30, yapis=.9, bel=(1.385, .12, .55), onEtek=.06)   # Isis Guardian: göğüslü, kanat omuzluklu; kolluk ve çizmeler ayrı parça
ad = sys.argv[1]; c = C[ad]; src = sys.argv[2] if len(sys.argv) > 2 else f'client/models/items/zirh_{ad}.glb'
j, im, P, N, U, T = M.read(src); P = P.astype(float); N = N.copy()
if 'don' in c: th = np.radians(c['don']); R_ = np.array([[np.cos(th), 0, -np.sin(th)], [0, 1, 0], [np.sin(th), 0, np.cos(th)]]); XO = P.copy(); P = P @ R_.T; N = (N.astype(float) @ R_.T).round().clip(-127, 127).astype('i1')
Q, inv = np.unique(P, axis=0, return_inverse=True); inv = inv.ravel(); w = inv[T]; e = np.concatenate([w[:, :2], w[:, 1:], w[:, [2, 0]]]); n = len(Q); G = coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(n, n)).tocsr(); G.data[:] = 1
pel = lambda Y: (lambda p: p[0] + p[1] * Y if isinstance(p, tuple) else p)(c.get('pelerin', -9))
def olc(q):   # eklemin derinliği: o noktadaki kabuğun ön-arka ortası
    if q[2] is not None: return q
    m = (np.abs(Q[:, 0] - q[0]) < .06) & (np.abs(Q[:, 1] - q[1]) < .05) & (Q[:, 2] > pel(Q[:, 1])); return (q[0], q[1], round(float(np.percentile(Q[m, 2], [6, 94]).mean()), 3))
for k_ in ('kol', 'kol2', 'bacak'):
    if k_ in c: c[k_] = tuple([olc(q) for q in K_] for K_ in c[k_])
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
elif ad == 'isis':
    l = connected_components(G, False)[1]; say = np.bincount(l); O = np.stack([np.bincount(l, Q[:, i]) / say for i in range(3)], 1)[l]; W = np.zeros((n, len(SEG))); W[:, 0] = 1
    f = np.clip((c['etek'] - y) / .07, 0, 1); W[:, 0] = 1 - f; W[:, ix['skirt']] = f
    for S, s in (('L', 1), ('R', -1)):
        a = np.clip((s * x - .165 - .25 * np.clip(y - 1.80, 0, 1)) / .03, 0, 1) * (y > 1.44); W[:, 0] *= 1 - a; W[:, ix['arm' + S]] = a
        m = (s * O[:, 0] > .25); W[m] = np.eye(len(SEG))[ix['fore' + S]]; m = (s * O[:, 0] > .05) & (O[:, 1] < .6); f = np.clip((.20 - y) / .07, 0, 1); W[m] = 0; W[m, ix['leg' + S]] = (1 - f)[m]; W[m, ix['foot' + S]] = f[m]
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
    mid = c['hips'][0]; et = (np.abs(x - mid) < .065) & (y < hy - .04) & (y > .48) & ((L == ix['upL']) | (L == ix['upR']) | (L == 0)) & (np.abs(z - c['hips'][2]) > .07); L[et] = ix['skirt']
    if 'etAlt' in c: L[(np.abs(x - mid) < .05) & (y <= .50) & (y > c['etAlt'])] = ix['skirt']   # dize inen önlük ve kuyruk ucu bacağa yapışmaz
    # önlük ve arka etek
    kd = np.minimum(D[:, [ix[k] for k in ('armL', 'foreL')]].min(1), D[:, [ix[k] for k in ('armR', 'foreR')]].min(1))
    if 'pelerin' in c: ba = np.minimum(D[:, [ix[k] for k in ('legL', 'upL')]].min(1), D[:, [ix[k] for k in ('legR', 'upR')]].min(1)); L[((y > .175) | (ba > 2.2) & (z < pel(y) - .02)) & (y < 1.3) & (kd > 1.15) & ((z < pel(y) + (0 if isinstance(c['pelerin'], tuple) else c.get('egik', .45)) * np.clip(x, 0, 1)) | (np.abs(x) > .265) & (y < .85))] = ix['skirt']   # beden hafif dönük: pelerin düzlemi de eğik
    if c['kol'][0][0][2] is not None and 'egik' not in c and ad not in ('altin_paladin', 'yildiz', 'auric', 'agir_plaka'):
        for S, K in (('L', c['kol'][0]), ('R', c['kol'][1])): u = np.array(K[2]); L[(cap(u, u + (u - K[1]) * 1.0)[1] < c.get('elR', .15)) & (y < K[2][1]) & (np.abs(x) > abs(K[2][0]) - .10) & (z > max(pel(.9), -.06) + .02)] = ix['fore' + S]   # el ve parmaklar eteğe kalmasın, elle birlikte atılır
    if ad == 'kozmik':   # pelerinin yanı kola değecek kadar yakın: kesitlerden ölçülen düzlemle ayrılır
        X = np.abs(x); es = -.2 + .65 * X + .035 * np.clip((1.05 - y) / .1, 0, 1); pm = (y > .15) & (y < 1.17) & (X > .14) & ((z < es) | (X > .375) & (y < .92)); kol_ = (X > .245) & (y > .68) & (y < 1.17) & ~pm & (L == ix['skirt']); L[kol_] = np.where(x > 0, ix['foreL'], ix['foreR'])[kol_]; L[pm] = ix['skirt']; ic = (X < np.interp(y, [.98, 1.06], [.245, .19])) & (y < 1.12) & np.isin(L, [ix[k] for k in ('armL', 'foreL', 'armR', 'foreR')]); L[ic] = np.where(y > .86, 0, np.where(x > 0, ix['upL'], ix['upR']))[ic]   # kalça plakası kola yapışmasın
    if 'sal' in c: L[(x > c['sal'][0]) & (y > c['sal'][1])] = 0   # uçuşan atkı kolla dönmez
    kn = np.zeros(n, bool)
    if ad == 'ucurumkanat':   # dört kanat gövdeye bağlı, saç telleri etek değil (kesitler dönmeden önceki eksende)
        xo, zo = np.zeros(n), np.zeros(n); xo[inv], zo[inv] = XO[:, 0], XO[:, 2]
        kn = (xo > .10) & (y > .98) & ((zo < -.105 - .15 * (xo - .1)) & (y < 1.48) | (xo > .33) & (y < 1.5)) | (xo < -.10) & (y > 1.06) & ((xo < -.315) & (y < 1.5) | (y > 1.25) & (y < 1.46) & (zo < -.005) & (xo < -.16) | (y <= 1.25) & (zo < .04) & (xo < -.2)) | (np.abs(xo) > np.interp(y, [1.45, 1.5, 1.6, 1.7, 1.75], [.25, .262, .298, .36, .42])) & (y > 1.33); L[(y > .93) & (L == ix['skirt'])] = 0; L[kn] = 0
        ic = np.isin(L, [ix[k] for k in ('armL', 'foreL', 'armR', 'foreR')]) & (y < 1.02) & np.where(x > 0, x < np.interp(y, [.82, .92, 1.0], [.25, .205, .19]), -x < np.interp(y, [.82, .92, 1.0], [.295, .245, .20])); L[ic] = np.where(y > .88, 0, ix['skirt'])[ic]   # kalça plakası ve etek kola yapışmasın
    for _ in range(2):   # tek tük yanlış etiketler komşulara uyar
        O = np.eye(len(SEG))[L]; L = (G @ O + .5 * O).argmax(1)
    if ad == 'kozmik':   # kolla gövdeyi/pelerini birbirine bağlayan üçgenler atılır
        kk = np.isin(L, [ix[k] for k in ('foreL', 'foreR')]) | np.isin(L, [ix[k] for k in ('armL', 'armR')]) & (y < 1.16); mt = kk[w]; at_ = mt.any(1) & ~mt.all(1) & (y[w].max(1) < 1.14); print('ayrılan üçgen', at_.sum()); T = T[~at_]; w = inv[T]; e = np.concatenate([w[:, :2], w[:, 1:], w[:, [2, 0]]]); G = coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(n, n)).tocsr(); G.data[:] = 1
    if kn.any():   # kanadı ve eteği kola bağlayan üçgenler atılır
        L[kn] = 0; kk = np.isin(L, [ix[k] for k in ('foreL', 'foreR', 'armL', 'armR')]); ot = kn | np.isin(L, [ix[k] for k in ('skirt', 'upL', 'upR')]); at_ = kk[w].any(1) & ot[w].any(1); print('ayrılan üçgen', at_.sum()); T = T[~at_]; w = inv[T]; e = np.concatenate([w[:, :2], w[:, 1:], w[:, [2, 0]]]); G = coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(n, n)).tocsr(); G.data[:] = 1
    W = np.eye(len(SEG))[L]; dg = np.asarray(G.sum(1)).ravel().clip(1)[:, None]
    for _ in range(7): W = .5 * W + .5 * (G @ W) / dg
    for S, B in (('L', c['bacak'][0]), ('R', c['bacak'][1])):   # bilekten aşağısı ayakla döner
        f = np.clip((B[2][1] + .05 - y) / .07, 0, 1); f = f * f * (3 - 2 * f); W[:, ix['foot' + S]] = W[:, ix['leg' + S]] * f; W[:, ix['leg' + S]] *= 1 - f
    def put(m): m = m & ~kn; W[m] = 0; W[m, ix['yok']] = 1
    if kn.any(): put((y > 1.32) & (np.abs(x - c['neck'][0]) < .07) & (z > .13))   # çene
    ky, kr, kz = c['kafa']; put((y > ky) & (np.hypot(x - c['neck'][0], z - kz) < kr)); put((y > c['neck'][1] + .11) | (y > ky) & (np.abs(x - c['neck'][0]) < kr * .8) & (z > kz - .05))
    for S, K in (('L', c['kol'][0]), ('R', c['kol'][1])): put((cap(K[1], K[2])[0] > 1.02) & (L == ix['fore' + S]))
    bad = W[:, ix['yok']] > .4; k = ~(bad[e[:, 0]] | bad[e[:, 1]]); _, l2 = connected_components(coo_matrix((np.ones(k.sum()), (e[k, 0], e[k, 1])), shape=(n, n)), False); kn &= np.bincount(l2)[l2] >= 150; put(np.bincount(l2)[l2] < (80 if len(T) > 40000 and 'pelerin' in c and isinstance(c['pelerin'], tuple) else 12))   # kesilen miğferden kalan kırıntılar
if ad == 'ucurumkanat':   # eteğin üstü kemerle, altı bacakla gider: kemer hizasında katlanmaz
    for k_ in ('skirt', 'upL', 'upR'): q_ = W[:, ix[k_]] * np.clip((y - .66) / .24, 0, 1) * (1 if k_ == 'skirt' else .8); W[:, ix[k_]] -= q_; W[:, 0] += q_
if 'bel' in c: v = 1 + c['bel'][2] * np.exp(-((P[:, 1] - c['bel'][0]) / c['bel'][1]) ** 2) * W[:, 0][inv].clip(0, 1); P[:, 0] *= 1 + (v - 1) * .6; P[:, 2] = c['hips'][2] + (P[:, 2] - c['hips'][2]) * v   # dar bel iç giysinin içinde kalmasın
if 'onEtek' in c: P[:, 2] += c['onEtek'] * np.clip((c['hips'][1] - P[:, 1]) / .2, 0, 1) * np.clip((P[:, 2] - .02) / .07, 0, 1) * W[:, ix['skirt']][inv]   # eteğin önü uyluğun önünde kalsın
W /= W.sum(1, keepdims=True).clip(1e-6); o = M.Out(j, im); ms = o.mesh(P, N, U, T, W[inv]); sg = {}
for S, K, B in () if 'govde' in c else (('L', c['kol'][0], c['bacak'][0]), ('R', c['kol'][1], c['bacak'][1])): sg.update({'arm' + S: K[:2], 'fore' + S: c['kol2'][0 if S == 'L' else 1] if 'kol2' in c else K[1:], 'up' + S: B[:2], 'leg' + S: B[1:]})
o.write(f'client/models/items/zirh_{ad}.glb', [{'mesh': 0, 'name': 'zirh', 'extras': {'wear': {'segs': SEG, 'hips': c['hips'], 'neck': c['neck'], 'seg': {k: [list(q) for q in v] for k, v in sg.items()}, 'half': c['yari'][0] if 'yari' in c else c['govde'][0] if 'govde' in c else .2, 'depth': c['yari'][1] if 'yari' in c else c['govde'][1] if 'govde' in c else .2 if 'kol2' in c else .15, 'zc': 0, 'long': c.get('long', 0), 'foot': 0, 'glow': c['glow'], **({'yapis': c['yapis']} if 'yapis' in c else {}), 'tam': 0 if 'kol2' in c or 'govde' in c else 1, 'omuz': c['kol'][0][0][0] - c['kol'][1][0][0]}}}], [ms])
print({k: int((W.argmax(1) == i).sum()) for k, i in ix.items()})
if '--renk' in sys.argv:   # denetim: parçaları renkli nokta olarak çizer
    from PIL import Image
    I = np.zeros((1000, 1100, 3), 'u1'); R = np.array([[200, 200, 200], [255, 80, 80], [255, 180, 60], [80, 120, 255], [60, 220, 255], [80, 220, 80], [200, 255, 80], [255, 255, 0], [200, 80, 255], [255, 120, 220], [255, 0, 160], [0, 160, 120], [60, 60, 60]], 'u1'); lab = W.argmax(1)
    for ox, q, dr in ((275, x, z), (825, z, -x)):
        for i in np.argsort(dr): a, b = int(ox + q[i] * 500), int(980 - y[i] * 500); I[b - 1:b + 2, a - 1:a + 2] = R[lab[i]]
    Image.fromarray(I).save(f'/tmp/h/seg_{ad}.png')
