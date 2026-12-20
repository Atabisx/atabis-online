# Anka kuşu (statik, 18 doku) -> küçük GLB: gövde / sol kanat / sağ kanat / kuyruk ayrı düğümler (kodla çırpılır).
# Kullanım: glbslim ile sadeleştirilmiş GLB girdi: python3 tools/anka2glb.py slim.glb out.glb [boy_m=3.2] [doku=512]
import sys, json, struct, io
import numpy as np
from PIL import Image
src, dst = sys.argv[1:3]; H = float(sys.argv[3]) if len(sys.argv) > 3 else 3.2; TS = int(sys.argv[4]) if len(sys.argv) > 4 else 512
d = open(src, 'rb').read(); L = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + L]); B = d[20 + L + 8:]
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}; DT = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8}
def rd(i):
    a = j['accessors'][i]; bv = j['bufferViews'][a['bufferView']]; n = NC[a['type']]; dt = DT[a['componentType']]
    return np.frombuffer(B, dt, a['count'] * n, bv.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, n)
def local(n):
    if 'matrix' in n: return np.array(n['matrix']).reshape(4, 4).T
    M = np.eye(4)
    if 'scale' in n: M = np.diag(list(n['scale']) + [1]) @ M
    if 'rotation' in n:
        x, y, z, w = n['rotation']; R = np.eye(4)
        R[:3, :3] = [[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]]; M = R @ M
    if 'translation' in n: T = np.eye(4); T[:3, 3] = n['translation']; M = T @ M
    return M
prims = []   # (mat, P, N, UV, I)
def walk(i, M):
    n = j['nodes'][i]; M = M @ local(n)
    if 'mesh' in n:
        for p in j['meshes'][n['mesh']]['primitives']:
            at = p['attributes']; P = rd(at['POSITION']).astype(np.float64); N = rd(at['NORMAL']).astype(np.float64)
            P = (M @ np.c_[P, np.ones(len(P))].T).T[:, :3]; N = (M[:3, :3] @ N.T).T; N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
            prims.append((p['material'], P, N, rd(at['TEXCOORD_0']).astype(np.float32), rd(p['indices']).ravel().astype(np.int64)))
    for c in n.get('children', []): walk(c, M)
for r in j['scenes'][0]['nodes']: walk(r, np.eye(4))
allP = np.concatenate([p[1] for p in prims]); lo, hi = allP.min(0), allP.max(0); print('ham kutu', lo.round(2), hi.round(2))

# Blender Z-yukarı / Y-ileri -> bizim Y-yukarı / Z-ileri (x' = -x, y' = z, z' = y); kanat açıklığı H metre
conv = lambda a: np.stack([-a[:, 0], a[:, 2], a[:, 1]], 1)
span = hi[0] - lo[0]; K = H / span
cen = np.array([0, 0, 0.0]); 
prims = [(m, conv(P) * K, conv(Nn), U, I) for m, P, Nn, U, I in prims]
allP = np.concatenate([p[1] for p in prims]); lo, hi = allP.min(0), allP.max(0)
# zemin: gövde alt noktası (bacaklar) y=0, x/z ortala
bodyP = np.concatenate([p[1] for p in prims if p[0] in (0, 1, 2, 3)]); sh = np.array([-(lo[0] + hi[0]) / 2, -bodyP[:, 1].min(), -bodyP[:, 2].mean()])
prims = [(m, P + sh, Nn, U, I) for m, P, Nn, U, I in prims]
print('ölçek', round(K, 4), 'kutu', (lo + sh).round(2), (hi + sh).round(2))
def split(mat, P, Nn, U, I, keep):
    k = keep(P)[I.reshape(-1, 3)].all(1); T = I.reshape(-1, 3)[k]
    used, inv = np.unique(T, return_inverse=True); return P[used], Nn[used], U[used], inv.reshape(-1).astype(np.uint32)
