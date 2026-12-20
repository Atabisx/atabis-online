# Çok parçalı FBX sahnesi (Model dönüşümleri + parça başına birden çok malzeme) -> malzeme ailesi başına tek primitive'li küçük GLB.
# Kullanım: fbxscene2glb.py girdi.fbx cikti.glb boy_m doku_boyu "önek1=albedo1[|opacity1]" "önek2=..." ... (malzeme adı önekiyle eşleşir) ; env SKIP=Plane001,.. ile parça adı atlanır
import sys, os, io, json, struct
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, fbx
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
src, dst, H, TS = sys.argv[1], sys.argv[2], float(sys.argv[3]), int(sys.argv[4])
fam = [a.split('=', 1) for a in sys.argv[5:]]; SKIP = [s for s in os.environ.get('SKIP', '').split(',') if s]
ver, top = fbx.parse(src); ob = fbx.find(top, 'Objects')[0]; cn = fbx.find(top, 'Connections')[0]
ids = {o['props'][0]: o for o in ob['ch'] if o['props']}
nm = lambda o: str(o['props'][1]).split('\x00')[0]
def prop(o, key, dflt):
    pr = fbx.child(o, 'Properties70')
    for p in (pr['ch'] if pr else []):
        if p['props'][0] == key: return [float(x) for x in p['props'][4:7]]
    return dflt
def family(mname):
    for i, (pre, _) in enumerate(fam):
        if mname.startswith(pre): return i
    return 0
geos = {}; mats = {}   # model id -> geometry / [materials in order]
for c in cn['ch']:
    if c['props'][0] != 'OO': continue
    a, b = c['props'][1], c['props'][2]
    if a in ids and b in ids:
        if ids[a]['name'] == 'Geometry' and ids[b]['name'] == 'Model': geos[b] = ids[a]
        if ids[a]['name'] == 'Material' and ids[b]['name'] == 'Model': mats.setdefault(b, []).append(nm(ids[a]))
buckets = [([], [], []) for _ in fam]   # P,N,U per family (non-indexed triangles)
for mid, geo in geos.items():
    model = ids[mid]
    if any(s and nm(model).startswith(s) for s in SKIP): continue
    V = fbx.child(geo, 'Vertices')['props'][0].reshape(-1, 3).astype(np.float64); PI = fbx.child(geo, 'PolygonVertexIndex')['props'][0].astype(np.int64)
    GT = np.array(prop(model, 'GeometricTranslation', [0, 0, 0])); T = np.array(prop(model, 'Lcl Translation', [0, 0, 0]))
    GS = np.array(prop(model, 'GeometricScaling', [1, 1, 1])); LS = np.array(prop(model, 'Lcl Scaling', [1, 1, 1]))
    pre = prop(model, 'PreRotation', [0, 0, 0])[0]; a = np.radians(pre); R = np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]])
    def lay(name, key, idxname):
        L = fbx.child(geo, name)
        if not L: return None
        return (fbx.child(L, key)['props'][0], (fbx.child(L, idxname) or {'props': [None]})['props'][0], fbx.child(L, 'MappingInformationType')['props'][0], fbx.child(L, 'ReferenceInformationType')['props'][0])
    NL = lay('LayerElementNormal', 'Normals', 'NormalsIndex'); UL = lay('LayerElementUV', 'UV', 'UVIndex')
    ML = fbx.child(geo, 'LayerElementMaterial'); mi = fbx.child(ML, 'Materials')['props'][0] if ML and fbx.child(ML, 'Materials') else [0]; mm = fbx.child(ML, 'MappingInformationType')['props'][0] if ML else 'AllSame'
    if NL is None or UL is None: continue
    Nd = NL[0].reshape(-1, 3); Ud = UL[0].reshape(-1, 2)
    def get(L, data, k, vi):
        pos = k if L[2] == 'ByPolygonVertex' else vi
        if L[3] == 'IndexToDirect': pos = L[1][pos]
        return data[pos]
    cur = []; poly = 0; ml = mats.get(mid, ['x'])
    for k, i in enumerate(PI):
        e = i < 0; cur.append((k, ~i if e else i))
        if e:
            m = int(mi[poly]) if mm == 'ByPolygon' and poly < len(mi) else int(mi[0]); f = family(ml[m] if m < len(ml) else ml[0])
            for t in range(1, len(cur) - 1):
                for k2, vi in (cur[0], cur[t], cur[t + 1]):
                    p = R @ ((V[vi] + GT) * GS * LS) + T; n = R @ get(NL, Nd, k2, vi); u = get(UL, Ud, k2, vi)
                    buckets[f][0].append(p); buckets[f][1].append(n); buckets[f][2].append(u)
            cur = []; poly += 1
