# Çok parçalı, iskeletsiz FBX (ejderha) -> tek GLB. Hiyerarşi (Lcl TRS) köşelere pişirilir, her malzeme ayrı primitive.
# Kullanım: dragon2glb.py girdi.fbx çıktı.glb [--tex klasör] [--ts 1024] [--height 1.0] [--tint #rrggbb]
#   --tex  : dokuların bulunduğu klasör (FBX'te yalnızca adı geçer); bulunamayanlar düz renk olur
#   --height: model +y'de bu boya ölçeklenir, ayaklar y=0, x/z ortalanır
#   --front : modelin baktığı yön (-z için "-z", +z için "z"); çıktıda baş +z'ye bakar
import sys, os, io, json, struct, math, argparse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, fbx
from PIL import Image
ap = argparse.ArgumentParser()
ap.add_argument('src'); ap.add_argument('dst'); ap.add_argument('--tex', default=''); ap.add_argument('--ts', type=int, default=1024)
ap.add_argument('--height', type=float, default=0); ap.add_argument('--tint', default=''); ap.add_argument('--skip', default='')
ap.add_argument('--rotate', type=float, default=0.0); ap.add_argument('--noscale', action='store_true')
ap.add_argument('--parts', default=''); ap.add_argument('--groundy', type=float, default=None); ap.add_argument('--dump', action='store_true'); ap.add_argument('--emit', default='')
a = ap.parse_args()
ver, top = fbx.parse(a.src); ob = fbx.find(top, 'Objects')[0]; cn = fbx.find(top, 'Connections')[0]
byid = {o['props'][0]: o for o in ob['ch']}
nm = lambda o: str(o['props'][1]).split('\x00')[0]
conns = [c['props'] for c in cn['ch']]
def props(o):
    p = fbx.child(o, 'Properties70'); d = {}
    for q in (p['ch'] if p else []): d[q['props'][0]] = [float(x) for x in q['props'][4:] if not isinstance(x, str)]
    return d
def rot(e):
    x, y, z = [math.radians(v) for v in e]
    cx, sx, cy, sy, cz, sz = math.cos(x), math.sin(x), math.cos(y), math.sin(y), math.cos(z), math.sin(z)
    Rx = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]); Ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]); Rz = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return Rz @ Ry @ Rx
def local(o):
    d = props(o); M = np.eye(4)
    t = d.get('Lcl Translation', [0, 0, 0]); r = d.get('Lcl Rotation', [0, 0, 0]); s = d.get('Lcl Scaling', [1, 1, 1])
    pre = d.get('PreRotation', [0, 0, 0])
    M[:3, :3] = rot(pre) @ rot(r) @ np.diag(s); M[:3, 3] = t; return M
parent = {}; children = {}
for p in conns:
    if p[0] == 'OO' and p[1] in byid and p[2] in byid and byid[p[1]]['name'] == 'Model' and byid[p[2]]['name'] == 'Model': parent[p[1]] = p[2]
def world(i):
    M = local(byid[i]); return (world(parent[i]) @ M) if i in parent else M
geoOf = {}; matsOf = {}
for p in conns:
    if p[0] == 'OO' and p[1] in byid and p[2] in byid:
        if byid[p[1]]['name'] == 'Geometry' and byid[p[2]]['name'] == 'Model': geoOf[p[2]] = p[1]
        if byid[p[1]]['name'] == 'Material' and byid[p[2]]['name'] == 'Model': matsOf.setdefault(p[2], []).append(p[1])
texOf = {}    # materyal id -> {kanal: dosya adı}
for p in conns:
    if p[0] == 'OP' and p[1] in byid and p[2] in byid and byid[p[1]]['name'] == 'Texture' and byid[p[2]]['name'] == 'Material':
        tx = byid[p[1]]; fn = fbx.child(tx, 'FileName') or fbx.child(tx, 'RelativeFilename')
        # doku -> video bağlantısı (dosya adı Video düğümünde)
        name = os.path.basename(str(fn['props'][0]).replace('\\', '/')) if fn and fn['props'] else ''
        texOf.setdefault(p[2], {})[p[3]] = name
# iskeletli parçalar: dünya matrisi = skin cluster'ının 'Transform' matrisi (bağlama anındaki mesh dünya matrisi)
skin2geo = {p[1]: p[2] for p in conns if p[0] == 'OO' and p[1] in byid and byid[p[1]]['name'] == 'Deformer' and byid[p[1]]['props'][2] == 'Skin' and p[2] in byid}
bindM = {}
for p in conns:
    if p[0] == 'OO' and p[1] in byid and byid[p[1]]['name'] == 'Deformer' and byid[p[1]]['props'][2] == 'Cluster' and p[2] in skin2geo:
        g = skin2geo[p[2]]
        if g not in bindM:
            T = fbx.child(byid[p[1]], 'Transform')
            if T: bindM[g] = np.array(T['props'][0]).reshape(4, 4).T
