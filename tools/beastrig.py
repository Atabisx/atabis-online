# İskelet + klip yazan iki boss: --kind akrep (Inferno Scorpion: iskeleti kendisi kurar) ve --kind domuz (Boar Boss: Meshy'nin kendi iskeletini kullanır).
# Klipler: Idle, Walk, Run, Atk, Atk2, Hit, Roar, Death; ayaklar ters kinematikle yere basar.
# Kullanım: python3 tools/beastrig.py --kind akrep ara.glb client/models/mobs/ates_akrebi.glb
#           python3 tools/beastrig.py --kind domuz ara.glb client/models/mobs/dev_domuz.glb --orig meshy_iskeletli.glb   (ara.glb: meshypet.py çıktısı)
import argparse, json, struct, numpy as np, meshyout as M
ap = argparse.ArgumentParser(); ap.add_argument('src'); ap.add_argument('dst'); ap.add_argument('--kind', required=True); ap.add_argument('--orig'); a = ap.parse_args()
j, im, P, N, U, T = M.read(a.src); P = P.astype(float); X3 = np.eye(3)
ss = lambda v, lo, hi: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(v, float) - lo) / (hi - lo), 0, 1))
def Rot(ax, t): c, s, z, o = np.cos(t), np.sin(t), 0 * t, 0 * t + 1; return np.stack({'x': [o, z, z, z, c, -s, z, s, c], 'y': [c, z, s, z, o, z, -s, z, c], 'z': [c, -s, z, s, c, z, z, z, o]}[ax], -1).reshape(-1, 3, 3)
Rx, Ry, Rz = (lambda t: Rot('x', t)), (lambda t: Rot('y', t)), (lambda t: Rot('z', t))
def quat(R):
    out = np.empty((len(R), 4))
    for i, m in enumerate(R):
        q = np.array([m[2, 1] - m[1, 2], m[0, 2] - m[2, 0], m[1, 0] - m[0, 1], 1 + np.trace(m)])
        if q[3] < 1e-3:
            k = int(np.argmax(np.diag(m))); q = np.zeros(4); q[:3] = m[:, k] + X3[k]; q[3] = (m[(k + 2) % 3, (k + 1) % 3] - m[(k + 1) % 3, (k + 2) % 3])
        q /= np.linalg.norm(q); out[i] = -q if i and q @ out[i - 1] < 0 else q
    return out
nz = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-9)
def frame(d, n): d = nz(d); n = nz(n - (n * d).sum(-1, keepdims=True) * d); return np.stack([d, n, np.cross(d, n)], -1)
def solve(R0, K0, E0, tgt):   # iki kemikli ters kinematik; bükülme yönü duruştaki gibi. A ve B'nin (gövdeye göre) dönüşleri
    la, lb = np.linalg.norm(K0 - R0), np.linalg.norm(E0 - K0); D = tgt - R0; L = np.clip(np.linalg.norm(D, axis=1), abs(la - lb) + .01, (la + lb) * .998); d = nz(D); d0 = nz(E0 - R0); n0 = nz(np.cross(d0, K0 - R0))
    v = np.cross(np.tile(d0, (len(d), 1)), d); c = d @ d0; K = np.zeros((len(d), 3, 3)); K[:, 0, 1], K[:, 0, 2], K[:, 1, 0], K[:, 1, 2], K[:, 2, 0], K[:, 2, 1] = -v[:, 2], v[:, 1], v[:, 2], -v[:, 0], -v[:, 1], v[:, 0]
    n = (X3 + K + K @ K / (1 + c)[:, None, None]) @ n0; u = np.cross(n, d); ca = np.clip((la * la + L * L - lb * lb) / (2 * la * L), -1, 1); Kn = R0 + la * (d * ca[:, None] + u * np.sqrt(1 - ca * ca)[:, None]); E = R0 + d * L[:, None]
    return frame(Kn - R0, n) @ frame((K0 - R0)[None], n0[None]).transpose(0, 2, 1), frame(E - Kn, n) @ frame((E0 - K0)[None], n0[None]).transpose(0, 2, 1)
