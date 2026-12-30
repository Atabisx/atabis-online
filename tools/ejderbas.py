# Kızıl Ejder becerisinin başı: ejder_kafa.glb'yi hafifletir (köşe kümeleme), dokuyu köşe rengine pişirir -> client/models/fx/ejder_basi.glb
import json, struct, io, sys, numpy as np
from PIL import Image
G = float(sys.argv[1]) if len(sys.argv) > 1 else 0.026
b = open('client/models/mobs/ejder_kafa.glb', 'rb').read(); l = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + l]); base = 20 + l + 8
D = {5126: ('<f4', 4), 5123: ('<u2', 2), 5125: ('<u4', 4), 5121: ('u1', 1), 5122: ('<i2', 2)}; N = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
def acc(i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; dt, sz = D[a['componentType']]; n = N[a['type']]; o = base + v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', sz * n)
    return np.stack([np.frombuffer(b, dt, a['count'] * n if st == sz * n else 1, o).reshape(-1, n)] if st == sz * n else [np.array([np.frombuffer(b, dt, n, o + k * st) for k in range(a['count'])])])[0].astype(float)
P, C, I, off = [], [], [], 0
for m in j['meshes']:
    for p in m['primitives']:
        pos, uv, idx = acc(p['attributes']['POSITION']), acc(p['attributes']['TEXCOORD_0']) if 'TEXCOORD_0' in p['attributes'] else None, acc(p['indices']).astype(int).reshape(-1, 3)
        mt = j['materials'][p['material']].get('pbrMetallicRoughness', {}); f = np.array(mt.get('baseColorFactor', [1, 1, 1, 1])[:3]); col = np.tile(f, (len(pos), 1))
        if 'baseColorTexture' in mt and uv is not None:
            im = j['images'][j['textures'][mt['baseColorTexture']['index']]['source']]; v = j['bufferViews'][im['bufferView']]; o = base + v.get('byteOffset', 0)
            t = np.asarray(Image.open(io.BytesIO(b[o:o + v['byteLength']])).convert('RGB').resize((256, 256))) / 255.; q = (np.mod(uv, 1) * 255).astype(int); col = t[q[:, 1], q[:, 0]] * f
        P.append(pos); C.append(col); I.append(idx + off); off += len(pos)
P, C, I = np.concatenate(P), np.concatenate(C), np.concatenate(I)
key = np.floor(P / G).astype(int); _, w = np.unique(key, axis=0, return_inverse=True); w = w.ravel(); n = w.max() + 1
cnt = np.bincount(w, minlength=n)[:, None]; P2 = np.stack([np.bincount(w, P[:, k], n) for k in range(3)], 1) / cnt; C2 = np.stack([np.bincount(w, C[:, k], n) for k in range(3)], 1) / cnt
F = w[I]; F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]; _, u = np.unique(np.sort(F, 1), axis=0, return_index=True); F = F[u]
nn = np.zeros((n, 3)); fn = np.cross(P2[F[:, 1]] - P2[F[:, 0]], P2[F[:, 2]] - P2[F[:, 0]]); [np.add.at(nn, F[:, k], fn) for k in range(3)]; nn /= np.linalg.norm(nn, axis=1, keepdims=True) + 1e-9
bl = [P2.astype('<f4').tobytes(), np.c_[np.round(nn * 127).astype('i1'), np.zeros(n, 'i1')].tobytes(), np.c_[np.round(np.clip(C2, 0, 1) * 255).astype('u1'), np.full(n, 255, 'u1')].tobytes(), F.astype('<u2').tobytes()]
bv, o = [], 0
for x in bl: bv.append({'buffer': 0, 'byteOffset': o, 'byteLength': len(x)}); o += len(x) + (-len(x)) % 4
B = b''.join(x + b'\0' * ((-len(x)) % 4) for x in bl)
g = {'asset': {'version': '2.0'}, 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'], 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0}], 'meshes': [{'primitives': [{'attributes': {'POSITION': 0, 'NORMAL': 1, 'COLOR_0': 2}, 'indices': 3}]}], 'buffers': [{'byteLength': len(B)}], 'bufferViews': bv,
     'accessors': [{'bufferView': 0, 'componentType': 5126, 'count': int(n), 'type': 'VEC3', 'min': P2.min(0).tolist(), 'max': P2.max(0).tolist()}, {'bufferView': 1, 'componentType': 5120, 'normalized': True, 'count': int(n), 'type': 'VEC3'}, {'bufferView': 2, 'componentType': 5121, 'normalized': True, 'count': int(n), 'type': 'VEC4'}, {'bufferView': 3, 'componentType': 5123, 'count': int(F.size), 'type': 'SCALAR'}]}
bv[1]['byteStride'] = 4; bv[2]['byteStride'] = 4
J = json.dumps(g).encode(); J += b' ' * ((-len(J)) % 4); out = struct.pack('<III', 0x46546C67, 2, 28 + len(J) + len(B)) + struct.pack('<II', len(J), 0x4E4F534A) + J + struct.pack('<II', len(B), 0x4E4942) + B
open('client/models/fx/ejder_basi.glb', 'wb').write(out); print(n, 'köşe', len(F), 'üçgen', len(out) // 1024, 'KB')
