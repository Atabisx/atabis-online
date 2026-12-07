# creed.dae (17 malzemeli, 1,1 milyon üçgenlik tek parça karakter) -> hafif tek dokulu GLB: client/models/items/kostum_suikast.glb
# Kullanım: python3 tools/creedglb.py <dae klasörü>   (CELLSZ ile sadeleştirme)
import sys, os, re, io, json, struct
import numpy as np
from PIL import Image
from urllib.parse import unquote
D = sys.argv[1]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'client', 'models', 'items', 'kostum_suikast.glb')
CS = float(os.environ.get('CELLSZ', '0.012'))
s = open(os.path.join(D, 'creed.dae'), 'r', errors='ignore').read()
def farr(name):
    m = re.search(r'<float_array id="%s" count="(\d+)">' % re.escape(name), s); a = m.end()
    return np.array(s[a:s.index('</float_array>', a)].split(), np.float32)
Pp = farr('Cube_044-mesh-positions-array').reshape(-1, 3); Nn = farr('Cube_044-mesh-normals-array').reshape(-1, 3); Uu = farr('Cube_044-mesh-map-0-array').reshape(-1, 2)
M = np.array(re.search(r'<node id="Cube_010".*?<matrix sid="transform">([^<]*)', s, re.S).group(1).split(), np.float64).reshape(4, 4)
Pp = (np.c_[Pp, np.ones(len(Pp))] @ M.T)[:, :3]
Pp = np.stack([Pp[:, 0], Pp[:, 2], -Pp[:, 1]], 1).astype(np.float32); Nn = np.stack([Nn[:, 0], Nn[:, 2], -Nn[:, 1]], 1)
mat2img = {}
eff = dict(re.findall(r'<material id="([^"]+)"[^>]*>\s*<instance_effect url="#([^"]+)"', s))
e2i = {m.group(1): m.group(2) for m in re.finditer(r'<effect id="([^"]+)".*?<init_from>([^<]*)</init_from>', s, re.S)}
i2f = dict(re.findall(r'<image id="([^"]*)"[^>]*>\s*<init_from>([^<]*)', s))
groups = []
for m in re.finditer(r'<triangles material="([^"]+)" count="(\d+)">(.*?)<p>([^<]*)</p>', s, re.S):
    groups.append((m.group(1), np.array(m.group(4).split(), np.int64).reshape(-1, 3)))
print('gruplar', [(g[0][:12], len(g[1]) // 3) for g in groups])
# normalize: boy 1,9 (zırh uzayı), ayak y=0 -> ortalanmış
y0, y1 = Pp[:, 1].min(), Pp[:, 1].max(); sc = 1.9 / (y1 - y0)
Pp = (Pp - np.array([(Pp[:, 0].min() + Pp[:, 0].max()) / 2, (y0 + y1) / 2, (Pp[:, 2].min() + Pp[:, 2].max()) / 2], np.float32)) * sc
print('bbox', Pp.min(0).round(2), Pp.max(0).round(2))
COLS, ROWS, CW = 5, 4, 512
atlas = Image.new('RGB', (COLS * CW, ROWS * CW), (60, 60, 60))
P, N, U, MI = [], [], [], []
for gi, (mn, idx) in enumerate(groups):
    img = os.path.join(D, unquote(i2f[e2i[eff[mn]]]))
    atlas.paste(Image.open(img).convert('RGB').resize((CW, CW), Image.LANCZOS), ((gi % COLS) * CW, (gi // COLS) * CW))
    P.append(Pp[idx[:, 0]]); N.append(Nn[idx[:, 1]]); u = Uu[idx[:, 2]]
    u = np.stack([u[:, 0] - np.floor(u[:, 0]), 1 - (u[:, 1] - np.floor(u[:, 1]))], 1)
    U.append(np.stack([((gi % COLS) + np.clip(u[:, 0], .004, .996)) / COLS, ((gi // COLS) + np.clip(u[:, 1], .004, .996)) / ROWS], 1)); MI.append(np.full(len(idx), gi))
P = np.concatenate(P).astype(np.float32); N = np.concatenate(N).astype(np.float32); U = np.concatenate(U).astype(np.float32); MI = np.concatenate(MI)
key = np.concatenate([np.floor(P / CS), MI[:, None], np.floor(U * 64)], 1).astype(np.int64)
_, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1)
k = len(first); cnt = np.bincount(inv, minlength=k).astype(np.float32)[:, None]
P2 = np.zeros((k, 3), np.float32); N2 = np.zeros((k, 3), np.float32); np.add.at(P2, inv, P); np.add.at(N2, inv, N); P2 /= cnt
N2 /= np.maximum(np.linalg.norm(N2, axis=1, keepdims=True), 1e-9); U2 = U[first]
T = inv.reshape(-1, 3); T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])].reshape(-1).astype(np.uint32)
print('nokta', k, 'üçgen', len(T) // 3)
buf = io.BytesIO(); atlas.save(buf, 'JPEG', quality=86); jpg = buf.getvalue()
binb = bytearray(); bvs = []; accs = []
def add(data, tgt=None):
    while len(binb) % 4: binb.append(0)
    o = len(binb); binb.extend(data); b = {'buffer': 0, 'byteOffset': o, 'byteLength': len(data)}
    if tgt: b['target'] = tgt
    bvs.append(b); return len(bvs) - 1
for arr, ty in ((P2, 'VEC3'), (N2, 'VEC3'), (U2, 'VEC2')):
    a = {'bufferView': add(arr.tobytes(), 34962), 'componentType': 5126, 'count': len(arr), 'type': ty}
    if arr is P2: a['min'] = P2.min(0).tolist(); a['max'] = P2.max(0).tolist()
    accs.append(a)
accs.append({'bufferView': add(T.tobytes(), 34963), 'componentType': 5125, 'count': len(T), 'type': 'SCALAR'}); ib = add(jpg)
j = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0}],
     'meshes': [{'primitives': [{'attributes': {'POSITION': 0, 'NORMAL': 1, 'TEXCOORD_0': 2}, 'indices': 3, 'material': 0}]}],
     'materials': [{'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0.0, 'roughnessFactor': 0.8}, 'doubleSided': True}],
     'textures': [{'source': 0}], 'images': [{'bufferView': ib, 'mimeType': 'image/jpeg'}], 'bufferViews': bvs, 'accessors': accs, 'buffers': [{'byteLength': len(binb)}]}
js = json.dumps(j).encode(); js += b' ' * (-len(js) % 4)
while len(binb) % 4: binb.append(0)
open(OUT, 'wb').write(b'glTF' + struct.pack('<II', 2, 12 + 8 + len(js) + 8 + len(binb)) + struct.pack('<I', len(js)) + b'JSON' + js + struct.pack('<I', len(binb)) + b'BIN\0' + bytes(binb))
print('yazıldı', os.path.getsize(OUT) // 1024, 'KB')