tr = lambda R: R.transpose(0, 2, 1)
if a.kind == 'akrep':
    LEG = {('L', 1): [(.19, .26, .19), (.315, .25, .36), (.375, .02, .49)], ('R', 1): [(-.19, .26, .19), (-.335, .25, .375), (-.42, .02, .475)], ('L', 2): [(.19, .27, .055), (.37, .37, .065), (.572, .01, .06)], ('R', 2): [(-.19, .27, .055), (-.37, .37, .065), (-.572, .01, .06)],
           ('L', 3): [(.18, .27, -.355), (.30, .26, -.455), (.44, .03, -.565)], ('R', 3): [(-.18, .27, -.36), (-.29, .26, -.49), (-.385, .03, -.64)]}   # modelde sağ ve sol bacaklar aynı değil
    TAIL = np.array([(.0, .31, -.30), (.01, .31, -.42), (.05, .345, -.55), (.12, .41, -.68), (.17, .52, -.79), (.165, .64, -.835), (.09, .745, -.79), (-.04, .775, -.69), (-.14, .755, -.57), (-.19, .68, -.45), (-.20, .47, -.35)])
    CLAW = [(.13, .24, .30), (.25, .22, .47), (.315, .16, .60), (.12, .07, .93)]
    BN = [('Body', None, (0, .28, .05)), ('Head', 'Body', (0, .27, .30))] + [(f'T{i}', f'T{i-1}' if i else 'Body', TAIL[i]) for i in range(len(TAIL) - 1)]; CH = [([(0, .3, -.28), (0, .29, .10), (0, .28, .46)], [.17, .19, .15], ['Body', 'Body'])]
    CH.append((list(TAIL), [.125, .125, .125, .12, .12, .12, .115, .11, .12, .13, .10], [f'T{i}' for i in range(len(TAIL) - 1)])); LG = {}
    for s, x in (('L', 1), ('R', -1)):
        for i in (1, 2, 3): q = [np.array(v) for v in LEG[s, i]]; LG[s, i] = q; BN += [(f'A{i}{s}', 'Body', q[0]), (f'B{i}{s}', f'A{i}{s}', q[1])]; CH.append((q, [.055, .075, .05], [f'A{i}{s}', f'B{i}{s}']))
        q = [np.array(v) * [x, 1, 1] for v in CLAW]; BN += [('Arm' + s, 'Body', q[0]), ('Fore' + s, 'Arm' + s, q[1]), ('Claw' + s, 'Fore' + s, q[2])]; CH.append((q, [.06, .08, .15, .12], ['Arm' + s, 'Fore' + s, 'Claw' + s]))
    NM = [b[0] for b in BN]; ix = {k: i for i, k in enumerate(NM)}; best = np.full(len(P), 1e9); CD, CW = [], []
    for L, rr, bs in CH:   # en yakın uzuv (yarıçapa göre), içinde komşu kemikler yumuşak karışır
        L = np.array(L, float); d = np.full(len(P), 1e9); t = np.zeros(len(P))
        for k in range(len(L) - 1):
            v = L[k + 1] - L[k]; u_ = ((P - L[k]) @ v) / (v @ v); c = np.clip(u_, 0, 1); e = np.linalg.norm(P - L[k] - c[:, None] * v, axis=1) / (rr[k] * (1 - c) + rr[k + 1] * c); m = e < d; d[m] = e[m]; t[m] = k + (u_[m] if k == 0 else c[m])
        w = np.zeros((len(P), len(NM)))
        for k, b in enumerate(bs):
            up = ss(t, k - .22, k + .22) if k else (np.ones(len(P)) if b == 'Body' else ss(t, -.10, .30)); dn = 1 - ss(t, k + .78, k + 1.22) if k < len(bs) - 1 else 1; w[:, ix[b]] += up * dn
        if bs[0] != 'Body': w[:, 0] = np.clip(1 - w.sum(1), 0, 1)
        CD.append(d); CW.append(w)
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import dijkstra
    up_, wi, wv = np.unique(P, axis=0, return_index=True, return_inverse=True); wv = wv.ravel(); tw = wv[T]; e_ = np.concatenate([tw[:, [0, 1]], tw[:, [1, 2]], tw[:, [2, 0]]]); CD = np.stack(CD)[:, wi]; o_ = np.sort(CD, 0); lb_ = CD.argmin(0); core = (o_[0] < .95) & (o_[1] > 1.5 * o_[0])
    _, _, src = dijkstra(coo_matrix((np.linalg.norm(up_[e_[:, 0]] - up_[e_[:, 1]], axis=1) + 1e-6, (e_[:, 0], e_[:, 1])), shape=(len(up_),) * 2).tocsr(), directed=False, indices=np.flatnonzero(core), min_only=True, return_predecessors=True)   # uzuv etiketi yüzey üzerinden yayılır: kıskaçla ön bacak karışmaz
    lab = np.where(src >= 0, lb_[src], lb_)[wv]; tl = lab[T]; k_ = [c[2][0] for c in CH]; bad = np.array([len({x for x in t if x}) > 1 for t in tl]); print('köprü', bad.sum()); T = T[~bad]; W = np.stack(CW)[lab, np.arange(len(P))]; print('çekirdek', core.mean().round(2), 'kopuk', (src < 0).mean().round(3))
    hd = ss(P[:, 2], .30, .40) * (np.abs(P[:, 0]) < .11); W[:, 1] = W[:, 0] * hd; W[:, 0] *= 1 - hd
    tw = wv[T]; e_ = np.concatenate([tw[:, [0, 1]], tw[:, [1, 2]], tw[:, [2, 0]]]); wi = wv; G = coo_matrix((np.ones(len(e_) * 2), (np.r_[e_[:, 0], e_[:, 1]], np.r_[e_[:, 1], e_[:, 0]])), shape=(len(up_),) * 2).tocsr(); G.data[:] = 1; dg = np.asarray(G.sum(1)).ravel().clip(1)
    WW = np.zeros((len(up_), len(NM))); WW[wi] = W
    for _ in range(4): WW = .5 * WW + .5 * (G @ WW) / dg[:, None]
    W = WW[wi]; B0 = np.array(BN[0][2]); GA = {('L', 1): 0, ('R', 2): 0, ('L', 3): 0, ('R', 1): .5, ('L', 2): .5, ('R', 3): .5}
