# Eyerli bineklere iskelet ve klip (Idle, Walk, Run, Atk, Roar, Hit): kaplan (Snow Tiger) ve kus (Raumerdor). Ayaklar ters kinematikle yere basar, eyer sarsılmaz.
# Kullanım: python3 tools/mountrig.py kaplan ara.glb client/models/mobs/kar_kaplani.glb   (ara.glb: meshypet.py çıktısı; kaplan için --yaw 26.6)
import sys, re, os, numpy as np, meshyout as M
KIND, SRC, DST = sys.argv[1:4]
code = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'beastrig.py')).read(); i = code.index('ss = lambda'); k = code.index("tr = lambda R"); X3 = np.eye(3); exec(code[i:k])   # ortak kinematik (Rx, quat, solve)
tr = lambda R: R.transpose(0, 2, 1); hump = lambda u, a_, b_, c_, d_: ss(u, a_, b_) * (1 - ss(u, c_, d_))
j, im, P, N, U, T = M.read(SRC); P = P.astype(float); x, y, z = P.T
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
up_, wv = np.unique(P, axis=0, return_inverse=True); wv = wv.ravel()
def edges(): tw = wv[T]; return np.concatenate([tw[:, [0, 1]], tw[:, [1, 2]], tw[:, [2, 0]]])
e = edges(); _, lab = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(len(up_),) * 2), False); tl = lab[wv[T[:, 0]]]; T = T[np.bincount(tl, minlength=lab.max() + 1)[tl] >= 40]   # havada kalan kırıntılar
if KIND == 'kaplan':
    B0 = (0, .62, -.05); LG = {'FL': [(.19, .62, .47), (.17, .40, .43), (.19, .16, .60), (.20, 0, .66)], 'FR': [(-.25, .62, .50), (-.28, .40, .47), (-.27, .16, .65), (-.27, 0, .70)], 'HL': [(.16, .62, -.36), (.20, .38, -.31), (.22, .20, -.56), (.25, 0, -.50)], 'HR': [(-.12, .62, -.36), (-.15, .38, -.33), (-.14, .20, -.58), (-.16, 0, -.52)]}
    TAIL = [(.08, .60, -.62), (.16, .43, -.75), (.24, .38, -.92), (.30, .50, -1.05)]; EX = [('Head', 'Body', (-.08, .78, .52)), ('Flag', 'Body', (.12, 1.15, -.33))]
    ch = ((z < .47 - .37 * y) & (z > .20) & (y < .30)) | ((np.abs(x + .035) < .105) & (y < .26) & (z > .15)); T = T[~ch[T].any(1)]   # yere sarkan ön bacak zinciri: adımda gerilmesin
    w = {}; LY = ((.62, .47), (.44, .33), (.20, .11))
    front = ss(z, .26, .40); hind = ss(-z, .20, .36); left = x > -.03; seam = ss(np.abs(x + .03), .02, .09); lw = {'FL': front * left, 'FR': front * ~left, 'HL': hind * left, 'HR': hind * ~left}; lw = {k: v * np.maximum(seam, y < .28) for k, v in lw.items()}
    tw_ = ss(-z, .60, .70) * (y > .31); tt = np.clip((-z - .62) / .40, 0, 1) * 3; w['Head'] = ss(z, .52, .74) * (y > .40 + .0 * z) * ss(y, .42, .56); w['Flag'] = ss(-z, .34, .75) * ss(y, .78, .86) * (z < -.30)
