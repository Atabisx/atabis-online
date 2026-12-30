# "dark fantasy armour display" dosyası: zırh askıda, yanında standında katana. Askı ve stand atılır, zırh ile kılıç ayrı dosyaya yazılır.
# Kullanım: python3 tools/zirhayir.py ara.glb zirh_ara.glb client/models/items/ikiz_katana.glb      (ara.glb: meshypet.py çıktısı)
import sys, io, numpy as np, meshyout as M
from PIL import Image
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
j, im, P, N, U, T = M.read(sys.argv[1]); P = P.astype(float); _, w = np.unique(P, axis=0, return_inverse=True); w = w.ravel()
def comp(T): t = w[T]; n = w.max() + 1; return connected_components(coo_matrix((np.ones(2 * len(t)), (np.r_[t[:, 0], t[:, 1]], np.r_[t[:, 1], t[:, 2]])), (n, n)), directed=False)[1][t[:, 0]]
tx = np.asarray(Image.open(io.BytesIO(im[0][1])).convert('RGB')).astype(float); S = len(tx); uv = U[T].mean(1) / 65535 * (S - 1); col = tx[uv[:, 1].astype(int), uv[:, 0].astype(int)]; C = P[T].mean(1); x, y, z = C.T
grey = np.ptp(col, axis=1) < 26
l = comp(T); sw = np.zeros(len(T), bool)
for k in np.unique(l):
    m = l == k
    if m.sum() > 9000 and x[m].min() > .05 and y[m].max() < 1.6: sw = m   # kılıç + stand
# ---- kılıç: eksen hafif kavisli ----
ax = np.interp(y, [.03, .40, .8, 1.2, 1.35, 1.5], [.385, .435, .49, .54, .565, .60]); d = np.abs(x - ax); lim = np.where(y < .39, .034, np.where(y < .47, .088, np.where(y < .77, .046, np.where(y < .84, .032, .05))))
k = sw & (d < lim) & (y > .035) & ~((y > .385) & (y < .435) & (d > .036) & grey) & ~((y > .77) & (y < .84) & (np.abs(z - z[sw & (y > .84)].mean()) > .022)); lb = comp(T[k]); K = T[k][lb == np.bincount(lb).argmax()] if 0 else T[k][np.bincount(lb)[lb] > 60]
a, b = np.array([.388, .05, 0]), np.array([.545, 1.25, 0]); th = np.arctan2(b[0] - a[0], b[1] - a[1]); R = np.array([[np.cos(th), -np.sin(th), 0], [np.sin(th), np.cos(th), 0], [0, 0, 1]]); us = np.unique(K); Q, Nq = P @ R.T, N.astype(float) @ R.T; Q = Q - [(Q[us, 0].min() + Q[us, 0].max()) / 2, Q[us, 1].min(), (Q[us, 2].min() + Q[us, 2].max()) / 2]
def yaz(f, P, N, U, T, boy):
    ims = []
    for i, (m, d) in enumerate(im): s = io.BytesIO(); g = Image.open(io.BytesIO(d)).convert('RGB'); n = min(boy if i == 0 else boy // 2, g.size[0]); g.resize((n, n), Image.LANCZOS).save(s, 'WEBP', quality=90 if i == 0 else 86, method=6); ims.append(('image/webp', s.getvalue()))
    o = M.Out(j, ims); o.write(f, [{'mesh': 0}], [o.mesh(P, N, U, T)]); print(f, len(T), 'üçgen')
yaz(sys.argv[3], *M.simplify(Q, np.clip(Nq, -127, 127), U, K, 15000), 2048)
# ---- zırh: gri direk ve taban gider ----
X = -.148; dx = np.abs(np.abs(x - X) - .135)
direk = (y < .84) & (np.abs(x - X - .005) < .036) & (z > -.10) & (z < .03) & (grey | (y < .6) & (z > -.085)) | (y < .066) & ~((z > .05) & (dx < .06) & ~((y < .058) & grey & (z < .12)))
k = ~sw & ~direk; lb = comp(T[k]); T2 = T[k][np.bincount(lb)[lb] > 120]; Z = P.copy(); Z[:, 0] -= X; yaz(sys.argv[2], *M.simplify(Z, N, U, T2, 60000), 2048)
