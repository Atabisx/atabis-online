# İskeletsiz, elinde kılıçla duran tek parça Meshy insansısına iskelet kurar ve oyundaki başka bir savaş lordunun (mixamo kemikli) hareketlerini aktarır.
# Her kemik için: hedefteki duruş yönü kaynağın duruş yönüne döndürülür (A), üstüne kaynağın hareket farkı (D) biner. Kılıç kendi kemiğinde durur, kaynak kılıcın yönünü izler.
# Kullanım: python3 tools/klipaktar.py ara.glb(meshypet çıktısı) cikti.glb [--renk /tmp/seg.png]
import sys, os, json, io, struct; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, meshyout as M
from PIL import Image
from scipy.sparse import coo_matrix, diags
from scipy.sparse.csgraph import connected_components
src, dst = sys.argv[1:3]; KAY = 'client/models/mobs/gece_lord.glb'; v3 = lambda *q: np.array(q, float); nrm = lambda a: a / np.linalg.norm(a)
# Frostbound Warlord eklemleri (model metresi, boy 1,9; sol +x, yüz +z). z yazılmayan (None) ölçülür
J = dict(Hips=(.06, .93, None), Spine=(.06, 1.00, None), Spine1=(.06, 1.09, None), Spine2=(.065, 1.19, None), Neck=(.07, 1.41, None), Head=(.07, 1.48, None),
         LeftShoulder=(.17, 1.35, None), LeftArm=(.31, 1.32, None), LeftForeArm=(.415, 1.06, None), LeftHand=(.435, .82, None),
         RightShoulder=(-.03, 1.35, None), RightArm=(-.17, 1.32, None), RightForeArm=(-.235, 1.06, None), RightHand=(-.262, .93, None),
         LeftUpLeg=(.17, .86, None), LeftLeg=(.365, .47, None), LeftFoot=(.415, .11, None), LeftToeBase=(.42, .03, None), RightUpLeg=(-.05, .86, None), RightLeg=(-.28, .46, None), RightFoot=(-.27, .11, None), RightToeBase=(-.43, .03, None))
EB = dict(Hips=None, Spine='Hips', Spine1='Spine', Spine2='Spine1', Neck='Spine2', Head='Neck', LeftShoulder='Spine2', LeftArm='LeftShoulder', LeftForeArm='LeftArm', LeftHand='LeftForeArm', RightShoulder='Spine2', RightArm='RightShoulder', RightForeArm='RightArm', RightHand='RightForeArm', Kilic='RightHand',
          LeftUpLeg='Hips', LeftLeg='LeftUpLeg', LeftFoot='LeftLeg', LeftToeBase='LeftFoot', RightUpLeg='Hips', RightLeg='RightUpLeg', RightFoot='RightLeg', RightToeBase='RightFoot', Etek='Hips')
SAP, UC = v3(-.41, .94, .07), v3(.31, .17, .385)                   # kılıç: topuz, uç (ilk tahmin)
K_SAP, K_UC, K_YUZ = v3(-.50, 1.40, .085), v3(-.315, 0, .045), v3(0, 0, 1)   # kaynaktaki kılıç (bossmeshy.py 'gece')
j, im, P, N, U, T = M.read(src); P = P.astype(float); N = N.copy()
Q, inv = np.unique(P, axis=0, return_inverse=True); inv = inv.ravel(); n = len(Q); x, y, z = Q.T; w = inv[T]
# renk: buz kılıç açık renkli
g = np.asarray(Image.open(io.BytesIO(im[0][1])).convert('RGB'), float); uv = np.zeros((n, 2)); uv[inv] = U / 65535; C = g[(uv[:, 1] * (g.shape[0] - 1)).astype(int), (uv[:, 0] * (g.shape[1] - 1)).astype(int)]
buz = (C[:, 2] > 150) & (C[:, 1] > 130) & (C[:, 2] > C[:, 0] * 1.12)
def eksen(a, b, q=None): u = b - a; q = Q if q is None else q; t = (q - a) @ u / (u @ u); return t, np.linalg.norm(q - a - t[:, None] * u, axis=1)
for r in (.10, .07, .05):
    t, d = eksen(SAP, UC); m = (d < r) & buz & (t > .42) & (t < 1.06); c = Q[m].mean(0); s_ = np.linalg.svd(Q[m] - c, full_matrices=False)[2]; u = s_[0] * np.sign(s_[0] @ (UC - SAP)); t2 = (Q[m] - c) @ u; YUZ = s_[2]
    UC = c + u * t2.max(); SAP = c + u * ((SAP - c) @ u); print('kılıç', int(m.sum()), SAP.round(3), UC.round(3), 'yüz', YUZ.round(2))
