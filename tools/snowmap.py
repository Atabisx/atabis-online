# Kış Ovası: kullanıcının getirdiği 335 MB'lık kar arazisi (6,3 milyon üçgen) -> telefona uygun yükseklik ızgarası GLB (köşe renkli).
# Kullanım: python3 tools/snowmap.py sNOWlaNDSCAPE.glb [--width 108] [--cell 0.35] [--out client/models/maps]
#   Çıktı: kis_ovasi.glb (normal), kis_ovasi_lod.glb (telefon, 2 kat seyrek). Yürünecek zemin/engel ızgarası için ardından:
#   python3 tools/mapglb.py client/models/maps/kis_ovasi.glb client/models/maps/kis_ovasi.json --scale 1
import sys, os, json, struct, argparse
import numpy as np
from scipy import ndimage
ap = argparse.ArgumentParser(); ap.add_argument('src'); ap.add_argument('--width', type=float, default=108.0)
ap.add_argument('--cell', type=float, default=0.35); ap.add_argument('--out', default='client/models/maps')
a = ap.parse_args()
b = open(a.src, 'rb').read(); L = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + L]); BIN = memoryview(b)[20 + L + 8:]
def acc(i):
    ac = j['accessors'][i]; bv = j['bufferViews'][ac['bufferView']]
    n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[ac['type']]
    dt = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8}[ac['componentType']]
    return np.frombuffer(BIN, dt, ac['count'] * n, bv.get('byteOffset', 0) + ac.get('byteOffset', 0)).reshape(-1, n)
nd = j['nodes'][0]; S = nd['scale'][0]; T = np.array(nd['translation'])
X = []; Y = []; Z = []
for p in j['meshes'][0]['primitives'][1:]:        # 0. parça sadece düz tabandır
    P = acc(p['attributes']['POSITION']).astype(np.float64) * S + T; I = acc(p['indices']).reshape(-1, 3)
    C = (P[I[:, 0]] + P[I[:, 1]] + P[I[:, 2]]) / 3
    X.append(C[:, 0]); Y.append(C[:, 1]); Z.append(C[:, 2]); print('parça', len(I), 'üçgen', flush=True)
X = np.concatenate(X); Y = np.concatenate(Y); Z = np.concatenate(Z)
x0, x1, z0, z1 = X.min(), X.max(), Z.min(), Z.max()
k = a.width / max(x1 - x0, z1 - z0)              # oyun metresine ölçek
nx = int(np.ceil((x1 - x0) * k / a.cell)); nz = int(np.ceil((z1 - z0) * k / a.cell))
ix = np.clip(((X - x0) / (x1 - x0) * nx).astype(int), 0, nx - 1); iz = np.clip(((Z - z0) / (z1 - z0) * nz).astype(int), 0, nz - 1)
cnt = np.bincount(ix * nz + iz, minlength=nx * nz).reshape(nx, nz).astype(float)
sy = np.bincount(ix * nz + iz, weights=Y, minlength=nx * nz).reshape(nx, nz)
H = np.where(cnt > 0, sy / np.maximum(cnt, 1), np.nan)
if np.isnan(H).any():
    idx = ndimage.distance_transform_edt(np.isnan(H), return_distances=False, return_indices=True); H = H[tuple(idx)]
