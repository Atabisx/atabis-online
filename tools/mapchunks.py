# Büyük harita modelini (OBJ) Metin2 tarzı akış (streaming) için parçalara böler.
# Kullanım: python3 tools/mapchunks.py OC.obj OC.mtl client/models/maps/koy_oc [--cell 160] [--lod1 0.5] [--pkl /tmp/oc.pkl]
#   Çıktı: <klasör>/base.glb (taban zemini, hep yüklü), c_<gx>_<gz>_<lod>.glb parçaları ve manifest.json.
#   Her parça: köşe renkli, 16 bit sıkıştırılmış (KHR_mesh_quantization), tek GLB. Dosya adı içerik özetini taşır (önbellek sürümü).
#   Manifest: ızgara sınırları, parça kutuları (kamera/uzaklık kontrolü), her dosyanın boyutu, sha256 ve crc32'si.
import sys, os, json, struct, hashlib, zlib, argparse, colorsys, collections, pickle
import numpy as np

ap = argparse.ArgumentParser()
ap.add_argument('obj'); ap.add_argument('mtl'); ap.add_argument('out')
ap.add_argument('--cell', type=float, default=160.0, help='parça kenarı (model birimi)')
ap.add_argument('--lod1', type=float, default=0.5, help='uzak parça üçgen oranı')
ap.add_argument('--pkl', default='', help='OBJ ayrıştırması önbelleği')
a = ap.parse_args()


def parse(objp, mtlp):
    V = []; G = collections.OrderedDict(); cur = None; mt = None; mtl = {}; m = None
    for ln in open(mtlp):
        t = ln.split()
        if not t: continue
        if t[0] == 'newmtl': m = t[1]
        elif t[0] == 'Kd': mtl[m] = [float(x) for x in t[1:4]]
    with open(objp, 'r', errors='ignore') as f:
        for ln in f:
            c = ln[:2]
            if c == 'v ': V.append(ln.split()[1:4])
            elif c == 'g ': cur = ln[2:].strip(); G.setdefault(cur, [[], []])
            elif ln.startswith('usemtl'): mt = ln.split()[1]
            elif c == 'f ':
                ids = [int(t.split('/')[0]) for t in ln.split()[1:]]
                for k in range(1, len(ids) - 1):
                    G[cur][0].append((ids[0] - 1, ids[k] - 1, ids[k + 1] - 1)); G[cur][1].append(mt)
    V = np.array(V, dtype=np.float32)
    names = list(mtl)
    out = {n: (np.array(f, dtype=np.int32), np.array([names.index(x) if x in mtl else -1 for x in ms], dtype=np.int16)) for n, (f, ms) in G.items()}
    return V, out, mtl


if a.pkl and os.path.exists(a.pkl): V, G, mtl = pickle.load(open(a.pkl, 'rb'))
else:
    V, G, mtl = parse(a.obj, a.mtl)
    if a.pkl: pickle.dump((V, G, mtl), open(a.pkl, 'wb'))
names = list(mtl)
print('köşe', len(V), 'grup', len(G), 'üçgen', sum(len(v[0]) for v in G.values()))

# aykırı köşeler: ana kütle dışında kalan yüzleri at
used = np.unique(np.concatenate([f.ravel() for f, _ in G.values() if len(f)]))
lo = np.percentile(V[used], 0.05, axis=0) - 300; hi = np.percentile(V[used], 99.95, axis=0) + 300
good = np.all((V >= lo) & (V <= hi), axis=1)


