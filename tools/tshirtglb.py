# Soccer_Shirt.fbx + basecolor -> tek malzemeli tişört GLB (client/models/items/kostum_tisort.glb), giyilebilir (wornglb)
# Kullanım: python3 tools/tshirtglb.py <Soccer_Shirt.fbx> <basecolor.png>
import sys, os, io, json, struct
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fbx
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'client', 'models', 'items', 'kostum_tisort.glb')
CS = float(os.environ.get('CELLSZ', '0.02'))
ver, top = fbx.parse(sys.argv[1]); ob = fbx.find(top, 'Objects')[0]
g = [o for o in ob['ch'] if o['name'] == 'Geometry'][0]
V = fbx.child(g, 'Vertices')['props'][0].reshape(-1, 3); PI = fbx.child(g, 'PolygonVertexIndex')['props'][0]
ln = fbx.child(g, 'LayerElementNormal'); lu = fbx.child(g, 'LayerElementUV')
N = fbx.child(ln, 'Normals')['props'][0].reshape(-1, 3); NI = fbx.child(ln, 'NormalsIndex'); NI = NI['props'][0] if NI else None
U = fbx.child(lu, 'UV')['props'][0].reshape(-1, 2); UI = fbx.child(lu, 'UVIndex'); UI = UI['props'][0] if UI else None
byvert = len(N) == len(V)
P, NN, UU = [], [], []; cur = []
for k, i in enumerate(PI):
    cur.append((k, i if i >= 0 else ~i))
    if i < 0:
        for t in range(1, len(cur) - 1):
            for (kk, vi) in (cur[0], cur[t], cur[t + 1]):
                P.append(V[vi]); NN.append(N[vi] if byvert else (N[NI[kk]] if NI is not None else N[kk])); UU.append(U[UI[kk]] if UI is not None else U[kk])
        cur = []
P = np.array(P, np.float32); NN = np.array(NN, np.float32); UU = np.array(UU, np.float32)
UU[:, 1] = 1 - UU[:, 1]
s = 1.9 / np.ptp(P[:, 1]); P *= s
P[:, 0] -= (P[:, 0].min() + P[:, 0].max()) / 2; P[:, 2] -= (P[:, 2].min() + P[:, 2].max()) / 2; P[:, 1] -= (P[:, 1].min() + P[:, 1].max()) / 2
NN /= np.maximum(np.linalg.norm(NN, axis=1, keepdims=True), 1e-9)
ind = np.arange(len(P), dtype=np.int64)
key = np.concatenate([np.floor(P / CS), np.floor(UU * 16)], 1).astype(np.int64)
_, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1)
k = len(first); cnt = np.bincount(inv, minlength=k).astype(np.float32)[:, None]
P2 = np.zeros((k, 3), np.float32); N2 = np.zeros((k, 3), np.float32)
np.add.at(P2, inv, P); np.add.at(N2, inv, NN); P2 /= cnt; N2 /= np.maximum(np.linalg.norm(N2, axis=1, keepdims=True), 1e-9)
U2 = UU[first]; T = inv[ind].reshape(-1, 3); T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])].reshape(-1).astype(np.uint32)
print('nokta', k, 'üçgen', len(T) // 3, 'bbox', P2.min(0).round(2), P2.max(0).round(2))
buf = io.BytesIO(); Image.open(sys.argv[2]).convert('RGB').resize((1024, 1024), Image.LANCZOS).save(buf, 'JPEG', quality=88); jpg = buf.getvalue()
binb = bytearray(); bvs = []; accs = []
def add(data, tgt=None):
    while len(binb) % 4: binb.append(0)
    o = len(binb); binb.extend(data); b = {'buffer': 0, 'byteOffset': o, 'byteLength': len(data)}
    if tgt: b['target'] = tgt
    bvs.append(b); return len(bvs) - 1
for arr, ty in ((P2, 'VEC3'), (N2, 'VEC3'), (U2, 'VEC2')):
    a = {'bufferView': add(arr.tobytes(), 34962), 'componentType': 5126, 'count': len(arr), 'type': ty}
    if ty == 'VEC3' and arr is P2: a['min'] = P2.min(0).tolist(); a['max'] = P2.max(0).tolist()
    accs.append(a)
accs.append({'bufferView': add(T.tobytes(), 34963), 'componentType': 5125, 'count': len(T), 'type': 'SCALAR'}); ib = add(jpg)
j = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0}],
     'meshes': [{'primitives': [{'attributes': {'POSITION': 0, 'NORMAL': 1, 'TEXCOORD_0': 2}, 'indices': 3, 'material': 0}]}],
     'materials': [{'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0.0, 'roughnessFactor': 0.85}, 'doubleSided': True}],
     'textures': [{'source': 0}], 'images': [{'bufferView': ib, 'mimeType': 'image/jpeg'}], 'bufferViews': bvs, 'accessors': accs, 'buffers': [{'byteLength': len(binb)}]}
js = json.dumps(j).encode(); js += b' ' * (-len(js) % 4)
while len(binb) % 4: binb.append(0)
open(OUT, 'wb').write(b'glTF' + struct.pack('<II', 2, 12 + 8 + len(js) + 8 + len(binb)) + struct.pack('<I', len(js)) + b'JSON' + js + struct.pack('<I', len(binb)) + b'BIN\0' + bytes(binb))
print('yazıldı', os.path.getsize(OUT) // 1024, 'KB')