H = (H - np.nanmin(H)) * k                       # metre, en alçak nokta 0
H = ndimage.grey_closing(H, size=(5, 5))      # kare birleşim çatlaklarını kapat
H = ndimage.gaussian_filter(H, 0.9)
print('ızgara', nx, nz, 'yükseklik 0 ..', round(float(H.max()), 2), 'm')
def build(step, name):
    h = H[::step, ::step]; gx, gz = h.shape
    cs = a.cell * step
    xs = (np.arange(gx) - (gx - 1) / 2) * cs; zs = (np.arange(gz) - (gz - 1) / 2) * cs
    PX, PZ = np.meshgrid(xs, zs, indexing='ij')
    P = np.stack([PX, h, PZ], -1).reshape(-1, 3).astype(np.float32)
    dhx, dhz = np.gradient(h, cs, cs)
    N = np.stack([-dhx, np.ones_like(h), -dhz], -1); N /= np.linalg.norm(N, axis=2, keepdims=True); N = N.reshape(-1, 3).astype(np.float32)
    hs = ndimage.gaussian_filter(h, 2.0 / step); sx_, sz_ = np.gradient(hs, cs, cs); slope = np.hypot(sx_, sz_)   # renk için yumuşatılmış eğim (kare çatlakları kaya sanılmasın)
    rng = np.random.RandomState(7); noise = ndimage.gaussian_filter(rng.rand(gx, gz), 2.5); noise = (noise - noise.min()) / (noise.max() - noise.min())
    hn = h / max(h.max(), 1e-6)
    rock = np.clip((slope - 0.55) / 0.5 + (noise - 0.5) * 0.35, 0, 1)                  # dik yamaçlarda kaya
    snow = np.array([0.94, 0.96, 1.0]); ice = np.array([0.74, 0.86, 0.97]); stone = np.array([0.36, 0.34, 0.34])
    low = np.clip(0.5 - hn * 1.2, 0, 1) * (0.5 + noise)                                 # çukurlarda buz mavisi
    col = snow[None, None] * (1 - low[..., None]) + ice[None, None] * low[..., None]
    col = col * (1 - rock[..., None]) + stone[None, None] * rock[..., None] * (0.8 + 0.4 * noise[..., None])
    col = col * (0.93 + 0.07 * noise[..., None])
    C = np.clip(np.concatenate([col, np.ones((gx, gz, 1))], -1) * 255, 0, 255).astype(np.uint8).reshape(-1, 4)
    ii = np.arange(gx * gz).reshape(gx, gz); A = ii[:-1, :-1].ravel(); B = ii[1:, :-1].ravel(); Cc = ii[1:, 1:].ravel(); D = ii[:-1, 1:].ravel()
    F = np.concatenate([np.stack([A, Cc, B], 1), np.stack([A, D, Cc], 1)]).astype(np.uint32 if len(P) > 65535 else np.uint16)
    binb = bytearray(); bvs = []; accs = []
    def add(arr, tgt, ty, ct, mm=False):
        while len(binb) % 4: binb.append(0)
        bvs.append({'buffer': 0, 'byteOffset': len(binb), 'byteLength': arr.nbytes, 'target': tgt}); binb.extend(arr.tobytes())
        d = {'bufferView': len(bvs) - 1, 'componentType': ct, 'count': len(arr), 'type': ty}
        if mm: d['min'] = arr.min(0).tolist(); d['max'] = arr.max(0).tolist()
        if ct == 5121: d['normalized'] = True
        accs.append(d); return len(accs) - 1
    ap_ = add(P, 34962, 'VEC3', 5126, True); an = add(N, 34962, 'VEC3', 5126); ac = add(C, 34962, 'VEC4', 5121)
    ai = add(F.reshape(-1), 34963, 'SCALAR', 5125 if F.dtype == np.uint32 else 5123)
    js = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0, 'name': name}],
          'meshes': [{'primitives': [{'attributes': {'POSITION': ap_, 'NORMAL': an, 'COLOR_0': ac}, 'indices': ai, 'material': 0}]}],
          'materials': [{'pbrMetallicRoughness': {'baseColorFactor': [1, 1, 1, 1], 'metallicFactor': 0, 'roughnessFactor': 0.92}, 'doubleSided': True}],
          'accessors': accs, 'bufferViews': bvs, 'buffers': [{'byteLength': len(binb)}]}
    jb = json.dumps(js, separators=(',', ':')).encode(); jb += b' ' * ((4 - len(jb) % 4) % 4)
    while len(binb) % 4: binb.append(0)
    out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(jb) + 8 + len(binb)) + struct.pack('<II', len(jb), 0x4E4F534A) + jb + struct.pack('<II', len(binb), 0x004E4942) + bytes(binb)
    os.makedirs(a.out, exist_ok=True); open(os.path.join(a.out, name + '.glb'), 'wb').write(out)
    print(name, len(out) // 1024, 'KB', len(F) // 3, 'üçgen')
build(1, 'kis_ovasi'); build(2, 'kis_ovasi_lod')
