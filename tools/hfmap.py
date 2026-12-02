# Büyük sahne/arazi dosyalarını (ASCII/ikili FBX, OBJ) telefona uygun yükseklik ızgarası harita GLB'sine çevirir (köşe renkli) + LOD.
# Kullanım: python3 tools/hfmap.py girdi.(fbx|obj) --name ad --palette grass|snow|rock|desert [--width 108] [--cell 0.35] [--up y|z] [--out client/models/maps]
#   Ardından yürünecek ızgara: python3 tools/mapglb.py client/models/maps/ad.glb client/models/maps/ad.json --scale 1
import sys, os, json, struct, argparse
import numpy as np
from scipy import ndimage
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fbx as bfbx, ascfbx

def euler(r):
    rx, ry, rz = np.radians(r)
    Rx = np.array([[1, 0, 0], [0, np.cos(rx), -np.sin(rx)], [0, np.sin(rx), np.cos(rx)]]); Ry = np.array([[np.cos(ry), 0, np.sin(ry)], [0, 1, 0], [-np.sin(ry), 0, np.cos(ry)]]); Rz = np.array([[np.cos(rz), -np.sin(rz), 0], [np.sin(rz), np.cos(rz), 0], [0, 0, 1]])
    return Rz @ Ry @ Rx

def load_bin(path):
    ver, top = bfbx.parse(path)
    ob = [t for t in top if t['name'] == 'Objects'][0]; cn = [t for t in top if t['name'] == 'Connections'][0]
    geo = {}; mod = {}
    for o in ob['ch']:
        if o['name'] == 'Geometry':
            V = bfbx.child(o, 'Vertices'); I = bfbx.child(o, 'PolygonVertexIndex')
            if V and I: geo[o['props'][0]] = (V['props'][0].reshape(-1, 3).astype(np.float64), np.asarray(I['props'][0]).astype(np.int64))
        elif o['name'] == 'Model':
            d = {'T': np.zeros(3), 'R': np.zeros(3), 'S': np.ones(3), 'PR': np.zeros(3)}
            p70 = bfbx.child(o, 'Properties70')
            for p in (p70['ch'] if p70 else []):
                pr = p['props']
                if p['name'] == 'P' and pr[0] in ('Lcl Translation', 'Lcl Rotation', 'Lcl Scaling', 'PreRotation'):
                    d[{'Lcl Translation': 'T', 'Lcl Rotation': 'R', 'Lcl Scaling': 'S', 'PreRotation': 'PR'}[pr[0]]] = np.array(pr[4:7], float)
            mod[o['props'][0]] = d
    parent = {}; gof = []
    for c in cn['ch']:
        p = c['props']
        if p[0] == 'OO':
            if p[1] in mod and p[2] in mod: parent[p[1]] = p[2]
            elif p[1] in geo and p[2] in mod: gof.append((p[1], p[2]))
    cache = {}
    def world(m):
        if m in cache: return cache[m]
        d = mod[m]; L = np.eye(4); L[:3, :3] = euler(d['PR']) @ euler(d['R']) @ np.diag(d['S']); L[:3, 3] = d['T']
        W = world(parent[m]) @ L if m in parent else L
        cache[m] = W; return W
    out = []
    for g, m in gof:
        P, I = geo[g]; W = world(m); out.append((P @ W[:3, :3].T + W[:3, 3], ascfbx.tri(I)))
    return out

def load_obj(path):
    V = []; F = []
    for ln in open(path, errors='ignore'):
        if ln.startswith('v '): V.append([float(x) for x in ln.split()[1:4]])
        elif ln.startswith('f '):
            ix = [int(t.split('/')[0]) - 1 for t in ln.split()[1:]]
            for k in range(1, len(ix) - 1): F.append((ix[0], ix[k], ix[k + 1]))
    return [(np.array(V), np.array(F))]

ap = argparse.ArgumentParser(); ap.add_argument('src'); ap.add_argument('--name', required=True)
ap.add_argument('--palette', default='grass'); ap.add_argument('--width', type=float, default=108.0); ap.add_argument('--cell', type=float, default=0.35)
ap.add_argument('--up', default='y'); ap.add_argument('--out', default='client/models/maps'); ap.add_argument('--info', action='store_true')
ap.add_argument('--crop', default='', help='x0,x1,z0,z1,y0,y1: sadece bu kutudaki üçgenler'); ap.add_argument('--hscale', type=float, default=1.0, help='yükseklik çarpanı'); ap.add_argument('--skip', default='', help='virgülle: atlanacak mesh sıraları')
a = ap.parse_args()
ext = os.path.splitext(a.src)[1].lower()
if ext == '.obj': M = load_obj(a.src)
else:
    with open(a.src, 'rb') as f: head = f.read(20)
    M = load_bin(a.src) if head.startswith(b'Kaydara') else ascfbx.meshes(a.src)