skip = set(x for x in a.skip.split(',') if x)
pcol = dict(kv.split('=') for kv in a.parts.split(',') if kv)   # parça adı=renk
prims = {}   # malzeme id -> (P,N,U) listeleri
def load_geo(g):
    V = fbx.child(g, 'Vertices')['props'][0].reshape(-1, 3).astype(np.float64); PI = fbx.child(g, 'PolygonVertexIndex')['props'][0].astype(np.int64)
    def lay(name, dn, idn):
        L = fbx.child(g, name)
        if not L: return None
        return (fbx.child(L, dn)['props'][0], (fbx.child(L, idn) or {'props': [None]})['props'][0], fbx.child(L, 'MappingInformationType')['props'][0], fbx.child(L, 'ReferenceInformationType')['props'][0])
    Nl = lay('LayerElementNormal', 'Normals', 'NormalsIndex'); Ul = lay('LayerElementUV', 'UV', 'UVIndex')
    tris = []; cur = []
    for k, i in enumerate(PI):
        e = i < 0; cur.append((k, ~i if e else i))
        if e:
            for t in range(1, len(cur) - 1): tris.append((cur[0], cur[t], cur[t + 1]))
            cur = []
    def get(l, dim, k, vi):
        data, idx, mp, ref = l; data = data.reshape(-1, dim); pos = k if mp == 'ByPolygonVertex' else vi
        if ref == 'IndexToDirect': pos = idx[pos]
        return data[pos]
    P, N, U = [], [], []
    for tri in tris:
        for k, vi in tri:
            P.append(V[vi]); N.append(get(Nl, 3, k, vi) if Nl else [0, 1, 0]); U.append(get(Ul, 2, k, vi) if Ul else [0, 0])
    return np.array(P), np.array(N), np.array(U)
for mid, o in byid.items():
    if o['name'] != 'Model' or mid not in geoOf: continue
    if nm(o) in skip: continue
    g = byid[geoOf[mid]]
    if not fbx.child(g, 'PolygonVertexIndex'): continue
    M = bindM.get(geoOf[mid], world(mid)); P, N, U = load_geo(g)
    # ölçek/koordinat: Blender FBX'i Y-up cm
    P = (np.c_[P, np.ones(len(P))] @ M.T)[:, :3]; R = M[:3, :3]
    N = N @ np.linalg.inv(R).T; N /= np.maximum(1e-9, np.linalg.norm(N, axis=1, keepdims=True))
    mid2 = (matsOf.get(mid) or [0])[0]
    prims.setdefault((mid2, pcol.get(nm(o))), []).append((P, N, U, nm(o)))
    if a.dump: print(nm(o), len(P) // 3, 'tri', 'mat', nm(byid[mid2]) if mid2 in byid else None, P.min(0).round(1), P.max(0).round(1))
if a.dump: sys.exit()
allP = np.concatenate([p[0] for v in prims.values() for p in v])
if a.rotate:
    c, s = math.cos(math.radians(a.rotate)), math.sin(math.radians(a.rotate))
    Rm = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
    prims = {k: [(P @ Rm.T, N @ Rm.T, U, n) for (P, N, U, n) in v] for k, v in prims.items()}
    allP = np.concatenate([p[0] for v in prims.values() for p in v])
mn, mx = allP.min(0), allP.max(0); H = mx[1] - mn[1]
sc = (a.height / H) if a.height else 0.01
off = np.array([-(mn[0] + mx[0]) / 2, -(mn[1] if a.groundy is None else a.groundy), -(mn[2] + mx[2]) / 2])
print('kutu', mn.round(1), mx.round(1), 'ölçek', round(sc, 5))
bin_ = bytearray(); bvs = []; accs = []; images = []; textures = []; materials = []; meshprims = []
def add(b, tg=None):
    while len(bin_) % 4: bin_.append(0)
    bvs.append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': len(b), **({'target': tg} if tg else {})}); bin_.extend(b); return len(bvs) - 1
def findtex(name):
    if not name or not a.tex: return None
    for r, _, fs in os.walk(a.tex):
        for f in fs:
            if f.lower() == name.lower(): return os.path.join(r, f)
    return None
cache = {}
def tex(path, size, fmt='JPEG', mode='RGB', fn=None):
    key = (path, size, fmt, mode)
    if key in cache: return cache[key]
    im = Image.open(path)
    im = im.convert(mode) if mode != 'RGBA' else im.convert('RGBA')
    if fn: im = fn(im)
    im = im.resize((size, size), Image.LANCZOS) if im.size[0] != size else im
    buf = io.BytesIO(); im.save(buf, fmt, **({'quality': 86} if fmt == 'JPEG' else {'optimize': False}))
    images.append({'bufferView': add(buf.getvalue()), 'mimeType': 'image/jpeg' if fmt == 'JPEG' else 'image/png'})
    textures.append({'source': len(images) - 1, 'sampler': 0}); cache[key] = len(textures) - 1; return cache[key]
def hexc(h):   # sRGB onaltılık renk -> glTF'nin doğrusal renk uzayı
    h = h.lstrip('#'); return [(((v + 0.055) / 1.055) ** 2.4 if v > 0.04045 else v / 12.92) for v in (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))]
