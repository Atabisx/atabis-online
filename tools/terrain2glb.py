# Blender "terrain distribute" GLB'si (1,4 M üçgen, KHR spec-gloss) -> telefona uygun harita GLB'si.
# Zemin (terreno) olduğu gibi; kayalar mesh başına küme sadeleştirmesiyle; çalılar yalnız birkaç mesh (alfa kesmeli).
# Kullanım: terrain2glb.py girdi.glb çıktı.glb [--rocks 0,1,10,11,12,13,14,15,16] [--bush 17,24,31,38] [--cell 0.1] [--tex 1024] [--terrain-tex 2048]
import sys, json, struct, io, argparse
import numpy as np
from PIL import Image
ap = argparse.ArgumentParser(); ap.add_argument('src'); ap.add_argument('dst')
ap.add_argument('--rocks', default='0,1,10,11,12,13,14,15,16'); ap.add_argument('--bush', default='17,24,31,38')
ap.add_argument('--cell', type=float, default=0.1); ap.add_argument('--tex', type=int, default=1024); ap.add_argument('--terrain-tex', type=int, default=2048)
ap.add_argument('--bush-cell', type=float, default=0.0); ap.add_argument('--tcell', type=float, default=0.0)
a = ap.parse_args()
d = open(a.src, 'rb').read(); L = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + L]); B = d[20 + L + 8:]
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}; DT = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8}
def rd(i):
    ac = j['accessors'][i]; bv = j['bufferViews'][ac['bufferView']]; n = NC[ac['type']]; dt = DT[ac['componentType']]
    return np.frombuffer(B, dt, ac['count'] * n, bv.get('byteOffset', 0) + ac.get('byteOffset', 0)).reshape(-1, n)
def local(n):
    if 'matrix' in n: return np.array(n['matrix']).reshape(4, 4).T
    M = np.eye(4)
    if 'scale' in n: M = np.diag(list(n['scale']) + [1]) @ M
    if 'rotation' in n:
        x, y, z, w = n['rotation']; R = np.eye(4)
        R[:3, :3] = [[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]]; M = R @ M
    if 'translation' in n: T = np.eye(4); T[:3, 3] = n['translation']; M = T @ M
    return M
meshM = {}
def walk(i, M):
    n = j['nodes'][i]; M = M @ local(n)
    if 'mesh' in n: meshM[n['mesh']] = M
    for c in n.get('children', []): walk(c, M)
for r in j['scenes'][0]['nodes']: walk(r, np.eye(4))
def geom(mi, cell):
    p = j['meshes'][mi]['primitives'][0]; at = p['attributes']; M = meshM[mi]
    P = rd(at['POSITION']).astype(np.float64); N = rd(at['NORMAL']).astype(np.float64); U = rd(at['TEXCOORD_0']).astype(np.float32); I = rd(p['indices']).ravel().astype(np.int64)
    P = (M @ np.c_[P, np.ones(len(P))].T).T[:, :3]; N = (M[:3, :3] @ N.T).T; N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
    if cell:
        key = np.floor(P / cell).astype(np.int64); _, inv, cnt = np.unique(key, axis=0, return_inverse=True, return_counts=True); inv = inv.ravel()
        Pa = np.zeros((len(cnt), 3)); Na = np.zeros((len(cnt), 3)); Ua = np.zeros((len(cnt), 2))
        np.add.at(Pa, inv, P); np.add.at(Na, inv, N); np.add.at(Ua, inv, U.astype(np.float64))
        Pa /= cnt[:, None]; Ua /= cnt[:, None]; Na /= np.linalg.norm(Na, axis=1, keepdims=True) + 1e-9
        T = inv[I].reshape(-1, 3); T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]
        used, ni = np.unique(T, return_inverse=True)
        return Pa[used], Na[used], Ua[used].astype(np.float32), ni.reshape(-1).astype(np.uint32)
    return P, N, U, I.astype(np.uint32)
def merge(parts):
    P, N, U, I, o = [], [], [], [], 0
    for p, n, u, i in parts: P.append(p); N.append(n); U.append(u); I.append(i + o); o += len(p)
    return np.concatenate(P), np.concatenate(N), np.concatenate(U), np.concatenate(I)
ints = lambda s: [int(x) for x in s.split(',') if x != '']
groups = {'Terrain': (merge([geom(43, a.tcell)]), 2), 'Rock': (merge([geom(m, a.cell) for m in ints(a.rocks)]), 0), 'Bush': (merge([geom(m, a.bush_cell) for m in ints(a.bush)]), 4)}
for k, ((P, N, U, I), _) in groups.items(): print(k, len(P), 'nokta', len(I) // 3, 'üçgen')
bin_ = bytearray(); bvs = []; accs = []
def add(b, tg=None):
    while len(bin_) % 4: bin_.append(0)
    bvs.append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': len(b), **({'target': tg} if tg else {})}); bin_.extend(b); return len(bvs) - 1
def acc(arr, ty, ct, tg=34962, mm=False):
    x = {'bufferView': add(arr.tobytes(), tg), 'componentType': ct, 'count': len(arr), 'type': ty}
    if mm: x['min'] = arr.min(0).tolist(); x['max'] = arr.max(0).tolist()
    accs.append(x); return len(accs) - 1
def image(idx, size, alpha=False):
    im = j['images'][idx]; bv = j['bufferViews'][im['bufferView']]
    I_ = Image.open(io.BytesIO(B[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']])); I_ = I_.convert('RGBA' if alpha else 'RGB').resize((size, size), Image.LANCZOS)
    buf = io.BytesIO()
    if alpha: I_.save(buf, 'PNG', optimize=True)
    else: I_.save(buf, 'JPEG', quality=84)
    return {'bufferView': add(buf.getvalue()), 'mimeType': 'image/png' if alpha else 'image/jpeg'}
imgs, texs, mats, prims = [], [], [], []
for name, ((P, N, U, I), srcimg) in groups.items():
    alpha = name == 'Bush'; size = a.terrain_tex if name == 'Terrain' else a.tex
    imgs.append(image(j['textures'][j['materials'][{'Terrain': 2, 'Rock': 0, 'Bush': 1}[name]]['extensions']['KHR_materials_pbrSpecularGlossiness']['diffuseTexture']['index']]['source'], size, alpha)); texs.append({'source': len(imgs) - 1, 'sampler': 0})
    mt = {'name': name, 'doubleSided': True, 'pbrMetallicRoughness': {'baseColorTexture': {'index': len(texs) - 1}, 'metallicFactor': 0.0, 'roughnessFactor': 0.85}}
    if alpha: mt['alphaMode'] = 'MASK'; mt['alphaCutoff'] = 0.4
    mats.append(mt)
    att = {'POSITION': acc(P.astype(np.float32), 'VEC3', 5126, mm=True), 'NORMAL': acc(N.astype(np.float32), 'VEC3', 5126), 'TEXCOORD_0': acc(U.astype(np.float32), 'VEC2', 5126)}
    prims.append({'attributes': att, 'indices': acc(I.astype(np.uint32), 'SCALAR', 5125, 34963), 'material': len(mats) - 1})
J = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0}], 'meshes': [{'primitives': prims}], 'materials': mats, 'textures': texs, 'images': imgs,
     'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}], 'accessors': accs, 'bufferViews': bvs, 'buffers': [{'byteLength': len(bin_)}]}
js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
while len(bin_) % 4: bin_.append(0)
open(a.dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(bin_)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(bin_), 0x004E4942) + bytes(bin_))
print(a.dst, len(open(a.dst, 'rb').read()) // 1024, 'KB')
