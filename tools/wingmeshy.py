# Meshy kanat modeli (meshypet.py çıktısı) -> oyun kanadı: 'sol'/'sag' düğümleri kökten çırpılır, ortadaki süs (iskelet baş vb.) 'orta' düğümünde sabit kalır.
# Kullanım: python3 tools/wingmeshy.py ara.glb client/models/wings/ad.glb --height 1.7 [--box x0,x1,y0,y1] [--mid yarı_genişlik] [--root yükseklik_oranı] [--tris 40000]
#   --box: bir dosyada yan yana birkaç kopya varsa yalnız bu kutunun içindeki parça alınır.
import argparse, numpy as np, meshyout as M
ap = argparse.ArgumentParser(); ap.add_argument('src'); ap.add_argument('dst'); ap.add_argument('--height', type=float, default=1.7); ap.add_argument('--box', default=''); ap.add_argument('--mid', type=float, default=0); ap.add_argument('--root', type=float, default=-1); ap.add_argument('--tris', type=int, default=40000); a = ap.parse_args()
j, im, P, N, U, T = M.read(a.src)
if a.box:
    x0, x1, y0, y1 = map(float, a.box.split(',')); q = P[T]; T = T[((q[:, :, 0] > x0) & (q[:, :, 0] < x1) & (q[:, :, 1] > y0) & (q[:, :, 1] < y1)).all(1)]; us, T = np.unique(T, return_inverse=True); T = T.reshape(-1, 3); P, N, U = P[us], N[us], U[us]
P, N, U, T = M.simplify(P, N, U, T, a.tris); lo, hi = P.min(0), P.max(0); s = float(a.height / (hi[1] - lo[1])); P = (P - [(lo[0] + hi[0]) / 2, 0, 0]) * s
near = np.abs(P[:, 0]) < max(.05, a.mid * s); ry = (lo[1] + a.root * (hi[1] - lo[1])) * s if a.root >= 0 else float(np.median(P[near, 1])); P = P - [0, ry, float(np.median(P[near, 2]))]; w = a.mid * s; cx = P[T][:, :, 0].mean(1); o = M.Out(j, im); nodes, meshes = [], []
w = float(w)
for nm, k in (('sol', cx < -w), ('sag', cx > w), ('orta', np.abs(cx) <= w)):
    if not k.any(): continue
    dx = -w if nm == 'sol' else w if nm == 'sag' else 0; meshes.append(o.mesh(P - [dx, 0, 0], N, U, T[k])); nodes.append({'name': nm, 'mesh': len(meshes) - 1, 'translation': [dx, 0, 0]})
nodes.append({'name': 'kanat', 'children': list(range(len(nodes)))}); o.write(a.dst, nodes, meshes, len(nodes) - 1); print(len(T), 'üçgen', P.min(0).round(2), P.max(0).round(2))
