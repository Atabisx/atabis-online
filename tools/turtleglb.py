# Çöl kaplumbağası modeli (kod ile üretilir): kabuk, gövde, baş, 4 bacak, kuyruk; köşe renkli -> client/models/mobs/kaplumbaga.glb
import json, struct, os
import numpy as np
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'client', 'models', 'mobs', 'kaplumbaga.glb')
P, N, C, I = [], [], [], []
def add(v, n, c, idx):
    base = sum(len(x) for x in P); P.append(v); N.append(n); C.append(c); I.append(idx + base)
def ellipsoid(c, r, col_fn, nu=28, nv=14, half=False):
    u = np.linspace(0, 2 * np.pi, nu + 1); t = np.linspace(0, (np.pi / 2 if half else np.pi), nv + 1)
    U, T = np.meshgrid(u, t)
    x = np.sin(T) * np.cos(U); y = np.cos(T); z = np.sin(T) * np.sin(U)
    n = np.stack([x / r[0], y / r[1], z / r[2]], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
    v = np.stack([x * r[0] + c[0], y * r[1] + c[1], z * r[2] + c[2]], -1)
    col = col_fn(x, y, z)
    idx = []
    for i in range(nv):
        for j in range(nu):
            a = i * (nu + 1) + j; b = a + 1; c2 = a + nu + 1; d = c2 + 1
            idx += [a, c2, b, b, c2, d]
    add(v.reshape(-1, 3), n.reshape(-1, 3), col.reshape(-1, 3), np.array(idx))
def solid(col): return lambda x, y, z: np.ones(x.shape + (3,)) * np.array(col)
def shell_col(x, y, z):
    # altıgen benzeri plakalar: yüzey açısına göre koyu/açık yeşil-kahve
    a = np.arctan2(z, x); h = np.arccos(np.clip(y, -1, 1))
    k = (np.floor(a / (np.pi / 3.5)) + np.floor(h / 0.38)) % 2
    base = np.array([0.5, 0.6, 0.26]); alt = np.array([0.66, 0.54, 0.22])
    return np.where(k[..., None] > 0, base, alt) * (0.8 + 0.2 * y[..., None])
skin = (0.5, 0.55, 0.28)
ellipsoid((0, 0.17, 0), (0.58, 0.46, 0.78), shell_col, half=True)                  # kabuk
ellipsoid((0, 0.14, 0), (0.5, 0.14, 0.7), solid((0.72, 0.66, 0.42)), half=False)    # karın
ellipsoid((0, 0.2, 0.86), (0.17, 0.15, 0.22), solid(skin))                          # baş
for sx in (-1, 1):
    ellipsoid((sx * 0.07, 0.24, 1.0), (0.04, 0.04, 0.04), solid((0.05, 0.05, 0.05)), 8, 6)   # göz
    for zz in (-0.45, 0.45):
        ellipsoid((sx * 0.46, 0.1, zz), (0.16, 0.12, 0.18), solid(skin))              # bacak
ellipsoid((0, 0.1, -0.78), (0.07, 0.06, 0.16), solid(skin))                         # kuyruk
V = np.concatenate(P).astype(np.float32); Nn = np.concatenate(N).astype(np.float32); Cc = np.concatenate(C).astype(np.float32); T = np.concatenate(I).astype(np.uint32)
V[:, 1] -= V[:, 1].min()
binb = bytearray(); bvs = []; accs = []
def addb(data, tgt):
    while len(binb) % 4: binb.append(0)
    o = len(binb); binb.extend(data); bvs.append({'buffer': 0, 'byteOffset': o, 'byteLength': len(data), 'target': tgt}); return len(bvs) - 1
accs.append({'bufferView': addb(V.tobytes(), 34962), 'componentType': 5126, 'count': len(V), 'type': 'VEC3', 'min': V.min(0).tolist(), 'max': V.max(0).tolist()})
accs.append({'bufferView': addb(Nn.tobytes(), 34962), 'componentType': 5126, 'count': len(Nn), 'type': 'VEC3'})
accs.append({'bufferView': addb(Cc.tobytes(), 34962), 'componentType': 5126, 'count': len(Cc), 'type': 'VEC3'})
accs.append({'bufferView': addb(T.tobytes(), 34963), 'componentType': 5125, 'count': len(T), 'type': 'SCALAR'})
j = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0}],
     'meshes': [{'primitives': [{'attributes': {'POSITION': 0, 'NORMAL': 1, 'COLOR_0': 2}, 'indices': 3, 'material': 0}]}],
     'materials': [{'pbrMetallicRoughness': {'baseColorFactor': [1, 1, 1, 1], 'metallicFactor': 0.0, 'roughnessFactor': 0.85}, 'doubleSided': True}],
     'bufferViews': bvs, 'accessors': accs, 'buffers': [{'byteLength': len(binb)}]}
js = json.dumps(j).encode(); js += b' ' * (-len(js) % 4)
while len(binb) % 4: binb.append(0)
open(OUT, 'wb').write(b'glTF' + struct.pack('<II', 2, 12 + 8 + len(js) + 8 + len(binb)) + struct.pack('<I', len(js)) + b'JSON' + js + struct.pack('<I', len(binb)) + b'BIN\0' + bytes(binb))
print('yazıldı', os.path.getsize(OUT) // 1024, 'KB', V.min(0).round(2), V.max(0).round(2))