else:
    b = open(a.orig, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + n]); at = g['meshes'][0]['primitives'][0]['attributes']
    def acc(i, dt, k): A = g['accessors'][i]; V = g['bufferViews'][A['bufferView']]; o = 28 + n + V.get('byteOffset', 0) + A.get('byteOffset', 0); return np.frombuffer(b, dt, A['count'] * k, o).reshape(-1, k)
    P0 = acc(at['POSITION'], 'f4', 3).astype(float); J0 = acc(at['JOINTS_0'], 'u1', 4); W0 = acc(at['WEIGHTS_0'], 'f4', 4); sk = g['skins'][0]; off = np.array([(P0[:, 0].min() + P0[:, 0].max()) / 2, P0[:, 1].min(), (P0[:, 2].min() + P0[:, 2].max()) / 2])
    from scipy.spatial import cKDTree
    dd, q = cKDTree(P0 - off).query(P); print('eşleşme hatası', dd.max().round(5)); ib = acc(sk['inverseBindMatrices'], 'f4', 16).reshape(-1, 4, 4).transpose(0, 2, 1); jp = {g['nodes'][k]['name'][5:]: np.linalg.inv(ib[i])[:3, 3] - off for i, k in enumerate(sk['joints'])}; jn = [g['nodes'][k]['name'][5:] for k in sk['joints']]
    par = {g['nodes'][c]['name'][5:]: g['nodes'][k]['name'][5:] for k in sk['joints'] for c in g['nodes'][k].get('children', [])}; par.update({'002': None, '003': '002', '001': '003', '000': '001', '005': '001'})
    order = ['002']
    while len(order) < len(jn): order += [k for k in jn if k not in order and par.get(k) in order]
    BN = [(k, par[k], jp[k]) for k in order]; NM = order; ix = {k: i for i, k in enumerate(NM)}; W = np.zeros((len(P), len(NM))); mp = np.array([ix[k] for k in jn])
    for c in range(4): np.add.at(W, (np.arange(len(P)), mp[J0[q, c]]), W0[q, c])
    B0 = jp['002']; GA = {}
    LG = {('L', 1): ('034', '033', '032', '031'), ('R', 1): ('028', '027', '026', '025'), ('L', 2): ('014', '013', '012', '011'), ('R', 2): ('020', '019', '018', '017')}
