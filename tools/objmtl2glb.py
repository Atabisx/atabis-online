# Çok malzemeli (mtl) OBJ -> dokulu GLB (Maya/Blender dışa aktarımı). Dörtgenler üçgene bölünür, normaller yumuşak hesaplanır.
# Kullanım: objmtl2glb.py girdi.obj dokuklasoru çıktı.glb [doku_boyutu=512]   (map_Kd adı, klasördeki dosyalardan sonu eşleşenle bulunur)
import sys, os, re, io, json, struct
import numpy as np
from PIL import Image
src, texdir, dst = sys.argv[1:4]; TS = int(sys.argv[4]) if len(sys.argv) > 4 else 512
files = {f.lower(): f for f in os.listdir(texdir)}
mtl = {}; cur = None
for l in open(os.path.splitext(src)[0] + '.mtl', errors='replace'):
    t = l.split(None, 1)
    if not t: continue
    if t[0] == 'newmtl': cur = mtl[t[1].strip()] = {'kd': [0.6, 0.6, 0.6], 'map': None}
    elif t[0] == 'Kd' and cur is not None: cur['kd'] = [float(x) for x in t[1].split()[:3]]
    elif t[0] == 'map_Kd' and cur is not None:
        nm = t[1].strip().lower()
        hit = [f for k, f in files.items() if nm.endswith(k) and f.lower().endswith(('.jpg', '.jpeg', '.png'))]
        cur['map'] = os.path.join(texdir, max(hit, key=len)) if hit else None
FIX = json.loads(os.environ.get('TEXFIX', '{}'))   # {"malzeme": "dosya"}: adı bozuk/uyumsuz dokular için elle eşleme
for k, v in FIX.items():
    if k in mtl: mtl[k]['map'] = os.path.join(texdir, v)
P, T = [], []; groups = {}; um = None
for l in open(src, errors='replace'):
    if l.startswith('v '): P.append([float(x) for x in l.split()[1:4]])
    elif l.startswith('vt '): T.append([float(x) for x in l.split()[1:3]])
    elif l.startswith('usemtl'): um = l.split(None, 1)[1].strip()
    elif l.startswith('f '):
        idx = []
        for tok in l.split()[1:]:
            a = tok.split('/'); vi = int(a[0]); ti = int(a[1]) if len(a) > 1 and a[1] else 0
            idx.append((vi - 1 if vi > 0 else len(P) + vi, (ti - 1 if ti > 0 else len(T) + ti) if ti else -1))
        for k in range(1, len(idx) - 1): groups.setdefault(um, []).append((idx[0], idx[k], idx[k + 1]))
P = np.array(P, np.float32); T = np.array(T, np.float32) if T else np.zeros((1, 2), np.float32)
binb = bytearray(); bvs = []; accs = []; imgs = []; texs = []; mats = []; prims = []
def addbuf(d, tg=None):
    while len(binb) % 4: binb.append(0)
    o = len(binb); binb.extend(d); bv = {'buffer': 0, 'byteOffset': o, 'byteLength': len(d)}
    if tg: bv['target'] = tg
    bvs.append(bv); return len(bvs) - 1
mn = P.min(0); mx = P.max(0); print('bbox', mn.round(2), mx.round(2))
for name, tris in groups.items():
    m = mtl.get(name, {'kd': [0.5, 0.5, 0.5], 'map': None})
    key = {}; pos = []; uv = []; ind = []
    for tri in tris:
        for vi, ti in tri:
            k = (vi, ti)
            if k not in key: key[k] = len(pos); pos.append(P[vi]); uv.append(T[ti] if ti >= 0 else (0, 0))
            ind.append(key[k])
    pp = np.array(pos, np.float32); uu = np.array(uv, np.float32); uu[:, 1] = 1 - uu[:, 1]; ii = np.array(ind, np.uint32)
    nn = np.zeros_like(pp); tr = ii.reshape(-1, 3); fn = np.cross(pp[tr[:, 1]] - pp[tr[:, 0]], pp[tr[:, 2]] - pp[tr[:, 0]])
    for c in range(3): np.add.at(nn, tr[:, c], fn)
    nn /= np.maximum(1e-12, np.linalg.norm(nn, axis=1, keepdims=True))
    ab = []
    for arr, ty in ((pp, 'VEC3'), (nn.astype(np.float32), 'VEC3'), (uu, 'VEC2')):
        bi = addbuf(arr.tobytes(), 34962); a = {'bufferView': bi, 'componentType': 5126, 'count': len(arr), 'type': ty}
        if arr is pp: a['min'] = pp.min(0).tolist(); a['max'] = pp.max(0).tolist()
        accs.append(a); ab.append(len(accs) - 1)
    bi = addbuf(ii.tobytes(), 34963); accs.append({'bufferView': bi, 'componentType': 5125, 'count': len(ii), 'type': 'SCALAR'})
    mj = {'pbrMetallicRoughness': {'metallicFactor': 0.0, 'roughnessFactor': 0.85}, 'doubleSided': True}
    if m['map']:
        im = Image.open(m['map']).convert('RGB').resize((TS, TS), Image.LANCZOS); buf = io.BytesIO(); im.save(buf, 'JPEG', quality=82)
        imgs.append({'bufferView': addbuf(buf.getvalue()), 'mimeType': 'image/jpeg'}); texs.append({'source': len(imgs) - 1, 'sampler': 0})
        mj['pbrMetallicRoughness']['baseColorTexture'] = {'index': len(texs) - 1}
    else:
        kd = m['kd']; mj['pbrMetallicRoughness']['baseColorFactor'] = [max(kd[0], 0.35), max(kd[1], 0.3), max(kd[2], 0.28), 1]
    mats.append(mj)
    prims.append({'attributes': {'POSITION': ab[0], 'NORMAL': ab[1], 'TEXCOORD_0': ab[2]}, 'indices': len(accs) - 1, 'material': len(mats) - 1})
    print(' ', name[-30:], len(ii) // 3, 'üçgen', os.path.basename(m['map']) if m['map'] else 'düz renk')
j = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0}], 'meshes': [{'primitives': prims}], 'materials': mats,
     'accessors': accs, 'bufferViews': bvs, 'buffers': [{'byteLength': len(binb)}]}
if imgs: j['images'] = imgs; j['textures'] = texs; j['samplers'] = [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}]
js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
while len(binb) % 4: binb.append(0)
open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(binb)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(binb), 0x004E4942) + bytes(binb))
print(dst, os.path.getsize(dst) // 1024, 'KB')