X = []; Y = []; Z = []
for P, T in M:
    if a.up == 'z': P = P[:, [0, 2, 1]] * np.array([1, 1, -1])
    C = (P[T[:, 0]] + P[T[:, 1]] + P[T[:, 2]]) / 3
    X.append(C[:, 0]); Y.append(C[:, 1]); Z.append(C[:, 2])
X = np.concatenate(X); Y = np.concatenate(Y); Z = np.concatenate(Z)
if a.crop:
    c = [float(v) for v in a.crop.split(',')]; m = np.isfinite(X + Y + Z) & (X >= c[0]) & (X <= c[1]) & (Z >= c[2]) & (Z <= c[3]) & (Y >= c[4]) & (Y <= c[5]); X, Y, Z = X[m], Y[m], Z[m]
else:
    m = np.isfinite(X + Y + Z); X, Y, Z = X[m], Y[m], Z[m]
print('meshes', len(M), 'tri', len(X), 'bbox', X.min(), X.max(), Y.min(), Y.max(), Z.min(), Z.max())
if a.info: sys.exit(0)
x0, x1, z0, z1 = X.min(), X.max(), Z.min(), Z.max()
k = a.width / max(x1 - x0, z1 - z0)
nx = int(np.ceil((x1 - x0) * k / a.cell)); nz = int(np.ceil((z1 - z0) * k / a.cell))
ix = np.clip(((X - x0) / (x1 - x0) * nx).astype(int), 0, nx - 1); iz = np.clip(((Z - z0) / (z1 - z0) * nz).astype(int), 0, nz - 1)
# her hücrede en yüksek nokta (uçurum/duvarlar yamaç gibi görünür); ortalama değil
top = np.full(nx * nz, -np.inf); np.maximum.at(top, ix * nz + iz, Y)
H = top.reshape(nx, nz); empty = ~np.isfinite(H)
if empty.any():
    H[empty] = np.nan
    idx = ndimage.distance_transform_edt(empty, return_distances=False, return_indices=True); H = H[tuple(idx)]
H = (H - H.min()) * k * a.hscale
H = ndimage.grey_closing(H, size=(3, 3)); H = ndimage.gaussian_filter(H, 0.8)
print('ızgara', nx, nz, 'yükseklik 0 ..', round(float(H.max()), 2), 'm')
PAL = {'grass': ([0.30, 0.46, 0.22], [0.42, 0.54, 0.26], [0.40, 0.36, 0.32]), 'snow': ([0.94, 0.96, 1.0], [0.74, 0.86, 0.97], [0.36, 0.34, 0.34]),
       'rock': ([0.46, 0.42, 0.38], [0.36, 0.33, 0.30], [0.26, 0.24, 0.23]), 'desert': ([0.82, 0.68, 0.42], [0.74, 0.58, 0.34], [0.46, 0.34, 0.26])}[a.palette]
def build(step, name):
    h = H[::step, ::step]; gx, gz = h.shape; cs = a.cell * step
    xs = (np.arange(gx) - (gx - 1) / 2) * cs; zs = (np.arange(gz) - (gz - 1) / 2) * cs
    PX, PZ = np.meshgrid(xs, zs, indexing='ij'); P = np.stack([PX, h, PZ], -1).reshape(-1, 3).astype(np.float32)
    dhx, dhz = np.gradient(h, cs, cs); N = np.stack([-dhx, np.ones_like(h), -dhz], -1); N /= np.linalg.norm(N, axis=2, keepdims=True); N = N.reshape(-1, 3).astype(np.float32)
    hs = ndimage.gaussian_filter(h, 2.0 / step); sx_, sz_ = np.gradient(hs, cs, cs); slope = np.hypot(sx_, sz_)
    rng = np.random.RandomState(7); noise = ndimage.gaussian_filter(rng.rand(gx, gz), 2.5); noise = (noise - noise.min()) / (noise.max() - noise.min())
    hn = h / max(h.max(), 1e-6); c1, c2, c3 = [np.array(c) for c in PAL]
    rock = np.clip((slope - 0.55) / 0.5 + (noise - 0.5) * 0.35, 0, 1); mix = np.clip(hn * 0.9 + (noise - 0.5) * 0.5, 0, 1)
    col = c1[None, None] * (1 - mix[..., None]) + c2[None, None] * mix[..., None]
    col = col * (1 - rock[..., None]) + c3[None, None] * rock[..., None] * (0.8 + 0.4 * noise[..., None]); col = col * (0.93 + 0.07 * noise[..., None])
    if a.palette != 'snow': col = np.clip(col, 0, 1) ** 2.2      # köşe renkleri doğrusal uzayda okunur: sRGB değerlerini çevir (yoksa yeşil/kaya sölük, karlı görünür)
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
build(1, a.name); build(2, a.name + '_lod')
