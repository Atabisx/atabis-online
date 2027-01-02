# Meshy'nin çok ağır GLB'sini (2-4 milyon üçgen, 70 MB) görünüşünü bozmadan oyun boyutuna indirir; iskeletsiz tek parça kalır.
# Sadeleştirme tools/seamqem.cpp (doku dikişlerini korur, orijinal köşe/UV/normalleri kullanır). Dokular WebP olur.
# Kullanım: python3 tools/meshypet.py girdi.glb cikti.glb [--tris 60000] [--yaw derece] [--tex 2048] [--tex2 1024]
import sys, os, io, json, struct, argparse, subprocess, tempfile
import numpy as np
from PIL import Image
ap = argparse.ArgumentParser(); ap.add_argument('src'); ap.add_argument('dst'); ap.add_argument('--tris', type=int, default=60000)
ap.add_argument('--yaw', type=float, default=0); ap.add_argument('--tex', type=int, default=2048); ap.add_argument('--tex2', type=int, default=1024)
ap.add_argument('--roll', type=float, default=0, help='z ekseninde çevirme (kılıcı dikleştirmek için)')
ap.add_argument('--efekt', action='store_true', help='beceri efekti modeli: yalnız renk dokusu kalır')
ap.add_argument('--boy', type=float, default=0, help='yüksekliği buna ölçekle')
a = ap.parse_args()
b = open(a.src, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); o = 28 + n
def acc(i, k):
    ac = j['accessors'][i]; v = j['bufferViews'][ac['bufferView']]
    return np.frombuffer(b, {5126: 'f4', 5125: 'u4', 5123: 'u2'}[ac['componentType']], ac['count'] * k, o + v.get('byteOffset', 0) + ac.get('byteOffset', 0)).reshape(-1, k)
pr = j['meshes'][0]['primitives'][0]; at = pr['attributes']
P, U, N, T = acc(at['POSITION'], 3), acc(at['TEXCOORD_0'], 2), acc(at['NORMAL'], 3), acc(pr['indices'], 1).reshape(-1, 3).astype(np.int64)
up, pid = np.unique(P, axis=0, return_inverse=True); pid = pid.ravel()
if np.median(np.linalg.norm(N, axis=1)) < .1:   # dosyada normaller sıfır yazılmış (model simsiyah çıkar): yüzeylerden hesaplanır
    fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]).astype(np.float64); vn = np.stack([sum(np.bincount(pid[T[:, c]], fn[:, x], len(up)) for c in range(3)) for x in range(3)], 1)
    N = (vn / np.maximum(np.linalg.norm(vn, axis=1, keepdims=True), 1e-20))[pid].astype('f4')
_, fi, w = np.unique(np.column_stack([pid, np.round(U * 65535).astype(np.int64)]), axis=0, return_index=True, return_inverse=True); w = w.ravel()
with tempfile.TemporaryDirectory() as td:
    exe = td + '/seamqem'
    subprocess.run(['g++', '-O3', '-march=native', '-o', exe, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'seamqem.cpp')], check=True)
    with open(td + '/i', 'wb') as f:
        np.array([len(fi), len(up), len(T)], 'i4').tofile(f); up.astype('f4').tofile(f); pid[fi].astype('i4').tofile(f); w[T].astype('i4').tofile(f)
    subprocess.run([exe, td + '/i', td + '/o', str(a.tris)], check=True)
    T = np.fromfile(td + '/o', 'i4')[1:].reshape(-1, 3)