# ---------- palet: modeldeki rastgele tel renkleri yerine uyumlu, mobil oyun tarzı renkler ----------
def role(n, c):
    k = n.lower()
    if 'island' in k: return (0.52, 0.45, 0.38)
    if k.startswith('plane'): return (0.55, 0.47, 0.40)
    if k.startswith('forest'): return (0.22, 0.46, 0.26)
    if 'roof_det' in k or k.startswith(('flags', 'star', 'lamp')) or 'crown' in k: return (0.95, 0.74, 0.28)
    if 'roof' in k: return (0.24, 0.34, 0.40)
    if k.startswith(('tor', 'column', 'arc', 'fronton')): return (0.74, 0.22, 0.16)
    if k.startswith('board'): return (0.50, 0.34, 0.20)
    if k.startswith(('steps', 'fence')): return (0.80, 0.76, 0.68)
    h, l, s = colorsys.rgb_to_hls(*c); h *= 360
    if h < 20 or h > 290: return (0.72, 0.30, 0.22)
    if h < 60: return (0.58, 0.38, 0.22)
    if h < 110: return (0.93, 0.86, 0.68)
    if h < 170: return (0.40, 0.58, 0.34)
    if h < 260: return (0.88, 0.82, 0.70)
    return (0.72, 0.30, 0.22)


# ---------- parçaları (grup + malzeme) topla ----------
segs = []   # (ad, malzeme, P(n,3), F(m,3) yerel indeks)
for n, (F, M) in G.items():
    if len(F) == 0: continue
    for mi in np.unique(M):
        Fm = F[M == mi]
        Fm = Fm[good[Fm].all(axis=1)]
        if len(Fm) == 0: continue
        idx = np.unique(Fm); remap = np.full(len(V), -1, np.int64); remap[idx] = np.arange(len(idx))
        segs.append((n, int(mi), V[idx].astype(np.float64), remap[Fm].astype(np.int64)))
allv = np.concatenate([s[2] for s in segs])
base_pl = [s for s in segs if s[0] == 'Plane001']
pl = np.concatenate([s[2] for s in base_pl])
cx = (pl[:, 0].min() + pl[:, 0].max()) / 2; cz = (pl[:, 2].min() + pl[:, 2].max()) / 2
ymax = allv[:, 1].max()
print('merkez', cx, cz, 'ymax', ymax)


def seg_color(n, mi, P):
    c = np.array(role(n, tuple(mtl[names[mi]]) if mi >= 0 else (0.5, 0.5, 0.5)))
    g = (0.72 + 0.38 * np.clip(P[:, 1] / ymax, 0, 1))[:, None]
    cb = np.tile(c, (len(P), 1))
    if n == 'Plane001':   # taban: yukarısı çimen, aşağısı kaya
        t = np.clip((P[:, 1] - 430) / 30, 0, 1)[:, None]
        cb = np.array([0.55, 0.47, 0.40]) * (1 - t) + np.array([0.50, 0.66, 0.36]) * t
    return np.clip(cb * g, 0, 1) ** 2.2


def cluster(P, F, ratio):
    # köşe kümeleme ile üçgen azaltma (yalnız uzak LOD için)
    tgt = max(24, int(len(F) * ratio))
    if len(F) <= tgt: return P, F
    D = np.linalg.norm(P.max(0) - P.min(0)) + 1e-6; lo_, hi_ = D / 2000, D / 2; best = None
    for _ in range(14):
        s = (lo_ * hi_) ** 0.5
        q = np.floor((P - P.min(0)) / s).astype(np.int64); key = q[:, 0] * 1000003 + q[:, 1] * 1009 + q[:, 2]
        u, inv = np.unique(key, return_inverse=True); F2 = inv[F]
        F2 = F2[(F2[:, 0] != F2[:, 1]) & (F2[:, 1] != F2[:, 2]) & (F2[:, 0] != F2[:, 2])]
        k = np.sort(F2, axis=1); _, ix = np.unique(k, axis=0, return_index=True); F2 = F2[np.sort(ix)]
        n = len(F2)
        if n > tgt: lo_ = s
        else: hi_ = s; best = (inv, u, F2)
        if best and abs(n - tgt) < tgt * 0.15 and n <= tgt: break
    if best is None: return P, F
    inv, u, F2 = best
    S = np.zeros((len(u), 3)); C = np.zeros(len(u)); np.add.at(S, inv, P); np.add.at(C, inv, 1)
    return S / C[:, None], F2