t, d = eksen(SAP, UC)
for k, q in J.items():
    if q[2] is None:
        r = .05 if 'Spine' not in k and k not in ('Hips', 'Neck') else .07; m = (np.abs(x - q[0]) < r) & (np.abs(y - q[1]) < .04) & ~((d < .07) & (t > .25)); J[k] = (q[0], q[1], round(float(np.percentile(Q[m, 2], [8, 92]).mean()), 3))
J = {k: np.array(q) for k, q in J.items()}
J['LeftUpLeg'][2] = .5 * (J['Hips'][2] + J['LeftLeg'][2]); J['RightUpLeg'][2] = .5 * (J['Hips'][2] + J['RightLeg'][2])
for S in ('Left', 'Right'):
    m = (y < .05) & (np.abs(x - J[S + 'Foot'][0]) < .25) & ((x > .06) == (S == 'Left')); q = Q[m] - J[S + 'Foot']; r = np.hypot(q[:, 0], q[:, 2]); f = q[r > np.percentile(r, 92)].mean(0); J[S + 'ToeBase'] = J[S + 'Foot'] + v3(f[0] * .6, 0, f[2] * .6); J[S + 'ToeBase'][1] = .03
J['Kilic'] = SAP + (UC - SAP) * .05; J['Etek'] = J['Hips'] + v3(0, .02, -.1)
print({k: q.round(2).tolist() for k, q in J.items()})
NM = [k for k in EB]; ix = {k: i for i, k in enumerate(NM)}
# ---- parçalama: kemik kapsülüne en yakın
ELS = J['LeftHand'] + (J['LeftHand'] - J['LeftForeArm']) * .55; ERS = J['RightHand'] + (J['RightHand'] - J['RightForeArm']) * .35
cap = {'Hips': (J['Hips'] - v3(.07, .05, 0), J['Hips'] + v3(.07, -.05, 0), .15), 'Spine': (J['Spine'], J['Spine1'], .15), 'Spine1': (J['Spine1'], J['Spine2'], .16), 'Spine2': (J['Spine2'] + v3(0, .03, 0), J['Neck'] - v3(0, .06, 0), .18), 'Neck': (J['Neck'], J['Head'], .09), 'Head': (J['Head'] + v3(0, .03, .0), J['Head'] + v3(0, .12, .0), .11),
       'LeftArm': (J['LeftArm'], J['LeftForeArm'], .10), 'LeftForeArm': (J['LeftForeArm'], J['LeftHand'], .085), 'LeftHand': (J['LeftHand'], ELS, .07), 'RightArm': (J['RightArm'], J['RightForeArm'], .10), 'RightForeArm': (J['RightForeArm'], J['RightHand'], .085), 'RightHand': (J['RightHand'] - v3(0, .04, 0), J['Kilic'], .075)}
