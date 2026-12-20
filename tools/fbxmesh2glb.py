# (isteğe bağlı 4. argüman: dış doku dosyası) Tek dokulu (Image_0 = renk) iskeletsiz FBX (magma-elemental, cerberus) -> küçük dokulu GLB. Kullanım: monsterglb.py girdi.fbx çıktı.glb [doku=1024]
import sys, os, io, json, struct
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, fbx
from PIL import Image
src, dst = sys.argv[1:3]; TS = int(sys.argv[3]) if len(sys.argv) > 3 else 1024; EXT = sys.argv[4] if len(sys.argv) > 4 else None
ver, top = fbx.parse(src); ob = fbx.find(top, 'Objects')[0]
geo = [o for o in ob['ch'] if o['name'] == 'Geometry' and fbx.child(o, 'PolygonVertexIndex')][0]
V = fbx.child(geo, 'Vertices')['props'][0].reshape(-1, 3).astype(np.float64)
PI = fbx.child(geo, 'PolygonVertexIndex')['props'][0].astype(np.int64)
def lay(name, idxname):
    L = fbx.child(geo, name)
    return L['props'][0] if False else (fbx.child(L, name[5:] if False else {'LayerElementNormal': 'Normals', 'LayerElementUV': 'UV'}[name])['props'][0],
        (fbx.child(L, idxname) or {'props': [None]})['props'][0], fbx.child(L, 'MappingInformationType')['props'][0], fbx.child(L, 'ReferenceInformationType')['props'][0])
Nd, Ni, Nm, Nr = lay('LayerElementNormal', 'NormalsIndex'); Ud, Ui, Um, Ur = lay('LayerElementUV', 'UVIndex')
Nd = Nd.reshape(-1, 3); Ud = Ud.reshape(-1, 2)
# çokgenleri üçgenle: her çokgen köşesi için (nokta, polygonvertex sırası)
tris = []; cur = []
for k, i in enumerate(PI):
    e = i < 0; cur.append((k, ~i if e else i))
    if e:
        for t in range(1, len(cur) - 1): tris.append((cur[0], cur[t], cur[t + 1]))
        cur = []
def get(data, idx, mapping, ref, k, vi):
    pos = k if mapping == 'ByPolygonVertex' else vi
    if ref == 'IndexToDirect': pos = idx[pos]
    return data[pos]
P, N, U = [], [], []
for tri in tris:
    for k, vi in tri:
        P.append(V[vi]); N.append(get(Nd, Ni, Nm, Nr, k, vi)); U.append(get(Ud, Ui, Um, Ur, k, vi))
P = np.array(P); N = np.array(N); U = np.array(U)
q = np.round(np.concatenate([P, N, U], 1) * 1000).astype(np.int64)
_, idx, inv = np.unique(q, axis=0, return_index=True, return_inverse=True)
P, N, U = P[idx], N[idx], U[idx]; ind = inv.reshape(-1).astype(np.uint32)
# birim zaten metre ve Z yukarı: Y yukarıya çevir (x, z, -y); ROT=derece ile ön yüzü döndür
P = P[:, [0, 2, 1]] * np.array([1, 1, -1]); N = N[:, [0, 2, 1]] * np.array([1, 1, -1])
_a = np.radians(float(os.environ.get('ROT', '0'))); _c, _s = np.cos(_a), np.sin(_a)
_R = np.array([[_c, 0, _s], [0, 1, 0], [-_s, 0, _c]]); P = P @ _R.T; N = N @ _R.T
U = U.copy(); U[:, 1] = 1 - U[:, 1]
print('nokta', len(P), 'üçgen', len(ind) // 3, 'kutu', P.min(0).round(2), P.max(0).round(2))
vid = {}
for o in ob['ch']:
    if o['name'] == 'Video':
        c = fbx.child(o, 'Content')
        if c and c['props']: vid[str(o['props'][1]).split('\x00')[0]] = bytes(c['props'][0])
bin_ = bytearray(); bvs = []; accs = []
def add(b, tg=None):
    while len(bin_) % 4: bin_.append(0)
    bvs.append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': len(b), **({'target': tg} if tg else {})}); bin_.extend(b); return len(bvs) - 1
ab = []
for arr, ty in ((P.astype(np.float32), 'VEC3'), (N.astype(np.float32), 'VEC3'), (U.astype(np.float32), 'VEC2')):
    a = {'bufferView': add(arr.tobytes(), 34962), 'componentType': 5126, 'count': len(arr), 'type': ty}
    if arr is not N and ty == 'VEC3': a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
    accs.append(a); ab.append(len(accs) - 1)
accs.append({'bufferView': add(ind.tobytes(), 34963), 'componentType': 5125, 'count': len(ind), 'type': 'SCALAR'})
def img(key, fmt, size):
    if EXT:
        im = Image.open(EXT).convert('RGB').resize((size, size), Image.LANCZOS); buf = io.BytesIO(); im.save(buf, fmt, quality=85); return add(buf.getvalue())
    k = [n for n in vid if n.endswith(key) and not n.endswith(key + '_roughness') and not n.endswith(key + '_metallic')][0]
    im = Image.open(io.BytesIO(vid[k])).convert('RGB'); im = im.resize((size, size), Image.LANCZOS)
    buf = io.BytesIO(); im.save(buf, fmt, **({'quality': 85} if fmt == 'JPEG' else {'optimize': True})); return add(buf.getvalue())
imgs = [{'bufferView': img('Image_0', 'JPEG', TS), 'mimeType': 'image/jpeg'}]
mat = {'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0.1, 'roughnessFactor': 0.8}}
j = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0}],
     'meshes': [{'primitives': [{'attributes': {'POSITION': ab[0], 'NORMAL': ab[1], 'TEXCOORD_0': ab[2]}, 'indices': 3, 'material': 0}]}],
     'materials': [mat], 'textures': [{'source': 0, 'sampler': 0}], 'images': imgs,
     'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}],
     'accessors': accs, 'bufferViews': bvs, 'buffers': [{'byteLength': len(bin_)}]}
js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
while len(bin_) % 4: bin_.append(0)
open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(bin_)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(bin_), 0x004E4942) + bytes(bin_))
print(dst, os.path.getsize(dst) // 1024, 'KB')