def glb(parts, center):
    """parts: [(P, col(n,3) doğrusal, F)] -> (GLB baytları, üçgen sayısı, kutu)."""
    Ps = []; Cs = []; Fs = []; base = 0
    for P, col, F in parts:
        Ps.append(P); Cs.append(col); Fs.append(F.reshape(-1, 3) + base); base += len(P)
    P = np.concatenate(Ps) - center; C = np.concatenate(Cs); F = np.concatenate(Fs)
    ext = max(np.abs(P).max(), 1e-6); sc = ext / 32000.0
    Q = np.round(P / sc).astype(np.int64)
    Cb = np.round(np.concatenate([C, np.ones((len(C), 1))], 1) * 255).astype(np.int64)
    # aynı konum+renkli köşeleri birleştir
    pk = (Q[:, 0] + 32768) * 65536 * 65536 + (Q[:, 1] + 32768) * 65536 + (Q[:, 2] + 32768)
    ck = (Cb[:, 0] << 16) | (Cb[:, 1] << 8) | Cb[:, 2]
    K = np.stack([pk, ck], 1)
    _, first, inv = np.unique(K, axis=0, return_index=True, return_inverse=True)
    inv = inv.reshape(-1)
    Qv = Q[first].astype('<i2'); Cv = Cb[first].astype('u1'); Fi = inv[F]
    Fi = Fi[(Fi[:, 0] != Fi[:, 1]) & (Fi[:, 1] != Fi[:, 2]) & (Fi[:, 0] != Fi[:, 2])]
    nv = len(Qv); idt = '<u2' if nv < 65535 else '<u4'
    Qp = np.zeros((nv, 4), '<i2'); Qp[:, :3] = Qv
    bin_parts = [Qp.tobytes(), Cv.tobytes(), Fi.reshape(-1).astype(idt).tobytes()]
    offs = [0, len(bin_parts[0]), len(bin_parts[0]) + len(bin_parts[1])]
    j = {'asset': {'version': '2.0', 'generator': 'atabis mapchunks'}, 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'],
         'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0, 'scale': [float(sc)] * 3, 'translation': [float(x) for x in center]}],
         'meshes': [{'primitives': [{'attributes': {'POSITION': 0, 'COLOR_0': 1}, 'indices': 2, 'material': 0}]}],
         'materials': [{'pbrMetallicRoughness': {'baseColorFactor': [1, 1, 1, 1], 'metallicFactor': 0, 'roughnessFactor': 0.9}, 'doubleSided': True}],
         'accessors': [{'bufferView': 0, 'componentType': 5122, 'count': nv, 'type': 'VEC3', 'min': Qv.min(0).tolist(), 'max': Qv.max(0).tolist()},
                       {'bufferView': 1, 'componentType': 5121, 'normalized': True, 'count': nv, 'type': 'VEC4'},
                       {'bufferView': 2, 'componentType': 5123 if idt == '<u2' else 5125, 'count': len(Fi) * 3, 'type': 'SCALAR'}],
         'bufferViews': [{'buffer': 0, 'byteOffset': offs[0], 'byteLength': len(bin_parts[0]), 'byteStride': 8, 'target': 34962},
                         {'buffer': 0, 'byteOffset': offs[1], 'byteLength': len(bin_parts[1]), 'byteStride': 4, 'target': 34962},
                         {'buffer': 0, 'byteOffset': offs[2], 'byteLength': len(bin_parts[2]), 'target': 34963}],
         'buffers': [{'byteLength': sum(len(b) for b in bin_parts)}]}
    js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * ((-len(js)) % 4)
    bn = b''.join(bin_parts); bn += b'\0' * ((-len(bn)) % 4)
    data = b'glTF' + struct.pack('<II', 2, 28 + len(js) + len(bn)) + struct.pack('<I', len(js)) + b'JSON' + js + struct.pack('<I', len(bn)) + b'BIN\0' + bn
    box = [(P.min(0) + center).tolist(), (P.max(0) + center).tolist()]
    return data, len(Fi), box


