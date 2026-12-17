# Sketchfab kanat GLB (tek mesh, çift kanat) -> oyun kanat GLB'si: 'sol'/'sag' düğümleri, kök (omuz) noktası orijin, Y yukarı, uçlar -z'den +z'ye çevrilir.
# Kullanım: wingglb_split.py girdi.glb cikti.glb boy_m kok_y [flipz=1]
import sys, json, struct, io, os
import numpy as np
src, dst, H, ROOTY = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4]); FLIP = (sys.argv[5] if len(sys.argv) > 5 else '1') == '1'
d = open(src, 'rb').read(); L = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + L]); bl = struct.unpack('<I', d[20 + L:24 + L])[0]; b = d[28 + L:28 + L + bl]
pr = j['meshes'][0]['primitives'][0]
def acc(i, dt, nc):
    a = j['accessors'][i]; bv = j['bufferViews'][a['bufferView']]; o = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    return np.frombuffer(b[o:o + a['count'] * nc * np.dtype(dt).itemsize], dtype=dt).reshape(-1, nc)
P = acc(pr['attributes']['POSITION'], np.float32, 3).astype(np.float64); N = acc(pr['attributes']['NORMAL'], np.float32, 3).astype(np.float64); U = acc(pr['attributes']['TEXCOORD_0'], np.float32, 2)
ia = j['accessors'][pr['indices']]; I = acc(pr['indices'], {5123: np.uint16, 5125: np.uint32}[ia['componentType']], 1).reshape(-1).astype(np.int64)
s = H / (P[:, 1].max() - P[:, 1].min()); P = P * s
if FLIP: P[:, 0] *= -1; P[:, 2] *= -1; N[:, 0] *= -1; N[:, 2] *= -1
band = (np.abs(P[:, 0]) < 3 * s) & (P[:, 1] > (ROOTY - 4) * s) & (P[:, 1] < (ROOTY + 4) * s)
root = np.array([0, ROOTY * s, P[band, 2].mean() if band.any() else 0]); print('kök', root.round(3), 'ölçek', round(s, 4))
bin_ = bytearray(); bvs = []; accs = []
def add(bb, tg=None):
    while len(bin_) % 4: bin_.append(0)
    bvs.append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': len(bb), **({'target': tg} if tg else {})}); bin_.extend(bb); return len(bvs) - 1
meshes = []; nodes = []
for name, sg in (('sol', -1), ('sag', 1)):
    tri = I.reshape(-1, 3); keep = (P[tri][:, :, 0].mean(1) * sg) >= 0; ti = tri[keep].reshape(-1); u, inv = np.unique(ti, return_inverse=True)
    p = (P[u] - root).astype(np.float32); n = N[u].astype(np.float32); uv = U[u].astype(np.float32); ab = []
    for arr, ty in ((p, 'VEC3'), (n, 'VEC3'), (uv, 'VEC2')):
        a = {'bufferView': add(arr.tobytes(), 34962), 'componentType': 5126, 'count': len(arr), 'type': ty}
        if not ab: a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
        accs.append(a); ab.append(len(accs) - 1)
    accs.append({'bufferView': add(inv.astype(np.uint32).tobytes(), 34963), 'componentType': 5125, 'count': len(inv), 'type': 'SCALAR'})
    meshes.append({'primitives': [{'attributes': {'POSITION': ab[0], 'NORMAL': ab[1], 'TEXCOORD_0': ab[2]}, 'indices': len(accs) - 1, 'material': 0}]})
    nodes.append({'name': name, 'mesh': len(meshes) - 1, 'translation': [sg * 0.06, 0, 0]}); print(name, len(p), 'nokta', p.min(0).round(2), p.max(0).round(2))
iv = j['images'][0]; ibv = j['bufferViews'][iv['bufferView']]; raw = b[ibv.get('byteOffset', 0):ibv.get('byteOffset', 0) + ibv['byteLength']]
from PIL import Image
im = Image.open(io.BytesIO(raw)); print('doku', im.size, im.mode)
if max(im.size) > 1024: im = im.resize((1024, 1024)); bf = io.BytesIO(); im.save(bf, 'PNG' if im.mode == 'RGBA' else 'JPEG', **({} if im.mode == 'RGBA' else {'quality': 88})); raw = bf.getvalue()
mime = iv.get('mimeType', 'image/png') if max(Image.open(io.BytesIO(raw)).size) <= 1024 and raw is not None else 'image/png'
mime = 'image/png' if raw[:4] == b'\x89PNG' else 'image/jpeg'
jj = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [2]}], 'nodes': nodes + [{'name': 'kanat', 'children': [0, 1]}], 'meshes': meshes,
      'materials': [{'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0.0, 'roughnessFactor': 0.6}, 'doubleSided': True}], 'textures': [{'source': 0, 'sampler': 0}],
      'images': [{'bufferView': add(raw), 'mimeType': mime}], 'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}], 'accessors': accs, 'bufferViews': bvs, 'buffers': [{'byteLength': len(bin_)}]}
js = json.dumps(jj, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
while len(bin_) % 4: bin_.append(0)
open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(bin_)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(bin_), 0x004E4942) + bytes(bin_))
print(dst, os.path.getsize(dst) // 1024, 'KB')
