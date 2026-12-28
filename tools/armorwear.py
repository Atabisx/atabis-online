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
     'nobetci': dict(hips=(0, .78, 0), neck=(0, 1.48, -.02), arm=[(.25, 1.38, -.04), (.52, 1.10, -.04)], fore=[(.52, 1.10, -.04), (.86, .82, 0)], half=.235, depth=.20, zc=.02, armX=.26, skirtY=.78, hand=1.2, glow=.28)}
j, im, P, N, U, T, *_ = M.read(sys.argv[1]); P = P.astype(float); c = C[sys.argv[3]]; ix = {k: i for i, k in enumerate(SEG)}; ss = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
up, inv = np.unique(P, axis=0, return_inverse=True); inv = inv.ravel(); w = inv[T]; e = np.concatenate([w[:, :2], w[:, 1:], w[:, [2, 0]]]); G = coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(len(up),) * 2).tocsr(); G.data[:] = 1; _, lab = connected_components(G, False)
Q = up; x, y, z = Q.T; W = np.zeros((len(Q), len(SEG))); W[:, 0] = 1; H = c['neck'][1] - c['hips'][1]
def seg(a, b): a, b = np.array(a, float), np.array(b, float); q = np.stack([np.abs(x), y, z], 1); v = b - a; t = ((q - a) @ v) / (v @ v); return t, np.linalg.norm(q - a - np.clip(t, 0, 1)[:, None] * v, axis=1)
def put(m, k): W[m] = 0; W[m, ix[k]] = 1
for S, sg in (('L', x > 0), ('R', x <= 0)):
    if 'parts' in c: break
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
        f = 1 if 'fore' not in c else ss(a_t, .85, 1.15); a = ss(np.abs(x), c['armX'] - .035 * H, c['armX'] + .035 * H) * (y > c['hips'][1] - (.1 if 'fore' in c else -.05) * H) * sg
        if sys.argv[3] == 'nobetci': a = np.where((np.minimum(a_d, seg(*c['fore'])[1]) < .15) & (np.abs(x) > .19), ss(a_t, -.12, .16), 0) * ((y > c['hips'][1]) | (np.abs(x) > .56)) * sg
        if sys.argv[3] == 'azur': a = a * (1 - ss(y, 1.655, 1.68) * (np.abs(x) < .40))   # alevli omuzluk gövdeyle durur, kolla yana yatmaz
        W[:, 0] *= 1 - a; W[:, ix['arm' + S]] = a * (1 - f if 'fore' in c else 1); W[:, ix['fore' + S]] = a * f if 'fore' in c else 0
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
    if 'legR' in c:   # bol eteğin içindeki bacak zırhı
        for S, s in (('L', 1), ('R', -1)): t, d = seg(c['leg'][0], c['leg'][2]); m = (s * x > 0) & (d < c['legR'] + .0) & (y < c['legTop']) | (s * x > 0) & (y < .10) & (d < .2); legs |= m; kn = ss(-y, -.66, -.54); W[m] = 0; W[m, ix['up' + S]] = 1 - kn[m]; W[m, ix['leg' + S]] = kn[m]
    m = (y < c['skirtY'] + .04 * H) & ~legs & (W[:, 0] > .5); f = ss(-y, -c['skirtY'] - .04 * H, -c['skirtY'] + .04 * H); W[m, ix['skirt']] = f[m]; W[m, 0] = 1 - f[m]
if 'leg' in c:   # bilekten aşağısı ayakla döner
    for S in 'LR': f = ss(-y, -c['leg'][2][1] - .03 * H, -c['leg'][2][1] + .02 * H); W[:, ix['foot' + S]] = W[:, ix['leg' + S]] * f; W[:, ix['leg' + S]] *= 1 - f
if 'parts' not in c and not c.get('exploded'):
    dg = np.asarray(G.sum(1)).ravel().clip(1); hard = W[:, ix['yok']] > 0
    for _ in range(3): W2 = .5 * W + .5 * (G @ W) / dg[:, None]; W2[:, ix['yok']] = 0; W = np.where(hard[:, None], W, W2 / W2.sum(1, keepdims=True).clip(1e-6))
W /= W.sum(1, keepdims=True).clip(1e-6); o = M.Out(j, im); ms = o.mesh(P, N, U, T, W[inv]); mir = lambda q: [-q[0], q[1], q[2]]; sg = {}
for S in 'LR':
    f = (lambda q: list(q)) if S == 'L' else mir
    for k, q in (('arm', c.get('arm')), ('fore', c.get('fore')), ('up', c['leg'][:2] if 'leg' in c else None), ('leg', c['leg'][1:] if 'leg' in c else None)):
        if q: sg[k + S] = [f(q[0]), f(q[1])]
o.write(sys.argv[2], [{'mesh': 0, 'name': 'zirh', 'extras': {'wear': {'segs': SEG, 'hips': c['hips'], 'neck': c['neck'], 'seg': sg, 'half': c['half'], 'depth': c['depth'], 'zc': c['zc'], 'long': c.get('long', 0), 'foot': 0, 'glow': c['glow']}}}], [ms])
print({k: int((W.argmax(1) == i).sum()) for k, i in ix.items()})