for S in ('Left', 'Right'): cap[S + 'UpLeg'] = (J[S + 'UpLeg'], J[S + 'Leg'], .105); cap[S + 'Leg'] = (J[S + 'Leg'], J[S + 'Foot'], .085); cap[S + 'Foot'] = (J[S + 'Foot'], .5 * (J[S + 'Foot'] + J[S + 'ToeBase']), .06); cap[S + 'ToeBase'] = (J[S + 'ToeBase'], J[S + 'ToeBase'] + .6 * (J[S + 'ToeBase'] - J[S + 'Foot']) * v3(1, 0, 1), .05)
def uz(a, b): u = b - a; s = np.clip((Q - a) @ u / max(u @ u, 1e-9), 0, 1); return np.linalg.norm(Q - a - s[:, None] * u, axis=1)
D = np.full((n, len(NM)), 9.)
for k, (a, b, r) in cap.items(): D[:, ix[k]] = uz(a, b) / r
kol = [ix[k] for k in NM if 'Arm' in k or 'Hand' in k]; bac = [ix[k] for k in NM if 'Leg' in k or 'Foot' in k or 'Toe' in k]
D[np.ix_(y > .95, bac)] = 9; D[np.ix_(y < .60, kol)] = 9; D[np.ix_(y < .80, [ix['Hips'], ix['Spine'], ix['Spine1']])] += 1.0
D[np.ix_(x > .06, [ix[k] for k in NM if k.startswith('Right')])] = 9; D[np.ix_(x < .06, [ix[k] for k in NM if k.startswith('Left')])] = 9
D[y > 1.62] = 9; D[y > 1.62, ix['Head']] = 0   # boynuzlar başla
sac = (y > 1.45) & ((np.abs(x - .07) > .12) & (y > 1.49) | (y > 1.52)); D[sac] = 9; D[sac, ix['Head']] = 0
L = D.argmin(1); ba = D[:, bac].min(1)
et = (y < .93) & (y > .13) & (ba > 1.22) & ~np.isin(L, kol); L[et] = ix['Etek']
m = (y < .86) & (L == ix['Hips']); L[m] = ix['Etek']
# kılıç: kabzayı tutan el dışında kalan buz renkli eksen çevresi
kl = ((d < .042) | (d < .085) & buz) & (t > .30) & (t < 1.05) | (d < .15) & buz & (t > .12) & (t < .38) | (d < .05) & (t > .12) & (t < .38) | (t < -.02) & (d < .07) & (x < -.30) & (y < 1.0) & buz | (x < -.345) & (y > .86) & (y < 1.0) & (d < .09); L[kl] = ix['Kilic']
e = np.concatenate([w[:, :2], w[:, 1:], w[:, [2, 0]]]); G = coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(n, n)).tocsr(); G.data[:] = 1
for _ in range(2):   # küçük adalar komşusuna katılır
    s = L[e[:, 0]] == L[e[:, 1]]; l = connected_components(coo_matrix((np.ones(s.sum()), (e[s, 0], e[s, 1])), shape=(n, n)), False)[1]; kc = np.bincount(l)[l] < 60; O = np.stack([G @ (L == i) for i in range(len(NM))], 1); O[np.arange(n), L] = 0; c_ = kc & (O.sum(1) > 0); L[c_] = O.argmax(1)[c_]
# kopması gereken köprüler: kılıç-gövde, kol-etek/bacak
grp = np.zeros(n, int); grp[L == ix['Kilic']] = 1; grp[np.isin(L, [ix[k] for k in ('LeftForeArm', 'LeftHand', 'RightForeArm', 'RightHand')])] = 2; grp[np.isin(L, bac + [ix['Etek'], ix['Hips'], ix['Spine']])] = 3
gt = grp[w]; kes = ((gt == 1).any(1) & (gt != 1).any(1) & ~((gt == 2).any(1) & ~(gt == 3).any(1) & (t[w].max(1) < .36))) | ((gt == 2).any(1) & (gt == 3).any(1)); print('kesilen köprü', int(kes.sum())); T = T[~kes]; w = inv[T]
e = np.concatenate([w[:, :2], w[:, 1:], w[:, [2, 0]]]); G = coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(n, n)).tocsr(); G.data[:] = 1
W = np.eye(len(NM))[L]; dg = np.asarray(G.sum(1)).ravel().clip(1); A_ = diags(1 / dg) @ G; sert = (L == ix['Kilic'])
for _ in range(9): W = .4 * W + .6 * (A_ @ W); W[sert] = np.eye(len(NM))[ix['Kilic']]
W[~sert, ix['Kilic']] = 0
# etek: kalçayla gider, alt ucu bacakları biraz izler
f = np.clip((.90 - y) / .6, 0, 1) * .38 * W[:, ix['Etek']]; yan = np.clip((x - .06) / .30 + .5, 0, 1); W[:, ix['Etek']] -= f; W[:, ix['LeftUpLeg']] += f * yan; W[:, ix['RightUpLeg']] += f * (1 - yan); W /= W.sum(1, keepdims=True).clip(1e-6)
if '--renk' in sys.argv:
    I = np.full((1000, 1500, 3), 255, 'u1'); R = np.random.RandomState(5).randint(30, 235, (len(NM), 3)).astype('u1')
    for ox, q, dr in ((330, x, z), (850, z, -x), (1230, -x, -z)):
        for i in np.argsort(dr): a, b = int(ox + q[i] * 500), int(980 - y[i] * 500); I[b - 1:b + 2, max(a - 1, 0):a + 2] = R[L[i]]
    Image.fromarray(I).save(sys.argv[sys.argv.index('--renk') + 1])
