# Dokulu OBJ -> GLB (tek doku, dörtgenler üçgene bölünür).
# Kullanım: python3 tools/objtex2glb.py girdi.obj doku.jpg çıktı.glb [doku_boyutu=1024] [yükseklik=2.0]
import sys, json, struct, io
import numpy as np
from PIL import Image
src, tex, dst = sys.argv[1:4]; TS = int(sys.argv[4]) if len(sys.argv) > 4 else 1024; HT = float(sys.argv[5]) if len(sys.argv) > 5 else 2.0
P, T, N, F = [], [], [], []
for l in open(src, errors='replace'):
    if l.startswith('v '): P.append(l.split()[1:4])
    elif l.startswith('vt '): T.append(l.split()[1:3])
    elif l.startswith('vn '): N.append(l.split()[1:4])
    elif l.startswith('f '):
        ids = [tuple(int(x) if x else 0 for x in (t.split('/') + ['', ''])[:3]) for t in l.split()[1:]]
        for k in range(1, len(ids) - 1): F.append((ids[0], ids[k], ids[k + 1]))
P = np.array(P, float); T = np.array(T, float); N = np.array(N, float) if N else None
key = {}; pos, uv, nor, idx = [], [], [], []
for tri in F:
    for (vi, ti, ni) in tri:
        k = (vi, ti, ni)
        if k not in key:
            key[k] = len(pos); pos.append(P[vi - 1 if vi > 0 else vi]); uv.append(T[ti - 1] if ti else (0, 0)); nor.append(N[ni - 1] if (N is not None and ni) else (0, 1, 0))
        idx.append(key[k])
pos = np.array(pos); uv = np.array(uv); nor = np.array(nor); idx = np.array(idx, np.uint32)
if N is None:   # normal yoksa: aynı konumdaki noktalar için yumuşak normal hesapla
    fn = np.cross(pos[idx[1::3]] - pos[idx[0::3]], pos[idx[2::3]] - pos[idx[0::3]])
    q = {}; acc = np.zeros_like(pos)
    kk = np.round(pos, 4); ids = np.array([q.setdefault(tuple(r), len(q)) for r in kk])
    sm = np.zeros((len(q), 3))
    for c in range(3): np.add.at(sm, ids[idx[c::3]], fn)
    nor = sm[ids]; nor /= np.maximum(1e-12, np.linalg.norm(nor, axis=1, keepdims=True))
mn, mx = pos.min(0), pos.max(0); s = HT / (mx[1] - mn[1])
pos = (pos - np.array([(mn[0] + mx[0]) / 2, mn[1], (mn[2] + mx[2]) / 2])) * s
uv[:, 1] = 1 - uv[:, 1]
im = Image.open(tex).convert('RGB'); im.thumbnail((TS, TS)); bio = io.BytesIO(); im.save(bio, 'JPEG', quality=82); jpg = bio.getvalue()
buf = bytearray(); views, accs = [], []
def add(a, typ, comp, target, mm=False):
    while len(buf) % 4: buf.append(0)
    a = np.ascontiguousarray(a); o = len(buf); buf.extend(a.tobytes())
    views.append({'buffer': 0, 'byteOffset': o, 'byteLength': a.nbytes, 'target': target})
    ac = {'bufferView': len(views) - 1, 'componentType': comp, 'count': len(a), 'type': typ}
    if mm: ac['min'] = a.min(0).tolist(); ac['max'] = a.max(0).tolist()
    accs.append(ac); return len(accs) - 1
ap = add(pos.astype(np.float32), 'VEC3', 5126, 34962, True); an = add(nor.astype(np.float32), 'VEC3', 5126, 34962); au = add(uv.astype(np.float32), 'VEC2', 5126, 34962); ai = add(idx, 'SCALAR', 5125, 34963)
while len(buf) % 4: buf.append(0)
o = len(buf); buf.extend(jpg); views.append({'buffer': 0, 'byteOffset': o, 'byteLength': len(jpg)})
g = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0}],
     'meshes': [{'primitives': [{'attributes': {'POSITION': ap, 'NORMAL': an, 'TEXCOORD_0': au}, 'indices': ai, 'material': 0}]}],
     'materials': [{'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0, 'roughnessFactor': 0.9}}],
     'textures': [{'source': 0}], 'images': [{'bufferView': len(views) - 1, 'mimeType': 'image/jpeg'}],
     'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(buf)}]}
js = json.dumps(g).encode(); js += b' ' * (-len(js) % 4)
out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(buf)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(buf), 0x004E4942) + bytes(buf)
open(dst, 'wb').write(out); print('yazıldı', dst, len(out) // 1024, 'KB', len(pos), 'nokta', len(idx) // 3, 'üçgen')
