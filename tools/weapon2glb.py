# Silah modeli (OBJ veya FBX) -> dik duran küçük GLB: uzun eksen +y (uç yukarı), genişlik x, kalınlık z, sap altta y=0, boy 1.0.
# Kullanım: weapon2glb.py girdi.obj|fbx çıktı.glb [--objs ad1,ad2] [--base renk.tga|#rrggbb] [--mr metal.tga rough.tga] [--ts 1024] [--flip] [--pca]
# OBJ'de dokulu parçalar seçilebilir (--objs); doku verilirse tek JPEG (baseColor) + metalRoughness olarak gömülür.
import sys, os, io, json, struct, argparse, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image
ap = argparse.ArgumentParser()
ap.add_argument('src'); ap.add_argument('dst'); ap.add_argument('--objs', default=''); ap.add_argument('--base', default='#8a8f98')
ap.add_argument('--mr', nargs=2); ap.add_argument('--ts', type=int, default=1024); ap.add_argument('--flip', action='store_true')
ap.add_argument('--pca', action='store_true'); ap.add_argument('--metal', type=float, default=0.5); ap.add_argument('--rough', type=float, default=0.45); ap.add_argument('--ao')
a = ap.parse_args()
P, UV, NN = [], [], []     # üçgen köşeleri
if a.src.lower().endswith('.obj') or a.src.lower().endswith('.txt'):
    V, T, N = [], [], []; cur = ''; want = set(x for x in a.objs.split(',') if x)
    for l in open(a.src, errors='replace'):
        if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('vt '): T.append([float(x) for x in l.split()[1:3]])
        elif l.startswith('vn '): N.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('o ') or l.startswith('g '): cur = l.split()[1]
        elif l.startswith('f ') and (not want or cur in want):
            idx = [tuple((int(q) - 1 if q else -1) for q in (t.split('/') + ['', ''])[:3]) for t in l.split()[1:]]
            for k in range(1, len(idx) - 1):
                for (vi, ti, ni) in (idx[0], idx[k], idx[k + 1]):
                    P.append(V[vi]); UV.append(T[ti] if ti >= 0 and T else [0, 0]); NN.append(N[ni] if ni >= 0 and N else None)
else:
    import fbx
    ver, top = fbx.parse(a.src); ob = [t for t in top if t['name'] == 'Objects'][0]
    for geo in [o for o in ob['ch'] if o['name'] == 'Geometry']:
        Vv = fbx.child(geo, 'Vertices')['props'][0].reshape(-1, 3); PI = fbx.child(geo, 'PolygonVertexIndex')['props'][0]
        lu = fbx.child(geo, 'LayerElementUV'); U = None
        if lu:
            d = fbx.child(lu, 'UV'); ix = fbx.child(lu, 'UVIndex'); U = (d['props'][0].reshape(-1, 2), ix['props'][0] if ix else None)
        poly = []
        for k, i in enumerate(PI):
            poly.append((k, i if i >= 0 else ~i))
            if i < 0:
                for t in range(1, len(poly) - 1):
                    for (kk, vi) in (poly[0], poly[t], poly[t + 1]):
                        P.append(Vv[vi].tolist()); NN.append(None)
                        UV.append((U[0][U[1][kk]] if U[1] is not None else U[0][kk]).tolist() if U else [0, 0])
                poly = []
P = np.array(P, np.float64); UV = np.array(UV, np.float32)
if a.pca:   # eğik duran modeli ana eksenlerine döndür (uzun eksen x'e gelir)
    C = P - P.mean(0); w, E = np.linalg.eigh(np.cov(C.T)); P = C @ E[:, ::-1]