else:
    B0 = (0, .72, .20); LG = {'HL': [(.13, .70, .16), (.14, .46, .26), (.12, .32, .10), (.13, 0, .24)], 'HR': [(-.13, .70, .16), (-.14, .46, .26), (-.12, .32, .10), (-.13, 0, .24)]}
    TAIL = [(0, .78, -.03), (0, .74, -.28), (0, .62, -.52), (0, .46, -.74)]; EX = [('Neck', 'Body', (0, .80, .55)), ('Head', 'Neck', (0, 1.04, .67)), ('ArmL', 'Body', (.13, .60, .47)), ('ArmR', 'Body', (-.13, .60, .47))]
    w = {}; LY = ((.66, .50), (.50, .41), (.36, .27)); lz = ss(z, -.04, .03) * (1 - ss(z, .37, .43)) if 0 else (z > -.06) * (1 - ss(z, .40, .46) * (y > .2)); lw = {'HL': lz * (x > 0) * ss(x, .01, .06), 'HR': lz * (x <= 0) * ss(-x, .01, .06)}
    tw_ = ss(-z, .02, .14); tt = np.clip((-z - .03) / .75, 0, 1) * 3; nk = ss(y + .5 * (z - .55), .80, .98) * (z > .48); hd = ss(y, 1.0, 1.10) * nk; w['Neck'] = nk * (1 - hd); w['Head'] = hd
    ar = ss(z, .42, .47) * ss(-y, -.58, -.50); w['ArmL'] = ar * (x > 0); w['ArmR'] = ar * (x <= 0)