emit_mats = set(x for x in a.emit.split(',') if x)
for (mid, pc), lst in prims.items():
    P = np.concatenate([p[0] for p in lst]); N = np.concatenate([p[1] for p in lst]); U = np.concatenate([p[2] for p in lst])
    P = (P + off) * sc
    U = U.copy(); U[:, 1] = 1 - U[:, 1]
    q = np.round(np.concatenate([P, N, U], 1) * 1000).astype(np.int64)
    _, idx, inv = np.unique(q, axis=0, return_index=True, return_inverse=True)
    P2, N2, U2 = P[idx], N[idx], U[idx]; ind = inv.reshape(-1).astype(np.uint32)
    ab = []
    for arr, ty in ((P2.astype(np.float32), 'VEC3'), (N2.astype(np.float32), 'VEC3'), (U2.astype(np.float32), 'VEC2')):
        ac = {'bufferView': add(arr.tobytes(), 34962), 'componentType': 5126, 'count': len(arr), 'type': ty}
        if ty == 'VEC3' and arr is not N2.astype(np.float32): pass
        accs.append(ac); ab.append(len(accs) - 1)
    accs[ab[0]]['min'] = P2.min(0).tolist(); accs[ab[0]]['max'] = P2.max(0).tolist()
    accs.append({'bufferView': add(ind.tobytes(), 34963), 'componentType': 5125, 'count': len(ind), 'type': 'SCALAR'})
    mo = byid.get(mid); mname = nm(mo) if mo else 'm'; ch = texOf.get(mid, {})
    pbr = {'metallicFactor': 0.0, 'roughnessFactor': 0.8}; mt = {'name': mname}
    dc = props(mo).get('DiffuseColor', [0.6, 0.6, 0.6]) if mo else [0.6, 0.6, 0.6]
    pbr['baseColorFactor'] = [dc[0], dc[1], dc[2], 1]
    bp = findtex(ch.get('DiffuseColor'))
    if bp:
        pbr['baseColorTexture'] = {'index': tex(bp, a.ts)}; pbr['baseColorFactor'] = [1, 1, 1, 1]
        rp, mp_ = findtex(ch.get('ShininessExponent')), findtex(ch.get('ReflectionFactor'))
        if rp and mp_:
            r = Image.open(rp).convert('L').resize((a.ts // 2, a.ts // 2)); m = Image.open(mp_).convert('L').resize((a.ts // 2, a.ts // 2))
            comb = Image.merge('RGB', (Image.new('L', r.size, 255), r, m)); buf = io.BytesIO(); comb.save(buf, 'JPEG', quality=86)
            images.append({'bufferView': add(buf.getvalue()), 'mimeType': 'image/jpeg'}); textures.append({'source': len(images) - 1, 'sampler': 0})
            pbr['metallicRoughnessTexture'] = {'index': len(textures) - 1}; pbr['metallicFactor'] = 1.0; pbr['roughnessFactor'] = 1.0
        npth = findtex(ch.get('NormalMap'))
        if npth: mt['normalTexture'] = {'index': tex(npth, a.ts)}
    ep = findtex(ch.get('EmissiveColor'))
    if ep:
        mt['emissiveTexture'] = {'index': tex(ep, a.ts // 2)}; mt['emissiveFactor'] = [1, 1, 1]
    if mname in emit_mats: mt['emissiveFactor'] = [1, 0.6, 0.15]
    if a.tint and not bp: pbr['baseColorFactor'] = hexc(a.tint) + [1]
    if pc: pbr['baseColorFactor'] = hexc(pc) + [1]; pbr['roughnessFactor'] = 0.7
    mt['pbrMetallicRoughness'] = pbr; materials.append(mt)
    meshprims.append({'attributes': {'POSITION': ab[0], 'NORMAL': ab[1], 'TEXCOORD_0': ab[2]}, 'indices': len(accs) - 1, 'material': len(materials) - 1})
    print(' parça', mname, len(P2), 'nokta', len(ind) // 3, 'üçgen', 'doku' if bp else 'düz', list(ch.items())[:6])
j = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0}], 'meshes': [{'primitives': meshprims}],
     'materials': materials, 'accessors': accs, 'bufferViews': bvs, 'buffers': [{'byteLength': len(bin_)}]}
if textures: j['textures'] = textures; j['images'] = images; j['samplers'] = [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}]
js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
while len(bin_) % 4: bin_.append(0)
open(a.dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(bin_)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(bin_), 0x004E4942) + bytes(bin_))
print(a.dst, os.path.getsize(a.dst) // 1024, 'KB')
