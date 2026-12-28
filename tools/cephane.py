# Elemental Warlord Arsenal sayfasını hazırlar: 3 kılıç + 3 balta parça parça ayrılır, kılıçlar sapı alta gelecek biçimde çevrilir, aralarına boşluk konur; sonra tools/bottles.py --names ile tek tek dosyalanır.
# Kullanım: python3 tools/cephane.py ara.glb ayrik.glb
import sys, numpy as np, meshyout as M
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
j, im, P, N, U, T, *_ = M.read(sys.argv[1]); P = P.astype(float).copy(); N = N.copy(); up, w = np.unique(P, axis=0, return_inverse=True); w = w.ravel(); t = w[T]; e = np.concatenate([t[:, :2], t[:, 1:]]); _, l = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(len(up),) * 2), False)
c = np.bincount(l); own = np.full(len(c), -1); big = [b for b in np.argsort(-c)[:12] if np.ptp(up[l == b][:, 1]) > .6]; big.sort(key=lambda b: up[l == b][:, 0].mean()); trees = [cKDTree(up[l == b]) for b in big]; print('gövde', len(big))
for b in range(len(c)):
    q = up[l == b]; x = q[:, 0].mean(); own[b] = 3 + int(x > .125) + int(x > .315) if x > -.07 else int(np.argmin([tr.query(q)[0].min() for tr in trees]))
o = own[l][w]
for k in range(6):
    m = o == k
    if k < 3: P[m, 0] *= -1; P[m, 1] *= -1; N[m, 0] = -N[m, 0]; N[m, 1] = -N[m, 1]
    P[m, 0] += k * 2 - 5 - (P[m, 0].min() + P[m, 0].max()) / 2; P[m, 1] -= P[m, 1].min()
O = M.Out(j, im); O.write(sys.argv[2], [{'mesh': 0}], [O.mesh(P, N, U, T)]); print(np.bincount(o))