BN = [('Body', None, B0)] + EX + [(f'T{i}', f'T{i-1}' if i else 'Body', p) for i, p in enumerate(TAIL)]
for k, q in LG.items(): BN += [('A' + k, 'Body', q[0]), ('B' + k, 'A' + k, q[1]), ('C' + k, 'B' + k, q[2])]
NM = [b[0] for b in BN]; ix = {k: i for i, k in enumerate(NM)}; JP = {k: np.array(p, float) for k, _, p in BN}; W = np.zeros((len(P), len(NM)))
for k, v in w.items(): W[:, ix[k]] = v
rest = np.clip(1 - W.sum(1), 0, 1); W[:, [ix[f'T{i}'] for i in range(4)]] = np.stack([np.clip(1 - np.abs(tt - i), 0, 1) for i in range(4)], 1) * (tw_ * rest)[:, None]; rest = np.clip(1 - W.sum(1), 0, 1)
a_, b_, c_ = [ss(-y, -hi, -lo) for hi, lo in LY]
for k, v in lw.items(): v = v * rest * a_; W[:, ix['A' + k]] = v * (1 - b_); W[:, ix['B' + k]] = v * b_ * (1 - c_); W[:, ix['C' + k]] = v * b_ * c_
W[:, 0] = np.clip(1 - W[:, 1:].sum(1), 0, 1); e = edges(); G = coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(len(up_),) * 2).tocsr(); G.data[:] = 1; dg = np.asarray(G.sum(1)).ravel().clip(1); WW = np.zeros((len(up_), len(NM))); WW[wv] = W
for _ in range(4): WW = .5 * WW + .5 * (G @ WW) / dg[:, None]
W = WW[wv]; W /= W.sum(1, keepdims=True).clip(1e-6); B0 = np.array(B0); bird = KIND == 'kus'
def clip(name, D):
    t = np.linspace(0, D, int(round(D * 30)) + 1); u = t / D; wv_ = 2 * np.pi * u; o = 0 * t; p = np.zeros((len(t), 3)); pi, ro = o.copy(), o.copy(); hx, hy = o.copy(), o.copy(); tx = [o.copy() for _ in range(4)]; ty = [.10 * np.sin(wv_ - .7 * i) for i in range(4)]; ft = {k: [np.zeros((len(t), 3)), o.copy()] for k in LG}; ax = o.copy(); fl = .06 * np.sin(2 * wv_)
    if name == 'Idle': p[:, 1] = .006 * np.sin(wv_) - .004; hx = .05 * np.sin(wv_ - .5); hy = .14 * np.sin(wv_ + 1); ax = .08 * np.sin(2 * wv_)
    elif name in ('Walk', 'Run'):
        run = name == 'Run'
        if bird: st, li, du, g = ((.34, .10, .58) if not run else (.62, .22, .42)) + ({'HL': 0, 'HR': .5},)
        else: st, li, du, g = ((.34, .10, .60) if not run else (.60, .17, .42)) + ({'HL': 0, 'FL': .25, 'HR': .5, 'FR': .75} if not run else {'HR': 0, 'HL': .10, 'FR': .48, 'FL': .60},)
        for k in LG: f = (u + g[k]) % 1; sw = np.clip((f - du) / (1 - du), 0, 1); e_ = sw * sw * (3 - 2 * sw); ft[k][0][:, 2] = np.where(f < du, st * (.5 - f / du), st * (e_ - .5)); ft[k][0][:, 1] = li * np.sin(np.pi * sw); ft[k][1] = (.8 if run else .5) * np.sin(np.pi * np.clip(sw * 1.15, 0, 1))
        p[:, 1] = -.012 + (.016 if run else .008) * np.cos(2 * wv_ if bird or not run else wv_ + 2.2); pi = .022 * np.sin(wv_ + .5) if run and not bird else o; ro = (.02 if bird else .012) * np.sin(wv_); hx = (.10 if bird else .05) * np.sin(2 * wv_ if bird or not run else wv_ + .6) + (.12 if bird and run else 0); ty = [(.06 if run else .10) * np.sin(wv_ - .6 * i) for i in range(4)]; tx = [(.05 if run else .02) * np.sin(wv_ - .6 * i + 1) - (.03 if run and not bird else 0) for i in range(4)]; ax = .25 * np.sin(wv_); fl = .12 * np.sin(2 * wv_)
    elif name == 'Atk': r = hump(u, 0, .3, .42, .52); h = hump(u, .42, .56, .68, 1); hx = -.30 * r + .45 * h; p[:, 2] = -.05 * r + .08 * h; pi = -.03 * r + .03 * h; ax = -.6 * r + .5 * h
    elif name == 'Roar': r = hump(u, 0, .2, .8, 1); hx = -.38 * r + .03 * np.sin(t * 34) * r; hy = .10 * np.sin(t * 5) * r; tx = [.10 * r] * 4; ax = -.4 * r + .1 * np.sin(t * 20) * r
    else: h = hump(u, 0, .2, .3, 1); hx = -.2 * h; hy = .25 * h; p[:, 2] = -.04 * h
    RB = Rx(pi) @ Rz(ro); R = {'Body': quat(RB)}
    if bird: R['Neck'] = quat(Ry(hy * .5) @ Rx(hx * .7)); R['Head'] = quat(Ry(hy * .5) @ Rx(-hx * .45)); R['ArmL'] = quat(Rx(ax)); R['ArmR'] = quat(Rx(-ax if name in ('Walk', 'Run') else ax))
    else: R['Head'] = quat(Ry(hy) @ Rx(hx)); R['Flag'] = quat(Ry(fl) @ Rx(fl * .6 - (.10 if name == 'Run' else 0)))
    for i in range(4): R[f'T{i}'] = quat(Ry(ty[i]) @ Rx(tx[i]))
    for k, q in LG.items():
        A0, K0, E0, piv = [np.array(v, float) for v in q]; off, pit = ft[k]; RF = Rx(pit); wr = piv + off + np.einsum('nij,j->ni', RF, E0 - piv); gt = np.einsum('nji,nj->ni', RB, wr - B0 - p) + B0; A, B = solve(A0, K0, E0, gt); R['A' + k] = quat(A); R['B' + k] = quat(tr(A) @ B); R['C' + k] = quat(tr(B) @ tr(RB) @ RF)
    return t, R, p + B0
o = M.Out(j, im); ms = o.mesh(P, N, U, T, W); nodes, sk = o.skin(BN); an = [o.anim(n, *clip(n, D)) for n, D in (('Idle', 3.2), ('Walk', .95), ('Run', .55), ('Atk', .9), ('Roar', 1.6), ('Hit', .5))]; o.write(DST, nodes, [ms], skins=sk, animations=an); print(len(T), 'üçgen')
