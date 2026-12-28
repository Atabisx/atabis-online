# Tek dosyada yan yana duran Meshy eşyalarını (8 iksir şişesi) ayrı GLB'lere böler. Her şişenin doku parçaları kendi küçük atlasına yeniden dizilir:
# renk, metal/pürüz, normal ve parıltı aynen kopyalanır (yeniden boyama yok), dosyalar küçük kalır.
# Girdi: meshypet.py --tex2 2048 çıktısı. Kullanım: python3 tools/bottles.py ara.glb client/models/items [--tris 7000] [--size 1024]
import argparse, io, numpy as np, meshyout as M
from PIL import Image
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
ap = argparse.ArgumentParser(); ap.add_argument('src'); ap.add_argument('out'); ap.add_argument('--tris', type=int, default=7000); ap.add_argument('--size', type=int, default=1024); ap.add_argument('--names', default='', help='üst sıra;alt sıra (virgülle): başka eşya sayfaları için'); ap.add_argument('--xs', default='-.53,0,.52'); ap.add_argument('--y', type=float, default=.61); a = ap.parse_args()
j, im, P, N, U, T = M.read(a.src); tex = [np.asarray(Image.open(io.BytesIO(d)).convert('RGB').resize((2048, 2048), Image.LANCZOS)) for _, d in im]; S = 2048
NAMES = [['iksir_mana', 'iksir_hiz', 'iksir_tasderi', 'iksir_yesil_kristal'], ['iksir_guc', 'iksir_can', 'iksir_ruzgar', 'iksir_kalp']]   # üst sıra, alt sıra (soldan sağa)
if a.names: NAMES = [r_.split(',') for r_ in a.names.split(';')]
XS = [-9] + [float(v) for v in a.xs.split(',')] + [9]; c = P[T].mean(1)
for row in (0, 1):
    for col in range(len(XS) - 1):
        x0 = XS; k = (c[:, 0] > x0[col]) & (c[:, 0] < x0[col + 1]) & ((c[:, 1] > a.y) == (row == 0))
        if not k.any(): continue
        us, t = np.unique(T[k], return_inverse=True); t = t.reshape(-1, 3); p, n, u = P[us], N[us], U[us] / 65535.0
        q = np.round(u * 65535).astype(np.int64); _, w = np.unique(q[:, 0] << 16 | q[:, 1], return_inverse=True); m = w.max() + 1; ni, li = connected_components(coo_matrix((np.ones(2 * len(t)), (w[t][:, :2].ravel(), w[t][:, 1:].ravel())), shape=(m, m)), directed=False); isl = li[w]
        px = u * S; lo = np.full((ni, 2), 1e9); hi = np.full((ni, 2), -1e9); np.minimum.at(lo, isl, px); np.maximum.at(hi, isl, px); lo = np.floor(lo).astype(int) - 2; wh = np.ceil(hi).astype(int) + 2 - lo; od = np.lexsort((-wh[:, 0], -wh[:, 1]))
        W = int(max(np.sqrt((wh[:, 0] * wh[:, 1]).sum()) * 1.04, wh.max())); pos = np.zeros((ni, 2), int); x = y = h = 0   # raf dizimi
        for i in od:
            if x + wh[i, 0] > W: x = 0; y += h; h = 0
            pos[i] = x, y; x += wh[i, 0]; h = max(h, wh[i, 1])
        A = max(W, y + h); atl = [np.zeros((A, A, 3), 'u1') + (np.array([128, 128, 255], 'u1') if z == 2 else 0) for z in range(len(tex))]
        for i in range(ni):
            sx = np.clip(np.arange(lo[i, 0], lo[i, 0] + wh[i, 0]), 0, S - 1); sy = np.clip(np.arange(lo[i, 1], lo[i, 1] + wh[i, 1]), 0, S - 1)
            for z in range(len(tex)): atl[z][pos[i, 1]:pos[i, 1] + wh[i, 1], pos[i, 0]:pos[i, 0] + wh[i, 0]] = tex[z][np.ix_(sy, sx)]
        nu = (px - lo[isl] + pos[isl]) / A; ims = []
        for z, q_ in enumerate(atl): b = io.BytesIO(); Image.fromarray(q_).resize((min(A, a.size if z in (0, 3) else a.size // 2),) * 2, Image.LANCZOS).save(b, 'WEBP', quality=90, method=6); ims.append(('image/webp', b.getvalue()))
        p2, n2, u2, t2 = M.simplify(p, n, np.round(nu * 65535).astype('u2'), t, a.tris); mn, mx = p2.min(0), p2.max(0); p2 = p2 - [(mn[0] + mx[0]) / 2, mn[1], (mn[2] + mx[2]) / 2]
        o = M.Out(j, ims); print(NAMES[row][col], 'ada', ni, 'atlas', A, len(t2), 'üçgen'); o.write(f'{a.out}/{NAMES[row][col]}.glb', [{'mesh': 0}], [o.mesh(p2, n2, u2, t2)])
