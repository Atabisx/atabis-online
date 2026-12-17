# Çok parçalı, parça başına ayrı dokulu FBX -> küçük GLB (Çin salonu). Kullanım: fbxmulti2glb.py girdi.fbx cikti.glb boy_m doku_boyu tex1.png,tex2.png,tex3.png (geometri sırasıyla)
import sys, os, io, json, struct
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, fbx
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
src, dst, H, TS, texs = sys.argv[1], sys.argv[2], float(sys.argv[3]), int(sys.argv[4]), sys.argv[5].split(',')
ver, top = fbx.parse(src); ob = fbx.find(top, 'Objects')[0]
geos = [o for o in ob['ch'] if o['name'] == 'Geometry' and fbx.child(o, 'PolygonVertexIndex')]
def conv(geo):
    V = fbx.child(geo, 'Vertices')['props'][0].reshape(-1, 3).astype(np.float64)
    PI = fbx.child(geo, 'PolygonVertexIndex')['props'][0].astype(np.int64)
    def lay(name, key, idxname):
        L = fbx.child(geo, name)
        return (fbx.child(L, key)['props'][0], (fbx.child(L, idxname) or {'props': [None]})['props'][0], fbx.child(L, 'MappingInformationType')['props'][0], fbx.child(L, 'ReferenceInformationType')['props'][0])
    Nd, Ni, Nm, Nr = lay('LayerElementNormal', 'Normals', 'NormalsIndex'); Ud, Ui, Um, Ur = lay('LayerElementUV', 'UV', 'UVIndex')
    Nd = Nd.reshape(-1, 3); Ud = Ud.reshape(-1, 2)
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
    q = np.round(np.concatenate([P, N, U], 1) * 100).astype(np.int64)
    _, idx, inv = np.unique(q, axis=0, return_index=True, return_inverse=True)
    return P[idx], N[idx], U[idx], inv.reshape(-1).astype(np.uint32)
parts = [conv(g) for g in geos]
allP = np.concatenate([p[0] for p in parts]); mn = allP.min(0); mx = allP.max(0)
# Z yukarı -> Y yukarı; ölçek: yükseklik H metre; merkez x/y, taban 0
sc = H / (mx[2] - mn[2]); cx, cy = (mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2
def fix(P): P = (P - np.array([cx, cy, mn[2]])) * sc; return P[:, [0, 2, 1]] * np.array([1, 1, -1])
bin_ = bytearray(); bvs = []; accs = []
def add(b, tg=None):
    while len(bin_) % 4: bin_.append(0)
    bvs.append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': len(b), **({'target': tg} if tg else {})}); bin_.extend(b); return len(bvs) - 1
prims = []; mats = []; texn = []; imgs = []
for gi, (P, N, U, ind) in enumerate(parts):
    P = fix(P); N = N[:, [0, 2, 1]] * np.array([1, 1, -1]); U = U.copy(); U[:, 1] = 1 - U[:, 1]
    ab = []
    for arr, ty in ((P.astype(np.float32), 'VEC3'), (N.astype(np.float32), 'VEC3'), (U.astype(np.float32), 'VEC2')):
        a = {'bufferView': add(arr.tobytes(), 34962), 'componentType': 5126, 'count': len(arr), 'type': ty}
        if ty == 'VEC3' and arr is not None and arr.shape[1] == 3 and ab == []: a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
        accs.append(a); ab.append(len(accs) - 1)
    accs.append({'bufferView': add(ind.tobytes(), 34963), 'componentType': 5125, 'count': len(ind), 'type': 'SCALAR'}); ii = len(accs) - 1
    im = Image.open(texs[gi]).convert('RGB').resize((TS, TS), Image.LANCZOS); buf = io.BytesIO(); im.save(buf, 'JPEG', quality=85)
    imgs.append({'bufferView': add(buf.getvalue()), 'mimeType': 'image/jpeg'}); texn.append({'source': gi, 'sampler': 0})
    mats.append({'pbrMetallicRoughness': {'baseColorTexture': {'index': gi}, 'metallicFactor': 0.0, 'roughnessFactor': 0.9}, 'doubleSided': True})
    prims.append({'attributes': {'POSITION': ab[0], 'NORMAL': ab[1], 'TEXCOORD_0': ab[2]}, 'indices': ii, 'material': gi})
    print('parça', gi, len(P), 'nokta', len(ind) // 3, 'üçgen', texs[gi], P.min(0).round(2), P.max(0).round(2))
j = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0}], 'meshes': [{'primitives': prims}],
     'materials': mats, 'textures': texn, 'images': imgs, 'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}],
     'accessors': accs, 'bufferViews': bvs, 'buffers': [{'byteLength': len(bin_)}]}
js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
while len(bin_) % 4: bin_.append(0)
open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(bin_)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(bin_), 0x004E4942) + bytes(bin_))
print(dst, os.path.getsize(dst) // 1024, 'KB')
