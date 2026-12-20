# Dönüşümsüz tek malzemeli statik GLB'yi ızgara kümelemesiyle seyrekleştirir (UV ve normal ortalanır).
# Kullanım: python3 tools/glbcluster.py girdi.glb çıktı.glb --cell 0.04   (cell: en uzun kenara oran)
import sys, json, struct, argparse
import numpy as np
ap = argparse.ArgumentParser(); ap.add_argument('src'); ap.add_argument('dst'); ap.add_argument('--cell', type=float, default=0.04)
a = ap.parse_args()
b = open(a.src, 'rb').read(); L = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + L]); BIN = b[20 + L + 8:]
def acc(i):
    ac = j['accessors'][i]; bv = j['bufferViews'][ac['bufferView']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[ac['type']]
    dt = {5126: np.float32, 5125: np.uint32, 5123: np.uint16}[ac['componentType']]
    return np.frombuffer(BIN, dt, ac['count'] * n, bv.get('byteOffset', 0) + ac.get('byteOffset', 0)).reshape(-1, n).copy()
blobs, views, accs, prims = [], [], [], []
def add(arr, target, comp=5126, typ='VEC3', mm=False):
    d = arr.tobytes(); off = sum(len(x) for x in blobs); blobs.append(d + b'\0' * (-len(d) % 4))
    views.append({'buffer': 0, 'byteOffset': off, 'byteLength': len(d), 'target': target})
    ac = {'bufferView': len(views) - 1, 'componentType': comp, 'count': len(arr), 'type': typ}
    if mm: ac['min'] = arr.min(0).tolist(); ac['max'] = arr.max(0).tolist()
    accs.append(ac); return len(accs) - 1
for m in j['meshes']:
    for p in m['primitives']:
        P = acc(p['attributes']['POSITION']).astype(np.float64); N = acc(p['attributes']['NORMAL']); U = acc(p['attributes']['TEXCOORD_0']); T = acc(p['indices']).ravel().astype(np.int64).reshape(-1, 3)
        h = (P.max(0) - P.min(0)).max() * a.cell
        key = np.floor((P - P.min(0)) / h).astype(np.int64); _, inv, cnt = np.unique(key, axis=0, return_inverse=True, return_counts=True); inv = inv.ravel()
        def avg(X):
            o = np.zeros((len(cnt), X.shape[1])); np.add.at(o, inv, X); return o / cnt[:, None]
        P2, N2, U2 = avg(P), avg(N), avg(U); nl = np.linalg.norm(N2, axis=1, keepdims=True); N2 = N2 / np.maximum(nl, 1e-6)
        T2 = inv[T]; ok = (T2[:, 0] != T2[:, 1]) & (T2[:, 1] != T2[:, 2]) & (T2[:, 0] != T2[:, 2]); T2 = T2[ok]
        print('nokta', len(P), '->', len(P2), 'üçgen', len(T), '->', len(T2))
        at = {'POSITION': add(P2.astype(np.float32), 34962, mm=True), 'NORMAL': add(N2.astype(np.float32), 34962), 'TEXCOORD_0': add(U2.astype(np.float32), 34962, typ='VEC2')}
        prims.append({'attributes': at, 'indices': add(T2.ravel().astype(np.uint32 if len(P2) > 65535 else np.uint16), 34963, 5125 if len(P2) > 65535 else 5123, 'SCALAR'), 'material': p.get('material', 0)})
# görüntüleri aynen taşı
imgs = []
for im in j.get('images', []):
    bv = j['bufferViews'][im['bufferView']]; raw = BIN[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']]
    off = sum(len(x) for x in blobs); blobs.append(raw + b'\0' * (-len(raw) % 4)); views.append({'buffer': 0, 'byteOffset': off, 'byteLength': len(raw)}); imgs.append({**im, 'bufferView': len(views) - 1})
g = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0}], 'meshes': [{'primitives': prims}], 'materials': j['materials'], 'textures': j.get('textures', []), 'samplers': j.get('samplers', []), 'images': imgs,
     'accessors': accs, 'bufferViews': views}
if 'extensionsUsed' in j: g['extensionsUsed'] = j['extensionsUsed']
binb = b''.join(blobs); g['buffers'] = [{'byteLength': len(binb)}]
js = json.dumps(g, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
open(a.dst, 'wb').write(struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(js) + 8 + len(binb)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(binb), b'BIN\0') + binb)