parts = {'body': [], 'wingL': [], 'wingR': [], 'tail': []}
for m, P, Nn, U, I in prims:
    if m == 4:
        parts['wingL'].append((m,) + split(m, P, Nn, U, I, lambda q: q[:, 0] > 0)); parts['wingR'].append((m,) + split(m, P, Nn, U, I, lambda q: q[:, 0] <= 0))
    elif m == 5: parts['tail'].append((m, P, Nn, U, I.astype(np.uint32)))
    else: parts['body'].append((m, P, Nn, U, I.astype(np.uint32)))
def pivot(name):
    P = np.concatenate([p[1] for p in parts[name]])
    if name == 'wingL': a = P[P[:, 0] < P[:, 0].min() + 0.35 * K * 10]; return np.array([P[:, 0].min(), a[:, 1].mean(), a[:, 2].mean()])
    if name == 'wingR': a = P[P[:, 0] > P[:, 0].max() - 0.35 * K * 10]; return np.array([P[:, 0].max(), a[:, 1].mean(), a[:, 2].mean()])
    if name == 'tail': a = P[P[:, 2] > P[:, 2].max() - 0.25]; return a.mean(0)
    return np.zeros(3)
bin_ = bytearray(); bvs = []; accs = []
def add(b, tg=None):
    while len(bin_) % 4: bin_.append(0)
    bvs.append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': len(b), **({'target': tg} if tg else {})}); bin_.extend(b); return len(bvs) - 1
def acc(arr, ty, ct, tg=34962, mm=False):
    a = {'bufferView': add(arr.tobytes(), tg), 'componentType': ct, 'count': len(arr), 'type': ty}
    if mm: a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
    accs.append(a); return len(accs) - 1
# dokular: yalnız baseColor (malzeme başına), JPEG
imgs, texs, mats, matmap = [], [], [], {}
for mi, mt in enumerate(j['materials']):
    ti = mt['pbrMetallicRoughness']['baseColorTexture']['index']; im = j['images'][j['textures'][ti]['source']]; bv = j['bufferViews'][im['bufferView']]
    I_ = Image.open(io.BytesIO(B[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']])).convert('RGB').resize((TS, TS), Image.LANCZOS)
    buf = io.BytesIO(); I_.save(buf, 'JPEG', quality=82)
    imgs.append({'bufferView': add(buf.getvalue()), 'mimeType': 'image/jpeg'}); texs.append({'source': mi, 'sampler': 0})
    mats.append({'name': mt['name'], 'doubleSided': True, 'pbrMetallicRoughness': {'baseColorTexture': {'index': mi}, 'metallicFactor': 0.0, 'roughnessFactor': 0.75}})
nodes, meshes, kids = [{'children': []}], [], []
for name, lst in parts.items():
    pv = pivot(name); prs = []
    for m, P, Nn, U, I in lst:
        P = (P - pv).astype(np.float32)
        att = {'POSITION': acc(P, 'VEC3', 5126, mm=True), 'NORMAL': acc(Nn.astype(np.float32), 'VEC3', 5126), 'TEXCOORD_0': acc(U.astype(np.float32), 'VEC2', 5126)}
        prs.append({'attributes': att, 'indices': acc(I.reshape(-1).astype(np.uint32), 'SCALAR', 5125, 34963), 'material': m})
    meshes.append({'name': name, 'primitives': prs}); nodes.append({'name': name, 'mesh': len(meshes) - 1, 'translation': pv.tolist()}); nodes[0]['children'].append(len(nodes) - 1)
    print(name, 'pivot', pv.round(2), sum(len(p[4]) // 3 for p in lst), 'üçgen')
nodes[0]['name'] = 'anka'
J = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': nodes, 'meshes': meshes, 'materials': mats, 'textures': texs, 'images': imgs,
     'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}], 'accessors': accs, 'bufferViews': bvs, 'buffers': [{'byteLength': len(bin_)}]}
js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
while len(bin_) % 4: bin_.append(0)
open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(bin_)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(bin_), 0x004E4942) + bytes(bin_))
print(dst, len(open(dst, 'rb').read()) // 1024, 'KB')
