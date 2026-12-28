# Meshy örümceğine iskelet (gövde, karın, dişler, 8 bacak x 3 kemik), deri ağırlığı ve ters kinematikli klipler ekler: ayaklar yere basar, gövde üstünde hareket eder.
# Klipler: Idle, Walk, Run, Atk (iki ön bacakla ezme), Spit (karnı kıvırıp zehir püskürtme), Hit, Roar (tehdit duruşu), Death (sırtüstü düşüp bacak toplama).
# Kullanım: python3 tools/spiderrig.py ara.glb client/models/mobs/zumrut_orumcek.glb [--tris 60000]
import argparse, numpy as np, meshyout as M
ap = argparse.ArgumentParser(); ap.add_argument('src'); ap.add_argument('dst'); ap.add_argument('--tris', type=int, default=60000); a = ap.parse_args()
j, im, P, N, U, T = M.read(a.src); P, N, U, T = M.simplify(P, N, U, T, a.tris); P = P.astype(float)
# bacaklar (sol taraf +x): kök, diz, bilek, uç — modelden jeodezik yolla ölçüldü
LEG = {1: [(.145, .24, .36), (.335, .40, .56), (.44, .16, .80), (.44, .0, .82)], 2: [(.175, .25, .21), (.565, .45, .305), (.88, .17, .42), (.89, .0, .43)], 3: [(.18, .24, .09), (.565, .38, .085), (.765, .16, .08), (.76, .0, .07)], 4: [(.20, .25, -.03), (.56, .37, -.23), (.74, .16, -.355), (.73, .0, -.35)]}
B0 = np.array([0, .27, .15]); BN = [('Body', None, B0), ('Abdomen', 'Body', (0, .30, -.03)), ('Head', 'Body', (0, .24, .30))] + [(f'Fang{s}', 'Head', (.05 * x, .20, .40)) for s, x in (('L', 1), ('R', -1))]
JL = {}
for s, x in (('L', 1), ('R', -1)):
    for i in LEG:
        q = np.array(LEG[i], float) * [x, 1, 1]; JL[s, i] = q; BN += [(f'A{i}{s}', 'Body', q[0]), (f'B{i}{s}', f'A{i}{s}', q[1]), (f'C{i}{s}', f'B{i}{s}', q[2])]
NM = [b[0] for b in BN]; ix = {k: i for i, k in enumerate(NM)}; ss = lambda v, lo, hi: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(v, float) - lo) / (hi - lo), 0, 1))
W = np.zeros((len(P), len(NM))); best = np.full(len(P), 9.0); X = P[:, [0, 2]]; sel = {}
for key, q in JL.items():   # üstten bakışta en yakın bacak çizgisi; t: çizgi boyunca konum
    L = q[:, [0, 2]]; d = np.full(len(P), 9.0); t = np.zeros(len(P))
    for k in range(2):
        A, B = L[k], L[k + 1]; v = B - A; u = np.clip(((X - A) @ v) / (v @ v), 0 if k else -9, 1 if k == 0 else 1.4); e = np.linalg.norm(X - A - np.clip(u, 0, 1.4)[:, None] * v, axis=1); m = e < d; d[m] = e[m]; t[m] = k + u[m]
    sel[key] = (d, t); best = np.minimum(best, d)
body = np.ones(len(P)); abd_line = (P[:, 2] < .02) & (P[:, 1] > .25 + .10 * np.clip((np.abs(P[:, 0]) - .2) / .15, 0, 1)) & (np.abs(P[:, 0]) < .34) & (np.hypot(P[:, 0] / .335, (P[:, 2] + .36) / .42) < 1.0)
for (s, i), (d, t) in sel.items():
    m = (d == best) & (d < .11) & (t > 0) & ~abd_line; full = ss(t, .02, .22); b_ = ss(t, .90, 1.08); c_ = ss(t, 1.86, 2.0)
    W[m, ix[f'A{i}{s}']] = (full * (1 - b_))[m]; W[m, ix[f'B{i}{s}']] = (b_ * (1 - c_))[m]; W[m, ix[f'C{i}{s}']] = (b_ * c_)[m]; body[m] = 1 - full[m]
