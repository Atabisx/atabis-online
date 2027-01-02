# Meshy'nin FBX paketini (model.fbx + _metallic/_normal/_roughness.png, iskeletsiz tek parça) meshypet.py'nin okuyacağı ham GLB'ye çevirir.
# Kullanım: python3 tools/meshyfbx.py klasor/ad(.fbx uzantısız) cikti.glb
import sys, os, io, json, struct
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, fbx
from PIL import Image
B, dst = sys.argv[1:3]; Image.MAX_IMAGE_PIXELS = None
ver, top = fbx.parse(B + '.fbx'); ob = fbx.find(top, 'Objects')[0]; c = lambda o, k: fbx.child(o, k)['props'][0]
geo = [o for o in ob['ch'] if o['name'] == 'Geometry' and fbx.child(o, 'PolygonVertexIndex')]; print('parça', len(geo)); geo = geo[0]
V = np.asarray(c(geo, 'Vertices'), 'f8').reshape(-1, 3); I = np.asarray(c(geo, 'PolygonVertexIndex')).astype('i8'); son = np.where(I < 0)[0]; I = np.where(I < 0, ~I, I)
bas = np.r_[0, son[:-1] + 1]; say = son - bas + 1; K = np.concatenate([np.stack([bas[say > k + 1], bas[say > k + 1] + k, bas[say > k + 1] + k + 1], 1) for k in range(1, say.max() - 1)])
def katman(ad, veri, idx, k):
    L = fbx.child(geo, ad); d = np.asarray(c(L, veri), 'f8').reshape(-1, k); m, r = c(L, 'MappingInformationType'), c(L, 'ReferenceInformationType'); m, r = [x.decode() if isinstance(x, bytes) else x for x in (m, r)]
    i = np.arange(len(I)) if m == 'ByPolygonVertex' else I
    return d[np.asarray(c(L, idx)).astype('i8')[i]] if r == 'IndexToDirect' else d[i]
U = katman('LayerElementUV', 'UV', 'UVIndex', 2); N = katman('LayerElementNormal', 'Normals', 'NormalsIndex', 3); P = V[I]
K = K.ravel(); P, U, N = P[K], U[K], N[K]; U[:, 1] = 1 - U[:, 1]
b = np.ptp(P, axis=0); print('boyut', b.round(2), 'üçgen', len(P) // 3)
if b[2] > b[1]: P = P[:, [0, 2, 1]] * [1, 1, -1]; N = N[:, [0, 2, 1]] * [1, 1, -1]; print('Z yukarı, çevrildi')
g = lambda e: Image.open(B + e + '.png').convert('RGB').resize((2048, 2048), Image.LANCZOS)
r, m = np.array(g('_roughness')), np.array(g('_metallic')); mr = r.copy(); mr[..., 0] = 255; mr[..., 1] = r[..., 0]; mr[..., 2] = m[..., 0]
BIN = bytearray(); vw = []; ac = []
def view(d):
    while len(BIN) % 4: BIN.append(0)
    vw.append({'buffer': 0, 'byteOffset': len(BIN), 'byteLength': len(d)}); BIN.extend(d); return len(vw) - 1
def add(x, t, ct): ac.append({'bufferView': view(x.tobytes()), 'componentType': ct, 'count': len(x), 'type': t}); return len(ac) - 1
at = {'POSITION': add(P.astype('f4'), 'VEC3', 5126), 'NORMAL': add(N.astype('f4'), 'VEC3', 5126), 'TEXCOORD_0': add(U.astype('f4'), 'VEC2', 5126)}; ix = add(np.arange(len(P), dtype='u4'), 'SCALAR', 5125); im = []
for x in (g(''), Image.fromarray(mr), g('_normal')): s = io.BytesIO(); x.save(s, 'PNG'); im.append({'mimeType': 'image/png', 'bufferView': view(s.getvalue())})
while len(BIN) % 4: BIN.append(0)
j = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0}], 'meshes': [{'primitives': [{'attributes': at, 'indices': ix, 'material': 0}]}], 'materials': [{'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicRoughnessTexture': {'index': 1}}, 'normalTexture': {'index': 2}, 'doubleSided': True}],
     'textures': [{'source': i} for i in range(3)], 'images': im, 'accessors': ac, 'bufferViews': vw, 'buffers': [{'byteLength': len(BIN)}]}
js = json.dumps(j).encode(); js += b' ' * (-len(js) % 4); open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(BIN)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(BIN), 0x004E4942) + bytes(BIN))
