#!/usr/bin/env python3
"""Rock001.obj -> client/models/props/rock1.glb
Birim yarıçaplı (x/z -1..1), tabanı y=0 olan, köşe birleştirilmiş hafif taş modeli; köşe renkleri gri tonlu (altı koyu, üstü açık, gürültülü)."""
import sys, json, struct, math
import numpy as np

SRC = sys.argv[1] if len(sys.argv) > 1 else '/tmp/rk/obj/Rock001.obj'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'client/models/props/rock1.glb'
CELL = float(sys.argv[3]) if len(sys.argv) > 3 else 0.03

V = []; F = []
for l in open(SRC):
    if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
    elif l.startswith('f '):
        idx = [int(t.split('/')[0]) - 1 for t in l.split()[1:]]
        for i in range(1, len(idx) - 1): F.append([idx[0], idx[i], idx[i + 1]])
V = np.array(V, 'f4'); F = np.array(F, 'i4')
# normalleştir: x/z yarıçapı 1, taban y=0
V -= np.array([0, V[:, 1].min(), 0], 'f4')
V /= max(np.abs(V[:, [0, 2]]).max(), 1e-6)
# köşe kümeleme ile sadeleştir
q = np.round(V / CELL).astype('i8')
_, first, inv = np.unique(q, axis=0, return_index=True, return_inverse=True)
inv = inv.reshape(-1)
P = np.zeros((len(first), 3), 'f4'); cnt = np.zeros(len(first))
for i, k in enumerate(inv): P[k] += V[i]; cnt[k] += 1
P /= cnt[:, None]
T = inv[F]
T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]
# tekrar eden üçgenleri at
key = np.sort(T, axis=1); _, u = np.unique(key, axis=0, return_index=True); T = T[np.sort(u)]
# açık kenarları (tek üçgene ait kenarlar) bağlı halkalara ayır, her halkayı merkezden yelpaze üçgenle kapat
from collections import defaultdict
ec = defaultdict(int)
for t in T:
    for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])): ec[(min(a, b), max(a, b))] += 1
adj = defaultdict(list)
for (a, b), n in ec.items():
    if n == 1: adj[a].append(b); adj[b].append(a)
seen = set(); caps = []; newP = []
for st in list(adj):
    if st in seen: continue
    stack = [st]; comp = []
    while stack:
        v = stack.pop()
        if v in seen: continue
        seen.add(v); comp.append(v); stack.extend(adj[v])
    if len(comp) < 6: continue
    cen = P[comp].mean(0); ci = len(P) + len(newP); newP.append(cen)
    for a in comp:
        for b in adj[a]:
            if a < b: caps.append([a, b, ci])
if newP:
    P = np.vstack([P, np.array(newP, 'f4')]); T = np.vstack([T, np.array(caps, 'i4')])
# kemerli/ince parçaları yuvarlak taş formuna yaklaştır: köşeleri elipsoid yüzeyine doğru çek (model detayı kalır)
ctr = np.array([0, 0.42, 0], 'f4'); rad = np.array([1.0, 0.62, 1.0], 'f4')
d = (P - ctr) / rad; ln = np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-6)
tgt = ctr + d / ln * rad
w = np.where(ln > 1.0, 0.95, 0.7)  # dışa taşan çıkıntıları neredeyse tamamen içeri çek
P = (P * (1 - w) + tgt * w).astype('f4')
P[:, 1] = np.maximum(P[:, 1], 0)
# sargı yönünü dışarı bak
c = P.mean(0)
for i, t in enumerate(T):
    n = np.cross(P[t[1]] - P[t[0]], P[t[2]] - P[t[0]])
    if np.dot(n, P[t].mean(0) - c) < 0: T[i] = t[[0, 2, 1]]
# köşe renkleri
rng = np.random.default_rng(7)
h = P[:, 1] / max(P[:, 1].max(), 1e-6)
g = 0.55 + 0.45 * h + (rng.random(len(P)) - 0.5) * 0.18
col = np.clip(np.stack([g, g * 0.985, g * 0.96], 1), 0, 1).astype('f4')
print('köşe', len(P), 'üçgen', len(T))
pos = P.astype('f4').tobytes(); cb = col.tobytes(); ib = T.astype('u2' if len(P) < 65535 else 'u4').flatten().tobytes()
def pad(b): return b + b'\0' * ((-len(b)) % 4)
bin_ = pad(pos) + pad(cb) + pad(ib)
off1 = len(pad(pos)); off2 = off1 + len(pad(cb))
gj = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0}],
      'meshes': [{'primitives': [{'attributes': {'POSITION': 0, 'COLOR_0': 1}, 'indices': 2, 'material': 0}]}],
      'materials': [{'pbrMetallicRoughness': {'baseColorFactor': [1, 1, 1, 1], 'metallicFactor': 0, 'roughnessFactor': 0.95}}],
      'buffers': [{'byteLength': len(bin_)}],
      'bufferViews': [{'buffer': 0, 'byteOffset': 0, 'byteLength': len(pos), 'target': 34962}, {'buffer': 0, 'byteOffset': off1, 'byteLength': len(cb), 'target': 34962}, {'buffer': 0, 'byteOffset': off2, 'byteLength': len(ib), 'target': 34963}],
      'accessors': [{'bufferView': 0, 'componentType': 5126, 'count': len(P), 'type': 'VEC3', 'min': P.min(0).tolist(), 'max': P.max(0).tolist()},
                    {'bufferView': 1, 'componentType': 5126, 'count': len(P), 'type': 'VEC3'},
                    {'bufferView': 2, 'componentType': 5123 if len(P) < 65535 else 5125, 'count': int(T.size), 'type': 'SCALAR'}]}
js = json.dumps(gj, separators=(',', ':')).encode(); js += b' ' * ((-len(js)) % 4)
glb = struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(js) + 8 + len(bin_)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(bin_), b'BIN\0') + bin_
open(OUT, 'wb').write(glb); print(OUT, len(glb), 'bayt')