used, T = np.unique(T, return_inverse=True); T = T.reshape(-1, 3); k = fi[used]; P, U, N = P[k].astype(np.float64), U[k], N[k].astype(np.float64)
y = np.radians(a.yaw); R = np.array([[np.cos(y), 0, np.sin(y)], [0, 1, 0], [-np.sin(y), 0, np.cos(y)]]); q = np.radians(a.roll); R = np.array([[np.cos(q), -np.sin(q), 0], [np.sin(q), np.cos(q), 0], [0, 0, 1]]) @ R; P = P @ R.T; N = N @ R.T
if a.boy: P = P * (a.boy / np.ptp(P[:, 1]))
lo, hi = P.min(0), P.max(0); P -= [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]   # ayaklar y=0
BIN = bytearray(); views = []; accs = []
def view(d, target=None, stride=None):
    while len(BIN) % 4: BIN.append(0)
    v = {'buffer': 0, 'byteOffset': len(BIN), 'byteLength': len(d)}
    if target: v['target'] = target
    if stride: v['byteStride'] = stride
    BIN.extend(d); views.append(v); return len(views) - 1
def add(x, ct, ty, target, **kw):
    st = kw.pop('stride', None); accs.append({'bufferView': view(x.tobytes(), target, st), 'componentType': ct, 'count': len(x) if ty != 'SCALAR' else x.size, 'type': ty, **kw}); return len(accs) - 1
P = P.astype('f4'); N8 = np.zeros((len(P), 4), 'i1'); N8[:, :3] = np.clip(np.round(N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-9) * 127), -127, 127)
attrs = {'POSITION': add(P, 5126, 'VEC3', 34962, min=P.min(0).tolist(), max=P.max(0).tolist()), 'NORMAL': add(N8, 5120, 'VEC3', 34962, normalized=True, stride=4),
         'TEXCOORD_0': add(np.round(np.clip(U, 0, 1) * 65535).astype('u2'), 5123, 'VEC2', 34962, normalized=True)}
big = len(P) > 65535; idx = add(T.astype('u4' if big else 'u2'), 5125 if big else 5123, 'SCALAR', 34963)
m = json.loads(json.dumps(j['materials'][0])); images = []
def tex(ref, size, q):
    im = j['images'][j['textures'][ref['index']]['source']]; v = j['bufferViews'][im['bufferView']]
    g = Image.open(io.BytesIO(b[o + v.get('byteOffset', 0):o + v.get('byteOffset', 0) + v['byteLength']])).convert('RGB')
    if g.size[0] > size: g = g.resize((size, size), Image.LANCZOS)
    s = io.BytesIO(); g.save(s, 'WEBP', quality=q, method=6); images.append({'mimeType': 'image/webp', 'bufferView': view(s.getvalue())}); ref['index'] = len(images) - 1
pb = m['pbrMetallicRoughness']
if a.efekt: pb.pop('metallicRoughnessTexture', None); m.pop('normalTexture', None); m.pop('emissiveTexture', None); m.pop('emissiveFactor', None)
tex(pb['baseColorTexture'], a.tex, 90); 
if 'metallicRoughnessTexture' in pb: tex(pb['metallicRoughnessTexture'], a.tex2, 85) 
if 'normalTexture' in m: tex(m['normalTexture'], a.tex2, 88)
if 'emissiveTexture' in m: tex(m['emissiveTexture'], a.tex2, 88)
while len(BIN) % 4: BIN.append(0)
g = {'asset': {'version': '2.0', 'generator': 'meshypet.py'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0}], 'meshes': [{'primitives': [{'attributes': attrs, 'indices': idx, 'material': 0}]}], 'materials': [m],
     'textures': [{'sampler': 0, 'extensions': {'EXT_texture_webp': {'source': i}}} for i in range(len(images))], 'images': images, 'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}],
     'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(BIN)}], 'extensionsUsed': ['EXT_texture_webp', 'KHR_mesh_quantization'], 'extensionsRequired': ['EXT_texture_webp', 'KHR_mesh_quantization']}
js = json.dumps(g, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
open(a.dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(BIN)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(BIN), 0x004E4942) + bytes(BIN))
print(a.dst, len(T), 'üçgen', len(P), 'köşe', (28 + len(js) + len(BIN)) // 1024, 'KB', 'boyut', np.ptp(P, 0).round(2))