os.makedirs(a.out, exist_ok=True)
for f in os.listdir(a.out):
    if f.endswith('.glb') or f == 'manifest.json': os.remove(os.path.join(a.out, f))
C0 = np.array([cx, 0.0, cz])


def emit(name, data):
    h = hashlib.sha256(data).hexdigest(); fn = f'{name}.{h[:10]}.glb'
    open(os.path.join(a.out, fn), 'wb').write(data)
    return {'f': fn, 'size': len(data), 'sha256': h, 'crc32': zlib.crc32(data) & 0xffffffff}


# taban: Plane001 (zemin ve kaya kabuğu), her zaman yüklü
bp = [(s[2] - C0, seg_color(s[0], s[1], s[2]), s[3]) for s in base_pl]
d, tri, box = glb([(P + 0, c, F) for P, c, F in bp], np.zeros(3))
manifest = {'version': 1, 'cell': a.cell, 'center': [cx, cz], 'base': {**emit('base', d), 'tris': tri, 'box': box}, 'chunks': []}
print('taban', tri, 'üçgen', len(d) >> 10, 'KB')

# diğer her şey ızgaraya bölünür (üçgen merkezine göre)
rest = [s for s in segs if s[0] != 'Plane001']
mnx = min(s[2][:, 0].min() for s in rest) - cx; mnz = min(s[2][:, 2].min() for s in rest) - cz
mxx = max(s[2][:, 0].max() for s in rest) - cx; mxz = max(s[2][:, 2].max() for s in rest) - cz
gx0 = int(np.floor(mnx / a.cell)); gz0 = int(np.floor(mnz / a.cell)); gx1 = int(np.floor(mxx / a.cell)); gz1 = int(np.floor(mxz / a.cell))
cells = collections.defaultdict(list)
for n, mi, P, F in rest:
    Pc = P - C0; cen = Pc[F].mean(1)
    gx = np.floor(cen[:, 0] / a.cell).astype(int); gz = np.floor(cen[:, 2] / a.cell).astype(int)
    key = gx * 100000 + gz
    for k in np.unique(key):
        m = key == k; cells[(int(gx[m][0]), int(gz[m][0]))].append((n, mi, P, F[m]))
tot = [0, 0, 0]
for (gx, gz), lst in sorted(cells.items()):
    lods = []
    for lod, ratio in ((0, 1.0), (1, a.lod1)):
        parts = []
        for n, mi, P, F in lst:
            idx = np.unique(F); rm = np.full(len(P), -1, np.int64); rm[idx] = np.arange(len(idx)); Pl = P[idx]; Fl = rm[F]
            if ratio < 1.0 and not n.lower().startswith(('fence', 'steps', 'wall', 'gate')): Pl, Fl = cluster(Pl, Fl, ratio)
            if len(Fl) == 0: continue
            parts.append((Pl - C0, seg_color(n, mi, Pl), Fl))
        if not parts: continue
        ctr = np.array([(gx + 0.5) * a.cell, 0.0, (gz + 0.5) * a.cell])
        d, tri, box = glb(parts, ctr)
        e = emit(f'c_{gx}_{gz}_{lod}', d); e['tris'] = tri; lods.append(e)
        tot[lod] += len(d)
        if lod == 0: cbox = box
    manifest['chunks'].append({'gx': gx, 'gz': gz, 'box': cbox, 'lod': lods})
manifest['totalBytes'] = manifest['base']['size'] + tot[0] + tot[1]
manifest['bytesLod0'] = tot[0]; manifest['bytesLod1'] = tot[1]
manifest['stream'] = {'lod0': 2, 'lod1': 6, 'unload': 8}   # parça sayısı cinsinden yarıçaplar
json.dump(manifest, open(os.path.join(a.out, 'manifest.json'), 'w'), separators=(',', ':'))
print('parça', len(manifest['chunks']), 'LOD0', tot[0] >> 10, 'KB LOD1', tot[1] >> 10, 'KB; ızgara', gx0, gz0, gx1, gz1)
