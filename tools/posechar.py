# Duruş verilmiş (kaya üstünde, dizi kalkık, gövdesi dönük) tek parça Meshy karakterini oyun karakterine çevirir:
#   1) kaidesini ayırır, tabanları düzler  2) elindeki hançerleri ayırır (ayrı eşya)  3) deri ağırlığı bulur
#   4) duruşu geri alır: her parçayı kendi ekleminde çevirip düz ayakta duruşa getirir  5) üç kalite iskeletli GLB yazar.
# Dokular ve orijinal normaller korunur. Kullanım: python3 tools/posechar.py ara.glb tools/rig/elf_golge.json elf_golge [--weapon client/models/items/x.glb]
import sys, os, io, json, argparse, numpy as np
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here)
import glbrig, meshyout as M
from PIL import Image
from scipy import sparse
from scipy.spatial import cKDTree
from scipy.sparse.csgraph import connected_components, dijkstra
ap = argparse.ArgumentParser(); ap.add_argument('src'); ap.add_argument('rig'); ap.add_argument('name'); ap.add_argument('--weapon', default=''); ap.add_argument('--out', default=here + '/../client/models'); a = ap.parse_args()
cfg = json.load(open(a.rig)); J = {k: np.array(v, float) for k, v in cfg['joints'].items()}; YAW = cfg['yaw']
j, im, P, N, U, T = M.read(a.src); P = P.astype(float).copy(); N = N.astype(float) / 127; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-6)
tex = np.asarray(Image.open(io.BytesIO(im[0][1])).convert('RGB')).astype(float); S = len(tex); uv = U / 65535; col = tex[np.clip((uv[:, 1] * S).astype(int), 0, S - 1), np.clip((uv[:, 0] * S).astype(int), 0, S - 1)]
_, wid = np.unique(P, axis=0, return_inverse=True); wid = wid.ravel(); nw = wid.max() + 1
def comps(T): t = wid[T]; return connected_components(sparse.coo_matrix((np.ones(2 * len(t)), (t[:, :2].ravel(), t[:, 1:].ravel())), shape=(nw, nw)), directed=False)[1][t[:, 0]]
# ---- 1) kaide ----
fl = (P[:, 0] > .42) & (P[:, 0] < .55) & (P[:, 2] < .165) & (P[:, 2] > -.11); ml = fl & (P[:, 1] < .1545) & (P[:, 1] > .143); P[ml, 1] = .1545
h = .347 + (.43 - P[:, 2]) * .086; mr = (np.abs(P[:, 0] + .335) < .07) & (P[:, 2] > .19) & (P[:, 2] < .44) & (P[:, 1] < h) & (P[:, 1] > h - .012); P[mr, 1] = h[mr]
C = P[T].mean(1); x, y, z = C.T
L = (x > .36) & (z < .22) & (z > -.16) & (y < .3); R = (x < -.24) & (z > .14) & (y < .5) & (y > .2)
cut = (L & (y < .1543)) | (R & (y < .345 + (.43 - z) * .086 + .0018)) | (y < .14) | (L & (y < .2) & ~((x > .43) & (x < .544) & (z < .158) & (z > -.092))) | (R & (y < .42) & ~((np.abs(x + .335) < .066) & (z > .207) & (z < .437)))
sole = (fl & (P[:, 1] < .158)) | ((np.abs(P[:, 0] + .335) < .07) & (P[:, 2] > .19) & (P[:, 2] < .44) & (P[:, 1] < h + .0035)); cut |= sole[T].all(1)
k = np.where(~cut)[0]; lb = comps(T[k]); K = k[lb == lb[np.argmax(C[k][:, 1])]]
# ---- 2) hançerler: [kabza ortası, topuz, kabzanın yumruğa değdiği oran, topuz tarafında yumruktan çıktığı oran] ----
WP = {'L': (np.array([.455, 1.058, .254]), np.array([.327, 1.142, .097]), np.array([.597, .75, .38])), 'R': (np.array([-.495, 1.207, -.129]), np.array([-.301, 1.283, -.294]), np.array([-.65, .92, .04]))}   # kabza ortası, topuz, namlu ucu
blade = np.zeros(len(T), bool); inK = np.zeros(len(T), bool); inK[K] = True; parts = {}; cutT = {}
def split(t, r, at, rmax, grid, lim=1.0):   # eksene dik en ince halkayı keserek 'at' noktasının olduğu parçayı ayır
    res = []
    for t0 in grid:
        c2 = inK & (r < rmax) & (np.abs(t - t0) < .022); rest = np.where(inK & ~c2)[0]; lb = comps(T[rest]); me = lb[np.argmin(np.linalg.norm(C[rest] - at, axis=1))]
        if me != np.bincount(lb).argmax(): res.append((c2.sum(), t0, rest[lb == me], np.where(c2)[0]))
    mn = min(x_[0] for x_ in res); return next(x_ for x_ in res if x_[0] <= lim * mn)