ab = np.where(abd_line, np.maximum(ss(-P[:, 2], -.03, .06), ss(np.hypot(P[:, 0], P[:, 1] - .3), .16, .24)), ss(-P[:, 2], .0, .10)); hd = ss(P[:, 2], .27, .36) * (1 - ab); fg = ss(P[:, 2], .40, .46) * ss(-P[:, 1], -.24, -.17) * (np.abs(P[:, 0]) < .2)
W[:, ix['Abdomen']] = body * ab; W[:, ix['FangL']] = body * hd * fg * (P[:, 0] > 0); W[:, ix['FangR']] = body * hd * fg * (P[:, 0] <= 0); W[:, ix['Head']] = body * hd * (1 - fg); W[:, 0] = body * (1 - ab) * (1 - hd); W /= W.sum(1, keepdims=True)
# ---- kinematik ----
def Rx(t): c, s, z, o = np.cos(t), np.sin(t), 0 * t, 0 * t + 1; return np.stack([o, z, z, z, c, -s, z, s, c], -1).reshape(-1, 3, 3)
def Ry(t): c, s, z, o = np.cos(t), np.sin(t), 0 * t, 0 * t + 1; return np.stack([c, z, s, z, o, z, -s, z, c], -1).reshape(-1, 3, 3)
def Rz(t): c, s, z, o = np.cos(t), np.sin(t), 0 * t, 0 * t + 1; return np.stack([c, -s, z, s, c, z, z, z, o], -1).reshape(-1, 3, 3)
def quat(R):
    out = np.empty((len(R), 4))
    for i, m in enumerate(R):
        t = np.trace(m); k = np.argmax([t, m[0, 0], m[1, 1], m[2, 2]])
        if k == 0: s = np.sqrt(1 + t) * 2; q = [(m[2, 1] - m[1, 2]) / s, (m[0, 2] - m[2, 0]) / s, (m[1, 0] - m[0, 1]) / s, s / 4]
        elif k == 1: s = np.sqrt(1 + m[0, 0] - m[1, 1] - m[2, 2]) * 2; q = [s / 4, (m[0, 1] + m[1, 0]) / s, (m[0, 2] + m[2, 0]) / s, (m[2, 1] - m[1, 2]) / s]
        elif k == 2: s = np.sqrt(1 + m[1, 1] - m[0, 0] - m[2, 2]) * 2; q = [(m[0, 1] + m[1, 0]) / s, s / 4, (m[1, 2] + m[2, 1]) / s, (m[0, 2] - m[2, 0]) / s]
        else: s = np.sqrt(1 + m[2, 2] - m[0, 0] - m[1, 1]) * 2; q = [(m[0, 2] + m[2, 0]) / s, (m[1, 2] + m[2, 1]) / s, s / 4, (m[1, 0] - m[0, 1]) / s]
        out[i] = q
        if i and out[i] @ out[i - 1] < 0: out[i] *= -1
    return out
nz = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-9)
def frame(d, n): d = nz(d); n = nz(n - (n * d).sum(-1, keepdims=True) * d); return np.stack([d, n, np.cross(d, n)], -1)
def solve(q, tgt):   # gövde uzayında hedefe iki kemikli ters kinematik; diz hep yukarıda
    R0, K0, E0 = q[0], q[1], q[3]; la, lb = np.linalg.norm(K0 - R0), np.linalg.norm(E0 - K0); D = tgt - R0; L = np.clip(np.linalg.norm(D, axis=1), abs(la - lb) + .02, (la + lb) * .995); d = nz(D); up = np.tile([0., 1, 0], (len(D), 1)); out_ = np.tile(nz(np.array([q[1][0], .25, (q[1] - q[0])[2]])), (len(D), 1)); up = nz(up + .35 * out_)
    n = nz(np.cross(d, up)); u = np.cross(n, d); ca = np.clip((la * la + L * L - lb * lb) / (2 * la * L), -1, 1); K = R0 + la * (d * ca[:, None] + u * np.sqrt(1 - ca * ca)[:, None]); E = R0 + d * L[:, None]
    n0 = np.cross(nz(E0 - R0), up[0]); n0 = nz(n0); FA0 = frame((K0 - R0)[None], n0[None]); FB0 = frame((E0 - K0)[None], n0[None]); RA = frame(K - R0, n) @ FA0.transpose(0, 2, 1); RB = frame(E - K, n) @ FB0.transpose(0, 2, 1)
    return quat(RA), quat(RA.transpose(0, 2, 1) @ RB)
