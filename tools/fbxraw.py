# Meshy'nin iskeletsiz FBX + PNG paketini (texture_remesh_quad_fbx.zip) ham GLB yapar; sonra tools/meshypet.py ile hafifletilir.
# Kullanım: python3 tools/fbxraw.py model.fbx cikti.glb   (dokular model.png, model_metallic.png, model_roughness.png, model_normal.png yanında durmalı)
import sys, io, json, struct, numpy as np, fbx
from PIL import Image
src, dst = sys.argv[1:3]; _, top = fbx.parse(src); ob = fbx.find(top, 'Objects')[0]; geo = [o for o in ob['ch'] if o['name'] == 'Geometry' and fbx.child(o, 'PolygonVertexIndex')][0]
V = fbx.child(geo, 'Vertices')['props'][0].reshape(-1, 3).astype(float); PI = fbx.child(geo, 'PolygonVertexIndex')['props'][0].astype(np.int64); vi = np.where(PI < 0, ~PI, PI); end = np.flatnonzero(PI < 0); st = np.r_[0, end[:-1] + 1]; ln = end - st + 1
T = np.concatenate([np.stack([st[ln > k + 1], st[ln > k + 1] + k, st[ln > k + 1] + k + 1], 1) for k in range(1, ln.max() - 1)])
def lay(L, key, ix, w):
    L = fbx.child(geo, L); d = fbx.child(L, key)['props'][0].reshape(-1, w); pos = np.arange(len(PI)) if 'Polygon' in str(fbx.child(L, 'MappingInformationType')['props'][0]) else vi; i = fbx.child(L, ix); return d[i['props'][0][pos] if i else pos]
N = lay('LayerElementNormal', 'Normals', 'NormalsIndex', 3); U = lay('LayerElementUV', 'UV', 'UVIndex', 2).copy(); P = V[vi]; U[:, 1] = 1 - U[:, 1]
q = np.unique(np.concatenate([np.round(P * 1e5), np.round(N * 100), np.round(U * 1e5)], 1), axis=0, return_index=True, return_inverse=True); P, N, U = P[q[1]], N[q[1]], U[q[1]]; T = q[2].ravel()[T]; print('kutu', P.min(0).round(2), P.max(0).round(2), len(T), 'üçgen')
if np.ptp(P[:, 2]) > 1.3 * np.ptp(P[:, 1]): P = P[:, [0, 2, 1]] * [1, 1, -1]; N = N[:, [0, 2, 1]] * [1, 1, -1]   # Z yukarı -> Y yukarı
P = P * 1.9 / np.ptp(P, 0).max(); b = src[:-4]; im = lambda s: Image.open(b + s + '.png').convert('RGB'); g = lambda s: np.asarray(im(s).convert('L')); r_, m_ = g('_roughness'), g('_metallic'); mr = Image.fromarray(np.stack([0 * r_, r_, m_], 2)); B = bytearray(); bv = []
def add(d):
    while len(B) % 4: B.append(0)
    bv.append({'buffer': 0, 'byteOffset': len(B), 'byteLength': len(d)}); B.extend(d); return len(bv) - 1
A = [{'bufferView': add(x.astype(t).tobytes()), 'componentType': c, 'count': n, 'type': y, **k} for x, t, c, n, y, k in ((P, 'f4', 5126, len(P), 'VEC3', {'min': P.min(0).tolist(), 'max': P.max(0).tolist()}), (N, 'f4', 5126, len(P), 'VEC3', {}), (U, 'f4', 5126, len(P), 'VEC2', {}), (T.ravel(), 'u4', 5125, T.size, 'SCALAR', {}))]; I = []
for x in (im(''), mr, im('_normal')): s = io.BytesIO(); x.save(s, 'PNG', compress_level=1); I.append({'mimeType': 'image/png', 'bufferView': add(s.getvalue())})
while len(B) % 4: B.append(0)
G = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0}], 'meshes': [{'primitives': [{'attributes': {'POSITION': 0, 'NORMAL': 1, 'TEXCOORD_0': 2}, 'indices': 3, 'material': 0}]}], 'materials': [{'doubleSided': True, 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicRoughnessTexture': {'index': 1}}, 'normalTexture': {'index': 2}}], 'textures': [{'source': i} for i in range(3)], 'images': I, 'accessors': A, 'bufferViews': bv, 'buffers': [{'byteLength': len(B)}]}
js = json.dumps(G).encode(); js += b' ' * (-len(js) % 4); open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(B)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(B), 0x004E4942) + bytes(B))