for s, (g, p, tip) in WP.items():
    d = p - g; ln = np.linalg.norm(d); d = d / ln; t = (C - g) @ d / ln; r = np.linalg.norm(C - g - np.outer(t * ln, d), axis=1)
    b0 = split(t, r, tip, .05, np.arange(-.05, .3, .02)); b1 = split(t, r, p, .04, np.arange(.5, .95, .02), 3.5)
    print(s, 'namlu', b0 and (b0[0], round(b0[1], 2), len(b0[2])), 'topuz', b1 and (b1[0], round(b1[1], 2), len(b1[2])))
    parts[s] = [b0[2], b1[2]]; cutT[s] = (b0[1], b1[1])
    for q in (b0[2], b0[3], b1[2], b1[3], np.where(inK & (r < .024) & (t > (.6 if s == 'L' else .5)) & (t < b1[1] + .03))[0]): blade[q] = True
KB = K[~blade[K]]; lb = comps(T[KB]); BT = T[KB[lb == np.bincount(lb).argmax()]]   # kopuk kırıntılar atılır
if a.weapon:   # sol hançer: sapı +y ekseninde, tutma yeri başlangıçta, namlu yukarı; kurdele alınmaz (elde sopa gibi dikilir)
    (g, p, _), (t0, t1) = WP['L'], cutT['L']; q = parts['L'][1]; q = np.concatenate([parts['L'][0], q[np.linalg.norm(C[q] - p, axis=1) < .05]]); d = g - p; ln = np.linalg.norm(d); d /= ln
    tip = P[T[q]].reshape(-1, 3); tip = tip[np.argmax((tip - g) @ d)]; X = np.cross(d, tip - g); X /= np.linalg.norm(X); Rw = np.stack([np.cross(d, X), d, X]); og = g - d * ln * (t0 + t1) / 2
    WPn, WN = (P - og) @ Rw.T, N @ Rw.T; wt = T[q]; kk = np.unique(T[parts['L'][-1]]); rad = np.median(np.hypot(WPn[kk][:, 0], WPn[kk][:, 2])); rad = min(rad, .014); uvh = U[kk[np.argmin(np.abs(np.hypot(WPn[kk][:, 0], WPn[kk][:, 2]) - rad))]]
    th = np.arange(14) * 2 * np.pi / 14; ring = np.stack([np.cos(th), 0 * th, np.sin(th)], 1); hh = ln * (t1 - t0) / 2 + .02; cy = np.concatenate([ring * rad + [0, v, 0] for v in (-hh, hh)]); m0 = len(P); i0 = np.arange(14); i1 = (i0 + 1) % 14
    ct = np.concatenate([np.stack([i0, i0 + 14, i1], 1), np.stack([i1, i0 + 14, i1 + 14], 1)]) + m0; o = M.Out(j, [(m_, d_) for m_, d_ in im])
    A = np.concatenate([WPn, cy]), np.round(np.concatenate([WN, ring, ring]) * 127).astype('i1'), np.concatenate([U, np.tile(uvh, (28, 1))]).astype('u2'), np.concatenate([wt, ct])
    print('hançer', len(wt), 'boy', np.ptp(WPn[np.unique(wt)], axis=0).round(3)); ims = []
    for z_, (_, d_) in enumerate(im): bb = io.BytesIO(); Image.open(io.BytesIO(d_)).resize((1024, 1024) if z_ == 0 else (512, 512), Image.LANCZOS).save(bb, 'WEBP', quality=88, method=6); ims.append(('image/webp', bb.getvalue()))
    o = M.Out(j, ims); o.write(a.weapon, [{'mesh': 0}], [o.mesh(*A)])