# ---- kaynak iskelet ve klipler
b = open(KAY, 'rb').read(); nj = struct.unpack('<I', b[12:16])[0]; S = json.loads(b[20:20 + nj]); o0 = 28 + nj
def acc(i):
    a = S['accessors'][i]; v = S['bufferViews'][a['bufferView']]; dt = {5126: '<f4', 5122: '<i2'}[a['componentType']]; c = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]; q = np.frombuffer(b, dt, a['count'] * c, o0 + v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, c).astype(float); return q / 32767 if dt == '<i2' else q
def mat(q): q = q / np.linalg.norm(q, axis=-1, keepdims=True); X, Y, Z, W_ = np.moveaxis(q, -1, 0); return np.stack([np.stack([1 - 2 * (Y * Y + Z * Z), 2 * (X * Y - Z * W_), 2 * (X * Z + Y * W_)], -1), np.stack([2 * (X * Y + Z * W_), 1 - 2 * (X * X + Z * Z), 2 * (Y * Z - X * W_)], -1), np.stack([2 * (X * Z - Y * W_), 2 * (Y * Z + X * W_), 1 - 2 * (X * X + Y * Y)], -1)], -2)
from scipy.spatial.transform import Rotation as Ro
par = {c: i for i, q in enumerate(S['nodes']) for c in q.get('children', [])}; IB = acc(S['skins'][0]['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1); ad = lambda i: S['nodes'][i].get('name', '').replace('mixamorig:', '')
B0 = {ad(q): np.linalg.inv(m) for q, m in zip(S['skins'][0]['joints'], IB)}; nd = {ad(i): i for i in range(len(S['nodes']))}; sj = {k: B0[k][:3, 3] for k in B0}
def frame(a, b): a = nrm(a); b = nrm(b - a * (a @ b)); return np.stack([a, b, np.cross(a, b)], 1)
def hiza(k):   # hedef duruş -> kaynak duruş
    t_, s_ = J, sj; yon = {'Spine': 'Spine1', 'Spine1': 'Spine2', 'Spine2': 'Neck', 'Neck': 'Head', 'LeftShoulder': 'LeftArm', 'LeftArm': 'LeftForeArm', 'LeftForeArm': 'LeftHand', 'RightShoulder': 'RightArm', 'RightArm': 'RightForeArm', 'RightForeArm': 'RightHand', 'LeftUpLeg': 'LeftLeg', 'LeftLeg': 'LeftFoot', 'RightUpLeg': 'RightLeg', 'RightLeg': 'RightFoot'}
    if k in ('Hips', 'Etek'): f = lambda q: frame(v3(0, 1, 0), q['LeftUpLeg'] - q['RightUpLeg']); return f(s_) @ f(t_).T
    if k in ('Spine', 'Spine1', 'Spine2'): f = lambda q: frame(q['Neck'] - q['Hips'], q['LeftArm'] - q['RightArm']); return f(s_) @ f(t_).T
    if k in ('Neck', 'Head'): return np.eye(3)
    if k == 'Kilic': return frame(K_UC - K_SAP, K_YUZ) @ frame(UC - SAP, YUZ * (np.sign(YUZ[2]) or 1)).T
    if 'Foot' in k or 'Toe' in k: p = k.replace('ToeBase', '').replace('Foot', ''); f = lambda q: frame((q[p + 'ToeBase'] - q[p + 'Foot']) * v3(1, 0, 1), v3(0, 1, 0)); return f(s_) @ f(t_).T
    if 'Leg' in k: p = k.replace('UpLeg', '').replace('Leg', ''); f = lambda q: frame(q[yon[k]] - q[k], (q[p + 'ToeBase'] - q[p + 'Foot']) * v3(1, 0, 1)); return f(s_) @ f(t_).T
    k = k.replace('Hand', 'ForeArm'); return Ro.align_vectors((s_[yon[k]] - s_[k])[None], (t_[yon[k]] - t_[k])[None])[0].as_matrix()
A = {k: hiza(k) for k in NM}; out = M.Out(j, im); ms = out.mesh(P, N, U, T, W[inv]); nodes, skins = out.skin([('mixamorig:' + k if k not in ('Kilic', 'Etek') else k, ('mixamorig:' + EB[k]) if EB[k] else None, J[k]) for k in NM]); an = []
bacT = np.linalg.norm(J['LeftUpLeg'] - J['LeftLeg']) + np.linalg.norm(J['LeftLeg'] - J['LeftFoot']); bacS = np.linalg.norm(sj['LeftUpLeg'] - sj['LeftLeg']) + np.linalg.norm(sj['LeftLeg'] - sj['LeftFoot']); olc = bacT / bacS; print('bacak oranı', round(olc, 3)); yer = None
for kl_ in sorted(S['animations'], key=lambda a: a['name'] != 'Idle'):
    TR = {}; son = max(S['accessors'][s['input']]['max'][0] for s in kl_['samplers']); nf = int(round(son * 30)) + 1; tt = np.arange(nf) / 30
    for c in kl_['channels']:
        s = kl_['samplers'][c['sampler']]; ti, v = acc(s['input']).ravel(), acc(s['output'])
        if c['target']['path'] == 'rotation': v = v.copy(); [v.__setitem__(i, -v[i]) for i in range(1, len(v)) if v[i] @ v[i - 1] < 0]
        TR[c['target']['node'], c['target']['path']] = np.stack([np.interp(tt, ti, v[:, i]) for i in range(v.shape[1])], 1)
    WR, WP = {}, {}
    def dunya(i):
        if i in WR: return WR[i], WP[i]
        q = S['nodes'][i]; r = mat(TR[i, 'rotation']) if (i, 'rotation') in TR else np.broadcast_to(mat(np.array(q.get('rotation', [0, 0, 0, 1.]))), (nf, 3, 3)); p = TR.get((i, 'translation'), np.broadcast_to(np.array(q.get('translation', [0, 0, 0.])), (nf, 3)))
        if i in par and ad(par[i]) not in ('SmartRigArmature', ''): R0, P0 = dunya(par[i]); p = P0 + np.einsum('nij,nj->ni', R0, p); r = R0 @ r
        WR[i], WP[i] = r, p; return r, p
    sb = {'Kilic': 'RightHand', 'Etek': 'Hips'}; GR = {}
    for k in NM: r, _ = dunya(nd[sb.get(k, k)] if sb.get(k, k) != 'Hips' or 'mixamorig:Hips' else 0); GR[k] = r @ B0[sb.get(k, k)][:3, :3].T @ A[k]
    HP = dunya(nd['Hips'])[1]; hp = (HP - sj['Hips']) * olc + J['Hips']
    GP = {}   # ayakları yere oturt
    for k in NM: p = EB[k]; GP[k] = hp if p is None else GP[p] + np.einsum('nij,j->ni', GR[p], J[k] - J[p])
    alt = np.minimum(GP['LeftFoot'][:, 1], GP['RightFoot'][:, 1])
    if yer is None: yer = J['LeftFoot'][1] - alt.min(); print('kalça düzeltmesi', round(float(yer), 3))
    kay = np.full(nf, J['LeftFoot'][1] - alt.min() if kl_['name'] in ('Walk', 'Run') else yer); hp = hp + np.stack([kay * 0, kay, kay * 0], 1)
    if kl_['name'] == 'Idle':   # kaynak bekleme duruşu sabit: nefes alır
        nef = Ro.from_rotvec(np.outer(np.sin(tt / son * 2 * np.pi) * .022, [1, 0, 0])).as_matrix(); ust = [k for k in NM if 'Leg' not in k and 'Foot' not in k and 'Toe' not in k and k not in ('Hips', 'Etek', 'Spine')]
        for k in ust: GR[k] = nef @ GR[k]
    R = {}
    for k in NM:
        p = EB[k]; q = Ro.from_matrix(GR[k] if p is None else np.swapaxes(GR[p], 1, 2) @ GR[k]).as_quat()
        for i in range(1, nf):
            if q[i] @ q[i - 1] < 0: q[i] = -q[i]
        R['mixamorig:' + k if k not in ('Kilic', 'Etek') else k] = q
    an.append(out.anim(kl_['name'], tt, R, hp)); print(kl_['name'], nf, 'ayak altı', round(float(alt.min() + yer), 3), round(float(alt.max() + yer), 3))
nodes[1] = {**nodes[1]}; out.write(dst, nodes, [ms], skins=skins, animations=an)