GA = {('L', 1): 0, ('R', 2): 0, ('L', 3): 0, ('R', 4): 0, ('R', 1): .5, ('L', 2): .5, ('R', 3): .5, ('L', 4): .5}
def clip(name, D, fr=30):
    t = np.linspace(0, D, int(round(D * fr)) + 1); u = t / D; w = 2 * np.pi * u; z = 0 * t; p = np.zeros((len(t), 3)); pi, ya, ro = z.copy(), z.copy(), z.copy(); ab = [z.copy(), z.copy()]; hx, fn = z.copy(), z.copy(); F = {k: np.tile(q[3], (len(t), 1)).astype(float) for k, q in JL.items()}
    if name == 'Idle':
        p[:, 1] = .012 * np.sin(2 * w) - .01; ro += .02 * np.sin(w); ya += .025 * np.sin(w + 1); pi += .015 * np.sin(2 * w + .5); ab[0] = .05 * np.sin(2 * w - .6); ab[1] = .04 * np.sin(w); hx = .05 * np.sin(2 * w + 1); fn = .18 * np.clip(np.sin(4 * w), 0, 1)
        for k, a0 in ((('L', 1), .15), (('R', 1), .62)): h = np.sin(np.pi * np.clip((u - a0) / .16, 0, 1)); F[k] += np.stack([z, .10 * h, .05 * h], 1)
    elif name in ('Walk', 'Run'):
        st, li, du = (.26, .13, .62) if name == 'Walk' else (.38, .18, .5)
        for (s, i), q in JL.items():
            f = (u + GA[s, i] + .04 * i) % 1; sw = np.clip((f - du) / (1 - du), 0, 1); e = sw * sw * (3 - 2 * sw); F[s, i][:, 2] += np.where(f < du, st * (.5 - f / du), st * (e - .5)); F[s, i][:, 1] += li * np.sin(np.pi * sw)
        p[:, 1] = .015 * np.cos(2 * w) + (.01 if name == 'Run' else 0); ro += .035 * np.sin(w); ya += .03 * np.cos(w); pi += .02 * np.sin(2 * w); ab[0] = .05 * np.sin(2 * w - .9); ab[1] = -.06 * np.sin(w - .5); hx = .03 * np.sin(2 * w)
    elif name in ('Atk', 'Roar'):
        if name == 'Atk': r = ss(u, 0, .42) * (1 - ss(u, .50, .60)); h = ss(u, .50, .60) * (1 - ss(u, .72, 1))
        else: r = ss(u, 0, .22) * (1 - ss(u, .80, 1)); h = z
        sh = np.sin(t * 38) * r * (.03 if name == 'Roar' else .008); pi += -.42 * r + .16 * h; p[:, 1] = .10 * r - .06 * h; p[:, 2] = -.10 * r + .22 * h; ab[0] = .25 * r - .22 * h; hx = -.15 * r + .2 * h; fn = -.7 * r + .35 * h + sh * 4
        for s, x in (('L', 1), ('R', -1)):
            F[s, 1] += np.stack([x * (.02 * r - .12 * h), .72 * r + 0 * h + sh, -.20 * r + .24 * h], 1); F[s, 2] += np.stack([x * -.08 * r, (.42 if name == 'Roar' else .16) * r + sh, .16 * r + .05 * h], 1)
    elif name == 'Spit':
        r = ss(u, 0, .4) * (1 - ss(u, .46, .56)); h = ss(u, .46, .56) * (1 - ss(u, .7, 1)); pi += -.16 * r + .22 * h; p[:, 1] = -.05 * r + .06 * h; p[:, 2] = -.12 * r + .10 * h; ab[0] = -.30 * r + .45 * h; hx = -.2 * r + .1 * h; fn = -.3 * r - .7 * h
    elif name == 'Hit':
        h = ss(u, 0, .22) * (1 - ss(u, .3, 1)); pi += -.14 * h; ro += .10 * h * np.sin(u * 14); p[:, 2] = -.12 * h; p[:, 1] = -.05 * h; ab[0] = .16 * h; fn = -.4 * h
        for s, x in (('L', 1), ('R', -1)): F[s, 1] += np.stack([z, .14 * h, -.08 * h], 1)
    else:   # Death: sendeler, sırtüstü devrilir, bacaklar içeri toplanır
        r = ss(u, .18, .52); c = ss(u, .40, .85); st = np.sin(u * 30) * ss(u, 0, .08) * (1 - r); ro += np.pi * .97 * r + .10 * st; p[:, 1] = -.05 * ss(u, 0, .15) + .42 * np.sin(np.pi * np.clip((u - .18) / .34, 0, 1)) + .16 * r; p[:, 0] = -.18 * r; ab[0] = -.15 * c; fn = -.5 * r; hx = .2 * c
    RB = Ry(ya) @ Rx(pi) @ Rz(ro); R = {'Body': quat(RB), 'Abdomen': quat(Ry(ab[1]) @ Rx(ab[0])), 'Head': quat(Rx(hx)), 'FangL': quat(Rz(-fn * .5) @ Rx(fn * .5)), 'FangR': quat(Rz(fn * .5) @ Rx(fn * .5))}
    for k, q in JL.items():
        g = np.einsum('nji,nj->ni', RB, F[k] - B0 - p) + B0
        if name == 'Death': s_ = 1 if k[0] == 'L' else -1; rest = q[3]; cur = np.array([rest[0] * .30, -.10 + .02 * k[1], .14 + (rest[2] - .14) * .45]); v = ss(u, .20, .36)[:, None]; g = g * (1 - v) + (rest * (1 - c[:, None]) + cur * c[:, None] + np.stack([z, .03 * np.sin(t * 26 + k[1]) * (1 - ss(u, .8, 1)), z], 1)) * v
        R[f'A{k[1]}{k[0]}'], R[f'B{k[1]}{k[0]}'] = solve(q, g)
    return t, R, p + B0
o = M.Out(j, im); ms = o.mesh(P, N, U, T, W); nodes, sk = o.skin(BN); an = [o.anim(n, *clip(n, D)) for n, D in (('Idle', 3.0), ('Walk', .9), ('Run', .55), ('Atk', 1.0), ('Spit', 1.0), ('Hit', .5), ('Roar', 1.8), ('Death', 1.8))]
o.write(a.dst, nodes, [ms], skins=sk, animations=an); print(len(T), 'üçgen')