# ---- 3) ağırlıklar ----
up, pid = np.unique(P, axis=0, return_inverse=True); pid = pid.ravel(); cw = np.zeros((len(up), 3)); np.add.at(cw, pid, col); cw /= np.bincount(pid)[:, None]
wt = pid[BT]; wt = wt[(wt[:, 0] != wt[:, 1]) & (wt[:, 1] != wt[:, 2]) & (wt[:, 0] != wt[:, 2])]; used, F = np.unique(wt, return_inverse=True); F = F.reshape(-1, 3); X = up[used]; cl = cw[used]
NM, PAR, seg = glbrig.NAMES, glbrig.PARENT, glbrig.SEG_CHILD; deform = [k for k in NM if k not in glbrig.TIPS]; ix = {k: i for i, k in enumerate(deform)}
E = np.unique(np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1), axis=0); kd = cKDTree(X); near = kd.query_pairs(.006, output_type='ndarray')
le = np.linalg.norm(X[E[:, 0]] - X[E[:, 1]], axis=1); lnn = np.linalg.norm(X[near[:, 0]] - X[near[:, 1]], axis=1) * 3 + .02
Gr = sparse.coo_matrix((np.r_[le, lnn], (np.r_[E[:, 0], near[:, 0]], np.r_[E[:, 1], near[:, 1]])), shape=(len(X),) * 2).tocsr()
RAD = {'ForeArm': .075, 'Arm': .08, 'Hand': .08, 'UpLeg': .125, 'Leg': .1, 'Foot': .12, 'ToeBase': .09}
def rad(k): return next((v for q, v in RAD.items() if k.endswith(q)), None)
D = np.zeros((len(X), len(deform)))
for i, k in enumerate(deform):
    c = seg.get(k) or (k.replace('ToeBase', 'Toe_End') if k.endswith('ToeBase') else None); B = J[c] if c else (J['LeftUpLeg'] + J['RightUpLeg']) / 4 + J['Hips'] / 2
    e = glbrig.seg_dist(X, J[k], B); sd = np.unique(kd.query(np.linspace(.1, .9, 20)[:, None] * (B - J[k]) + J[k], k=6)[1]); gd = dijkstra(Gr, directed=False, indices=sd, min_only=True); D[:, i] = np.maximum(e, np.minimum(gd, 3) * .8); r = rad(k)
    if r: D[(e > r) | (gd > 2.6 * r + .12), i] = 1e3
    if k == 'Hips' or k.startswith('Spine'): D[:, i] *= .75
W = 1 / np.maximum(D, .004) ** 5; W /= W.sum(1, keepdims=True); limb = np.zeros(len(X), bool)
for k in deform: 
    if rad(k): limb |= D[:, ix[k]] < .3
hipy = J['Hips'][1]; r_, g_, b_ = cl.T; lum = cl.mean(1)
hair = (X[:, 1] > 1.4) & (lum > 105) & (b_ > r_ - 6); dh = cKDTree(X[hair]).query(X)[0]; tail = (X[:, 0] < -.1) & (X[:, 2] < -.06) & (X[:, 1] > 1.38) & (b_ > r_ - 12)
hair |= tail & (lum > 58) & (dh < .02)
face = (X[:, 1] > 1.565) & (lum > 60) & (np.abs(X[:, 0] - .02) < .11) & (X[:, 2] > -.02)
cord = (X[:, 1] > 1.46) & (X[:, 2] < -.07) & (X[:, 0] < -.02) & (r_ > b_ * 1.25) & (dh < .02) & ~limb
head = hair | face | cord | (X[:, 1] > 1.658)
def tidy(m):   # başka bölgenin içinde kalan küçük adacıklar komşusuna katılır
    e = E[m[E[:, 0]] & m[E[:, 1]]]; l_ = connected_components(sparse.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(len(X),) * 2), directed=False)[1]; c_ = np.bincount(l_[m], minlength=l_.max() + 1); return m & (l_ == c_.argmax())
