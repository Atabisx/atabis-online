# İskeletli tek kanat FBX (dinlenme pozu) -> oyun kanat GLB'si: 'sol' ve 'sag' düğümleri (x işaretine göre), alfa dokulu, boy = kanat açıklığı metre.
# Kullanım: fbxwing2glb.py girdi.fbx cikti.glb acıklık_m doku.png [doku_boyu=512] ; ROT_X=derece (Z yukarı -> Y yukarı sonrası öne yatırma)
import sys, os, io, json, struct
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, fbx
from PIL import Image
src, dst, SP, tex = sys.argv[1], sys.argv[2], float(sys.argv[3]), sys.argv[4]; TS = int(sys.argv[5]) if len(sys.argv) > 5 else 512
ver, top = fbx.parse(src); ob = fbx.find(top, 'Objects')[0]
geo = [o for o in ob['ch'] if o['name'] == 'Geometry' and fbx.child(o, 'PolygonVertexIndex')][0]
V = fbx.child(geo, 'Vertices')['props'][0].reshape(-1, 3).astype(np.float64); PI = fbx.child(geo, 'PolygonVertexIndex')['props'][0].astype(np.int64)
def lay(name, key, idx):
    L = fbx.child(geo, name); return (fbx.child(L, key)['props'][0], (fbx.child(L, idx) or {'props': [None]})['props'][0], fbx.child(L, 'MappingInformationType')['props'][0], fbx.child(L, 'ReferenceInformationType')['props'][0])
Nd, Ni, Nm, Nr = lay('LayerElementNormal', 'Normals', 'NormalsIndex'); Ud, Ui, Um, Ur = lay('LayerElementUV', 'UV', 'UVIndex'); Nd = Nd.reshape(-1, 3); Ud = Ud.reshape(-1, 2)
tris = []; cur = []
for k, i in enumerate(PI):
    e = i < 0; cur.append((k, ~i if e else i))
    if e:
        for t in range(1, len(cur) - 1): tris.append((cur[0], cur[t], cur[t + 1]))
        cur = []
def get(data, idx, mp, ref, k, vi):
    pos = k if mp == 'ByPolygonVertex' else vi
    if ref == 'IndexToDirect': pos = idx[pos]
    return data[pos]
P, N, U = [], [], []
for tri in tris:
    for k, vi in tri: P.append(V[vi]); N.append(get(Nd, Ni, Nm, Nr, k, vi)); U.append(get(Ud, Ui, Um, Ur, k, vi))
P = np.array(P); N = np.array(N); U = np.array(U)
# Z yukarı -> Y yukarı (x, z, -y)
P = P[:, [0, 2, 1]] * np.array([1, 1, -1]); N = N[:, [0, 2, 1]] * np.array([1, 1, -1])
print('ham kutu', P.min(0).round(2), P.max(0).round(2))
span = P[:, 0].max() - P[:, 0].min(); s = SP / span; P = P * s
U = U.copy(); U[:, 1] = 1 - U[:, 1]
tri_id = np.arange(len(P)) // 3; cx = P[:, 0].reshape(-1, 3).mean(1)
bin_ = bytearray(); bvs = []; accs = []
def add(b, tg=None):
    while len(bin_) % 4: bin_.append(0)
    bvs.append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': len(b), **({'target': tg} if tg else {})}); bin_.extend(b); return len(bvs) - 1
meshes = []
for side in (cx < 0, cx >= 0):
    m = np.repeat(side, 3); p, n, u = P[m], N[m], U[m]
    q = np.round(np.concatenate([p, n, u], 1) * 1000).astype(np.int64); _, idx, inv = np.unique(q, axis=0, return_index=True, return_inverse=True)
    p, n, u = p[idx], n[idx], u[idx]; ind = inv.reshape(-1).astype(np.uint32); ab = []
    for arr, ty in ((p.astype(np.float32), 'VEC3'), (n.astype(np.float32), 'VEC3'), (u.astype(np.float32), 'VEC2')):
        a = {'bufferView': add(arr.tobytes(), 34962), 'componentType': 5126, 'count': len(arr), 'type': ty}
        if not ab: a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
        accs.append(a); ab.append(len(accs) - 1)
    accs.append({'bufferView': add(ind.tobytes(), 34963), 'componentType': 5125, 'count': len(ind), 'type': 'SCALAR'})
    meshes.append({'primitives': [{'attributes': {'POSITION': ab[0], 'NORMAL': ab[1], 'TEXCOORD_0': ab[2]}, 'indices': len(accs) - 1, 'material': 0}]})
im = Image.open(tex).convert('RGBA').resize((TS, TS), Image.LANCZOS); buf = io.BytesIO(); im.save(buf, 'PNG')
j = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [0, 1]}], 'nodes': [{'name': 'sol', 'mesh': 0}, {'name': 'sag', 'mesh': 1}], 'meshes': meshes,
     'materials': [{'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0.0, 'roughnessFactor': 0.7}, 'alphaMode': 'MASK', 'alphaCutoff': 0.5, 'doubleSided': True}],
     'textures': [{'source': 0, 'sampler': 0}], 'images': [{'bufferView': add(buf.getvalue()), 'mimeType': 'image/png'}],
     'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}], 'accessors': accs, 'bufferViews': bvs, 'buffers': [{'byteLength': len(bin_)}]}
js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
while len(bin_) % 4: bin_.append(0)
open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(bin_)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(bin_), 0x004E4942) + bytes(bin_))
print(dst, os.path.getsize(dst) // 1024, 'KB', 'kutu', P.min(0).round(2), P.max(0).round(2))