W /= W.sum(1, keepdims=True); JP = {k: np.array(p, float) for k, _, p in BN}
hump = lambda u, a_, b_, c_, d_: ss(u, a_, b_) * (1 - ss(u, c_, d_))
def akrep(name, D):
    t = np.linspace(0, D, int(round(D * 30)) + 1); u = t / D; w = 2 * np.pi * u; z = 0 * t; p = np.zeros((len(t), 3)); pi, ya, ro, hx = z.copy(), z.copy(), z.copy(), z.copy(); F = {k: np.tile(q[2], (len(t), 1)) for k, q in LG.items()}; nT = len(TAIL) - 1
    tx = [.022 * np.sin(w - .45 * i) for i in range(nT)]; tz = [.02 * np.sin(w - .5 * i + 1) for i in range(nT)]; ar = {s: [z.copy(), z.copy(), z.copy()] for s in 'LR'}   # kıskaç: yana açma (y), kaldırma (x), bilek
    if name == 'Idle':
        p[:, 1] = .010 * np.sin(2 * w); ya += .02 * np.sin(w)
        for s, o in (('L', 0), ('R', 2.2)): ar[s][0] = .07 * np.sin(w + o); ar[s][1] = -.05 + .05 * np.sin(2 * w + o); ar[s][2] = .10 * np.sin(2 * w + o + .8)
    elif name in ('Walk', 'Run'):
        st, li, du = (.24, .10, .6) if name == 'Walk' else (.34, .14, .5)
        for (s, i), q in LG.items(): f = (u + GA[s, i]) % 1; sw = np.clip((f - du) / (1 - du), 0, 1); e = sw * sw * (3 - 2 * sw); F[s, i][:, 2] += np.where(f < du, st * (.5 - f / du), st * (e - .5)); F[s, i][:, 1] += li * np.sin(np.pi * sw)
        p[:, 1] = .012 * np.cos(2 * w) + .015; ro += .03 * np.sin(w); ya += .035 * np.cos(w); tz = [.035 * np.sin(w - .4 * i) for i in range(nT)]
        for s, o in (('L', 0), ('R', np.pi)): ar[s][0] = .08 * np.sin(w + o); ar[s][1] = -.16 + .05 * np.sin(w + o)
    elif name == 'Atk':   # kuyrukla iğneleme
        r = hump(u, 0, .38, .46, .56); h = hump(u, .46, .58, .70, 1); pi += -.10 * r + .16 * h; p[:, 1] = .03 * r + .04 * h; p[:, 2] = -.08 * r + .14 * h
        for i in range(nT): tx[i] = tx[i] - (.07 if i < 5 else -.02) * r + ((.36, .32, .26, .20, .12)[i] if i < 5 else -.26) * h
        for s, x in (('L', 1), ('R', -1)): ar[s][0] = x * (.35 * r + .30 * h); ar[s][1] = -.30 * r - .10 * h
    elif name == 'Atk2':   # iki kıskaçla kapma
        r = hump(u, 0, .40, .46, .56); h = hump(u, .46, .58, .68, 1); pi += -.16 * r + .10 * h; p[:, 1] = .05 * r; p[:, 2] = -.10 * r + .20 * h; hx = .1 * h
        for s, x in (('L', 1), ('R', -1)): ar[s][0] = x * (.65 * r - .22 * h); ar[s][1] = -.55 * r - .12 * h; ar[s][2] = -.25 * r + .2 * h
    elif name == 'Hit':
        h = hump(u, 0, .2, .3, 1); pi += -.12 * h; p[:, 2] = -.10 * h; ro += .06 * h * np.sin(u * 14); tx = [v - .05 * h for v in tx]
        for s in 'LR': ar[s][1] = -.3 * h
    elif name == 'Roar':
        r = hump(u, 0, .22, .80, 1); sh = np.sin(t * 34) * r; pi += -.24 * r; p[:, 1] = .08 * r; ya += .012 * sh; tx = [v - .055 * r + .012 * np.sin(t * 34 - i) * r for i, v in enumerate(tx)]
        for s, x in (('L', 1), ('R', -1)): ar[s][0] = x * .55 * r; ar[s][1] = -.70 * r + .04 * sh; ar[s][2] = -.2 * r + .2 * r * np.sin(t * 16)
    else:   # Death: bacaklar çözülür, gövde yere çöker, kuyruk yana yıkılır
        c = ss(u, .12, .55); st = np.sin(u * 26) * hump(u, 0, .06, .3, .5); ro += .10 * st + .10 * c; p[:, 1] = -.185 * c + .02 * np.sin(np.pi * np.clip((u - .55) / .15, 0, 1)); e = ss(u, .25, .80)
        for i in range(nT): tx[i] = tx[i] * (1 - c) - (.13 if i < 6 else .05) * e; tz[i] = tz[i] * (1 - c) + .12 * e
        for (s, i), q in LG.items(): F[s, i] += np.outer(c, [(.10 if s == 'L' else -.10), 0, (.06, .0, -.06)[i - 1]])
        for s, x in (('L', 1), ('R', -1)): ar[s][0] = x * .25 * c; ar[s][1] = .10 * c
    RB = Ry(ya) @ Rx(pi) @ Rz(ro); R = {'Body': quat(RB), 'Head': quat(Rx(hx))}
    for i in range(nT): R[f'T{i}'] = quat(Rz(tz[i]) @ Rx(tx[i]))
    for s in 'LR': y_, x_, b_ = ar[s]; R['Arm' + s] = quat(Ry(y_) @ Rx(x_)); R['Fore' + s] = quat(Ry(y_ * .3) @ Rx(b_ * .5)); R['Claw' + s] = quat(Rx(b_) @ Ry(-y_ * .35))
    for (s, i), q in LG.items(): gt = np.einsum('nji,nj->ni', RB, F[s, i] - B0 - p) + B0; A, B = solve(*q, gt); R[f'A{i}{s}'] = quat(A); R[f'B{i}{s}'] = quat(tr(A) @ B)
    return t, R, p + B0