# uzun ekseni bul (temel eksenler); karışık eksenler için --pca
ext = P.max(0) - P.min(0)
ax = int(np.argmax(ext)); order = [ax] + [i for i in range(3) if i != ax]
# genişlik = ikinci uzun, kalınlık = en kısa
w_ax = order[1] if ext[order[1]] >= ext[order[2]] else order[2]; t_ax = order[2] if w_ax == order[1] else order[1]
Q = np.stack([P[:, w_ax], P[:, ax], P[:, t_ax]], 1)
if np.linalg.det(np.stack([np.eye(3)[w_ax], np.eye(3)[ax], np.eye(3)[t_ax]])) < 0: Q[:, 2] *= -1   # el yönünü koru
# uç hangi tarafta? ucun yanında kesit dar, sap tarafında koruma geniş: uzun eksende iki uçtaki genişlik karşılaştırılır
y = Q[:, 1]; lo, hi = y.min(), y.max(); h = hi - lo
def span(m): return (Q[m, 0].max() - Q[m, 0].min()) if m.any() else 0
w_lo = span(y < lo + 0.25 * h); w_hi = span(y > hi - 0.25 * h)
# en geniş enine kesit (koruma) sapa yakındır: sap tarafı = en geniş kesitin yakın olduğu uç
bins = np.linspace(lo, hi, 21); ws = [span((y >= bins[i]) & (y < bins[i + 1] + 1e-9)) for i in range(20)]
gi = int(np.argmax(ws)); guard_low = gi < 10
if not guard_low: Q[:, 1] = hi + lo - Q[:, 1]; Q[:, 0] *= -1   # sap aşağıda olsun (ayna değil, 180° dönüş)
if a.flip: Q[:, 1] = hi + lo - Q[:, 1]; Q[:, 0] *= -1
Q[:, 1] -= Q[:, 1].min(); s = 1.0 / Q[:, 1].max(); Q *= s
Q[:, 0] -= (Q[:, 0].max() + Q[:, 0].min()) / 2; Q[:, 2] -= (Q[:, 2].max() + Q[:, 2].min()) / 2
print('eksenler uzun/genişlik/kalınlık', ax, w_ax, t_ax, 'koruma altta' if guard_low else 'çevrildi', 'bbox', Q.min(0).round(3), Q.max(0).round(3), 'üçgen', len(Q) // 3)
# düz normaller değil: komşu birleştirerek yumuşak normal
q = np.round(np.concatenate([Q, UV], 1) * 2000).astype(np.int64)
_, idx, inv = np.unique(q, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1)
Pv = Q[idx].astype(np.float32); Uv = UV[idx].astype(np.float32); tri = inv.reshape(-1, 3)
pk = np.round(Pv * 2000).astype(np.int64); _, pid = np.unique(pk, axis=0, return_inverse=True); pid = pid.reshape(-1)
fn = np.cross(Pv[tri[:, 1]] - Pv[tri[:, 0]], Pv[tri[:, 2]] - Pv[tri[:, 0]])
acc = np.zeros((pid.max() + 1, 3))
for k in range(3): np.add.at(acc, pid[tri[:, k]], fn)
Nv = (acc[pid] / np.maximum(1e-9, np.linalg.norm(acc[pid], axis=1, keepdims=True))).astype(np.float32)
Uv[:, 1] = 1 - Uv[:, 1]
binb = bytearray(); bvs = []; accs = []
def add(data, tg=None):
    while len(binb) % 4: binb.append(0)
    o = len(binb); binb.extend(data); bv = {'buffer': 0, 'byteOffset': o, 'byteLength': len(data)}
    if tg: bv['target'] = tg
    bvs.append(bv); return len(bvs) - 1
attrs = {}
for nm, arr, ty in (('POSITION', Pv, 'VEC3'), ('NORMAL', Nv, 'VEC3'), ('TEXCOORD_0', Uv, 'VEC2')):
    bi = add(arr.tobytes(), 34962); d = {'bufferView': bi, 'componentType': 5126, 'count': len(arr), 'type': ty}
    if nm == 'POSITION': d['min'] = Pv.min(0).tolist(); d['max'] = Pv.max(0).tolist()
    accs.append(d); attrs[nm] = len(accs) - 1
bi = add(tri.reshape(-1).astype(np.uint32).tobytes(), 34963); accs.append({'bufferView': bi, 'componentType': 5125, 'count': tri.size, 'type': 'SCALAR'})
mat = {'doubleSided': True, 'pbrMetallicRoughness': {'metallicFactor': a.metal, 'roughnessFactor': a.rough}}
images, textures = [], []
def jpg(im, q=86):
    b = io.BytesIO(); im.save(b, 'JPEG', quality=q); return add(b.getvalue())
if a.base.startswith('#'):
    c = [int(a.base[i:i + 2], 16) / 255 for i in (1, 3, 5)]; mat['pbrMetallicRoughness']['baseColorFactor'] = c + [1]
    if a.ao:    # yalnız AO dokusu var: renk dokusu olarak gri tonlu AO'yu renkle çarp
        ao = Image.open(a.ao).convert('L').resize((a.ts, a.ts), Image.LANCZOS)
        arr = np.asarray(ao, np.float32)[..., None] / 255; col = np.array([int(a.base[i:i + 2], 16) for i in (1, 3, 5)], np.float32)
        im = Image.fromarray(np.clip((0.35 + 0.65 * arr) * col * 1.0, 0, 255).astype(np.uint8)); images.append({'bufferView': jpg(im), 'mimeType': 'image/jpeg'})
        textures.append({'source': 0, 'sampler': 0}); mat['pbrMetallicRoughness']['baseColorTexture'] = {'index': 0}; mat['pbrMetallicRoughness']['baseColorFactor'] = [1, 1, 1, 1]
else:
    im = Image.open(a.base).convert('RGB').resize((a.ts, a.ts), Image.LANCZOS); images.append({'bufferView': jpg(im), 'mimeType': 'image/jpeg'})
    textures.append({'source': 0, 'sampler': 0}); mat['pbrMetallicRoughness']['baseColorTexture'] = {'index': 0}
    if a.mr:
        me = Image.open(a.mr[0]).convert('L').resize((a.ts // 2, a.ts // 2), Image.LANCZOS); ro = Image.open(a.mr[1]).convert('L').resize((a.ts // 2, a.ts // 2), Image.LANCZOS)
        z = Image.new('L', me.size, 0); images.append({'bufferView': jpg(Image.merge('RGB', (z, ro, me)), 88), 'mimeType': 'image/jpeg'})
        textures.append({'source': 1, 'sampler': 0}); mat['pbrMetallicRoughness']['metallicRoughnessTexture'] = {'index': 1}
        mat['pbrMetallicRoughness']['metallicFactor'] = 1.0; mat['pbrMetallicRoughness']['roughnessFactor'] = 1.0
g = {'asset': {'version': '2.0', 'generator': 'weapon2glb'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0}],
     'meshes': [{'primitives': [{'attributes': attrs, 'indices': len(accs) - 1, 'material': 0}]}], 'materials': [mat],
     'accessors': accs, 'bufferViews': bvs, 'buffers': [{'byteLength': len(binb)}]}
if textures: g['textures'] = textures; g['images'] = images; g['samplers'] = [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}]
js = json.dumps(g, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
bb = bytes(binb) + b'\0' * (-len(binb) % 4)
open(a.dst, 'wb').write(b'glTF' + struct.pack('<II', 2, 28 + len(js) + len(bb)) + struct.pack('<I', len(js)) + b'JSON' + js + struct.pack('<I', len(bb)) + b'BIN\0' + bb)
print('yazıldı', a.dst, os.path.getsize(a.dst) // 1024, 'KB')
