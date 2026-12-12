# Çok malzemeli dokulu FBX silah (altın/siyah metal, mücevher, süs, kumaş) -> dik duran küçük GLB (boy 1.0, sap altta, uç +y).
# Kullanım: dagger_pbr2glb.py girdi.fbx doku_klasörü çıktı.glb [doku_boyutu=512]
import sys, os, io, json, struct, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, fbx
from PIL import Image
src, texdir, dst = sys.argv[1:4]; TS = int(sys.argv[4]) if len(sys.argv) > 4 else 512
ver, top = fbx.parse(src)
ob = [t for t in top if t['name'] == 'Objects'][0]; cn = [t for t in top if t['name'] == 'Connections'][0]
byid = {o['props'][0]: o for o in ob['ch']}; conn = [c['props'] for c in cn['ch']]
nm = lambda o: o['props'][1].split('\x00')[0]
def prop(o, name):
    p = fbx.child(o, 'Properties70')
    if p:
        for q in p['ch']:
            if q['props'][0] == name: return [float(x) for x in q['props'][4:7]]
def trs(o):
    t = prop(o, 'Lcl Translation') or [0, 0, 0]; r = prop(o, 'Lcl Rotation') or [0, 0, 0]; s = prop(o, 'Lcl Scaling') or [1, 1, 1]
    rx, ry, rz = [math.radians(x) for x in r]
    Rx = np.array([[1, 0, 0], [0, math.cos(rx), -math.sin(rx)], [0, math.sin(rx), math.cos(rx)]])
    Ry = np.array([[math.cos(ry), 0, math.sin(ry)], [0, 1, 0], [-math.sin(ry), 0, math.cos(ry)]])
    Rz = np.array([[math.cos(rz), -math.sin(rz), 0], [math.sin(rz), math.cos(rz), 0], [0, 0, 1]])
    return (Rz @ Ry @ Rx) @ np.diag(s), np.array(t)
def world(mo):
    Mw = np.eye(4); cur = mo
    while cur is not None:
        M3, T3 = trs(cur); A = np.eye(4); A[:3, :3] = M3; A[:3, 3] = T3; Mw = A @ Mw
        cur = next((byid[c[2]] for c in conn if c[0] == 'OO' and c[1] == cur['props'][0] and c[2] in byid and byid[c[2]]['name'] == 'Model'), None)
    return Mw
SKIP = set(os.environ.get('SKIP', '').split(',')) - {''}
prims = {}   # malzeme adı -> [pos, uv]
for mo in [o for o in ob['ch'] if o['name'] == 'Model']:
    if nm(mo) in SKIP: continue
    mid = mo['props'][0]
    geo = next((byid[c[1]] for c in conn if c[0] == 'OO' and c[2] == mid and c[1] in byid and byid[c[1]]['name'] == 'Geometry'), None)
    if not geo: continue
    mats = [byid[c[1]] for c in conn if c[0] == 'OO' and c[2] == mid and c[1] in byid and byid[c[1]]['name'] == 'Material']
    W = world(mo); M = W[:3, :3]; T = W[:3, 3]
    V = fbx.child(geo, 'Vertices')['props'][0].reshape(-1, 3); PI = fbx.child(geo, 'PolygonVertexIndex')['props'][0]
    lu = fbx.child(geo, 'LayerElementUV'); lm = fbx.child(geo, 'LayerElementMaterial')
    U = UI = None
    if lu:
        U = fbx.child(lu, 'UV')['props'][0].reshape(-1, 2); ix = fbx.child(lu, 'UVIndex'); UI = ix['props'][0] if ix else None
    MIn = fbx.child(lm, 'Materials') if lm else None; MI = MIn['props'][0] if MIn else np.array([0])
    poly = []; pi = 0
    for k, i in enumerate(PI):
        poly.append((k, i if i >= 0 else ~i))
        if i < 0:
            mi = int(MI[pi]) if len(MI) > 1 else int(MI[0]); pi += 1
            mname = nm(mats[mi]) if mi < len(mats) else (nm(mats[0]) if mats else 'Metal Gold')
            P = prims.setdefault(mname, [[], []])
            for t in range(1, len(poly) - 1):
                for (kk, vi) in (poly[0], poly[t], poly[t + 1]):
                    P[0].append(M @ V[vi] + T)
                    P[1].append((U[UI[kk]] if UI is not None else U[kk]) if U is not None else np.zeros(2))
            poly = []