head = tidy(head); head = ~tidy(~head)
free = ~limb & ~head & (X[:, 1] < hipy + .02); mid = ~limb & ~head & ~free & (X[:, 1] < J['Neck'][1])
def torso(y, JJ): 
    ch = ['Hips', 'Spine', 'Spine1', 'Spine2']; f = np.interp(y, [JJ[k][1] for k in ch], np.arange(4)); i0 = np.clip(f.astype(int), 0, 2); H = np.zeros((len(y), len(deform)))
    for q in range(3): m = i0 == q; H[m, ix[ch[q]]] = 1 - (f[m] - q); H[m, ix[ch[q + 1]]] = f[m] - q
    return H
W[mid] = torso(X[mid, 1], J); collar = ~limb & ~head & (X[:, 1] >= J['Neck'][1]); W[collar] = 0; W[collar, ix['Spine2']] = 1
Ad = sparse.coo_matrix((np.ones(len(E) * 2), (np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]])), shape=(len(X),) * 2).tocsr(); dg = np.maximum(np.asarray(Ad.sum(1)).ravel(), 1); nn = kd.query(X, k=8)[1]
def smooth(W, n):
    for _ in range(n): W = .4 * W + .4 * (Ad @ W) / dg[:, None] + .2 * W[nn].mean(1)
    W[head] = 0; W[head, ix['Head']] = 1; return W
HB = W.copy(); HB[free] = 0; lf = np.clip((X[:, 0] - .06) / .16, 0, 1) * np.clip((hipy - .02 - X[:, 1]) / .12, 0, 1); lf = lf * lf * (3 - 2 * lf) * .92; HB[free, ix['Hips']] = 1 - lf[free]; HB[free, ix['LeftUpLeg']] = lf[free]   # sol bacağa yaslanan etek bacakla döner
WB = smooth(HB, 30)
neck = ~head & (lum > 60) & (r_ > b_ - 4) & (X[:, 1] > 1.5) & (X[:, 1] < 1.62) & (np.abs(X[:, 0] - .01) < .08) & (X[:, 2] > -.07) & (X[:, 2] < .1); ng = np.clip((X[neck, 1] - 1.53) / .045, 0, 1)   # boyun derisi: göğüsten başa yumuşak burulma
for Q in (WB,): Q[neck] = 0; Q[neck, ix['Head']] = ng; Q[neck, ix['Spine2']] = 1 - ng
# ---- 4) duruşu geri al ----
ry = lambda d: (lambda c, s: np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]))(np.cos(np.radians(d)), np.sin(np.radians(d)))
def minrot(u, v):
    u, v = u / np.linalg.norm(u), v / np.linalg.norm(v); c = u @ v; w = np.cross(u, v); K_ = np.array([[0, -w[2], w[1]], [w[2], 0, -w[0]], [-w[1], w[0], 0]]); return np.eye(3) + K_ + K_ @ K_ / (1 + c)
def frame(dn, fw): y_ = -dn / np.linalg.norm(dn); z_ = fw - (fw @ y_) * y_; z_ /= np.linalg.norm(z_); return np.stack([np.cross(y_, z_), y_, z_], 1)
RB = {}
for k in ('Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'): RB[k] = ry(-YAW[k])
for s, sg in (('Left', 1), ('Right', -1)):
    RB[s + 'Shoulder'] = RB['Spine2']; dv = lambda p, q: J[s + q] - J[s + p]
    RB[s + 'Arm'] = minrot(RB['Spine2'] @ dv('Arm', 'ForeArm'), np.array([sg * .55, -.83, .0])) @ RB['Spine2']; RB[s + 'ForeArm'] = minrot(RB[s + 'Arm'] @ dv('ForeArm', 'Hand'), np.array([sg * .5, -.85, .15])) @ RB[s + 'Arm']; RB[s + 'Hand'] = RB[s + 'ForeArm']
    toe = dv('ToeBase', 'Toe_End') * [1, 0, 1]; th, sh = dv('UpLeg', 'Leg'), dv('Leg', 'Foot'); kn = -sh if s == 'Right' else toe
    RB[s + 'UpLeg'] = frame(np.array([sg * .05, -1, .0]), np.array([0, 0, 1.])) @ frame(th, kn).T; RB[s + 'Leg'] = frame(np.array([sg * .02, -1, -.03]), np.array([0, 0, 1.])) @ frame(sh, toe).T
    RB[s + 'Foot'] = RB[s + 'ToeBase'] = frame(np.array([0, -1, 0.]), np.array([sg * .12, 0, 1.])) @ frame(np.array([0, -1, 0.]), toe).T