if os.environ.get('ZUP'):   # PreRotation yoksa sahne Z-yukarıdır: (x, y, z) -> (x, z, -y)
    for b in buckets:
        if b[0]: b[0][:] = [np.array([q[0], q[2], -q[1]]) for q in b[0]]; b[1][:] = [np.array([q[0], q[2], -q[1]]) for q in b[1]]
allP = np.concatenate([np.array(b[0]) for b in buckets if b[0]]); mn, mx = allP.min(0), allP.max(0)
# Z yukarı zaten PreRotation ile Y yukarıya döndü (x, z, -y); ölçek/ortalama
sc = H / (mx[1] - mn[1]); cx, cz = (mn[0] + mx[0]) / 2, (mn[2] + mx[2]) / 2
bin_ = bytearray(); bvs = []; accs = []; prims = []; mt = []; texs = []; imgs = []
def add(b, tg=None):
    while len(bin_) % 4: bin_.append(0)
    bvs.append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': len(b), **({'target': tg} if tg else {})}); bin_.extend(b); return len(bvs) - 1
for fi, (P, N, U) in enumerate(buckets):
    if not P: continue
    P = (np.array(P) - np.array([cx, mn[1], cz])) * sc; N = np.array(N); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); U = np.array(U); U[:, 1] = 1 - U[:, 1]
    q = np.round(np.concatenate([P, N, U], 1) * 1000).astype(np.int64); _, idx, inv = np.unique(q, axis=0, return_index=True, return_inverse=True)
    P, N, U = P[idx], N[idx], U[idx]; ind = inv.reshape(-1).astype(np.uint32); ab = []
    for arr, ty in ((P.astype(np.float32), 'VEC3'), (N.astype(np.float32), 'VEC3'), (U.astype(np.float32), 'VEC2')):
        a = {'bufferView': add(arr.tobytes(), 34962), 'componentType': 5126, 'count': len(arr), 'type': ty}
        if not ab: a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
        accs.append(a); ab.append(len(accs) - 1)
    accs.append({'bufferView': add(ind.tobytes(), 34963), 'componentType': 5125, 'count': len(ind), 'type': 'SCALAR'})
    files = fam[fi][1].split('|'); im = Image.open(files[0]).convert('RGB').resize((TS, TS), Image.LANCZOS); alpha = len(files) > 1
    if alpha:
        al = Image.open(files[1]).convert('L').resize((TS, TS), Image.LANCZOS); im = im.convert('RGBA'); im.putalpha(al)
    buf = io.BytesIO(); (im.save(buf, 'PNG') if alpha else im.save(buf, 'JPEG', quality=85))
    imgs.append({'bufferView': add(buf.getvalue()), 'mimeType': 'image/png' if alpha else 'image/jpeg'}); texs.append({'source': len(imgs) - 1, 'sampler': 0})
    mt.append({'pbrMetallicRoughness': {'baseColorTexture': {'index': len(texs) - 1}, 'metallicFactor': 0.0, 'roughnessFactor': 0.7}, 'doubleSided': True, **({'alphaMode': 'BLEND'} if alpha else {})})
    prims.append({'attributes': {'POSITION': ab[0], 'NORMAL': ab[1], 'TEXCOORD_0': ab[2]}, 'indices': len(accs) - 1, 'material': len(mt) - 1})
    print('aile', fam[fi][0], len(P), 'nokta', len(ind) // 3, 'üçgen', P.min(0).round(2), P.max(0).round(2))
j = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0}], 'meshes': [{'primitives': prims}], 'materials': mt, 'textures': texs, 'images': imgs,
     'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}], 'accessors': accs, 'bufferViews': bvs, 'buffers': [{'byteLength': len(bin_)}]}
js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
while len(bin_) % 4: bin_.append(0)
open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(bin_)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(bin_), 0x004E4942) + bytes(bin_))
print(dst, os.path.getsize(dst) // 1024, 'KB')