allp = np.concatenate([np.array(p[0]) for p in prims.values()])
print('malzemeler', {k: len(v[0]) // 3 for k, v in prims.items()}, 'bbox', allp.min(0).round(2), allp.max(0).round(2))
# yön: uzun eksen -> y, genişlik -> x, kalınlık -> z; en geniş kesit (koruma) altta kalacak şekilde çevir
ext = allp.max(0) - allp.min(0); ax = int(np.argmax(ext)); rest = [i for i in range(3) if i != ax]
w_ax = rest[0] if ext[rest[0]] >= ext[rest[1]] else rest[1]; t_ax = [i for i in rest if i != w_ax][0]
sign = 1 if np.linalg.det(np.stack([np.eye(3)[w_ax], np.eye(3)[ax], np.eye(3)[t_ax]])) > 0 else -1
def conv(P):
    Q = np.stack([P[:, w_ax], P[:, ax], P[:, t_ax] * sign], 1); return Q
A = conv(allp); lo, hi = A[:, 1].min(), A[:, 1].max(); h = hi - lo
def span(m): return A[m, 0].max() - A[m, 0].min() if m.any() else 0
bins = np.linspace(lo, hi, 21); ws = [span((A[:, 1] >= bins[i]) & (A[:, 1] < bins[i + 1] + 1e-9)) for i in range(20)]
flip = int(np.argmax(ws)) >= 10
if os.environ.get('FLIP'): flip = not flip
def fin(P):
    Q = conv(P)
    if flip: Q[:, 1] = hi + lo - Q[:, 1]; Q[:, 0] *= -1
    return Q
A = fin(allp); mn = A.min(0); s = 1.0 / (A[:, 1].max() - mn[1]); ctr = (A.max(0) + A.min(0)) / 2
def norm(P):
    Q = fin(P); Q[:, 1] -= mn[1]; Q[:, 0] -= ctr[0]; Q[:, 2] -= ctr[2]; return Q * s
binb = bytearray(); bvs = []; accs = []; images = []; textures = []; materials = []; meshp = []
def add(data, tg=None):
    while len(binb) % 4: binb.append(0)
    o = len(binb); binb.extend(data); bv = {'buffer': 0, 'byteOffset': o, 'byteLength': len(data)}
    if tg: bv['target'] = tg
    bvs.append(bv); return len(bvs) - 1
def tex(path, mode='RGB', q=86):
    im = Image.open(path).convert(mode).resize((TS, TS), Image.LANCZOS); b = io.BytesIO(); im.save(b, 'JPEG', quality=q)
    images.append({'bufferView': add(b.getvalue()), 'mimeType': 'image/jpeg'}); textures.append({'source': len(images) - 1, 'sampler': 0}); return len(textures) - 1
def tp(n):
    p = os.path.join(texdir, n + '.png'); return p if os.path.exists(p) else None
MAT = {'Metal Gold': 'metal_gold', 'Metal Black': 'metal_black', 'Jewel': 'jewel', 'Decoration': 'decoration', 'Cloth': 'cloth'}
for mname, (pp, uu) in prims.items():
    pre = MAT.get(mname, 'metal_gold')
    Pq = norm(np.array(pp)).astype(np.float32); Uq = np.array(uu, np.float32); Uq[:, 1] = 1 - Uq[:, 1]
    CELL = float(os.environ.get('CELL', 0))
    if CELL:   # düşük poligon: aynı hücredeki (konum + uv) noktaları birleştir
        q = np.concatenate([np.floor(Pq / CELL), np.floor(Uq * 24)], 1).astype(np.int64)
        _, inv, cnt = np.unique(q, axis=0, return_inverse=True, return_counts=True); inv = inv.reshape(-1)
        Pv = np.stack([np.bincount(inv, Pq[:, k]) / cnt for k in range(3)], 1).astype(np.float32)
        Uv = np.stack([np.bincount(inv, Uq[:, k]) / cnt for k in range(2)], 1).astype(np.float32)
        tri = inv.reshape(-1, 3); ok = (tri[:, 0] != tri[:, 1]) & (tri[:, 1] != tri[:, 2]) & (tri[:, 0] != tri[:, 2]); tri = tri[ok]
        used = np.unique(tri); remap = np.full(len(Pv), -1); remap[used] = np.arange(len(used)); Pv = Pv[used]; Uv = Uv[used]; tri = remap[tri]
    else:
        q = np.round(np.concatenate([Pq, Uq], 1) * 2000).astype(np.int64)
        _, idx, inv = np.unique(q, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1)
        Pv = Pq[idx]; Uv = Uq[idx]; tri = inv.reshape(-1, 3)
    print('  ', mname, len(Pv), 'nokta', len(tri), 'üçgen')
    pk = np.round(Pv * 2000).astype(np.int64); _, pid = np.unique(pk, axis=0, return_inverse=True); pid = pid.reshape(-1)
    fn = np.cross(Pv[tri[:, 1]] - Pv[tri[:, 0]], Pv[tri[:, 2]] - Pv[tri[:, 0]]); acc = np.zeros((pid.max() + 1, 3))
    for k in range(3): np.add.at(acc, pid[tri[:, k]], fn)
    Nv = (acc[pid] / np.maximum(1e-9, np.linalg.norm(acc[pid], axis=1, keepdims=True))).astype(np.float32)
    at = {}
    for name, arr, ty in (('POSITION', Pv, 'VEC3'), ('NORMAL', Nv, 'VEC3'), ('TEXCOORD_0', Uv, 'VEC2')):
        d = {'bufferView': add(arr.tobytes(), 34962), 'componentType': 5126, 'count': len(arr), 'type': ty}
        if name == 'POSITION': d['min'] = Pv.min(0).tolist(); d['max'] = Pv.max(0).tolist()
        accs.append(d); at[name] = len(accs) - 1
    accs.append({'bufferView': add(tri.reshape(-1).astype(np.uint16 if len(Pv) < 65535 else np.uint32).tobytes(), 34963), 'componentType': 5123 if len(Pv) < 65535 else 5125, 'count': tri.size, 'type': 'SCALAR'})
    m = {'name': mname, 'doubleSided': True, 'pbrMetallicRoughness': {'metallicFactor': 0.0, 'roughnessFactor': 0.6}}
    if tp(pre + '_diff'): m['pbrMetallicRoughness']['baseColorTexture'] = {'index': tex(tp(pre + '_diff'))}
    ro, me = tp(pre + '_rough'), tp(pre + '_metal')
    if ro or me:
        r = Image.open(ro).convert('L').resize((TS // 2, TS // 2), Image.LANCZOS) if ro else Image.new('L', (TS // 2, TS // 2), 150)
        e = Image.open(me).convert('L').resize((TS // 2, TS // 2), Image.LANCZOS) if me else Image.new('L', (TS // 2, TS // 2), 0)
        b = io.BytesIO(); Image.merge('RGB', (Image.new('L', r.size, 0), r, e)).save(b, 'JPEG', quality=88)
        images.append({'bufferView': add(b.getvalue()), 'mimeType': 'image/jpeg'}); textures.append({'source': len(images) - 1, 'sampler': 0})
        m['pbrMetallicRoughness']['metallicRoughnessTexture'] = {'index': len(textures) - 1}
        m['pbrMetallicRoughness']['metallicFactor'] = 1.0 if me else 0.0; m['pbrMetallicRoughness']['roughnessFactor'] = 1.0
    if tp(pre + '_emit'): m['emissiveTexture'] = {'index': tex(tp(pre + '_emit'))}; m['emissiveFactor'] = [1, 1, 1]
    materials.append(m); meshp.append({'attributes': at, 'indices': len(accs) - 1, 'material': len(materials) - 1})
g = {'asset': {'version': '2.0', 'generator': 'dagger_pbr2glb'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0}], 'meshes': [{'primitives': meshp}],
     'materials': materials, 'accessors': accs, 'bufferViews': bvs, 'buffers': [{'byteLength': len(binb)}],
     'textures': textures, 'images': images, 'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}]}
js = json.dumps(g, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); bb = bytes(binb) + b'\0' * (-len(binb) % 4)
open(dst, 'wb').write(b'glTF' + struct.pack('<II', 2, 28 + len(js) + len(bb)) + struct.pack('<I', len(js)) + b'JSON' + js + struct.pack('<I', len(bb)) + b'BIN\0' + bb)
print('yazıldı', dst, os.path.getsize(dst) // 1024, 'KB', 'çevrildi' if flip else 'sap altta')
