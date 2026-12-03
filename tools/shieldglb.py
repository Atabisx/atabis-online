# Dokusuz kalkan FBX'i (pozlanmış, eğik duran) -> düzeltilmiş, boyalı (köşe renkli) GLB.
# PCA ile kalkan düzlemi bulunur ve yüzü +Z'ye çevrilir; kenar altın, alan çelik, orta çıkıntı koyu kırmızı boyanır.
# Kullanım: shieldglb.py girdi.fbx çıktı.glb [yükseklik_m=1.0]
import sys, os, json, struct
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, fbx
src, dst = sys.argv[1:3]; HT = float(sys.argv[3]) if len(sys.argv) > 3 else 1.0
ver, top = fbx.parse(src); ob = fbx.find(top, 'Objects')[0]
geo = [o for o in ob['ch'] if o['name'] == 'Geometry'][0]
V = fbx.child(geo, 'Vertices')['props'][0].reshape(-1, 3).astype(np.float64)
PI = fbx.child(geo, 'PolygonVertexIndex')['props'][0].astype(np.int64)
tris = []; cur = []
for i in PI:
    e = i < 0; cur.append(~i if e else i)
    if e:
        for t in range(1, len(cur) - 1): tris.append((cur[0], cur[t], cur[t + 1]))
        cur = []
T = np.array(tris)
c = V.mean(0); X = V - c
w, vec = np.linalg.eigh(np.cov(X.T))          # küçükten büyüğe
nrm, ax2, ax1 = vec[:, 0], vec[:, 1], vec[:, 2]
R = np.stack([ax1, ax2, nrm], 1)               # yeni eksenler: X=geniş, Y=ikinci, Z=kalınlık
Q = X @ R
if np.linalg.det(R) < 0: Q[:, 2] *= -1; T = T[:, ::-1]
# yüz: ortaya yakın noktalar +Z'de daha yüksekse (çıkıntı) +Z yüz kabul edilir
r = np.hypot(Q[:, 0], Q[:, 1]); inner = r < np.percentile(r, 25)
if Q[inner, 2].mean() < Q[~inner, 2].mean(): Q[:, 0] *= -1; Q[:, 2] *= -1; T = T[:, ::-1]
# dikey: geniş eksen yatay, ikinci eksen dikey
if np.ptp(Q[:, 1]) < np.ptp(Q[:, 0]) * 0.7: pass
Q -= (Q.max(0) + Q.min(0)) / 2
Q *= HT / np.ptp(Q[:, 1])
print('boyut', np.ptp(Q, 0).round(3))
# normaller: köşe normallerini yüzlerden hesapla
fn = np.cross(Q[T[:, 1]] - Q[T[:, 0]], Q[T[:, 2]] - Q[T[:, 0]]); N = np.zeros_like(Q)
for k in range(3): np.add.at(N, T[:, k], fn)
N /= np.maximum(1e-9, np.linalg.norm(N, axis=1, keepdims=True))
# boya: kenar (dış %12) altın, orta çıkıntı (iç %14) koyu kırmızı, geri kalan çelik; arka yüz biraz koyu
rn = np.hypot(Q[:, 0] / (np.ptp(Q[:, 0]) / 2), Q[:, 1] / (np.ptp(Q[:, 1]) / 2))
C = np.tile(np.array([0.62, 0.64, 0.70]), (len(Q), 1))
C[rn > 0.86] = [0.85, 0.66, 0.22]
C[rn < 0.16] = [0.55, 0.08, 0.08]
C[(Q[:, 2] < Q[:, 2].min() * 0.35) & (rn <= 0.86)] *= 0.7
bin_ = bytearray(); bvs = []; accs = []
def add(b, tg):
    while len(bin_) % 4: bin_.append(0)
    bvs.append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': len(b), 'target': tg}); bin_.extend(b); return len(bvs) - 1
P32 = Q.astype(np.float32)
for arr, ty in ((P32, 'VEC3'), (N.astype(np.float32), 'VEC3'), (C.astype(np.float32), 'VEC3')):
    a = {'bufferView': add(arr.tobytes(), 34962), 'componentType': 5126, 'count': len(arr), 'type': ty}
    if arr is P32: a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
    accs.append(a)
ind = T.reshape(-1).astype(np.uint32)
accs.append({'bufferView': add(ind.tobytes(), 34963), 'componentType': 5125, 'count': len(ind), 'type': 'SCALAR'})
j = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0}],
     'meshes': [{'primitives': [{'attributes': {'POSITION': 0, 'NORMAL': 1, 'COLOR_0': 2}, 'indices': 3, 'material': 0}]}],
     'materials': [{'pbrMetallicRoughness': {'metallicFactor': 0.6, 'roughnessFactor': 0.45}, 'doubleSided': True}],
     'accessors': accs, 'bufferViews': bvs, 'buffers': [{'byteLength': len(bin_)}]}
js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
while len(bin_) % 4: bin_.append(0)
open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(bin_)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(bin_), 0x004E4942) + bytes(bin_))
print(dst, os.path.getsize(dst) // 1024, 'KB')