JT = {}
for k in NM:
    p = PAR[k]
    if k not in J: continue
    JT[k] = J[k].copy() if not p else JT[p] + RB[p] @ (J[k] - J[p])
Rm = np.stack([RB[k] for k in deform]); tm = np.stack([JT[k] - RB[k] @ J[k] for k in deform])
ident = [np.zeros(3)] ; XN = np.einsum('vb,bij,vj->vi', WB, Rm, X) + WB @ tm; Rv = np.einsum('vb,bij->vij', WB, Rm)
gy = min(XN[limb][:, 1].min(), 9); sh = np.array([JT['Hips'][0], gy, JT['Hips'][2]]); print('zemin', gy.round(3), 'sol/sag bilek', JT['LeftFoot'].round(3), JT['RightFoot'].round(3))
sc = 1.72 / (JT['HeadTop_End'][1] - gy); XN = (XN - sh) * sc; JT = {k: (v - sh) * sc for k, v in JT.items()}; print('boy', XN[:, 1].max().round(3), 'ölçek', round(sc, 3))
e_ = F[:, [0, 1, 2, 0]]; l0 = np.linalg.norm(X[e_[:, 1:]] - X[e_[:, :3]], axis=2); l1 = np.linalg.norm(XN[e_[:, 1:]] - XN[e_[:, :3]], axis=2); hn = head | neck; bad = (head[F].any(1) & ~hn[F].all(1)) & ((l1 > .025) & (l1 > 2.5 * l0)).any(1); print('kopan saç-omuz üçgeni', bad.sum())
bs = {tuple(sorted(v)) for v in used[F[bad]].tolist()}; BT = BT[np.array([tuple(sorted(v)) not in bs for v in pid[BT].tolist()])]
upn = np.zeros_like(up); upn[used] = XN; RvA = np.tile(np.eye(3), (len(up), 1, 1)); RvA[used] = Rv; Pn = upn[pid]; Nn = np.einsum('vij,vj->vi', RvA[pid], N); Nn /= np.maximum(np.linalg.norm(Nn, axis=1, keepdims=True), 1e-6)
# ---- 5) çalışma ağırlığı: etek iki bacağa yumuşak bağlanır ----
WR = W.copy(); Y = XN; hy = JT['Hips'][1]; yy = np.clip((hy - Y[:, 1]) / .8, 0, 1); lr = np.clip(.5 + Y[:, 0] / .3, 0, 1); lr = lr * lr * (3 - 2 * lr); S_ = np.zeros_like(W); u_ = .6 * np.clip(yy * 2, 0, 1); lo = .25 * np.clip((yy - .45) / .55, 0, 1)
S_[:, ix['LeftUpLeg']] = u_ * (1 - lo) * lr; S_[:, ix['RightUpLeg']] = u_ * (1 - lo) * (1 - lr); S_[:, ix['LeftLeg']] = u_ * lo * lr; S_[:, ix['RightLeg']] = u_ * lo * (1 - lr); S_[:, ix['Hips']] = 1 - S_.sum(1); WR[free] = S_[free]; WR = smooth(WR, 20); WR[neck] = 0; WR[neck, ix['Head']] = ng * .7; WR[neck, ix['Neck']] = .3 * ng + .6 * (1 - ng); WR[neck, ix['Spine2']] = .4 * (1 - ng)
top = np.argsort(-WR, 1)[:, :4]; w = np.take_along_axis(WR, top, 1); w[w < .02] = 0; w /= w.sum(1, keepdims=True); JI = np.array([NM.index(k) for k in deform])[top]
FJ = np.zeros((len(up), 4), int); FW = np.zeros((len(up), 4)); FW[:, 0] = 1; FJ[used] = JI; FW[used] = w
ky = {tuple(v): i for i, v in enumerate(np.round(upn[used], 7).astype('f4'))}; tree = cKDTree(upn[used])
# çene altı: orijinalde atkıya kaynamış; baş ayrılınca kalan delik ten rengiyle kapatılır
hd = np.zeros(len(up), bool); hd[used] = hn; bt = pid[BT]; ed = np.concatenate([bt[:, [0, 1]], bt[:, [1, 2]], bt[:, [2, 0]]]); key = np.sort(ed, 1); _, iv, ct_ = np.unique(key, axis=0, return_inverse=True, return_counts=True); eb = ed[ct_[iv.ravel()] == 1]
eb = eb[hd[eb].all(1) & (up[eb][:, :, 1] > 1.55).all(1) & (up[eb][:, :, 1] < 1.64).all(1) & (up[eb][:, :, 2] > .02).all(1)]; nx = {int(a_): int(b_) for a_, b_ in eb}; vis = set(); skin_ = used[face & (lum > 200) & (r_ > b_)]; sk = np.where(pid == skin_[len(skin_) // 2])[0][0]
addP, addN, addT, addI = [], [], [], []
for st_ in list(nx):
    lp = []; v = st_
    while v in nx and v not in vis: vis.add(v); lp.append(v); v = nx[v]
    if len(lp) < 5: continue
    q = upn[lp]; c_ = q.mean(0); ln_ = np.linalg.norm(q - np.roll(q, -1, 0), axis=1).sum(); print('delik', len(lp), 'çevre', ln_.round(3), c_.round(3), 'kapalı' if v == lp[0] else 'açık')
    if ln_ < .02: continue
    hc = JT['Head'] + [0, .03, .02]; out = c_ - hc; out /= np.linalg.norm(out); c_ = c_ + out * .006; b0_ = len(P) + len(addP); n_ = q - hc; n_ /= np.linalg.norm(n_, axis=1, keepdims=True)
    addP += list(q) + [c_]; addN += list(n_) + [out]; addI += lp + [lp[0]]; m_ = len(lp); addT += [[b0_ + (i_ + 1) % m_, b0_ + i_, b0_ + m_] for i_ in range(m_ if v == lp[0] else m_ - 1)]
if addT:
    Pn = np.concatenate([Pn, addP]); Nn = np.concatenate([Nn, addN]); U = np.concatenate([U, np.repeat(U[sk:sk + 1], len(addP), 0)]); BT = np.concatenate([BT, addT])
us, t = np.unique(BT, return_inverse=True); t = t.reshape(-1, 3); p, n, u = Pn[us].astype('f4'), np.round(Nn[us] * 127).astype('i1'), U[us]
for d_, tr, tx in (('chars_hq', 200000, (2048, 2048)), ('chars', 110000, (2048, 1024)), ('chars_lq', 60000, (1024, 512))):
    p, n, u, t = M.simplify(p, n, u, t, tr); q = used[tree.query(p)[1]]; ims = []
    for z_, (_, d) in enumerate(im): bb = io.BytesIO(); g = tx[0 if z_ == 0 else 1]; I = Image.open(io.BytesIO(d)); (I.resize((g, g), Image.LANCZOS) if I.size[0] > g else I).save(bb, 'WEBP', quality=90, method=6); ims.append(('image/webp', bb.getvalue()))
    Wd = np.zeros((len(p), len(NM))); np.add.at(Wd, (np.arange(len(p))[:, None].repeat(4, 1), FJ[q]), FW[q]); o = M.Out(j, ims); me = o.mesh(p, n, u, t, Wd)
    nodes, sk = o.skin([('mixamorig' + k, 'mixamorig' + PAR[k] if PAR[k] else None, JT[k]) for k in NM]); o.write(f'{a.out}/{d_}/{a.name}.glb', nodes, [me], skins=sk); print(d_, len(t))