def domuz(name, D):
    t = np.linspace(0, D, int(round(D * 30)) + 1); u = t / D; w = 2 * np.pi * u; z = 0 * t; p = np.zeros((len(t), 3)); pi, ya, ro = z.copy(), z.copy(), z.copy(); hx, hy, jw, tl, ch = (z.copy() for _ in range(5)); ft = {k: [np.zeros((len(t), 3)), z.copy()] for k in LG}   # baş, çene, kuyruk, göğüs
    if name == 'Idle': p[:, 1] = .012 * np.sin(w) - .012; ch = .018 * np.sin(w + .5); hx = .05 * np.sin(w - .5) + .02 * np.sin(3 * w); hy = .10 * np.sin(w * .5 * 2 + 1); jw = .05 + .05 * np.sin(2 * w); tl = .3 * np.sin(3 * w)
    elif name in ('Walk', 'Run'):
        run = name == 'Run'; st, li, du = (.42, .13, .60) if not run else (.72, .24, .42); G = {('L', 1): .5, ('R', 1): 0, ('L', 2): .25, ('R', 2): .75} if not run else {('L', 1): .52, ('R', 1): .42, ('L', 2): .10, ('R', 2): 0}
        for k in LG: f = (u + G[k]) % 1; sw = np.clip((f - du) / (1 - du), 0, 1); e = sw * sw * (3 - 2 * sw); ft[k][0][:, 2] = np.where(f < du, st * (.5 - f / du), st * (e - .5)); ft[k][0][:, 1] = li * np.sin(np.pi * sw); ft[k][1] = .55 * np.sin(np.pi * sw) * (1 if run else .7) - .0 * f
        if run: p[:, 1] = .05 * np.sin(w + 1.9) + .01; pi += .075 * np.sin(w + .4); hx = -.10 * np.sin(w + .2) + .05; ch = .05 * np.sin(w + .9); jw = .16 + .08 * np.sin(w)
        else: p[:, 1] = .015 * np.cos(2 * w); ro += .025 * np.sin(w); ya += .02 * np.cos(w); hx = .05 * np.sin(2 * w); hy = .04 * np.sin(w); jw = .06 + 0 * t
        tl = .35 * np.sin(2 * w)
    elif name == 'Atk':   # dişleriyle aşağıdan yukarı savurma
        r = hump(u, 0, .36, .44, .54); h = hump(u, .44, .58, .70, 1); p[:, 2] = -.16 * r + .24 * h; p[:, 1] = -.07 * r + .03 * h; pi += .07 * r - .10 * h; hx = .34 * r - .62 * h; ch = .06 * r - .10 * h; hy = .15 * r - .25 * h; jw = .10 * r + .38 * h; tl = .5 * h
    elif name == 'Atk2':   # iki ön ayakla şahlanıp yere vurma
        r = hump(u, 0, .40, .50, .60); h = hump(u, .52, .60, .72, 1); pi += -.38 * r + .06 * h; p[:, 1] = .06 * r - .05 * h; p[:, 2] = -.08 * r + .06 * h; hx = -.12 * r + .22 * h; jw = .42 * r + .15 * h
        for s in 'LR': ft[s, 1][0] += np.stack([z, .62 * r, .10 * r + .06 * h], 1); ft[s, 1][1] = .75 * r
    elif name == 'Hit': h = hump(u, 0, .2, .3, 1); p[:, 2] = -.10 * h; p[:, 1] = -.03 * h; hx = -.20 * h; hy = .30 * h; ro += .05 * h * np.sin(u * 13); jw = .25 * h
    elif name == 'Roar': r = hump(u, 0, .2, .82, 1); sh = np.sin(t * 36) * r; p[:, 1] = -.03 * r; p[:, 2] = .04 * r; pi += -.05 * r; hx = -.42 * r + .02 * sh; hy = .10 * r * np.sin(t * 5); jw = (.50 + .05 * np.sin(t * 36)) * r; ch = -.05 * r; tl = .4 * sh
    else:   # Death: sendeler, yana devrilir
        s_ = np.sin(u * 22) * hump(u, 0, .05, .25, .4); r = ss(u, .22, .58); b_ = np.sin(np.pi * np.clip((u - .58) / .14, 0, 1)); ro += .08 * s_ + 1.42 * r - .05 * b_; p[:, 1] = -.42 * r + .10 * np.sin(np.pi * np.clip((u - .22) / .36, 0, 1)); p[:, 0] = -.45 * r; hx = .20 * r; hy = -.12 * r; jw = .28 * r
    RB = Ry(ya) @ Rx(pi) @ Rz(ro); R = {'002': quat(RB)}; C = {'008': Rx(ch * .5), '007': Rx(ch * .5)}; R.update({k: quat(v) for k, v in C.items()}); R['006'] = quat(Rx(hx * .25)); R['023'] = quat(Ry(hy * .5) @ Rx(hx * .35)); R['022'] = quat(Ry(hy * .5) @ Rx(hx * .30)); R['021'] = quat(Rx(hx * .10)); R['039'] = quat(Rx(jw)); R['000'] = quat(Ry(tl))
    die = ss(u, .20, .45) if name == 'Death' else z
    for k, (na, nb, nc, nd) in LG.items():
        front = k[1] == 1; A0, K0, E0 = JP[na], JP[nb], JP[nc]; off_, pit = ft[k]; piv = JP[nd] + 0; piv[1] = 0; RF = Rx(pit * (1 if front else 1)); wr = piv + off_ + np.einsum('nij,j->ni', RF, E0 - piv)   # ayak ucu etrafında bilek
        # kök kemiğin gövdeyle taşınan yeri: ata zinciri (göğüs hareketi) dahil
        chain = []; q_ = par[na]
        while q_: chain.append(q_); q_ = par[q_]
        RW = RB.copy(); org = np.tile(B0, (len(t), 1)) + p; prev = '002'
        for c_ in reversed(chain[:-1]): org = org + np.einsum('nij,j->ni', RW, JP[c_] - JP[prev]); RW = RW @ (C[c_] if c_ in C else Rx(hx * .25) if c_ == '006' else np.tile(X3, (len(t), 1, 1))); prev = c_
        gt = np.einsum('nji,nj->ni', RW, wr - org) + JP[prev]
        if name == 'Death': tw_ = E0 + np.array([0, .05, .10 if front else -.10]) + np.stack([z, .03 * np.sin(t * 24) * (1 - ss(u, .8, 1)), z], 1); gt = gt * (1 - die[:, None]) + tw_ * die[:, None]
        A, B = solve(A0, K0, E0, gt); R[na] = quat(A); R[nb] = quat(tr(A) @ B); foot = tr(RW) @ RF; foot = tr(B) @ foot; R[nc] = quat(foot) if name != 'Death' else quat(np.tile(X3, (len(t), 1, 1)))
        if name == 'Death': dq = quat(foot); m = 1 - die[:, None]; R[nc] = nz(dq * np.where(dq[:, 3:] < 0, -1, 1) * m + np.array([0, 0, 0, 1.]) * (1 - m))
    return t, R, p + B0
fn = akrep if a.kind == 'akrep' else domuz; DUR = {'Idle': 3.0, 'Walk': .95, 'Run': .55, 'Atk': 1.0, 'Atk2': 1.1, 'Hit': .5, 'Roar': 1.8, 'Death': 1.8}
o = M.Out(j, im); ms = o.mesh(P, N, U, T, W); nodes, skn = o.skin([(('b' + k) if k[0] == '0' else k, ('b' + p if p and p[0] == '0' else p), v) for k, p, v in BN]); an = []
for n_, D in DUR.items(): t, R, ps = fn(n_, D); an.append(o.anim(n_, t, {('b' + k) if k[0] == '0' else k: v for k, v in R.items()}, ps))
o.write(a.dst, nodes, [ms], skins=skn, animations=an); print(len(T), 'üçgen', len(BN), 'kemik')
